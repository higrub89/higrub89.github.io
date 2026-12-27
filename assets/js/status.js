(() => {
  const banner = document.getElementById("status-banner");
  const overallHeading = document.getElementById("status-overall-heading");
  const overallDetail = document.getElementById("status-overall-detail");
  const overallPill = document.getElementById("status-overall-pill");
  const modeBadge = document.getElementById("status-mode-badge");
  const checkedAtEl = document.getElementById("status-checked-at");

  const uptimePercentEl = document.getElementById("uptime-percent");
  const uptimeSamplesEl = document.getElementById("uptime-samples");
  const uptimeIntervalEl = document.getElementById("uptime-interval");
  const uptimeBar = document.getElementById("uptime-bar");

  const r2Card = document.getElementById("r2-probe-card");
  const r2Pill = document.getElementById("r2-status-pill");
  const r2StatusText = document.getElementById("r2-status-text");
  const r2LatencyEl = document.getElementById("r2-latency");
  const r2HttpEl = document.getElementById("r2-http-status");

  const edgeCard = document.getElementById("edge-probe-card");
  const edgePill = document.getElementById("edge-status-pill");
  const edgeColoEl = document.getElementById("edge-colo");
  const edgeModeEl = document.getElementById("edge-mode");
  const edgeCheckedAtEl = document.getElementById("edge-checked-at");

  const ciTbody = document.getElementById("status-ci-tbody");
  const budgetCronEl = document.getElementById("budget-cron");
  const budgetWritesEl = document.getElementById("budget-writes");
  const budgetQuotaEl = document.getElementById("budget-quota");

  if (!banner || !uptimeBar || !ciTbody) return;

  const TICK_COUNT = 96;
  const isEs = (document.documentElement.lang || "").toLowerCase().startsWith("es");
  const locale = isEs ? "es-ES" : "en-GB";

  const copy = isEs
    ? {
        states: {
          ok: "OPERATIVO",
          degraded: "DEGRADADO",
          down: "CAÍDO",
          running: "EN CURSO",
          unknown: "SIN DATOS",
          empty: "SIN MUESTRA",
        },
        overallTitles: {
          ok: "Todos los sistemas operativos",
          degraded: "Degradación parcial detectada",
          down: "Incidencia activa en el edge o CDN",
          unknown: "Estado no disponible",
        },
        overallDetails: {
          ok: "Edge Worker, CDN multimedia R2 y flujos CI responden con normalidad.",
          degraded: "Uno o más servicios secundarios presentan latencia elevada, fallos CI o datos parciales.",
          down: "Al menos una sonda crítica (Edge o R2) no responde correctamente.",
          unknown: "No fue posible confirmar el estado operativo en este momento.",
        },
        modeKv: "KV HISTÓRICO",
        modeFallback: "RESPALDO EN VIVO",
        modeError: "ERROR",
        modeLabelKv: "Workers KV (cron 15 min)",
        modeLabelFallback: "Sonda directa (sin KV)",
        modeLabelError: "No disponible",
        lastCheck: (value) => `Última verificación: ${value}`,
        unavailableHttp: (code) => `La API /api/status devolvió HTTP ${code}.`,
        invalidPayload: "La respuesta de /api/status no tiene un formato JSON válido.",
        networkError: "No se pudo conectar con /api/status.",
        emptyTickTooltip: (slot) => `Muestra #${slot}: sin datos todavía`,
        sampleTooltip: (ts, stateLabel, r2Ms) =>
          `${ts} · ${stateLabel}${r2Ms !== null ? ` · R2 ${r2Ms} ms` : ""}`,
        fallbackSampleTooltip: (ts, stateLabel, r2Ms) =>
          `${ts} · ${stateLabel} (en vivo)${r2Ms !== null ? ` · R2 ${r2Ms} ms` : ""}`,
        ciEmpty: "No hay repositorios CI en la respuesta de /api/status.",
        ciOpenRun: "Ver",
        ciNoLink: "—",
        intervalFmt: (min) => `${min} min`,
        quotaFmt: (pct) => `${pct.toFixed(1).replace(".", ",")}%`,
        writesFmt: (writes, limit) => `${writes} / ${limit.toLocaleString("es-ES")}`,
        latencyFmt: (ms) => `${Math.round(ms)} ms`,
        httpFmt: (code) => `HTTP ${code}`,
        r2TextOk: "Accesible",
        r2TextDegraded: "Degradado",
        r2TextDown: "Inaccesible",
        r2TextUnknown: "Sin datos",
      }
    : {
        states: {
          ok: "OPERATIONAL",
          degraded: "DEGRADED",
          down: "DOWN",
          running: "RUNNING",
          unknown: "UNKNOWN",
          empty: "NO SAMPLE",
        },
        overallTitles: {
          ok: "All systems operational",
          degraded: "Partial degradation detected",
          down: "Active edge or CDN disruption",
          unknown: "Status unavailable",
        },
        overallDetails: {
          ok: "Edge Worker, R2 media CDN, and CI workflows are operating normally.",
          degraded: "One or more secondary checks report elevated latency, failing CI, or partial data.",
          down: "At least one critical probe (Edge or R2) is failing.",
          unknown: "Operational status could not be confirmed at this time.",
        },
        modeKv: "KV HISTORY",
        modeFallback: "LIVE FALLBACK",
        modeError: "ERROR",
        modeLabelKv: "Workers KV (15-min cron)",
        modeLabelFallback: "Direct probe (KV fallback)",
        modeLabelError: "Unavailable",
        lastCheck: (value) => `Last check: ${value}`,
        unavailableHttp: (code) => `/api/status returned HTTP ${code}.`,
        invalidPayload: "/api/status returned an invalid JSON payload.",
        networkError: "Unable to reach /api/status.",
        emptyTickTooltip: (slot) => `Slot #${slot}: no sample recorded yet`,
        sampleTooltip: (ts, stateLabel, r2Ms) =>
          `${ts} · ${stateLabel}${r2Ms !== null ? ` · R2 ${r2Ms} ms` : ""}`,
        fallbackSampleTooltip: (ts, stateLabel, r2Ms) =>
          `${ts} · ${stateLabel} (live)${r2Ms !== null ? ` · R2 ${r2Ms} ms` : ""}`,
        ciEmpty: "No CI repositories returned by /api/status.",
        ciOpenRun: "Inspect",
        ciNoLink: "—",
        intervalFmt: (min) => `${min} min`,
        quotaFmt: (pct) => `${pct.toFixed(1)}%`,
        writesFmt: (writes, limit) => `${writes} / ${limit.toLocaleString("en-US")}`,
        latencyFmt: (ms) => `${Math.round(ms)} ms`,
        httpFmt: (code) => `HTTP ${code}`,
        r2TextOk: "Reachable",
        r2TextDegraded: "Degraded",
        r2TextDown: "Unreachable",
        r2TextUnknown: "No data",
      };

  const normalizeState = (raw) => {
    const val = String(raw || "").toLowerCase();
    if (val === "ok" || val === "healthy" || val === "up" || val === "passing" || val === "success") {
      return "ok";
    }
    if (val === "degraded" || val === "warning" || val === "warn" || val === "partial") {
      return "degraded";
    }
    if (val === "down" || val === "failing" || val === "failure" || val === "error" || val === "unreachable") {
      return "down";
    }
    if (val === "empty") {
      return "empty";
    }
    return "unknown";
  };

  const sanitizeHref = (raw) => {
    if (typeof raw !== "string" || !raw) return null;
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
      return null;
    } catch {
      return null;
    }
  };

  const formatTimestamp = (iso) => {
    if (!iso) return "—";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    try {
      return new Intl.DateTimeFormat(locale, {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(date);
    } catch {
      return iso;
    }
  };

  const setPill = (el, state, text) => {
    if (!el) return;
    el.dataset.state = state;
    el.textContent = text;
  };

  const createTick = (state, tooltip, index) => {
    const tick = document.createElement("span");
    tick.className = "uptime-tick";
    tick.dataset.state = state;
    tick.setAttribute("role", "listitem");
    tick.setAttribute("tabindex", "0");
    tick.setAttribute("aria-label", tooltip);
    tick.dataset.tooltip = tooltip;
    if (index < 10) {
      tick.dataset.edge = "start";
    } else if (index >= TICK_COUNT - 10) {
      tick.dataset.edge = "end";
    }
    return tick;
  };

  const renderUptimeStrip = (history, mode, liveSample) => {
    const rawSamples = Array.isArray(history) ? history : [];
    const normalized = rawSamples.slice(-TICK_COUNT);

    if (normalized.length === 0 && mode === "live-fallback" && liveSample) {
      normalized.push(liveSample);
    }

    const padCount = Math.max(0, TICK_COUNT - normalized.length);
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < padCount; i += 1) {
      fragment.appendChild(createTick("empty", copy.emptyTickTooltip(i + 1), i));
    }

    let okCount = 0;
    for (let j = 0; j < normalized.length; j += 1) {
      const sample = normalized[j] || {};
      const state = normalizeState(sample.overall ?? sample.status);
      if (state === "ok") okCount += 1;

      const ts = formatTimestamp(sample.ts ?? sample.checkedAt ?? sample.timestamp);
      const r2Ms =
        typeof sample.r2LatencyMs === "number" && Number.isFinite(sample.r2LatencyMs)
          ? Math.round(sample.r2LatencyMs)
          : typeof sample.r2?.latencyMs === "number" && Number.isFinite(sample.r2.latencyMs)
            ? Math.round(sample.r2.latencyMs)
            : null;
      const stateLabel = copy.states[state] || copy.states.unknown;
      const tooltip =
        mode === "live-fallback" && rawSamples.length === 0
          ? copy.fallbackSampleTooltip(ts, stateLabel, r2Ms)
          : copy.sampleTooltip(ts, stateLabel, r2Ms);

      fragment.appendChild(createTick(state, tooltip, padCount + j));
    }

    uptimeBar.replaceChildren(fragment);
    return { count: normalized.length, okCount };
  };

  const renderCiRows = (repositories) => {
    const fragment = document.createDocumentFragment();
    if (!Array.isArray(repositories) || repositories.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.className = "status-ci-placeholder mono";
      td.textContent = copy.ciEmpty;
      tr.appendChild(td);
      fragment.appendChild(tr);
      ciTbody.replaceChildren(fragment);
      return;
    }

    for (const item of repositories) {
      const tr = document.createElement("tr");

      const tdRepo = document.createElement("td");
      const repoSpan = document.createElement("span");
      repoSpan.className = "status-ci-repo";
      repoSpan.textContent = item.repo || item.id || "—";
      tdRepo.appendChild(repoSpan);
      tr.appendChild(tdRepo);

      const tdStatus = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = "status-pill mono";
      if (item.conclusion === "success") {
        setPill(pill, "ok", copy.states.ok);
      } else if (item.conclusion === "failure") {
        setPill(pill, "down", copy.states.down);
      } else if (item.status === "in_progress" || item.status === "queued") {
        setPill(pill, "running", copy.states.running);
      } else {
        setPill(pill, "unknown", copy.states.unknown);
      }
      tdStatus.appendChild(pill);
      tr.appendChild(tdStatus);

      const tdRef = document.createElement("td");
      tdRef.className = "status-ci-ref";
      const branch = item.branch || "main";
      const commit = item.commit ? ` (${item.commit})` : "";
      tdRef.textContent = item.branch || item.commit ? `${branch}${commit}` : "—";
      tr.appendChild(tdRef);

      const tdUpdated = document.createElement("td");
      tdUpdated.className = "status-ci-time";
      tdUpdated.textContent = formatTimestamp(item.updatedAt);
      tr.appendChild(tdUpdated);

      const tdLink = document.createElement("td");
      const href = sanitizeHref(item.url);
      if (href) {
        const a = document.createElement("a");
        a.className = "status-ci-link";
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = `${copy.ciOpenRun} ↗`;
        tdLink.appendChild(a);
      } else {
        tdLink.textContent = copy.ciNoLink;
      }
      tr.appendChild(tdLink);

      fragment.appendChild(tr);
    }

    ciTbody.replaceChildren(fragment);
  };

  const renderErrorState = (detailText) => {
    banner.dataset.state = "unknown";
    if (overallHeading) overallHeading.textContent = copy.overallTitles.unknown;
    if (overallDetail) overallDetail.textContent = detailText;
    setPill(overallPill, "unknown", copy.states.unknown);
    if (modeBadge) {
      modeBadge.dataset.mode = "error";
      modeBadge.textContent = copy.modeError;
    }
    if (r2Card) r2Card.dataset.state = "unknown";
    setPill(r2Pill, "unknown", copy.states.unknown);
    if (r2StatusText) r2StatusText.textContent = copy.r2TextUnknown;
    if (edgeCard) edgeCard.dataset.state = "unknown";
    setPill(edgePill, "unknown", copy.states.unknown);
    if (edgeModeEl) edgeModeEl.textContent = copy.modeLabelError;
    renderUptimeStrip([], "error", null);
    renderCiRows([]);
  };

  const renderPayload = (data) => {
    const overallState = normalizeState(data.overall ?? data.status);
    const mode = data.mode === "live-fallback" ? "live-fallback" : "kv";
    const checkedLabel = formatTimestamp(data.checkedAt ?? data.timestamp);

    banner.dataset.state = overallState;
    if (overallHeading) {
      overallHeading.textContent = copy.overallTitles[overallState] || copy.overallTitles.unknown;
    }
    if (overallDetail) {
      overallDetail.textContent = copy.overallDetails[overallState] || copy.overallDetails.unknown;
    }
    setPill(overallPill, overallState, copy.states[overallState] || copy.states.unknown);

    if (modeBadge) {
      modeBadge.dataset.mode = mode;
      modeBadge.textContent = mode === "live-fallback" ? copy.modeFallback : copy.modeKv;
    }
    if (checkedAtEl) {
      checkedAtEl.textContent = copy.lastCheck(checkedLabel);
    }

    const r2 = data.r2 && typeof data.r2 === "object" ? data.r2 : {};
    const r2State = normalizeState(r2.status);
    if (r2Card) r2Card.dataset.state = r2State;
    setPill(r2Pill, r2State, copy.states[r2State] || copy.states.unknown);
    if (r2StatusText) {
      if (r2State === "ok") r2StatusText.textContent = copy.r2TextOk;
      else if (r2State === "degraded") r2StatusText.textContent = copy.r2TextDegraded;
      else if (r2State === "down") r2StatusText.textContent = copy.r2TextDown;
      else r2StatusText.textContent = copy.r2TextUnknown;
    }
    if (r2LatencyEl) {
      r2LatencyEl.textContent =
        typeof r2.latencyMs === "number" && Number.isFinite(r2.latencyMs)
          ? copy.latencyFmt(r2.latencyMs)
          : "—";
    }
    if (r2HttpEl) {
      r2HttpEl.textContent =
        typeof r2.httpStatus === "number" && Number.isFinite(r2.httpStatus)
          ? copy.httpFmt(r2.httpStatus)
          : "—";
    }

    const edge = data.edge && typeof data.edge === "object" ? data.edge : {};
    const edgeState = edge.status ? normalizeState(edge.status) : overallState;
    if (edgeCard) edgeCard.dataset.state = edgeState;
    setPill(edgePill, edgeState, copy.states[edgeState] || copy.states.unknown);
    if (edgeColoEl) edgeColoEl.textContent = typeof edge.colo === "string" && edge.colo ? edge.colo : "—";
    if (edgeModeEl) {
      edgeModeEl.textContent = mode === "live-fallback" ? copy.modeLabelFallback : copy.modeLabelKv;
    }
    if (edgeCheckedAtEl) edgeCheckedAtEl.textContent = checkedLabel;

    const liveSample = {
      ts: data.checkedAt ?? data.timestamp,
      overall: overallState,
      r2LatencyMs: r2.latencyMs,
    };
    const stripStats = renderUptimeStrip(data.history, mode, liveSample);

    if (uptimePercentEl) {
      if (typeof data.uptimePercent === "number" && Number.isFinite(data.uptimePercent)) {
        uptimePercentEl.textContent = copy.quotaFmt(data.uptimePercent);
      } else if (stripStats.count > 0) {
        uptimePercentEl.textContent = copy.quotaFmt((stripStats.okCount / stripStats.count) * 100);
      } else {
        uptimePercentEl.textContent = "—";
      }
    }
    if (uptimeSamplesEl) {
      const sampleCount =
        typeof data.samplesCount === "number" && Number.isFinite(data.samplesCount)
          ? Math.min(TICK_COUNT, Math.max(0, Math.round(data.samplesCount)))
          : stripStats.count;
      uptimeSamplesEl.textContent = `${sampleCount} / ${TICK_COUNT}`;
    }
    if (uptimeIntervalEl && typeof data.intervalMinutes === "number" && Number.isFinite(data.intervalMinutes)) {
      uptimeIntervalEl.textContent = copy.intervalFmt(data.intervalMinutes);
    }

    const repos = Array.isArray(data.ci?.repositories)
      ? data.ci.repositories
      : Array.isArray(data.repositories)
        ? data.repositories
        : [];
    renderCiRows(repos);

    if (data.kvBudget && typeof data.kvBudget === "object") {
      if (budgetCronEl && typeof data.kvBudget.cron === "string" && data.kvBudget.cron) {
        budgetCronEl.textContent = data.kvBudget.cron;
      }
      if (
        budgetWritesEl &&
        typeof data.kvBudget.writesPerDay === "number" &&
        typeof data.kvBudget.dailyLimit === "number"
      ) {
        budgetWritesEl.textContent = copy.writesFmt(
          data.kvBudget.writesPerDay,
          data.kvBudget.dailyLimit
        );
      }
      if (
        budgetQuotaEl &&
        typeof data.kvBudget.percentOfQuota === "number" &&
        Number.isFinite(data.kvBudget.percentOfQuota)
      ) {
        budgetQuotaEl.textContent = copy.quotaFmt(data.kvBudget.percentOfQuota);
      }
    }
  };

  fetch("/api/status", { headers: { Accept: "application/json" } })
    .then(async (res) => {
      if (!res.ok) {
        renderErrorState(copy.unavailableHttp(res.status));
        return null;
      }
      try {
        return await res.json();
      } catch {
        renderErrorState(copy.invalidPayload);
        return null;
      }
    })
    .then((data) => {
      if (!data || typeof data !== "object") return;
      renderPayload(data);
    })
    .catch(() => {
      renderErrorState(copy.networkError);
    });
})();
