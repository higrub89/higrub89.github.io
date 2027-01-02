import { SITE_ORIGIN, resolveMediaUrl } from "../lib/assets.mjs";
import {
  escapeHtml,
  renderBeforeAfterCompare,
  renderCmdkTrigger,
  renderFavicons,
  renderFilmFigure,
  renderFontPreloads,
  renderFooter,
  renderLangSwitch,
  renderLightboxDialog,
  renderModelViewerSection,
  renderSiteNav,
  renderZoomFigure,
} from "../lib/html.mjs";

export function renderLabIndexPage(lab, site, assets) {
  const { lang, homePath, homeLabel, sectionLabel, labPath, esLabPath, enLabPath } = lab;
  const canonicalUrl = `${SITE_ORIGIN}${labPath}`;
  const esUrl = `${SITE_ORIGIN}${esLabPath}`;
  const enUrl = `${SITE_ORIGIN}${enLabPath}`;
  const cc = lab.casaCali;
  const bp = lab.blueprint;

  const spaceCards = lab.index.spaces
    .map((space) => {
      const metrics = space.metrics
        .map((m) => `<span class="spec">${escapeHtml(m)}</span>`)
        .join("");
      const posterUrl = space.posterSrc ? space.posterSrc : resolveMediaUrl(space.poster);
      return `<article class="space-card">
<a class="space-card-media" href="${escapeHtml(space.href)}">
<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(space.posterAlt)}" width="960" height="540" loading="eager" decoding="async">
</a>
<div class="space-card-body">
<span class="brief-badge mono">${escapeHtml(space.badge)}</span>
<h3><a href="${escapeHtml(space.href)}">${escapeHtml(space.title)}</a></h3>
<p>${escapeHtml(space.summary)}</p>
<div class="project-specs">${metrics}</div>
<div class="brief-actions">
<a class="brief-btn brief-btn-primary" href="${escapeHtml(space.href)}">${escapeHtml(space.cta)} <span aria-hidden="true">&rarr;</span></a>
</div>
</div>
</article>`;
    })
    .join("\n");

  const stillsHtml = cc.stills.map((item) => renderZoomFigure(item, 960, 720)).join("\n");
  const nightStillsHtml = cc.beforeAfter.nightStills
    .map((item) => renderZoomFigure(item, 960, 720))
    .join("\n");
  const blueprintDetails = bp.details
    .map(
      (d) =>
        `<article class="lab-detail"><h3>${escapeHtml(d.label)}</h3><p>${escapeHtml(d.text)}</p></article>`
    )
    .join("\n");
  const blueprintFilms = bp.films.map((film) => renderFilmFigure(film)).join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(lab.index.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<meta name="description" content="${escapeHtml(lab.index.description)}">
${renderFontPreloads()}
<link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
<link rel="stylesheet" href="${assets.cmdkCssPath}" integrity="${assets.sri.cmdkCss}">
<link rel="stylesheet" href="${assets.labCssPath}" integrity="${assets.sri.labCss}">
<script type="module" src="${assets.modelViewerPath}" integrity="${assets.sri.modelViewer}"></script>
<script type="module" src="${assets.labViewerPath}" integrity="${assets.sri.labViewer}"></script>
<script src="${assets.cmdkPath}" integrity="${assets.sri.cmdk}" defer></script>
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
<div class="header-status">
${renderSiteNav(site, "lab")}
${renderCmdkTrigger(lang)}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, esLabPath, enLabPath)}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="lab-title">
<h1 id="lab-title">${escapeHtml(lab.index.heroHeading)}</h1>
<p class="brief-summary">${escapeHtml(lab.index.description)}</p>
</section>
<section class="brief-section stage-wide" aria-labelledby="catalog-heading">
<h2 id="catalog-heading" class="brief-section-title">${escapeHtml(lab.index.catalogHeading)}</h2>
<p class="brief-summary">${escapeHtml(lab.index.catalogIntro)}</p>
<div class="lab-catalog">
${spaceCards}
</div>
</section>
<section class="brief-section" aria-label="${escapeHtml(sectionLabel)}">
<h2 class="brief-section-title"><span class="brief-section-num">01</span><span>${escapeHtml(lab.index.sections.overview)}</span></h2>
<figure class="brief-diagram">
<video autoplay loop muted playsinline preload="metadata" poster="${escapeHtml(resolveMediaUrl(cc.orbitVideo.poster))}" width="${cc.orbitVideo.width}" height="${cc.orbitVideo.height}" aria-label="${escapeHtml(cc.orbitVideo.alt)}">
<source src="${escapeHtml(resolveMediaUrl(cc.orbitVideo.webm))}" type="video/webm">
<source src="${escapeHtml(resolveMediaUrl(cc.orbitVideo.mp4))}" type="video/mp4">
</video>
<figcaption>${escapeHtml(cc.orbitVideo.caption)}</figcaption>
</figure>
<div class="lab-stills">
${stillsHtml}
</div>
</section>
${renderModelViewerSection(cc.viewer, "02", "casa-viewer-title", lab.index.sections.viewer)}
<section class="brief-section stage-wide" aria-labelledby="before-after-title">
<h2 class="brief-section-title"><span class="brief-section-num">03</span><span id="before-after-title">${escapeHtml(lab.index.sections.beforeAfter)}</span></h2>
<p class="brief-summary">${escapeHtml(cc.beforeAfter.intro)}</p>
${renderBeforeAfterCompare(cc.beforeAfter)}
<div class="lab-night-stills">
${nightStillsHtml}
</div>
</section>
<section class="brief-section" aria-labelledby="blueprint-title">
<h2 class="brief-section-title"><span class="brief-section-num">04</span><span id="blueprint-title">${escapeHtml(lab.index.sections.blueprint)}</span></h2>
<p class="brief-summary">${escapeHtml(bp.descriptionLong)}</p>
<div class="lab-details">
${blueprintDetails}
</div>
<div class="lab-films">
${blueprintFilms}
</div>
<div class="brief-actions">
<a class="brief-btn brief-btn-primary" href="${escapeHtml(bp.repoUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(bp.repoLabel)}</a>
</div>
</section>
${renderLightboxDialog(lab.lightbox)}
</main>
${renderFooter(site)}
</div>
</body>
</html>
`;
}
