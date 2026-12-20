#!/usr/bin/env node
/**
 * Deterministic zero-dependency site builder for rubenhiguita.dev
 * - Assembles a fail-closed, whitelist-only `dist/` directory for Cloudflare Workers Assets
 * - Computes SHA-256 content hashes for CSS & JS cache-busting
 * - Renders dist/index.html (ES), dist/en/index.html (EN), and dist/404.html
 * - Generates src/generated-assets.ts for exact Early Hints & asset parity
 */

import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = resolve(ROOT, "dist");
const CHECK_ONLY = process.argv.includes("--check");

const LINKEDIN_URL = "https://www.linkedin.com/in/rubenhiguita";
const GITHUB_URL = "https://github.com/higrub89";
const EMAIL = "contact@rubenhiguita.dev";

// Explicit fail-closed whitelist of static public files/directories copied into dist/
const PUBLIC_STATIC_WHITELIST = [
  "_headers",
  "_redirects",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "site.webmanifest",
  ".well-known/security.txt",
  "assets/css/obsidian.css",
  "assets/js/telemetry.js",
  "assets/fonts",
  "assets/images",
];

function hashFile(relPath) {
  const bytes = readFileSync(resolve(ROOT, relPath));
  return createHash("sha256").update(bytes).digest("hex").slice(0, 8);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function svgIcon(symbolId, extraClass = "") {
  const cls = extraClass ? `icon ${extraClass}` : "icon";
  return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="/assets/images/icons.svg#${symbolId}"></use></svg>`;
}

function renderLangSwitch(lang) {
  if (lang === "es") {
    return [
      `<span class="active" aria-current="page">ES</span>`,
      `<span class="lang-sep" aria-hidden="true">/</span>`,
      `<a href="/en/" hreflang="en" lang="en">EN</a>`,
    ].join("\n                    ");
  }
  return [
    `<a href="/" hreflang="es" lang="es">ES</a>`,
    `<span class="lang-sep" aria-hidden="true">/</span>`,
    `<span class="active" aria-current="page">EN</span>`,
  ].join("\n                    ");
}

function renderPage(site, assets) {
  const jsonLd = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Person",
          name: "Rubén Darío Higuita Rubio",
          url: site.canonical,
          email: `mailto:${EMAIL}`,
          jobTitle: site.jobTitle,
          address: {
            "@type": "PostalAddress",
            addressLocality: "Madrid",
            addressCountry: "ES",
          },
          alumniOf: [
            { "@type": "Organization", name: "42 Madrid" },
            { "@type": "Organization", name: "CIPFPD La Rioja" },
          ],
          knowsAbout: [
            "C",
            "C++",
            "POSIX",
            "Linux Kernel Primitives",
            "Concurrency",
            "Embedded Systems",
            "Docker",
          ],
          sameAs: [GITHUB_URL, LINKEDIN_URL],
        },
        {
          "@type": "WebSite",
          name: site.title,
          url: "https://rubenhiguita.dev/",
          inLanguage: ["es", "en"],
        },
      ],
    },
    null,
    2
  )
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

  const statementParagraphs = site.statement
    .map((p) => `                <p>${p}</p>`)
    .join("\n");

  const principles = site.doctrine.items
    .map(
      (item) => `                <article class="principle">
                    <h4>${svgIcon(item.icon)} ${escapeHtml(item.title)}</h4>
                    <p>${escapeHtml(item.description)}</p>
                </article>`
    )
    .join("\n");

  const projects = site.arsenal.projects
    .map((proj) => {
      const specs = proj.specs
        .map((spec) => `                            <span class="spec">${escapeHtml(spec)}</span>`)
        .join("\n");
      const sourceLabel = `${site.arsenal.sourceLinkPrefix} ${proj.name} ${site.arsenal.sourceLinkSuffix}`;
      return `                <article class="project-card">
                    <div class="card-header">
                        <h4>${escapeHtml(proj.name)}</h4>
                        <a href="https://github.com/${proj.repo}/actions/workflows/${proj.workflow}" target="_blank" rel="noopener noreferrer" class="ci-telemetry" data-ci-repo="${proj.id}" data-ci-state="pending" aria-live="polite" title="${escapeHtml(site.arsenal.pendingTitle)}">
                            <span class="telemetry-beacon" aria-hidden="true"></span>
                            <span class="mono telemetry-text">${escapeHtml(site.arsenal.pendingLabel)}</span>
                            ${svgIcon("icon-external", "telemetry-icon")}
                        </a>
                    </div>
                    <p class="project-desc">${proj.description}</p>
                    <div class="card-footer">
                        <div class="project-specs">
${specs}
                        </div>
                        <a href="https://github.com/${proj.repo}" target="_blank" rel="noopener noreferrer" class="project-link" aria-label="${escapeHtml(sourceLabel)}" title="${escapeHtml(sourceLabel)}">${svgIcon("icon-github")}</a>
                    </div>
                </article>`;
    })
    .join("\n\n");

  const matrixCards = site.matrix.cards
    .map((card) => {
      const listItems = card.items
        .map(
          (item) =>
            `                        <li><span>${escapeHtml(item.label)}</span> ${escapeHtml(item.value)}</li>`
        )
        .join("\n");
      return `                <article class="matrix-card">
                    <h4 class="matrix-head">${svgIcon(card.icon)} ${escapeHtml(card.title)}</h4>
                    <ul>
${listItems}
                    </ul>
                </article>`;
    })
    .join("\n\n");

  return `<!DOCTYPE html>
<html lang="${site.lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(site.title)}</title>

    <!-- High-DPI Favicons (Vector SVG & PNG fallback) -->
    <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="theme-color" content="#070807">

    <!-- Canonical & Internationalization -->
    <link rel="canonical" href="${site.canonical}">
    <link rel="alternate" hreflang="es" href="https://rubenhiguita.dev/">
    <link rel="alternate" hreflang="en" href="https://rubenhiguita.dev/en/">
    <link rel="alternate" hreflang="x-default" href="https://rubenhiguita.dev/">

    <!-- SEO & Social OpenGraph / Twitter Cards -->
    <meta name="description" content="${escapeHtml(site.description)}">
    <meta name="author" content="Rubén Darío Higuita">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="${site.locale}">
    <meta property="og:locale:alternate" content="${site.altLocale}">
    <meta property="og:url" content="${site.canonical}">
    <meta property="og:title" content="${escapeHtml(site.title)}">
    <meta property="og:description" content="${escapeHtml(site.ogDescription)}">
    <meta property="og:image" content="https://rubenhiguita.dev/assets/images/og-image-1200x630.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="twitter:card" content="summary_large_image">
    <meta property="twitter:title" content="${escapeHtml(site.title)}">
    <meta property="twitter:description" content="${escapeHtml(site.ogDescription)}">
    <meta property="twitter:image" content="https://rubenhiguita.dev/assets/images/og-image-1200x630.png">

    <!-- Structured Data -->
    <script type="application/ld+json">
${jsonLd}
    </script>

    <!-- Local Stylesheet & Critical Font Preloads (Zero Third-Party Origins) -->
    <link rel="preload" href="/assets/fonts/cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/jetbrains-mono-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="${assets.cssPath}">
</head>
<body>
    <a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>

    <div class="container">
        <header>
            <div class="identity">
                <h1>${escapeHtml(site.identity.name)}</h1>
                <h2>${escapeHtml(site.identity.subtitle)}</h2>
            </div>
            <div class="header-status">
                <div class="status-indicator mono">
                    <span class="status-dot" aria-hidden="true"></span>
                    <span>${escapeHtml(site.statusBadge)}</span>
                </div>
                <nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">
                    ${renderLangSwitch(site.lang)}
                </nav>
            </div>
        </header>

        <main id="main">
            <section class="statement-section" aria-label="${escapeHtml(site.identity.subtitle)}">
                <div class="statement-line" aria-hidden="true"></div>
                <div class="statement-text">
${statementParagraphs}
                </div>
            </section>

            <section class="doctrine" aria-labelledby="doctrine-heading">
                <h3 id="doctrine-heading" class="section-title">${escapeHtml(site.doctrine.title)}</h3>
                <div class="principles-grid">
${principles}
                </div>
            </section>

            <section aria-labelledby="arsenal-heading">
                <h3 id="arsenal-heading" class="section-title arsenal-title">${escapeHtml(site.arsenal.title)}</h3>
                <div class="projects-grid">
${projects}
                </div>
            </section>

            <section class="matrix-section" aria-labelledby="matrix-heading">
                <h3 id="matrix-heading" class="section-title matrix-title">${escapeHtml(site.matrix.title)}</h3>
                <div class="matrix-grid">
${matrixCards}
                </div>
            </section>
        </main>

        <footer>
            <div class="footer-info">
                <div class="mono footer-credentials">
                    MADRID &nbsp;&middot;&nbsp; <a href="https://www.42network.org/" target="_blank" rel="noopener noreferrer" class="footer-link">${escapeHtml(site.footer.networkLabel)}</a> &nbsp;&middot;&nbsp; <a href="https://www.sonovisiongroup.com/" target="_blank" rel="noopener noreferrer" class="footer-link-highlight">${escapeHtml(site.footer.companyLabel)}</a>
                </div>
                <div class="mono footer-copy">
                    ${escapeHtml(site.footer.copy)}
                </div>
            </div>
            <div class="social-links">
                <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">${svgIcon("icon-github")}</a>
                <a href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn">${svgIcon("icon-linkedin")}</a>
                <a href="mailto:${EMAIL}" aria-label="${escapeHtml(site.footer.emailLabel)}" title="${EMAIL}">${svgIcon("icon-envelope")}</a>
            </div>
        </footer>
    </div>

    <script src="${assets.jsPath}" defer></script>
</body>
</html>
`;
}

function render404(assets) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>404 · ENOENT — Rubén Darío Higuita</title>
    <meta name="robots" content="noindex, nofollow">
    <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
    <meta name="theme-color" content="#070807">
    <link rel="stylesheet" href="${assets.cssPath}">
</head>
<body class="error-page">
    <main class="error-panel">
        <div class="error-code">ERR_ENOENT (404) · RECURSO NO ENCONTRADO</div>
        <h1>Dirección no mapeada</h1>
        <p>La ruta solicitada no existe en <strong>rubenhiguita.dev</strong> o ha sido excluida de producción.</p>
        <div class="error-actions">
            <a href="/">Portafolio (ES)</a>
            <a href="/en/" lang="en">Portfolio (EN)</a>
            <a href="/gh">GitHub</a>
        </div>
    </main>
</body>
</html>
`;
}

function renderGeneratedAssetsTs(assets) {
  return `// Auto-generated by scripts/build.mjs — do not edit manually.
export const CSS_ASSET_PATH = "${assets.cssPath}";
export const JS_ASSET_PATH = "${assets.jsPath}";

export const EARLY_HINTS_LINK = [
  \`<\${CSS_ASSET_PATH}>; rel=preload; as=style\`,
  "</assets/fonts/cinzel-latin.woff2>; rel=preload; as=font; type=font/woff2; crossorigin",
  "</assets/fonts/inter-latin.woff2>; rel=preload; as=font; type=font/woff2; crossorigin",
  "</assets/fonts/jetbrains-mono-latin.woff2>; rel=preload; as=font; type=font/woff2; crossorigin",
].join(", ");
`;
}

function writeChecked(absPath, content, drifted, label) {
  if (CHECK_ONLY) {
    let existing = "";
    try {
      existing = readFileSync(absPath, "utf8");
    } catch {
      drifted.push(label);
      return;
    }
    if (existing !== content) {
      drifted.push(label);
    }
    return;
  }
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content, "utf8");
}

function main() {
  const cssHash = hashFile("assets/css/obsidian.css");
  const jsHash = hashFile("assets/js/telemetry.js");
  const assets = {
    cssPath: `/assets/css/obsidian.css?v=${cssHash}`,
    jsPath: `/assets/js/telemetry.js?v=${jsHash}`,
  };

  const siteEs = JSON.parse(readFileSync(resolve(ROOT, "content/site.es.json"), "utf8"));
  const siteEn = JSON.parse(readFileSync(resolve(ROOT, "content/site.en.json"), "utf8"));

  const generatedAssetsContent = renderGeneratedAssetsTs(assets);
  const drifted = [];

  if (!CHECK_ONLY) {
    rmSync(DIST, { recursive: true, force: true });
    mkdirSync(DIST, { recursive: true });

    for (const relPath of PUBLIC_STATIC_WHITELIST) {
      const src = resolve(ROOT, relPath);
      const dest = resolve(DIST, relPath);
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(src, dest, { recursive: true });
    }
  }

  writeChecked(resolve(DIST, "index.html"), renderPage(siteEs, assets), drifted, "dist/index.html");
  writeChecked(resolve(DIST, "en/index.html"), renderPage(siteEn, assets), drifted, "dist/en/index.html");
  writeChecked(resolve(DIST, "404.html"), render404(assets), drifted, "dist/404.html");
  writeChecked(
    resolve(ROOT, "src/generated-assets.ts"),
    generatedAssetsContent,
    drifted,
    "src/generated-assets.ts"
  );

  if (CHECK_ONLY) {
    if (drifted.length > 0) {
      console.error(`Build output drift detected in: ${drifted.join(", ")}`);
      console.error("Run 'node scripts/build.mjs' to regenerate artifacts.");
      process.exit(1);
    }
    console.log(`Build artifacts up to date (css=${cssHash}, js=${jsHash}).`);
    return;
  }

  console.log(`Built fail-closed dist/ and src/generated-assets.ts (css=${cssHash}, js=${jsHash}).`);
}

main();
