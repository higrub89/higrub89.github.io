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

export function renderCasaCaliSpacePage(lab, site, assets) {
  const { lang, homePath, homeLabel, sectionLabel, labPath } = lab;
  const cc = lab.casaCali;
  const isEs = lang === "es";
  const canonicalUrl = `${SITE_ORIGIN}${isEs ? cc.esPath : cc.enPath}`;
  const esUrl = `${SITE_ORIGIN}${cc.esPath}`;
  const enUrl = `${SITE_ORIGIN}${cc.enPath}`;

  const stillsHtml = cc.stills.map((item) => renderZoomFigure(item, 960, 720)).join("\n");
  const nightStillsHtml = cc.beforeAfter.nightStills
    .map((item) => renderZoomFigure(item, 960, 720))
    .join("\n");
  const casaFilms = lab.blueprint.films
    .filter((f) => f.file === "casa-construccion.mp4" || f.file === "casa-cali-film.mp4")
    .map((film) => renderFilmFigure(film))
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(cc.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<meta name="description" content="${escapeHtml(cc.description)}">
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
<a href="${labPath}">${escapeHtml(sectionLabel)}</a>
<span aria-hidden="true">/</span>
<span class="crumb-current" aria-current="page">${escapeHtml(cc.breadcrumb)}</span>
</nav>
<div class="header-status">
${renderSiteNav(site, "lab")}
${renderCmdkTrigger(lang)}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, cc.esPath, cc.enPath)}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="space-title">
<span class="brief-badge mono">${escapeHtml(cc.badge)}</span>
<h1 id="space-title">${escapeHtml(cc.heading)}</h1>
<p class="brief-summary">${escapeHtml(cc.description)}</p>
</section>
${renderModelViewerSection(cc.viewer, "01", "casa-viewer-title", cc.viewer.heading)}
<section class="brief-section stage-wide" aria-labelledby="before-after-title">
<h2 class="brief-section-title"><span class="brief-section-num">02</span><span id="before-after-title">${escapeHtml(cc.beforeAfter.heading)}</span></h2>
<p class="brief-summary">${escapeHtml(cc.beforeAfter.intro)}</p>
${renderBeforeAfterCompare(cc.beforeAfter)}
<div class="lab-night-stills">
${nightStillsHtml}
</div>
</section>
<section class="brief-section" aria-labelledby="stills-title">
<h2 class="brief-section-title"><span class="brief-section-num">03</span><span id="stills-title">${escapeHtml(cc.breadcrumb)}</span></h2>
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
<div class="lab-films">
${casaFilms}
</div>
</section>
<section class="brief-section">
<div class="brief-actions">
<a class="brief-btn brief-btn-primary" href="${escapeHtml(cc.otherSpace.href)}">${escapeHtml(cc.otherSpace.label)}: ${escapeHtml(cc.otherSpace.title)} <span aria-hidden="true">&rarr;</span></a>
<a class="brief-btn" href="${escapeHtml(labPath)}"><span aria-hidden="true">&larr;</span> ${escapeHtml(sectionLabel)}</a>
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

export function renderBlueprintSpacePage(lab, site, assets) {
  const { lang, homePath, homeLabel, sectionLabel, labPath } = lab;
  const bp = lab.blueprint;
  const isEs = lang === "es";
  const canonicalUrl = `${SITE_ORIGIN}${isEs ? bp.esPath : bp.enPath}`;
  const esUrl = `${SITE_ORIGIN}${bp.esPath}`;
  const enUrl = `${SITE_ORIGIN}${bp.enPath}`;

  const blueprintDetails = bp.details
    .map(
      (d) =>
        `<article class="lab-detail"><h3>${escapeHtml(d.label)}</h3><p>${escapeHtml(d.text)}</p></article>`
    )
    .join("\n");

  const auditsHtml = bp.audits
    .map(
      (aud) =>
        `<article class="invariant-card"><span class="adr-id mono">${escapeHtml(aud.id)}</span><h3>${escapeHtml(aud.title)}</h3><p>${escapeHtml(aud.text)}</p></article>`
    )
    .join("\n");

  const blueprintFilms = bp.films.map((film) => renderFilmFigure(film)).join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(bp.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<meta name="description" content="${escapeHtml(bp.description)}">
${renderFontPreloads()}
<link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
<link rel="stylesheet" href="${assets.labCssPath}" integrity="${assets.sri.labCss}">
</head>
<body>
<a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
<div class="container">
<header class="brief-header">
<nav class="breadcrumbs mono" aria-label="${escapeHtml(sectionLabel)}">
<a href="${homePath}">${escapeHtml(homeLabel)}</a>
<span aria-hidden="true">/</span>
<a href="${labPath}">${escapeHtml(sectionLabel)}</a>
<span aria-hidden="true">/</span>
<span class="crumb-current" aria-current="page">${escapeHtml(bp.breadcrumb)}</span>
</nav>
<div class="header-status">
${renderSiteNav(site, "lab")}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, bp.esPath, bp.enPath)}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="blueprint-space-title">
<span class="brief-badge mono">${escapeHtml(bp.badge)}</span>
<h1 id="blueprint-space-title">${escapeHtml(bp.heading)}</h1>
<p class="brief-summary">${escapeHtml(bp.descriptionLong)}</p>
<div class="brief-actions">
<a class="brief-btn brief-btn-primary" href="${escapeHtml(bp.repoUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(bp.repoLabel)}</a>
<a class="brief-btn" href="${escapeHtml(bp.otherSpace.href)}">${escapeHtml(bp.otherSpace.title)} <span aria-hidden="true">&rarr;</span></a>
</div>
</section>
<section class="brief-section" aria-labelledby="methodology-heading">
<h2 id="methodology-heading" class="brief-section-title"><span class="brief-section-num">01</span><span>${escapeHtml(bp.detailsHeading)}</span></h2>
<div class="lab-details">
${blueprintDetails}
</div>
</section>
<section class="brief-section" aria-labelledby="audits-heading">
<h2 id="audits-heading" class="brief-section-title"><span class="brief-section-num">02</span><span>${escapeHtml(bp.auditsHeading)}</span></h2>
<p class="brief-summary">${escapeHtml(bp.auditsIntro)}</p>
<div class="invariants-grid">
${auditsHtml}
</div>
</section>
<section class="brief-section stage-wide" aria-labelledby="films-heading">
<h2 id="films-heading" class="brief-section-title"><span class="brief-section-num">03</span><span>${escapeHtml(bp.filmsHeading)}</span></h2>
<div class="lab-films">
${blueprintFilms}
</div>
</section>
<section class="brief-section">
<div class="brief-actions">
<a class="brief-btn brief-btn-primary" href="${escapeHtml(bp.otherSpace.href)}">${escapeHtml(bp.otherSpace.label)}: ${escapeHtml(bp.otherSpace.title)} <span aria-hidden="true">&rarr;</span></a>
<a class="brief-btn" href="${escapeHtml(labPath)}"><span aria-hidden="true">&larr;</span> ${escapeHtml(sectionLabel)}</a>
</div>
</section>
</main>
${renderFooter(site)}
</div>
</body>
</html>
`;
}
