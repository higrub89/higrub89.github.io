(() => {
  if (typeof HTMLDialogElement === "undefined") return;

  const isEs = (document.documentElement.lang || "").toLowerCase().startsWith("es");
  const triggers = document.querySelectorAll("[data-cmdk-trigger]");

  const labels = isEs
    ? {
        title: "Paleta de comandos",
        placeholder: "Ir a ruta, brief, laboratorio o copiar curl...",
        empty: "Sin coincidencias",
        hint: "↑↓ NAVEGAR · ↵ EJECUTAR · ESC CERRAR",
        copied: (cmd) => `Copiado: ${cmd}`,
        copyFail: "Portapapeles no disponible",
      }
    : {
        title: "Command palette",
        placeholder: "Jump to route, brief, lab, or copy curl...",
        empty: "No matches",
        hint: "↑↓ NAVIGATE · ↵ RUN · ESC CLOSE",
        copied: (cmd) => `Copied: ${cmd}`,
        copyFail: "Clipboard unavailable",
      };

  const prefix = isEs ? "" : "/en";
  const projPrefix = isEs ? "/proyectos" : "/en/projects";

  const commands = [
    { label: isEs ? "Inicio · Sistemas" : "Home · Systems", meta: isEs ? "RUTA" : "ROUTE", href: `${prefix}/` },
    { label: isEs ? "Espacios 3D & Lab" : "3D Spaces & Lab", meta: "LAB", href: `${prefix}/lab/` },
    { label: "Casa Cali 3D WebGL", meta: "WEBGL", href: `${prefix}/lab/casa-cali/` },
    { label: "Blueprint · Python/Blender", meta: "LAB", href: `${prefix}/lab/blueprint/` },
    { label: "AEGIS CAN-FD Rust WASM", meta: "WASM", href: `${prefix}/lab/wasm-can/` },
    { label: isEs ? "Notas de Ingeniería (Vault)" : "Engineering Notes (Vault)", meta: "0-JS", href: `${prefix}/notes/` },
    { label: isEs ? "Herramientas de Sistemas" : "Systems Workbench", meta: "TOOLS", href: `${prefix}/tools/` },
    { label: isEs ? "Estado del Edge (24h KV)" : "Edge Status (24h KV)", meta: "STATUS", href: `${prefix}/status/` },
    { label: isEs ? "Currículum Web (A4)" : "Web Resume (A4)", meta: "0-JS", href: `${prefix}/resume/` },
    { label: "CV (PDF · R2 CDN)", meta: "PDF", href: "/cv" },
    { label: "Webserv · C++98 HTTP/1.1", meta: "BRIEF", href: `${projPrefix}/webserv/` },
    { label: "Inception · Docker & TLS", meta: "BRIEF", href: `${projPrefix}/inception/` },
    { label: "Minishell · POSIX C AST", meta: "BRIEF", href: `${projPrefix}/minishell/` },
    { label: "Philosophers · Pthreads", meta: "BRIEF", href: `${projPrefix}/philosophers/` },
    { label: "AEGIS · Critical Systems", meta: "BRIEF", href: `${projPrefix}/aegis/` },
    { label: "CCTG · CAN Gateway", meta: "BRIEF", href: `${projPrefix}/cctg/` },
    {
      label: isEs ? "Cambiar idioma a English (EN)" : "Switch language to Español (ES)",
      meta: "LANG",
      href: isEs ? "/en/" : "/",
    },
    { label: "curl https://rubenhiguita.dev", meta: "COPY", copy: "curl https://rubenhiguita.dev" },
    {
      label: 'curl -H "Accept: application/json" https://rubenhiguita.dev',
      meta: "COPY",
      copy: 'curl -H "Accept: application/json" https://rubenhiguita.dev',
    },
  ];

  const dialog = document.createElement("dialog");
  if (typeof dialog.showModal !== "function") return;

  dialog.id = "cmdk-dialog";
  dialog.className = "cmdk-dialog";
  dialog.setAttribute("aria-label", labels.title);

  const frame = document.createElement("div");
  frame.className = "cmdk-frame";

  const head = document.createElement("div");
  head.className = "cmdk-head";

  const input = document.createElement("input");
  input.type = "search";
  input.className = "cmdk-input";
  input.placeholder = labels.placeholder;
  input.setAttribute("aria-label", labels.placeholder);
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", "cmdk-list");
  input.setAttribute("aria-autocomplete", "list");

  const escBtn = document.createElement("button");
  escBtn.type = "button";
  escBtn.className = "cmdk-esc";
  escBtn.textContent = "ESC";

  head.append(input, escBtn);

  const list = document.createElement("ul");
  list.id = "cmdk-list";
  list.className = "cmdk-list";
  list.setAttribute("role", "listbox");

  const foot = document.createElement("div");
  foot.className = "cmdk-foot";

  const hintSpan = document.createElement("span");
  hintSpan.textContent = labels.hint;

  const statusSpan = document.createElement("span");
  statusSpan.setAttribute("aria-live", "polite");

  foot.append(hintSpan, statusSpan);
  frame.append(head, list, foot);
  dialog.append(frame);
  document.body.append(dialog);

  let filtered = commands.slice();
  let activeIndex = 0;
  let lastFocus = null;

  const setExpanded = (val) => {
    triggers.forEach((btn) => btn.setAttribute("aria-expanded", val ? "true" : "false"));
  };

  const execute = (item) => {
    if (!item) return;
    if (
      item.href &&
      item.href.startsWith("/") &&
      !item.href.startsWith("//") &&
      !item.href.startsWith("/\\")
    ) {
      const target = new URL(item.href, window.location.origin);
      if (target.origin !== window.location.origin) return;
      dialog.close();
      window.location.assign(target.pathname + target.search + target.hash);
      return;
    }
    if (item.copy) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard
          .writeText(item.copy)
          .then(() => {
            statusSpan.textContent = labels.copied(item.copy);
          })
          .catch(() => {
            statusSpan.textContent = labels.copyFail;
          });
      } else {
        statusSpan.textContent = labels.copyFail;
      }
    }
  };

  const renderList = () => {
    const nodes = [];
    if (!filtered.length) {
      const li = document.createElement("li");
      li.className = "cmdk-empty";
      li.textContent = labels.empty;
      nodes.push(li);
      input.removeAttribute("aria-activedescendant");
    } else {
      filtered.forEach((item, idx) => {
        const li = document.createElement("li");
        li.setAttribute("role", "presentation");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.id = `cmdk-opt-${idx}`;
        btn.className = "cmdk-item";
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", idx === activeIndex ? "true" : "false");

        const labelEl = document.createElement("span");
        labelEl.textContent = item.label;

        const metaEl = document.createElement("span");
        metaEl.className = "cmdk-item-meta";
        metaEl.textContent = item.meta;

        btn.append(labelEl, metaEl);
        btn.addEventListener("mouseenter", () => {
          activeIndex = idx;
          updateSelection();
        });
        btn.addEventListener("click", () => execute(item));

        li.append(btn);
        nodes.push(li);
      });
      input.setAttribute("aria-activedescendant", `cmdk-opt-${activeIndex}`);
    }
    list.replaceChildren(...nodes);
    statusSpan.textContent = `${filtered.length}/${commands.length}`;
  };

  const updateSelection = () => {
    const opts = list.querySelectorAll('[role="option"]');
    opts.forEach((el, idx) => {
      const selected = idx === activeIndex;
      el.setAttribute("aria-selected", selected ? "true" : "false");
      if (selected) {
        input.setAttribute("aria-activedescendant", el.id);
        el.scrollIntoView({ block: "nearest" });
      }
    });
  };

  const filterCommands = (query) => {
    const q = query.trim().toLowerCase();
    filtered = q
      ? commands.filter(
          (c) => c.label.toLowerCase().includes(q) || c.meta.toLowerCase().includes(q)
        )
      : commands.slice();
    activeIndex = 0;
    renderList();
  };

  const openPalette = () => {
    if (dialog.open) return;
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    input.value = "";
    filterCommands("");
    dialog.showModal();
    setExpanded(true);
    input.focus();
  };

  triggers.forEach((btn) => {
    btn.hidden = false;
    btn.addEventListener("click", openPalette);
  });

  escBtn.addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    setExpanded(false);
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
    lastFocus = null;
  });

  input.addEventListener("input", () => filterCommands(input.value));

  input.addEventListener("keydown", (e) => {
    if (!filtered.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % filtered.length;
      updateSelection();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
      updateSelection();
    } else if (e.key === "Home") {
      e.preventDefault();
      activeIndex = 0;
      updateSelection();
    } else if (e.key === "End") {
      e.preventDefault();
      activeIndex = filtered.length - 1;
      updateSelection();
    } else if (e.key === "Enter") {
      e.preventDefault();
      execute(filtered[activeIndex]);
    }
  });

  const isEditable = (target) => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
  };

  document.addEventListener("keydown", (e) => {
    if (e.isComposing || e.repeat || e.altKey || e.shiftKey) return;
    const isMetaK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
    const isSlash = !e.metaKey && !e.ctrlKey && e.key === "/";

    if (isMetaK && !isEditable(e.target)) {
      e.preventDefault();
      if (dialog.open) dialog.close();
      else openPalette();
    } else if (isSlash && !dialog.open && !isEditable(e.target)) {
      e.preventDefault();
      openPalette();
    }
  });
})();
