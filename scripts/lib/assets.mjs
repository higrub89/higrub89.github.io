import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const DIST = resolve(ROOT, "dist");

export const SITE_ORIGIN = "https://rubenhiguita.dev";
export const LINKEDIN_URL = "https://www.linkedin.com/in/rubenhiguita";
export const GITHUB_URL = "https://github.com/higrub89";
export const EMAIL = "contact@rubenhiguita.dev";
export const SITEMAP_LASTMOD = "2026-12-27";
export const LAB_LASTMOD = "2026-12-27";
export const CV_REL_PATH = "assets/docs/cv-ruben-higuita.pdf";
export const CV_FILENAME = "cv-ruben-higuita.pdf";
export const MODEL_VIEWER_REL_PATH = "assets/js/model-viewer.min.js";
export const MODEL_VIEWER_SOURCE = resolve(
  ROOT,
  "node_modules/@google/model-viewer/dist/model-viewer.min.js"
);

// Explicit fail-closed whitelist of static public files/directories copied into dist/
export const PUBLIC_STATIC_WHITELIST = [
  "_headers",
  "_redirects",
  "robots.txt",
  "llms.txt",
  "site.webmanifest",
  ".well-known/security.txt",
  "assets/js/cmdk.js",
  "assets/js/lab-viewer.js",
  "assets/js/lab-wasm.js",
  "assets/js/stage.js",
  "assets/js/status.js",
  "assets/js/telemetry.js",
  "assets/js/tools-core.mjs",
  "assets/js/tools.js",
  "assets/wasm/aegis-can.wasm",
  "assets/fonts",
  "assets/images",
  "assets/media",
  CV_REL_PATH,
];

let cachedManifest = null;

export function minifyCss(css) {
  return (
    css
      .replaceAll(/\/\*[\s\S]*?\*\//g, "")
      .replaceAll(/\r?\n/g, " ")
      .replaceAll(/\s{2,}/g, " ")
      .replaceAll(/\s*([{};,])\s*/g, "$1")
      .replaceAll(/:\s+/g, ":")
      .replaceAll(/;}/g, "}")
      .trim() + "\n"
  );
}

export function sha256Bytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function sha256File(relPath) {
  return sha256Bytes(readFileSync(resolve(ROOT, relPath)));
}

export function hashFile(relPath) {
  return sha256File(relPath).slice(0, 8);
}

export function sriSha384(bytes) {
  return `sha384-${createHash("sha384").update(bytes).digest("base64")}`;
}

export function sriFile(relPath) {
  return sriSha384(readFileSync(resolve(ROOT, relPath)));
}

export function loadMediaManifest() {
  if (cachedManifest !== null) {
    return cachedManifest;
  }
  const manifestPath = resolve(ROOT, "content/media-manifest.json");
  if (!existsSync(manifestPath)) {
    cachedManifest = { assets: {} };
    return cachedManifest;
  }
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
    cachedManifest = parsed && typeof parsed === "object" ? parsed : { assets: {} };
  } catch {
    cachedManifest = { assets: {} };
  }
  return cachedManifest;
}

export function resolveMediaUrl(filename) {
  const manifest = loadMediaManifest();
  const entry = manifest.assets?.[filename];
  if (entry && typeof entry.url === "string" && entry.url.length > 0) {
    return entry.url;
  }
  return `/assets/media/${filename}`;
}
