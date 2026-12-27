import {
  EMAIL,
  GITHUB_URL,
  LINKEDIN_URL,
  SITE_ORIGIN,
  resolveMediaUrl,
} from "../lib/assets.mjs";
import {
  escapeHtml,
  renderFavicons,
  renderFontPreloads,
  renderFooter,
  renderLangSwitch,
  renderSiteNav,
  svgIcon,
} from "../lib/html.mjs";

export function renderHomePage(site, assets) {
  const jsonLd = JSON.stringify({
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
  });

  const statementParagraphs = site.statement.map((p) => `<p>${p}</p>`).join("\n");

  const principles = site.doctrine.items
    .map(
      (item) =>
        `<article class="principle"><h4>${svgIcon(item.icon)} ${escapeHtml(item.title)}</h4><p>${escapeHtml(item.description)}</p></article>`
    )
    .join("\n");

  const sc = site.showcase;
  const showcaseMetrics = sc.metrics
    .map((m) => `<li class="spec">${escapeHtml(m)}</li>`)
    .join("");
  const showcaseSection = sc
    ? `<section class="visual-showcase" aria-labelledby="showcase-heading">
<div class="showcase-grid">
<div class="showcase-media">
<video autoplay loop muted playsinline preload="metadata" poster="${escapeHtml(resolveMediaUrl(sc.videoPoster))}" width="960" height="540" aria-label="${escapeHtml(sc.videoAlt)}">
<source src="${escapeHtml(resolveMediaUrl(sc.videoWebm))}" type="video/webm">
<source src="${escapeHtml(resolveMediaUrl(sc.videoMp4))}" type="video/mp4">
</video>
</div>
<div class="showcase-copy">
<span class="brief-badge mono">${escapeHtml(sc.badge)}</span>
<h3 id="showcase-heading">${escapeHtml(sc.title)}</h3>
<p>${escapeHtml(sc.description)}</p>
<ul class="showcase-metrics">${showcaseMetrics}</ul>
<div class="brief-actions">
<a href="${escapeHtml(sc.primaryHref)}" class="brief-btn brief-btn-primary">${escapeHtml(sc.primaryCta)} <span aria-hidden="true">&rarr;</span></a>
<a href="${escapeHtml(sc.secondaryHref)}" class="brief-btn">${escapeHtml(sc.secondaryCta)}</a>
</div>
</div>
</div>
</section>`
    : "";

  const projects = site.arsenal.projects
    .map((proj) => {
      const specs = proj.specs
        .map((spec) => `<span class="spec">${escapeHtml(spec)}</span>`)
        .join("");
      const sourceLabel = `${site.arsenal.sourceLinkPrefix} ${proj.name} ${site.arsenal.sourceLinkSuffix}`;
      const briefAria = `${site.arsenal.briefAriaPrefix} ${proj.name}`;
      const hasCi = Boolean(proj.workflow) && proj.hasCi !== false;
      const localLabel = site.lang === "es" ? "VERIFICADO LOCAL" : "LOCAL VERIFIED";
      const localTitle =
        site.lang === "es"
          ? "Verificado localmente sin workflow CI público"
          : "Verified locally without a public CI workflow";
      const ciBadge = hasCi
        ? `<a href="https://github.com/${proj.repo}/actions/workflows/${proj.workflow}" target="_blank" rel="noopener noreferrer" class="ci-telemetry" data-ci-repo="${proj.id}" data-ci-state="pending" aria-live="polite" title="${escapeHtml(site.arsenal.pendingTitle)}"><span class="telemetry-beacon" aria-hidden="true"></span><span class="mono telemetry-text">${escapeHtml(site.arsenal.pendingLabel)}</span>${svgIcon("icon-external", "telemetry-icon")}</a>`
        : `<span class="ci-telemetry" data-ci-state="local" title="${escapeHtml(localTitle)}"><span class="telemetry-beacon" aria-hidden="true"></span><span class="mono telemetry-text">${escapeHtml(localLabel)}</span></span>`;
      return `<article class="project-card">
<div class="card-header"><h4>${escapeHtml(proj.name)}</h4>${ciBadge}</div>
<p class="project-desc">${proj.description}</p>
<div class="card-footer"><div class="project-specs">${specs}</div><div class="card-actions"><a href="${proj.briefPath}" class="brief-link" aria-label="${escapeHtml(briefAria)}">${escapeHtml(site.arsenal.briefLinkLabel)} <span aria-hidden="true">&rarr;</span></a><a href="https://github.com/${proj.repo}" target="_blank" rel="noopener noreferrer" class="project-link" aria-label="${escapeHtml(sourceLabel)}" title="${escapeHtml(sourceLabel)}">${svgIcon("icon-github")}</a></div></div>
</article>`;
    })
    .join("\n");

  const matrixCards = site.matrix.cards
    .map((card) => {
      const listItems = card.items
        .map((item) => `<li><span>${escapeHtml(item.label)}</span> ${escapeHtml(item.value)}</li>`)
        .join("");
      return `<article class="matrix-card"><h4 class="matrix-head">${svgIcon(card.icon)} ${escapeHtml(card.title)}</h4><ul>${listItems}</ul></article>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${site.lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(site.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${site.canonical}">
<link rel="alternate" hreflang="es" href="${SITE_ORIGIN}/">
<link rel="alternate" hreflang="en" href="${SITE_ORIGIN}/en/">
<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}/">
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
<script type="application/ld+json">${jsonLd}</script>
${renderFontPreloads()}
<link rel="stylesheet" href="${assets.cssPath}">
</head>
<body>
<a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
<div class="container">
<header>
<div class="identity"><h1>${escapeHtml(site.identity.name)}</h1><h2>${escapeHtml(site.identity.subtitle)}</h2></div>
<div class="header-status">
${renderSiteNav(site, "systems")}
<div class="status-indicator mono"><span class="status-dot" aria-hidden="true"></span><span>${escapeHtml(site.statusBadge)}</span></div>
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(site.lang)}</nav>
</div>
</header>
<main id="main">
<section class="statement-section" aria-label="${escapeHtml(site.identity.subtitle)}"><div class="statement-line" aria-hidden="true"></div><div class="statement-text">${statementParagraphs}</div></section>
<section class="doctrine" aria-labelledby="doctrine-heading"><h3 id="doctrine-heading" class="section-title">${escapeHtml(site.doctrine.title)}</h3><div class="principles-grid">${principles}</div></section>
${showcaseSection}
<section aria-labelledby="arsenal-heading"><h3 id="arsenal-heading" class="section-title arsenal-title">${escapeHtml(site.arsenal.title)}</h3><div class="projects-grid">${projects}</div></section>
<section class="matrix-section" aria-labelledby="matrix-heading"><h3 id="matrix-heading" class="section-title matrix-title">${escapeHtml(site.matrix.title)}</h3><div class="matrix-grid">${matrixCards}</div></section>
</main>
${renderFooter(site)}
</div>
<script src="${assets.jsPath}" defer></script>
</body>
</html>
`;
}
