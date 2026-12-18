(() => {
  const badges = document.querySelectorAll("[data-ci-repo]");
  if (!badges.length) return;

  const badgeMap = new Map();
  badges.forEach((el) => badgeMap.set(el.dataset.ciRepo, el));

  const setUnknown = (el, reason) => {
    const textEl = el.querySelector(".telemetry-text");
    const beaconEl = el.querySelector(".telemetry-beacon");
    if (textEl) textEl.textContent = "CI UNKNOWN";
    if (beaconEl) beaconEl.style.background = "#f59e0b";
    el.title = reason;
  };

  const markAllUnknown = (reason) => {
    badgeMap.forEach((el) => setUnknown(el, reason));
  };

  fetch("/api/ci", { headers: { Accept: "application/json" } })
    .then(async (res) => {
      if (!res.ok) {
        markAllUnknown(`CI telemetry unavailable (HTTP ${res.status})`);
        return null;
      }
      return res.json();
    })
    .then((data) => {
      if (!data) return;
      if (!Array.isArray(data.repositories)) {
        markAllUnknown("CI telemetry returned invalid payload");
        return;
      }

      const seen = new Set();
      for (const item of data.repositories) {
        const el = badgeMap.get(item.id);
        if (!el) continue;
        seen.add(item.id);

        const textEl = el.querySelector(".telemetry-text");
        const beaconEl = el.querySelector(".telemetry-beacon");
        if (item.url) {
          el.href = item.url;
        }

        if (item.conclusion === "success") {
          if (textEl) textEl.textContent = "CI PASSING";
          if (beaconEl) beaconEl.style.background = "#4ade80";
          el.title = `Latest run on ${item.branch || "main"} (${item.commit || "HEAD"}) passed`;
        } else if (item.conclusion === "failure") {
          if (textEl) textEl.textContent = "CI FAILING";
          if (beaconEl) beaconEl.style.background = "#f87171";
          el.title = `Latest run on ${item.branch || "main"} failed`;
        } else if (item.status === "in_progress" || item.status === "queued") {
          if (textEl) textEl.textContent = "CI RUNNING";
          el.title = "GitHub Actions workflow currently running";
        } else {
          const reason = item.httpStatus
            ? `CI status unknown (GitHub API HTTP ${item.httpStatus})`
            : `CI status unknown (${item.conclusion || item.status || "no data"})`;
          setUnknown(el, reason);
        }
      }

      badgeMap.forEach((el, id) => {
        if (!seen.has(id)) {
          setUnknown(el, "Repository missing from CI telemetry response");
        }
      });
    })
    .catch(() => {
      markAllUnknown("CI telemetry endpoint unreachable");
    });
})();
