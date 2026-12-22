// KOKO OS - Living 3D Depth-Aware Autonomous Avatar Orb (grok-bot-avatar-engine, MIT)
// Always explores the 360° loft in true 3D space: perspective-scaled, 3D-oriented,
// depth-occluded behind/in front of real room objects, and live-customizable on click.
import { createAvatar } from "./vendor/avatar-engine/index.mjs";

const PI = Math.PI;
const TWO_PI = Math.PI * 2;
const SHAPE_POOL = ["sparkle", "blob", "star", "gem", "cloud", "clover", "hex"];
const SHAPE_LABELS = {
  sparkle: "Sparkle",
  blob: "Blob",
  star: "Estrella",
  gem: "Gema",
  cloud: "Nube",
  clover: "Trébol",
  hex: "Hex"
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
  { id: "thinking", label: "Curioso" }
];

// Curated 3D loft exploration waypoints (u, v in 4:1 panorama, depthBias:
// negative = closer to camera in front of furniture; positive = deeper near/behind objects)
const LOFT_WAYPOINTS = [
  { name: "center-near", u: 0.50, v: 0.52, rMin: 0.78, rMax: 1.08, behindOk: false },
  { name: "loft-bed-high", u: 0.495, v: 0.34, rMin: 1.35, rMax: 2.15, behindOk: false },
  { name: "posters-wall", u: 0.442, v: 0.52, rMin: 1.25, rMax: 1.95, behindOk: false },
  { name: "behind-sofa", u: 0.610, v: 0.64, rMin: 1.35, rMax: 1.95, behindOk: true },
  { name: "tv-pass-near", u: 0.650, v: 0.54, rMin: 0.82, rMax: 1.18, behindOk: false },
  { name: "eight-ball-deep", u: 0.760, v: 0.64, rMin: 1.30, rMax: 1.90, behindOk: true },
  { name: "right-window", u: 0.855, v: 0.46, rMin: 1.40, rMax: 2.25, behindOk: false },
  { name: "desk-pc-near", u: 0.212, v: 0.55, rMin: 0.80, rMax: 1.15, behindOk: false },
  { name: "behind-rack", u: 0.288, v: 0.52, rMin: 1.35, rMax: 2.05, behindOk: true },
  { name: "globe-lamps", u: 0.415, v: 0.56, rMin: 1.10, rMax: 1.65, behindOk: false },
  { name: "left-window", u: 0.060, v: 0.48, rMin: 1.40, rMax: 2.20, behindOk: false }
];

// Load saved customization
const DEFAULT_CFG = {
  shape: "sparkle",
  color: "#d4f65b",
  scale: 1.0,
  speed: 1.0,
  mood: "idle"
};
let cfg = { ...DEFAULT_CFG };
try {
  const raw = localStorage.getItem("koko_avatar_cfg");
  if (raw) {
    const parsed = JSON.parse(raw);
    if (SHAPE_POOL.includes(parsed.shape)) cfg.shape = parsed.shape;
    if (typeof parsed.color === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.color)) cfg.color = parsed.color;
    if (typeof parsed.scale === "number") cfg.scale = Math.max(0.6, Math.min(1.6, parsed.scale));
    if (typeof parsed.speed === "number") cfg.speed = Math.max(0.4, Math.min(1.8, parsed.speed));
    if (MOOD_POOL.some(m => m.id === parsed.mood)) cfg.mood = parsed.mood;
  }
} catch (_) {}

function saveCfg() {
  try { localStorage.setItem("koko_avatar_cfg", JSON.stringify(cfg)); } catch (_) {}
}

function hexToRgbNorm(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const avatarEl = document.getElementById("koko-avatar");
const openCustomBtn = document.getElementById("avatar-custom-btn");
const customizerEl = document.getElementById("avatar-customizer");

let avatarCtrl = null;
let customizerOpen = false;
let currentAnimState = cfg.mood || "idle";
let orbColorRgb = hexToRgbNorm(cfg.color);

function updateAvatarGlow() {
  if (!avatarEl) return;
  const [r, g, b] = orbColorRgb.map(v => Math.round(v * 255));
  avatarEl.style.filter = `drop-shadow(0 0 14px rgba(${r},${g},${b},0.72)) drop-shadow(0 0 28px rgba(${r},${g},${b},0.34))`;
}

function mountAvatar() {
  if (!avatarEl) return;
  avatarEl.innerHTML = "";
  avatarCtrl = createAvatar(avatarEl, {
    shape: cfg.shape,
    color: cfg.color,
    state: currentAnimState,
    size: 84,
    id: "koko-orb-avatar",
    fill: 0.74
  });
  updateAvatarGlow();
}
mountAvatar();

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

function sampleDepthDistAtDir(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz) || 1.0;
  const [u, v] = dirToUv(dx / len, dy / len, dz / len);
  return sampleDepthDist(u, v);
}

function uvDistToWorld(u, v, dist) {
  const halfLat = getBandHalfLat();
  const lon = (u - 0.5) * TWO_PI;
  const lat = (0.5 - v) * (2.0 * halfLat);
  const c = Math.cos(lat);
  return [c * Math.sin(lon) * dist, Math.sin(lat) * dist, -c * Math.cos(lon) * dist];
}

// ===== Continuous 3D Autonomous Flight State (Zero Teleporting) =====
let wpIdx = 0;
let pos = uvDistToWorld(0.495, 0.48, 1.15);
let vel = [0, 0, 0];
let targetPos = uvDistToWorld(0.61, 0.56, 1.25);
let pauseTimer = 1.2;
let blinkTimer = 3.0;
let gazeTimer = 0.0;
let smoothRotY = 0;
let smoothRotX = 0;
let smoothRotZ = 0;
let smoothOcc = 1.0;
let orbIntensity = 0.94;

function setAnimState(st) {
  if (!avatarCtrl || currentAnimState === st) return;
  currentAnimState = st;
  try { avatarCtrl.setState(st); } catch (_) {}
}

function pickNextTarget() {
  // Choose a nearby-to-medium waypoint so flight paths sweep organically across the loft
  let next = (wpIdx + 1 + Math.floor(Math.random() * 3)) % LOFT_WAYPOINTS.length;
  if (next === wpIdx) next = (wpIdx + 1) % LOFT_WAYPOINTS.length;
  wpIdx = next;
  const wp = LOFT_WAYPOINTS[wpIdx];

  const u = wp.u + (Math.random() - 0.5) * 0.04;
  const v = Math.max(0.24, Math.min(0.74, wp.v + (Math.random() - 0.5) * 0.06));
  const sceneDist = sampleDepthDist(u, v);

  let desiredDist = wp.rMin + Math.random() * (wp.rMax - wp.rMin);
  if (wp.behindOk) {
    // Allow dipping slightly behind foreground furniture when sceneDist is close, without leaving the room
    desiredDist = Math.min(2.35, Math.max(0.85, Math.min(sceneDist + 0.34, desiredDist)));
  } else {
    // Stay safely in front of the wall/object
    desiredDist = Math.max(0.72, Math.min(sceneDist - 0.22, desiredDist));
  }

  targetPos = uvDistToWorld(u, v, desiredDist);
  if (!customizerOpen && cfg.mood === "idle") {
    setAnimState("searching");
  }
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// ===== Avatar Customizer Popover =====
function applyColor(hex) {
  cfg.color = hex;
  orbColorRgb = hexToRgbNorm(hex);
  if (avatarCtrl) {
    try { avatarCtrl.setColor(hex); } catch (_) { mountAvatar(); }
  }
  updateAvatarGlow();
  saveCfg();
}

function applyShape(shape) {
  if (!SHAPE_POOL.includes(shape)) return;
  cfg.shape = shape;
  if (avatarCtrl) {
    try { avatarCtrl.setBody(shape); } catch (_) { mountAvatar(); }
  }
  saveCfg();
}

function applyMood(moodId) {
  cfg.mood = moodId;
  setAnimState(moodId);
  saveCfg();
}

function renderCustomizer() {
  if (!customizerEl) return;
  customizerEl.innerHTML = `
    <div class="av-cust-head">
      <div>
        <strong>Personalizar Avatar</strong>
        <span>Forma, luz 3D y comportamiento</span>
      </div>
      <button class="av-cust-close" id="av-cust-close" type="button" aria-label="Cerrar">×</button>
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
          <button class="av-swatch ${cfg.color.toLowerCase() === c.hex.toLowerCase() ? "active" : ""}" data-av-color="${c.hex}" style="background:${c.hex}" title="${c.name}" type="button"></button>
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
  customizerEl.querySelector("#av-poke-btn").addEventListener("click", () => {
    if (avatarCtrl) {
      try { avatarCtrl.poke("happy", 1); avatarCtrl.blink(); } catch (_) {}
    }
    if (avatarEl) {
      avatarEl.classList.remove("poked");
      void avatarEl.offsetWidth;
      avatarEl.classList.add("poked");
    }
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

  const colorInp = customizerEl.querySelector("#av-color-input");
  if (colorInp) {
    colorInp.addEventListener("input", e => {
      applyColor(e.target.value);
      customizerEl.querySelectorAll("[data-av-color]").forEach(b => b.classList.remove("active"));
    });
  }

  const scaleRange = customizerEl.querySelector("#av-scale-range");
  const scaleVal = customizerEl.querySelector("#av-scale-val");
  if (scaleRange) {
    scaleRange.addEventListener("input", e => {
      cfg.scale = parseFloat(e.target.value);
      if (scaleVal) scaleVal.textContent = `${Math.round(cfg.scale * 100)}%`;
      saveCfg();
    });
  }

  const speedRange = customizerEl.querySelector("#av-speed-range");
  const speedVal = customizerEl.querySelector("#av-speed-val");
  if (speedRange) {
    speedRange.addEventListener("input", e => {
      cfg.speed = parseFloat(e.target.value);
      if (speedVal) speedVal.textContent = `${cfg.speed.toFixed(1)}x`;
      saveCfg();
    });
  }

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
  if (customizerOpen && avatarCtrl) {
    try { avatarCtrl.poke("happy", 1); avatarCtrl.blink(); } catch (_) {}
  }
}

if (avatarEl) {
  avatarEl.addEventListener("click", e => {
    e.stopPropagation();
    avatarEl.classList.remove("poked");
    void avatarEl.offsetWidth;
    avatarEl.classList.add("poked");
    toggleCustomizer(true);
  });
}
if (openCustomBtn) {
  openCustomBtn.addEventListener("click", () => toggleCustomizer());
}

// ===== Per-Frame 3D Simulation, Perspective Scaling & Depth Occlusion =====
function step(now, dt, cam) {
  const { yaw: camYaw, pitch: camPitch, aspect, tanHalfFov, vrMode, viewActive, viewportW, viewportH } = cam;
  // Strict dt clamp prevents any jump or teleport on tab-switch or frame hitch
  const clampedDt = Math.min(0.033, Math.max(0.001, dt));
  const tSec = now * 0.001;

  // Natural blink cadence
  blinkTimer -= clampedDt;
  if (blinkTimer <= 0) {
    blinkTimer = 3.2 + Math.random() * 4.2;
    if (avatarCtrl) {
      try { avatarCtrl.blink(); } catch (_) {}
    }
  }

  // Smooth 3D Cartesian spring-damper flight (always autonomous; pauses gently when customizing)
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
      } else if (cfg.mood === "idle") {
        setAnimState("listening");
      }
    }

    const stiffness = 1.55 * cfg.speed * cfg.speed;
    const damping = 2.35 * cfg.speed;
    const maxSpeed = 0.85 * cfg.speed;

    // Gentle organic levitation target offset
    const bobX = Math.sin(tSec * 1.1) * 0.035;
    const bobY = Math.sin(tSec * 1.9) * 0.045;
    const bobZ = Math.cos(tSec * 0.95) * 0.035;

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

    // Keep safely inside physical loft bounds (never closer than 0.62 to camera)
    const rNow = Math.hypot(pos[0], pos[1], pos[2]) || 1.0;
    if (rNow < 0.62) {
      const s = 0.62 / rNow;
      pos[0] *= s; pos[1] *= s; pos[2] *= s;
    }
  } else {
    // Dampen velocity smoothly while user is customizing
    vel[0] *= 0.85; vel[1] *= 0.85; vel[2] *= 0.85;
  }

  // Transform 3D position and 3D velocity into camera space
  const cy = Math.cos(-camYaw), sy = Math.sin(-camYaw);
  const cp = Math.cos(-camPitch), sp = Math.sin(-camPitch);

  const x1 = cy * pos[0] - sy * pos[2];
  const z1 = sy * pos[0] + cy * pos[2];
  const y2 = cp * pos[1] - sp * z1;
  const z2 = sp * pos[1] + cp * z1;

  const vx1 = cy * vel[0] - sy * vel[2];
  const vz1 = sy * vel[0] + cy * vel[2];
  const vy2 = cp * vel[1] - sp * vz1;
  const vz2 = sp * vel[1] + cp * vz1;

  const camDist = -z2;
  const avatarDist = Math.hypot(pos[0], pos[1], pos[2]);
  let visible = !vrMode && viewActive && camDist > 0.25;
  let screenPxX = (viewportW || window.innerWidth) * 0.5;
  let screenPxY = (viewportH || window.innerHeight) * 0.5;
  let perspScale = cfg.scale;
  let occAlpha = 1.0;
  let maskStyle = "none";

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

      // True perspective scaling based on 3D camera distance
      perspScale = Math.max(0.32, Math.min(2.15, (1.28 / Math.max(0.45, camDist)) * cfg.scale));

      // 5-point depth occlusion test against room depth.jpg
      if (depthData) {
        const halfLat = getBandHalfLat();
        const radAng = (0.045 * perspScale) / Math.max(0.5, camDist);
        const [uC, vC] = dirToUv(pos[0] / avatarDist, pos[1] / avatarDist, pos[2] / avatarDist);
        const du = radAng / TWO_PI;
        const dv = radAng / (2.0 * halfLat);

        const visAt = (u, v) => {
          const sDist = sampleDepthDist(u, v);
          // Positive diff means avatar is further than room geometry -> occluded
          return smoothstep(0.11, -0.05, avatarDist - sDist);
        };

        const vCenter = visAt(uC, vC);
        const vLeft = visAt(uC - du, vC);
        const vRight = visAt(uC + du, vC);
        const vTop = visAt(uC, Math.max(0.01, vC - dv));
        const vBot = visAt(uC, Math.min(0.99, vC + dv));

        const targetOcc = vCenter * 0.44 + (vLeft + vRight + vTop + vBot) * 0.14;
        smoothOcc += (targetOcc - smoothOcc) * Math.min(1, clampedDt * 12);
        occAlpha = smoothOcc;

        // Soft directional edge mask when peeking partially from behind furniture
        if (occAlpha > 0.08 && occAlpha < 0.92) {
          const horizDiff = vRight - vLeft;
          const vertDiff = vBot - vTop;
          if (Math.abs(horizDiff) > 0.25) {
            maskStyle = horizDiff > 0
              ? "linear-gradient(90deg, transparent 15%, #000 72%)"
              : "linear-gradient(270deg, transparent 15%, #000 72%)";
          } else if (Math.abs(vertDiff) > 0.25) {
            maskStyle = vertDiff > 0
              ? "linear-gradient(180deg, transparent 15%, #000 72%)"
              : "linear-gradient(0deg, transparent 15%, #000 72%)";
          }
        }
      }

      // Smooth 3D orientation (banks & turns in 3D along its flight vector; faces user when customizing)
      const targetRotY = customizerOpen ? 0 : Math.max(-44, Math.min(44, vx1 * 62));
      const targetRotX = customizerOpen ? 0 : Math.max(-20, Math.min(20, -vy2 * 36 + vz2 * 18));
      const targetRotZ = customizerOpen ? 0 : Math.max(-14, Math.min(14, vx1 * 18));
      const rotLerp = Math.min(1, clampedDt * 6.5);
      smoothRotY += (targetRotY - smoothRotY) * rotLerp;
      smoothRotX += (targetRotX - smoothRotX) * rotLerp;
      smoothRotZ += (targetRotZ - smoothRotZ) * rotLerp;

      // Smooth gaze along movement direction (throttled gently)
      gazeTimer -= clampedDt;
      if (gazeTimer <= 0 && avatarCtrl) {
        gazeTimer = 0.08;
        try {
          if (customizerOpen) {
            avatarCtrl.gaze({ x: 0, y: 0 });
          } else {
            avatarCtrl.gaze({
              x: Math.max(-1, Math.min(1, vx1 * 2.2)),
              y: Math.max(-1, Math.min(1, -vy2 * 2.2))
            });
          }
        } catch (_) {}
      }
    }
  }

  // Organic breathing pulse on 3D light intensity
  orbIntensity = 0.94 + Math.sin(tSec * 2.8) * 0.04;

  if (avatarEl) {
    if (!visible || occAlpha < 0.03) {
      avatarEl.style.opacity = "0";
      avatarEl.style.pointerEvents = "none";
    } else {
      avatarEl.style.opacity = occAlpha.toFixed(3);
      avatarEl.style.pointerEvents = occAlpha > 0.25 ? "auto" : "none";
      avatarEl.style.transform = `translate3d(${screenPxX.toFixed(1)}px, ${screenPxY.toFixed(1)}px, 0) translate(-50%, -50%) perspective(520px) rotateY(${smoothRotY.toFixed(1)}deg) rotateX(${smoothRotX.toFixed(1)}deg) rotateZ(${smoothRotZ.toFixed(1)}deg) scale(${perspScale.toFixed(3)})`;
      avatarEl.style.webkitMaskImage = maskStyle;
      avatarEl.style.maskImage = maskStyle;
    }
  }

  return {
    worldPos: pos,
    worldDir: [pos[0] / avatarDist, pos[1] / avatarDist, pos[2] / avatarDist],
    colorRgb: orbColorRgb,
    intensity: orbIntensity,
    visible: visible && occAlpha >= 0.03
  };
}

// No-ops kept for backward safety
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
  getConfig: () => ({ ...cfg }),
  SHAPES: SHAPE_POOL
};
