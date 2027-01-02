// 100% CSP Level 3 compliant: zero inline style mutations (uses Constructable Stylesheets)
const stage = document.querySelector("#casa-viewer");
const model = document.querySelector("#casa-model");

if (stage && model) {
  const rotateButton = stage.querySelector("[data-action='rotate']");
  const infoButton = stage.querySelector("[data-action='info']");
  const contextButton = stage.querySelector("[data-action='context']");
  const hotspotsButton = stage.querySelector("[data-action='hotspots']");
  const fullscreenButton = stage.querySelector("[data-action='fullscreen']");
  const infoPanel = stage.querySelector("#casa-info");
  const fallbackEl = stage.querySelector("#casa-fallback");
  const glassMaterial = (material) => material.name === "Mat_Vidrio";
  const NEIGHBOR_NODE_NAME = "Entorno_Vecinos";
  const NEIGHBOR_MATERIAL_NAME = "Mat_Vecino_Contexto";
  let contextVisible = true;
  let hotspotsVisible = true;

  const setPressed = (button, pressed) => {
    button.setAttribute("aria-pressed", String(pressed));
  };

  const setNeighborsVisible = (visible) => {
    // 1) Toggle real Three.js object visibility on Entorno_Vecinos if scene symbol is accessible
    try {
      const sceneSymbol = Object.getOwnPropertySymbols(model).find(
        (sym) => sym.description === "scene"
      );
      const scene = sceneSymbol ? model[sceneSymbol] : null;
      if (scene && typeof scene.traverse === "function") {
        scene.traverse((obj) => {
          if (obj.name === NEIGHBOR_NODE_NAME) {
            obj.visible = visible;
          }
        });
      }
    } catch {
      // Ignore private API access failures and rely on material alpha fallback below
    }

    // 2) Public-API material alpha fallback
    const materials = model.model?.materials;
    if (!materials) {
      return;
    }
    for (const material of materials) {
      if (material.name === NEIGHBOR_MATERIAL_NAME) {
        material.pbrMetallicRoughness.setBaseColorFactor(
          visible
            ? [0.62396, 0.5972, 0.54572, 0.3]
            : [0.62396, 0.5972, 0.54572, 0.0]
        );
      }
    }
  };

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    model.removeAttribute("auto-rotate");
    rotateButton?.classList.remove("active");
    if (rotateButton) {
      rotateButton.setAttribute("aria-pressed", "false");
    }
  }

  const setGroupSelection = (buttons, selected) => {
    for (const button of buttons) {
      const active = button === selected;
      button.classList.toggle("active", active);
      setPressed(button, active);
    }
  };

  rotateButton?.addEventListener("click", () => {
    const rotating = model.hasAttribute("auto-rotate");
    if (rotating) {
      model.removeAttribute("auto-rotate");
    } else {
      model.setAttribute("auto-rotate", "");
    }
    rotateButton.classList.toggle("active", !rotating);
    setPressed(rotateButton, !rotating);
  });

  infoButton?.addEventListener("click", () => {
    const open = infoButton.getAttribute("aria-expanded") !== "true";
    infoButton.setAttribute("aria-expanded", String(open));
    infoButton.classList.toggle("active", open);
    infoPanel.hidden = !open;
  });

  hotspotsButton?.addEventListener("click", () => {
    hotspotsVisible = !hotspotsVisible;
    stage.classList.toggle("hotspots-hidden", !hotspotsVisible);
    hotspotsButton.classList.toggle("active", hotspotsVisible);
    setPressed(hotspotsButton, hotspotsVisible);
  });

  const hotspots = [...stage.querySelectorAll(".lab-hotspot")];
  for (const hotspot of hotspots) {
    hotspot.addEventListener("click", () => {
      for (const other of hotspots) {
        other.classList.toggle("active", other === hotspot);
      }
      if (hotspot.dataset.orbit) {
        model.cameraOrbit = hotspot.dataset.orbit;
      }
      if (hotspot.dataset.target) {
        model.cameraTarget = hotspot.dataset.target;
      }
      model.jumpCameraToGoal?.();
    });
  }

  if (fullscreenButton) {
    if (!stage.requestFullscreen) {
      fullscreenButton.hidden = true;
    } else {
      const syncFullscreenState = () => {
        const isFull = document.fullscreenElement === stage;
        fullscreenButton.classList.toggle("active", isFull);
        setPressed(fullscreenButton, isFull);
      };

      fullscreenButton.addEventListener("click", () => {
        if (document.fullscreenElement === stage) {
          document.exitFullscreen?.().catch(() => {});
        } else {
          stage.requestFullscreen().catch(() => {});
        }
      });

      document.addEventListener("fullscreenchange", syncFullscreenState);
    }
  }

  const cameraButtons = [...stage.querySelectorAll(".lab-pill[data-orbit]")];
  for (const button of cameraButtons) {
    button.addEventListener("click", () => {
      setGroupSelection(cameraButtons, button);
      model.cameraOrbit = button.dataset.orbit;
      model.cameraTarget = button.dataset.target;
      model.jumpCameraToGoal?.();
    });
  }

  const moodButtons = [...stage.querySelectorAll("[data-mood]")];
  const applyMood = (mood) => {
    stage.dataset.mood = mood;
    model.exposure = mood === "day" ? 1.15 : mood === "dusk" ? 0.88 : 0.42;
    model.shadowIntensity = mood === "night" ? 1.25 : mood === "dusk" ? 1.05 : 0.85;

    const materials = model.model?.materials;
    if (!materials) {
      return;
    }

    for (const material of materials) {
      if (glassMaterial(material)) {
        const emissive = mood === "night"
          ? [1.0, 0.56, 0.20]
          : mood === "dusk"
            ? [0.85, 0.44, 0.14]
            : [0.0, 0.0, 0.0];
        const base = mood === "night"
          ? [1.0, 0.72, 0.36, 0.78]
          : mood === "dusk"
            ? [0.95, 0.78, 0.55, 0.52]
            : [0.61, 0.78, 0.88, 0.34];
        material.setEmissiveFactor(emissive);
        material.pbrMetallicRoughness.setBaseColorFactor(base);
      } else if (material.name === "Mat_Piso_Local" || material.name === "Mat_Contador_Caratula") {
        const emissive = mood === "night"
          ? [0.45, 0.32, 0.15]
          : mood === "dusk"
            ? [0.16, 0.11, 0.05]
            : [0.0, 0.0, 0.0];
        material.setEmissiveFactor(emissive);
      }
    }

    setNeighborsVisible(contextVisible);
  };

  contextButton?.addEventListener("click", () => {
    contextVisible = !contextVisible;
    setNeighborsVisible(contextVisible);
    contextButton.classList.toggle("active", contextVisible);
    setPressed(contextButton, contextVisible);
  });

  for (const button of moodButtons) {
    button.addEventListener("click", () => {
      setGroupSelection(moodButtons, button);
      applyMood(button.dataset.mood);
    });
  }

  model.addEventListener("load", () => {
    if (fallbackEl) {
      fallbackEl.hidden = true;
    }
    for (const button of cameraButtons) {
      if (button.classList.contains("active")) {
        model.cameraOrbit = button.dataset.orbit;
        model.cameraTarget = button.dataset.target;
        model.jumpCameraToGoal?.();
      }
    }
    const activeMood = stage.querySelector("[data-mood].active");
    applyMood(activeMood?.dataset.mood ?? "dusk");
  });

  model.addEventListener("error", () => {
    if (fallbackEl) {
      fallbackEl.hidden = false;
    }
  });
}

// Before / After Day <-> Blue-Hour Slider (Constructable Stylesheet — zero inline styles)
const compares = [...document.querySelectorAll(".ba-compare")];
if (compares.length > 0 && "adoptedStyleSheets" in document) {
  const splitSheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, splitSheet];
  const splits = new Map();

  const syncSplitRules = () => {
    const rules = [];
    for (const [id, value] of splits.entries()) {
      rules.push(`.ba-compare[data-ba-id="${id}"] { --ba-split: ${value}%; }`);
    }
    splitSheet.replaceSync(rules.join("\n"));
  };

  compares.forEach((compare, index) => {
    const id = compare.dataset.baId || `ba-${index + 1}`;
    compare.dataset.baId = id;

    const range = compare.querySelector(".ba-range");
    const baseImg = compare.querySelector(".ba-img-base");
    const overlayImg = compare.querySelector(".ba-img-overlay");
    const leftLabel = compare.querySelector(".ba-label-left");
    const rightLabel = compare.querySelector(".ba-label-right");
    const pairButtons = [...compare.querySelectorAll(".ba-pair-btn")];

    const initialValue = range ? Number(range.value) || 50 : 50;
    splits.set(id, initialValue);

    range?.addEventListener("input", () => {
      splits.set(id, Number(range.value));
      syncSplitRules();
    });

    for (const btn of pairButtons) {
      btn.addEventListener("click", () => {
        for (const other of pairButtons) {
          const active = other === btn;
          other.classList.toggle("active", active);
          other.setAttribute("aria-pressed", String(active));
        }

        if (baseImg && btn.dataset.baNight) {
          baseImg.src = btn.dataset.baNight;
          baseImg.alt = btn.dataset.baNightAlt || "";
        }
        if (overlayImg && btn.dataset.baDay) {
          overlayImg.src = btn.dataset.baDay;
          overlayImg.alt = btn.dataset.baDayAlt || "";
        }
        if (leftLabel && btn.dataset.baLabelLeft) {
          leftLabel.textContent = btn.dataset.baLabelLeft;
        }
        if (rightLabel && btn.dataset.baLabelRight) {
          rightLabel.textContent = btn.dataset.baLabelRight;
        }
      });
    }
  });

  syncSplitRules();
}

// Native Lightbox <dialog> Controller
const lightbox = document.querySelector("#lab-lightbox");
const triggers = [...document.querySelectorAll(".lab-zoom-trigger")];

if (lightbox && triggers.length > 0 && typeof lightbox.showModal === "function") {
  const imgEl = lightbox.querySelector("#lightbox-img");
  const titleEl = lightbox.querySelector("#lightbox-title");
  const metaEl = lightbox.querySelector("#lightbox-meta");
  const captionEl = lightbox.querySelector("#lightbox-caption");
  const counterEl = lightbox.querySelector("#lightbox-counter");
  const prevBtn = lightbox.querySelector("[data-lightbox-action='prev']");
  const nextBtn = lightbox.querySelector("[data-lightbox-action='next']");
  const closeBtn = lightbox.querySelector("[data-lightbox-action='close']");

  let currentIndex = 0;
  let lastTrigger = null;

  const renderSlide = (index) => {
    const total = triggers.length;
    currentIndex = (index + total) % total;
    const trigger = triggers[currentIndex];
    const thumb = trigger.querySelector("img");

    if (imgEl) {
      imgEl.src = trigger.dataset.lightboxSrc || thumb?.src || "";
      imgEl.alt = thumb?.alt || trigger.dataset.lightboxTitle || "";
    }
    if (titleEl) {
      titleEl.textContent = trigger.dataset.lightboxTitle || "";
    }
    if (metaEl) {
      metaEl.textContent = trigger.dataset.lightboxMeta || "";
    }
    if (captionEl) {
      captionEl.textContent = trigger.dataset.lightboxCaption || "";
    }
    if (counterEl) {
      counterEl.textContent = `${currentIndex + 1} / ${total}`;
    }
  };

  triggers.forEach((trigger, index) => {
    trigger.addEventListener("click", () => {
      lastTrigger = trigger;
      renderSlide(index);
      lightbox.showModal();
    });
  });

  prevBtn?.addEventListener("click", () => renderSlide(currentIndex - 1));
  nextBtn?.addEventListener("click", () => renderSlide(currentIndex + 1));
  closeBtn?.addEventListener("click", () => lightbox.close());

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      lightbox.close();
    }
  });

  lightbox.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      renderSlide(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      renderSlide(currentIndex + 1);
    }
  });

  lightbox.addEventListener("close", () => {
    lastTrigger?.focus();
  });
}

// Reduced-motion guard for lab autoplay videos
if (typeof window.matchMedia === "function") {
  const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

  const pauseLabVideos = (selector) => {
    for (const v of document.querySelectorAll(selector)) {
      v.removeAttribute("autoplay");
      v.pause();
    }
  };

  if (reducedMotionMq.matches) {
    pauseLabVideos(".brief-diagram video[autoplay]");
  }

  const onReducedMotionChange = (event) => {
    if (event ? event.matches : reducedMotionMq.matches) {
      pauseLabVideos(".brief-diagram video");
    }
  };

  if (typeof reducedMotionMq.addEventListener === "function") {
    reducedMotionMq.addEventListener("change", onReducedMotionChange);
  } else if (typeof reducedMotionMq.addListener === "function") {
    reducedMotionMq.addListener(onReducedMotionChange);
  }
}
