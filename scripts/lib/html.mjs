import { EMAIL, GITHUB_URL, LINKEDIN_URL, resolveMediaUrl } from "./assets.mjs";

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function svgIcon(symbolId, extraClass = "") {
  const cls = extraClass ? `icon ${extraClass}` : "icon";
  return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="/assets/images/icons.svg#${symbolId}"></use></svg>`;
}

export function renderFavicons() {
  return `<link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#000000">`;
}

export function renderFontPreloads() {
  return `<link rel="preload" href="/assets/fonts/space-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/jetbrains-mono-latin.woff2" as="font" type="font/woff2" crossorigin>`;
}

export function renderLangSwitch(lang, esHref = "/", enHref = "/en/") {
  if (lang === "es") {
    return `<span class="active" aria-current="page">ES</span><span class="lang-sep" aria-hidden="true">/</span><a href="${enHref}" hreflang="en" lang="en">EN</a>`;
  }
  return `<a href="${esHref}" hreflang="es" lang="es">ES</a><span class="lang-sep" aria-hidden="true">/</span><span class="active" aria-current="page">EN</span>`;
}

export function renderCmdkTrigger(lang) {
  const label = lang === "es" ? "Abrir paleta de comandos" : "Open command palette";
  return `<button type="button" class="cmdk-trigger mono" data-cmdk-trigger aria-haspopup="dialog" aria-controls="cmdk-dialog" aria-expanded="false" aria-label="${escapeHtml(label)}" hidden>⌘K</button>`;
}

export function renderSiteNav(site, activeId = "") {
  if (!site.nav?.items?.length) {
    return "";
  }
  const items = site.nav.items
    .map((item) => {
      const current = item.id === activeId ? ' aria-current="page"' : "";
      const cls = item.id === activeId ? ' class="active"' : "";
      return `<a href="${escapeHtml(item.href)}"${cls}${current}>${escapeHtml(item.label)}</a>`;
    })
    .join("");
  return `<nav class="site-nav mono" aria-label="${escapeHtml(site.nav.ariaLabel)}">${items}</nav>`;
}

export function renderFooter(site) {
  const resumeLink =
    site.footer.resumeHref && site.footer.resumeLabel
      ? `<a href="${escapeHtml(site.footer.resumeHref)}" class="footer-link">${escapeHtml(site.footer.resumeLabel)}</a> &nbsp;&middot;&nbsp; `
      : "";
  return `<footer>
<div class="footer-info">
<div class="mono footer-credentials">MADRID &nbsp;&middot;&nbsp; <a href="https://www.42network.org/" target="_blank" rel="noopener noreferrer" class="footer-link">${escapeHtml(site.footer.networkLabel)}</a> &nbsp;&middot;&nbsp; <a href="https://www.sonovisiongroup.com/" target="_blank" rel="noopener noreferrer" class="footer-link-highlight">${escapeHtml(site.footer.companyLabel)}</a> &nbsp;&middot;&nbsp; <a href="${escapeHtml(site.footer.labHref)}" class="footer-link">${escapeHtml(site.footer.labLabel)}</a> &nbsp;&middot;&nbsp; ${resumeLink}<a href="/assets/docs/SHA256SUMS" class="footer-link" title="${escapeHtml(site.footer.shaTitle)}">${escapeHtml(site.footer.shaLabel)}</a></div>
<div class="mono footer-copy">${escapeHtml(site.footer.copy)}</div>
</div>
<div class="social-links">
<a href="/cv" class="cv-pill mono" title="${escapeHtml(site.footer.cvTitle)}">${escapeHtml(site.footer.cvLabel)}</a>
<a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">${svgIcon("icon-github")}</a>
<a href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn">${svgIcon("icon-linkedin")}</a>
<a href="mailto:${EMAIL}" aria-label="${escapeHtml(site.footer.emailLabel)}" title="${EMAIL}">${svgIcon("icon-envelope")}</a>
</div>
</footer>`;
}

export function renderZoomFigure(item, width = 960, height = 720) {
  const src = resolveMediaUrl(item.file);
  const title = item.label || item.title || "";
  const meta = item.meta || "";
  const caption = item.caption || title;
  const alt = item.alt || title;
  return `<figure class="brief-diagram">
<button type="button" class="lab-zoom-trigger" data-lightbox-src="${escapeHtml(src)}" data-lightbox-title="${escapeHtml(title)}" data-lightbox-meta="${escapeHtml(meta)}" data-lightbox-caption="${escapeHtml(caption)}">
<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="${width}" height="${height}" loading="lazy" decoding="async">
</button>
<figcaption>${escapeHtml(caption)}</figcaption>
</figure>`;
}

export function renderFilmFigure(film) {
  const src = resolveMediaUrl(film.file);
  const poster = resolveMediaUrl(film.poster);
  return `<figure class="brief-diagram">
<video controls playsinline preload="none" poster="${escapeHtml(poster)}" width="${film.width}" height="${film.height}" aria-label="${escapeHtml(film.label)}">
<source src="${escapeHtml(src)}" type="video/mp4">
</video>
<figcaption><strong>${escapeHtml(film.label)}</strong> · ${escapeHtml(film.caption)}</figcaption>
</figure>`;
}

export function renderModelViewerSection(viewer, sectionNum, headingId, headingText) {
  const modelSrc = resolveMediaUrl(viewer.modelSrc);
  const posterSrc = resolveMediaUrl(viewer.posterSrc);
  const areaRows = viewer.infoPanel.rows
    .map(
      (row) => `<div><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd></div>`
    )
    .join("\n");
  const hotspots = viewer.hotspots
    .map(
      (hs) =>
        `<button class="lab-hotspot" type="button" slot="${escapeHtml(hs.slot)}" data-position="${escapeHtml(hs.position)}" data-normal="${escapeHtml(hs.normal)}" data-orbit="${escapeHtml(hs.orbit)}" data-target="${escapeHtml(hs.target)}"><span class="lab-hotspot-dot" aria-hidden="true"></span><span class="lab-hotspot-label">${escapeHtml(hs.label)}</span></button>`
    )
    .join("\n");
  const cameraButtons = viewer.cameras
    .map(
      (cam) =>
        `<button class="lab-pill${cam.active ? " active" : ""}" type="button" data-orbit="${escapeHtml(cam.orbit)}" data-target="${escapeHtml(cam.target)}" aria-pressed="${cam.active ? "true" : "false"}">${escapeHtml(cam.label)}</button>`
    )
    .join("\n");
  const moodButtons = viewer.moods
    .map(
      (mood) =>
        `<button class="lab-pill${mood.active ? " active" : ""}" type="button" data-mood="${escapeHtml(mood.id)}" aria-pressed="${mood.active ? "true" : "false"}">${escapeHtml(mood.label)}</button>`
    )
    .join("\n");

  return `<section class="brief-section stage-wide" aria-labelledby="${escapeHtml(headingId)}">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(sectionNum)}</span><span id="${escapeHtml(headingId)}">${escapeHtml(headingText)}</span></h2>
<div class="lab-viewer" id="casa-viewer" data-mood="dusk">
<header class="lab-viewer-topbar">
<div class="lab-viewer-title">
<h3>${escapeHtml(viewer.title)}</h3>
<p>${escapeHtml(viewer.subtitle)}</p>
</div>
<div class="lab-viewer-actions">
<button class="lab-control active" type="button" data-action="context" aria-pressed="true">${escapeHtml(viewer.controls.context)}</button>
<button class="lab-control active" type="button" data-action="hotspots" aria-pressed="true" title="${escapeHtml(viewer.controls.hotspotsTitle)}">${escapeHtml(viewer.controls.hotspots)}</button>
<button class="lab-control active" type="button" data-action="rotate" aria-pressed="true" title="${escapeHtml(viewer.controls.rotateTitle)}">⟳ ${escapeHtml(viewer.controls.rotate)}</button>
<button class="lab-control" type="button" data-action="fullscreen" aria-pressed="false" title="${escapeHtml(viewer.controls.fullscreenTitle)}">${escapeHtml(viewer.controls.fullscreen)}</button>
<button class="lab-control" type="button" data-action="info" aria-expanded="false" aria-controls="casa-info">ⓘ ${escapeHtml(viewer.controls.info)}</button>
</div>
</header>
<aside class="lab-info-panel" id="casa-info" hidden>
<h3>${escapeHtml(viewer.infoPanel.title)}</h3>
<dl>
${areaRows}
<div class="lab-info-total"><dt>${escapeHtml(viewer.infoPanel.totalLabel)}</dt><dd>${escapeHtml(viewer.infoPanel.totalValue)}</dd></div>
</dl>
<p>${escapeHtml(viewer.infoPanel.note)}</p>
</aside>
<model-viewer
id="casa-model"
src="${escapeHtml(modelSrc)}"
poster="${escapeHtml(posterSrc)}"
reveal="auto"
interaction-prompt="none"
alt="${escapeHtml(viewer.modelAlt)}"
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
${hotspots}
<button class="lab-ar-button" slot="ar-button" type="button">${escapeHtml(viewer.arLabel)}</button>
</model-viewer>
<p class="lab-viewer-fallback" id="casa-fallback" hidden>${escapeHtml(viewer.fallback)}</p>
<div class="lab-viewer-controls">
<p class="lab-viewer-hint">${escapeHtml(viewer.hint)}</p>
<div class="lab-control-row" role="group" aria-label="${escapeHtml(viewer.cameraGroupLabel)}">
${cameraButtons}
</div>
<div class="lab-control-row" role="group" aria-label="${escapeHtml(viewer.moodGroupLabel)}">
${moodButtons}
</div>
</div>
</div>
</section>`;
}

export function renderBeforeAfterCompare(beforeAfter) {
  const activePair = beforeAfter.pairs[0];
  const pairButtons = beforeAfter.pairs
    .map(
      (pair, idx) =>
        `<button class="ba-pair-btn${idx === 0 ? " active" : ""}" type="button" data-ba-pair="${escapeHtml(pair.id)}" data-ba-day="${escapeHtml(resolveMediaUrl(pair.day))}" data-ba-night="${escapeHtml(resolveMediaUrl(pair.night))}" data-ba-day-alt="${escapeHtml(pair.dayAlt)}" data-ba-night-alt="${escapeHtml(pair.nightAlt)}" aria-pressed="${idx === 0 ? "true" : "false"}">${escapeHtml(pair.label)}</button>`
    )
    .join("\n");

  return `<div class="ba-compare" role="region" aria-label="${escapeHtml(beforeAfter.compareAriaLabel)}">
<div class="ba-toolbar">
<div class="ba-pair-group">
${pairButtons}
</div>
</div>
<div class="ba-stage">
<img class="ba-img-base" src="${escapeHtml(resolveMediaUrl(activePair.night))}" alt="${escapeHtml(activePair.nightAlt)}" width="960" height="720" loading="lazy" decoding="async">
<div class="ba-clip">
<img class="ba-img-overlay" src="${escapeHtml(resolveMediaUrl(activePair.day))}" alt="${escapeHtml(activePair.dayAlt)}" width="960" height="720" loading="lazy" decoding="async">
</div>
<div class="ba-divider" aria-hidden="true"></div>
<span class="ba-label ba-label-left mono">${escapeHtml(beforeAfter.labelLeft)}</span>
<span class="ba-label ba-label-right mono">${escapeHtml(beforeAfter.labelRight)}</span>
<input type="range" class="ba-range" min="0" max="100" value="50" aria-label="${escapeHtml(beforeAfter.rangeAriaLabel)}">
</div>
</div>`;
}

export function renderLightboxDialog(lightbox) {
  return `<dialog class="lab-lightbox" id="lab-lightbox" aria-labelledby="lightbox-title">
<div class="lightbox-frame">
<div class="lightbox-head">
<div class="lightbox-heading">
<h3 id="lightbox-title"></h3>
<p id="lightbox-meta" class="mono"></p>
</div>
<div class="lightbox-actions">
<span id="lightbox-counter" class="mono" aria-live="polite"></span>
<button type="button" class="lightbox-btn" data-lightbox-action="prev" aria-label="${escapeHtml(lightbox.prevLabel)}">&larr;</button>
<button type="button" class="lightbox-btn" data-lightbox-action="next" aria-label="${escapeHtml(lightbox.nextLabel)}">&rarr;</button>
<button type="button" class="lightbox-btn" data-lightbox-action="close" aria-label="${escapeHtml(lightbox.closeLabel)}">&times;</button>
</div>
</div>
<div class="lightbox-body">
<img id="lightbox-img" src="" alt="">
</div>
<p id="lightbox-caption" class="lightbox-caption"></p>
</div>
</dialog>`;
}
