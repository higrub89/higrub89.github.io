import { SITE_ORIGIN } from "../lib/assets.mjs";
import {
  escapeHtml,
  renderFavicons,
  renderFontPreloads,
  renderFooter,
  renderLangSwitch,
  renderSiteNav,
} from "../lib/html.mjs";

export function renderNotesIndexPage(lang, notes, site, assets) {
  const isEs = lang === "es";
  const currentPath = isEs ? "/notes/" : "/en/notes/";
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}/notes/`;
  const enUrl = `${SITE_ORIGIN}/en/notes/`;
  const homePath = isEs ? "/" : "/en/";
  const feedPath = isEs ? "/notes/feed.xml" : "/en/notes/feed.xml";
  const feedLabel = isEs ? "Feed Atom" : "Atom Feed";
  const feedTitle = isEs
    ? "Feed Atom de Notas de Ingeniería"
    : "Atom Feed for Engineering Notes";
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
      ? `<p class="brief-summary">${escapeHtml(emptyMsg)}</p>`
      : notes
          .map((note) => {
            const tags = (Array.isArray(note.tags) ? note.tags : [])
              .map((tag) => `<span class="spec">${escapeHtml(tag)}</span>`)
              .join("\n");
            const summary = note.summary ? `\n<p>${escapeHtml(note.summary)}</p>` : "";
            return `<article class="invariant-card">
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
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<link rel="alternate" type="application/atom+xml" title="${escapeHtml(feedTitle)}" href="${feedPath}">
<meta name="description" content="${escapeHtml(description)}">
${renderFontPreloads()}
<link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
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
${renderSiteNav(site, "notes")}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, "/notes/", "/en/notes/")}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="notes-title">
<h1 id="notes-title">${escapeHtml(sectionLabel)}</h1>
<p class="brief-summary">${escapeHtml(description)}</p>
<div class="brief-actions">
<a class="brief-btn mono" href="${feedPath}" type="application/atom+xml">${escapeHtml(feedLabel)}</a>
</div>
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
