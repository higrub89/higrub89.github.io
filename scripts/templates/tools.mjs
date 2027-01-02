import {
  POSIX_ERRNO_TABLE,
  POSIX_OPEN_FLAGS,
  inspectIeee754,
  parseChmodOctal,
  parseCidr,
  swapEndianness,
} from "../../assets/js/tools-core.mjs";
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

function formatNumber(val, lang) {
  return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-US").format(val);
}

function renderJumpNav(t) {
  const links = t.navItems
    .map(
      (item) =>
        `<a href="#tool-${escapeHtml(item.id)}"><span class="tools-jump-num">${escapeHtml(item.num)}</span><span>${escapeHtml(item.label)}</span></a>`
    )
    .join("\n");
  return `<nav class="tools-jump" aria-label="${escapeHtml(t.jumpLabel)}">
${links}
</nav>`;
}

function renderCidrSection(t, lang) {
  const c = t.cidr;
  const init = parseCidr(c.defaultValue);
  const presets = c.presets
    .map(
      (preset) =>
        `<button type="button" class="tool-pill" data-cidr-preset="${escapeHtml(preset)}">${escapeHtml(preset)}</button>`
    )
    .join("\n");

  return `<section class="brief-section" id="tool-cidr" aria-labelledby="cidr-title">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(c.num)}</span><span id="cidr-title">${escapeHtml(c.title)}</span></h2>
<div class="tool-panel">
<p class="tool-lead">${escapeHtml(c.lead)}</p>
<div class="tool-controls">
<div class="tool-field">
<label class="tool-label" for="cidr-input">${escapeHtml(c.inputLabel)}</label>
<input class="tool-input" id="cidr-input" type="text" value="${escapeHtml(c.defaultValue)}" placeholder="${escapeHtml(c.inputPlaceholder)}" autocomplete="off" spellcheck="false" aria-describedby="cidr-error">
</div>
</div>
<div class="tool-presets" role="group" aria-label="${escapeHtml(c.presetsLabel)}">
<span class="tool-presets-label">${escapeHtml(c.presetsLabel)}</span>
${presets}
</div>
<p class="tool-error" id="cidr-error" role="alert" hidden></p>
<dl class="tool-output-grid" id="cidr-output" aria-live="polite">
<div class="tool-stat"><dt>${escapeHtml(c.fields.network)}</dt><dd class="tool-accent" data-cidr-out="network">${escapeHtml(init.network)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.broadcast)}</dt><dd data-cidr-out="broadcast">${escapeHtml(init.broadcast)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.mask)}</dt><dd data-cidr-out="mask">${escapeHtml(init.mask)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.wildcard)}</dt><dd data-cidr-out="wildcard">${escapeHtml(init.wildcard)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.firstHost)}</dt><dd data-cidr-out="firstHost">${escapeHtml(init.firstHost)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.lastHost)}</dt><dd data-cidr-out="lastHost">${escapeHtml(init.lastHost)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.totalAddresses)}</dt><dd data-cidr-out="totalAddresses">${escapeHtml(formatNumber(init.totalAddresses, lang))}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(c.fields.usableHosts)}</dt><dd class="tool-passing" data-cidr-out="usableHosts">${escapeHtml(formatNumber(init.usableHosts, lang))}</dd></div>
<div class="tool-stat tool-stat-wide"><dt>${escapeHtml(c.fields.binaryIp)}</dt><dd data-cidr-out="binaryIp">${escapeHtml(init.binaryIp)}</dd></div>
<div class="tool-stat tool-stat-wide"><dt>${escapeHtml(c.fields.binaryMask)}</dt><dd data-cidr-out="binaryMask">${escapeHtml(init.binaryMask)}</dd></div>
</dl>
</div>
</section>`;
}

function renderChmodSection(t) {
  const m = t.chmod;
  const init = parseChmodOctal(m.defaultValue);
  const presets = m.presets
    .map(
      (preset) =>
        `<button type="button" class="tool-pill" data-chmod-preset="${escapeHtml(preset)}">${escapeHtml(preset)}</button>`
    )
    .join("\n");

  const checked = (flag) => (flag ? " checked" : "");
  const rows = [
    { id: "owner", label: m.roles.owner, bits: init.bits.owner },
    { id: "group", label: m.roles.group, bits: init.bits.group },
    { id: "other", label: m.roles.other, bits: init.bits.other },
  ]
    .map(
      (row) => `<tr>
<td>${escapeHtml(row.label)}</td>
<td><label class="chmod-check"><input type="checkbox" data-chmod-role="${row.id}" data-chmod-perm="read"${checked(row.bits.read)}><span>r</span></label></td>
<td><label class="chmod-check"><input type="checkbox" data-chmod-role="${row.id}" data-chmod-perm="write"${checked(row.bits.write)}><span>w</span></label></td>
<td><label class="chmod-check"><input type="checkbox" data-chmod-role="${row.id}" data-chmod-perm="execute"${checked(row.bits.execute)}><span>x</span></label></td>
</tr>`
    )
    .join("\n");

  return `<section class="brief-section" id="tool-chmod" aria-labelledby="chmod-title">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(m.num)}</span><span id="chmod-title">${escapeHtml(m.title)}</span></h2>
<div class="tool-panel">
<p class="tool-lead">${escapeHtml(m.lead)}</p>
<div class="tool-controls">
<div class="tool-field">
<label class="tool-label" for="chmod-octal">${escapeHtml(m.octalLabel)}</label>
<input class="tool-input" id="chmod-octal" type="text" maxlength="4" value="${escapeHtml(init.octal)}" placeholder="${escapeHtml(m.octalPlaceholder)}" autocomplete="off" spellcheck="false" aria-describedby="chmod-error">
</div>
<div class="tool-field">
<label class="tool-label" for="chmod-symbolic">${escapeHtml(m.symbolicLabel)}</label>
<input class="tool-input" id="chmod-symbolic" type="text" maxlength="9" value="${escapeHtml(init.symbolic)}" placeholder="${escapeHtml(m.symbolicPlaceholder)}" autocomplete="off" spellcheck="false" aria-describedby="chmod-error">
</div>
</div>
<div class="tool-presets" role="group" aria-label="${escapeHtml(m.presetsLabel)}">
<span class="tool-presets-label">${escapeHtml(m.presetsLabel)}</span>
${presets}
</div>
<p class="tool-error" id="chmod-error" role="alert" hidden></p>
<div class="chmod-layout">
<div class="spec-table-wrap">
<table class="chmod-table" aria-label="${escapeHtml(m.matrixTitle)}">
<thead>
<tr>
<th scope="col">${escapeHtml(m.matrixTitle)}</th>
<th scope="col">${escapeHtml(m.perms.read)}</th>
<th scope="col">${escapeHtml(m.perms.write)}</th>
<th scope="col">${escapeHtml(m.perms.execute)}</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
</table>
</div>
<div class="chmod-special" role="group" aria-label="${escapeHtml(m.specialTitle)}">
<span class="tool-label">${escapeHtml(m.specialTitle)}</span>
<label class="chmod-check"><input type="checkbox" data-chmod-special="setuid"${checked(init.bits.setuid)}><span>${escapeHtml(m.perms.setuid)}</span></label>
<label class="chmod-check"><input type="checkbox" data-chmod-special="setgid"${checked(init.bits.setgid)}><span>${escapeHtml(m.perms.setgid)}</span></label>
<label class="chmod-check"><input type="checkbox" data-chmod-special="sticky"${checked(init.bits.sticky)}><span>${escapeHtml(m.perms.sticky)}</span></label>
<dl class="tool-stat" aria-live="polite">
<dt>${escapeHtml(m.umaskLabel)}</dt>
<dd class="tool-accent" id="chmod-umask">${escapeHtml(init.umask)}</dd>
</dl>
</div>
</div>
</div>
</section>`;
}

function renderIeeeSection(t) {
  const f = t.ieee754;
  const init = inspectIeee754(f.defaultValue, "f32");
  const presets = f.presets
    .map(
      (preset) =>
        `<button type="button" class="tool-pill" data-ieee-preset="${escapeHtml(preset)}">${escapeHtml(preset)}</button>`
    )
    .join("\n");

  return `<section class="brief-section" id="tool-ieee754" aria-labelledby="ieee-title">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(f.num)}</span><span id="ieee-title">${escapeHtml(f.title)}</span></h2>
<div class="tool-panel">
<p class="tool-lead">${escapeHtml(f.lead)}</p>
<div class="tool-controls">
<div class="tool-field">
<label class="tool-label" for="ieee-input">${escapeHtml(f.inputLabel)}</label>
<input class="tool-input" id="ieee-input" type="text" value="${escapeHtml(f.defaultValue)}" placeholder="${escapeHtml(f.inputPlaceholder)}" autocomplete="off" spellcheck="false" aria-describedby="ieee-error">
</div>
<div class="tool-field">
<span class="tool-label">${escapeHtml(f.precisionLabel)}</span>
<div class="tool-seg-group" role="group" aria-label="${escapeHtml(f.precisionLabel)}">
<button type="button" class="tool-pill active" data-ieee-precision="f32" aria-pressed="true">${escapeHtml(f.f32Label)}</button>
<button type="button" class="tool-pill" data-ieee-precision="f64" aria-pressed="false">${escapeHtml(f.f64Label)}</button>
</div>
</div>
</div>
<div class="tool-presets" role="group" aria-label="${escapeHtml(f.presetsLabel)}">
<span class="tool-presets-label">${escapeHtml(f.presetsLabel)}</span>
${presets}
</div>
<p class="tool-error" id="ieee-error" role="alert" hidden></p>
<div id="ieee-output" aria-live="polite">
<div class="ieee-bits">
<div class="ieee-bit-group ieee-sign">
<span class="ieee-bit-label">${escapeHtml(f.fields.sign)} (1)</span>
<span class="ieee-bit-value" data-ieee-out="signBit">${escapeHtml(init.signBit)}</span>
</div>
<div class="ieee-bit-group ieee-exp">
<span class="ieee-bit-label" data-ieee-label="exp">${escapeHtml(f.fields.exponent)} (8)</span>
<span class="ieee-bit-value" data-ieee-out="exponentBits">${escapeHtml(init.exponentBits)}</span>
</div>
<div class="ieee-bit-group ieee-mant">
<span class="ieee-bit-label" data-ieee-label="mant">${escapeHtml(f.fields.mantissa)} (23)</span>
<span class="ieee-bit-value" data-ieee-out="mantissaBits">${escapeHtml(init.mantissaBits)}</span>
</div>
</div>
<dl class="tool-output-grid">
<div class="tool-stat"><dt>${escapeHtml(f.fields.classification)}</dt><dd class="tool-accent" data-ieee-out="classification">${escapeHtml(init.classification)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(f.fields.unbiased)}</dt><dd data-ieee-out="unbiased">${escapeHtml(`${init.exponentUnbiased} (bias ${init.exponentBias})`)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(f.fields.hexBigEndian)}</dt><dd data-ieee-out="hexBigEndian">${escapeHtml(init.hexBigEndian)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(f.fields.hexLittleEndian)}</dt><dd data-ieee-out="hexLittleEndian">${escapeHtml(init.hexLittleEndian)}</dd></div>
</dl>
</div>
</div>
</section>`;
}

function renderEndianSection(t) {
  const e = t.endian;
  const init = swapEndianness(e.defaultValue, 32, "auto");

  return `<section class="brief-section" id="tool-endian" aria-labelledby="endian-title">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(e.num)}</span><span id="endian-title">${escapeHtml(e.title)}</span></h2>
<div class="tool-panel">
<p class="tool-lead">${escapeHtml(e.lead)}</p>
<div class="tool-controls">
<div class="tool-field">
<label class="tool-label" for="endian-input">${escapeHtml(e.inputLabel)}</label>
<input class="tool-input" id="endian-input" type="text" value="${escapeHtml(e.defaultValue)}" placeholder="${escapeHtml(e.inputPlaceholder)}" autocomplete="off" spellcheck="false" aria-describedby="endian-error">
</div>
<div class="tool-field">
<span class="tool-label">${escapeHtml(e.widthLabel)}</span>
<div class="tool-seg-group" role="group" aria-label="${escapeHtml(e.widthLabel)}">
<button type="button" class="tool-pill" data-endian-width="16" aria-pressed="false">16-bit</button>
<button type="button" class="tool-pill active" data-endian-width="32" aria-pressed="true">32-bit</button>
<button type="button" class="tool-pill" data-endian-width="64" aria-pressed="false">64-bit</button>
</div>
</div>
<div class="tool-field">
<span class="tool-label">${escapeHtml(e.radixLabel)}</span>
<div class="tool-seg-group" role="group" aria-label="${escapeHtml(e.radixLabel)}">
<button type="button" class="tool-pill active" data-endian-radix="auto" aria-pressed="true">${escapeHtml(e.radixOptions.auto)}</button>
<button type="button" class="tool-pill" data-endian-radix="hex" aria-pressed="false">${escapeHtml(e.radixOptions.hex)}</button>
<button type="button" class="tool-pill" data-endian-radix="dec" aria-pressed="false">${escapeHtml(e.radixOptions.dec)}</button>
</div>
</div>
</div>
<p class="tool-error" id="endian-error" role="alert" hidden></p>
<dl class="tool-output-grid" id="endian-output" aria-live="polite">
<div class="tool-stat"><dt>${escapeHtml(e.fields.bigEndianHex)}</dt><dd class="tool-accent" data-endian-out="bigEndianHex">${escapeHtml(init.bigEndianHex)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(e.fields.littleEndianHex)}</dt><dd class="tool-passing" data-endian-out="littleEndianHex">${escapeHtml(init.littleEndianHex)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(e.fields.bigEndianBytes)}</dt><dd data-endian-out="bigEndianBytes">${escapeHtml(init.bigEndianBytes)}</dd></div>
<div class="tool-stat"><dt>${escapeHtml(e.fields.littleEndianBytes)}</dt><dd data-endian-out="littleEndianBytes">${escapeHtml(init.littleEndianBytes)}</dd></div>
<div class="tool-stat tool-stat-wide"><dt>${escapeHtml(e.fields.decimalUnsigned)}</dt><dd data-endian-out="decimalUnsigned">${escapeHtml(init.decimalUnsigned)}</dd></div>
</dl>
</div>
</section>`;
}

function renderPosixRefSection(t, lang) {
  const r = t.posixRef;
  const isEs = lang === "es";
  const initialRows = POSIX_ERRNO_TABLE.map((entry) => {
    const desc = isEs ? entry.descEs : entry.desc;
    return `<tr>
<td class="ref-code">${escapeHtml(entry.name)}</td>
<td class="ref-code">${escapeHtml(String(entry.code))}</td>
<td><span class="ref-cat">${escapeHtml(entry.category)}</span></td>
<td>${escapeHtml(desc)}</td>
</tr>`;
  }).join("\n");

  const openFlagRowsCount = POSIX_OPEN_FLAGS.length;

  return `<section class="brief-section" id="tool-posix-ref" aria-labelledby="posix-ref-title">
<h2 class="brief-section-title"><span class="brief-section-num">${escapeHtml(r.num)}</span><span id="posix-ref-title">${escapeHtml(r.title)}</span></h2>
<div class="tool-panel">
<p class="tool-lead">${escapeHtml(r.lead)}</p>
<div class="ref-toolbar">
<div class="tool-seg-group" role="group" aria-label="${escapeHtml(r.title)}">
<button type="button" class="tool-pill active" data-ref-tab="errno" aria-pressed="true">${escapeHtml(r.errnoTab)} (${POSIX_ERRNO_TABLE.length})</button>
<button type="button" class="tool-pill" data-ref-tab="open" aria-pressed="false">${escapeHtml(r.openTab)} (${openFlagRowsCount})</button>
</div>
<span class="ref-count" id="ref-count" aria-live="polite">${POSIX_ERRNO_TABLE.length} / ${POSIX_ERRNO_TABLE.length}</span>
</div>
<div class="tool-controls">
<div class="tool-field">
<label class="tool-label" for="ref-search">${escapeHtml(r.searchLabel)}</label>
<input class="tool-input" id="ref-search" type="search" placeholder="${escapeHtml(r.searchPlaceholder)}" autocomplete="off" spellcheck="false">
</div>
</div>
<div class="spec-table-wrap">
<table class="spec-table" id="ref-table">
<thead>
<tr>
<th scope="col">${escapeHtml(r.headers.name)}</th>
<th scope="col">${escapeHtml(r.headers.code)}</th>
<th scope="col">${escapeHtml(r.headers.category)}</th>
<th scope="col">${escapeHtml(r.headers.description)}</th>
</tr>
</thead>
<tbody id="ref-tbody" aria-live="polite">
${initialRows}
</tbody>
</table>
<p class="ref-empty" id="ref-empty" hidden>${escapeHtml(r.emptyMsg)}</p>
</div>
</div>
</section>`;
}

export function renderToolsPage(lang, toolsContent, site, assets = {}) {
  const isEs = lang === "es";
  const currentPath = isEs ? "/tools/" : "/en/tools/";
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}/tools/`;
  const enUrl = `${SITE_ORIGIN}/en/tools/`;
  const homePath = isEs ? "/" : "/en/";
  const sri = assets.sri || {};
  const sriAttr = (hash) => (hash ? ` integrity="${escapeHtml(hash)}"` : "");
  const cmdkCssTag = assets.cmdkCssPath
    ? `\n<link rel="stylesheet" href="${escapeHtml(assets.cmdkCssPath)}"${sriAttr(sri.cmdkCss)}>`
    : "";
  const cmdkJsTag = assets.cmdkPath
    ? `\n<script src="${escapeHtml(assets.cmdkPath)}"${sriAttr(sri.cmdk)} defer></script>`
    : "";

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(toolsContent.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<meta name="description" content="${escapeHtml(toolsContent.description)}">
${renderFontPreloads()}
<link rel="stylesheet" href="${escapeHtml(assets.cssPath)}"${sriAttr(sri.css)}>${cmdkCssTag}
<link rel="stylesheet" href="${escapeHtml(assets.toolsCssPath)}"${sriAttr(sri.toolsCss)}>
<script type="module" src="${escapeHtml(assets.toolsJsPath)}"${sriAttr(sri.toolsJs)}></script>${cmdkJsTag}
</head>
<body>
<a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
<div class="container">
<header class="brief-header">
<nav class="breadcrumbs mono" aria-label="${escapeHtml(toolsContent.sectionLabel)}">
<a href="${homePath}">${escapeHtml(toolsContent.homeLabel)}</a>
<span aria-hidden="true">/</span>
<span class="crumb-current" aria-current="page">${escapeHtml(toolsContent.sectionLabel)}</span>
</nav>
<div class="header-status">
${renderSiteNav(site, "tools")}
${renderCmdkTrigger(lang)}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, "/tools/", "/en/tools/")}</nav>
</div>
</header>
<main id="main">
<section class="brief-hero" aria-labelledby="tools-title">
<span class="brief-badge mono">${escapeHtml(toolsContent.badge)}</span>
<h1 id="tools-title">${escapeHtml(toolsContent.heading)}</h1>
<p class="brief-summary">${escapeHtml(toolsContent.intro)}</p>
</section>
${renderJumpNav(toolsContent)}
${renderCidrSection(toolsContent, lang)}
${renderChmodSection(toolsContent)}
${renderIeeeSection(toolsContent)}
${renderEndianSection(toolsContent)}
${renderPosixRefSection(toolsContent, lang)}
</main>
${renderFooter(site)}
</div>
</body>
</html>
`;
}
