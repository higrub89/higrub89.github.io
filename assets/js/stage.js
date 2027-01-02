(() => {
  const TAU = Math.PI * 2;
  const MEDIA_OK = /^\/assets\/media\/[a-z0-9._-]+$/i;

  const isSafeMedia = (src) =>
    typeof src === "string" && MEDIA_OK.test(src) && !src.includes("..");

  const watchMedia = (mq, fn) => {
    if (!mq) return () => {};
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", fn);
      return () => mq.removeEventListener("change", fn);
    }
    if (typeof mq.addListener === "function") {
      mq.addListener(fn);
      return () => mq.removeListener(fn);
    }
    return () => {};
  };

  function initTopologyCanvas() {
    const canvas = document.querySelector(".hero-canvas");
    if (!canvas || typeof canvas.getContext !== "function") return;
    const host = canvas.closest(".hero-body");
    if (!host) return;

    const mqReduce = window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    let reduced = Boolean(mqReduce && mqReduce.matches);
    const finePointer = Boolean(
      window.matchMedia &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches
    );

    let seed = 0x42a1e9 >>> 0;
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const LAYERS = [0.45, 0.72, 1.0];
    const COLS = 6;
    const ROWS = 3;
    const NODE_COUNT = COLS * ROWS;
    const PULSE_COUNT = 10;

    const nodes = [
      {
        nx: 0.76, ny: 0.34, z: 1.0,
        phase: rand() * TAU, phaseY: rand() * TAU,
        speed: 0.34, amp: 4.5,
        master: true, olive: false, radius: 2.6, color: "#ff2800",
      },
    ];

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (col === 4 && row === 0) continue;
        const z = LAYERS[(col + row + 1) % 3];
        const nx = 0.06 + ((col + 0.18 + rand() * 0.64) / COLS) * 0.88;
        const ny = 0.1 + ((row + 0.18 + rand() * 0.64) / ROWS) * 0.8;
        const olive = z >= 0.72 && rand() < 0.55;
        const alpha = Number((olive ? 0.28 + z * 0.24 : 0.22 + z * 0.2).toFixed(3));
        nodes.push({
          nx, ny, z,
          phase: rand() * TAU, phaseY: rand() * TAU,
          speed: 0.22 + rand() * 0.26, amp: 3.5 + z * 7.5,
          master: false, olive,
          radius: olive ? 1.3 + z * 1.0 : 1.2 + z * 0.9,
          color: olive ? `rgba(124, 169, 130, ${alpha})` : `rgba(138, 150, 138, ${alpha})`,
        });
      }
    }

    const pairs = [];
    for (let a = 0; a < NODE_COUNT; a++) {
      for (let b = a + 1; b < NODE_COUNT; b++) {
        pairs.push({
          a, b,
          dist: Math.hypot((nodes[a].nx - nodes[b].nx) * 1.35, nodes[a].ny - nodes[b].ny),
        });
      }
    }
    pairs.sort((p, q) => p.dist - q.dist);

    const deg = new Uint8Array(NODE_COUNT);
    const edges = [];
    const adj = Array.from({ length: NODE_COUNT }, () => []);

    const addEdge = (a, b) => {
      const avgZ = (nodes[a].z + nodes[b].z) * 0.5;
      const alpha = Number(Math.min(0.16, 0.06 + avgZ * 0.09).toFixed(3));
      const isOlive = nodes[a].master || nodes[b].master || nodes[a].olive || nodes[b].olive;
      const edgeIdx = edges.length;
      edges.push({
        a, b,
        color: isOlive ? `rgba(124, 169, 130, ${alpha})` : `rgba(138, 150, 138, ${alpha})`,
      });
      deg[a]++;
      deg[b]++;
      adj[a].push({ edgeIdx, dir: 1 });
      adj[b].push({ edgeIdx, dir: -1 });
    };

    for (const pair of pairs) {
      if (pair.dist > 0.48) break;
      if (deg[pair.a] < 3 && deg[pair.b] < 3) addEdge(pair.a, pair.b);
    }
    for (const pair of pairs) {
      if ((deg[pair.a] === 0 && deg[pair.b] < 3) || (deg[pair.b] === 0 && deg[pair.a] < 3)) {
        addEdge(pair.a, pair.b);
      }
    }

    const pulses = [];
    if (edges.length > 0) {
      for (let i = 0; i < PULSE_COUNT; i++) {
        pulses.push({
          edgeIdx: Math.floor(rand() * edges.length),
          dir: rand() < 0.5 ? 1 : -1,
          t: rand(),
          speed: 0.22 + rand() * 0.24,
        });
      }
    }

    const px = new Float64Array(NODE_COUNT);
    const py = new Float64Array(NODE_COUNT);

    let ctx = null;
    let w = 0, h = 0, dpr = 1;
    let hostRect = null;
    let rafId = 0, lastTs = 0, elapsed = 0;
    let visible = true, disposed = false;
    let ptrTargetX = 0, ptrTargetY = 0, ptrX = 0, ptrY = 0;

    function ensureBackingStore() {
      if (reduced || w <= 0 || h <= 0) return false;
      let nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w * nextDpr > 4096 || h * nextDpr > 4096) {
        nextDpr = Math.min(nextDpr, 4096 / w, 4096 / h);
      }
      dpr = nextDpr;
      const bw = Math.min(4096, Math.round(w * dpr));
      const bh = Math.min(4096, Math.round(h * dpr));
      if (bw <= 0 || bh <= 0) return false;
      if (!ctx) {
        ctx = canvas.getContext("2d");
        if (!ctx) return false;
      }
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }

    function draw(dt) {
      if (!ctx) return;
      elapsed += dt;
      const ease = 1 - Math.exp(-6 * dt);
      ptrX += (ptrTargetX - ptrX) * ease;
      ptrY += (ptrTargetY - ptrY) * ease;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < NODE_COUNT; i++) {
        const n = nodes[i];
        const par = n.z - 0.3;
        px[i] = n.nx * w + Math.cos(elapsed * n.speed + n.phase) * n.amp + ptrX * par * 18;
        py[i] = n.ny * h + Math.sin(elapsed * n.speed * 0.83 + n.phaseY) * (n.amp * 0.72) + ptrY * par * 12;
      }

      ctx.lineWidth = 1;
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        ctx.strokeStyle = e.color;
        ctx.beginPath();
        ctx.moveTo(px[e.a], py[e.a]);
        ctx.lineTo(px[e.b], py[e.b]);
        ctx.stroke();
      }

      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i];
        p.t += p.speed * dt;
        if (p.t >= 1) {
          p.t -= 1;
          const prev = edges[p.edgeIdx];
          const links = adj[p.dir > 0 ? prev.b : prev.a];
          if (links.length > 1) {
            let idx = Math.floor(rand() * links.length);
            if (links[idx].edgeIdx === p.edgeIdx) idx = (idx + 1) % links.length;
            p.edgeIdx = links[idx].edgeIdx;
            p.dir = links[idx].dir;
          } else {
            p.edgeIdx = Math.floor(rand() * edges.length);
            p.dir = rand() < 0.5 ? 1 : -1;
          }
        }

        const e = edges[p.edgeIdx];
        const u = p.dir > 0 ? p.t : 1 - p.t;
        const x1 = px[e.a], y1 = py[e.a], x2 = px[e.b], y2 = py[e.b];
        const x = x1 + (x2 - x1) * u;
        const y = y1 + (y2 - y1) * u;
        const uTail = Math.max(0, Math.min(1, u - p.dir * 0.08));

        ctx.strokeStyle = "rgba(124, 169, 130, 0.16)";
        ctx.beginPath();
        ctx.moveTo(x1 + (x2 - x1) * uTail, y1 + (y2 - y1) * uTail);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = "rgba(124, 169, 130, 0.14)";
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, TAU);
        ctx.fill();

        ctx.fillStyle = "#7ca982";
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, TAU);
        ctx.fill();
      }

      for (let i = 1; i < NODE_COUNT; i++) {
        const n = nodes[i];
        if (n.olive && n.z >= 1.0) {
          ctx.strokeStyle = "rgba(124, 169, 130, 0.16)";
          ctx.beginPath();
          ctx.arc(px[i], py[i], 5.5, 0, TAU);
          ctx.stroke();
        }
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(px[i], py[i], n.radius, 0, TAU);
        ctx.fill();
      }

      const mx = px[0], my = py[0];
      ctx.fillStyle = "rgba(255, 40, 0, 0.14)";
      ctx.beginPath();
      ctx.arc(mx, my, 11, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 40, 0, 0.28)";
      ctx.beginPath();
      ctx.arc(mx, my, 7 + Math.sin(elapsed * 1.8) * 2.2, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = "#ff2800";
      ctx.beginPath();
      ctx.arc(mx, my, nodes[0].radius, 0, TAU);
      ctx.fill();
    }

    function frame(now) {
      rafId = 0;
      if (disposed || !visible || document.hidden || reduced || w <= 0 || h <= 0 || !ctx) {
        lastTs = 0;
        return;
      }
      const dt = lastTs ? Math.min(Math.max((now - lastTs) / 1000, 0), 0.05) : 0.016;
      lastTs = now;
      draw(dt);
      rafId = window.requestAnimationFrame(frame);
    }

    function syncLoop() {
      if (!disposed && visible && !document.hidden && !reduced && w > 0 && h > 0) {
        if (!ensureBackingStore()) return;
        if (!rafId) {
          lastTs = 0;
          rafId = window.requestAnimationFrame(frame);
        }
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        lastTs = 0;
      }
    }

    let scrollRaf = 0;

    function refreshRect() {
      if (disposed || !visible || reduced || scrollRaf) return;
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = 0;
        if (!disposed && visible && !reduced) hostRect = host.getBoundingClientRect();
      });
    }

    function measure() {
      const rect = host.getBoundingClientRect();
      hostRect = rect;
      if (rect.width <= 0 || rect.height <= 0) {
        w = 0;
        h = 0;
        syncLoop();
        return;
      }
      w = rect.width;
      h = rect.height;
      if (!reduced) ensureBackingStore();
      syncLoop();
    }

    function onPointerMove(e) {
      if (!hostRect || hostRect.width <= 0 || hostRect.height <= 0) return;
      const nx = (e.clientX - hostRect.left) / hostRect.width - 0.5;
      const ny = (e.clientY - hostRect.top) / hostRect.height - 0.5;
      ptrTargetX = Math.max(-1, Math.min(1, nx * 2));
      ptrTargetY = Math.max(-1, Math.min(1, ny * 2));
    }

    function onPointerLeave() {
      ptrTargetX = 0;
      ptrTargetY = 0;
    }

    function onVisibility() {
      syncLoop();
    }

    function onReduceChange(e) {
      reduced = Boolean(e ? e.matches : mqReduce && mqReduce.matches);
      if (reduced) {
        syncLoop();
        if (ctx) {
          canvas.width = 0;
          canvas.height = 0;
          ctx = null;
        }
      } else {
        measure();
      }
    }

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(host);
    } else {
      window.addEventListener("resize", measure, { passive: true });
    }

    let io = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) visible = Boolean(entry.isIntersecting);
          syncLoop();
        },
        { threshold: 0 }
      );
      io.observe(host);
    }

    if (finePointer) {
      host.addEventListener("pointermove", onPointerMove, { passive: true });
      host.addEventListener("pointerleave", onPointerLeave, { passive: true });
      window.addEventListener("scroll", refreshRect, { passive: true });
      if (ro) window.addEventListener("resize", refreshRect, { passive: true });
    }

    document.addEventListener("visibilitychange", onVisibility);
    const unwatchReduce = watchMedia(mqReduce, onReduceChange);

    function teardown() {
      disposed = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (scrollRaf) {
        window.cancelAnimationFrame(scrollRaf);
        scrollRaf = 0;
      }
      lastTs = 0;
      if (ctx) {
        canvas.width = 0;
        canvas.height = 0;
        ctx = null;
      }
      const hadRo = Boolean(ro);
      if (ro) {
        ro.disconnect();
        ro = null;
      } else {
        window.removeEventListener("resize", measure);
      }
      if (io) {
        io.disconnect();
        io = null;
      }
      if (finePointer) {
        host.removeEventListener("pointermove", onPointerMove);
        host.removeEventListener("pointerleave", onPointerLeave);
        window.removeEventListener("scroll", refreshRect);
        if (hadRo) window.removeEventListener("resize", refreshRect);
      }
      document.removeEventListener("visibilitychange", onVisibility);
      unwatchReduce();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    }

    function onPageHide(e) {
      if (e && e.persisted) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (scrollRaf) {
          window.cancelAnimationFrame(scrollRaf);
          scrollRaf = 0;
        }
        lastTs = 0;
        return;
      }
      teardown();
    }

    function onPageShow(e) {
      if (e && e.persisted && !disposed) {
        measure();
      }
    }

    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    measure();
  }

  function initCinemaStage() {
    const stage = document.querySelector(".cinema-stage");
    if (!stage) return;
    const video = stage.querySelector("video");
    const controls =
      stage.querySelector("[data-cinema-controls]") ||
      document.querySelector("[data-cinema-controls]");
    if (!video || !controls) return;

    controls.hidden = false;

    const mqReduce = window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    let reduced = Boolean(mqReduce && mqReduce.matches);
    let inView = false;

    function syncPlay() {
      if (inView && !reduced && !document.hidden) {
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } else {
        video.pause();
      }
    }

    if (reduced) video.pause();

    const buttons = Array.from(controls.querySelectorAll("[data-cinema-scene]"));

    function onControlClick(e) {
      const btn =
        e.target && typeof e.target.closest === "function"
          ? e.target.closest("[data-cinema-scene]")
          : null;
      if (!btn || !controls.contains(btn)) return;
      if (btn.getAttribute("aria-pressed") === "true") return;

      const poster = btn.dataset.videoPoster;
      const webm = btn.dataset.videoWebm;
      const mp4 = btn.dataset.videoMp4;
      const alt = btn.dataset.videoAlt;

      if (!isSafeMedia(mp4)) return;

      for (const sibling of buttons) {
        sibling.setAttribute("aria-pressed", sibling === btn ? "true" : "false");
      }
      if (isSafeMedia(poster)) video.poster = poster;
      else video.removeAttribute("poster");
      if (alt) video.setAttribute("aria-label", alt);

      const sources = [];
      if (isSafeMedia(webm)) {
        const srcWebm = document.createElement("source");
        srcWebm.src = webm;
        srcWebm.type = "video/webm";
        sources.push(srcWebm);
      }
      const srcMp4 = document.createElement("source");
      srcMp4.src = mp4;
      srcMp4.type = "video/mp4";
      sources.push(srcMp4);

      video.replaceChildren(...sources);
      video.pause();
      video.load();
      syncPlay();
    }

    function onVisibility() {
      syncPlay();
    }

    function onReduceChange(e) {
      reduced = Boolean(e ? e.matches : mqReduce && mqReduce.matches);
      syncPlay();
    }

    controls.addEventListener("click", onControlClick);
    document.addEventListener("visibilitychange", onVisibility);
    const unwatchReduce = watchMedia(mqReduce, onReduceChange);

    let io = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) inView = Boolean(entry.isIntersecting);
          syncPlay();
        },
        { threshold: 0.2 }
      );
      io.observe(stage);
    } else {
      inView = true;
      syncPlay();
    }

    function teardown() {
      if (io) {
        io.disconnect();
        io = null;
      }
      controls.removeEventListener("click", onControlClick);
      document.removeEventListener("visibilitychange", onVisibility);
      unwatchReduce();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      video.pause();
    }

    function onPageHide(e) {
      if (e && e.persisted) {
        video.pause();
        return;
      }
      teardown();
    }

    function onPageShow(e) {
      if (e && e.persisted) syncPlay();
    }

    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
  }

  initTopologyCanvas();
  initCinemaStage();
})();
