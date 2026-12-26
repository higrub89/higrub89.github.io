#!/usr/bin/env node
/**
 * Deterministic static site builder for rubenhiguita.dev
 * - Assembles a fail-closed, whitelist-only `dist/` directory for Cloudflare Workers Assets
 * - Computes SHA-256 content hashes for CSS & JS cache-busting and CV PDF verification
 * - Renders 15 static HTML pages (ES/EN landings, 8 Architecture Briefs, ES/EN Blender Lab, ES/EN Notes, and 404)
 * - Synchronizes sitemap.xml (14 canonical URLs with reciprocal hreflang) and src/generated-assets.ts
 */

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = resolve(ROOT, "dist");
const CHECK_ONLY = process.argv.includes("--check");

const SITE_ORIGIN = "https://rubenhiguita.dev";
const LINKEDIN_URL = "https://www.linkedin.com/in/rubenhiguita";
const GITHUB_URL = "https://github.com/higrub89";
const EMAIL = "contact@rubenhiguita.dev";
const SITEMAP_LASTMOD = "2026-12-20";
const CV_REL_PATH = "assets/docs/cv-ruben-higuita.pdf";
const CV_FILENAME = "cv-ruben-higuita.pdf";
const MODEL_VIEWER_REL_PATH = "assets/js/model-viewer.min.js";
const MODEL_VIEWER_SOURCE = resolve(ROOT, "node_modules/@google/model-viewer/dist/model-viewer.min.js");

// Explicit fail-closed whitelist of static public files/directories copied into dist/
const PUBLIC_STATIC_WHITELIST = [
  "_headers",
  "_redirects",
  "robots.txt",
  "llms.txt",
  "site.webmanifest",
  ".well-known/security.txt",
  "assets/js/lab-viewer.js",
  "assets/js/telemetry.js",
  "assets/fonts",
  "assets/images",
  "assets/media",
  CV_REL_PATH,
];

function minifyCss(css) {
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

function sha256Bytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function sha256File(relPath) {
  return sha256Bytes(readFileSync(resolve(ROOT, relPath)));
}

function hashFile(relPath) {
  return sha256File(relPath).slice(0, 8);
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

function renderLangSwitch(lang, esHref = "/", enHref = "/en/") {
  if (lang === "es") {
    return [
      `<span class="active" aria-current="page">ES</span>`,
      `<span class="lang-sep" aria-hidden="true">/</span>`,
      `<a href="${enHref}" hreflang="en" lang="en">EN</a>`,
    ].join("\n                    ");
  }
  return [
    `<a href="${esHref}" hreflang="es" lang="es">ES</a>`,
    `<span class="lang-sep" aria-hidden="true">/</span>`,
    `<span class="active" aria-current="page">EN</span>`,
  ].join("\n                    ");
}

function renderFooter(site) {
  return `        <footer>
            <div class="footer-info">
                <div class="mono footer-credentials">
                    MADRID &nbsp;&middot;&nbsp; <a href="https://www.42network.org/" target="_blank" rel="noopener noreferrer" class="footer-link">${escapeHtml(site.footer.networkLabel)}</a> &nbsp;&middot;&nbsp; <a href="https://www.sonovisiongroup.com/" target="_blank" rel="noopener noreferrer" class="footer-link-highlight">${escapeHtml(site.footer.companyLabel)}</a> &nbsp;&middot;&nbsp; <a href="${escapeHtml(site.footer.labHref)}" class="footer-link">${escapeHtml(site.footer.labLabel)}</a> &nbsp;&middot;&nbsp; <a href="/assets/docs/SHA256SUMS" class="footer-link" title="${escapeHtml(site.footer.shaTitle)}">${escapeHtml(site.footer.shaLabel)}</a>
                </div>
                <div class="mono footer-copy">
                    ${escapeHtml(site.footer.copy)}
                </div>
            </div>
            <div class="social-links">
                <a href="/cv" class="cv-pill mono" title="${escapeHtml(site.footer.cvTitle)}">${escapeHtml(site.footer.cvLabel)}</a>
                <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">${svgIcon("icon-github")}</a>
                <a href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn">${svgIcon("icon-linkedin")}</a>
                <a href="mailto:${EMAIL}" aria-label="${escapeHtml(site.footer.emailLabel)}" title="${EMAIL}">${svgIcon("icon-envelope")}</a>
            </div>
        </footer>`;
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
          url: `${SITE_ORIGIN}/`,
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
      const briefAria = `${site.arsenal.briefAriaPrefix} ${proj.name}`;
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
                        <div class="card-actions">
                            <a href="${proj.briefPath}" class="brief-link" aria-label="${escapeHtml(briefAria)}">${escapeHtml(site.arsenal.briefLinkLabel)} <span aria-hidden="true">&rarr;</span></a>
                            <a href="https://github.com/${proj.repo}" target="_blank" rel="noopener noreferrer" class="project-link" aria-label="${escapeHtml(sourceLabel)}" title="${escapeHtml(sourceLabel)}">${svgIcon("icon-github")}</a>
                        </div>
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
    <link rel="alternate" hreflang="es" href="${SITE_ORIGIN}/">
    <link rel="alternate" hreflang="en" href="${SITE_ORIGIN}/en/">
    <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}/">

    <!-- SEO & Social OpenGraph / Twitter Cards -->
    <meta name="description" content="${escapeHtml(site.description)}">
    <meta name="author" content="Rubén Darío Higuita">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="${site.locale}">
    <meta property="og:locale:alternate" content="${site.altLocale}">
    <meta property="og:url" content="${site.canonical}">
    <meta property="og:title" content="${escapeHtml(site.title)}">
    <meta property="og:description" content="${escapeHtml(site.ogDescription)}">
    <meta property="og:image" content="${SITE_ORIGIN}/assets/images/og-image-1200x630.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="twitter:card" content="summary_large_image">
    <meta property="twitter:title" content="${escapeHtml(site.title)}">
    <meta property="twitter:description" content="${escapeHtml(site.ogDescription)}">
    <meta property="twitter:image" content="${SITE_ORIGIN}/assets/images/og-image-1200x630.png">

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

${renderFooter(site)}
    </div>

    <script src="${assets.jsPath}" defer></script>
</body>
</html>
`;
}

function renderBriefPage(briefsData, proj, site, assets) {
  const { ui, lang, locale, altLocale, projects } = briefsData;
  const isEs = lang === "es";
  const currentPath = isEs ? proj.esPath : proj.enPath;
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}${proj.esPath}`;
  const enUrl = `${SITE_ORIGIN}${proj.enPath}`;
  const homeUrl = `${SITE_ORIGIN}${ui.homePath}`;

  const jsonLd = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "TechArticle",
          headline: `${proj.name} — ${proj.subtitle}`,
          description: proj.metaDescription,
          inLanguage: lang,
          url: canonicalUrl,
          image: `${SITE_ORIGIN}${proj.diagram.src}`,
          author: {
            "@type": "Person",
            name: "Rubén Darío Higuita Rubio",
            url: homeUrl,
            sameAs: [GITHUB_URL, LINKEDIN_URL],
          },
          codeRepository: `https://github.com/${proj.repo}`,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: ui.homeLabel,
              item: homeUrl,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: proj.name,
              item: canonicalUrl,
            },
          ],
        },
      ],
    },
    null,
    2
  )
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

  const tagsHtml = proj.tags
    .map((tag) => `                    <span class="spec">${escapeHtml(tag)}</span>`)
    .join("\n");

  const specRowsHtml = proj.specs
    .map(
      (row) => `                            <tr>
                                <td>${escapeHtml(row.label)}</td>
                                <td>${escapeHtml(row.value)}</td>
                            </tr>`
    )
    .join("\n");

  const invariantsHtml = proj.invariants
    .map(
      (inv) => `                    <article class="invariant-card">
                        <h3>${escapeHtml(inv.title)}</h3>
                        <p>${escapeHtml(inv.detail)}</p>
                    </article>`
    )
    .join("\n");

  const adrsHtml = proj.adrs
    .map(
      (adr) => `                    <article class="adr-card">
                        <div class="adr-head">
                            <span class="adr-id mono">${escapeHtml(adr.id)}</span>
                            <h3>${escapeHtml(adr.title)}</h3>
                        </div>
                        <dl class="adr-grid">
                            <div class="adr-item">
                                <dt>${escapeHtml(ui.adrContextLabel)}</dt>
                                <dd>${escapeHtml(adr.context)}</dd>
                            </div>
                            <div class="adr-item">
                                <dt>${escapeHtml(ui.adrDecisionLabel)}</dt>
                                <dd>${escapeHtml(adr.decision)}</dd>
                            </div>
                            <div class="adr-item">
                                <dt>${escapeHtml(ui.adrConsequenceLabel)}</dt>
                                <dd>${escapeHtml(adr.consequence)}</dd>
                            </div>
                        </dl>
                    </article>`
    )
    .join("\n");

  const ciItemsHtml = proj.verification.pipeline
    .map((step) => `                    <li>${escapeHtml(step)}</li>`)
    .join("\n");

  const siblingsHtml = projects
    .filter((other) => other.id !== proj.id)
    .map((other) => {
      const otherHref = isEs ? other.esPath : other.enPath;
      return `                    <a href="${otherHref}" class="sibling-link">
                        <span class="sibling-name">${escapeHtml(other.name)}</span>
                        <span class="sibling-meta mono">${escapeHtml(other.badge)}</span>
                    </a>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(proj.title)}</title>

    <!-- High-DPI Favicons -->
    <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="theme-color" content="#070807">

    <!-- Canonical & Reciprocal Internationalization -->
    <link rel="canonical" href="${canonicalUrl}">
    <link rel="alternate" hreflang="es" href="${esUrl}">
    <link rel="alternate" hreflang="en" href="${enUrl}">
    <link rel="alternate" hreflang="x-default" href="${esUrl}">

    <!-- SEO & Social OpenGraph / Twitter Cards -->
    <meta name="description" content="${escapeHtml(proj.metaDescription)}">
    <meta name="author" content="Rubén Darío Higuita">
    <meta property="og:type" content="article">
    <meta property="og:locale" content="${locale}">
    <meta property="og:locale:alternate" content="${altLocale}">
    <meta property="og:url" content="${canonicalUrl}">
    <meta property="og:title" content="${escapeHtml(proj.title)}">
    <meta property="og:description" content="${escapeHtml(proj.metaDescription)}">
    <meta property="og:image" content="${SITE_ORIGIN}/assets/images/og-image-1200x630.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="twitter:card" content="summary_large_image">
    <meta property="twitter:title" content="${escapeHtml(proj.title)}">
    <meta property="twitter:description" content="${escapeHtml(proj.metaDescription)}">
    <meta property="twitter:image" content="${SITE_ORIGIN}/assets/images/og-image-1200x630.png">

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
        <header class="brief-header">
            <nav class="breadcrumbs mono" aria-label="${escapeHtml(ui.breadcrumbAriaLabel)}">
                <a href="${ui.homePath}">${escapeHtml(ui.homeLabel)}</a>
                <span aria-hidden="true">/</span>
                <span>${escapeHtml(ui.sectionLabel)}</span>
                <span aria-hidden="true">/</span>
                <span class="crumb-current" aria-current="page">${escapeHtml(proj.name)}</span>
            </nav>
            <nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">
                ${renderLangSwitch(lang, proj.esPath, proj.enPath)}
            </nav>
        </header>

        <main id="main">
            <section class="brief-hero" aria-labelledby="brief-title">
                <div class="brief-meta-bar">
                    <span class="brief-badge mono">${escapeHtml(proj.badge)}</span>
                    <a href="https://github.com/${proj.repo}/actions/workflows/${proj.workflow}" target="_blank" rel="noopener noreferrer" class="ci-telemetry" data-ci-repo="${proj.id}" data-ci-state="pending" aria-live="polite" title="${escapeHtml(ui.pendingTitle)}">
                        <span class="telemetry-beacon" aria-hidden="true"></span>
                        <span class="mono telemetry-text">${escapeHtml(ui.pendingLabel)}</span>
                        ${svgIcon("icon-external", "telemetry-icon")}
                    </a>
                </div>
                <h1 id="brief-title">${escapeHtml(proj.name)}</h1>
                <p class="brief-subtitle">${escapeHtml(proj.subtitle)}</p>
                <p class="brief-summary">${escapeHtml(proj.summary)}</p>
                <div class="project-specs">
${tagsHtml}
                </div>
                <div class="brief-actions">
                    <a href="https://github.com/${proj.repo}" target="_blank" rel="noopener noreferrer" class="brief-btn brief-btn-primary">${svgIcon("icon-github")} ${escapeHtml(ui.sourceCta)}</a>
                    <a href="${ui.homePath}#arsenal-heading" class="brief-btn"><span aria-hidden="true">&larr;</span> ${escapeHtml(ui.backLinkLabel)}</a>
                </div>
            </section>

            <section class="brief-section" aria-labelledby="diagram-heading">
                <h2 id="diagram-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">01</span> ${escapeHtml(ui.diagramHeading)}</h2>
                <figure class="brief-diagram">
                    <img src="${proj.diagram.src}" alt="${escapeHtml(proj.diagram.alt)}" width="960" height="440" loading="eager" decoding="async">
                    <figcaption>${escapeHtml(proj.diagram.caption)}</figcaption>
                </figure>
            </section>

            <section class="brief-section" aria-labelledby="specs-heading">
                <h2 id="specs-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">02</span> ${escapeHtml(ui.specsHeading)}</h2>
                <div class="spec-table-wrap">
                    <table class="spec-table">
                        <thead>
                            <tr>
                                <th scope="col">${escapeHtml(ui.specColDimension)}</th>
                                <th scope="col">${escapeHtml(ui.specColDetail)}</th>
                            </tr>
                        </thead>
                        <tbody>
${specRowsHtml}
                        </tbody>
                    </table>
                </div>
            </section>

            <section class="brief-section" aria-labelledby="invariants-heading">
                <h2 id="invariants-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">03</span> ${escapeHtml(ui.invariantsHeading)}</h2>
                <div class="invariants-grid">
${invariantsHtml}
                </div>
            </section>

            <section class="brief-section" aria-labelledby="adr-heading">
                <h2 id="adr-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">04</span> ${escapeHtml(ui.adrHeading)}</h2>
                <div class="adr-list">
${adrsHtml}
                </div>
            </section>

            <section class="brief-section" aria-labelledby="verification-heading">
                <h2 id="verification-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">05</span> ${escapeHtml(ui.verificationHeading)}</h2>
                <ul class="ci-list">
${ciItemsHtml}
                </ul>
                <pre class="cmd-block"><code>${escapeHtml(proj.verification.commands)}</code></pre>
            </section>

            <nav class="brief-section brief-siblings" aria-label="${escapeHtml(ui.navAriaLabel)}">
                <h2 class="brief-section-title"><span class="brief-section-num" aria-hidden="true">06</span> ${escapeHtml(ui.otherBriefsHeading)}</h2>
                <div class="sibling-grid">
${siblingsHtml}
                </div>
            </nav>
        </main>

${renderFooter(site)}
    </div>

    <script src="${assets.jsPath}" defer></script>
</body>
</html>
`;
}

function renderNotesIndexPage(lang, notes, site, assets) {
  const isEs = lang === "es";
  const currentPath = isEs ? "/notes/" : "/en/notes/";
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}/notes/`;
  const enUrl = `${SITE_ORIGIN}/en/notes/`;
  const homePath = isEs ? "/" : "/en/";
  const homeLabel = isEs ? "Inicio" : "Home";
  const sectionLabel = isEs ? "Notas" : "Notes";
  const title = isEs
    ? "Notas de Ingeniería — Rubén Darío Higuita"
    : "Engineering Notes — Rubén Darío Higuita";
  const description = isEs
    ? "ADRs, runbooks y notas técnicas seleccionadas del Vault-as-Code."
    : "Selected ADRs, runbooks, and technical notes from the Vault-as-Code.";
  const emptyMsg = isEs
    ? "No hay notas públicas exportadas todavía."
    : "No public notes exported yet.";

  const cardsHtml =
    notes.length === 0
      ? `                <p class="brief-summary">${escapeHtml(emptyMsg)}</p>`
      : notes
          .map((note) => {
            const tags = (Array.isArray(note.tags) ? note.tags : [])
              .map((tag) => `                        <span class="spec">${escapeHtml(tag)}</span>`)
              .join("\n");
            const summary = note.summary
              ? `\n                    <p>${escapeHtml(note.summary)}</p>`
              : "";
            return `                <article class="invariant-card">
                    <div class="brief-meta-bar">
                        <span class="brief-badge mono">${escapeHtml(note.type || "note")} · ${escapeHtml(note.domain || "systems")}</span>
                        <span class="mono footer-copy">${escapeHtml(note.updated || note.created || "")}</span>
                    </div>
                    <h3>${escapeHtml(note.title || note.id)}</h3>${summary}
                    <div class="project-specs">
${tags}
                    </div>
                </article>`;
          })
          .join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="theme-color" content="#070807">
    <link rel="canonical" href="${canonicalUrl}">
    <link rel="alternate" hreflang="es" href="${esUrl}">
    <link rel="alternate" hreflang="en" href="${enUrl}">
    <link rel="alternate" hreflang="x-default" href="${esUrl}">
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="preload" href="/assets/fonts/cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/jetbrains-mono-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="${assets.cssPath}">
</head>
<body>
    <a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
    <div class="container">
        <header class="brief-header">
            <nav class="breadcrumbs mono" aria-label="${escapeHtml(sectionLabel)}">
                <a href="${homePath}">${escapeHtml(homeLabel)}</a>
                <span aria-hidden="true">/</span>
                <span class="crumb-current" aria-current="page">${escapeHtml(sectionLabel)}</span>
            </nav>
            <nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">
                ${renderLangSwitch(lang, "/notes/", "/en/notes/")}
            </nav>
        </header>
        <main id="main">
            <section class="brief-hero" aria-labelledby="notes-title">
                <h1 id="notes-title">${escapeHtml(sectionLabel)}</h1>
                <p class="brief-summary">${escapeHtml(description)}</p>
            </section>
            <section class="brief-section" aria-label="${escapeHtml(sectionLabel)}">
                <div class="invariants-grid">
${cardsHtml}
                </div>
            </section>
        </main>
${renderFooter(site)}
    </div>
</body>
</html>
`;
}

function renderLabPage(lang, site, assets) {
  const isEs = lang === "es";
  const currentPath = isEs ? "/lab/" : "/en/lab/";
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}/lab/`;
  const enUrl = `${SITE_ORIGIN}/en/lab/`;
  const homePath = isEs ? "/" : "/en/";
  const homeLabel = isEs ? "Inicio" : "Home";
  const sectionLabel = "Blender Lab";
  const title = isEs
    ? "Blender Lab · Edificio generado con código — Rubén Darío Higuita"
    : "Blender Lab · Building generated from code — Rubén Darío Higuita";
  const description = isEs
    ? "Edificio mixto de 4 niveles modelado 100% con Python en Blender: cada muro, ventana y peldaño es un objeto generado por script, validado con 7 auditorías automáticas."
    : "4-level mixed-use building modeled 100% with Python in Blender: every wall, window and stair step is a script-generated object, checked by 7 automated audits.";
  const videoAlt = isEs
    ? "Animación del edificio ensamblándose por niveles mientras la cámara orbita alrededor de la casa."
    : "The building assembles floor by floor as the camera makes a cinematic orbit around the house.";
  const videoCaption = isEs
    ? "Ensamblaje piso a piso (24 fps): losas, muros, carpintería y terraza aparecen antes de la transición a iluminación nocturna cálida."
    : "Floor-by-floor assembly (24 fps): slabs, walls, openings, and BBQ terrace assemble before transitioning to warm blue-hour lighting.";
  const stills = [
    ["casa-fachada.webp", isEs ? "Fachada" : "Facade"],
    ["casa-isometrica.webp", isEs ? "Isométrica completa" : "Full isometric"],
    ["casa-explotada.webp", isEs ? "Isométrica explotada por niveles" : "Exploded isometric by level"],
    ["casa-planta-p2.webp", isEs ? "Planta nivel 2" : "Level 2 floor plan"],
  ]
    .map(
      ([file, label]) => `                    <figure class="brief-diagram">
                        <img src="/assets/media/${file}" alt="${escapeHtml(label)}" width="960" height="720" loading="lazy" decoding="async">
                        <figcaption>${escapeHtml(label)}</figcaption>
                    </figure>`
    )
    .join("\n");
  const nightStills = [
    ["casa-noche-fachada.webp", isEs ? "Fachada nocturna" : "Night facade"],
    ["casa-noche-isometrica.webp", isEs ? "Isométrica blue-hour" : "Blue-hour isometric"],
    ["casa-noche-terraza.webp", isEs ? "Terraza BBQ nocturna" : "Night BBQ terrace"],
  ]
    .map(
      ([file, label]) => `                    <figure class="brief-diagram">
                        <img src="/assets/media/${file}" alt="${escapeHtml(label)}" width="960" height="720" loading="lazy" decoding="async">
                        <figcaption>${escapeHtml(label)}</figcaption>
                    </figure>`
    )
    .join("\n");
  const beforeAfterIntro = isEs
    ? "Transformación del lote real de 7 × 15 m: comparativa entre la fachada existente en Google Street View y la propuesta arquitectónica renderizada en Cycles de día y en hora azul."
    : "Real-site transformation of the 7 × 15 m lot: comparing the existing Google Street View facade against the proposed architecture rendered in Cycles at daytime and blue hour.";
  const wipeAlt = isEs
    ? "Comparativa animada antes y después: fachada real de Street View frente a la propuesta diurna y nocturna en Cycles."
    : "Animated before-and-after wipe: existing Street View facade versus the daytime and night Cycles proposal.";
  const wipeCaption = isEs
    ? "Transición animada entre el estado actual del predio y la propuesta final renderizada en Cycles."
    : "Animated wipe between the existing lot condition and the final Cycles proposal.";
  const stripAlt = isEs
    ? "Tira comparativa horizontal: estado actual en Google Street View, propuesta diurna y propuesta nocturna."
    : "Horizontal comparison strip: existing Google Street View condition, daytime proposal, and night proposal.";
  const stripCaption = isEs
    ? "Antes (Google Street View) · Propuesta diurna · Propuesta nocturna en hora azul."
    : "Before (Google Street View) · Daytime proposal · Blue-hour night proposal.";
  const blueprintFilms = [
    {
      file: "blueprint-hero.mp4",
      poster: "blueprint-hero-poster.webp",
      width: 600,
      height: 338,
      label: isEs ? "Blueprint · resumen" : "Blueprint · overview",
      caption: isEs
        ? "Del boceto al modelo y al recorrido arquitectónico."
        : "From sketch to model and architectural walkthrough.",
    },
    {
      file: "blueprint-courtyard.mp4",
      poster: "blueprint-courtyard-poster.webp",
      width: 600,
      height: 338,
      label: isEs ? "Casa del patio" : "Courtyard house",
      caption: isEs
        ? "Ensamblaje de una casa de patio a partir de un dibujo."
        : "A courtyard house assembling from a hand-drawn sketch.",
    },
    {
      file: "blueprint-villa.mp4",
      poster: "blueprint-villa-poster.webp",
      width: 600,
      height: 338,
      label: isEs ? "Villa del acantilado" : "Cliff villa",
      caption: isEs
        ? "Pabellón de piedra y piscina infinita junto al mar."
        : "A stone pavilion and infinity pool above the sea.",
    },
    {
      file: "blueprint-apartment.mp4",
      poster: "blueprint-apartment-poster.webp",
      width: 600,
      height: 338,
      label: isEs ? "Apartamento" : "Apartment",
      caption: isEs
        ? "Un plano comercial convertido en una vivienda 3D."
        : "A sales-brochure floor plan turned into a 3D home.",
    },
    {
      file: "casa-construccion.mp4",
      poster: "casa-construccion-poster.webp",
      width: 720,
      height: 540,
      label: isEs ? "Casa Cali · ensamblaje" : "Casa Cali · assembly",
      caption: isEs
        ? "La secuencia original de construcción piso a piso."
        : "The original floor-by-floor construction sequence.",
    },
    {
      file: "casa-cali-film.mp4",
      poster: "casa-cali-film-poster.webp",
      width: 960,
      height: 540,
      label: isEs ? "Casa Cali · película con sonido" : "Casa Cali · assembly film with audio",
      caption: isEs
        ? "Ensamblaje piso a piso (12 s, 24 fps) con transición nocturna y audio sincronizado."
        : "Floor-by-floor assembly (12 s, 24 fps) with blue-hour transition and synchronized audio.",
    },
  ]
    .map(
      ({ file, poster, width, height, label, caption }) => `                    <figure class="brief-diagram">
                        <video controls playsinline preload="none" poster="/assets/media/${poster}" width="${width}" height="${height}" aria-label="${escapeHtml(label)}">
                            <source src="/assets/media/${file}" type="video/mp4">
                        </video>
                        <figcaption><strong>${escapeHtml(label)}</strong> · ${escapeHtml(caption)}</figcaption>
                    </figure>`
    )
    .join("\n");
  const blueprintSummary = isEs
    ? {
        title: "Blueprint: arquitectura escrita como código",
        description: "Una skill que transforma bocetos, planos o referencias en escenas arquitectónicas de Blender, renders y películas de construcción. La geometría se genera con Python: cada pieza se mantiene como objeto independiente y puede animarse por etapas.",
        details: [
          ["Entrada", "Bocetos, planos y referencias se traducen primero a medidas, estancias y aberturas."],
          ["Construcción", "Scripts de Python generan la escena por componentes y niveles; no se modela la casa a mano."],
          ["Salida", "Renders, recorridos y animaciones de ensamblaje, con efectos de sonido sincronizados."],
          ["Ejemplo", "Casa Cali: lote de 7 × 15 m, cuatro niveles y siete auditorías geométricas."],
        ],
        link: "Ver Blueprint en GitHub",
      }
    : {
        title: "Blueprint: architecture as code",
        description: "An agent skill that turns sketches, floor plans, or references into Blender architecture scenes, renders, and construction films. Python generates the geometry; each component remains an independent object and can be animated by build stage.",
        details: [
          ["Input", "Sketches, plans, and references are first translated into dimensions, rooms, and openings."],
          ["Build", "Python scripts generate the scene component by component and floor by floor—no hand-modeled house."],
          ["Output", "Renders, walkthroughs, and assembly animations with synchronized sound effects."],
          ["Example", "Casa Cali: a 7 × 15 m lot, four levels, and seven geometry audits."],
        ],
        link: "View Blueprint on GitHub",
      };
  const blueprintDetails = blueprintSummary.details
    .map(
      ([label, text]) => `                    <article class="lab-detail">
                        <h3>${escapeHtml(label)}</h3>
                        <p>${escapeHtml(text)}</p>
                    </article>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="theme-color" content="#070807">
    <link rel="canonical" href="${canonicalUrl}">
    <link rel="alternate" hreflang="es" href="${esUrl}">
    <link rel="alternate" hreflang="en" href="${enUrl}">
    <link rel="alternate" hreflang="x-default" href="${esUrl}">
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="preload" href="/assets/fonts/cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/jetbrains-mono-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="${assets.cssPath}">
    <link rel="stylesheet" href="${assets.labCssPath}">
    <script type="module" src="${assets.modelViewerPath}"></script>
    <script type="module" src="${assets.labViewerPath}"></script>
</head>
<body>
    <a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
    <div class="container">
        <header class="brief-header">
            <nav class="breadcrumbs mono" aria-label="${escapeHtml(sectionLabel)}">
                <a href="${homePath}">${escapeHtml(homeLabel)}</a>
                <span aria-hidden="true">/</span>
                <span class="crumb-current" aria-current="page">${escapeHtml(sectionLabel)}</span>
            </nav>
            <nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">
                ${renderLangSwitch(lang, "/lab/", "/en/lab/")}
            </nav>
        </header>
        <main id="main">
            <section class="brief-hero" aria-labelledby="lab-title">
                <h1 id="lab-title">${escapeHtml(sectionLabel)}</h1>
                <p class="brief-summary">${escapeHtml(description)}</p>
            </section>
            <section class="brief-section" aria-label="${escapeHtml(sectionLabel)}">
                <h2 class="brief-section-title"><span class="brief-section-num">01</span><span>${isEs ? "Casa Cali: de plano a edificio" : "Casa Cali: from plan to building"}</span></h2>
                <figure class="brief-diagram">
                    <video autoplay loop muted playsinline preload="metadata" poster="/assets/media/casa-construccion-orbita-poster.webp" width="960" height="540" aria-label="${escapeHtml(videoAlt)}">
                        <source src="/assets/media/casa-construccion-orbita.webm" type="video/webm">
                        <source src="/assets/media/casa-construccion-orbita.mp4" type="video/mp4">
                    </video>
                    <figcaption>${escapeHtml(videoCaption)}</figcaption>
                </figure>
                <div class="lab-stills">
${stills}
                </div>
            </section>
            <section class="brief-section" aria-labelledby="casa-viewer-title">
                <h2 class="brief-section-title"><span class="brief-section-num">02</span><span id="casa-viewer-title">${isEs ? "Explora el edificio" : "Explore the building"}</span></h2>
                <div class="lab-viewer" id="casa-viewer" data-mood="dusk">
                    <header class="lab-viewer-topbar">
                        <div class="lab-viewer-title">
                            <h3>${isEs ? "Proyecto Casa Manuela Beltrán" : "Manuela Beltrán House Project"}</h3>
                            <p>${isEs ? "Cra. 26Q #108-29 · Cali · 7 × 15 m" : "Cra. 26Q #108-29 · Cali · 7 × 15 m"}</p>
                        </div>
                        <div class="lab-viewer-actions">
                            <button class="lab-control active" type="button" data-action="context" aria-pressed="true">${isEs ? "Vecinos" : "Context"}</button>
                            <button class="lab-control active" type="button" data-action="rotate" aria-pressed="true" title="${isEs ? "Activar o pausar el giro automático" : "Toggle automatic rotation"}">⟳ ${isEs ? "Girar" : "Rotate"}</button>
                            <button class="lab-control" type="button" data-action="info" aria-expanded="false" aria-controls="casa-info">ⓘ ${isEs ? "Datos" : "Details"}</button>
                        </div>
                    </header>
                    <aside class="lab-info-panel" id="casa-info" hidden>
                        <h3>${isEs ? "Áreas útiles estimadas" : "Estimated usable areas"}</h3>
                        <dl>
                            <div><dt>${isEs ? "Local P1 + baño y bodega" : "P1 shop + bath and storage"}</dt><dd>69.68 m²</dd></div>
                            <div><dt>${isEs ? "Apartamento 201 · P2" : "Apartment 201 · P2"}</dt><dd>37.83 m²</dd></div>
                            <div><dt>${isEs ? "Apartamento 202 · P2" : "Apartment 202 · P2"}</dt><dd>31.45 m²</dd></div>
                            <div><dt>${isEs ? "Apartamento 301 · P3" : "Apartment 301 · P3"}</dt><dd>37.83 m²</dd></div>
                            <div><dt>${isEs ? "Apartamento 302 · P3" : "Apartment 302 · P3"}</dt><dd>31.45 m²</dd></div>
                            <div><dt>${isEs ? "Terraza BBQ y lavaderos · P4" : "BBQ terrace and laundry · P4"}</dt><dd>71.84 m²</dd></div>
                            <div class="lab-info-total"><dt>${isEs ? "Total construido cubierto" : "Total covered area"}</dt><dd>292.89 m²</dd></div>
                        </dl>
                        <p>${isEs ? "Medidas provisionales pendientes de verificación en obra." : "Provisional measurements pending on-site verification."}</p>
                    </aside>
                    <model-viewer
                        id="casa-model"
                        src="/assets/media/manuela-beltran-cali.glb"
                        poster="/assets/media/casa-isometrica.webp"
                        reveal="auto"
                        interaction-prompt="none"
                        alt="${isEs ? "Modelo 3D interactivo del edificio Casa Manuela Beltrán en Cali" : "Interactive 3D model of Casa Manuela Beltrán in Cali"}"
                        camera-controls
                        touch-action="pan-y"
                        auto-rotate
                        auto-rotate-delay="1800"
                        rotation-per-second="12deg"
                        shadow-intensity="0.85"
                        shadow-softness="0.5"
                        exposure="0.88"
                        environment-image="neutral"
                        camera-orbit="34deg 66deg 34m"
                        camera-target="0m 4.8m 0.5m"
                        min-camera-orbit="auto 12deg 12m"
                        max-camera-orbit="auto 89deg 65m"
                        field-of-view="35deg"
                        ar
                        ar-modes="webxr scene-viewer quick-look">
                        <button class="lab-ar-button" slot="ar-button" type="button">${isEs ? "📱 Ver sobre tu mesa (AR)" : "📱 View in your space (AR)"}</button>
                    </model-viewer>
                    <p class="lab-viewer-fallback" id="casa-fallback" hidden>${isEs ? "El visor 3D no pudo iniciarse en este navegador (WebGL no disponible). Puedes ver las vistas estáticas arriba." : "The 3D viewer could not initialize in this browser (WebGL unavailable). You can review the static renders above."}</p>
                    <div class="lab-viewer-controls">
                        <p class="lab-viewer-hint">${isEs ? "Arrastra para girar 360° · Pellizca para acercar" : "Drag to rotate 360° · Pinch to zoom"}</p>
                        <div class="lab-control-row" role="group" aria-label="${isEs ? "Vistas de cámara" : "Camera views"}">
                            <button class="lab-pill active" type="button" data-orbit="34deg 66deg 34m" data-target="0m 4.8m 0.5m" aria-pressed="true">${isEs ? "Isométrica" : "Isometric"}</button>
                            <button class="lab-pill" type="button" data-orbit="0deg 84deg 30m" data-target="0m 5m 0m" aria-pressed="false">${isEs ? "Fachada" : "Facade"}</button>
                            <button class="lab-pill" type="button" data-orbit="28deg 44deg 19m" data-target="0.6m 9.8m 3.8m" aria-pressed="false">${isEs ? "Terraza BBQ" : "BBQ terrace"}</button>
                            <button class="lab-pill" type="button" data-orbit="0deg 14deg 36m" data-target="0m 4.5m 0m" aria-pressed="false">${isEs ? "Desde arriba" : "Top view"}</button>
                        </div>
                        <div class="lab-control-row" role="group" aria-label="${isEs ? "Iluminación" : "Lighting"}">
                            <button class="lab-pill" type="button" data-mood="day" aria-pressed="false">${isEs ? "☀ Día" : "☀ Day"}</button>
                            <button class="lab-pill active" type="button" data-mood="dusk" aria-pressed="true">${isEs ? "🌅 Atardecer" : "🌅 Dusk"}</button>
                            <button class="lab-pill" type="button" data-mood="night" aria-pressed="false">${isEs ? "🌙 Noche" : "🌙 Night"}</button>
                        </div>
                    </div>
                </div>
            </section>
            <section class="brief-section" aria-labelledby="before-after-title">
                <h2 class="brief-section-title"><span class="brief-section-num">03</span><span id="before-after-title">${isEs ? "Antes / Después y renders nocturnos" : "Before / After &amp; night renders"}</span></h2>
                <p class="brief-summary">${escapeHtml(beforeAfterIntro)}</p>
                <figure class="brief-diagram">
                    <video controls playsinline preload="none" poster="/assets/media/casa-before-after-wipe-poster.webp" width="960" height="720" aria-label="${escapeHtml(wipeAlt)}">
                        <source src="/assets/media/casa-before-after-wipe.mp4" type="video/mp4">
                    </video>
                    <figcaption>${escapeHtml(wipeCaption)}</figcaption>
                </figure>
                <figure class="brief-diagram">
                    <img src="/assets/media/casa-before-after.webp" alt="${escapeHtml(stripAlt)}" width="1600" height="540" loading="lazy" decoding="async">
                    <figcaption>${escapeHtml(stripCaption)}</figcaption>
                </figure>
                <div class="lab-night-stills">
${nightStills}
                </div>
            </section>
            <section class="brief-section" aria-labelledby="blueprint-title">
                <h2 class="brief-section-title"><span class="brief-section-num">04</span><span id="blueprint-title">${escapeHtml(blueprintSummary.title)}</span></h2>
                <p class="brief-summary">${escapeHtml(blueprintSummary.description)}</p>
                <div class="lab-details">
${blueprintDetails}
                </div>
                <div class="lab-films">
${blueprintFilms}
                </div>
                <div class="brief-actions">
                    <a class="brief-btn brief-btn-primary" href="https://github.com/Nyxera0x/blueprint" target="_blank" rel="noopener noreferrer">${escapeHtml(blueprintSummary.link)}</a>
                </div>
            </section>
        </main>
${renderFooter(site)}
    </div>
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
            <a href="/cv">CV (PDF)</a>
            <a href="/gh">GitHub</a>
        </div>
    </main>
</body>
</html>
`;
}

function renderSitemapUrl(loc, esHref, enHref, priority, lastmod = SITEMAP_LASTMOD) {
  return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${priority}</priority>
    <xhtml:link rel="alternate" hreflang="es" href="${esHref}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${enHref}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${esHref}"/>
  </url>`;
}

function resolveNotesLastmod(notes) {
  const dates = notes
    .map((n) => n.updated || n.created)
    .filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  return dates.at(-1) || "2026-12-25";
}

function renderSitemap(projectsEs, notesLastmod) {
  const entries = [
    renderSitemapUrl(`${SITE_ORIGIN}/`, `${SITE_ORIGIN}/`, `${SITE_ORIGIN}/en/`, "1.0"),
    renderSitemapUrl(`${SITE_ORIGIN}/en/`, `${SITE_ORIGIN}/`, `${SITE_ORIGIN}/en/`, "0.9"),
    renderSitemapUrl(`${SITE_ORIGIN}/lab/`, `${SITE_ORIGIN}/lab/`, `${SITE_ORIGIN}/en/lab/`, "0.7", "2026-12-26"),
    renderSitemapUrl(`${SITE_ORIGIN}/en/lab/`, `${SITE_ORIGIN}/lab/`, `${SITE_ORIGIN}/en/lab/`, "0.7", "2026-12-26"),
    renderSitemapUrl(`${SITE_ORIGIN}/notes/`, `${SITE_ORIGIN}/notes/`, `${SITE_ORIGIN}/en/notes/`, "0.7", notesLastmod),
    renderSitemapUrl(`${SITE_ORIGIN}/en/notes/`, `${SITE_ORIGIN}/notes/`, `${SITE_ORIGIN}/en/notes/`, "0.7", notesLastmod),
  ];

  for (const proj of projectsEs.projects) {
    const esHref = `${SITE_ORIGIN}${proj.esPath}`;
    const enHref = `${SITE_ORIGIN}${proj.enPath}`;
    entries.push(renderSitemapUrl(esHref, esHref, enHref, "0.8"));
  }

  for (const proj of projectsEs.projects) {
    const esHref = `${SITE_ORIGIN}${proj.esPath}`;
    const enHref = `${SITE_ORIGIN}${proj.enPath}`;
    entries.push(renderSitemapUrl(enHref, esHref, enHref, "0.8"));
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>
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

function writeBinaryChecked(absPath, content, drifted, label) {
  if (CHECK_ONLY) {
    let existing;
    try {
      existing = readFileSync(absPath);
    } catch {
      drifted.push(label);
      return;
    }
    if (!existing.equals(content)) {
      drifted.push(label);
    }
    return;
  }
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content);
}

function main() {
  const minifiedCss = minifyCss(readFileSync(resolve(ROOT, "assets/css/obsidian.css"), "utf8"));
  const minifiedLabCss = minifyCss(readFileSync(resolve(ROOT, "assets/css/lab-viewer.css"), "utf8"));
  const cssHash = sha256Bytes(Buffer.from(minifiedCss, "utf8")).slice(0, 8);
  const labCssHash = sha256Bytes(Buffer.from(minifiedLabCss, "utf8")).slice(0, 8);
  const jsHash = hashFile("assets/js/telemetry.js");
  const labViewerHash = hashFile("assets/js/lab-viewer.js");
  const modelViewerBytes = readFileSync(MODEL_VIEWER_SOURCE);
  const modelViewerHash = sha256Bytes(modelViewerBytes).slice(0, 8);
  const cvSha256 = sha256File(CV_REL_PATH);
  const assets = {
    cssPath: `/assets/css/obsidian.css?v=${cssHash}`,
    labCssPath: `/assets/css/lab-viewer.css?v=${labCssHash}`,
    jsPath: `/assets/js/telemetry.js?v=${jsHash}`,
    labViewerPath: `/assets/js/lab-viewer.js?v=${labViewerHash}`,
    modelViewerPath: `/${MODEL_VIEWER_REL_PATH}?v=${modelViewerHash}`,
  };

  const siteEs = JSON.parse(readFileSync(resolve(ROOT, "content/site.es.json"), "utf8"));
  const siteEn = JSON.parse(readFileSync(resolve(ROOT, "content/site.en.json"), "utf8"));
  const projectsEs = JSON.parse(readFileSync(resolve(ROOT, "content/projects.es.json"), "utf8"));
  const projectsEn = JSON.parse(readFileSync(resolve(ROOT, "content/projects.en.json"), "utf8"));
  const vaultNotesPath = resolve(ROOT, "content/vault-notes.json");
  const vaultNotes = existsSync(vaultNotesPath)
    ? JSON.parse(readFileSync(vaultNotesPath, "utf8")).notes ?? []
    : [];

  const generatedAssetsContent = renderGeneratedAssetsTs(assets);
  const sitemapContent = renderSitemap(projectsEs, resolveNotesLastmod(vaultNotes));
  const sha256SumsContent = `${cvSha256}  ${CV_FILENAME}\n`;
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

  writeBinaryChecked(
    resolve(DIST, MODEL_VIEWER_REL_PATH),
    modelViewerBytes,
    drifted,
    `dist/${MODEL_VIEWER_REL_PATH}`
  );

  writeChecked(
    resolve(DIST, "assets/css/obsidian.css"),
    minifiedCss,
    drifted,
    "dist/assets/css/obsidian.css"
  );
  writeChecked(
    resolve(DIST, "assets/css/lab-viewer.css"),
    minifiedLabCss,
    drifted,
    "dist/assets/css/lab-viewer.css"
  );

  writeChecked(resolve(DIST, "index.html"), renderPage(siteEs, assets), drifted, "dist/index.html");
  writeChecked(resolve(DIST, "en/index.html"), renderPage(siteEn, assets), drifted, "dist/en/index.html");
  writeChecked(
    resolve(DIST, "notes/index.html"),
    renderNotesIndexPage("es", vaultNotes, siteEs, assets),
    drifted,
    "dist/notes/index.html"
  );
  writeChecked(
    resolve(DIST, "en/notes/index.html"),
    renderNotesIndexPage("en", vaultNotes, siteEn, assets),
    drifted,
    "dist/en/notes/index.html"
  );
  writeChecked(
    resolve(DIST, "lab/index.html"),
    renderLabPage("es", siteEs, assets),
    drifted,
    "dist/lab/index.html"
  );
  writeChecked(
    resolve(DIST, "en/lab/index.html"),
    renderLabPage("en", siteEn, assets),
    drifted,
    "dist/en/lab/index.html"
  );
  writeChecked(resolve(DIST, "404.html"), render404(assets), drifted, "dist/404.html");

  for (const proj of projectsEs.projects) {
    const outRel = `proyectos/${proj.slug}/index.html`;
    writeChecked(
      resolve(DIST, outRel),
      renderBriefPage(projectsEs, proj, siteEs, assets),
      drifted,
      `dist/${outRel}`
    );
  }

  for (const proj of projectsEn.projects) {
    const outRel = `en/projects/${proj.slug}/index.html`;
    writeChecked(
      resolve(DIST, outRel),
      renderBriefPage(projectsEn, proj, siteEn, assets),
      drifted,
      `dist/${outRel}`
    );
  }

  writeChecked(
    resolve(DIST, "assets/docs/SHA256SUMS"),
    sha256SumsContent,
    drifted,
    "dist/assets/docs/SHA256SUMS"
  );
  writeChecked(resolve(ROOT, "sitemap.xml"), sitemapContent, drifted, "sitemap.xml");
  writeChecked(resolve(DIST, "sitemap.xml"), sitemapContent, drifted, "dist/sitemap.xml");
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
    console.log(`Build artifacts up to date (css=${cssHash}, js=${jsHash}, cv=${cvSha256.slice(0, 12)}).`);
    return;
  }

  const pageCount = 7 + projectsEs.projects.length + projectsEn.projects.length;
  console.log(
    `Built fail-closed dist/ (${pageCount} pages, 4 SVGs, CV+SHA256SUMS) and src/generated-assets.ts (css=${cssHash}, js=${jsHash}).`
  );
}

main();
