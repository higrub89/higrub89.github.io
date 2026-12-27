const FRAME_LEN = 48;
const STATUS_CRC_MISMATCH = 1 << 0;
const STATUS_HMAC_MISMATCH = 1 << 1;
const STATUS_REPLAY_DETECTED = 1 << 2;
const STATUS_SAFE_STATE_LATCHED = 1 << 3;

const METRIC_LAST_SEQ = 0;
const METRIC_FAULT_COUNT = 1;
const METRIC_SAFE_STATE = 2;
const METRIC_VOLTAGE_MV = 3;
const METRIC_TEMP_DC = 4;
const METRIC_CURRENT_MA = 5;
const METRIC_COMPUTED_CRC32C = 6;

const MAX_LOG_ITEMS = 12;

function writeU32Be(bytes, offset, value) {
  bytes[offset] = (value >>> 24) & 0xff;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}

function writeI32Be(bytes, offset, value) {
  writeU32Be(bytes, offset, value >>> 0);
}

function formatHex(bytes) {
  const parts = [];
  for (let i = 0; i < bytes.length; i += 1) {
    parts.push(bytes[i].toString(16).padStart(2, "0").toUpperCase());
  }
  return parts.join(" ");
}

function parseHexFrame(text) {
  const clean = text.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length !== FRAME_LEN * 2) {
    return null;
  }
  const out = new Uint8Array(FRAME_LEN);
  for (let i = 0; i < FRAME_LEN; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function formatU32Hex(value, width = 8) {
  return `0x${(value >>> 0).toString(16).toUpperCase().padStart(width, "0")}`;
}

async function instantiateWasm(wasmUrl) {
  const response = await fetch(wasmUrl);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${wasmUrl}`);
  }
  const contentLength = response.headers.get("Content-Length");
  let byteLength = contentLength ? Number.parseInt(contentLength, 10) : 0;

  if (typeof WebAssembly.instantiateStreaming === "function") {
    try {
      const cloned = response.clone();
      const result = await WebAssembly.instantiateStreaming(response, {});
      if (!byteLength) {
        const buf = await cloned.arrayBuffer();
        byteLength = buf.byteLength;
      }
      return { instance: result.instance, byteLength };
    } catch {
      const fallbackResp = await fetch(wasmUrl);
      const buffer = await fallbackResp.arrayBuffer();
      const result = await WebAssembly.instantiate(buffer, {});
      return { instance: result.instance, byteLength: buffer.byteLength };
    }
  }

  const buffer = await response.arrayBuffer();
  const result = await WebAssembly.instantiate(buffer, {});
  return { instance: result.instance, byteLength: buffer.byteLength };
}

function initAegisLab() {
  const root = document.getElementById("aegis-lab");
  if (!root) {
    return;
  }

  const wasmUrl = root.dataset.wasmUrl || "/assets/wasm/aegis-can.wasm";
  const fsmBadge = document.getElementById("aegis-fsm-badge");
  const bitmaskEl = document.getElementById("aegis-bitmask");
  const wasmSizeEl = document.getElementById("aegis-wasm-size");
  const feedbackEl = document.getElementById("aegis-feedback");
  const hexInput = document.getElementById("aegis-hex-input");
  const logEl = document.getElementById("aegis-log");

  const checkCrcEl = document.getElementById("check-crc");
  const checkHmacEl = document.getElementById("check-hmac");
  const checkReplayEl = document.getElementById("check-replay");
  const checkLatchEl = document.getElementById("check-latch");

  const metricSeqEl = document.getElementById("metric-seq");
  const metricFaultsEl = document.getElementById("metric-faults");
  const metricVoltageEl = document.getElementById("metric-voltage");
  const metricTempEl = document.getElementById("metric-temp");
  const metricCurrentEl = document.getElementById("metric-current");
  const metricCrcEl = document.getElementById("metric-crc");

  const buttons = root.querySelectorAll("button[data-preset], button[data-action]");
  let wasm = null;
  let nextSeq = 1;
  let logCount = 0;

  function setPill(el, status, text) {
    if (!el) {
      return;
    }
    el.dataset.status = status;
    el.textContent = text;
  }

  function appendLog(level, message) {
    if (!logEl) {
      return;
    }
    if (logCount === 0) {
      logEl.textContent = "";
    }
    const item = document.createElement("li");
    item.dataset.level = level;
    const now = new Date();
    const stamp = now.toISOString().slice(11, 19);
    item.textContent = `[${stamp}] ${message}`;
    logEl.prepend(item);
    logCount += 1;
    while (logEl.children.length > MAX_LOG_ITEMS) {
      logEl.lastElementChild?.remove();
    }
  }

  function writeFrameToWasm(bytes) {
    for (let i = 0; i < FRAME_LEN; i += 1) {
      wasm.aegis_set_byte(i, bytes[i]);
    }
  }

  function readFrameFromWasm() {
    const out = new Uint8Array(FRAME_LEN);
    for (let i = 0; i < FRAME_LEN; i += 1) {
      out[i] = wasm.aegis_get_byte(i) & 0xff;
    }
    return out;
  }

  function updateMetrics(hasTelemetry) {
    const seq = wasm.aegis_get_metric(METRIC_LAST_SEQ) >>> 0;
    const faults = wasm.aegis_get_metric(METRIC_FAULT_COUNT) >>> 0;
    const voltageMv = wasm.aegis_get_metric(METRIC_VOLTAGE_MV) >>> 0;
    const tempDc = wasm.aegis_get_metric(METRIC_TEMP_DC);
    const currentMa = wasm.aegis_get_metric(METRIC_CURRENT_MA);
    const crc32c = wasm.aegis_get_metric(METRIC_COMPUTED_CRC32C) >>> 0;

    if (metricSeqEl) {
      metricSeqEl.textContent = String(seq);
    }
    if (metricFaultsEl) {
      metricFaultsEl.textContent = `${faults} / 3`;
    }
    if (metricVoltageEl) {
      metricVoltageEl.textContent = hasTelemetry ? `${(voltageMv / 1000).toFixed(2)} V (${voltageMv} mV)` : "—";
    }
    if (metricTempEl) {
      metricTempEl.textContent = hasTelemetry ? `${(tempDc / 10).toFixed(1)} °C` : "—";
    }
    if (metricCurrentEl) {
      metricCurrentEl.textContent = hasTelemetry ? `${(currentMa / 1000).toFixed(2)} A (${currentMa} mA)` : "—";
    }
    if (metricCrcEl) {
      metricCrcEl.textContent = formatU32Hex(crc32c, 8);
    }
  }

  function renderValidationOutcome(label, status) {
    const crcBad = (status & STATUS_CRC_MISMATCH) !== 0;
    const hmacBad = (status & STATUS_HMAC_MISMATCH) !== 0;
    const replayBad = (status & STATUS_REPLAY_DETECTED) !== 0;
    const latched = (status & STATUS_SAFE_STATE_LATCHED) !== 0 || wasm.aegis_get_metric(METRIC_SAFE_STATE) === 1;

    const passTxt = root.dataset.labelPass || "PASS";
    const failTxt = root.dataset.labelFail || "FAULT";
    const latchTxt = root.dataset.labelLatched || "LATCHED";

    setPill(checkCrcEl, crcBad ? "fail" : "pass", crcBad ? failTxt : passTxt);
    setPill(checkHmacEl, hmacBad ? "fail" : "pass", hmacBad ? failTxt : passTxt);
    setPill(checkReplayEl, replayBad ? "fail" : "pass", replayBad ? failTxt : passTxt);
    setPill(checkLatchEl, latched ? "fail" : "pass", latched ? latchTxt : passTxt);

    if (bitmaskEl) {
      bitmaskEl.textContent = formatU32Hex(status, 2);
    }

    let state = "ok";
    let badgeText = root.dataset.labelReady || "NOMINAL";
    let message = root.dataset.msgValid || "Valid frame accepted.";

    if (latched) {
      state = "latched";
      badgeText = latchTxt;
      message = root.dataset.msgLatched || "SAFE_STATE latched.";
    } else if (status !== 0) {
      state = "fault";
      badgeText = failTxt;
      message = root.dataset.msgFault || "Frame anomaly detected.";
    }

    root.dataset.state = state;
    if (fsmBadge) {
      fsmBadge.dataset.state = state;
      fsmBadge.textContent = badgeText;
    }
    if (feedbackEl) {
      feedbackEl.textContent = `${label} — ${message} (${formatU32Hex(status, 2)})`;
    }

    updateMetrics(true);
    appendLog(state, `${label} → ${formatU32Hex(status, 2)} (${badgeText})`);
  }

  function buildSignedFrame(seq) {
    const header = new Uint8Array(FRAME_LEN);
    const jitter = (seq * 17) % 120;
    writeU32Be(header, 0, 0x00000142);
    writeU32Be(header, 4, seq);
    writeU32Be(header, 8, 28400 + jitter);
    writeI32Be(header, 12, 310 + (seq % 15));
    writeI32Be(header, 16, -1250 + ((seq * 23) % 300));
    writeU32Be(header, 20, 0x00000001);

    writeFrameToWasm(header);
    wasm.aegis_sign_demo_frame();
    return readFrameFromWasm();
  }

  function runPreset(preset) {
    if (!wasm) {
      return;
    }
    let frameBytes;
    let label;

    if (preset === "valid") {
      const seq = nextSeq;
      frameBytes = buildSignedFrame(seq);
      const status = wasm.aegis_validate_frame();
      if (status === 0) {
        nextSeq = seq + 1;
      }
      label = `VALID [seq=${seq}]`;
      if (hexInput) {
        hexInput.value = formatHex(frameBytes);
      }
      renderValidationOutcome(label, status);
      return;
    }

    if (preset === "crc") {
      const seq = nextSeq;
      frameBytes = buildSignedFrame(seq);
      frameBytes[10] ^= 0x04;
      writeFrameToWasm(frameBytes);
      const status = wasm.aegis_validate_frame();
      label = `EMI BIT-FLIP [seq=${seq}, byte10^=0x04]`;
      if (hexInput) {
        hexInput.value = formatHex(frameBytes);
      }
      renderValidationOutcome(label, status);
      return;
    }

    if (preset === "hmac") {
      const seq = nextSeq;
      frameBytes = buildSignedFrame(seq);
      frameBytes[30] ^= 0x80;
      writeFrameToWasm(frameBytes);
      const status = wasm.aegis_validate_frame();
      label = `FORGED AUTH [seq=${seq}, byte30^=0x80]`;
      if (hexInput) {
        hexInput.value = formatHex(frameBytes);
      }
      renderValidationOutcome(label, status);
      return;
    }

    if (preset === "replay") {
      const lastSeq = wasm.aegis_get_metric(METRIC_LAST_SEQ) >>> 0;
      const replaySeq = lastSeq > 0 ? lastSeq : 0;
      frameBytes = buildSignedFrame(replaySeq);
      const status = wasm.aegis_validate_frame();
      label = `REPLAY [seq=${replaySeq}]`;
      if (hexInput) {
        hexInput.value = formatHex(frameBytes);
      }
      renderValidationOutcome(label, status);
    }
  }

  function handleValidateHex() {
    if (!wasm || !hexInput) {
      return;
    }
    const parsed = parseHexFrame(hexInput.value);
    if (!parsed) {
      if (feedbackEl) {
        feedbackEl.textContent = root.dataset.msgHexError || "Expected 48 hex bytes.";
      }
      root.dataset.state = "fault";
      return;
    }
    writeFrameToWasm(parsed);
    const status = wasm.aegis_validate_frame();
    const seq = ((parsed[4] << 24) | (parsed[5] << 16) | (parsed[6] << 8) | parsed[7]) >>> 0;
    if (status === 0 && seq >= nextSeq) {
      nextSeq = seq + 1;
    }
    renderValidationOutcome(`HEX [seq=${seq}]`, status);
  }

  function handleResign() {
    if (!wasm || !hexInput) {
      return;
    }
    const parsed = parseHexFrame(hexInput.value);
    if (!parsed) {
      if (feedbackEl) {
        feedbackEl.textContent = root.dataset.msgHexError || "Expected 48 hex bytes.";
      }
      root.dataset.state = "fault";
      return;
    }
    writeFrameToWasm(parsed);
    wasm.aegis_sign_demo_frame();
    const signed = readFrameFromWasm();
    hexInput.value = formatHex(signed);
    if (feedbackEl) {
      feedbackEl.textContent = root.dataset.msgResigned || "Frame re-signed.";
    }
    appendLog("ok", "SIGN CRC-32C + HMAC-SHA256");
  }

  function handleReset() {
    if (!wasm) {
      return;
    }
    wasm.aegis_reset_state();
    nextSeq = 1;
    const standby = root.dataset.labelStandby || "STANDBY";
    setPill(checkCrcEl, "idle", standby);
    setPill(checkHmacEl, "idle", standby);
    setPill(checkReplayEl, "idle", standby);
    setPill(checkLatchEl, "idle", standby);
    if (bitmaskEl) {
      bitmaskEl.textContent = "0x00";
    }
    root.dataset.state = "ok";
    if (fsmBadge) {
      fsmBadge.dataset.state = "ok";
      fsmBadge.textContent = root.dataset.labelReady || "NOMINAL";
    }
    if (feedbackEl) {
      feedbackEl.textContent = root.dataset.msgReset || "Gateway reset.";
    }
    updateMetrics(false);
    appendLog("ok", "RESET GATEWAY");
  }

  instantiateWasm(wasmUrl)
    .then(({ instance, byteLength }) => {
      wasm = instance.exports;
      wasm.aegis_reset_state();
      if (wasmSizeEl && byteLength > 0) {
        wasmSizeEl.textContent = `${(byteLength / 1024).toFixed(2)} KiB`;
      }
      root.dataset.state = "ok";
      if (fsmBadge) {
        fsmBadge.dataset.state = "ok";
        fsmBadge.textContent = root.dataset.labelReady || "NOMINAL";
      }
      if (feedbackEl) {
        feedbackEl.textContent = root.dataset.msgReady || "Wasm ready.";
      }
      for (const btn of buttons) {
        btn.disabled = false;
      }

      const initialFrame = buildSignedFrame(1);
      if (hexInput) {
        hexInput.value = formatHex(initialFrame);
      }
      updateMetrics(false);

      root.addEventListener("click", (event) => {
        const target = event.target.closest("button");
        if (!target || target.disabled) {
          return;
        }
        const preset = target.dataset.preset;
        const action = target.dataset.action;
        if (preset) {
          runPreset(preset);
        } else if (action === "validate") {
          handleValidateHex();
        } else if (action === "resign") {
          handleResign();
        } else if (action === "reset") {
          handleReset();
        }
      });
    })
    .catch((err) => {
      root.dataset.state = "latched";
      if (fsmBadge) {
        fsmBadge.dataset.state = "latched";
        fsmBadge.textContent = root.dataset.labelError || "WASM ERROR";
      }
      if (feedbackEl) {
        feedbackEl.textContent = `${root.dataset.msgLoadFail || "Failed to load Wasm."} (${err.message})`;
      }
    });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAegisLab);
} else {
  initAegisLab();
}
