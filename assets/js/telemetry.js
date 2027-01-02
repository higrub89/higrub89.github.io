(() => {
const d = document, es = (d.documentElement.lang || "").toLowerCase().startsWith("es");
const q = (s, r = d) => r.querySelector(s), qa = (s, r = d) => r.querySelectorAll(s);

function initCi() {
  const b = qa("[data-ci-repo]"), h = q('[data-hud="ci"]');
  if (!b.length && !h) return;
  const t = es
    ? ["CI CORRECTO", "CI FALLIDO", "CI EN CURSO", "CI SIN DATOS", "SIN DATOS", "OK"]
    : ["CI PASSING", "CI FAILING", "CI RUNNING", "CI UNKNOWN", "NO DATA", "PASS"];
  const m = new Map();
  b.forEach((e) => m.set(e.dataset.ciRepo, e));
  const set = (e, st, lb, r) => {
    const x = q(".telemetry-text", e);
    e.dataset.ciState = st;
    if (x) x.textContent = lb;
    e.title = r;
    e.setAttribute("aria-label", `${e.dataset.ciRepo}: ${lb} — ${r}`);
  };
  const unk = (r) => { m.forEach((e) => set(e, "unknown", t[3], r)); if (h) h.textContent = t[4]; };
  fetch("/api/ci", { headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : (unk(`HTTP ${r.status}`), null)))
    .then((j) => {
      if (!j) return;
      if (!Array.isArray(j.repositories)) return unk("Invalid CI payload");
      const s = new Set();
      let ok = 0, fl = 0;
      for (const it of j.repositories) {
        if (it.conclusion === "success") ok++; else if (it.conclusion === "failure") fl++;
        const e = m.get(it.id);
        if (!e) continue;
        s.add(it.id);
        if (typeof it.url === "string" && it.url.startsWith("https://github.com/")) e.href = it.url;
        if (it.conclusion === "success") set(e, "passing", t[0], `${it.branch || "main"} (${it.commit || "HEAD"})`);
        else if (it.conclusion === "failure") set(e, "failing", t[1], `${it.branch || "main"}`);
        else if (it.status === "in_progress" || it.status === "queued") set(e, "running", t[2], "GitHub Actions");
        else set(e, "unknown", t[3], it.httpStatus ? `HTTP ${it.httpStatus}` : (it.conclusion || it.status || "no data"));
      }
      m.forEach((e, id) => { if (!s.has(id)) set(e, "unknown", t[3], "missing"); });
      if (h && j.repositories.length) {
        h.textContent = `${ok}/${j.repositories.length} ${t[5]}`;
        h.dataset.state = fl > 0 ? "alert" : ok === j.repositories.length ? "ok" : "";
      }
    })
    .catch(() => unk("unreachable"));
}

function initHud() {
  const hud = q("[data-edge-hud]");
  if (!hud) return;
  const ce = q('[data-hud="colo"]', hud), pe = q('[data-hud="proto"]', hud);
  const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
  const tm = ac ? setTimeout(() => ac.abort(), 4000) : null;
  fetch("/api/health", { headers: { Accept: "application/json" }, signal: ac ? ac.signal : undefined })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (!j || typeof j !== "object") return;
      const e = j.edge && typeof j.edge === "object" ? j.edge : j;
      const c = typeof e.colo === "string" && e.colo ? e.colo : "EDGE";
      const hp = typeof e.httpProtocol === "string" && e.httpProtocol ? e.httpProtocol : "HTTP/2";
      const tl = typeof e.tlsVersion === "string" && e.tlsVersion && e.tlsVersion !== "NONE" ? e.tlsVersion : "";
      if (ce) { ce.textContent = c === "LOCAL" ? "LOCAL" : `CF-${c}`; ce.dataset.state = "ok"; }
      if (pe) { pe.textContent = tl ? `${hp} · ${tl}` : hp; pe.dataset.state = "ok"; }
    })
    .catch(() => {})
    .finally(() => { if (tm) clearTimeout(tm); });
}

function initReveals() {
  const ns = qa("[data-reveal]");
  if (!ns.length || typeof IntersectionObserver === "undefined") return;
  if (matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const p = [], vh = innerHeight || 800;
  ns.forEach((e) => { if (e.getBoundingClientRect().top > vh * 0.96) { e.dataset.revealState = "pending"; p.push(e); } });
  if (!p.length) return;
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.dataset.revealState = "visible"; io.unobserve(e.target); }
  }, { threshold: 0, rootMargin: "0px 0px -32px 0px" });
  p.forEach((e) => io.observe(e));
  addEventListener("beforeprint", () => p.forEach((e) => { e.dataset.revealState = "visible"; io.unobserve(e); }));
}

initCi(); initHud(); initReveals();
})();
