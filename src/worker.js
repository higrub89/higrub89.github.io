/**
 * Edge Worker for rubenhiguita.dev
 * - Hardens intercepted asset responses with strict security headers
 * - Serves an ANSI/ASCII engineering dossier to CLI clients (curl, wget, httpie)
 * - Exposes /api/ci with edge-cached GitHub Actions workflow telemetry
 */

const REPOS = [
  { id: "webserv", repo: "higrub89/webserv", workflow: "ci.yml" },
  { id: "inception", repo: "higrub89/inception", workflow: "ci.yml" },
  { id: "minishell", repo: "higrub89/minishell", workflow: "ci.yml" },
  { id: "philosophers", repo: "higrub89/philosophers", workflow: "ci.yml" },
];

const CI_CACHE_TTL_SECONDS = 900;
const GITHUB_TIMEOUT_MS = 3500;

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data:; connect-src 'self'; script-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
};

const EARLY_HINTS_LINK = [
  "</assets/css/obsidian.css?v=20261218>; rel=preload; as=style",
  "<https://fonts.googleapis.com>; rel=preconnect",
  "<https://fonts.gstatic.com>; rel=preconnect; crossorigin",
  "<https://cdnjs.cloudflare.com>; rel=preconnect; crossorigin",
].join(", ");

function withHostPolicy(response, hostname) {
  if (!hostname.endsWith(".workers.dev")) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function applySecurityHeaders(response, extraHeaders = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isCliClient(request) {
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

function renderCliDossier(lang) {
  const gold = "\x1b[38;2;197;168;128m";
  const green = "\x1b[38;2;74;222;128m";
  const dim = "\x1b[2m";
  const bold = "\x1b[1m";
  const reset = "\x1b[0m";

  const subtitle =
    lang === "en"
      ? "Systems Engineer · Low-Level C/C++, POSIX & Embedded Software"
      : "Systems Engineer · C/C++ de Bajo Nivel, POSIX y Software Embebido";

  const lines = [
    "",
    `${gold}${bold}  RUBÉN DARÍO HIGUITA RUBIO${reset}`,
    `${dim}  ${subtitle}${reset}`,
    `${gold}  ──────────────────────────────────────────────────────────────${reset}`,
    `  ${green}●${reset} MADRID, ES · 42 NETWORK · SONOVISION GROUP (ILS)`,
    "",
    `${gold}  [CORE STACK]${reset}`,
    "  C (C99/C11) · C++ (C++98/C++20) · POSIX.1-2017 · pthreads · epoll",
    "  Valgrind (memcheck/helgrind) · ASan · TSan · Docker · GNU Make",
    "",
    `${gold}  [OPERATIONAL ARSENAL]${reset}`,
    "  • Webserv        https://rubenhiguita.dev/webserv      (C++98 · epoll)",
    "  • Inception      https://rubenhiguita.dev/inception    (Docker · TLSv1.3)",
    "  • Minishell      https://rubenhiguita.dev/minishell    (C · AST · IPC)",
    "  • Philosophers   https://rubenhiguita.dev/philosophers (C · pthreads · TSan)",
    "",
    `${gold}  [ENDPOINTS & LINKS]${reset}`,
    "  Web (ES)   https://rubenhiguita.dev/",
    "  Web (EN)   https://rubenhiguita.dev/en/",
    "  CI JSON    https://rubenhiguita.dev/api/ci",
    "  GitHub     https://rubenhiguita.dev/gh",
    "  LinkedIn   https://rubenhiguita.dev/li",
    "  SSH Keys   https://rubenhiguita.dev/keys",
    "  Email      contact@rubenhiguita.dev",
    "",
    `${dim}  Tip: curl -s https://rubenhiguita.dev/api/ci | jq .${reset}`,
    "",
  ];

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Vary: "Accept, User-Agent",
      ...SECURITY_HEADERS,
    },
  });
}

async function fetchRepoCiStatus(target, githubToken) {
  const apiUrl = `https://api.github.com/repos/${target.repo}/actions/workflows/${target.workflow}/runs?per_page=1`;
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "rubenhiguita-dev-edge/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (githubToken) {
    headers.Authorization = `Bearer ${githubToken}`;
  }

  try {
    const res = await fetch(apiUrl, {
      headers,
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });

    if (!res.ok) {
      return {
        id: target.id,
        repo: target.repo,
        status: "unknown",
        conclusion: null,
        httpStatus: res.status,
        url: `https://github.com/${target.repo}/actions/workflows/${target.workflow}`,
      };
    }

    const data = await res.json();
    const run = Array.isArray(data.workflow_runs) ? data.workflow_runs[0] : null;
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
  } catch {
    return {
      id: target.id,
      repo: target.repo,
      status: "unavailable",
      conclusion: null,
      url: `https://github.com/${target.repo}/actions/workflows/${target.workflow}`,
    };
  }
}

async function handleCiTelemetry(request, env, ctx) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        Allow: "GET, HEAD",
        ...SECURITY_HEADERS,
      },
    });
  }

  const cache = caches.default;
  const cacheKey = new Request("https://rubenhiguita.dev/api/ci", { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) {
    return applySecurityHeaders(cached, { "X-Edge-Cache": "HIT" });
  }

  const results = await Promise.all(
    REPOS.map((target) => fetchRepoCiStatus(target, env.GITHUB_TOKEN))
  );

  const hasLiveData = results.some(
    (item) => item.status !== "unknown" && item.status !== "unavailable"
  );

  const payload = {
    source: "github-actions",
    generatedAt: new Date().toISOString(),
    ttlSeconds: hasLiveData ? CI_CACHE_TTL_SECONDS : 60,
    repositories: results,
  };

  const cacheControl = hasLiveData
    ? `public, max-age=300, s-maxage=${CI_CACHE_TTL_SECONDS}, stale-while-revalidate=600`
    : "public, max-age=60";

  const response = new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      "X-Edge-Cache": "MISS",
      ...SECURITY_HEADERS,
    },
  });

  if (hasLiveData && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/ci") {
      const response = await handleCiTelemetry(request, env, ctx);
      return withHostPolicy(response, url.hostname);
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

    if ((pathname === "/" || pathname === "/en" || pathname === "/en/") && isCliClient(request)) {
      const lang = pathname.startsWith("/en") ? "en" : "es";
      return withHostPolicy(renderCliDossier(lang), url.hostname);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const extraHeaders = { Vary: "Accept, User-Agent" };
    const contentType = (assetResponse.headers.get("Content-Type") || "").toLowerCase();
    if (contentType.includes("text/html")) {
      extraHeaders.Link = EARLY_HINTS_LINK;
    }
    return withHostPolicy(applySecurityHeaders(assetResponse, extraHeaders), url.hostname);
  },
};
