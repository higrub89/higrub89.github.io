import { exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAB_CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from "../src/headers";
import worker, { type WorkerEnv } from "../src/worker";

function createMockKv() {
  const store = new Map<string, string>();
  const putCalls: Array<{ key: string; value: string; options?: KVNamespacePutOptions }> = [];
  const kv = {
    async get(key: string, type?: string) {
      const raw = store.get(key) ?? null;
      if (raw === null) return null;
      return type === "json" ? JSON.parse(raw) : raw;
    },
    async put(key: string, value: string, options?: KVNamespacePutOptions) {
      store.set(key, value);
      putCalls.push({ key, value, options });
    },
    async delete(key: string) {
      store.delete(key);
    },
  } as unknown as KVNamespace;
  return { kv, store, putCalls };
}

function mockGitHubAndR2(r2Status = 200) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("files.rubenhiguita.dev")) {
      return new Response(null, { status: r2Status });
    }
    const match = url.match(/\/repos\/higrub89\/([^/]+)\//);
    const repo = match?.[1] ?? "unknown";
    return new Response(
      JSON.stringify({
        workflow_runs: [
          {
            status: "completed",
            conclusion: "success",
            head_branch: "main",
            head_sha: "abcdef1234567890",
            updated_at: "2026-12-27T00:00:00Z",
            html_url: `https://github.com/higrub89/${repo}/actions/runs/1`,
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  });
}

function mockGitHubAllPassing() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const match = url.match(/\/repos\/higrub89\/([^/]+)\//);
    const repo = match?.[1] ?? "unknown";
    return new Response(
      JSON.stringify({
        workflow_runs: [
          {
            status: "completed",
            conclusion: "success",
            head_branch: "main",
            head_sha: "abcdef1234567890",
            updated_at: "2026-12-20T00:00:00Z",
            html_url: `https://github.com/higrub89/${repo}/actions/runs/1`,
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  });
}

function mockGitHubRateLimited() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    return new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  });
}

describe("Edge Worker (rubenhiguita.dev)", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await caches.default.delete(new Request("https://rubenhiguita.dev/api/ci", { method: "GET" }));
  });

  it("serves hardened ES & EN HTML with strict CSP and local Early Hints", async () => {
    const resEs = await exports.default.fetch("https://rubenhiguita.dev/", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    expect(resEs.status).toBe(200);
    expect(resEs.headers.get("Content-Type")).toContain("text/html");
    expect(resEs.headers.get("X-Robots-Tag")).toBeNull();
    expect(resEs.headers.get("X-Frame-Options")).toBe("DENY");
    expect(resEs.headers.get("Strict-Transport-Security")).toContain("preload");

    const csp = resEs.headers.get("Content-Security-Policy") || "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).toContain("trusted-types 'none'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("googleapis");
    expect(csp).not.toContain("cdnjs");

    const link = resEs.headers.get("Link") || "";
    expect(link).toMatch(/obsidian\.css\?v=[0-9a-f]{8}>; rel=preload; as=style/);
    expect(link).toContain("/assets/fonts/space-grotesk-latin.woff2");
    expect(link).not.toContain("googleapis");

    const htmlEs = await resEs.text();
    expect(htmlEs).toContain('<html lang="es">');
    expect(htmlEs).toContain("Doctrina de Ingeniería");

    const resEn = await exports.default.fetch("https://rubenhiguita.dev/en/", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    expect(resEn.status).toBe(200);
    const cspEn = resEn.headers.get("Content-Security-Policy") || "";
    expect(cspEn).toContain("require-trusted-types-for 'script'");
    expect(cspEn).toContain("trusted-types 'none'");
    const htmlEn = await resEn.text();
    expect(htmlEn).toContain('<html lang="en">');
    expect(htmlEn).toContain("The Engineering Doctrine");
  });

  it("applies X-Robots-Tag: noindex, nofollow on *.workers.dev previews", async () => {
    const previewHtml = await exports.default.fetch(
      "https://pr-42-rubenhiguita-dev.example.workers.dev/",
      { headers: { "User-Agent": "Mozilla/5.0" } }
    );
    expect(previewHtml.status).toBe(200);
    expect(previewHtml.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

    const previewCli = await exports.default.fetch(
      "https://pr-42-rubenhiguita-dev.example.workers.dev/",
      { headers: { "User-Agent": "curl/8.5.0" } }
    );
    expect(previewCli.status).toBe(200);
    expect(previewCli.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(previewCli.headers.get("Link")).toBeNull();

    const preview404 = await exports.default.fetch(
      "https://pr-42-rubenhiguita-dev.example.workers.dev/api/unknown"
    );
    expect(preview404.status).toBe(404);
    expect(preview404.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

    for (const subpath of [
      "/lab/",
      "/en/lab/",
      "/lab/casa-cali/",
      "/en/lab/casa-cali/",
      "/lab/blueprint/",
      "/en/lab/blueprint/",
      "/notes/",
      "/proyectos/webserv/",
    ]) {
      const previewSub = await exports.default.fetch(
        `https://pr-42-rubenhiguita-dev.example.workers.dev${subpath}`,
        { headers: { "User-Agent": "Mozilla/5.0" } }
      );
      expect(previewSub.status, subpath).toBe(200);
      expect(previewSub.headers.get("X-Robots-Tag"), subpath).toBe("noindex, nofollow");
    }
  });

  it("serves language-pure ANSI dossiers to CLI clients without Link header", async () => {
    const resEs = await exports.default.fetch("https://rubenhiguita.dev/", {
      headers: { "User-Agent": "curl/8.5.0" },
    });
    expect(resEs.status).toBe(200);
    expect(resEs.headers.get("Content-Type")).toContain("text/plain");
    expect(resEs.headers.get("Link")).toBeNull();
    const bodyEs = await resEs.text();
    expect(bodyEs).toContain("RUBÉN DARÍO HIGUITA RUBIO");
    expect(bodyEs).toContain("[TECNOLOGÍAS BASE]");
    expect(bodyEs).toContain("[ARSENAL OPERATIVO]");
    expect(bodyEs).toContain("https://rubenhiguita.dev/cv");
    expect(bodyEs).toContain("https://rubenhiguita.dev/lab/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/lab/casa-cali/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/lab/blueprint/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/notes/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/notes/feed.xml");
    expect(bodyEs).toContain("https://rubenhiguita.dev/tools/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/resume/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/status/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/lab/wasm-can/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/proyectos/webserv/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/proyectos/aegis/");
    expect(bodyEs).toContain("https://rubenhiguita.dev/proyectos/cctg/");

    const resEn = await exports.default.fetch("https://rubenhiguita.dev/en/", {
      headers: { Accept: "text/plain" },
    });
    expect(resEn.status).toBe(200);
    const bodyEn = await resEn.text();
    expect(bodyEn).toContain("[CORE STACK]");
    expect(bodyEn).toContain("[OPERATIONAL ARSENAL]");
    expect(bodyEn).toContain("https://rubenhiguita.dev/cv");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/lab/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/lab/casa-cali/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/lab/blueprint/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/lab/wasm-can/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/notes/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/notes/feed.xml");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/tools/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/resume/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/status/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/projects/webserv/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/projects/aegis/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/projects/cctg/");
  });

  it("serves JSON Resume profile on Accept: application/json and /api/profile", async () => {
    const resNegotiated = await exports.default.fetch("https://rubenhiguita.dev/", {
      headers: { Accept: "application/json" },
    });
    expect(resNegotiated.status).toBe(200);
    expect(resNegotiated.headers.get("Content-Type")).toContain("application/json");
    const jsonEs = (await resNegotiated.json()) as {
      basics: { profiles: Array<{ network: string; url: string }> };
      projects: Array<{ id: string }>;
      meta: {
        language: string;
        endpoints: {
          cv: string;
          cvSha256: string;
          lab: string;
          casaCali: string;
          blueprint: string;
          wasmCan: string;
          notes: string;
          notesFeed: string;
          tools: string;
          resume: string;
          status: string;
          whoami: string;
          notesApi: string;
          statusApi: string;
        };
      };
    };
    expect(jsonEs.meta.language).toBe("es");
    expect(jsonEs.projects.map((p) => p.id)).toEqual([
      "webserv",
      "inception",
      "minishell",
      "philosophers",
      "aegis",
      "cctg",
    ]);
    expect(jsonEs.meta.endpoints.cv).toBe("https://rubenhiguita.dev/cv");
    expect(jsonEs.meta.endpoints.cvSha256).toBe("https://rubenhiguita.dev/assets/docs/SHA256SUMS");
    expect(jsonEs.meta.endpoints.lab).toBe("https://rubenhiguita.dev/lab/");
    expect(jsonEs.meta.endpoints.casaCali).toBe("https://rubenhiguita.dev/lab/casa-cali/");
    expect(jsonEs.meta.endpoints.blueprint).toBe("https://rubenhiguita.dev/lab/blueprint/");
    expect(jsonEs.meta.endpoints.wasmCan).toBe("https://rubenhiguita.dev/lab/wasm-can/");
    expect(jsonEs.meta.endpoints.notes).toBe("https://rubenhiguita.dev/notes/");
    expect(jsonEs.meta.endpoints.notesFeed).toBe("https://rubenhiguita.dev/notes/feed.xml");
    expect(jsonEs.meta.endpoints.tools).toBe("https://rubenhiguita.dev/tools/");
    expect(jsonEs.meta.endpoints.resume).toBe("https://rubenhiguita.dev/resume/");
    expect(jsonEs.meta.endpoints.status).toBe("https://rubenhiguita.dev/status/");
    expect(jsonEs.meta.endpoints.whoami).toBe("https://rubenhiguita.dev/api/whoami");
    expect(jsonEs.meta.endpoints.notesApi).toBe("https://rubenhiguita.dev/api/notes");
    expect(jsonEs.meta.endpoints.statusApi).toBe("https://rubenhiguita.dev/api/status");
    const linkedin = jsonEs.basics.profiles.find((p) => p.network === "LinkedIn");
    expect(linkedin?.url).toBe("https://www.linkedin.com/in/rubenhiguita");

    const resEn = await exports.default.fetch("https://rubenhiguita.dev/api/profile?lang=en");
    expect(resEn.status).toBe(200);
    const jsonEn = (await resEn.json()) as {
      meta: {
        language: string;
        endpoints: {
          lab: string;
          casaCali: string;
          blueprint: string;
          wasmCan: string;
          notes: string;
          notesFeed: string;
          tools: string;
          resume: string;
          status: string;
        };
      };
    };
    expect(jsonEn.meta.language).toBe("en");
    expect(jsonEn.meta.endpoints.lab).toBe("https://rubenhiguita.dev/en/lab/");
    expect(jsonEn.meta.endpoints.casaCali).toBe("https://rubenhiguita.dev/en/lab/casa-cali/");
    expect(jsonEn.meta.endpoints.blueprint).toBe("https://rubenhiguita.dev/en/lab/blueprint/");
    expect(jsonEn.meta.endpoints.wasmCan).toBe("https://rubenhiguita.dev/en/lab/wasm-can/");
    expect(jsonEn.meta.endpoints.notes).toBe("https://rubenhiguita.dev/en/notes/");
    expect(jsonEn.meta.endpoints.notesFeed).toBe("https://rubenhiguita.dev/en/notes/feed.xml");
    expect(jsonEn.meta.endpoints.tools).toBe("https://rubenhiguita.dev/en/tools/");
    expect(jsonEn.meta.endpoints.resume).toBe("https://rubenhiguita.dev/en/resume/");
    expect(jsonEn.meta.endpoints.status).toBe("https://rubenhiguita.dev/en/status/");
  });

  it("exposes /api/health with GET, HEAD and rejects POST with 405", async () => {
    const resGet = await exports.default.fetch("https://rubenhiguita.dev/api/health");
    expect(resGet.status).toBe(200);
    const body = (await resGet.json()) as {
      status: string;
      service: string;
      edge: { colo: string; httpProtocol: string; tlsVersion: string };
      timestamp: string;
    };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("rubenhiguita-dev");
    expect(body.edge).toEqual({
      colo: "LOCAL",
      httpProtocol: "HTTP/1.1",
      tlsVersion: "NONE",
    });
    expect(typeof body.timestamp).toBe("string");

    const resHead = await exports.default.fetch("https://rubenhiguita.dev/api/health", {
      method: "HEAD",
    });
    expect(resHead.status).toBe(200);
    expect(await resHead.text()).toBe("");

    const resPost = await exports.default.fetch("https://rubenhiguita.dev/api/health", {
      method: "POST",
    });
    expect(resPost.status).toBe(405);
    expect(resPost.headers.get("Allow")).toBe("GET, HEAD");
  });

  it("caches live /api/ci telemetry, honors ETag 304, and enriches CLI dossier", async () => {
    const spy = mockGitHubAllPassing();

    const first = await exports.default.fetch("https://rubenhiguita.dev/api/ci");
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(spy).toHaveBeenCalledTimes(5);
    const etag = first.headers.get("ETag");
    expect(etag).toMatch(/^W\/"[0-9a-f]{16}"$/);

    const payload = (await first.json()) as {
      ttlSeconds: number;
      repositories: Array<{ id: string; conclusion: string }>;
    };
    expect(payload.ttlSeconds).toBe(900);
    expect(payload.repositories).toHaveLength(5);
    expect(payload.repositories.map((r) => r.id)).toContain("aegis");
    expect(payload.repositories.every((r) => r.conclusion === "success")).toBe(true);

    const second = await exports.default.fetch("https://rubenhiguita.dev/api/ci");
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Edge-Cache")).toBe("HIT");
    expect(spy).toHaveBeenCalledTimes(5);

    const notModified = await exports.default.fetch("https://rubenhiguita.dev/api/ci", {
      headers: { "If-None-Match": etag! },
    });
    expect(notModified.status).toBe(304);
    expect(await notModified.text()).toBe("");

    const cliWithCi = await exports.default.fetch("https://rubenhiguita.dev/", {
      headers: { "User-Agent": "curl/8.5.0" },
    });
    const cliText = await cliWithCi.text();
    expect(cliText).toContain("[CI CORRECTO]");
    const cctgLine = cliText.split("\n").find((line) => line.includes("CCTG")) ?? "";
    expect(cctgLine).not.toContain("[CI ");
  });

  it("does not cache degraded 403 GitHub API responses in Edge Cache", async () => {
    const spy = mockGitHubRateLimited();

    const first = await exports.default.fetch("https://rubenhiguita.dev/api/ci");
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(spy).toHaveBeenCalledTimes(5);

    const data = (await first.json()) as {
      ttlSeconds: number;
      repositories: Array<{ status: string; httpStatus?: number }>;
    };
    expect(data.ttlSeconds).toBe(60);
    expect(data.repositories.every((r) => r.status === "unknown" && r.httpStatus === 403)).toBe(
      true
    );

    const cached = await caches.default.match(
      new Request("https://rubenhiguita.dev/api/ci", { method: "GET" })
    );
    expect(cached).toBeUndefined();
  });

  it("serves public static assets and returns 404 for private/repo files", async () => {
    for (const path of [
      "/robots.txt",
      "/sitemap.xml",
      "/llms.txt",
      "/.well-known/security.txt",
      "/site.webmanifest",
      "/assets/images/icons.svg",
      "/assets/fonts/space-grotesk-latin.woff2",
      "/assets/fonts/instrument-serif-italic-latin.woff2",
    ]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${path}`);
      expect(res.status, `expected 200 for ${path}`).toBe(200);
    }

    for (const privatePath of [
      "/.git/HEAD",
      "/wrangler.jsonc",
      "/package.json",
      "/src/worker.ts",
      "/scripts/build.mjs",
      "/node_modules/vitest/package.json",
    ]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${privatePath}`);
      expect(res.status, `expected 404 for ${privatePath}`).toBe(404);
    }
  });

  it("serves all 12 bilingual Architecture Briefs and 6 static SVG diagrams with strict CSP", async () => {
    const slugs = ["webserv", "inception", "minishell", "philosophers", "aegis", "cctg"];

    for (const slug of slugs) {
      const esRes = await exports.default.fetch(`https://rubenhiguita.dev/proyectos/${slug}/`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      expect(esRes.status, `ES brief ${slug}`).toBe(200);
      expect(esRes.headers.get("Content-Type")).toContain("text/html");
      expect(esRes.headers.get("Content-Security-Policy")).not.toContain("unsafe-inline");
      const esHtml = await esRes.text();
      expect(esHtml).toContain('<html lang="es">');
      expect(esHtml).toContain("Diagrama de Arquitectura");
      expect(esHtml).toContain(`src="/assets/images/arch-${slug}.svg"`);
      if (slug !== "cctg") {
        expect(esHtml).toContain(`data-ci-repo="${slug}"`);
      } else {
        expect(esHtml).toContain("VERIFICADO LOCAL");
      }

      const enRes = await exports.default.fetch(`https://rubenhiguita.dev/en/projects/${slug}/`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      expect(enRes.status, `EN brief ${slug}`).toBe(200);
      expect(enRes.headers.get("Content-Type")).toContain("text/html");
      expect(enRes.headers.get("Content-Security-Policy")).not.toContain("unsafe-inline");
      const enHtml = await enRes.text();
      expect(enHtml).toContain('<html lang="en">');
      expect(enHtml).toContain("Architecture Diagram");
      expect(enHtml).toContain(`src="/assets/images/arch-${slug}.svg"`);
      if (slug !== "cctg") {
        expect(enHtml).toContain(`data-ci-repo="${slug}"`);
      } else {
        expect(enHtml).toContain("LOCAL VERIFIED");
      }

      const svgRes = await exports.default.fetch(
        `https://rubenhiguita.dev/assets/images/arch-${slug}.svg`
      );
      expect(svgRes.status, `SVG arch-${slug}.svg`).toBe(200);
      const svgBody = await svgRes.text();
      expect(svgBody).toContain("<svg");
      expect(svgBody).not.toContain("<script");
    }
  });

  it("serves scoped LAB_CONTENT_SECURITY_POLICY on /lab/ and space routes while keeping / and /notes/ strict", async () => {
    for (const path of [
      "/lab/",
      "/en/lab/",
      "/lab/casa-cali/",
      "/en/lab/casa-cali/",
      "/lab/blueprint/",
      "/en/lab/blueprint/",
    ]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${path}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      expect(res.status, path).toBe(200);
      const csp = res.headers.get("Content-Security-Policy") || "";
      expect(csp, path).toBe(LAB_CONTENT_SECURITY_POLICY);
      expect(csp, path).toContain("https://files.rubenhiguita.dev");
      expect(csp, path).toContain("'wasm-unsafe-eval'");
      expect(csp, path).not.toContain("'unsafe-inline'");
      expect(res.headers.get("Link"), path).toMatch(/obsidian\.css\?v=[0-9a-f]{8}>; rel=preload; as=style/);
    }

    for (const path of ["/", "/en/", "/notes/", "/en/notes/"]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${path}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      expect(res.status, path).toBe(200);
      const csp = res.headers.get("Content-Security-Policy") || "";
      expect(csp, path).toBe(SECURITY_HEADERS["Content-Security-Policy"]);
      expect(csp, path).not.toContain("'wasm-unsafe-eval'");
      expect(csp, path).not.toContain("'unsafe-inline'");
      expect(res.headers.get("Link"), path).toMatch(/obsidian\.css\?v=[0-9a-f]{8}>; rel=preload; as=style/);
    }
  });

  it("delivers /cv redirect to R2 CDN, static PDF fallback, and matching SHA256SUMS", async () => {
    const cvRedirect = await exports.default.fetch("https://rubenhiguita.dev/cv", {
      redirect: "manual",
    });
    expect(cvRedirect.status).toBe(302);
    expect(cvRedirect.headers.get("Location")).toBe(
      "https://files.rubenhiguita.dev/cv-ruben-higuita.pdf"
    );

    const pdfRes = await exports.default.fetch(
      "https://rubenhiguita.dev/assets/docs/cv-ruben-higuita.pdf"
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("Content-Type")).toContain("application/pdf");
    const pdfBuf = new Uint8Array(await pdfRes.arrayBuffer());
    expect(new TextDecoder().decode(pdfBuf.slice(0, 5))).toBe("%PDF-");

    const shaRes = await exports.default.fetch("https://rubenhiguita.dev/assets/docs/SHA256SUMS");
    expect(shaRes.status).toBe(200);
    expect(shaRes.headers.get("Content-Type")).toContain("text/plain");
    const shaText = await shaRes.text();
    expect(shaText).toMatch(/^[0-9a-f]{64}  cv-ruben-higuita\.pdf\n$/);
  });

  it("exposes /api/whoami, /whoami, and /ip with no-store and proper negotiation", async () => {
    const ipRes = await exports.default.fetch("https://rubenhiguita.dev/ip", {
      headers: { "CF-Connecting-IP": "203.0.113.42" },
    });
    expect(ipRes.status).toBe(200);
    expect(ipRes.headers.get("Cache-Control")).toBe("no-store");
    expect(ipRes.headers.get("Content-Type")).toContain("text/plain");
    expect(await ipRes.text()).toBe("203.0.113.42\n");

    const whoamiPlain = await exports.default.fetch("https://rubenhiguita.dev/whoami", {
      headers: {
        "User-Agent": "curl/8.5.0",
        "CF-Connecting-IP": "198.51.100.7",
      },
    });
    expect(whoamiPlain.status).toBe(200);
    expect(whoamiPlain.headers.get("Cache-Control")).toBe("no-store");
    expect(whoamiPlain.headers.get("Content-Type")).toContain("text/plain");
    const plainText = await whoamiPlain.text();
    expect(plainText).toContain("ip: 198.51.100.7");
    expect(plainText).toContain("colo:");

    const whoamiJson = await exports.default.fetch("https://rubenhiguita.dev/whoami", {
      headers: {
        "User-Agent": "curl/8.5.0",
        Accept: "application/json",
        "CF-Connecting-IP": "198.51.100.8",
      },
    });
    expect(whoamiJson.status).toBe(200);
    expect(whoamiJson.headers.get("Content-Type")).toContain("application/json");
    const parsedWhoami = (await whoamiJson.json()) as { ip: string; colo: string };
    expect(parsedWhoami.ip).toBe("198.51.100.8");

    const apiWhoami = await exports.default.fetch("https://rubenhiguita.dev/api/whoami");
    expect(apiWhoami.status).toBe(200);
    expect(apiWhoami.headers.get("Cache-Control")).toBe("no-store");
    expect(apiWhoami.headers.get("Content-Type")).toContain("application/json");
    const apiParsed = (await apiWhoami.json()) as { ip: string };
    expect(apiParsed.ip).toBe("127.0.0.1");

    for (const path of ["/api/whoami", "/whoami", "/ip"]) {
      const postRes = await exports.default.fetch(`https://rubenhiguita.dev${path}`, {
        method: "POST",
      });
      expect(postRes.status, path).toBe(405);
      expect(postRes.headers.get("Allow"), path).toBe("GET, HEAD");
    }
  });

  it("exposes filterable /api/notes with query params and 405 on POST", async () => {
    const allRes = await exports.default.fetch("https://rubenhiguita.dev/api/notes");
    expect(allRes.status).toBe(200);
    expect(allRes.headers.get("Cache-Control")).toBe("public, max-age=300");
    const allData = (await allRes.json()) as { total: number; filtered: number; notes: Array<{ id: string }> };
    expect(allData.total).toBeGreaterThanOrEqual(1);
    expect(allData.filtered).toBe(allData.total);

    const tagRes = await exports.default.fetch("https://rubenhiguita.dev/api/notes?tag=ADR");
    expect(tagRes.status).toBe(200);
    const tagData = (await tagRes.json()) as { filtered: number; notes: Array<{ id: string }> };
    expect(tagData.filtered).toBeGreaterThanOrEqual(1);
    expect(tagData.notes.some((n) => n.id === "adr-0001")).toBe(true);

    const qRes = await exports.default.fetch("https://rubenhiguita.dev/api/notes?q=vault");
    expect(qRes.status).toBe(200);
    const qData = (await qRes.json()) as { filtered: number };
    expect(qData.filtered).toBeGreaterThanOrEqual(1);

    const emptyRes = await exports.default.fetch("https://rubenhiguita.dev/api/notes?tag=nonexistent-tag-xyz");
    expect(emptyRes.status).toBe(200);
    const emptyData = (await emptyRes.json()) as { total: number; filtered: number; notes: unknown[] };
    expect(emptyData.filtered).toBe(0);
    expect(emptyData.notes).toEqual([]);

    const postRes = await exports.default.fetch("https://rubenhiguita.dev/api/notes", { method: "POST" });
    expect(postRes.status).toBe(405);
    expect(postRes.headers.get("Allow")).toBe("GET, HEAD");
  });

  it("serves /api/status live-fallback without KV and KV-backed snapshots with ETag 304", async () => {
    mockGitHubAndR2(200);

    const fallbackRes = await exports.default.fetch("https://rubenhiguita.dev/api/status");
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.headers.get("Cache-Control")).toBe("public, max-age=60");
    const fallbackData = (await fallbackRes.json()) as {
      overall: string;
      mode: string;
      intervalMinutes: number;
      r2: { host: string; status: string; httpStatus: number };
      ci: { repositories: Array<{ id: string }> };
      kvBudget: { cron: string; writesPerDay: number; dailyLimit: number; percentOfQuota: number };
    };
    expect(fallbackData.mode).toBe("live-fallback");
    expect(fallbackData.overall).toBe("ok");
    expect(fallbackData.intervalMinutes).toBe(15);
    expect(fallbackData.r2.host).toBe("files.rubenhiguita.dev");
    expect(fallbackData.r2.status).toBe("ok");
    expect(fallbackData.r2.httpStatus).toBe(200);
    expect(fallbackData.ci.repositories).toHaveLength(5);
    expect(fallbackData.kvBudget).toEqual({
      cron: "*/15 * * * *",
      writesPerDay: 96,
      dailyLimit: 1000,
      percentOfQuota: 9.6,
    });

    const postRes = await exports.default.fetch("https://rubenhiguita.dev/api/status", { method: "POST" });
    expect(postRes.status).toBe(405);
    expect(postRes.headers.get("Allow")).toBe("GET, HEAD");

    // Test scheduled() KV write + 96-sample ring buffer cap + KV-backed ETag 304
    const { kv, store, putCalls } = createMockKv();
    const env = { STATUS_KV: kv } as WorkerEnv;
    const dummyCtx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
    const dummyController = { scheduledTime: Date.now(), cron: "*/15 * * * *" } as ScheduledController;

    // Seed 96 existing samples to verify ring buffer cap
    const seededHistory = Array.from({ length: 96 }, (_, i) => ({
      ts: `2026-12-26T00:${String(i % 60).padStart(2, "0")}:00Z`,
      overall: "ok",
      r2Status: "ok",
      r2HttpStatus: 200,
      r2LatencyMs: 25,
      ciPassing: 5,
      ciFailing: 0,
      ciTotal: 5,
    }));
    store.set(
      "status:snapshot",
      JSON.stringify({
        overall: "ok",
        mode: "kv",
        checkedAt: "2026-12-26T23:45:00Z",
        intervalMinutes: 15,
        uptimePercent: 100,
        samplesCount: 96,
        edge: { status: "ok", colo: "CRON" },
        r2: { host: "files.rubenhiguita.dev", status: "ok", httpStatus: 200, latencyMs: 25 },
        ci: { repositories: [] },
        history: seededHistory,
        kvBudget: { cron: "*/15 * * * *", writesPerDay: 96, dailyLimit: 1000, percentOfQuota: 9.6 },
      })
    );

    await worker.scheduled(dummyController, env, dummyCtx);
    expect(putCalls).toHaveLength(1);
    expect(putCalls[0]!.key).toBe("status:snapshot");
    expect(putCalls[0]!.options?.expirationTtl).toBe(172800);

    const saved = JSON.parse(putCalls[0]!.value) as { history: Array<{ ts: string }>; samplesCount: number };
    expect(saved.history).toHaveLength(96);
    expect(saved.samplesCount).toBe(96);
    expect(saved.history[0]!.ts).toBe(seededHistory[1]!.ts);

    const kvRes = await worker.fetch(new Request("https://rubenhiguita.dev/api/status"), env, dummyCtx);
    expect(kvRes.status).toBe(200);
    expect(kvRes.headers.get("X-Status-Source")).toBe("kv");
    expect(kvRes.headers.get("Cache-Control")).toBe("public, max-age=300");
    const etag = kvRes.headers.get("ETag");
    expect(etag).toMatch(/^W\/"[0-9a-f]{16}"$/);
    const kvData = (await kvRes.json()) as { mode: string; samplesCount: number };
    expect(kvData.mode).toBe("kv");
    expect(kvData.samplesCount).toBe(96);

    const notModified = await worker.fetch(
      new Request("https://rubenhiguita.dev/api/status", { headers: { "If-None-Match": etag! } }),
      env,
      dummyCtx
    );
    expect(notModified.status).toBe(304);
    expect(await notModified.text()).toBe("");
  });

  it("serves /tools/, /resume/, /status/, /lab/wasm-can/, and Atom feeds with proper CSP", async () => {
    for (const path of ["/tools/", "/en/tools/", "/resume/", "/en/resume/", "/status/", "/en/status/"]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${path}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      expect(res.status, path).toBe(200);
      expect(res.headers.get("Content-Security-Policy"), path).toBe(
        SECURITY_HEADERS["Content-Security-Policy"]
      );
    }

    for (const path of ["/lab/wasm-can/", "/en/lab/wasm-can/"]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${path}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      expect(res.status, path).toBe(200);
      expect(res.headers.get("Content-Security-Policy"), path).toBe(LAB_CONTENT_SECURITY_POLICY);
    }

    for (const path of ["/notes/feed.xml", "/en/notes/feed.xml"]) {
      const res = await exports.default.fetch(`https://rubenhiguita.dev${path}`);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("Content-Type"), path).toContain("application/atom+xml");
      const xml = await res.text();
      expect(xml, path).toContain('xmlns="http://www.w3.org/2005/Atom"');
    }

    const wasmRes = await exports.default.fetch("https://rubenhiguita.dev/assets/wasm/aegis-can.wasm");
    expect(wasmRes.status).toBe(200);
    expect(wasmRes.headers.get("Content-Type")).toContain("application/wasm");
  });
});
