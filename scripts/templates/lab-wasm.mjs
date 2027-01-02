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
    esPath: "/lab/wasm-can/",
    enPath: "/en/lab/wasm-can/",
    homePath: "/",
    homeLabel: "Inicio",
    sectionLabel: "Lab",
    labPath: "/lab/",
    breadcrumb: "AEGIS CAN-FD Wasm",
    title: "AEGIS CAN-FD · Validador Wasm no_std — Rubén Higuita",
    description:
      "Laboratorio interactivo de validación de tramas CAN-FD de 48 bytes compilado en Rust no_std a WebAssembly: CRC-32C (Castagnoli), HMAC-SHA256 truncado, anti-replay DO-326A y enclavamiento SAFE_STATE.",
    badge: "RUST no_std · WEBASSEMBLY · DO-326A",
    heading: "Validador de Tramas AEGIS CAN-FD",
    summary:
      "Motor determinista sin unsafe ni asignaciones en heap ejecutándose localmente en WebAssembly. Verifica integridad CRC-32C, autenticidad HMAC-SHA256 (RFC 4231) y contador monótono anti-replay sobre tramas de 48 bytes.",
    controlsHeading: "Inyección de escenarios",
    wasmLoading: "CARGANDO WASM…",
    wasmReady: "NOMINAL",
    wasmError: "ERROR WASM",
    wasmSizeLabel: "Motor local",
    wasmUrlNote: "100% client-side · cero llamadas externas",
    presetValid: "Trama válida 1 kHz",
    presetCrc: "EMI Bit-Flip (CRC)",
    presetHmac: "Auth falsificada (HMAC)",
    presetReplay: "Trama repetida (DO-326A)",
    btnValidate: "Validar hex",
    btnResign: "Firmar CRC + HMAC",
    btnReset: "Reset Gateway",
    fsmLabel: "Estado FSM",
    bitmaskLabel: "Bitmask",
    hexHeading: "Editor de trama CAN-FD (48 bytes)",
    hexLabel: "Trama hexadecimal (96 caracteres hex / 48 bytes)",
    hexHint: "Formato big-endian: [0..4] CAN ID · [4..8] SEQ · [8..12] V mV · [12..16] T dC · [16..20] I mA · [20..24] FLAGS · [24..28] CRC-32C · [28..48] HMAC-20",
    hexError: "Se requieren exactamente 48 bytes hexadecimales (00-FF).",
    telemetryHeading: "Telemetría decodificada",
    checksHeading: "Comprobaciones de seguridad",
    checkCrc: "Integridad CRC-32C",
    checkHmac: "Autenticidad HMAC-SHA256",
    checkReplay: "Anti-replay DO-326A",
    checkLatch: "Latch SAFE_STATE",
    statusStandby: "EN ESPERA",
    statusPass: "OK",
    statusFail: "FALLO",
    statusLatched: "ENCLAVADO",
    metricSeq: "Última SEQ",
    metricFaults: "Fallos consec.",
    metricVoltage: "Tensión bus",
    metricTemp: "Temperatura",
    metricCurrent: "Corriente",
    metricCrc: "CRC-32C calc.",
    logHeading: "Registro de pasarela",
    logEmpty: "Ejecuta un escenario o valida una trama hexadecimal para iniciar la traza.",
    wireHeading: "Mapa de trama (48 bytes)",
    wireCols: ["Offset", "Bytes", "Campo", "Protección"],
    wireRows: [
      ["00..04", "4", "CAN ID (u32 BE)", "CRC-32C + HMAC"],
      ["04..08", "4", "Sequence Counter (u32 BE)", "Anti-replay DO-326A + CRC + HMAC"],
      ["08..12", "4", "Voltage mV (u32 BE)", "CRC-32C + HMAC"],
      ["12..16", "4", "Temperature dC (i32 BE)", "CRC-32C + HMAC"],
      ["16..20", "4", "Current mA (i32 BE)", "CRC-32C + HMAC"],
      ["20..24", "4", "Reserved / Flags (u32 BE)", "CRC-32C + HMAC"],
      ["24..28", "4", "CRC-32C Castagnoli (u32 BE)", "HMAC-SHA256"],
      ["28..48", "20", "Truncated HMAC-SHA256 tag", "Tiempo constante"],
    ],
    backLabel: "Volver al Lab",
    otherNote: "Sin unsafe · sin std · sin malloc · sin red",
    msgReady: "Módulo WebAssembly cargado y listo.",
    msgLoadFail: "No se pudo cargar /assets/wasm/aegis-can.wasm.",
    msgValid: "Trama válida aceptada.",
    msgFault: "Anomalía detectada en trama.",
    msgLatched: "SAFE_STATE enclavado tras 3 fallos consecutivos. Pulsa Reset Gateway.",
    msgResigned: "CRC-32C y HMAC-SHA256 recalculados sobre [0..28].",
    msgReset: "Pasarela reiniciada. Contador anti-replay y fallos a cero.",
  },
  en: {
    esPath: "/lab/wasm-can/",
    enPath: "/en/lab/wasm-can/",
    homePath: "/en/",
    homeLabel: "Home",
    sectionLabel: "Lab",
    labPath: "/lab/",
    breadcrumb: "AEGIS CAN-FD Wasm",
    title: "AEGIS CAN-FD · no_std Wasm Validator — Rubén Higuita",
    description:
      "Interactive 48-byte CAN-FD frame validator compiled from Rust no_std to WebAssembly: CRC-32C (Castagnoli), truncated HMAC-SHA256, DO-326A anti-replay, and SAFE_STATE latching.",
    badge: "RUST no_std · WEBASSEMBLY · DO-326A",
    heading: "AEGIS CAN-FD Frame Validator",
    summary:
      "Deterministic engine with zero unsafe blocks and zero heap allocations running locally in WebAssembly. Verifies CRC-32C integrity, HMAC-SHA256 authenticity (RFC 4231), and monotonic anti-replay counters over 48-byte frames.",
    controlsHeading: "Scenario injection",
    wasmLoading: "LOADING WASM…",
    wasmReady: "NOMINAL",
    wasmError: "WASM ERROR",
    wasmSizeLabel: "Local engine",
    wasmUrlNote: "100% client-side · zero external calls",
    presetValid: "Valid 1 kHz Frame",
    presetCrc: "EMI Bit-Flip (CRC)",
    presetHmac: "Forged Auth (HMAC)",
    presetReplay: "Replay Frame (DO-326A)",
    btnValidate: "Validate Hex",
    btnResign: "Sign CRC + HMAC",
    btnReset: "Reset Gateway",
    fsmLabel: "FSM State",
    bitmaskLabel: "Bitmask",
    hexHeading: "CAN-FD Frame Editor (48 bytes)",
    hexLabel: "Hexadecimal frame (96 hex chars / 48 bytes)",
    hexHint: "Big-endian wire format: [0..4] CAN ID · [4..8] SEQ · [8..12] V mV · [12..16] T dC · [16..20] I mA · [20..24] FLAGS · [24..28] CRC-32C · [28..48] HMAC-20",
    hexError: "Expected exactly 48 hexadecimal bytes (00-FF).",
    telemetryHeading: "Decoded Telemetry",
    checksHeading: "Security Checks",
    checkCrc: "CRC-32C Integrity",
    checkHmac: "HMAC-SHA256 Authenticity",
    checkReplay: "DO-326A Anti-Replay",
    checkLatch: "SAFE_STATE Latch",
    statusStandby: "STANDBY",
    statusPass: "PASS",
    statusFail: "FAULT",
    statusLatched: "LATCHED",
    metricSeq: "Last SEQ",
    metricFaults: "Consec. faults",
    metricVoltage: "Bus voltage",
    metricTemp: "Temperature",
    metricCurrent: "Current",
    metricCrc: "Calc. CRC-32C",
    logHeading: "Gateway Event Log",
    logEmpty: "Trigger a preset or validate a hex frame to start the gateway trace.",
    wireHeading: "Wire Format Map (48 bytes)",
    wireCols: ["Offset", "Bytes", "Field", "Coverage"],
    wireRows: [
      ["00..04", "4", "CAN ID (u32 BE)", "CRC-32C + HMAC"],
      ["04..08", "4", "Sequence Counter (u32 BE)", "DO-326A anti-replay + CRC + HMAC"],
      ["08..12", "4", "Voltage mV (u32 BE)", "CRC-32C + HMAC"],
      ["12..16", "4", "Temperature dC (i32 BE)", "CRC-32C + HMAC"],
      ["16..20", "4", "Current mA (i32 BE)", "CRC-32C + HMAC"],
      ["20..24", "4", "Reserved / Flags (u32 BE)", "CRC-32C + HMAC"],
      ["24..28", "4", "CRC-32C Castagnoli (u32 BE)", "HMAC-SHA256"],
      ["28..48", "20", "Truncated HMAC-SHA256 tag", "Constant-time compare"],
    ],
    backLabel: "Back to Lab",
    otherNote: "Zero unsafe · no_std · zero malloc · offline",
    msgReady: "WebAssembly module loaded and ready.",
    msgLoadFail: "Failed to load /assets/wasm/aegis-can.wasm.",
    msgValid: "Valid frame accepted.",
    msgFault: "Frame anomaly detected.",
    msgLatched: "SAFE_STATE latched after 3 consecutive faults. Click Reset Gateway.",
    msgResigned: "Recomputed CRC-32C and HMAC-SHA256 over bytes [0..28].",
    msgReset: "Gateway reset. Anti-replay sequence and fault counter cleared.",
  },
};

export function renderWasmLabPage(lang, site, assets = {}) {
  const isEs = lang === "es";
  const c = isEs ? COPY.es : COPY.en;
  const canonicalPath = isEs ? c.esPath : c.enPath;
  const labPath = isEs ? "/lab/" : "/en/lab/";
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const esUrl = `${SITE_ORIGIN}${c.esPath}`;
  const enUrl = `${SITE_ORIGIN}${c.enPath}`;

  const cssPath = assets.cssPath || "/assets/css/obsidian.css";
  const cmdkCssPath = assets.cmdkCssPath || "/assets/css/cmdk.css";
  const labWasmCssPath = assets.labWasmCssPath || "/assets/css/lab-wasm.css";
  const labWasmJsPath = assets.labWasmJsPath || "/assets/js/lab-wasm.js";
  const cmdkPath = assets.cmdkPath || "/assets/js/cmdk.js";
  const aegisWasmPath = assets.aegisWasmPath || "/assets/wasm/aegis-can.wasm";
  const sri = assets.sri || {};
  const sriAttr = (h) => (h ? ` integrity="${escapeHtml(h)}"` : "");

  const wireRowsHtml = c.wireRows
    .map(
      (row) =>
        `<tr><td class="mono">${escapeHtml(row[0])}</td><td class="mono">${escapeHtml(row[1])}</td><td>${escapeHtml(row[2])}</td><td class="mono">${escapeHtml(row[3])}</td></tr>`
    )
    .join("\n");

  const skipLink = site?.skipLink || (isEs ? "Ir al contenido principal" : "Skip to main content");
  const langSwitchLabel = site?.langSwitchLabel || (isEs ? "Idioma" : "Language");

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
<link rel="stylesheet" href="${escapeHtml(cssPath)}"${sriAttr(sri.css)}>
<link rel="stylesheet" href="${escapeHtml(cmdkCssPath)}"${sriAttr(sri.cmdkCss)}>
<link rel="stylesheet" href="${escapeHtml(labWasmCssPath)}"${sriAttr(sri.labWasmCss)}>
<script type="module" src="${escapeHtml(labWasmJsPath)}"${sriAttr(sri.labWasmJs)}></script>
<script src="${escapeHtml(cmdkPath)}"${sriAttr(sri.cmdk)} defer></script>
</head>
<body>
<a class="skip-link" href="#main">${escapeHtml(skipLink)}</a>
<div class="container">
<header class="brief-header">
<nav class="breadcrumbs mono" aria-label="${escapeHtml(c.sectionLabel)}">
<a href="${escapeHtml(c.homePath)}">${escapeHtml(c.homeLabel)}</a>
<span aria-hidden="true">/</span>
<a href="${escapeHtml(labPath)}">${escapeHtml(c.sectionLabel)}</a>
<span aria-hidden="true">/</span>
<span class="crumb-current" aria-current="page">${escapeHtml(c.breadcrumb)}</span>
</nav>
<div class="header-status">
${renderSiteNav(site, "lab")}
${renderCmdkTrigger(lang)}
<nav class="lang-switch mono" aria-label="${escapeHtml(langSwitchLabel)}">${renderLangSwitch(lang, c.esPath, c.enPath)}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="wasm-title">
<span class="brief-badge mono">${escapeHtml(c.badge)}</span>
<h1 id="wasm-title">${escapeHtml(c.heading)}</h1>
<p class="brief-summary">${escapeHtml(c.summary)}</p>
</section>

<section
  class="brief-section aegis-lab"
  id="aegis-lab"
  data-wasm-url="${escapeHtml(aegisWasmPath)}"
  data-state="idle"
  data-label-ready="${escapeHtml(c.wasmReady)}"
  data-label-error="${escapeHtml(c.wasmError)}"
  data-label-latched="${escapeHtml(c.statusLatched)}"
  data-label-pass="${escapeHtml(c.statusPass)}"
  data-label-fail="${escapeHtml(c.statusFail)}"
  data-label-standby="${escapeHtml(c.statusStandby)}"
  data-msg-ready="${escapeHtml(c.msgReady)}"
  data-msg-load-fail="${escapeHtml(c.msgLoadFail)}"
  data-msg-valid="${escapeHtml(c.msgValid)}"
  data-msg-fault="${escapeHtml(c.msgFault)}"
  data-msg-latched="${escapeHtml(c.msgLatched)}"
  data-msg-resigned="${escapeHtml(c.msgResigned)}"
  data-msg-reset="${escapeHtml(c.msgReset)}"
  data-msg-hex-error="${escapeHtml(c.hexError)}"
  aria-labelledby="controls-heading"
>
<div class="aegis-status-bar">
  <div class="aegis-fsm">
    <span class="aegis-label mono">${escapeHtml(c.fsmLabel)}</span>
    <span class="aegis-badge mono" id="aegis-fsm-badge" data-state="idle" role="status" aria-live="polite">${escapeHtml(c.wasmLoading)}</span>
  </div>
  <div class="aegis-meta mono">
    <span>${escapeHtml(c.bitmaskLabel)}: <strong id="aegis-bitmask">0x00</strong></span>
    <span>${escapeHtml(c.wasmSizeLabel)}: <strong id="aegis-wasm-size">—</strong></span>
    <span class="aegis-note">${escapeHtml(c.wasmUrlNote)}</span>
  </div>
</div>

<h2 class="brief-section-title"><span class="brief-section-num">01</span><span id="controls-heading">${escapeHtml(c.controlsHeading)}</span></h2>
<div class="aegis-presets" role="group" aria-label="${escapeHtml(c.controlsHeading)}">
  <button type="button" class="brief-btn brief-btn-primary aegis-btn" data-preset="valid" disabled>${escapeHtml(c.presetValid)}</button>
  <button type="button" class="brief-btn aegis-btn" data-preset="crc" disabled>${escapeHtml(c.presetCrc)}</button>
  <button type="button" class="brief-btn aegis-btn" data-preset="hmac" disabled>${escapeHtml(c.presetHmac)}</button>
  <button type="button" class="brief-btn aegis-btn" data-preset="replay" disabled>${escapeHtml(c.presetReplay)}</button>
  <button type="button" class="brief-btn aegis-btn aegis-btn-reset" data-action="reset" disabled>${escapeHtml(c.btnReset)}</button>
</div>

<p class="aegis-feedback mono" id="aegis-feedback" aria-live="polite">${escapeHtml(c.wasmLoading)}</p>

<div class="aegis-grid">
  <div class="aegis-panel">
    <h3 class="aegis-panel-title mono">${escapeHtml(c.hexHeading)}</h3>
    <label class="aegis-label mono" for="aegis-hex-input">${escapeHtml(c.hexLabel)}</label>
    <textarea id="aegis-hex-input" class="aegis-hex mono" rows="4" spellcheck="false" autocomplete="off" aria-describedby="aegis-hex-hint"></textarea>
    <p class="aegis-hint mono" id="aegis-hex-hint">${escapeHtml(c.hexHint)}</p>
    <div class="aegis-editor-actions">
      <button type="button" class="brief-btn brief-btn-primary aegis-btn" data-action="validate" disabled>${escapeHtml(c.btnValidate)}</button>
      <button type="button" class="brief-btn aegis-btn" data-action="resign" disabled>${escapeHtml(c.btnResign)}</button>
    </div>
  </div>

  <div class="aegis-panel">
    <h3 class="aegis-panel-title mono">${escapeHtml(c.checksHeading)}</h3>
    <ul class="aegis-checks mono">
      <li><span>${escapeHtml(c.checkCrc)}</span><span class="aegis-pill" id="check-crc" data-status="idle">${escapeHtml(c.statusStandby)}</span></li>
      <li><span>${escapeHtml(c.checkHmac)}</span><span class="aegis-pill" id="check-hmac" data-status="idle">${escapeHtml(c.statusStandby)}</span></li>
      <li><span>${escapeHtml(c.checkReplay)}</span><span class="aegis-pill" id="check-replay" data-status="idle">${escapeHtml(c.statusStandby)}</span></li>
      <li><span>${escapeHtml(c.checkLatch)}</span><span class="aegis-pill" id="check-latch" data-status="idle">${escapeHtml(c.statusStandby)}</span></li>
    </ul>
  </div>
</div>

<h2 class="brief-section-title"><span class="brief-section-num">02</span><span>${escapeHtml(c.telemetryHeading)}</span></h2>
<dl class="aegis-metrics">
  <div class="aegis-metric"><dt class="mono">${escapeHtml(c.metricSeq)}</dt><dd class="mono" id="metric-seq">0</dd></div>
  <div class="aegis-metric"><dt class="mono">${escapeHtml(c.metricFaults)}</dt><dd class="mono" id="metric-faults">0 / 3</dd></div>
  <div class="aegis-metric"><dt class="mono">${escapeHtml(c.metricVoltage)}</dt><dd class="mono" id="metric-voltage">—</dd></div>
  <div class="aegis-metric"><dt class="mono">${escapeHtml(c.metricTemp)}</dt><dd class="mono" id="metric-temp">—</dd></div>
  <div class="aegis-metric"><dt class="mono">${escapeHtml(c.metricCurrent)}</dt><dd class="mono" id="metric-current">—</dd></div>
  <div class="aegis-metric"><dt class="mono">${escapeHtml(c.metricCrc)}</dt><dd class="mono" id="metric-crc">0x00000000</dd></div>
</dl>

<div class="aegis-panel aegis-log-panel">
  <h3 class="aegis-panel-title mono">${escapeHtml(c.logHeading)}</h3>
  <ol class="aegis-log mono" id="aegis-log">
    <li class="aegis-log-empty">${escapeHtml(c.logEmpty)}</li>
  </ol>
</div>
</section>

<section class="brief-section" aria-labelledby="wire-heading">
<h2 class="brief-section-title"><span class="brief-section-num">03</span><span id="wire-heading">${escapeHtml(c.wireHeading)}</span></h2>
<div class="aegis-table-wrap">
<table class="aegis-wire-table">
<thead>
<tr>
<th>${escapeHtml(c.wireCols[0])}</th>
<th>${escapeHtml(c.wireCols[1])}</th>
<th>${escapeHtml(c.wireCols[2])}</th>
<th>${escapeHtml(c.wireCols[3])}</th>
</tr>
</thead>
<tbody>
${wireRowsHtml}
</tbody>
</table>
</div>
<div class="brief-actions">
<a class="brief-btn" href="${escapeHtml(labPath)}"><span aria-hidden="true">&larr;</span> ${escapeHtml(c.backLabel)}</a>
<span class="aegis-note mono">${escapeHtml(c.otherNote)}</span>
</div>
</section>
</main>
${renderFooter(site)}
</div>
</body>
</html>
`;
}
