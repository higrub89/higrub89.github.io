import { exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAB_CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from "../src/headers";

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
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("googleapis");
    expect(csp).not.toContain("cdnjs");

    const link = resEs.headers.get("Link") || "";
    expect(link).toMatch(/obsidian\.css\?v=[0-9a-f]{8}>; rel=preload; as=style/);
    expect(link).toContain("/assets/fonts/cinzel-latin.woff2");
    expect(link).not.toContain("googleapis");

    const htmlEs = await resEs.text();
    expect(htmlEs).toContain('<html lang="es">');
    expect(htmlEs).toContain("Doctrina de Ingeniería");

    const resEn = await exports.default.fetch("https://rubenhiguita.dev/en/", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    expect(resEn.status).toBe(200);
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
    expect(bodyEs).toContain("https://rubenhiguita.dev/proyectos/webserv/");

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
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/notes/");
    expect(bodyEn).toContain("https://rubenhiguita.dev/en/projects/webserv/");
  });

  it("serves JSON Resume profile on Accept: application/json and /api/profile", async () => {
    const resNegotiated = await exports.default.fetch("https://rubenhiguita.dev/", {
      headers: { Accept: "application/json" },
    });
    expect(resNegotiated.status).toBe(200);
    expect(resNegotiated.headers.get("Content-Type")).toContain("application/json");
    const jsonEs = (await resNegotiated.json()) as {
      basics: { profiles: Array<{ network: string; url: string }> };
      meta: {
        language: string;
        endpoints: {
          cv: string;
          cvSha256: string;
          lab: string;
          casaCali: string;
          blueprint: string;
          notes: string;
        };
      };
    };
    expect(jsonEs.meta.language).toBe("es");
    expect(jsonEs.meta.endpoints.cv).toBe("https://rubenhiguita.dev/cv");
    expect(jsonEs.meta.endpoints.cvSha256).toBe("https://rubenhiguita.dev/assets/docs/SHA256SUMS");
    expect(jsonEs.meta.endpoints.lab).toBe("https://rubenhiguita.dev/lab/");
    expect(jsonEs.meta.endpoints.casaCali).toBe("https://rubenhiguita.dev/lab/casa-cali/");
    expect(jsonEs.meta.endpoints.blueprint).toBe("https://rubenhiguita.dev/lab/blueprint/");
    expect(jsonEs.meta.endpoints.notes).toBe("https://rubenhiguita.dev/notes/");
    const linkedin = jsonEs.basics.profiles.find((p) => p.network === "LinkedIn");
    expect(linkedin?.url).toBe("https://www.linkedin.com/in/rubenhiguita");

    const resEn = await exports.default.fetch("https://rubenhiguita.dev/api/profile?lang=en");
    expect(resEn.status).toBe(200);
    const jsonEn = (await resEn.json()) as {
      meta: {
        language: string;
        endpoints: { lab: string; casaCali: string; blueprint: string; notes: string };
      };
    };
    expect(jsonEn.meta.language).toBe("en");
    expect(jsonEn.meta.endpoints.lab).toBe("https://rubenhiguita.dev/en/lab/");
    expect(jsonEn.meta.endpoints.casaCali).toBe("https://rubenhiguita.dev/en/lab/casa-cali/");
    expect(jsonEn.meta.endpoints.blueprint).toBe("https://rubenhiguita.dev/en/lab/blueprint/");
    expect(jsonEn.meta.endpoints.notes).toBe("https://rubenhiguita.dev/en/notes/");
  });

  it("exposes /api/health with GET, HEAD and rejects POST with 405", async () => {
    const resGet = await exports.default.fetch("https://rubenhiguita.dev/api/health");
    expect(resGet.status).toBe(200);
    const body = (await resGet.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("rubenhiguita-dev");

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
    expect(spy).toHaveBeenCalledTimes(4);
    const etag = first.headers.get("ETag");
    expect(etag).toMatch(/^W\/"[0-9a-f]{16}"$/);

    const payload = (await first.json()) as {
      ttlSeconds: number;
      repositories: Array<{ id: string; conclusion: string }>;
    };
    expect(payload.ttlSeconds).toBe(900);
    expect(payload.repositories).toHaveLength(4);
    expect(payload.repositories.every((r) => r.conclusion === "success")).toBe(true);

    const second = await exports.default.fetch("https://rubenhiguita.dev/api/ci");
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Edge-Cache")).toBe("HIT");
    expect(spy).toHaveBeenCalledTimes(4);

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
  });

  it("does not cache degraded 403 GitHub API responses in Edge Cache", async () => {
    const spy = mockGitHubRateLimited();

    const first = await exports.default.fetch("https://rubenhiguita.dev/api/ci");
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(spy).toHaveBeenCalledTimes(4);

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
      "/assets/fonts/cinzel-latin.woff2",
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

  it("serves all 8 bilingual Architecture Briefs and 4 static SVG diagrams with strict CSP", async () => {
    const slugs = ["webserv", "inception", "minishell", "philosophers"];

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
      expect(esHtml).toContain(`data-ci-repo="${slug}"`);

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
      expect(enHtml).toContain(`data-ci-repo="${slug}"`);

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
});
