// KOKO OS — Self-Contained 3D Depth-Aware Autonomous 3-Eye Avatar Orb
// Reliable persistence (localStorage), customizable name, exact 3-eye triangle geometry
// (left -25°, right +25°, center top 0°), distortion-free uniform perspective scaling,
// and clean whole-body depth occlusion behind 360° room objects (no half-body fade).
(function () {
  const PI = Math.PI;
  const TWO_PI = Math.PI * 2;
  const STORAGE_KEY = "koko_avatar_cfg_v2";

  const SHAPE_POOL = ["blob", "sparkle", "orb", "squircle", "star", "gem", "cloud", "clover", "hex", "ghost"];
  const SHAPE_LABELS = {
    blob: "Blob",
    sparkle: "Sparkle",
    orb: "Orbe",
    squircle: "Squircle",
    star: "Estrella",
    gem: "Gema",
    cloud: "Nube",
    clover: "Trébol",
    hex: "Hex",
    ghost: "Fantasma"
  };

  const COLOR_PRESETS = [
    { name: "Acid Lime", hex: "#d4f65b" },
    { name: "Mint", hex: "#8be6d5" },
    { name: "Electric", hex: "#7c9eff" },
    { name: "Coral", hex: "#ff6b6b" },
    { name: "Amber", hex: "#ffd166" },
    { name: "Pink", hex: "#f472b6" },
    { name: "White", hex: "#f4f6f8" }
  ];

  const MOOD_POOL = [
    { id: "idle", label: "Relax" },
    { id: "happy", label: "Feliz" },
    { id: "searching", label: "Explorando" },
    { id: "listening", label: "Atento" },
    { id: "thinking", label: "Curioso" },
    { id: "sleepy", label: "Sueño" }
  ];

  // Curated 3D loft exploration waypoints (u, v in 4:1 panorama)
  const LOFT_WAYPOINTS = [
    { name: "center-near", u: 0.50, v: 0.51, rMin: 0.82, rMax: 1.12, behindOk: false },
    { name: "loft-bed-high", u: 0.495, v: 0.35, rMin: 1.35, rMax: 2.10, behindOk: false },
    { name: "posters-wall", u: 0.442, v: 0.52, rMin: 1.25, rMax: 1.92, behindOk: false },
    { name: "behind-sofa", u: 0.610, v: 0.64, rMin: 1.35, rMax: 1.95, behindOk: true },
    { name: "tv-pass-near", u: 0.650, v: 0.54, rMin: 0.84, rMax: 1.18, behindOk: false },
    { name: "eight-ball-deep", u: 0.760, v: 0.64, rMin: 1.32, rMax: 1.90, behindOk: true },
    { name: "right-window", u: 0.855, v: 0.46, rMin: 1.40, rMax: 2.20, behindOk: false },
    { name: "desk-pc-near", u: 0.212, v: 0.55, rMin: 0.82, rMax: 1.15, behindOk: false },
    { name: "behind-rack", u: 0.288, v: 0.52, rMin: 1.35, rMax: 2.02, behindOk: true },
    { name: "globe-lamps", u: 0.415, v: 0.56, rMin: 1.12, rMax: 1.62, behindOk: false },
    { name: "left-window", u: 0.060, v: 0.48, rMin: 1.40, rMax: 2.15, behindOk: false }
  ];

  // Exact 3-eye triangle layout requested: two points at the bottom,
  // left eye rotated -25°, right eye rotated +25°, third eye centered at top.
  function getEyeLayout(eyeCount) {
    if (eyeCount === 2) {
      return [
        { x: -22, y: -2, w: 16, h: 25, rot: 0, shape: "pill" },
        { x: 22, y: -2, w: 16, h: 25, rot: 0, shape: "pill" }
      ];
    }
    return [
      { x: -25, y: 10, w: 15, h: 23, rot: -25, shape: "pill" },
      { x: 25, y: 10, w: 15, h: 23, rot: 25, shape: "pill" },
      { x: 0, y: -24, w: 17, h: 22, rot: 0, shape: "oval" }
    ];
  }

  function getBodyPath(shapeId) {
    switch (shapeId) {
      case "orb":
        return "M 0,-84 A 84,84 0 1,0 0,84 A 84,84 0 1,0 0,-84 Z";
      case "squircle":
        return "M 0,-84 C 66,-84 84,-66 84,0 C 84,66 66,84 0,84 C -66,84 -84,66 -84,0 C -84,-66 -66,-84 0,-84 Z";
      case "sparkle":
        return "M 0,-96 C 12,-34 34,-12 96,0 C 34,12 12,34 0,96 C -12,34 -34,12 -96,0 C -34,-12 -12,-34 0,-96 Z";
      case "star": {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const a = -PI / 2 + (i * PI) / 5;
          const r = i % 2 === 0 ? 92 : 48;
          pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
        }
        return `M ${pts.join(" L ")} Z`;
      }
      case "gem":
        return "M 0,-92 L 74,-34 L 58,64 L 0,92 L -58,64 L -74,-34 Z";
      case "hex": {
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = -PI / 2 + (i * PI) / 3;
          pts.push(`${(Math.cos(a) * 86).toFixed(1)},${(Math.sin(a) * 86).toFixed(1)}`);
        }
        return `M ${pts.join(" L ")} Z`;
      }
      case "cloud":
        return "M -46,66 C -80,66 -96,42 -88,16 C -96,-14 -72,-44 -42,-42 C -32,-76 16,-84 42,-54 C 74,-58 96,-30 88,4 C 98,36 76,66 44,66 Z";
      case "clover":
        return "M 0,-36 C 14,-82 68,-74 62,-26 C 84,-10 78,42 36,36 C 48,78 -4,94 -18,52 C -46,88 -90,56 -66,18 C -94,-8 -72,-54 -34,-36 C -32,-80 -4,-84 0,-36 Z";
      case "ghost":
        return "M -72,72 L -72,-10 C -72,-62 -40,-86 0,-86 C 40,-86 72,-62 72,-10 L 72,72 C 56,58 40,80 24,68 C 8,56 -8,80 -24,68 C -40,56 -56,80 -72,72 Z";
      case "blob":
      default:
        return "M 0,-86 C 48,-88 86,-58 84,-6 C 82,46 56,86 4,84 C -48,82 -86,52 -84,-4 C -82,-54 -44,-84 0,-86 Z";
    }
  }

  function getEyePath(shape, w, h) {
    const hw = w / 2;
    const hh = h / 2;
    if (shape === "oval") {
      return `M 0,${-hh} A ${hw},${hh} 0 1,0 0,${hh} A ${hw},${hh} 0 1,0 0,${-hh} Z`;
    }
    const r = Math.min(hw, hh);
    return `M ${-hw + r},${-hh} L ${hw - r},${-hh} A ${r},${r} 0 0,1 ${hw},${-hh + r} L ${hw},${hh - r} A ${r},${r} 0 0,1 ${hw - r},${hh} L ${-hw + r},${hh} A ${r},${r} 0 0,1 ${-hw},${hh - r} L ${-hw},${-hh + r} A ${r},${r} 0 0,1 ${-hw + r},${-hh} Z`;
  }

  // ===== Saved Configuration (Strict Validation + Instant Persistence) =====
  const DEFAULT_CFG = {
    name: "KOKO",
    showName: true,
    shape: "blob",
    color: "#d4f65b",
    eyeCount: 3,
    scale: 1.0,
    speed: 1.0,
    mood: "idle"
  };

  function loadCfg() {
    const merged = { ...DEFAULT_CFG };
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("koko_avatar_cfg");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.name === "string" && parsed.name.trim()) {
          merged.name = parsed.name.trim().slice(0, 20);
        }
        if (typeof parsed.showName === "boolean") merged.showName = parsed.showName;
        if (SHAPE_POOL.includes(parsed.shape)) merged.shape = parsed.shape;
        if (typeof parsed.color === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.color)) {
          merged.color = parsed.color.toLowerCase();
        }
        if (parsed.eyeCount === 2 || parsed.eyeCount === 3) merged.eyeCount = parsed.eyeCount;
        if (typeof parsed.scale === "number" && !Number.isNaN(parsed.scale)) {
          merged.scale = Math.max(0.6, Math.min(1.6, parsed.scale));
        }
        if (typeof parsed.speed === "number" && !Number.isNaN(parsed.speed)) {
          merged.speed = Math.max(0.4, Math.min(1.8, parsed.speed));
        }
        if (MOOD_POOL.some(m => m.id === parsed.mood)) merged.mood = parsed.mood;
      }
    } catch (_) {}
    return merged;
  }

  let cfg = loadCfg();

  function saveCfg() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      localStorage.setItem("koko_avatar_cfg", JSON.stringify(cfg));
      flashSavedBadge();
    } catch (_) {}
  }

  function hexToRgbNorm(hex) {
    const h = (hex || "#d4f65b").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  // ===== DOM Mount =====
  const avatarEl = document.getElementById("koko-avatar");
  const openCustomBtn = document.getElementById("avatar-custom-btn");
  const customizerEl = document.getElementById("avatar-customizer");

  let orbColorRgb = hexToRgbNorm(cfg.color);
  let svgEl = null;
  let nameTagEl = null;
  let bodyPathEl = null;
  let eyeNodes = [];
  let customizerOpen = false;

  // Animation state (stable, zero CSS transform distortion)
  let gazeX = 0, gazeY = 0;
  let targetGazeX = 0, targetGazeY = 0;
  let blinkPhase = 0;
  let blinkAmount = 0;
  let blinkTimer = 3.2;
  let pokeBounce = 0;

  function updateAvatarGlow() {
    if (!avatarEl) return;
    const [r, g, b] = orbColorRgb.map(v => Math.round(v * 255));
    if (svgEl) {
      svgEl.style.filter = `drop-shadow(0 0 12px rgba(${r},${g},${b},0.72)) drop-shadow(0 0 24px rgba(${r},${g},${b},0.34))`;
    }
  }

  function buildAvatarDOM() {
    if (!avatarEl) return;
    const eyes = getEyeLayout(cfg.eyeCount);
    const eyesMarkup = eyes.map((e, idx) => `
      <g class="koko-eye" data-eye-idx="${idx}" transform="translate(${e.x} ${e.y}) rotate(${e.rot})">
        <path d="${getEyePath(e.shape, e.w, e.h)}" fill="#111317" />
        <g class="koko-pupil">
          <circle cx="0" cy="0" r="${(Math.min(e.w, e.h) * 0.22).toFixed(2)}" fill="#ffffff" />
          <circle cx="-1.3" cy="-1.3" r="1.2" fill="#ffffff" opacity="0.92" />
        </g>
      </g>
    `).join("");

    avatarEl.innerHTML = `
      <div class="koko-avatar-name ${cfg.showName ? "" : "hidden"}" id="koko-avatar-name">${escapeHtml(cfg.name)}</div>
      <svg class="koko-avatar-svg" viewBox="-115 -115 230 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path id="koko-body-path" d="${getBodyPath(cfg.shape)}" fill="${cfg.color}" />
        <g id="koko-eyes-group">${eyesMarkup}</g>
      </svg>
    `;

    svgEl = avatarEl.querySelector(".koko-avatar-svg");
    nameTagEl = avatarEl.querySelector("#koko-avatar-name");
    bodyPathEl = avatarEl.querySelector("#koko-body-path");
    eyeNodes = Array.from(avatarEl.querySelectorAll(".koko-eye")).map((g, i) => ({
      el: g,
      pupil: g.querySelector(".koko-pupil"),
      base: eyes[i]
    }));

    updateAvatarGlow();
    updateFaceFrame();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateFaceFrame() {
    if (!eyeNodes.length) return;
    const moodOpen = cfg.mood === "sleepy" ? 0.56 : cfg.mood === "happy" ? 1.06 : 1.0;
    const blinkScale = Math.max(0.08, 1.0 - blinkAmount * 0.92);
    const scaleY = Math.max(0.08, moodOpen * blinkScale);

    for (let i = 0; i < eyeNodes.length; i++) {
      const node = eyeNodes[i];
      const e = node.base;
      node.el.setAttribute("transform", `translate(${e.x} ${e.y}) rotate(${e.rot}) scale(1 ${scaleY.toFixed(3)})`);
      if (node.pupil) {
        const px = gazeX * e.w * 0.19;
        const py = gazeY * e.h * 0.17;
        node.pupil.setAttribute("transform", `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
        node.pupil.style.opacity = scaleY > 0.28 ? "1" : "0";
      }
    }
  }

  buildAvatarDOM();

  // ===== Depth Map Sampler (matches room360.js shader exactly) =====
  let depthData = null;
  let depthW = 0;
  let depthH = 0;

  function getBandHalfLat() {
    const deg = (window.KOKO_DATA && window.KOKO_DATA.assets && window.KOKO_DATA.assets.bandHalfLatDeg) || 45;
    return (deg * PI) / 180;
  }

  function depthToDist(dNorm) {
    const c = Math.max(0.0, Math.min(1.0, dNorm));
    return 1.0 / (0.22 + c * 0.92);
  }

  function setDepthMap(rgbaUint8, w, h) {
    depthData = rgbaUint8;
    depthW = w;
    depthH = h;
  }

  function dirToUv(dx, dy, dz) {
    const halfLat = getBandHalfLat();
    const lon = Math.atan2(dx, -dz);
    const lat = Math.asin(Math.max(-1.0, Math.min(1.0, dy)));
    let u = lon / TWO_PI + 0.5;
    u = u - Math.floor(u);
    const v = Math.max(0.002, Math.min(0.998, 0.5 - lat / (2.0 * halfLat)));
    return [u, v];
  }

  function sampleDepthDist(u, v) {
    if (!depthData || !depthW || !depthH) return 1.55;
    const uu = u - Math.floor(u);
    const vv = Math.max(0.0, Math.min(0.999, v));
    const ix = Math.min(depthW - 1, Math.floor(uu * depthW));
    const iy = Math.min(depthH - 1, Math.floor(vv * depthH));
    const r = depthData[(iy * depthW + ix) * 4] / 255.0;
    return depthToDist(r);
  }

  function uvDistToWorld(u, v, dist) {
    const halfLat = getBandHalfLat();
    const lon = (u - 0.5) * TWO_PI;
    const lat = (0.5 - v) * (2.0 * halfLat);
    const c = Math.cos(lat);
    return [c * Math.sin(lon) * dist, Math.sin(lat) * dist, -c * Math.cos(lon) * dist];
  }

  // ===== Continuous 3D Autonomous Flight State =====
  let wpIdx = 0;
  let pos = uvDistToWorld(0.495, 0.48, 1.15);
  let vel = [0, 0, 0];
  let targetPos = uvDistToWorld(0.61, 0.56, 1.25);
  let pauseTimer = 1.4;
  let smoothTiltZ = 0;
  let isBehindObject = false;
  let wholeBodyAlpha = 1.0;
  let orbIntensity = 0.94;

  function pickNextTarget() {
    let next = (wpIdx + 1 + Math.floor(Math.random() * 3)) % LOFT_WAYPOINTS.length;
    if (next === wpIdx) next = (wpIdx + 1) % LOFT_WAYPOINTS.length;
    wpIdx = next;
    const wp = LOFT_WAYPOINTS[wpIdx];

    const u = wp.u + (Math.random() - 0.5) * 0.04;
    const v = Math.max(0.26, Math.min(0.72, wp.v + (Math.random() - 0.5) * 0.05));
    const sceneDist = sampleDepthDist(u, v);

    let desiredDist = wp.rMin + Math.random() * (wp.rMax - wp.rMin);
    if (wp.behindOk) {
      desiredDist = Math.min(2.35, Math.max(0.88, Math.min(sceneDist + 0.30, desiredDist)));
    } else {
      desiredDist = Math.max(0.76, Math.min(sceneDist - 0.24, desiredDist));
    }
    targetPos = uvDistToWorld(u, v, desiredDist);
  }

  // ===== Customizer Popover =====
  function flashSavedBadge() {
    if (!customizerEl) return;
    const badge = customizerEl.querySelector("#av-saved-badge");
    if (!badge) return;
    badge.classList.add("show");
    clearTimeout(flashSavedBadge._t);
    flashSavedBadge._t = setTimeout(() => badge.classList.remove("show"), 1200);
  }

  function applyColor(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    cfg.color = hex.toLowerCase();
    orbColorRgb = hexToRgbNorm(cfg.color);
    if (bodyPathEl) bodyPathEl.setAttribute("fill", cfg.color);
    updateAvatarGlow();
    saveCfg();
  }

  function applyShape(shape) {
    if (!SHAPE_POOL.includes(shape)) return;
    cfg.shape = shape;
    if (bodyPathEl) bodyPathEl.setAttribute("d", getBodyPath(shape));
    saveCfg();
  }

  function applyEyeCount(cnt) {
    cfg.eyeCount = cnt === 2 ? 2 : 3;
    buildAvatarDOM();
    saveCfg();
  }

  function applyName(name) {
    cfg.name = (name || "").trim().slice(0, 20) || "KOKO";
    if (nameTagEl) nameTagEl.textContent = cfg.name;
    saveCfg();
  }

  function applyMood(moodId) {
    if (!MOOD_POOL.some(m => m.id === moodId)) return;
    cfg.mood = moodId;
    updateFaceFrame();
    saveCfg();
  }

  function triggerPoke() {
    pokeBounce = 1.0;
    blinkPhase = 0.001;
  }

  function renderCustomizer() {
    if (!customizerEl) return;
    customizerEl.innerHTML = `
      <div class="av-cust-head">
        <div>
          <strong>Personalizar Avatar <span id="av-saved-badge" class="av-saved-badge">Guardado</span></strong>
          <span>Nombre, 3 ojos, luz 3D y movimiento</span>
        </div>
        <button class="av-cust-close" id="av-cust-close" type="button" aria-label="Cerrar">×</button>
      </div>

      <div class="av-cust-section">
        <label class="av-cust-label" for="av-name-input">Nombre del avatar</label>
        <div class="av-name-row">
          <input type="text" id="av-name-input" class="av-text-input" maxlength="20" value="${escapeHtml(cfg.name)}" placeholder="Ej: KOKO" />
          <label class="av-inline-check" title="Mostrar nombre sobre el avatar">
            <input type="checkbox" id="av-show-name" ${cfg.showName ? "checked" : ""} />
            <span>Ver</span>
          </label>
        </div>
      </div>

      <div class="av-cust-section">
        <label class="av-cust-label">Ojos</label>
        <div class="av-shape-grid">
          <button class="av-pill-btn ${cfg.eyeCount === 3 ? "active" : ""}" data-av-eyes="3" type="button">3 Ojos (Triángulo ▲)</button>
          <button class="av-pill-btn ${cfg.eyeCount === 2 ? "active" : ""}" data-av-eyes="2" type="button">2 Ojos (Clásico)</button>
        </div>
      </div>

      <div class="av-cust-section">
        <label class="av-cust-label">Forma</label>
        <div class="av-shape-grid">
          ${SHAPE_POOL.map(s => `
            <button class="av-pill-btn ${cfg.shape === s ? "active" : ""}" data-av-shape="${s}" type="button">${SHAPE_LABELS[s]}</button>
          `).join("")}
        </div>
      </div>

      <div class="av-cust-section">
        <label class="av-cust-label">Color del cuerpo y luz 3D</label>
        <div class="av-color-row">
          ${COLOR_PRESETS.map(c => `
            <button class="av-swatch ${cfg.color === c.hex ? "active" : ""}" data-av-color="${c.hex}" style="background:${c.hex}" title="${c.name}" type="button"></button>
          `).join("")}
          <label class="av-color-picker-wrap" title="Elegir cualquier color">
            <input type="color" id="av-color-input" value="${cfg.color}" />
            <span>+</span>
          </label>
        </div>
      </div>

      <div class="av-cust-sliders">
        <div class="av-slider-block">
          <div class="av-slider-head"><span>Tamaño</span><strong id="av-scale-val">${Math.round(cfg.scale * 100)}%</strong></div>
          <input type="range" id="av-scale-range" min="0.6" max="1.6" step="0.05" value="${cfg.scale}" />
        </div>
        <div class="av-slider-block">
          <div class="av-slider-head"><span>Velocidad</span><strong id="av-speed-val">${cfg.speed.toFixed(1)}x</strong></div>
          <input type="range" id="av-speed-range" min="0.4" max="1.8" step="0.1" value="${cfg.speed}" />
        </div>
      </div>

      <div class="av-cust-section">
        <label class="av-cust-label">Expresión</label>
        <div class="av-shape-grid">
          ${MOOD_POOL.map(m => `
            <button class="av-pill-btn ${cfg.mood === m.id ? "active" : ""}" data-av-mood="${m.id}" type="button">${m.label}</button>
          `).join("")}
        </div>
      </div>

      <div class="av-cust-foot">
        <button class="av-action-btn" id="av-poke-btn" type="button">Saludar</button>
        <button class="av-action-btn av-action-primary" id="av-done-btn" type="button">Listo</button>
      </div>
    `;

    customizerEl.querySelector("#av-cust-close").addEventListener("click", () => toggleCustomizer(false));
    customizerEl.querySelector("#av-done-btn").addEventListener("click", () => toggleCustomizer(false));
    customizerEl.querySelector("#av-poke-btn").addEventListener("click", triggerPoke);

    const nameInp = customizerEl.querySelector("#av-name-input");
    nameInp.addEventListener("input", e => applyName(e.target.value));
    const showNameChk = customizerEl.querySelector("#av-show-name");
    showNameChk.addEventListener("change", e => {
      cfg.showName = e.target.checked;
      if (nameTagEl) nameTagEl.classList.toggle("hidden", !cfg.showName);
      saveCfg();
    });

    customizerEl.querySelectorAll("[data-av-eyes]").forEach(btn => {
      btn.addEventListener("click", () => {
        applyEyeCount(parseInt(btn.dataset.avEyes, 10));
        customizerEl.querySelectorAll("[data-av-eyes]").forEach(b => b.classList.toggle("active", b === btn));
      });
    });

    customizerEl.querySelectorAll("[data-av-shape]").forEach(btn => {
      btn.addEventListener("click", () => {
        applyShape(btn.dataset.avShape);
        customizerEl.querySelectorAll("[data-av-shape]").forEach(b => b.classList.toggle("active", b === btn));
      });
    });

    customizerEl.querySelectorAll("[data-av-color]").forEach(btn => {
      btn.addEventListener("click", () => {
        applyColor(btn.dataset.avColor);
        const inp = customizerEl.querySelector("#av-color-input");
        if (inp) inp.value = btn.dataset.avColor;
        customizerEl.querySelectorAll("[data-av-color]").forEach(b => b.classList.toggle("active", b === btn));
      });
    });

    customizerEl.querySelector("#av-color-input").addEventListener("input", e => {
      applyColor(e.target.value);
      customizerEl.querySelectorAll("[data-av-color]").forEach(b => b.classList.remove("active"));
    });

    const scaleRange = customizerEl.querySelector("#av-scale-range");
    const scaleVal = customizerEl.querySelector("#av-scale-val");
    scaleRange.addEventListener("input", e => {
      cfg.scale = parseFloat(e.target.value);
      scaleVal.textContent = `${Math.round(cfg.scale * 100)}%`;
      saveCfg();
    });

    const speedRange = customizerEl.querySelector("#av-speed-range");
    const speedVal = customizerEl.querySelector("#av-speed-val");
    speedRange.addEventListener("input", e => {
      cfg.speed = parseFloat(e.target.value);
      speedVal.textContent = `${cfg.speed.toFixed(1)}x`;
      saveCfg();
    });

    customizerEl.querySelectorAll("[data-av-mood]").forEach(btn => {
      btn.addEventListener("click", () => {
        applyMood(btn.dataset.avMood);
        customizerEl.querySelectorAll("[data-av-mood]").forEach(b => b.classList.toggle("active", b === btn));
      });
    });
  }

  function toggleCustomizer(forceState) {
    customizerOpen = typeof forceState === "boolean" ? forceState : !customizerOpen;
    if (customizerEl) {
      if (customizerOpen) renderCustomizer();
      customizerEl.classList.toggle("hidden", !customizerOpen);
    }
    if (openCustomBtn) {
      openCustomBtn.classList.toggle("btn-accent", customizerOpen);
    }
    if (customizerOpen) triggerPoke();
  }

  if (avatarEl) {
    avatarEl.addEventListener("click", e => {
      e.stopPropagation();
      triggerPoke();
      toggleCustomizer(true);
    });
  }
  if (openCustomBtn) {
    openCustomBtn.addEventListener("click", () => toggleCustomizer());
  }

  // ===== Per-Frame 3D Simulation, Clean Whole-Body Occlusion & Distortion-Free Scaling =====
  function step(now, dt, cam) {
    const { yaw: camYaw, pitch: camPitch, aspect, tanHalfFov, vrMode, viewActive, viewportW, viewportH } = cam;
    const clampedDt = Math.min(0.033, Math.max(0.001, dt));
    const tSec = now * 0.001;

    // Natural blink animation
    blinkTimer -= clampedDt;
    if (blinkTimer <= 0 && blinkPhase === 0) {
      blinkTimer = 3.2 + Math.random() * 3.8;
      blinkPhase = 0.001;
    }
    if (blinkPhase > 0) {
      blinkPhase += clampedDt * 8.0;
      if (blinkPhase >= PI) {
        blinkPhase = 0;
        blinkAmount = 0;
      } else {
        blinkAmount = Math.sin(blinkPhase);
      }
    }

    // Smooth poke bounce decay (uniform scale only, zero skew distortion)
    if (pokeBounce > 0) {
      pokeBounce = Math.max(0, pokeBounce - clampedDt * 3.6);
    }

    // Continuous 3D autonomous flight
    if (!customizerOpen) {
      const dx = targetPos[0] - pos[0];
      const dy = targetPos[1] - pos[1];
      const dz = targetPos[2] - pos[2];
      const distToTarget = Math.hypot(dx, dy, dz);

      if (distToTarget < 0.09) {
        pauseTimer -= clampedDt;
        if (pauseTimer <= 0) {
          pickNextTarget();
          pauseTimer = 1.6 + Math.random() * 2.2;
        }
      }

      const stiffness = 1.50 * cfg.speed * cfg.speed;
      const damping = 2.40 * cfg.speed;
      const maxSpeed = 0.80 * cfg.speed;

      const bobX = Math.sin(tSec * 1.1) * 0.03;
      const bobY = Math.sin(tSec * 1.9) * 0.04;
      const bobZ = Math.cos(tSec * 0.95) * 0.03;

      const ax = (targetPos[0] + bobX - pos[0]) * stiffness - vel[0] * damping;
      const ay = (targetPos[1] + bobY - pos[1]) * stiffness - vel[1] * damping;
      const az = (targetPos[2] + bobZ - pos[2]) * stiffness - vel[2] * damping;

      vel[0] += ax * clampedDt;
      vel[1] += ay * clampedDt;
      vel[2] += az * clampedDt;

      const spd = Math.hypot(vel[0], vel[1], vel[2]);
      if (spd > maxSpeed) {
        const k = maxSpeed / spd;
        vel[0] *= k; vel[1] *= k; vel[2] *= k;
      }

      pos[0] += vel[0] * clampedDt;
      pos[1] += vel[1] * clampedDt;
      pos[2] += vel[2] * clampedDt;

      const rNow = Math.hypot(pos[0], pos[1], pos[2]) || 1.0;
      if (rNow < 0.65) {
        const s = 0.65 / rNow;
        pos[0] *= s; pos[1] *= s; pos[2] *= s;
      }
    } else {
      vel[0] *= 0.86; vel[1] *= 0.86; vel[2] *= 0.86;
    }

    // Transform 3D position & velocity into camera space
    const cy = Math.cos(-camYaw), sy = Math.sin(-camYaw);
    const cp = Math.cos(-camPitch), sp = Math.sin(-camPitch);

    const x1 = cy * pos[0] - sy * pos[2];
    const z1 = sy * pos[0] + cy * pos[2];
    const y2 = cp * pos[1] - sp * z1;
    const z2 = sp * pos[1] + cp * z1;

    const vx1 = cy * vel[0] - sy * vel[2];
    const vz1 = sy * vel[0] + cy * vel[2];
    const vy2 = cp * vel[1] - sp * vz1;

    const camDist = -z2;
    const avatarDist = Math.hypot(pos[0], pos[1], pos[2]);
    let visible = !vrMode && viewActive && camDist > 0.25;
    let screenPxX = (viewportW || window.innerWidth) * 0.5;
    let screenPxY = (viewportH || window.innerHeight) * 0.5;
    let perspScale = cfg.scale;

    if (visible) {
      const ndcX = (x1 / camDist) / (aspect * tanHalfFov);
      const ndcY = (y2 / camDist) / tanHalfFov;
      if (Math.abs(ndcX) > 1.18 || Math.abs(ndcY) > 1.18) {
        visible = false;
      } else {
        const vw = viewportW || window.innerWidth;
        const vh = viewportH || window.innerHeight;
        screenPxX = (ndcX * 0.5 + 0.5) * vw;
        screenPxY = (0.5 - ndcY * 0.5) * vh;

        // Clean uniform perspective scale based on real 3D distance
        const bounceBoost = pokeBounce > 0 ? Math.sin(pokeBounce * PI) * 0.16 : 0;
        perspScale = Math.max(0.36, Math.min(2.0, (1.26 / Math.max(0.48, camDist)) * cfg.scale)) * (1 + bounceBoost);

        // Clean whole-body depth occlusion with hysteresis (NEVER cuts or fades half the body)
        if (depthData) {
          const [uC, vC] = dirToUv(pos[0] / avatarDist, pos[1] / avatarDist, pos[2] / avatarDist);
          const sDist = sampleDepthDist(uC, vC);
          const delta = avatarDist - sDist;
          if (!isBehindObject && delta > 0.08) {
            isBehindObject = true;
          } else if (isBehindObject && delta < -0.02) {
            isBehindObject = false;
          }
        } else {
          isBehindObject = false;
        }

        const targetAlpha = isBehindObject ? 0.0 : 1.0;
        wholeBodyAlpha += (targetAlpha - wholeBodyAlpha) * Math.min(1, clampedDt * 14);

        // Subtle, distortion-free banking tilt (no rotateX/rotateY squash)
        const targetTilt = customizerOpen ? 0 : Math.max(-10, Math.min(10, vx1 * 18));
        smoothTiltZ += (targetTilt - smoothTiltZ) * Math.min(1, clampedDt * 6.5);

        // Smooth eye gaze along movement vector
        targetGazeX = customizerOpen ? 0 : Math.max(-1, Math.min(1, vx1 * 2.0));
        targetGazeY = customizerOpen ? 0 : Math.max(-1, Math.min(1, -vy2 * 2.0));
        const gLerp = Math.min(1, clampedDt * 8.0);
        gazeX += (targetGazeX - gazeX) * gLerp;
        gazeY += (targetGazeY - gazeY) * gLerp;
        updateFaceFrame();
      }
    }

    orbIntensity = 0.94 + Math.sin(tSec * 2.8) * 0.04;

    if (avatarEl) {
      if (!visible || wholeBodyAlpha < 0.02) {
        avatarEl.style.opacity = "0";
        avatarEl.style.pointerEvents = "none";
      } else {
        avatarEl.style.opacity = wholeBodyAlpha.toFixed(3);
        avatarEl.style.pointerEvents = wholeBodyAlpha > 0.45 ? "auto" : "none";
        avatarEl.style.webkitMaskImage = "none";
        avatarEl.style.maskImage = "none";
        avatarEl.style.transform = `translate3d(${screenPxX.toFixed(1)}px, ${screenPxY.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${smoothTiltZ.toFixed(1)}deg) scale(${perspScale.toFixed(3)})`;
      }
    }

    return {
      worldPos: pos,
      worldDir: [pos[0] / avatarDist, pos[1] / avatarDist, pos[2] / avatarDist],
      colorRgb: orbColorRgb,
      intensity: orbIntensity,
      visible: visible && wholeBodyAlpha >= 0.02
    };
  }

  // Backward-compatible no-ops
  function onPointerMove() {}
  function onPointerLeave() {}

  window.KokoAvatarOrb = {
    step,
    setDepthMap,
    onPointerMove,
    onPointerLeave,
    toggleCustomizer,
    setShape: applyShape,
    setColor: applyColor,
    setName: applyName,
    getConfig: () => ({ ...cfg }),
    SHAPES: SHAPE_POOL
  };
})();
