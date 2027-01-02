import { SITE_ORIGIN } from "../lib/assets.mjs";
import {
  escapeHtml,
  renderCmdkTrigger,
  renderFavicons,
  renderFontPreloads,
  renderFooter,
  renderLangSwitch,
  renderSiteNav,
} from "../lib/html.mjs";

const COPY = {
  es: {
    homeLabel: "Inicio",
    sectionLabel: "Estado",
    title: "Estado del Edge y Telemetría — Rubén Darío Higuita",
    description:
      "Monitorización en tiempo real del Worker en Cloudflare Edge, el CDN multimedia R2 (files.rubenhiguita.dev) y los flujos CI de GitHub Actions.",
    heroHeading: "Estado del Edge",
    heroSummary:
      "Salud operativa en vivo de rubenhiguita.dev, latencia de la sonda R2 y resultados de compilación CI de los repositorios monitorizados.",
    bannerLabel: "Estado global del sistema",
    bannerLoading: "Consultando telemetría...",
    bannerLoadingDetail: "Obteniendo la muestra más reciente desde /api/status.",
    badgeChecking: "COMPROBANDO",
    modeChecking: "PENDIENTE",
    lastCheckLabel: "Última verificación",
    uptimeSectionNum: "01",
    uptimeSectionTitle: "Disponibilidad 24h (96 muestras)",
    uptimeMetricLabel: "Uptime 24h",
    samplesMetricLabel: "Muestras",
    intervalMetricLabel: "Intervalo",
    intervalValue: "15 min",
    legendOk: "Operativo",
    legendDegraded: "Degradado",
    legendDown: "Caído",
    legendEmpty: "Sin muestra",
    uptimeHint: "Pasa el cursor o enfoca cada segmento para ver la marca temporal y el detalle de la sonda.",
    uptimeOldest: "Hace 24h",
    uptimeNow: "Ahora",
    probesSectionNum: "02",
    probesSectionTitle: "Sondas de Infraestructura",
    r2Title: "R2 Media CDN",
    r2Endpoint: "files.rubenhiguita.dev",
    r2StatusLabel: "Estado",
    r2LatencyLabel: "Latencia",
    r2HttpLabel: "Respuesta HTTP",
    r2Note: "Distribución de activos 3D, vídeos y documentos estáticos desde Cloudflare R2 con TLS 1.3.",
    edgeTitle: "Cloudflare Edge Worker",
    edgeEndpoint: "rubenhiguita.dev/api/status",
    edgeColoLabel: "PoP / Colo",
    edgeModeLabel: "Fuente de datos",
    edgeNote: "Sirve la SPA estática con CSP estricta, dossier CLI, JSON Resume y agregación de telemetría.",
    ciSectionNum: "03",
    ciSectionTitle: "Integración Continua (GitHub Actions)",
    ciTableCaption: "Estado de la última ejecución CI por repositorio monitorizado",
    ciColRepo: "Repositorio",
    ciColStatus: "Estado",
    ciColRef: "Rama / Commit",
    ciColUpdated: "Actualizado",
    ciColLink: "Ejecución",
    ciEmptyRow: "Esperando resultados de GitHub Actions desde /api/status...",
    budgetSectionNum: "04",
    budgetSectionTitle: "Transparencia Cloudflare Free Tier",
    budgetBadge: "PRESUPUESTO DETERMINISTA",
    budgetSummary:
      "La persistencia histórica se mantiene deliberadamente dentro del nivel gratuito de Cloudflare Workers KV mediante un único cron trigger programado cada 15 minutos.",
    budgetCronLabel: "Cron Trigger",
    budgetWritesLabel: "Escrituras diarias",
    budgetWritesValue: "96 / 1.000",
    budgetQuotaLabel: "Uso de cuota KV",
    budgetQuotaValue: "9,6%",
    budgetStorageLabel: "Ventana retenida",
    budgetStorageValue: "24h (96 ticks)",
    budgetFootnote:
      "Fórmula: 4 ejecuciones/hora × 24 horas = 96 escrituras/día en Workers KV (9,6% del límite diario gratuito de 1.000 escrituras). Si KV no está vinculado o disponible, /api/status conmuta automáticamente a modo de respaldo en vivo sin errores.",
    noscript: "Activa JavaScript para consultar la telemetría en tiempo real de /api/status.",
    notAvailable: "—",
    ariaBarLabel: "Historial de disponibilidad de las últimas 24 horas en intervalos de 15 minutos",
  },
  en: {
    homeLabel: "Home",
    sectionLabel: "Status",
    title: "Edge Status & Telemetry — Rubén Darío Higuita",
    description:
      "Real-time monitoring for the Cloudflare Edge Worker, R2 media CDN (files.rubenhiguita.dev), and GitHub Actions CI workflows.",
    heroHeading: "Edge Status",
    heroSummary:
      "Live operational health of rubenhiguita.dev, R2 probe latency, and CI workflow status for monitored repositories.",
    bannerLabel: "Overall system status",
    bannerLoading: "Fetching telemetry...",
    bannerLoadingDetail: "Requesting latest snapshot from /api/status.",
    badgeChecking: "CHECKING",
    modeChecking: "PENDING",
    lastCheckLabel: "Last check",
    uptimeSectionNum: "01",
    uptimeSectionTitle: "24h Uptime Strip (96 samples)",
    uptimeMetricLabel: "24h Uptime",
    samplesMetricLabel: "Samples",
    intervalMetricLabel: "Interval",
    intervalValue: "15 min",
    legendOk: "Operational",
    legendDegraded: "Degraded",
    legendDown: "Down",
    legendEmpty: "No sample",
    uptimeHint: "Hover or focus any tick to inspect its timestamp and probe summary.",
    uptimeOldest: "24h ago",
    uptimeNow: "Now",
    probesSectionNum: "02",
    probesSectionTitle: "Infrastructure Probes",
    r2Title: "R2 Media CDN",
    r2Endpoint: "files.rubenhiguita.dev",
    r2StatusLabel: "Status",
    r2LatencyLabel: "Latency",
    r2HttpLabel: "HTTP response",
    r2Note: "Serves 3D assets, videos, and static documents from Cloudflare R2 over TLS 1.3.",
    edgeTitle: "Cloudflare Edge Worker",
    edgeEndpoint: "rubenhiguita.dev/api/status",
    edgeColoLabel: "PoP / Colo",
    edgeModeLabel: "Data source",
    edgeNote: "Serves static assets with strict CSP, CLI dossier, JSON Resume, and telemetry aggregation.",
    ciSectionNum: "03",
    ciSectionTitle: "Continuous Integration (GitHub Actions)",
    ciTableCaption: "Latest CI workflow run status per monitored repository",
    ciColRepo: "Repository",
    ciColStatus: "Status",
    ciColRef: "Branch / Commit",
    ciColUpdated: "Updated",
    ciColLink: "Workflow",
    ciEmptyRow: "Awaiting GitHub Actions results from /api/status...",
    budgetSectionNum: "04",
    budgetSectionTitle: "Cloudflare Free Tier Transparency",
    budgetBadge: "DETERMINISTIC BUDGET",
    budgetSummary:
      "Historical uptime storage stays strictly inside the Cloudflare Workers KV free tier using a single scheduled cron trigger every 15 minutes.",
    budgetCronLabel: "Cron Trigger",
    budgetWritesLabel: "Daily writes",
    budgetWritesValue: "96 / 1,000",
    budgetQuotaLabel: "Free KV quota",
    budgetQuotaValue: "9.6%",
    budgetStorageLabel: "Retention window",
    budgetStorageValue: "24h (96 ticks)",
    budgetFootnote:
      "Formula: 4 runs/hour × 24 hours = 96 KV writes/day (9.6% of the 1,000 writes/day Free KV quota). If KV is unbound or unavailable, /api/status transparently serves a live-fallback snapshot.",
    noscript: "Enable JavaScript to fetch live telemetry from /api/status.",
    notAvailable: "—",
    ariaBarLabel: "24-hour uptime history in 15-minute intervals",
  },
};

const INITIAL_TICKS = Array.from(
  { length: 96 },
  () => '<span class="uptime-tick" data-state="empty" role="listitem"></span>'
).join("");

export function renderStatusPage(lang, site, assets) {
  const isEs = lang === "es";
  const c = isEs ? COPY.es : COPY.en;
  const currentPath = isEs ? "/status/" : "/en/status/";
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}/status/`;
  const enUrl = `${SITE_ORIGIN}/en/status/`;
  const homePath = isEs ? "/" : "/en/";

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(c.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<meta name="description" content="${escapeHtml(c.description)}">
${renderFontPreloads()}
<link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
<link rel="stylesheet" href="${assets.cmdkCssPath}" integrity="${assets.sri.cmdkCss}">
<link rel="stylesheet" href="${assets.statusCssPath}" integrity="${assets.sri.statusCss}">
<script src="${assets.statusJsPath}" integrity="${assets.sri.statusJs}" defer></script>
<script src="${assets.cmdkPath}" integrity="${assets.sri.cmdk}" defer></script>
</head>
<body>
<a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
<div class="container">
<header class="brief-header">
<nav class="breadcrumbs mono" aria-label="${escapeHtml(c.sectionLabel)}">
<a href="${homePath}">${escapeHtml(c.homeLabel)}</a>
<span aria-hidden="true">/</span>
<span class="crumb-current" aria-current="page">${escapeHtml(c.sectionLabel)}</span>
</nav>
<div class="header-status">
${renderSiteNav(site, "status")}
${renderCmdkTrigger(lang)}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, "/status/", "/en/status/")}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="status-title">
<h1 id="status-title">${escapeHtml(c.heroHeading)}</h1>
<p class="brief-summary">${escapeHtml(c.heroSummary)}</p>
<div class="status-banner" id="status-banner" data-state="unknown" role="status" aria-live="polite" aria-atomic="true">
<div class="status-banner-main">
<span class="status-beacon" aria-hidden="true"></span>
<div class="status-banner-text">
<span class="status-banner-kicker mono">${escapeHtml(c.bannerLabel)}</span>
<h2 class="status-banner-title" id="status-overall-heading">${escapeHtml(c.bannerLoading)}</h2>
<p class="status-banner-detail" id="status-overall-detail">${escapeHtml(c.bannerLoadingDetail)}</p>
</div>
</div>
<div class="status-banner-meta">
<span class="status-pill mono" id="status-overall-pill" data-state="unknown">${escapeHtml(c.badgeChecking)}</span>
<span class="status-mode-badge mono" id="status-mode-badge" data-mode="pending">${escapeHtml(c.modeChecking)}</span>
<span class="status-timestamp mono" id="status-checked-at">${escapeHtml(c.lastCheckLabel)}: ${escapeHtml(c.notAvailable)}</span>
</div>
</div>
<noscript>
<p class="status-noscript mono">${escapeHtml(c.noscript)}</p>
</noscript>
</section>

<section class="brief-section" aria-labelledby="uptime-heading">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(c.uptimeSectionNum)}</span><span id="uptime-heading">${escapeHtml(c.uptimeSectionTitle)}</span></h2>
<div class="status-panel">
<div class="status-uptime-stats">
<div class="status-stat">
<span class="status-stat-label mono">${escapeHtml(c.uptimeMetricLabel)}</span>
<span class="status-stat-value mono" id="uptime-percent">${escapeHtml(c.notAvailable)}</span>
</div>
<div class="status-stat">
<span class="status-stat-label mono">${escapeHtml(c.samplesMetricLabel)}</span>
<span class="status-stat-value mono" id="uptime-samples">0 / 96</span>
</div>
<div class="status-stat">
<span class="status-stat-label mono">${escapeHtml(c.intervalMetricLabel)}</span>
<span class="status-stat-value mono" id="uptime-interval">${escapeHtml(c.intervalValue)}</span>
</div>
</div>
<div class="uptime-bar" id="uptime-bar" role="list" aria-label="${escapeHtml(c.ariaBarLabel)}">
${INITIAL_TICKS}
</div>
<div class="uptime-axis mono" aria-hidden="true">
<span>${escapeHtml(c.uptimeOldest)}</span>
<span>${escapeHtml(c.uptimeNow)}</span>
</div>
<div class="uptime-footer">
<p class="uptime-hint" id="uptime-hint">${escapeHtml(c.uptimeHint)}</p>
<div class="uptime-legend mono" aria-hidden="true">
<span class="legend-item"><span class="legend-swatch" data-state="ok"></span>${escapeHtml(c.legendOk)}</span>
<span class="legend-item"><span class="legend-swatch" data-state="degraded"></span>${escapeHtml(c.legendDegraded)}</span>
<span class="legend-item"><span class="legend-swatch" data-state="down"></span>${escapeHtml(c.legendDown)}</span>
<span class="legend-item"><span class="legend-swatch" data-state="empty"></span>${escapeHtml(c.legendEmpty)}</span>
</div>
</div>
</div>
</section>

<section class="brief-section" aria-labelledby="probes-heading">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(c.probesSectionNum)}</span><span id="probes-heading">${escapeHtml(c.probesSectionTitle)}</span></h2>
<div class="status-probes-grid">
<article class="status-probe-card" id="r2-probe-card" data-state="unknown">
<div class="status-probe-head">
<div>
<h3>${escapeHtml(c.r2Title)}</h3>
<p class="status-probe-host mono">${escapeHtml(c.r2Endpoint)}</p>
</div>
<span class="status-pill mono" id="r2-status-pill" data-state="unknown">${escapeHtml(c.badgeChecking)}</span>
</div>
<dl class="status-kv-list">
<div>
<dt class="mono">${escapeHtml(c.r2StatusLabel)}</dt>
<dd class="mono" id="r2-status-text">${escapeHtml(c.notAvailable)}</dd>
</div>
<div>
<dt class="mono">${escapeHtml(c.r2LatencyLabel)}</dt>
<dd class="mono status-metric-value" id="r2-latency">${escapeHtml(c.notAvailable)}</dd>
</div>
<div>
<dt class="mono">${escapeHtml(c.r2HttpLabel)}</dt>
<dd class="mono" id="r2-http-status">${escapeHtml(c.notAvailable)}</dd>
</div>
</dl>
<p class="status-probe-note">${escapeHtml(c.r2Note)}</p>
</article>

<article class="status-probe-card" id="edge-probe-card" data-state="unknown">
<div class="status-probe-head">
<div>
<h3>${escapeHtml(c.edgeTitle)}</h3>
<p class="status-probe-host mono">${escapeHtml(c.edgeEndpoint)}</p>
</div>
<span class="status-pill mono" id="edge-status-pill" data-state="unknown">${escapeHtml(c.badgeChecking)}</span>
</div>
<dl class="status-kv-list">
<div>
<dt class="mono">${escapeHtml(c.edgeColoLabel)}</dt>
<dd class="mono" id="edge-colo">${escapeHtml(c.notAvailable)}</dd>
</div>
<div>
<dt class="mono">${escapeHtml(c.edgeModeLabel)}</dt>
<dd class="mono" id="edge-mode">${escapeHtml(c.notAvailable)}</dd>
</div>
<div>
<dt class="mono">${escapeHtml(c.lastCheckLabel)}</dt>
<dd class="mono" id="edge-checked-at">${escapeHtml(c.notAvailable)}</dd>
</div>
</dl>
<p class="status-probe-note">${escapeHtml(c.edgeNote)}</p>
</article>
</div>
</section>

<section class="brief-section" aria-labelledby="ci-heading">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(c.ciSectionNum)}</span><span id="ci-heading">${escapeHtml(c.ciSectionTitle)}</span></h2>
<div class="spec-table-wrap status-ci-wrap">
<table class="spec-table status-ci-table">
<caption class="sr-only">${escapeHtml(c.ciTableCaption)}</caption>
<thead>
<tr>
<th scope="col">${escapeHtml(c.ciColRepo)}</th>
<th scope="col">${escapeHtml(c.ciColStatus)}</th>
<th scope="col">${escapeHtml(c.ciColRef)}</th>
<th scope="col">${escapeHtml(c.ciColUpdated)}</th>
<th scope="col">${escapeHtml(c.ciColLink)}</th>
</tr>
</thead>
<tbody id="status-ci-tbody">
<tr>
<td colspan="5" class="status-ci-placeholder mono">${escapeHtml(c.ciEmptyRow)}</td>
</tr>
</tbody>
</table>
</div>
</section>

<section class="brief-section" aria-labelledby="budget-heading">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(c.budgetSectionNum)}</span><span id="budget-heading">${escapeHtml(c.budgetSectionTitle)}</span></h2>
<div class="status-budget-card">
<div class="brief-meta-bar">
<span class="brief-badge mono">${escapeHtml(c.budgetBadge)}</span>
<span class="mono footer-copy">Workers KV · */15 * * * *</span>
</div>
<p class="status-budget-summary">${escapeHtml(c.budgetSummary)}</p>
<div class="status-budget-grid">
<div class="status-budget-item">
<span class="status-stat-label mono">${escapeHtml(c.budgetCronLabel)}</span>
<span class="status-stat-value mono" id="budget-cron">*/15 * * * *</span>
</div>
<div class="status-budget-item">
<span class="status-stat-label mono">${escapeHtml(c.budgetWritesLabel)}</span>
<span class="status-stat-value mono" id="budget-writes">${escapeHtml(c.budgetWritesValue)}</span>
</div>
<div class="status-budget-item">
<span class="status-stat-label mono">${escapeHtml(c.budgetQuotaLabel)}</span>
<span class="status-stat-value mono" id="budget-quota">${escapeHtml(c.budgetQuotaValue)}</span>
</div>
<div class="status-budget-item">
<span class="status-stat-label mono">${escapeHtml(c.budgetStorageLabel)}</span>
<span class="status-stat-value mono">${escapeHtml(c.budgetStorageValue)}</span>
</div>
</div>
<p class="status-budget-note">${escapeHtml(c.budgetFootnote)}</p>
</div>
</section>
</main>
${renderFooter(site)}
</div>
</body>
</html>
`;
}
