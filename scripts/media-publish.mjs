#!/usr/bin/env node
/**
 * Deterministic media audit & Cloudflare R2 publisher for lab assets.
 * Zero external npm dependencies (uses node:crypto, node:fs, node:child_process).
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT_DIR = path.resolve(import.meta.dirname, "..");
const MEDIA_DIR = path.join(ROOT_DIR, "assets", "media");
const MANIFEST_PATH = path.join(ROOT_DIR, "content", "media-manifest.json");

const DEFAULT_MAX_BUCKET_BYTES = 9_126_805_504; // 8.5 GiB safety cap (10 GB-month free tier)
const DEFAULT_MAX_FILE_BYTES = 536_870_912; // 512 MiB per-file CDN cache limit
const CACHE_CONTROL_IMMUTABLE = "public, max-age=31536000, immutable";
const FFMPEG_BIN = "/usr/bin/ffmpeg";

const MIME_TYPES = new Map([
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".mov", "video/quicktime"],
  [".webp", "image/webp"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
  [".avif", "image/avif"],
  [".glb", "model/gltf-binary"],
  [".gltf", "model/gltf+json"],
  [".pdf", "application/pdf"],
]);

function formatBytes(bytes) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GiB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(2)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${bytes} B`;
}

function sha256Prefix(filePath, length = 8) {
  const hash = createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex").slice(0, length);
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES.get(ext) ?? "application/octet-stream";
}

function loadManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Manifest not found: ${MANIFEST_PATH}`);
  }
  const raw = fs.readFileSync(MANIFEST_PATH, "utf8");
  const parsed = JSON.parse(raw);
  if (parsed.version !== 1 || !parsed.assets || typeof parsed.assets !== "object") {
    throw new Error("Invalid media-manifest.json schema (expected version: 1 and assets object).");
  }
  return parsed;
}

function saveManifestAtomic(manifest) {
  const sortedAssets = Object.fromEntries(
    Object.keys(manifest.assets)
      .sort()
      .map((key) => [key, manifest.assets[key]])
  );
  const payload = JSON.stringify({ ...manifest, assets: sortedAssets }, null, 2) + "\n";
  const tmpPath = `${MANIFEST_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, MANIFEST_PATH);
}

function printHelp() {
  console.log(`Usage:
  node scripts/media-publish.mjs --audit
  node scripts/media-publish.mjs --publish <localPath> --space <slug> [options]
  node scripts/media-publish.mjs --help

Commands & Options:
  --audit                 Audit assets/media/, media-manifest.json, and R2 free-tier headroom.
  --publish <localPath>   Validate and upload a media asset to Cloudflare R2 (Standard class).
  --space <slug>          Lab space slug for the R2 key: lab/<slug>/<baseName>.<hash>.<ext>.
  --name <baseName>       Override output base filename (sanitized, without extension).
  --optimize-video        Transcode video via ${FFMPEG_BIN} (H.264 faststart yuv420p) + .webp poster.
  --dry-run               Validate, compute key/hash, and check caps without uploading or writing.
  --help                  Show this usage summary.

Guards:
  Per-file CDN cache limit : 512 MiB (${DEFAULT_MAX_FILE_BYTES} bytes)
  R2 bucket safety cap     : 8.5 GiB (${DEFAULT_MAX_BUCKET_BYTES} bytes)
  Cache-Control            : ${CACHE_CONTROL_IMMUTABLE}`);
}

function runAudit() {
  const manifest = loadManifest();
  const maxBucketBytes = manifest.maxBucketBytes ?? DEFAULT_MAX_BUCKET_BYTES;
  const maxFileBytes = manifest.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const errors = [];

  const diskFiles = fs.existsSync(MEDIA_DIR)
    ? fs
        .readdirSync(MEDIA_DIR)
        .filter((name) => fs.statSync(path.join(MEDIA_DIR, name)).isFile())
        .sort()
    : [];
  const diskSet = new Set(diskFiles);

  let localTotalBytes = 0;
  let r2TotalBytes = 0;

  for (const filename of diskFiles) {
    const fullPath = path.join(MEDIA_DIR, filename);
    const bytes = fs.statSync(fullPath).size;
    const sha256 = sha256Prefix(fullPath);
    localTotalBytes += bytes;

    if (bytes > maxFileBytes) {
      errors.push(`Local file exceeds 512 MiB limit: ${filename} (${formatBytes(bytes)})`);
    }

    const entry = manifest.assets[filename];
    if (!entry) {
      errors.push(`Untracked local file in assets/media/: ${filename} (not in media-manifest.json)`);
      continue;
    }
    if (entry.storage === "local") {
      if (entry.bytes !== bytes) {
        errors.push(`Byte size drift for ${filename}: manifest=${entry.bytes}, disk=${bytes}`);
      }
      if (entry.sha256 !== sha256) {
        errors.push(`SHA-256 drift for ${filename}: manifest=${entry.sha256}, disk=${sha256}`);
      }
      const expectedUrl = `/assets/media/${filename}`;
      if (entry.url !== expectedUrl) {
        errors.push(`URL drift for ${filename}: manifest=${entry.url}, expected=${expectedUrl}`);
      }
    }
  }

  for (const [filename, entry] of Object.entries(manifest.assets)) {
    if (entry.bytes > maxFileBytes) {
      errors.push(`Manifest entry exceeds 512 MiB limit: ${filename} (${formatBytes(entry.bytes)})`);
    }
    if (entry.storage === "local") {
      if (!diskSet.has(filename)) {
        errors.push(`Missing local file referenced by manifest: ${filename}`);
      }
    } else if (entry.storage === "r2") {
      r2TotalBytes += entry.bytes;
    } else {
      errors.push(`Unknown storage type for ${filename}: ${String(entry.storage)}`);
    }
  }

  const headroomBytes = maxBucketBytes - r2TotalBytes;
  if (r2TotalBytes > maxBucketBytes) {
    errors.push(
      `R2 safety cap exceeded: tracked=${formatBytes(r2TotalBytes)}, cap=${formatBytes(maxBucketBytes)}`
    );
  }

  console.log(`Media Audit (${manifest.bucket} -> ${manifest.r2Origin})`);
  console.log(`  Local files      : ${diskFiles.length} (${formatBytes(localTotalBytes)})`);
  console.log(
    `  Manifest entries : ${Object.keys(manifest.assets).length}`
  );
  console.log(
    `  R2 tracked bytes : ${formatBytes(r2TotalBytes)} / ${formatBytes(maxBucketBytes)} (headroom: ${formatBytes(Math.max(0, headroomBytes))})`
  );
  console.log(`  Per-file limit   : ${formatBytes(maxFileBytes)}`);

  if (errors.length > 0) {
    console.error("\nAudit FAILED:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log("Audit PASSED.");
}

function sanitizeSlug(value, label) {
  const cleaned = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(cleaned)) {
    throw new Error(`Invalid ${label} "${value}". Use lowercase letters, digits, and hyphens.`);
  }
  return cleaned;
}

function sanitizeBaseName(value) {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!cleaned) {
    throw new Error(`Invalid base name derived from "${value}".`);
  }
  return cleaned;
}

function sumTrackedR2Bytes(manifest, excludeKeys = new Set()) {
  let total = 0;
  for (const [name, entry] of Object.entries(manifest.assets)) {
    if (entry.storage === "r2" && !excludeKeys.has(name)) {
      total += entry.bytes;
    }
  }
  return total;
}

function uploadToR2({ bucket, key, filePath, contentType }) {
  execFileSync(
    "npx",
    [
      "wrangler",
      "r2",
      "object",
      "put",
      `${bucket}/${key}`,
      `--file=${filePath}`,
      `--content-type=${contentType}`,
      `--cache-control=${CACHE_CONTROL_IMMUTABLE}`,
      "--remote",
    ],
    { cwd: ROOT_DIR, stdio: "inherit" }
  );
}

function parsePublishArgs(args) {
  const opts = {
    localPath: null,
    space: null,
    name: null,
    optimizeVideo: false,
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--publish") {
      opts.localPath = args[++i] ?? null;
    } else if (arg === "--space") {
      opts.space = args[++i] ?? null;
    } else if (arg === "--name") {
      opts.name = args[++i] ?? null;
    } else if (arg === "--optimize-video") {
      opts.optimizeVideo = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }

  if (!opts.localPath) throw new Error("--publish requires <localPath>.");
  if (!opts.space) throw new Error("--publish requires --space <slug>.");
  return opts;
}

function runPublish(args) {
  const opts = parsePublishArgs(args);
  const manifest = loadManifest();
  const maxBucketBytes = manifest.maxBucketBytes ?? DEFAULT_MAX_BUCKET_BYTES;
  const maxFileBytes = manifest.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const bucket = manifest.bucket;
  const r2Origin = manifest.r2Origin.replace(/\/+$/, "");

  const resolvedInput = path.resolve(opts.localPath);
  if (!fs.existsSync(resolvedInput) || !fs.statSync(resolvedInput).isFile()) {
    throw new Error(`Input file does not exist or is not a file: ${resolvedInput}`);
  }

  const inputBytes = fs.statSync(resolvedInput).size;
  if (inputBytes > maxFileBytes) {
    throw new Error(
      `Input file exceeds 512 MiB per-file CDN limit: ${formatBytes(inputBytes)} > ${formatBytes(maxFileBytes)}`
    );
  }

  const space = sanitizeSlug(opts.space, "--space");
  const inputExt = path.extname(resolvedInput).toLowerCase();
  const rawBaseName = opts.name ?? path.basename(resolvedInput, inputExt);
  const baseName = sanitizeBaseName(rawBaseName);

  let tmpDir = null;
  try {
    let uploadPath = resolvedInput;
    let uploadExt = inputExt;
    let posterPath = null;

    const isVideo = [".mp4", ".mov", ".mkv", ".webm", ".m4v"].includes(inputExt);
    if (opts.optimizeVideo && isVideo) {
      if (fs.existsSync(FFMPEG_BIN)) {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "media-publish-"));
        const optimizedMp4 = path.join(tmpDir, `${baseName}.mp4`);
        const posterWebp = path.join(tmpDir, `${baseName}-poster.webp`);

        execFileSync(
          FFMPEG_BIN,
          [
            "-y",
            "-i",
            resolvedInput,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "23",
            "-movflags",
            "+faststart",
            "-pix_fmt",
            "yuv420p",
            "-an",
            optimizedMp4,
          ],
          { stdio: "inherit" }
        );

        execFileSync(
          FFMPEG_BIN,
          [
            "-y",
            "-ss",
            "00:00:00.500",
            "-i",
            optimizedMp4,
            "-frames:v",
            "1",
            "-c:v",
            "libwebp",
            "-quality",
            "82",
            posterWebp,
          ],
          { stdio: "inherit" }
        );

        uploadPath = optimizedMp4;
        uploadExt = ".mp4";
        if (fs.existsSync(posterWebp) && fs.statSync(posterWebp).size > 0) {
          posterPath = posterWebp;
        }
      } else {
        console.warn(`Warning: ${FFMPEG_BIN} not found; skipping --optimize-video.`);
      }
    }

    const uploads = [];
    const mainBytes = fs.statSync(uploadPath).size;
    if (mainBytes > maxFileBytes) {
      throw new Error(
        `Output file exceeds 512 MiB per-file CDN limit: ${formatBytes(mainBytes)} > ${formatBytes(maxFileBytes)}`
      );
    }
    const mainHash = sha256Prefix(uploadPath);
    const mainExtNoDot = uploadExt.replace(/^\./, "");
    const mainKey = `lab/${space}/${baseName}.${mainHash}.${mainExtNoDot}`;
    const mainManifestName = `${baseName}.${mainExtNoDot}`;
    uploads.push({
      manifestName: mainManifestName,
      key: mainKey,
      url: `${r2Origin}/${mainKey}`,
      filePath: uploadPath,
      contentType: getMimeType(uploadPath),
      sha256: mainHash,
      bytes: mainBytes,
    });

    if (posterPath) {
      const posterBytes = fs.statSync(posterPath).size;
      const posterHash = sha256Prefix(posterPath);
      const posterKey = `lab/${space}/${baseName}-poster.${posterHash}.webp`;
      const posterManifestName = `${baseName}-poster.webp`;
      uploads.push({
        manifestName: posterManifestName,
        key: posterKey,
        url: `${r2Origin}/${posterKey}`,
        filePath: posterPath,
        contentType: "image/webp",
        sha256: posterHash,
        bytes: posterBytes,
      });
    }

    const replacedNames = new Set(uploads.map((u) => u.manifestName));
    const currentR2Bytes = sumTrackedR2Bytes(manifest, replacedNames);
    const incomingBytes = uploads.reduce((sum, u) => sum + u.bytes, 0);
    const projectedBytes = currentR2Bytes + incomingBytes;

    if (projectedBytes > maxBucketBytes) {
      throw new Error(
        `R2 8.5 GiB safety cap exceeded: projected=${formatBytes(projectedBytes)} > cap=${formatBytes(maxBucketBytes)}`
      );
    }

    for (const item of uploads) {
      console.log(
        `${opts.dryRun ? "[DRY-RUN] " : ""}Publish ${item.manifestName} -> ${bucket}/${item.key} (${formatBytes(item.bytes)}, ${item.contentType})`
      );
      if (!opts.dryRun) {
        uploadToR2({
          bucket,
          key: item.key,
          filePath: item.filePath,
          contentType: item.contentType,
        });
        manifest.assets[item.manifestName] = {
          storage: "r2",
          key: item.key,
          url: item.url,
          sha256: item.sha256,
          bytes: item.bytes,
        };
      }
    }

    if (!opts.dryRun) {
      saveManifestAtomic(manifest);
      console.log(`Updated ${path.relative(ROOT_DIR, MANIFEST_PATH)}.`);
    }
    console.log(
      `R2 projected usage: ${formatBytes(projectedBytes)} / ${formatBytes(maxBucketBytes)} (headroom: ${formatBytes(maxBucketBytes - projectedBytes)})`
    );
  } finally {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    return;
  }
  if (args.includes("--audit")) {
    runAudit();
    return;
  }
  if (args.includes("--publish")) {
    runPublish(args);
    return;
  }
  printHelp();
  process.exit(1);
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
