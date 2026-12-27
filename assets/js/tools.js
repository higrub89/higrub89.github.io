import {
  POSIX_ERRNO_TABLE,
  POSIX_OPEN_FLAGS,
  filterPosixRef,
  inspectIeee754,
  parseChmodOctal,
  parseChmodSymbolic,
  parseCidr,
  swapEndianness,
} from "./tools-core.mjs";

const isEs = (document.documentElement.lang || "").toLowerCase().startsWith("es");
const numFmt = new Intl.NumberFormat(isEs ? "es-ES" : "en-US");

const LABELS = isEs
  ? {
      exponent: "Exponente",
      mantissa: "Mantisa",
      bias: "sesgo",
      notApplicable: "N/A",
    }
  : {
      exponent: "Exponent",
      mantissa: "Mantissa",
      bias: "bias",
      notApplicable: "N/A",
    };

function setError(el, inputEl, message) {
  if (!el) return;
  if (message) {
    el.textContent = message;
    el.hidden = false;
    if (inputEl) inputEl.setAttribute("aria-invalid", "true");
  } else {
    el.textContent = "";
    el.hidden = true;
    if (inputEl) inputEl.removeAttribute("aria-invalid");
  }
}

function initCidr() {
  const input = document.getElementById("cidr-input");
  const errorEl = document.getElementById("cidr-error");
  const outputEl = document.getElementById("cidr-output");
  if (!input || !outputEl) return;

  const fieldMap = new Map();
  outputEl.querySelectorAll("[data-cidr-out]").forEach((el) => {
    fieldMap.set(el.dataset.cidrOut, el);
  });

  const update = () => {
    const res = parseCidr(input.value);
    if (!res.valid) {
      setError(errorEl, input, res.error);
      return;
    }
    setError(errorEl, input, "");
    fieldMap.get("network").textContent = res.network;
    fieldMap.get("broadcast").textContent = res.broadcast;
    fieldMap.get("mask").textContent = res.mask;
    fieldMap.get("wildcard").textContent = res.wildcard;
    fieldMap.get("firstHost").textContent = res.firstHost;
    fieldMap.get("lastHost").textContent = res.lastHost;
    fieldMap.get("totalAddresses").textContent = numFmt.format(res.totalAddresses);
    fieldMap.get("usableHosts").textContent = numFmt.format(res.usableHosts);
    fieldMap.get("binaryIp").textContent = res.binaryIp;
    fieldMap.get("binaryMask").textContent = res.binaryMask;
  };

  input.addEventListener("input", update);
  document.querySelectorAll("[data-cidr-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      input.value = btn.dataset.cidrPreset || "";
      update();
      input.focus();
    });
  });

  update();
}

function initChmod() {
  const octalInput = document.getElementById("chmod-octal");
  const symInput = document.getElementById("chmod-symbolic");
  const errorEl = document.getElementById("chmod-error");
  const umaskEl = document.getElementById("chmod-umask");
  if (!octalInput || !symInput) return;

  const roleBoxes = Array.from(document.querySelectorAll("[data-chmod-role]"));
  const specialBoxes = Array.from(document.querySelectorAll("[data-chmod-special]"));

  const syncMatrix = (res) => {
    for (const box of roleBoxes) {
      const role = box.dataset.chmodRole;
      const perm = box.dataset.chmodPerm;
      box.checked = Boolean(res.bits[role]?.[perm]);
    }
    for (const box of specialBoxes) {
      const key = box.dataset.chmodSpecial;
      box.checked = Boolean(res.bits[key]);
    }
    if (umaskEl) umaskEl.textContent = res.umask;
  };

  const applyResult = (res, source) => {
    if (!res.valid) {
      setError(errorEl, source === "symbolic" ? symInput : octalInput, res.error);
      return;
    }
    setError(errorEl, octalInput, "");
    setError(errorEl, symInput, "");
    if (source !== "octal") octalInput.value = res.octal;
    if (source !== "symbolic") symInput.value = res.symbolic;
    syncMatrix(res);
  };

  const readMatrixMode = () => {
    let mode = 0;
    const roleShift = { owner: 6, group: 3, other: 0 };
    const permBit = { read: 4, write: 2, execute: 1 };
    const specialBit = { setuid: 0o4000, setgid: 0o2000, sticky: 0o1000 };

    for (const box of roleBoxes) {
      if (box.checked) {
        const shift = roleShift[box.dataset.chmodRole];
        const bit = permBit[box.dataset.chmodPerm];
        mode |= bit << shift;
      }
    }
    for (const box of specialBoxes) {
      if (box.checked) {
        mode |= specialBit[box.dataset.chmodSpecial];
      }
    }
    return mode;
  };

  octalInput.addEventListener("input", () => {
    applyResult(parseChmodOctal(octalInput.value), "octal");
  });

  symInput.addEventListener("input", () => {
    applyResult(parseChmodSymbolic(symInput.value), "symbolic");
  });

  for (const box of [...roleBoxes, ...specialBoxes]) {
    box.addEventListener("change", () => {
      applyResult(parseChmodOctal(readMatrixMode()), "matrix");
    });
  }

  document.querySelectorAll("[data-chmod-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.chmodPreset || "0755";
      octalInput.value = preset;
      applyResult(parseChmodOctal(preset), "preset");
    });
  });

  applyResult(parseChmodOctal(octalInput.value), "init");
}

function initIeee() {
  const input = document.getElementById("ieee-input");
  const errorEl = document.getElementById("ieee-error");
  const outputEl = document.getElementById("ieee-output");
  if (!input || !outputEl) return;

  const precisionBtns = Array.from(document.querySelectorAll("[data-ieee-precision]"));
  const outMap = new Map();
  outputEl.querySelectorAll("[data-ieee-out]").forEach((el) => {
    outMap.set(el.dataset.ieeeOut, el);
  });
  const expLabel = outputEl.querySelector('[data-ieee-label="exp"]');
  const mantLabel = outputEl.querySelector('[data-ieee-label="mant"]');

  let precision = "f32";

  const update = () => {
    const res = inspectIeee754(input.value, precision);
    if (!res.valid) {
      setError(errorEl, input, res.error);
      return;
    }
    setError(errorEl, input, "");
    if (expLabel) {
      expLabel.textContent = `${LABELS.exponent} (${precision === "f32" ? 8 : 11})`;
    }
    if (mantLabel) {
      mantLabel.textContent = `${LABELS.mantissa} (${precision === "f32" ? 23 : 52})`;
    }
    outMap.get("signBit").textContent = res.signBit;
    outMap.get("exponentBits").textContent = res.exponentBits;
    outMap.get("mantissaBits").textContent = res.mantissaBits;
    outMap.get("classification").textContent = res.classification;
    outMap.get("unbiased").textContent =
      res.exponentUnbiased === null
        ? `${LABELS.notApplicable} (${LABELS.bias} ${res.exponentBias})`
        : `${res.exponentUnbiased} (${LABELS.bias} ${res.exponentBias})`;
    outMap.get("hexBigEndian").textContent = res.hexBigEndian;
    outMap.get("hexLittleEndian").textContent = res.hexLittleEndian;
  };

  precisionBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      precision = btn.dataset.ieeePrecision === "f64" ? "f64" : "f32";
      precisionBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("active", active);
        other.setAttribute("aria-pressed", active ? "true" : "false");
      });
      update();
    });
  });

  document.querySelectorAll("[data-ieee-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      input.value = btn.dataset.ieeePreset || "";
      update();
      input.focus();
    });
  });

  input.addEventListener("input", update);
  update();
}

function initEndian() {
  const input = document.getElementById("endian-input");
  const errorEl = document.getElementById("endian-error");
  const outputEl = document.getElementById("endian-output");
  if (!input || !outputEl) return;

  const widthBtns = Array.from(document.querySelectorAll("[data-endian-width]"));
  const radixBtns = Array.from(document.querySelectorAll("[data-endian-radix]"));
  const outMap = new Map();
  outputEl.querySelectorAll("[data-endian-out]").forEach((el) => {
    outMap.set(el.dataset.endianOut, el);
  });

  let widthBits = 32;
  let radix = "auto";

  const update = () => {
    const res = swapEndianness(input.value, widthBits, radix);
    if (!res.valid) {
      setError(errorEl, input, res.error);
      return;
    }
    setError(errorEl, input, "");
    outMap.get("bigEndianHex").textContent = res.bigEndianHex;
    outMap.get("littleEndianHex").textContent = res.littleEndianHex;
    outMap.get("bigEndianBytes").textContent = res.bigEndianBytes;
    outMap.get("littleEndianBytes").textContent = res.littleEndianBytes;
    outMap.get("decimalUnsigned").textContent = res.decimalUnsigned;
  };

  widthBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      widthBits = Number(btn.dataset.endianWidth) || 32;
      widthBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("active", active);
        other.setAttribute("aria-pressed", active ? "true" : "false");
      });
      update();
    });
  });

  radixBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      radix = btn.dataset.endianRadix || "auto";
      radixBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("active", active);
        other.setAttribute("aria-pressed", active ? "true" : "false");
      });
      update();
    });
  });

  input.addEventListener("input", update);
  update();
}

function initPosixRef() {
  const search = document.getElementById("ref-search");
  const tbody = document.getElementById("ref-tbody");
  const emptyEl = document.getElementById("ref-empty");
  const countEl = document.getElementById("ref-count");
  if (!search || !tbody) return;

  const tabBtns = Array.from(document.querySelectorAll("[data-ref-tab]"));
  let activeTab = "errno";

  const renderRows = () => {
    const dataset = activeTab === "open" ? POSIX_OPEN_FLAGS : POSIX_ERRNO_TABLE;
    const filtered = filterPosixRef(search.value, dataset);

    tbody.textContent = "";
    const fragment = document.createDocumentFragment();
    for (const item of filtered) {
      const tr = document.createElement("tr");

      const tdName = document.createElement("td");
      tdName.className = "ref-code";
      tdName.textContent = item.name;

      const tdCode = document.createElement("td");
      tdCode.className = "ref-code";
      tdCode.textContent = activeTab === "open" ? `${item.hex} (${item.octal})` : String(item.code);

      const tdCat = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "ref-cat";
      badge.textContent = item.category;
      tdCat.appendChild(badge);

      const tdDesc = document.createElement("td");
      tdDesc.textContent = isEs ? item.descEs : item.desc;

      tr.append(tdName, tdCode, tdCat, tdDesc);
      fragment.appendChild(tr);
    }
    tbody.appendChild(fragment);

    if (emptyEl) emptyEl.hidden = filtered.length > 0;
    if (countEl) countEl.textContent = `${filtered.length} / ${dataset.length}`;
  };

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.refTab === "open" ? "open" : "errno";
      tabBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("active", active);
        other.setAttribute("aria-pressed", active ? "true" : "false");
      });
      renderRows();
    });
  });

  search.addEventListener("input", renderRows);
  renderRows();
}

initCidr();
initChmod();
initIeee();
initEndian();
initPosixRef();
