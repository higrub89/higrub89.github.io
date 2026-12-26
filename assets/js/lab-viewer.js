const stage = document.querySelector("#casa-viewer");
const model = document.querySelector("#casa-model");

if (stage && model) {
  const rotateButton = stage.querySelector("[data-action='rotate']");
  const infoButton = stage.querySelector("[data-action='info']");
  const contextButton = stage.querySelector("[data-action='context']");
  const infoPanel = stage.querySelector("#casa-info");
  const fallbackEl = stage.querySelector("#casa-fallback");
  const glassMaterial = (material) => material.name === "Mat_Vidrio";
  const NEIGHBOR_NODE_NAME = "Entorno_Vecinos";
  const NEIGHBOR_MATERIAL_NAME = "Mat_Vecino_Contexto";
  let contextVisible = true;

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

  const cameraButtons = [...stage.querySelectorAll("[data-orbit]")];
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
