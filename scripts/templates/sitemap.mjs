import { LAB_LASTMOD, SITEMAP_LASTMOD, SITE_ORIGIN } from "../lib/assets.mjs";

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

export function resolveNotesLastmod(notes) {
  const dates = notes
    .map((n) => n.updated || n.created)
    .filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  return dates.at(-1) || "2026-12-25";
}

export function renderSitemap(projectsEs, labEs, notesLastmod) {
  const entries = [
    renderSitemapUrl(`${SITE_ORIGIN}/`, `${SITE_ORIGIN}/`, `${SITE_ORIGIN}/en/`, "1.0"),
    renderSitemapUrl(`${SITE_ORIGIN}/en/`, `${SITE_ORIGIN}/`, `${SITE_ORIGIN}/en/`, "0.9"),
    renderSitemapUrl(
      `${SITE_ORIGIN}/lab/`,
      `${SITE_ORIGIN}/lab/`,
      `${SITE_ORIGIN}/en/lab/`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/en/lab/`,
      `${SITE_ORIGIN}/lab/`,
      `${SITE_ORIGIN}/en/lab/`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}${labEs.casaCali.esPath}`,
      `${SITE_ORIGIN}${labEs.casaCali.esPath}`,
      `${SITE_ORIGIN}${labEs.casaCali.enPath}`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}${labEs.casaCali.enPath}`,
      `${SITE_ORIGIN}${labEs.casaCali.esPath}`,
      `${SITE_ORIGIN}${labEs.casaCali.enPath}`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}${labEs.blueprint.esPath}`,
      `${SITE_ORIGIN}${labEs.blueprint.esPath}`,
      `${SITE_ORIGIN}${labEs.blueprint.enPath}`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}${labEs.blueprint.enPath}`,
      `${SITE_ORIGIN}${labEs.blueprint.esPath}`,
      `${SITE_ORIGIN}${labEs.blueprint.enPath}`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/lab/wasm-can/`,
      `${SITE_ORIGIN}/lab/wasm-can/`,
      `${SITE_ORIGIN}/en/lab/wasm-can/`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/en/lab/wasm-can/`,
      `${SITE_ORIGIN}/lab/wasm-can/`,
      `${SITE_ORIGIN}/en/lab/wasm-can/`,
      "0.7",
      LAB_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/tools/`,
      `${SITE_ORIGIN}/tools/`,
      `${SITE_ORIGIN}/en/tools/`,
      "0.7",
      SITEMAP_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/en/tools/`,
      `${SITE_ORIGIN}/tools/`,
      `${SITE_ORIGIN}/en/tools/`,
      "0.7",
      SITEMAP_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/resume/`,
      `${SITE_ORIGIN}/resume/`,
      `${SITE_ORIGIN}/en/resume/`,
      "0.8",
      SITEMAP_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/en/resume/`,
      `${SITE_ORIGIN}/resume/`,
      `${SITE_ORIGIN}/en/resume/`,
      "0.8",
      SITEMAP_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/status/`,
      `${SITE_ORIGIN}/status/`,
      `${SITE_ORIGIN}/en/status/`,
      "0.6",
      SITEMAP_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/en/status/`,
      `${SITE_ORIGIN}/status/`,
      `${SITE_ORIGIN}/en/status/`,
      "0.6",
      SITEMAP_LASTMOD
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/notes/`,
      `${SITE_ORIGIN}/notes/`,
      `${SITE_ORIGIN}/en/notes/`,
      "0.7",
      notesLastmod
    ),
    renderSitemapUrl(
      `${SITE_ORIGIN}/en/notes/`,
      `${SITE_ORIGIN}/notes/`,
      `${SITE_ORIGIN}/en/notes/`,
      "0.7",
      notesLastmod
    ),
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
