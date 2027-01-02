import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { brotliCompressSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relPath) => readFileSync(resolve(ROOT, relPath), "utf8");

const PROJECT_SLUGS = ["webserv", "inception", "minishell", "philosophers", "aegis", "cctg"];
const CI_TRACKED_SLUGS = ["webserv", "inception", "minishell", "philosophers", "aegis"];
const ES_BRIEF_FILES = PROJECT_SLUGS.map((slug) => `dist/proyectos/${slug}/index.html`);
const EN_BRIEF_FILES = PROJECT_SLUGS.map((slug) => `dist/en/projects/${slug}/index.html`);
const NOTES_HTML = ["dist/notes/index.html", "dist/en/notes/index.html"];
const TOOLS_HTML = ["dist/tools/index.html", "dist/en/tools/index.html"];
const RESUME_HTML = ["dist/resume/index.html", "dist/en/resume/index.html"];
const STATUS_HTML = ["dist/status/index.html", "dist/en/status/index.html"];
const LAB_HTML = [
  "dist/lab/index.html",
  "dist/en/lab/index.html",
  "dist/lab/casa-cali/index.html",
  "dist/en/lab/casa-cali/index.html",
  "dist/lab/blueprint/index.html",
  "dist/en/lab/blueprint/index.html",
  "dist/lab/wasm-can/index.html",
  "dist/en/lab/wasm-can/index.html",
];
const ALL_CONTENT_HTML = [
  "dist/index.html",
  "dist/en/index.html",
  ...ES_BRIEF_FILES,
  ...EN_BRIEF_FILES,
];
const ALL_HTML = [
  ...ALL_CONTENT_HTML,
  ...NOTES_HTML,
  ...TOOLS_HTML,
  ...RESUME_HTML,
  ...STATUS_HTML,
  ...LAB_HTML,
  "dist/404.html",
];

function parseHeadersBlock(headersFile, pathPattern) {
  const lines = headersFile.split(/\r?\n/);
  const result = {};
  let inBlock = false;
  for (const line of lines) {
    if (line.trim() === pathPattern) {
      inBlock = true;
      continue;
    }
    if (inBlock) {
      if (!line.trim()) {
        break;
      }
      if (/^\S/.test(line)) {
        break;
      }
      if (line.trim().startsWith("! ")) {
        continue;
      }
      const idx = line.indexOf(":");
      assert.ok(idx > 0, `Malformed header line: ${line}`);
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      result[key] = value;
    }
  }
  return result;
}

test("security headers parity between _headers and src/headers.ts, plus CV headers and redirect", () => {
  const headersRaw = read("_headers");
  const fileHeaders = parseHeadersBlock(headersRaw, "/*");
  const workerHeadersSrc = read("src/headers.ts");

  for (const [key, value] of Object.entries(fileHeaders)) {
    assert.ok(
      workerHeadersSrc.includes(`"${key}":`),
      `Header ${key} missing in src/headers.ts`
    );
    assert.ok(
      workerHeadersSrc.includes(value),
      `Header value mismatch for ${key} between _headers and src/headers.ts`
    );
  }

  assert.ok(!fileHeaders["Content-Security-Policy"].includes("unsafe-inline"));
  assert.ok(!fileHeaders["Content-Security-Policy"].includes("wasm-unsafe-eval"));
  assert.ok(!fileHeaders["Content-Security-Policy"].includes("files.rubenhiguita.dev"));
  assert.ok(!fileHeaders["Content-Security-Policy"].includes("googleapis"));
  assert.ok(!fileHeaders["Content-Security-Policy"].includes("cdnjs"));
  assert.ok(
    fileHeaders["Content-Security-Policy"].includes("require-trusted-types-for 'script'"),
    "Default CSP must require Trusted Types for scripts"
  );
  assert.ok(
    fileHeaders["Content-Security-Policy"].includes("trusted-types 'none'"),
    "Default CSP must enforce trusted-types 'none'"
  );

  const labCspMatch = workerHeadersSrc.match(/export const LAB_CONTENT_SECURITY_POLICY =\s*"([^"]+)"/);
  assert.ok(labCspMatch?.[1], "Missing LAB_CONTENT_SECURITY_POLICY in src/headers.ts");
  const labCsp = labCspMatch[1];
  for (const labPath of ["/lab/*", "/en/lab/*"]) {
    const labHeaders = parseHeadersBlock(headersRaw, labPath);
    assert.ok(
      new RegExp(`${labPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\r?\\n\\s+! Content-Security-Policy`).test(headersRaw),
      `${labPath} must detach inherited Content-Security-Policy before overriding`
    );
    assert.equal(
      labHeaders["Content-Security-Policy"],
      labCsp,
      `CSP mismatch for ${labPath} between _headers and LAB_CONTENT_SECURITY_POLICY`
    );
  }
  assert.match(labCsp, /img-src[^;]*https:\/\/files\.rubenhiguita\.dev/, "LAB CSP img-src must allow files.rubenhiguita.dev");
  assert.match(labCsp, /media-src[^;]*https:\/\/files\.rubenhiguita\.dev/, "LAB CSP media-src must allow files.rubenhiguita.dev");
  assert.match(labCsp, /connect-src[^;]*https:\/\/files\.rubenhiguita\.dev/, "LAB CSP connect-src must allow files.rubenhiguita.dev");
  assert.ok(labCsp.includes("'wasm-unsafe-eval'"), "LAB CSP must include 'wasm-unsafe-eval'");
  assert.match(labCsp, /'sha256-[A-Za-z0-9+/=]+'/, "LAB CSP must include SHA-256 style hash");
  assert.ok(!labCsp.includes("'unsafe-inline'"), "LAB CSP must not include 'unsafe-inline'");
  assert.ok(!labCsp.includes("'unsafe-eval'"), "LAB CSP must not include 'unsafe-eval'");
  assert.ok(
    !labCsp.includes("trusted-types 'none'"),
    "LAB CSP must not include trusted-types 'none' (preserved for @google/model-viewer)"
  );
  assert.ok(
    !labCsp.includes("require-trusted-types-for"),
    "LAB CSP must not include require-trusted-types-for (preserved for @google/model-viewer)"
  );

  assert.ok(headersRaw.includes("/assets/docs/*.pdf"), "_headers missing PDF block");
  assert.ok(headersRaw.includes("Content-Type: application/pdf"), "_headers missing PDF Content-Type");
  assert.ok(headersRaw.includes("/assets/docs/SHA256SUMS"), "_headers missing SHA256SUMS block");

  const wasmHeaders = parseHeadersBlock(headersRaw, "/assets/wasm/*");
  assert.equal(wasmHeaders["Content-Type"], "application/wasm", "_headers missing WASM Content-Type");
  assert.equal(
    wasmHeaders["Cache-Control"],
    "public, max-age=31536000, immutable",
    "_headers missing WASM immutable Cache-Control"
  );
  for (const feedPath of ["/notes/feed.xml", "/en/notes/feed.xml"]) {
    const feedHeaders = parseHeadersBlock(headersRaw, feedPath);
    assert.equal(
      feedHeaders["Content-Type"],
      "application/atom+xml; charset=utf-8",
      `_headers missing Atom Content-Type for ${feedPath}`
    );
    assert.equal(
      feedHeaders["Cache-Control"],
      "public, max-age=3600",
      `_headers missing Atom Cache-Control for ${feedPath}`
    );
  }

  const redirectsRaw = read("_redirects");
  assert.ok(
    redirectsRaw.includes("/cv https://files.rubenhiguita.dev/cv-ruben-higuita.pdf 302"),
    "_redirects missing /cv 302 redirect to R2 custom domain"
  );
  assert.ok(
    redirectsRaw.includes("/aegis https://github.com/higrub89/aegis-critical-systems 302"),
    "_redirects missing /aegis redirect"
  );
  assert.ok(
    redirectsRaw.includes("/cctg https://github.com/higrub89/vehicle-can-telemetry-gateway 302"),
    "_redirects missing /cctg redirect"
  );
});

test("asset cache-buster parity across all generated HTML pages and src/generated-assets.ts", () => {
  const generatedTs = read("src/generated-assets.ts");
  const cssMatch = generatedTs.match(/CSS_ASSET_PATH = "([^"]+)"/);
  const jsMatch = generatedTs.match(/JS_ASSET_PATH = "([^"]+)"/);
  assert.ok(cssMatch?.[1], "Missing CSS_ASSET_PATH");
  assert.ok(jsMatch?.[1], "Missing JS_ASSET_PATH");

  for (const htmlPath of ALL_HTML) {
    const html = read(htmlPath);
    assert.ok(html.includes(`href="${cssMatch[1]}"`), `${htmlPath} missing exact CSS version`);
  }
  for (const htmlPath of ALL_CONTENT_HTML) {
    const html = read(htmlPath);
    assert.ok(html.includes(`src="${jsMatch[1]}"`), `${htmlPath} missing exact JS version`);
  }
});

test("zero third-party runtime origins, zero inline styles, clean static SVGs, and zero legacy references", () => {
  const forbiddenPatterns = [
    /fonts\.googleapis\.com/i,
    /fonts\.gstatic\.com/i,
    /cdnjs\.cloudflare\.com/i,
    /higrub89\.github\.io/i,
    /hotmail\.com/i,
    /linkedin\.com\/in\/higrub89/i,
  ];

  const prodFiles = [
    ...ALL_HTML,
    "dist/llms.txt",
    "dist/_redirects",
    "dist/sitemap.xml",
    "dist/.well-known/security.txt",
  ];

  for (const file of prodFiles) {
    const content = read(file);
    for (const pattern of forbiddenPatterns) {
      assert.doesNotMatch(content, pattern, `Forbidden pattern ${pattern} found in ${file}`);
    }
  }

  for (const htmlFile of ALL_HTML) {
    const html = read(htmlFile);
    assert.doesNotMatch(html, /<style[\s>]/i, `Inline <style> found in ${htmlFile}`);
    assert.doesNotMatch(html, /\sstyle=/i, `Inline style="" attribute found in ${htmlFile}`);
  }

  for (const slug of PROJECT_SLUGS) {
    const svgPath = `dist/assets/images/arch-${slug}.svg`;
    const svg = read(svgPath);
    assert.ok(svg.includes('viewBox="0 0 960 440"'), `${svgPath} missing canonical viewBox`);
    assert.doesNotMatch(svg, /<script[\s>]/i, `${svgPath} must not contain <script>`);
    assert.doesNotMatch(svg, /\son[a-z]+\s*=/i, `${svgPath} must not contain inline event handlers`);
    assert.doesNotMatch(svg, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/i, `${svgPath} must not reference external URLs`);
  }

  const trustedTypesSinks =
    /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\s*\(|new\s+Function|DOMParser|createContextualFragment|setAttribute\s*\(\s*["']style["']|style\.cssText|\bsrcdoc\b/i;
  for (const jsFile of [
    "assets/js/telemetry.js",
    "assets/js/cmdk.js",
    "assets/js/stage.js",
    "assets/js/lab-viewer.js",
    "assets/js/tools.js",
    "assets/js/status.js",
    "assets/js/lab-wasm.js",
  ]) {
    const jsSource = read(jsFile);
    assert.doesNotMatch(jsSource, /\.style\./, `${jsFile} must not mutate inline styles`);
    assert.doesNotMatch(
      jsSource,
      trustedTypesSinks,
      `${jsFile} must not contain Trusted Types sink patterns`
    );
  }
});

test("strict language separation and reciprocal hreflang across landing and all 12 architecture briefs", () => {
  const htmlEs = read("dist/index.html");
  const htmlEn = read("dist/en/index.html");

  const forbiddenEnglishInEs = [
    "The Engineering Doctrine",
    "Operational Arsenal",
    "Verification &amp; Technical Matrix",
    "Zero-Leak Architecture",
    "Tactical Concurrency",
    "Minimalist Elegance",
    "CI PENDING",
    "Systems Engineer ·",
    "DEFENSE &amp; EMBEDDED",
    "Architecture brief",
  ];

  for (const phrase of forbiddenEnglishInEs) {
    assert.ok(!htmlEs.includes(phrase), `Untranslated English phrase "${phrase}" in dist/index.html`);
  }

  const requiredSpanish = [
    "Doctrina de Ingeniería",
    "Arsenal Operativo",
    "Matriz Técnica y de Verificación",
    "Arquitectura Cero Fugas",
    "Concurrencia Táctica",
    "Elegancia Minimalista",
    "CI PENDIENTE",
    "Ir al contenido principal",
    "Ver arquitectura",
    'href="/cv"',
  ];

  for (const phrase of requiredSpanish) {
    assert.ok(htmlEs.includes(phrase), `Missing Spanish phrase "${phrase}" in dist/index.html`);
  }

  assert.ok(htmlEn.includes("The Engineering Doctrine"));
  assert.ok(htmlEn.includes("Operational Arsenal"));
  assert.ok(htmlEn.includes("Skip to main content"));
  assert.ok(htmlEn.includes("Architecture brief"));
  assert.ok(htmlEn.includes('href="/cv"'));

  const forbiddenInEsBriefs = [
    "Architecture Brief",
    "Architecture Diagram",
    "Technical Specifications",
    "Design Invariants",
    "Architecture Decision Records",
    "Continuous Verification",
    "Source on GitHub",
    "Back to operational arsenal",
    "Other Architecture Briefs",
    "CI PENDING",
    "Skip to main content",
  ];

  const requiredInEsBriefsBase = [
    '<html lang="es">',
    "Diagrama de Arquitectura",
    "Especificaciones Técnicas",
    "Invariantes y Disciplina de Diseño",
    "Decisiones de Arquitectura",
    "Verificación Continua y Auditoría",
    "Repositorio en GitHub",
    "Volver al arsenal operativo",
    "Otras Fichas de Arquitectura",
    'href="/cv"',
  ];

  const requiredInEnBriefsBase = [
    '<html lang="en">',
    "Architecture Diagram",
    "Technical Specifications",
    "Design Invariants &amp; Discipline",
    "Architecture Decision Records (ADR)",
    "Continuous Verification &amp; CI",
    "Source on GitHub",
    "Back to operational arsenal",
    "Other Architecture Briefs",
    'href="/cv"',
  ];

  const forbiddenInEnBriefs = [
    "Diagrama de Arquitectura",
    "Especificaciones Técnicas",
    "Decisiones de Arquitectura",
    "Verificación Continua",
    "Volver al arsenal operativo",
    "CI PENDIENTE",
    "VERIFICADO LOCAL",
  ];

  for (const slug of PROJECT_SLUGS) {
    assert.ok(htmlEs.includes(`href="/proyectos/${slug}/"`), `dist/index.html missing ES brief link for ${slug}`);
    assert.ok(htmlEn.includes(`href="/en/projects/${slug}/"`), `dist/en/index.html missing EN brief link for ${slug}`);

    const esBrief = read(`dist/proyectos/${slug}/index.html`);
    const enBrief = read(`dist/en/projects/${slug}/index.html`);
    const esUrl = `https://rubenhiguita.dev/proyectos/${slug}/`;
    const enUrl = `https://rubenhiguita.dev/en/projects/${slug}/`;
    const isCiTracked = CI_TRACKED_SLUGS.includes(slug);

    for (const phrase of forbiddenInEsBriefs) {
      assert.ok(!esBrief.includes(phrase), `Untranslated English "${phrase}" in dist/proyectos/${slug}/index.html`);
    }
    for (const phrase of requiredInEsBriefsBase) {
      assert.ok(esBrief.includes(phrase), `Missing Spanish "${phrase}" in dist/proyectos/${slug}/index.html`);
    }
    for (const phrase of requiredInEnBriefsBase) {
      assert.ok(enBrief.includes(phrase), `Missing English "${phrase}" in dist/en/projects/${slug}/index.html`);
    }
    for (const phrase of forbiddenInEnBriefs) {
      assert.ok(!enBrief.includes(phrase), `Untranslated Spanish "${phrase}" in dist/en/projects/${slug}/index.html`);
    }

    if (isCiTracked) {
      assert.ok(esBrief.includes("CI PENDIENTE"), `Missing CI PENDIENTE in ES ${slug}`);
      assert.ok(enBrief.includes("CI PENDING"), `Missing CI PENDING in EN ${slug}`);
    } else {
      assert.ok(!esBrief.includes("CI PENDIENTE"), `Non-CI brief ES ${slug} must not show CI PENDIENTE`);
      assert.ok(!enBrief.includes("CI PENDING"), `Non-CI brief EN ${slug} must not show CI PENDING`);
      assert.ok(esBrief.includes("VERIFICADO LOCAL"), `Non-CI brief ES ${slug} missing VERIFICADO LOCAL`);
      assert.ok(enBrief.includes("LOCAL VERIFIED"), `Non-CI brief EN ${slug} missing LOCAL VERIFIED`);
      assert.ok(!esBrief.includes(`data-ci-repo="${slug}"`), `Non-CI brief ES ${slug} must not poll CI`);
      assert.ok(!enBrief.includes(`data-ci-repo="${slug}"`), `Non-CI brief EN ${slug} must not poll CI`);
    }

    for (const [label, html] of [
      [`ES ${slug}`, esBrief],
      [`EN ${slug}`, enBrief],
    ]) {
      assert.ok(
        html.includes(`<link rel="alternate" hreflang="es" href="${esUrl}">`),
        `${label} missing hreflang="es"`
      );
      assert.ok(
        html.includes(`<link rel="alternate" hreflang="en" href="${enUrl}">`),
        `${label} missing hreflang="en"`
      );
      assert.ok(
        html.includes(`<link rel="alternate" hreflang="x-default" href="${esUrl}">`),
        `${label} missing hreflang="x-default"`
      );
      assert.ok(
        html.includes(`src="/assets/images/arch-${slug}.svg"`),
        `${label} missing architecture diagram img`
      );
      if (isCiTracked) {
        assert.ok(
          html.includes(`data-ci-repo="${slug}"`),
          `${label} missing live CI telemetry hook`
        );
      }
    }
  }
});

test("bilingual Blender Lab includes restored videos, optimized GLB, interactive viewer, and architecture brief", () => {
  const labEs = read("dist/lab/index.html");
  const labEn = read("dist/en/lab/index.html");
  const restoredMedia = [
    "assets/media/casa-construccion-orbita.webm",
    "assets/media/casa-construccion-orbita.mp4",
    "assets/media/casa-construccion-orbita-poster.webp",
    "assets/media/casa-construccion.mp4",
    "assets/media/casa-construccion-poster.webp",
    "assets/media/casa-cali-film.mp4",
    "assets/media/casa-cali-film-poster.webp",
    "assets/media/casa-noche-fachada.webp",
    "assets/media/casa-noche-isometrica.webp",
    "assets/media/casa-noche-terraza.webp",
    "assets/media/blueprint-hero.mp4",
    "assets/media/blueprint-hero-poster.webp",
    "assets/media/blueprint-courtyard.mp4",
    "assets/media/blueprint-courtyard-poster.webp",
    "assets/media/blueprint-villa.mp4",
    "assets/media/blueprint-villa-poster.webp",
    "assets/media/blueprint-apartment.mp4",
    "assets/media/blueprint-apartment-poster.webp",
  ];
  for (const asset of [
    ...restoredMedia,
    "assets/media/casa-isometrica.webp",
    "assets/media/manuela-beltran-cali.glb",
    "assets/css/lab-viewer.css",
    "assets/js/model-viewer.min.js",
    "assets/js/lab-viewer.js",
  ]) {
    assert.ok(existsSync(resolve(ROOT, `dist/${asset}`)), `Missing ${asset}`);
  }
  assert.ok(
    !existsSync(resolve(ROOT, "assets/media/casa-construccion-premium.gif")),
    "casa-construccion-premium.gif must not exist in assets/media/"
  );
  assert.ok(
    !existsSync(resolve(ROOT, "dist/assets/media/casa-construccion-premium.gif")),
    "casa-construccion-premium.gif must not exist in dist/assets/media/"
  );
  for (const removed of [
    "assets/media/casa-before-after.webp",
    "assets/media/casa-before-after-wipe.mp4",
    "assets/media/casa-before-after-wipe-poster.webp",
  ]) {
    assert.ok(!existsSync(resolve(ROOT, removed)), `${removed} must remain removed`);
    assert.ok(!existsSync(resolve(ROOT, `dist/${removed}`)), `dist/${removed} must remain removed`);
  }
  for (const [label, html] of [["ES", labEs], ["EN", labEn]]) {
    for (const media of restoredMedia) {
      assert.ok(html.includes(`/${media}`), `${label} missing reference to /${media}`);
    }
    assert.ok(html.includes('src="/assets/media/manuela-beltran-cali.glb"'), `${label} missing 3D model`);
    assert.ok(html.includes('poster="/assets/media/casa-isometrica.webp"'), `${label} missing model-viewer poster`);
    assert.ok(html.includes('data-action="context"'), `${label} missing neighbor toggle`);
    assert.ok(html.includes('data-action="rotate"'), `${label} missing rotation toggle`);
    assert.ok(html.includes('data-action="info"'), `${label} missing project data control`);
    assert.ok(html.includes("Terraza BBQ") || html.includes("BBQ terrace"), `${label} missing camera presets`);
    assert.ok(html.includes('data-mood="night"'), `${label} missing lighting presets`);
    assert.match(html, /slot="ar-button"/, `${label} missing AR control`);
    assert.doesNotMatch(html, /casa-construccion-premium\.gif/i, `${label} must not reference legacy GIF`);
    assert.doesNotMatch(html, /casa-before-after|street\s+view/i, `${label} must not reference Street View comparison assets`);
    assert.doesNotMatch(html, /ajax\.googleapis\.com|unpkg\.com|jsdelivr\.net/i, `${label} must keep the viewer local`);
  }
  assert.ok(labEs.includes("Explora el edificio"));
  assert.ok(labEn.includes("Explore the building"));

  assert.ok(labEs.includes("arquitectura escrita como código"));
  assert.ok(labEs.includes("siete auditorías geométricas"));
  assert.ok(labEs.includes("Ver Blueprint en GitHub"));
  assert.ok(labEn.includes("architecture as code"));
  assert.ok(labEn.includes("seven geometry audits"));
  assert.ok(labEn.includes("View Blueprint on GitHub"));
});

test("CV PDF binary and SHA256SUMS integrity", () => {
  const pdfBytes = readFileSync(resolve(ROOT, "dist/assets/docs/cv-ruben-higuita.pdf"));
  assert.ok(pdfBytes.length > 10_000, "CV PDF appears unexpectedly small");
  assert.equal(pdfBytes.subarray(0, 5).toString("ascii"), "%PDF-", "CV file must be a valid PDF");

  const actualHash = createHash("sha256").update(pdfBytes).digest("hex");
  const shaFile = read("dist/assets/docs/SHA256SUMS");
  assert.equal(
    shaFile,
    `${actualHash}  cv-ruben-higuita.pdf\n`,
    "dist/assets/docs/SHA256SUMS does not match actual PDF SHA-256"
  );
});

test("llms.txt uses standard Markdown link syntax and lists all briefs and CV", () => {
  const llms = read("dist/llms.txt");
  assert.match(llms, /\[[^\]]+\]\(https:\/\//, "llms.txt must contain Markdown links");

  // Ensure every https:// URL in llms.txt is enclosed in a Markdown link (no bare URLs)
  const strippedLinks = llms.replaceAll(/\[[^\]]+\]\(https:\/\/[^)]+\)/g, "");
  assert.doesNotMatch(
    strippedLinks,
    /https?:\/\//,
    "llms.txt must not contain bare unlinked URLs"
  );

  for (const requiredUrl of [
    "https://rubenhiguita.dev/",
    "https://rubenhiguita.dev/en/",
    "https://rubenhiguita.dev/tools/",
    "https://rubenhiguita.dev/en/tools/",
    "https://rubenhiguita.dev/resume/",
    "https://rubenhiguita.dev/en/resume/",
    "https://rubenhiguita.dev/status/",
    "https://rubenhiguita.dev/en/status/",
    "https://rubenhiguita.dev/lab/",
    "https://rubenhiguita.dev/en/lab/",
    "https://rubenhiguita.dev/lab/casa-cali/",
    "https://rubenhiguita.dev/en/lab/casa-cali/",
    "https://rubenhiguita.dev/lab/blueprint/",
    "https://rubenhiguita.dev/en/lab/blueprint/",
    "https://rubenhiguita.dev/lab/wasm-can/",
    "https://rubenhiguita.dev/en/lab/wasm-can/",
    "https://rubenhiguita.dev/notes/",
    "https://rubenhiguita.dev/en/notes/",
    "https://rubenhiguita.dev/notes/feed.xml",
    "https://rubenhiguita.dev/en/notes/feed.xml",
    "https://rubenhiguita.dev/api/whoami",
    "https://rubenhiguita.dev/api/notes",
    "https://rubenhiguita.dev/api/status",
    "https://rubenhiguita.dev/cv",
    "https://rubenhiguita.dev/assets/docs/SHA256SUMS",
    ...PROJECT_SLUGS.map((slug) => `https://rubenhiguita.dev/proyectos/${slug}/`),
    ...PROJECT_SLUGS.map((slug) => `https://rubenhiguita.dev/en/projects/${slug}/`),
  ]) {
    assert.ok(llms.includes(`(${requiredUrl})`), `llms.txt missing Markdown link to ${requiredUrl}`);
  }
});

test("sitemap.xml contains all 30 canonical URLs with reciprocal hreflang", () => {
  const rootSitemap = read("sitemap.xml");
  const distSitemap = read("dist/sitemap.xml");
  assert.equal(distSitemap, rootSitemap, "dist/sitemap.xml drifted from root sitemap.xml");

  const locMatches = [...distSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locMatches.length, 30, `Expected 30 URLs in sitemap.xml, found ${locMatches.length}`);

  const expectedUrls = [
    "https://rubenhiguita.dev/",
    "https://rubenhiguita.dev/en/",
    "https://rubenhiguita.dev/tools/",
    "https://rubenhiguita.dev/en/tools/",
    "https://rubenhiguita.dev/resume/",
    "https://rubenhiguita.dev/en/resume/",
    "https://rubenhiguita.dev/status/",
    "https://rubenhiguita.dev/en/status/",
    "https://rubenhiguita.dev/lab/",
    "https://rubenhiguita.dev/en/lab/",
    "https://rubenhiguita.dev/lab/casa-cali/",
    "https://rubenhiguita.dev/en/lab/casa-cali/",
    "https://rubenhiguita.dev/lab/blueprint/",
    "https://rubenhiguita.dev/en/lab/blueprint/",
    "https://rubenhiguita.dev/lab/wasm-can/",
    "https://rubenhiguita.dev/en/lab/wasm-can/",
    "https://rubenhiguita.dev/notes/",
    "https://rubenhiguita.dev/en/notes/",
    ...PROJECT_SLUGS.map((slug) => `https://rubenhiguita.dev/proyectos/${slug}/`),
    ...PROJECT_SLUGS.map((slug) => `https://rubenhiguita.dev/en/projects/${slug}/`),
  ];

  for (const url of expectedUrls) {
    assert.ok(locMatches.includes(url), `sitemap.xml missing <loc>${url}</loc>`);
  }

  for (const slug of PROJECT_SLUGS) {
    const esUrl = `https://rubenhiguita.dev/proyectos/${slug}/`;
    const enUrl = `https://rubenhiguita.dev/en/projects/${slug}/`;
    assert.ok(distSitemap.includes(`hreflang="es" href="${esUrl}"`));
    assert.ok(distSitemap.includes(`hreflang="en" href="${enUrl}"`));
    assert.ok(distSitemap.includes(`hreflang="x-default" href="${esUrl}"`));
  }
  for (const [esPath, enPath] of [
    ["/tools/", "/en/tools/"],
    ["/resume/", "/en/resume/"],
    ["/status/", "/en/status/"],
    ["/lab/", "/en/lab/"],
    ["/lab/casa-cali/", "/en/lab/casa-cali/"],
    ["/lab/blueprint/", "/en/lab/blueprint/"],
    ["/lab/wasm-can/", "/en/lab/wasm-can/"],
    ["/notes/", "/en/notes/"],
  ]) {
    assert.ok(distSitemap.includes(`hreflang="es" href="https://rubenhiguita.dev${esPath}"`));
    assert.ok(distSitemap.includes(`hreflang="en" href="https://rubenhiguita.dev${enPath}"`));
    assert.ok(distSitemap.includes(`hreflang="x-default" href="https://rubenhiguita.dev${esPath}"`));
  }
  assert.match(distSitemap, /<loc>https:\/\/rubenhiguita\.dev\/lab\/<\/loc>\s*<lastmod>2026-12-27<\/lastmod>/);
  assert.match(distSitemap, /<loc>https:\/\/rubenhiguita\.dev\/lab\/wasm-can\/<\/loc>\s*<lastmod>2026-12-27<\/lastmod>/);
});

test("accessibility landmarks, structured data, manifest, and payload budget", () => {
  for (const htmlFile of ALL_CONTENT_HTML) {
    const html = read(htmlFile);
    assert.ok(html.includes('<main id="main">'), `${htmlFile} missing <main id="main">`);
    assert.ok(html.includes('class="skip-link"'), `${htmlFile} missing skip link`);
    if (!htmlFile.includes("/cctg/")) {
      assert.ok(html.includes('aria-live="polite"'), `${htmlFile} missing aria-live on CI badges`);
    }

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch?.[1], `${htmlFile} missing JSON-LD`);
    const ld = JSON.parse(ldMatch[1]);
    assert.equal(ld["@context"], "https://schema.org");
  }

  for (const htmlFile of ["dist/index.html", "dist/en/index.html"]) {
    const html = read(htmlFile);
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const ld = JSON.parse(ldMatch[1]);
    assert.ok(
      ld["@graph"][0].sameAs.includes("https://www.linkedin.com/in/rubenhiguita"),
      `${htmlFile} JSON-LD LinkedIn URL must be rubenhiguita`
    );
  }

  for (const htmlFile of [...ES_BRIEF_FILES, ...EN_BRIEF_FILES]) {
    const html = read(htmlFile);
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const ld = JSON.parse(ldMatch[1]);
    assert.equal(ld["@graph"][0]["@type"], "TechArticle", `${htmlFile} JSON-LD should be TechArticle`);
    assert.equal(ld["@graph"][1]["@type"], "BreadcrumbList", `${htmlFile} JSON-LD should include BreadcrumbList`);
  }

  const manifest = JSON.parse(read("dist/site.webmanifest"));
  assert.equal(manifest.start_url, "/");

  const coreFiles = [
    "dist/index.html",
    "dist/assets/css/obsidian.css",
    "dist/assets/js/telemetry.js",
    "dist/assets/images/icons.svg",
  ];
  const corePayloadBytes = coreFiles.reduce(
    (sum, file) => sum + statSync(resolve(ROOT, file)).size,
    0
  );
  const coreBrotliBytes = coreFiles.reduce(
    (sum, file) => sum + brotliCompressSync(readFileSync(resolve(ROOT, file))).length,
    0
  );

  assert.ok(
    corePayloadBytes < 55 * 1024,
    `Core uncompressed payload ${corePayloadBytes} bytes exceeded 55 KiB budget`
  );
  assert.ok(
    coreBrotliBytes < 14 * 1024,
    `Core Brotli payload ${coreBrotliBytes} bytes exceeded 14 KiB budget`
  );

  const fullLandingFiles = [
    ...coreFiles,
    "dist/assets/css/cmdk.css",
    "dist/assets/js/cmdk.js",
    "dist/assets/js/stage.js",
  ];
  const fullLandingBytes = fullLandingFiles.reduce(
    (sum, file) => sum + statSync(resolve(ROOT, file)).size,
    0
  );
  const fullLandingBrotliBytes = fullLandingFiles.reduce(
    (sum, file) => sum + brotliCompressSync(readFileSync(resolve(ROOT, file))).length,
    0
  );

  assert.ok(
    fullLandingBytes < 85 * 1024,
    `Full landing uncompressed payload ${fullLandingBytes} bytes exceeded 85 KiB budget`
  );
  assert.ok(
    fullLandingBrotliBytes < 20 * 1024,
    `Full landing Brotli payload ${fullLandingBrotliBytes} bytes exceeded 20 KiB budget`
  );

  const heroMonolithPath = resolve(ROOT, "dist/assets/images/hero-monolith.webp");
  assert.ok(existsSync(heroMonolithPath), "Missing dist/assets/images/hero-monolith.webp");
  const heroMonolithBytes = statSync(heroMonolithPath).size;
  assert.ok(
    heroMonolithBytes < 60 * 1024,
    `hero-monolith.webp ${heroMonolithBytes} bytes exceeded 60 KiB budget`
  );

  for (const fontRel of [
    "dist/assets/fonts/space-grotesk-latin.woff2",
    "dist/assets/fonts/instrument-serif-italic-latin.woff2",
    "dist/assets/fonts/inter-latin.woff2",
    "dist/assets/fonts/jetbrains-mono-latin.woff2",
  ]) {
    const absFont = resolve(ROOT, fontRel);
    assert.ok(existsSync(absFont), `${fontRel} missing in dist/`);
    assert.equal(
      readFileSync(absFont).subarray(0, 4).toString("ascii"),
      "wOF2",
      `${fontRel} invalid WOFF2 magic header`
    );
  }
  assert.ok(
    !existsSync(resolve(ROOT, "dist/assets/fonts/cinzel-latin.woff2")),
    "Unused cinzel-latin.woff2 must not ship in dist/"
  );
  for (const homeFile of ["dist/index.html", "dist/en/index.html"]) {
    assert.ok(
      read(homeFile).includes('class="editorial-accent"'),
      `${homeFile} missing .editorial-accent`
    );
  }
});

test("vault notes index pages enforce strict CSP, cache-busting, and reciprocal hreflang", () => {
  const generatedTs = read("src/generated-assets.ts");
  const cssMatch = generatedTs.match(/CSS_ASSET_PATH = "([^"]+)"/);
  assert.ok(cssMatch?.[1], "Missing CSS_ASSET_PATH");

  const notesEs = read("dist/notes/index.html");
  const notesEn = read("dist/en/notes/index.html");
  const manifest = JSON.parse(read("content/vault-notes.json"));
  assert.ok(Array.isArray(manifest.notes), "content/vault-notes.json must expose notes array");

  for (const [label, html] of [
    ["ES notes", notesEs],
    ["EN notes", notesEn],
  ]) {
    const feedPath = label === "ES notes" ? "/notes/feed.xml" : "/en/notes/feed.xml";
    assert.ok(html.includes(`href="${cssMatch[1]}"`), `${label} missing exact CSS version`);
    assert.ok(html.includes('<main id="main">'), `${label} missing <main id="main">`);
    assert.ok(
      html.includes(`type="application/atom+xml"`),
      `${label} missing Atom feed alternate link`
    );
    assert.ok(html.includes(`href="${feedPath}"`), `${label} missing link to ${feedPath}`);
    assert.ok(
      html.includes('<link rel="alternate" hreflang="es" href="https://rubenhiguita.dev/notes/">'),
      `${label} missing hreflang="es"`
    );
    assert.ok(
      html.includes('<link rel="alternate" hreflang="en" href="https://rubenhiguita.dev/en/notes/">'),
      `${label} missing hreflang="en"`
    );
    assert.doesNotMatch(html, /<style[\s>]/i, `${label} must not contain inline <style>`);
    assert.doesNotMatch(html, /\sstyle=/i, `${label} must not contain inline style=""`);
    assert.doesNotMatch(html, /<script[\s>]/i, `${label} must remain zero-JS`);
  }

  for (const note of manifest.notes) {
    assert.ok(notesEs.includes(note.title), `ES notes missing exported note: ${note.title}`);
    assert.ok(notesEn.includes(note.title), `EN notes missing exported note: ${note.title}`);
  }
});

test("Blender Lab pages are CSP-safe, local-only, and reference optimized GLB and existing assets", () => {
  for (const [label, path, lang] of [
    ["ES lab", "dist/lab/index.html", "es"],
    ["EN lab", "dist/en/lab/index.html", "en"],
  ]) {
    const html = read(path);
    assert.ok(html.includes(`<html lang="${lang}">`), `${label} wrong lang`);
    assert.ok(html.includes('<link rel="alternate" hreflang="es" href="https://rubenhiguita.dev/lab/">'));
    assert.ok(html.includes('<link rel="alternate" hreflang="en" href="https://rubenhiguita.dev/en/lab/">'));
    assert.doesNotMatch(html, /<style[\s>]/i, `${label} must not contain inline <style>`);
    assert.doesNotMatch(html, /\sstyle=/i, `${label} must not contain inline style=""`);
    assert.match(html, /<model-viewer\b/, `${label} missing interactive model viewer`);
    assert.ok(html.includes('poster="/assets/media/casa-isometrica.webp"'), `${label} missing poster`);
    assert.match(html, /<link rel="stylesheet" href="\/assets\/css\/lab-viewer\.css\?v=[a-f0-9]+" integrity="sha384-[A-Za-z0-9+/=]+">/);
    assert.match(html, /<script type="module" src="\/assets\/js\/model-viewer\.min\.js\?v=[a-f0-9]+" integrity="sha384-[A-Za-z0-9+/=]+"><\/script>/);
    assert.match(html, /<script type="module" src="\/assets\/js\/lab-viewer\.js\?v=[a-f0-9]+" integrity="sha384-[A-Za-z0-9+/=]+"><\/script>/);
    assert.doesNotMatch(html, /crossorigin="anonymous"/i, `${label} must not include crossorigin="anonymous"`);
    assert.doesNotMatch(html, /https?:\/\/(?:ajax\.googleapis\.com|unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)/i, `${label} must not reference external CDNs`);
    for (const m of html.matchAll(/(?:src|poster)="(\/assets\/media\/[^"]+)"/g)) {
      assert.ok(existsSync(resolve(ROOT, "dist", m[1].slice(1))), `${label} missing ${m[1]}`);
    }
  }
  const mediaFiles = readdirSync(resolve(ROOT, "dist/assets/media"));
  assert.deepEqual(mediaFiles.filter((file) => /\.gif$/i.test(file)), []);

  const glbBytes = readFileSync(resolve(ROOT, "dist/assets/media/manuela-beltran-cali.glb"));
  assert.equal(glbBytes.readUInt32LE(0), 0x46546c67, "GLB magic header mismatch");
  const jsonChunkLen = glbBytes.readUInt32LE(12);
  const glbJson = JSON.parse(glbBytes.subarray(20, 20 + jsonChunkLen).toString("utf8"));
  const primitives = (glbJson.meshes ?? []).reduce(
    (sum, mesh) => sum + (mesh.primitives?.length ?? 0),
    0
  );
  assert.ok(primitives <= 35, `Expected GLB primitives <= 35, got ${primitives}`);
  assert.ok(
    (glbJson.nodes ?? []).some((node) => node.name === "Entorno_Vecinos"),
    "GLB missing Entorno_Vecinos node"
  );
});

test("premium visual showcase, dedicated 3D space pages, interactive controls, and media manifest", () => {
  for (const [label, path, casaHref] of [
    ["ES home", "dist/index.html", "/lab/casa-cali/"],
    ["EN home", "dist/en/index.html", "/en/lab/casa-cali/"],
  ]) {
    const html = read(path);
    assert.ok(html.includes('class="site-nav'), `${label} missing .site-nav`);
    assert.ok(html.includes('class="visual-showcase'), `${label} missing .visual-showcase`);
    assert.ok(html.includes(`href="${casaHref}"`), `${label} missing link to ${casaHref}`);
    assert.ok(html.includes('class="band-light"'), `${label} missing .band-light`);
    assert.ok(html.includes('class="hero-canvas"'), `${label} missing .hero-canvas`);
    assert.ok(
      html.includes('src="/assets/images/hero-monolith.webp"'),
      `${label} missing /assets/images/hero-monolith.webp`
    );
    const controlsMatch = html.match(/<div\b[^>]*class="[^"]*\bcinema-controls\b[^"]*"[^>]*>/);
    assert.ok(controlsMatch, `${label} missing .cinema-controls`);
    assert.match(
      controlsMatch[0],
      /\bhidden\b/,
      `${label} .cinema-controls must include hidden attribute`
    );
    const sceneButtons = [...html.matchAll(/<button\b[^>]*\bdata-cinema-scene="[^"]+"/g)];
    assert.equal(
      sceneButtons.length,
      3,
      `${label} expected 3 data-cinema-scene buttons, found ${sceneButtons.length}`
    );
  }

  for (const [label, path, casaHref, bpHref] of [
    ["ES lab index", "dist/lab/index.html", "/lab/casa-cali/", "/lab/blueprint/"],
    ["EN lab index", "dist/en/lab/index.html", "/en/lab/casa-cali/", "/en/lab/blueprint/"],
  ]) {
    const html = read(path);
    assert.ok(html.includes('class="lab-catalog"'), `${label} missing .lab-catalog`);
    assert.ok(html.includes(`href="${casaHref}"`), `${label} missing link to ${casaHref}`);
    assert.ok(html.includes(`href="${bpHref}"`), `${label} missing link to ${bpHref}`);
  }

  for (const [label, path] of [
    ["ES Casa Cali", "dist/lab/casa-cali/index.html"],
    ["EN Casa Cali", "dist/en/lab/casa-cali/index.html"],
  ]) {
    const html = read(path);
    const hotspots = [...html.matchAll(/slot="hotspot-/g)];
    assert.equal(hotspots.length, 4, `${label} expected 4 declarative hotspots, found ${hotspots.length}`);
    assert.ok(html.includes('data-action="hotspots"'), `${label} missing hotspots toggle`);
    assert.ok(html.includes('data-action="fullscreen"'), `${label} missing fullscreen toggle`);
    assert.ok(html.includes('class="ba-compare"'), `${label} missing .ba-compare slider`);
    assert.ok(html.includes('class="ba-range"'), `${label} missing .ba-range input`);
    assert.ok(html.includes('class="lab-zoom-trigger"'), `${label} missing .lab-zoom-trigger`);
    assert.match(html, /<dialog[^>]*id="lab-lightbox"/, `${label} missing <dialog id="lab-lightbox">`);
  }

  const blueprintFilms = [
    "blueprint-hero.mp4",
    "blueprint-courtyard.mp4",
    "blueprint-villa.mp4",
    "blueprint-apartment.mp4",
    "casa-construccion.mp4",
    "casa-cali-film.mp4",
  ];
  for (const [label, path] of [
    ["ES Blueprint", "dist/lab/blueprint/index.html"],
    ["EN Blueprint", "dist/en/lab/blueprint/index.html"],
  ]) {
    const html = read(path);
    for (const film of blueprintFilms) {
      assert.ok(html.includes(film), `${label} missing Blueprint film ${film}`);
    }
    assert.ok(html.includes("https://github.com/Nyxera0x/blueprint"), `${label} missing Blueprint GitHub link`);
  }

  const manifest = JSON.parse(read("content/media-manifest.json"));
  assert.equal(manifest.version, 1, "media-manifest version must be 1");
  assert.equal(manifest.bucket, "rubenhiguita-files", "media-manifest bucket mismatch");
  assert.ok(
    typeof manifest.maxBucketBytes === "number" && manifest.maxBucketBytes <= 9126805504,
    `media-manifest maxBucketBytes exceeds 9126805504: ${manifest.maxBucketBytes}`
  );
  assert.ok(
    typeof manifest.maxFileBytes === "number" && manifest.maxFileBytes <= 536870912,
    `media-manifest maxFileBytes exceeds 536870912: ${manifest.maxFileBytes}`
  );
  assert.ok(
    manifest.assets && typeof manifest.assets === "object" && Object.keys(manifest.assets).length > 0,
    "media-manifest assets must be a non-empty object"
  );

  // 3rd Lab catalog card (AEGIS CAN-FD Wasm)
  assert.ok(read("dist/lab/index.html").includes('href="/lab/wasm-can/"'), "ES lab index missing wasm-can card");
  assert.ok(read("dist/en/lab/index.html").includes('href="/en/lab/wasm-can/"'), "EN lab index missing wasm-can card");
});

test("Atom feeds, zero-JS resume pages, tools, status, and AEGIS WASM binary invariants", () => {
  const manifest = JSON.parse(read("content/vault-notes.json"));
  for (const [label, path, selfUrl] of [
    ["ES Atom feed", "dist/notes/feed.xml", "https://rubenhiguita.dev/notes/feed.xml"],
    ["EN Atom feed", "dist/en/notes/feed.xml", "https://rubenhiguita.dev/en/notes/feed.xml"],
  ]) {
    const xml = read(path);
    assert.ok(xml.includes('xmlns="http://www.w3.org/2005/Atom"'), `${label} missing Atom namespace`);
    assert.ok(xml.includes(`<id>${selfUrl}</id>`), `${label} missing self id`);
    for (const note of manifest.notes) {
      assert.ok(xml.includes(note.title), `${label} missing note ${note.title}`);
    }
  }

  for (const resumeFile of RESUME_HTML) {
    const html = read(resumeFile);
    assert.ok(html.includes('<main id="main"'), `${resumeFile} missing <main id="main">`);
    assert.doesNotMatch(html, /<script[\s>]/i, `${resumeFile} must remain zero-JS`);
    assert.match(html, /\/assets\/css\/resume\.css\?v=[a-f0-9]{8}/, `${resumeFile} missing hashed resume.css`);
  }

  for (const toolsFile of TOOLS_HTML) {
    const html = read(toolsFile);
    assert.ok(html.includes('<main id="main">'), `${toolsFile} missing <main id="main">`);
    assert.match(html, /\/assets\/css\/tools\.css\?v=[a-f0-9]{8}/, `${toolsFile} missing hashed tools.css`);
    assert.match(html, /\/assets\/js\/tools\.js\?v=[a-f0-9]{8}/, `${toolsFile} missing hashed tools.js`);
  }
  assert.ok(existsSync(resolve(ROOT, "dist/assets/js/tools-core.mjs")), "dist missing tools-core.mjs");

  for (const statusFile of STATUS_HTML) {
    const html = read(statusFile);
    assert.ok(html.includes('<main id="main">'), `${statusFile} missing <main id="main">`);
    assert.match(html, /\/assets\/css\/status\.css\?v=[a-f0-9]{8}/, `${statusFile} missing hashed status.css`);
    assert.match(html, /\/assets\/js\/status\.js\?v=[a-f0-9]{8}/, `${statusFile} missing hashed status.js`);
  }

  const wasmPath = resolve(ROOT, "dist/assets/wasm/aegis-can.wasm");
  assert.ok(existsSync(wasmPath), "dist missing aegis-can.wasm");
  const wasmBytes = readFileSync(wasmPath);
  assert.equal(wasmBytes.readUInt32LE(0), 0x6d736100, "aegis-can.wasm magic header must be \\0asm (0x6d736100 LE)");

  for (const wasmHtmlPath of ["dist/lab/wasm-can/index.html", "dist/en/lab/wasm-can/index.html"]) {
    const html = read(wasmHtmlPath);
    assert.match(html, /\/assets\/css\/lab-wasm\.css\?v=[a-f0-9]{8}/, `${wasmHtmlPath} missing hashed lab-wasm.css`);
    assert.match(html, /\/assets\/js\/lab-wasm\.js\?v=[a-f0-9]{8}/, `${wasmHtmlPath} missing hashed lab-wasm.js`);
    assert.match(html, /\/assets\/wasm\/aegis-can\.wasm\?v=[a-f0-9]{8}/, `${wasmHtmlPath} missing hashed aegis-can.wasm`);
  }
});

test("SRI sha384 parity across all 31 HTML pages and zero-JS isolation", () => {
  assert.equal(ALL_HTML.length, 31, `Expected 31 pages in ALL_HTML, found ${ALL_HTML.length}`);

  const sriCache = new Map();
  const computeDistSri = (assetUrl, htmlFile) => {
    const relPath = assetUrl.split("?")[0].replace(/^\/+/, "");
    if (sriCache.has(relPath)) {
      return sriCache.get(relPath);
    }
    const absPath = resolve(ROOT, "dist", relPath);
    assert.ok(existsSync(absPath), `${htmlFile}: referenced asset dist/${relPath} does not exist`);
    const digest = `sha384-${createHash("sha384").update(readFileSync(absPath)).digest("base64")}`;
    sriCache.set(relPath, digest);
    return digest;
  };

  for (const htmlFile of ALL_HTML) {
    const html = read(htmlFile);
    const stylesheetTags = [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/gi)].map(
      (m) => m[0]
    );
    assert.ok(stylesheetTags.length > 0, `${htmlFile} must include at least one stylesheet link`);

    for (const tag of stylesheetTags) {
      const hrefMatch = tag.match(/\bhref="([^"]+)"/i);
      assert.ok(hrefMatch?.[1], `${htmlFile}: stylesheet tag missing href: ${tag}`);
      const integrityMatch = tag.match(/\bintegrity="(sha384-[A-Za-z0-9+/=]+)"/i);
      assert.ok(integrityMatch?.[1], `${htmlFile}: stylesheet tag missing sha384 integrity: ${tag}`);
      assert.doesNotMatch(
        tag,
        /\bcrossorigin\b/i,
        `${htmlFile}: stylesheet tag must not include crossorigin: ${tag}`
      );
      assert.equal(
        integrityMatch[1],
        computeDistSri(hrefMatch[1], htmlFile),
        `${htmlFile}: SRI mismatch for stylesheet ${hrefMatch[1]}`
      );
    }

    const scriptTags = [...html.matchAll(/<script\b[^>]*\bsrc="[^"]+"[^>]*>/gi)].map((m) => m[0]);
    for (const tag of scriptTags) {
      const srcMatch = tag.match(/\bsrc="([^"]+)"/i);
      assert.ok(srcMatch?.[1], `${htmlFile}: script tag missing src: ${tag}`);
      const integrityMatch = tag.match(/\bintegrity="(sha384-[A-Za-z0-9+/=]+)"/i);
      assert.ok(integrityMatch?.[1], `${htmlFile}: script tag missing sha384 integrity: ${tag}`);
      assert.doesNotMatch(
        tag,
        /\bcrossorigin\b/i,
        `${htmlFile}: script tag must not include crossorigin: ${tag}`
      );
      assert.equal(
        integrityMatch[1],
        computeDistSri(srcMatch[1], htmlFile),
        `${htmlFile}: SRI mismatch for script ${srcMatch[1]}`
      );
    }
  }

  const ZERO_JS_HTML = [
    "dist/notes/index.html",
    "dist/en/notes/index.html",
    "dist/resume/index.html",
    "dist/en/resume/index.html",
    "dist/lab/blueprint/index.html",
    "dist/en/lab/blueprint/index.html",
    "dist/404.html",
  ];
  for (const htmlFile of ZERO_JS_HTML) {
    const html = read(htmlFile);
    assert.doesNotMatch(html, /<script\b/i, `${htmlFile} must remain zero-JS (no <script> tags)`);
    assert.ok(!html.includes("cmdk.css"), `${htmlFile} must not include cmdk.css`);
  }
});
