(() => {
  const badges = document.querySelectorAll("[data-ci-repo]");
  if (!badges.length) return;

  const isEs = (document.documentElement.lang || "").toLowerCase().startsWith("es");

  const copy = isEs
    ? {
        passing: "CI CORRECTO",
        failing: "CI FALLIDO",
        running: "CI EN CURSO",
        unknown: "CI SIN DATOS",
        unavailable: (status) => `Telemetría CI no disponible (HTTP ${status})`,
        invalidPayload: "La telemetría CI devolvió una respuesta no válida",
        passedTitle: (branch, commit) => `Última ejecución en ${branch} (${commit}) superada`,
        failedTitle: (branch) => `Última ejecución en ${branch} fallida`,
        runningTitle: "Flujo de GitHub Actions en ejecución",
        unknownHttp: (status) => `Estado CI desconocido (API GitHub HTTP ${status})`,
        unknownReason: (detail) => `Estado CI desconocido (${detail})`,
        missingRepo: "Repositorio ausente en la respuesta de telemetría CI",
        unreachable: "Punto de acceso de telemetría CI inaccesible",
      }
    : {
        passing: "CI PASSING",
        failing: "CI FAILING",
        running: "CI RUNNING",
        unknown: "CI UNKNOWN",
        unavailable: (status) => `CI telemetry unavailable (HTTP ${status})`,
        invalidPayload: "CI telemetry returned invalid payload",
        passedTitle: (branch, commit) => `Latest run on ${branch} (${commit}) passed`,
        failedTitle: (branch) => `Latest run on ${branch} failed`,
        runningTitle: "GitHub Actions workflow currently running",
        unknownHttp: (status) => `CI status unknown (GitHub API HTTP ${status})`,
        unknownReason: (detail) => `CI status unknown (${detail})`,
        missingRepo: "Repository missing from CI telemetry response",
        unreachable: "CI telemetry endpoint unreachable",
      };

  const badgeMap = new Map();
  badges.forEach((el) => badgeMap.set(el.dataset.ciRepo, el));

  const setBadgeState = (el, state, label, reason) => {
    const textEl = el.querySelector(".telemetry-text");
    el.dataset.ciState = state;
    if (textEl) textEl.textContent = label;
    el.title = reason;
    el.setAttribute("aria-label", `${el.dataset.ciRepo}: ${label} — ${reason}`);
  };

  const markAllUnknown = (reason) => {
    badgeMap.forEach((el) => setBadgeState(el, "unknown", copy.unknown, reason));
  };

  fetch("/api/ci", { headers: { Accept: "application/json" } })
    .then(async (res) => {
      if (!res.ok) {
        markAllUnknown(copy.unavailable(res.status));
        return null;
      }
      return res.json();
    })
    .then((data) => {
      if (!data) return;
      if (!Array.isArray(data.repositories)) {
        markAllUnknown(copy.invalidPayload);
        return;
      }

      const seen = new Set();
      for (const item of data.repositories) {
        const el = badgeMap.get(item.id);
        if (!el) continue;
        seen.add(item.id);

        if (item.url) {
          el.href = item.url;
        }

        if (item.conclusion === "success") {
          setBadgeState(
            el,
            "passing",
            copy.passing,
            copy.passedTitle(item.branch || "main", item.commit || "HEAD")
          );
        } else if (item.conclusion === "failure") {
          setBadgeState(
            el,
            "failing",
            copy.failing,
            copy.failedTitle(item.branch || "main")
          );
        } else if (item.status === "in_progress" || item.status === "queued") {
          setBadgeState(el, "running", copy.running, copy.runningTitle);
        } else {
          const reason = item.httpStatus
            ? copy.unknownHttp(item.httpStatus)
            : copy.unknownReason(item.conclusion || item.status || "no data");
          setBadgeState(el, "unknown", copy.unknown, reason);
        }
      }

      badgeMap.forEach((el, id) => {
        if (!seen.has(id)) {
          setBadgeState(el, "unknown", copy.unknown, copy.missingRepo);
        }
      });
    })
    .catch(() => {
      markAllUnknown(copy.unreachable);
    });
})();
