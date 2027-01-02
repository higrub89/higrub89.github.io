import { GITHUB_URL, LINKEDIN_URL, SITE_ORIGIN } from "../lib/assets.mjs";
import {
  escapeHtml,
  renderCmdkTrigger,
  renderFavicons,
  renderFontPreloads,
  renderFooter,
  renderLangSwitch,
  renderSiteNav,
  svgIcon,
} from "../lib/html.mjs";

export function renderBriefPage(briefsData, proj, site, assets) {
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

  const hasCi = Boolean(proj.workflow) && proj.hasCi !== false;
  const localLabel = isEs ? "VERIFICADO LOCAL" : "LOCAL VERIFIED";
  const localTitle = isEs
    ? "Verificado localmente sin workflow CI público"
    : "Verified locally without a public CI workflow";
  const ciBadgeHtml = hasCi
    ? `<a href="https://github.com/${proj.repo}/actions/workflows/${proj.workflow}" target="_blank" rel="noopener noreferrer" class="ci-telemetry" data-ci-repo="${proj.id}" data-ci-state="pending" aria-live="polite" title="${escapeHtml(ui.pendingTitle)}">
                        <span class="telemetry-beacon" aria-hidden="true"></span>
                        <span class="mono telemetry-text">${escapeHtml(ui.pendingLabel)}</span>
                        ${svgIcon("icon-external", "telemetry-icon")}
                    </a>`
    : `<span class="ci-telemetry" data-ci-state="local" title="${escapeHtml(localTitle)}">
                        <span class="telemetry-beacon" aria-hidden="true"></span>
                        <span class="mono telemetry-text">${escapeHtml(localLabel)}</span>
                    </span>`;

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
    ${renderFavicons()}
    <link rel="canonical" href="${canonicalUrl}">
    <link rel="alternate" hreflang="es" href="${esUrl}">
    <link rel="alternate" hreflang="en" href="${enUrl}">
    <link rel="alternate" hreflang="x-default" href="${esUrl}">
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
    <script type="application/ld+json">
${jsonLd}
    </script>
    ${renderFontPreloads()}
    <link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
    <link rel="stylesheet" href="${assets.cmdkCssPath}" integrity="${assets.sri.cmdkCss}">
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
            <div class="header-status">
                ${renderSiteNav(site, "systems")}
                ${renderCmdkTrigger(lang)}
                <nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">
                    ${renderLangSwitch(lang, proj.esPath, proj.enPath)}
                </nav>
            </div>
        </header>
        <main id="main">
            <section class="brief-hero" aria-labelledby="brief-title">
                <div class="brief-meta-bar">
                    <span class="brief-badge mono">${escapeHtml(proj.badge)}</span>
                    ${ciBadgeHtml}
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
            <section class="brief-section" data-reveal aria-labelledby="specs-heading">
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
            <section class="brief-section" data-reveal aria-labelledby="invariants-heading">
                <h2 id="invariants-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">03</span> ${escapeHtml(ui.invariantsHeading)}</h2>
                <div class="invariants-grid">
${invariantsHtml}
                </div>
            </section>
            <section class="brief-section" data-reveal aria-labelledby="adr-heading">
                <h2 id="adr-heading" class="brief-section-title"><span class="brief-section-num" aria-hidden="true">04</span> ${escapeHtml(ui.adrHeading)}</h2>
                <div class="adr-list">
${adrsHtml}
                </div>
            </section>
            <section class="brief-section" data-reveal aria-labelledby="verification-heading">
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
    <script src="${assets.jsPath}" integrity="${assets.sri.js}" defer></script>
    <script src="${assets.cmdkPath}" integrity="${assets.sri.cmdk}" defer></script>
</body>
</html>
`;
}
