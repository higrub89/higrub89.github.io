(() => {
  const badges = document.querySelectorAll("[data-ci-repo]");
  if (!badges.length) return;

  const badgeMap = new Map();
  badges.forEach((el) => badgeMap.set(el.dataset.ciRepo, el));

  fetch("/api/ci", { headers: { Accept: "application/json" } })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.repositories)) return;
      for (const item of data.repositories) {
        const el = badgeMap.get(item.id);
        if (!el) continue;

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
        }
      }
    })
    .catch(() => {
      // Keep static fallback badge state if telemetry endpoint is unreachable
    });
})();
