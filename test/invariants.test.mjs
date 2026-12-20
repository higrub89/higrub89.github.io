import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { brotliCompressSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relPath) => readFileSync(resolve(ROOT, relPath), "utf8");

function parseGlobalHeadersBlock(headersFile) {
  const lines = headersFile.split(/\r?\n/);
  const result = {};
  let inGlobal = false;
  for (const line of lines) {
    if (line.trim() === "/*") {
      inGlobal = true;
      continue;
    }
    if (inGlobal) {
      if (!line.trim()) {
        break;
      }
      if (/^\S/.test(line)) {
        break;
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

test("security headers parity between _headers and src/headers.ts", () => {
  const fileHeaders = parseGlobalHeadersBlock(read("_headers"));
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
  assert.ok(!fileHeaders["Content-Security-Policy"].includes("googleapis"));
  assert.ok(!fileHeaders["Content-Security-Policy"].includes("cdnjs"));
});

test("asset cache-buster parity across generated HTML and src/generated-assets.ts", () => {
  const generatedTs = read("src/generated-assets.ts");
  const cssMatch = generatedTs.match(/CSS_ASSET_PATH = "([^"]+)"/);
  const jsMatch = generatedTs.match(/JS_ASSET_PATH = "([^"]+)"/);
  assert.ok(cssMatch?.[1], "Missing CSS_ASSET_PATH");
  assert.ok(jsMatch?.[1], "Missing JS_ASSET_PATH");

  for (const htmlPath of ["dist/index.html", "dist/en/index.html", "dist/404.html"]) {
    const html = read(htmlPath);
    assert.ok(html.includes(`href="${cssMatch[1]}"`), `${htmlPath} missing exact CSS version`);
  }
  for (const htmlPath of ["dist/index.html", "dist/en/index.html"]) {
    const html = read(htmlPath);
    assert.ok(html.includes(`src="${jsMatch[1]}"`), `${htmlPath} missing exact JS version`);
  }
});

test("zero third-party runtime origins, zero inline styles, and zero legacy references", () => {
  const forbiddenPatterns = [
    /fonts\.googleapis\.com/i,
    /fonts\.gstatic\.com/i,
    /cdnjs\.cloudflare\.com/i,
    /higrub89\.github\.io/i,
    /hotmail\.com/i,
    /linkedin\.com\/in\/higrub89/i,
  ];

  const prodFiles = [
    "dist/index.html",
    "dist/en/index.html",
    "dist/404.html",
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

  for (const htmlFile of ["dist/index.html", "dist/en/index.html", "dist/404.html"]) {
    const html = read(htmlFile);
    assert.doesNotMatch(html, /<style[\s>]/i, `Inline <style> found in ${htmlFile}`);
    assert.doesNotMatch(html, /\sstyle=/i, `Inline style="" attribute found in ${htmlFile}`);
  }

  const telemetryJs = read("assets/js/telemetry.js");
  assert.doesNotMatch(telemetryJs, /\.style\./, "telemetry.js must not mutate inline styles");
});

test("strict language separation in ES and EN pages", () => {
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
  ];

  for (const phrase of requiredSpanish) {
    assert.ok(htmlEs.includes(phrase), `Missing Spanish phrase "${phrase}" in dist/index.html`);
  }

  assert.ok(htmlEn.includes("The Engineering Doctrine"));
  assert.ok(htmlEn.includes("Operational Arsenal"));
  assert.ok(htmlEn.includes("Skip to main content"));
});

test("accessibility landmarks, structured data, manifest, and payload budget", () => {
  for (const htmlFile of ["dist/index.html", "dist/en/index.html"]) {
    const html = read(htmlFile);
    assert.ok(html.includes('<main id="main">'), `${htmlFile} missing <main id="main">`);
    assert.ok(html.includes('class="skip-link"'), `${htmlFile} missing skip link`);
    assert.ok(html.includes('aria-live="polite"'), `${htmlFile} missing aria-live on CI badges`);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch?.[1], `${htmlFile} missing JSON-LD`);
    const ld = JSON.parse(ldMatch[1]);
    assert.equal(ld["@context"], "https://schema.org");
    assert.ok(
      ld["@graph"][0].sameAs.includes("https://www.linkedin.com/in/rubenhiguita"),
      `${htmlFile} JSON-LD LinkedIn URL must be rubenhiguita`
    );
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
});
