/**
 * Edge Worker for rubenhiguita.dev
 * - Hardens intercepted asset responses with strict CSP Level 3 headers & Early Hints
 * - Serves an ANSI/ASCII engineering dossier (with cached live CI status) to CLI clients
 * - Serves JSON Resume profile on Accept: application/json or /api/profile
 * - Exposes /api/ci (edge-cached GitHub Actions telemetry with ETag support) and /api/health
 */

import { EARLY_HINTS_LINK } from "./generated-assets";
import {
  applySecurityHeaders,
  isLabPath,
  LAB_CONTENT_SECURITY_POLICY,
  SECURITY_HEADERS,
  withHostPolicy,
} from "./headers";
import { buildJsonProfile, type Lang, renderCliDossier, type RepoCiStatus } from "./profile";

interface RepoTarget {
  readonly id: string;
  readonly repo: string;
  readonly workflow: string;
}

interface GitHubWorkflowRun {
  status: string;
  conclusion: string | null;
  head_branch?: string;
  head_sha?: string;
  updated_at?: string;
  html_url?: string;
}

interface GitHubRunsResponse {
  workflow_runs?: GitHubWorkflowRun[];
}

interface CiPayload {
  source: "github-actions";
  generatedAt: string;
  ttlSeconds: number;
  repositories: RepoCiStatus[];
}

type WorkerEnv = Env & {
  GITHUB_TOKEN?: string;
};

const REPOS: readonly RepoTarget[] = [
  { id: "webserv", repo: "higrub89/webserv", workflow: "ci.yml" },
  { id: "inception", repo: "higrub89/inception", workflow: "ci.yml" },
  { id: "minishell", repo: "higrub89/minishell", workflow: "ci.yml" },
  { id: "philosophers", repo: "higrub89/philosophers", workflow: "ci.yml" },
];

const CI_CACHE_URL = "https://rubenhiguita.dev/api/ci";
const CI_CACHE_TTL_SECONDS = 900;
const GITHUB_TIMEOUT_MS = 3500;

function logInfo(event: string, data: Record<string, unknown>): void {
  console.log(JSON.stringify({ level: "info", event, ...data }));
}

function logError(event: string, data: Record<string, unknown>): void {
  console.error(JSON.stringify({ level: "error", event, ...data }));
}

function isCliClient(request: Request): boolean {
  const ua = (request.headers.get("User-Agent") || "").toLowerCase();
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  const isCliUa =
    ua.includes("curl/") ||
    ua.includes("wget/") ||
    ua.includes("httpie/") ||
    ua.includes("xh/");
  const wantsPlain = accept.includes("text/plain") && !accept.includes("text/html");
  return isCliUa || wantsPlain;
}

function wantsJsonProfile(request: Request): boolean {
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  return accept.includes("application/json") && !accept.includes("text/html");
}

function methodNotAllowed(): Response {
  return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
    status: 405,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Allow: "GET, HEAD",
      ...SECURITY_HEADERS,
    },
  });
}

async function computeWeakEtag(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  const bytes = new Uint8Array(digest).slice(0, 8);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `W/"${hex}"`;
}

async function fetchRepoCiStatus(
  target: RepoTarget,
  githubToken: string | undefined
): Promise<RepoCiStatus> {
  const apiUrl = `https://api.github.com/repos/${target.repo}/actions/workflows/${target.workflow}/runs?per_page=1`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "rubenhiguita-dev-edge/2.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (githubToken) {
    headers.Authorization = `Bearer ${githubToken}`;
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(apiUrl, {
      headers,
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });

    if (!res.ok) {
      logError("github_ci_http_error", {
        repo: target.repo,
        httpStatus: res.status,
        durationMs: Date.now() - startedAt,
      });
      return {
        id: target.id,
        repo: target.repo,
        status: "unknown",
        conclusion: null,
        httpStatus: res.status,
        url: `https://github.com/${target.repo}/actions/workflows/${target.workflow}`,
      };
    }

    const data = (await res.json()) as GitHubRunsResponse;
    const run = Array.isArray(data.workflow_runs) ? data.workflow_runs[0] : undefined;
    if (!run) {
      return {
        id: target.id,
        repo: target.repo,
        status: "no_runs",
        conclusion: null,
        url: `https://github.com/${target.repo}/actions/workflows/${target.workflow}`,
      };
    }

    return {
      id: target.id,
      repo: target.repo,
      status: run.status,
      conclusion: run.conclusion,
      branch: run.head_branch,
      commit: run.head_sha ? run.head_sha.slice(0, 7) : null,
      updatedAt: run.updated_at,
      url: run.html_url || `https://github.com/${target.repo}/actions/workflows/${target.workflow}`,
    };
  } catch (err) {
    logError("github_ci_fetch_failed", {
      repo: target.repo,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - startedAt,
    });
    return {
      id: target.id,
      repo: target.repo,
      status: "unavailable",
      conclusion: null,
      url: `https://github.com/${target.repo}/actions/workflows/${target.workflow}`,
    };
  }
}

async function readCachedCiMap(): Promise<Map<string, RepoCiStatus> | undefined> {
  try {
    const cached = await caches.default.match(new Request(CI_CACHE_URL, { method: "GET" }));
    if (!cached) {
      return undefined;
    }
    const payload = (await cached.json()) as Partial<CiPayload>;
    if (!Array.isArray(payload.repositories)) {
      return undefined;
    }
    const map = new Map<string, RepoCiStatus>();
    for (const item of payload.repositories) {
      map.set(item.id, item);
    }
    return map;
  } catch {
    return undefined;
  }
}

function finalizeGetOrHead(request: Request, response: Response): Response {
  if (request.method === "HEAD") {
    return new Response(null, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }
  return response;
}

async function handleCiTelemetry(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed();
  }

  const cache = caches.default;
  const cacheKey = new Request(CI_CACHE_URL, { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) {
    const cachedEtag = cached.headers.get("ETag");
    const ifNoneMatch = request.headers.get("If-None-Match");
    if (cachedEtag && ifNoneMatch === cachedEtag) {
      logInfo("ci_telemetry_served", { cache: "HIT", status: 304 });
      return new Response(null, {
        status: 304,
        headers: {
          ETag: cachedEtag,
          "Cache-Control": cached.headers.get("Cache-Control") || "public, max-age=300",
          "X-Edge-Cache": "HIT",
          ...SECURITY_HEADERS,
        },
      });
    }
    logInfo("ci_telemetry_served", { cache: "HIT", status: 200 });
    return finalizeGetOrHead(
      request,
      applySecurityHeaders(cached, { "X-Edge-Cache": "HIT" })
    );
  }

  const results = await Promise.all(
    REPOS.map((target) => fetchRepoCiStatus(target, env.GITHUB_TOKEN))
  );

  const hasLiveData = results.some(
    (item) => item.status !== "unknown" && item.status !== "unavailable"
  );

  const payload: CiPayload = {
    source: "github-actions",
    generatedAt: new Date().toISOString(),
    ttlSeconds: hasLiveData ? CI_CACHE_TTL_SECONDS : 60,
    repositories: results,
  };

  const body = JSON.stringify(payload, null, 2);
  const etag = await computeWeakEtag(JSON.stringify(results));

  const cacheControl = hasLiveData
    ? `public, max-age=300, s-maxage=${CI_CACHE_TTL_SECONDS}, stale-while-revalidate=600`
    : "public, max-age=60";

  const response = new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      ETag: etag,
      "X-Edge-Cache": "MISS",
      ...SECURITY_HEADERS,
    },
  });

  logInfo("ci_telemetry_served", {
    cache: "MISS",
    hasLiveData,
    status: 200,
  });

  if (hasLiveData) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }

  if (request.headers.get("If-None-Match") === etag) {
    return new Response(null, {
      status: 304,
      headers: response.headers,
    });
  }

  return finalizeGetOrHead(request, response);
}

function handleHealth(request: Request): Response {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed();
  }

  const cf = request.cf;
  const payload = {
    status: "ok",
    service: "rubenhiguita-dev",
    edge: {
      colo: typeof cf?.colo === "string" ? cf.colo : "LOCAL",
      httpProtocol: typeof cf?.httpProtocol === "string" ? cf.httpProtocol : "HTTP/1.1",
      tlsVersion: typeof cf?.tlsVersion === "string" ? cf.tlsVersion : "NONE",
    },
    timestamp: new Date().toISOString(),
  };

  const response = new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
    },
  });

  return finalizeGetOrHead(request, response);
}

function handleProfile(request: Request, lang: Lang): Response {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed();
  }

  const payload = buildJsonProfile(lang);
  const response = new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      Vary: "Accept, User-Agent",
      ...SECURITY_HEADERS,
    },
  });

  return finalizeGetOrHead(request, response);
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    try {
      if (pathname === "/api/ci") {
        const response = await handleCiTelemetry(request, env, ctx);
        return withHostPolicy(response, url.hostname);
      }

      if (pathname === "/api/health") {
        return withHostPolicy(handleHealth(request), url.hostname);
      }

      if (pathname === "/api/profile") {
        const lang: Lang = url.searchParams.get("lang") === "en" ? "en" : "es";
        return withHostPolicy(handleProfile(request, lang), url.hostname);
      }

      if (pathname.startsWith("/api/")) {
        const response = new Response(JSON.stringify({ error: "Not Found" }), {
          status: 404,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...SECURITY_HEADERS,
          },
        });
        return withHostPolicy(response, url.hostname);
      }

      const isLandingPath = pathname === "/" || pathname === "/en" || pathname === "/en/";
      if (isLandingPath) {
        const lang: Lang = pathname.startsWith("/en") ? "en" : "es";

        if (wantsJsonProfile(request)) {
          return withHostPolicy(handleProfile(request, lang), url.hostname);
        }

        if (isCliClient(request)) {
          const ciMap = await readCachedCiMap();
          return withHostPolicy(
            finalizeGetOrHead(request, renderCliDossier(lang, ciMap)),
            url.hostname
          );
        }
      }

      const assetResponse = await env.ASSETS.fetch(request);
      const extraHeaders: Record<string, string> = {};
      if (isLandingPath) {
        extraHeaders.Vary = "Accept, User-Agent";
      }
      if (isLabPath(pathname)) {
        extraHeaders["Content-Security-Policy"] = LAB_CONTENT_SECURITY_POLICY;
      }
      const contentType = (assetResponse.headers.get("Content-Type") || "").toLowerCase();
      if (contentType.includes("text/html")) {
        extraHeaders.Link = EARLY_HINTS_LINK;
      }
      return withHostPolicy(applySecurityHeaders(assetResponse, extraHeaders), url.hostname);
    } catch (err) {
      logError("worker_unhandled_error", {
        method: request.method,
        path: pathname,
        error: err instanceof Error ? err.message : String(err),
      });
      const isApi = pathname.startsWith("/api/");
      const response = new Response(
        isApi ? JSON.stringify({ error: "Internal Server Error" }) : "Internal Server Error",
        {
          status: 500,
          headers: {
            "Content-Type": isApi
              ? "application/json; charset=utf-8"
              : "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
            ...SECURITY_HEADERS,
          },
        }
      );
      return withHostPolicy(response, url.hostname);
    }
  },
} satisfies ExportedHandler<WorkerEnv>;
