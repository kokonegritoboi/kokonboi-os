// KOKO OS — Authentic RongleCat/grok-bot-avatar-engine (MIT) + TRUE Per-Pixel Depth Clipping (v6)
// Dynamically loads ALL official SHAPES (25), COLORS, and pinnedColor directly from
// ./vendor/avatar-engine/index.mjs while keeping autonomous 3D flight, editable name,
// reliable localStorage persistence, distortion-free uniform perspective scaling,
// and real-time 128x128 bilinear per-pixel depth-map silhouette clipping against room objects (depth.jpg).
import { createAvatar, SHAPES, COLORS, pinnedColor } from "./vendor/avatar-engine/index.mjs";

const PI = Math.PI;
const TWO_PI = Math.PI * 2;
const STORAGE_KEY = "koko_avatar_cfg_v2";
const BOX_CSS_PX = 88;
const MASK_RES = 128; // 128x128 high-definition ray-reprojected silhouette mask

// Read official shapes directly from the repo engine (fallback list only if undefined)
const SHAPE_POOL = Array.isArray(SHAPES) && SHAPES.length > 0
  ? [...SHAPES]
  : ["sparkle", "blob", "star", "gem", "cloud", "clover", "hex"];

const SHAPE_LABELS = {
  sparkle: "Sparkle",
  blob: "Blob",
  star: "Estrella",
  gem: "Gema",
  cloud: "Nube",
  clover: "Trébol",
  hex: "Hex",
  heart: "Corazón",
  flower: "Flor",
  squircle: "Squircle",
  sphere: "Esfera",
  circle: "Círculo",
  teardrop: "Gota",
  drop: "Gota",
  ghost: "Fantasma",
  pumpkin: "Calabaza",
  diamond: "Diamante",
  triangle: "Triángulo",
  pentagon: "Pentágono",
  octagon: "Octágono",
  pill: "Píldora",
  bean: "Frijol",
  pebble: "Guijarro",
  leaf: "Hoja",
  bolt: "Rayo",
  shield: "Escudo",
  sun: "Sol",
  moon: "Luna"
};

function formatShapeLabel(id) {
  if (SHAPE_LABELS[id]) return SHAPE_LABELS[id];
  return String(id)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

// Merge KOKO Acid Lime first + official repo COLORS table
const COLOR_PRESETS = [
  { name: "Acid Lime", hex: "#d4f65b" },
  ...(Array.isArray(COLORS)
    ? COLORS.map(c => ({
        name: c.label || c.id || c.value,
        hex: typeof c.value === "string" && c.value.startsWith("#") ? c.value.toLowerCase() : null
      })).filter(c => c.hex && /^#[0-9a-f]{6}$/i.test(c.hex))
    : [
        { name: "Mint", hex: "#8be6d5" },
        { name: "Electric", hex: "#7c9eff" },
        { name: "Coral", hex: "#ff6b6b" },
        { name: "Amber", hex: "#ffd166" },
        { name: "Pink", hex: "#f472b6" },
        { name: "White", hex: "#f4f6f8" }
      ])
];
// Deduplicate hex colors
const UNIQUE_COLORS = [];
const seenHex = new Set();
for (const c of COLOR_PRESETS) {
  if (!seenHex.has(c.hex)) {
    seenHex.add(c.hex);
    UNIQUE_COLORS.push(c);
  }
}

const MOOD_POOL = [
  { id: "idle", label: "Relax" },
  { id: "happy", label: "Feliz" },
  { id: "searching", label: "Explorando" },
  { id: "listening", label: "Atento" },
  { id: "thinking", label: "Curioso" }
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

// ===== Saved Configuration (Strict Validation + Instant Persistence) =====
const DEFAULT_CFG = {
  name: "KOKO",
  showName: true,
  shape: SHAPE_POOL.includes("sparkle") ? "sparkle" : SHAPE_POOL[0],
  color: "#d4f65b",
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

function getEffectiveColorHex() {
  try {
    const pinned = typeof pinnedColor === "function" ? pinnedColor(cfg.shape) : null;
    if (typeof pinned === "string" && /^#[0-9a-fA-F]{6}$/.test(pinned)) {
      return pinned.toLowerCase();
    }
  } catch (_) {}
  return cfg.color;
}

function hexToRgbNorm(hex) {
  const h = (hex || "#d4f65b").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ===== DOM Mount (Repo SVG Engine inside masked stage + unclipped halo + docked menu avatar) =====
const ENABLED_KEY = "koko_avatar_enabled_v1";
const avatarEl = document.getElementById("koko-avatar");
const openCustomBtn = document.getElementById("avatar-custom-btn");
const customizerEl = document.getElementById("avatar-customizer");
const dockBtnEl = document.getElementById("avatar-dock-btn");
const dockMiniEl = document.getElementById("fab-avatar-mini");
const dockStateEl = document.getElementById("avatar-state");
const dockSubEl = document.getElementById("fab-avatar-sub");

let avatarEnabled = true;
try {
  const savedEn = localStorage.getItem(ENABLED_KEY);
  if (savedEn === "0" || savedEn === "false") avatarEnabled = false;
} catch (_) {}

let orbColorRgb = hexToRgbNorm(getEffectiveColorHex());
let avatarCtrl = null;
let miniAvatarCtrl = null;
let haloEl = null;
let stageEl = null;
let nameTagEl = null;
let customizerOpen = false;
let currentAnimState = cfg.mood || "idle";
let lastCursorX = window.innerWidth * 0.5;
let lastCursorY = window.innerHeight * 0.5;

// Offscreen per-pixel depth mask canvas
const maskCanvas = document.createElement("canvas");
maskCanvas.width = MASK_RES;
maskCanvas.height = MASK_RES;
const maskCtx = maskCanvas.getContext("2d");
const maskImgData = maskCtx.createImageData(MASK_RES, MASK_RES);

function updateAvatarGlow() {
  const [r, g, b] = orbColorRgb.map(v => Math.round(v * 255));
  if (haloEl) {
    haloEl.style.background = `radial-gradient(circle, rgba(${r},${g},${b},0.46) 0%, rgba(${r},${g},${b},0.20) 28%, rgba(${r},${g},${b},0.06) 52%, rgba(${r},${g},${b},0) 70%)`;
  }
  if (stageEl) {
    // Keep masked stage free of wide drop-shadow so mask-image never clips a square box
    stageEl.style.filter = "none";
  }
}

function syncDockUI() {
  if (dockBtnEl) {
    dockBtnEl.classList.toggle("is-active", avatarEnabled);
    dockBtnEl.setAttribute("aria-pressed", String(avatarEnabled));
  }
  if (dockStateEl) dockStateEl.textContent = avatarEnabled ? "ON" : "OFF";
  if (dockSubEl) dockSubEl.textContent = avatarEnabled ? "Toca para guardar" : "Toca para activar";
}

function mountMiniAvatar() {
  if (!dockMiniEl) return;
  dockMiniEl.innerHTML = "";
  try {
    miniAvatarCtrl = createAvatar(dockMiniEl, {
      shape: cfg.shape,
      color: getEffectiveColorHex(),
      state: currentAnimState,
      size: 38,
      id: "koko-dock-mini-avatar",
      fill: 0.78
    });
  } catch (_) {}
}

function setAvatarEnabled(enabled, persist = true) {
  avatarEnabled = Boolean(enabled);
  if (persist) {
    try { localStorage.setItem(ENABLED_KEY, avatarEnabled ? "1" : "0"); } catch (_) {}
  }
  if (!avatarEnabled) {
    possessPhase = "none";
    possessTimer = 0;
    if (customizerOpen) toggleCustomizer(false);
    if (avatarEl) {
      avatarEl.style.opacity = "0";
      avatarEl.style.pointerEvents = "none";
    }
    if (miniAvatarCtrl) {
      try { miniAvatarCtrl.blink(); } catch (_) {}
    }
  } else {
    pokeBounce = 0.85;
    if (avatarCtrl) {
      try { avatarCtrl.poke("happy", 1); avatarCtrl.blink(); } catch (_) {}
    }
  }
  syncDockUI();
}

function toggleAvatarEnabled() {
  setAvatarEnabled(!avatarEnabled, true);
}

function mountAvatar() {
  if (!avatarEl) return;
  avatarEl.style.width = `${BOX_CSS_PX}px`;
  avatarEl.style.height = `${BOX_CSS_PX}px`;
  avatarEl.innerHTML = `
    <div class="koko-avatar-halo" id="koko-avatar-halo" aria-hidden="true"></div>
    <div class="koko-avatar-name ${cfg.showName ? "" : "hidden"}" id="koko-avatar-name">${escapeHtml(cfg.name)}</div>
    <div class="koko-avatar-stage" id="koko-avatar-stage"></div>
  `;
  haloEl = avatarEl.querySelector("#koko-avatar-halo");
  nameTagEl = avatarEl.querySelector("#koko-avatar-name");
  stageEl = avatarEl.querySelector("#koko-avatar-stage");

  avatarCtrl = createAvatar(stageEl, {
    shape: cfg.shape,
    color: getEffectiveColorHex(),
    state: currentAnimState,
    size: 84,
    id: "koko-orb-avatar",
    fill: 0.74
  });
  mountMiniAvatar();
  updateAvatarGlow();
  syncDockUI();
}
mountAvatar();

if (dockBtnEl) {
  dockBtnEl.addEventListener("click", e => {
    e.stopPropagation();
    toggleAvatarEnabled();
  });
}

document.addEventListener("pointermove", e => {
  lastCursorX = e.clientX;
  lastCursorY = e.clientY;
  if (!avatarEnabled && miniAvatarCtrl && dockMiniEl) {
    const r = dockMiniEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const gx = Math.max(-1, Math.min(1, (e.clientX - cx) / 160));
      const gy = Math.max(-1, Math.min(1, (e.clientY - cy) / 160));
      try { miniAvatarCtrl.gaze({ x: gx, y: gy }); } catch (_) {}
    }
  }
}, { passive: true });

// ===== Depth Map Sampler (matches room360.js shader 1:1) =====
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

// Recover depth map immediately if room360.js loaded depth.jpg before this ES module ran
if (window.__KOKO_DEPTH_CACHE__ && window.__KOKO_DEPTH_CACHE__.px) {
  setDepthMap(
    window.__KOKO_DEPTH_CACHE__.px,
    window.__KOKO_DEPTH_CACHE__.w,
    window.__KOKO_DEPTH_CACHE__.h
  );
}

function sampleDepthDist(u, v) {
  if (!depthData || !depthW || !depthH) return 1.55;
  const uu = u - Math.floor(u);
  const vv = Math.max(0.0, Math.min(1.0, v));
  // Bilinear interpolation for smooth, non-pixelated object silhouettes
  const gx = uu * depthW - 0.5;
  const gy = vv * depthH - 0.5;
  const x0 = ((Math.floor(gx) % depthW) + depthW) % depthW;
  const x1 = (x0 + 1) % depthW;
  const y0 = Math.max(0, Math.min(depthH - 1, Math.floor(gy)));
  const y1 = Math.max(0, Math.min(depthH - 1, y0 + 1));
  const fx = gx - Math.floor(gx);
  const fy = Math.max(0.0, Math.min(1.0, gy - y0));

  const d00 = depthData[(y0 * depthW + x0) * 4];
  const d10 = depthData[(y0 * depthW + x1) * 4];
  const d01 = depthData[(y1 * depthW + x0) * 4];
  const d11 = depthData[(y1 * depthW + x1) * 4];

  const top = d00 + (d10 - d00) * fx;
  const bot = d01 + (d11 - d01) * fx;
  const r = (top + (bot - top) * fy) / 255.0;
  return depthToDist(r);
}

function uvDistToWorld(u, v, dist) {
  const halfLat = getBandHalfLat();
  const lon = (u - 0.5) * TWO_PI;
  const lat = (0.5 - v) * (2.0 * halfLat);
  const c = Math.cos(lat);
  return [c * Math.sin(lon) * dist, Math.sin(lat) * dist, -c * Math.cos(lon) * dist];
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// ===== Real-Time Per-Pixel Depth Mask Applied to Repo SVG Stage =====
function applyPerPixelDepthMask(cam, screenPxX, screenPxY, perspScale, avatarDist) {
  if (!stageEl || !depthData) {
    if (stageEl) {
      stageEl.style.webkitMaskImage = "none";
      stageEl.style.maskImage = "none";
    }
    return { anyVisible: true, topVisible: true };
  }

  const { yaw: camYaw, pitch: camPitch, aspect, tanHalfFov, viewportW, viewportH } = cam;
  const vw = viewportW || window.innerWidth;
  const vh = viewportH || window.innerHeight;
  const halfLat = getBandHalfLat();
  const invTwoBand = 1.0 / (2.0 * halfLat);
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const cy = Math.cos(camYaw), sy = Math.sin(camYaw);

  const boxDrawPx = BOX_CSS_PX * perspScale;
  const leftPx = screenPxX - boxDrawPx * 0.5;
  const topPx = screenPxY - boxDrawPx * 0.5;
  const stepPx = boxDrawPx / MASK_RES;

  const data = maskImgData.data;
  const totalSamples = MASK_RES * MASK_RES;
  let visibleSamples = 0;
  let fullyOpaqueSamples = 0;
  let topSum = 0;
  let topCount = 0;

  for (let iy = 0; iy < MASK_RES; iy++) {
    const syPx = topPx + (iy + 0.5) * stepPx;
    const ndcY = 1.0 - (syPx / vh) * 2.0;
    const ryBase = ndcY * tanHalfFov;

    for (let ix = 0; ix < MASK_RES; ix++) {
      const sxPx = leftPx + (ix + 0.5) * stepPx;
      const ndcX = (sxPx / vw) * 2.0 - 1.0;
      const rxBase = ndcX * aspect * tanHalfFov;
      const rzBase = -1.0;

      // Exact camera ray matching room360.js ndcToRay
      const invLen = 1.0 / Math.hypot(rxBase, ryBase, rzBase);
      const dx = rxBase * invLen;
      const dy = ryBase * invLen;
      const dz = rzBase * invLen;

      const d1y = cp * dy - sp * dz;
      const d1z = sp * dy + cp * dz;
      const rdx = cy * dx - sy * d1z;
      const rdy = d1y;
      const rdz = sy * dx + cy * d1z;

      const lon = Math.atan2(rdx, -rdz);
      const lat = Math.asin(Math.max(-1.0, Math.min(1.0, rdy)));
      const u = lon / TWO_PI + 0.5;
      const v = Math.max(0.002, Math.min(0.998, 0.5 - lat * invTwoBand));

      const sDist = sampleDepthDist(u, v);
      // High-definition anti-aliased silhouette cut: 1.0 in front of furniture, 0.0 behind
      const a = smoothstep(0.014, -0.014, avatarDist - sDist);
      const pIdx = (iy * MASK_RES + ix) * 4;
      data[pIdx] = 255;
      data[pIdx + 1] = 255;
      data[pIdx + 2] = 255;
      data[pIdx + 3] = Math.round(a * 255);

      if (a > 0.2) visibleSamples++;
      if (a > 0.98) fullyOpaqueSamples++;
      if (iy < MASK_RES * 0.22 && ix > MASK_RES * 0.28 && ix < MASK_RES * 0.72) {
        topSum += a;
        topCount++;
      }
    }
  }

  const topVisible = topCount > 0 ? (topSum / topCount) > 0.35 : true;
  if (fullyOpaqueSamples === totalSamples) {
    stageEl.style.webkitMaskImage = "none";
    stageEl.style.maskImage = "none";
    return { anyVisible: true, topVisible: true };
  }

  if (visibleSamples <= Math.round(totalSamples * 0.008)) {
    return { anyVisible: false, topVisible: false };
  }

  maskCtx.putImageData(maskImgData, 0, 0);
  const url = `url("${maskCanvas.toDataURL()}")`;
  stageEl.style.webkitMaskImage = url;
  stageEl.style.maskImage = url;
  stageEl.style.webkitMaskSize = "100% 100%";
  stageEl.style.maskSize = "100% 100%";
  stageEl.style.webkitMaskRepeat = "no-repeat";
  stageEl.style.maskRepeat = "no-repeat";

  return { anyVisible: true, topVisible };
}

// ===== Continuous 3D Autonomous Flight State (Zero Teleporting) =====
let wpIdx = 0;
let pos = uvDistToWorld(0.495, 0.48, 1.15);
let vel = [0, 0, 0];
let targetPos = uvDistToWorld(0.61, 0.56, 1.25);
let pauseTimer = 1.4;
let blinkTimer = 3.2;
let gazeTimer = 0.0;
let smoothTiltZ = 0;
let pokeBounce = 0;
let orbIntensity = 0.94;

// Screen possession state (PC monitor & TV: dive into screen -> animated eyes only -> exit)
const POSSESS_TARGETS = {
  pc: {
    front: uvDistToWorld(0.2102, 0.5825, 1.12),
    glass: uvDistToWorld(0.2102, 0.5825, 1.375)
  },
  tv: {
    front: uvDistToWorld(0.6454, 0.5752, 1.48),
    glass: uvDistToWorld(0.6454, 0.5752, 1.80)
  }
};
let possessTarget = "pc"; // "pc" | "tv"
let lastPossessTarget = "tv";
let possessPhase = "none"; // "none" | "approach" | "enter" | "inside" | "exit"
let possessTimer = 0;
let possessCooldown = 8.0; // First dive shortly after loading
let possessEyeX = 0, possessEyeY = 0;
let possessTargetEyeX = 0, possessTargetEyeY = 0;
let possessEyeMoveTimer = 0.6;
let possessBlink = 0; // 0 = open, 1 = closed
let possessBlinkTimer = 1.2;
let possessHappy = 0;

function getPossessCoords() {
  return POSSESS_TARGETS[possessTarget] || POSSESS_TARGETS.pc;
}

function triggerPossess(target) {
  if (possessPhase !== "none") return;
  if (target === "pc" || target === "tv") {
    possessTarget = target;
  } else {
    possessTarget = lastPossessTarget === "pc" ? "tv" : "pc";
  }
  lastPossessTarget = possessTarget;
  if (customizerOpen) toggleCustomizer(false);
  possessPhase = "approach";
  possessTimer = 0;
  setAnimState("thinking");
}

function setAnimState(st) {
  if (currentAnimState === st) return;
  currentAnimState = st;
  if (avatarCtrl) {
    try { avatarCtrl.setState(st); } catch (_) {}
  }
  if (miniAvatarCtrl) {
    try { miniAvatarCtrl.setState(st); } catch (_) {}
  }
}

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
    desiredDist = Math.min(2.35, Math.max(0.88, Math.min(sceneDist + 0.24, desiredDist)));
  } else {
    desiredDist = Math.max(0.76, Math.min(sceneDist - 0.22, desiredDist));
  }
  targetPos = uvDistToWorld(u, v, desiredDist);
  if (!customizerOpen && cfg.mood === "idle") {
    setAnimState("searching");
  }
}

// ===== Avatar Customizer Popover =====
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
  const eff = getEffectiveColorHex();
  orbColorRgb = hexToRgbNorm(eff);
  if (avatarCtrl) {
    try { avatarCtrl.setColor(eff); } catch (_) { mountAvatar(); }
  }
  if (miniAvatarCtrl) {
    try { miniAvatarCtrl.setColor(eff); } catch (_) { mountMiniAvatar(); }
  }
  updateAvatarGlow();
  saveCfg();
}

function applyShape(shape) {
  if (!SHAPE_POOL.includes(shape)) return;
  cfg.shape = shape;
  const eff = getEffectiveColorHex();
  orbColorRgb = hexToRgbNorm(eff);
  if (avatarCtrl) {
    try {
      avatarCtrl.setBody(shape);
      avatarCtrl.setColor(eff);
    } catch (_) {
      mountAvatar();
    }
  }
  if (miniAvatarCtrl) {
    try {
      miniAvatarCtrl.setBody(shape);
      miniAvatarCtrl.setColor(eff);
    } catch (_) {
      mountMiniAvatar();
    }
  }
  updateAvatarGlow();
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
  setAnimState(moodId);
  saveCfg();
}

function triggerPoke() {
  pokeBounce = 1.0;
  if (avatarCtrl) {
    try { avatarCtrl.poke("happy", 1); avatarCtrl.blink(); } catch (_) {}
  }
}

function renderCustomizer() {
  if (!customizerEl) return;
  const colorLocked = typeof pinnedColor === "function" && Boolean(pinnedColor(cfg.shape));
  customizerEl.innerHTML = `
    <div class="av-cust-head">
      <div>
        <strong>Personalizar Avatar <span id="av-saved-badge" class="av-saved-badge">Guardado</span></strong>
        <span>${SHAPE_POOL.length} formas del repo · recorte real 3D</span>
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
      <label class="av-cust-label">Forma (${SHAPE_POOL.length} originales del repo)</label>
      <div class="av-shape-grid av-shape-grid-scroll">
        ${SHAPE_POOL.map(s => `
          <button class="av-pill-btn ${cfg.shape === s ? "active" : ""}" data-av-shape="${s}" type="button">${escapeHtml(formatShapeLabel(s))}</button>
        `).join("")}
      </div>
    </div>

    <div class="av-cust-section">
      <label class="av-cust-label">Color del cuerpo y luz 3D ${colorLocked ? "(fijo en esta forma)" : ""}</label>
      <div class="av-color-row">
        ${UNIQUE_COLORS.slice(0, 12).map(c => `
          <button class="av-swatch ${cfg.color === c.hex ? "active" : ""}" data-av-color="${c.hex}" style="background:${c.hex}" title="${escapeHtml(c.name)}" type="button"></button>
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
      <button class="av-action-btn" id="av-possess-btn" type="button">Ir al PC</button>
      <button class="av-action-btn" id="av-possess-tv-btn" type="button">Ir a la TV</button>
      <button class="av-action-btn av-action-primary" id="av-done-btn" type="button">Listo</button>
    </div>
  `;

  customizerEl.querySelector("#av-cust-close").addEventListener("click", () => toggleCustomizer(false));
  customizerEl.querySelector("#av-done-btn").addEventListener("click", () => toggleCustomizer(false));
  customizerEl.querySelector("#av-poke-btn").addEventListener("click", triggerPoke);
  customizerEl.querySelector("#av-possess-btn").addEventListener("click", () => triggerPossess("pc"));
  customizerEl.querySelector("#av-possess-tv-btn").addEventListener("click", () => triggerPossess("tv"));

  customizerEl.querySelector("#av-name-input").addEventListener("input", e => applyName(e.target.value));
  customizerEl.querySelector("#av-show-name").addEventListener("change", e => {
    cfg.showName = e.target.checked;
    if (nameTagEl) nameTagEl.classList.toggle("hidden", !cfg.showName);
    saveCfg();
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

// ===== Per-Frame 3D Simulation + Real-Time Per-Pixel Depth Clipping =====
function step(now, dt, cam) {
  const { yaw: camYaw, pitch: camPitch, aspect, tanHalfFov, vrMode, viewActive, viewportW, viewportH } = cam;
  const clampedDt = Math.min(0.033, Math.max(0.001, dt));
  const tSec = now * 0.001;

  // Natural blink cadence driven by the repo engine (also blinks when docked)
  blinkTimer -= clampedDt;
  if (blinkTimer <= 0) {
    blinkTimer = 3.2 + Math.random() * 4.0;
    if (avatarCtrl && avatarEnabled) {
      try { avatarCtrl.blink(); } catch (_) {}
    }
    if (miniAvatarCtrl && !avatarEnabled) {
      try { miniAvatarCtrl.blink(); } catch (_) {}
    }
  }

  // Auto-hide avatar when inside the computer (#os-view) or TV/RUNNER screen (#runner-fullscreen),
  // and automatically bring it back when returning to the 360° room (preserving manual toggle).
  const osViewEl = document.getElementById("os-view");
  const inPcOrScreen = Boolean(
    (osViewEl && !osViewEl.classList.contains("hidden")) ||
    document.getElementById("runner-fullscreen")
  );
  // When disabled/docked or inside PC/screen: keep mini avatar tracking cursor & shut down 3D orb + light
  if (!avatarEnabled || inPcOrScreen) {
    if (miniAvatarCtrl && dockMiniEl) {
      const r = dockMiniEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;
        const gx = Math.max(-1, Math.min(1, (lastCursorX - cx) / 160));
        const gy = Math.max(-1, Math.min(1, (lastCursorY - cy) / 160));
        try { miniAvatarCtrl.gaze({ x: gx, y: gy }); } catch (_) {}
      }
    }
    if (avatarEl) {
      avatarEl.style.opacity = "0";
      avatarEl.style.pointerEvents = "none";
    }
    return {
      worldPos: pos,
      worldDir: [0, 0, -1],
      colorRgb: orbColorRgb,
      intensity: 0.0,
      visible: false,
      enabled: false,
      possession: {
        target: possessTarget,
        phase: "none",
        progress: 0,
        ripple: 0,
        eyeX: 0,
        eyeY: 0,
        blink: 0,
        happy: 0,
        colorHex: getEffectiveColorHex(),
        colorRgb: orbColorRgb
      }
    };
  }

  if (pokeBounce > 0) {
    pokeBounce = Math.max(0, pokeBounce - clampedDt * 3.6);
  }

  // Autonomous flight & PC monitor possession state machine
  let possessScaleMul = 1.0;
  let possessOpacityMul = 1.0;
  let possessLightBoost = 1.0;
  let possessProgress = 0.0;
  let possessRipple = 0.0;

  if (customizerOpen || vrMode) {
    if (possessPhase !== "none") {
      possessPhase = "none";
      possessTimer = 0;
    }
    vel[0] *= 0.86; vel[1] *= 0.86; vel[2] *= 0.86;
  } else if (possessPhase === "approach") {
    const pCoords = getPossessCoords();
    const frontPos = pCoords.front;
    possessTimer += clampedDt;
    const dx = frontPos[0] - pos[0];
    const dy = frontPos[1] - pos[1];
    const dz = frontPos[2] - pos[2];
    const dFront = Math.hypot(dx, dy, dz);
    const stiffness = 2.6 * cfg.speed * cfg.speed;
    const damping = 2.8 * cfg.speed;
    const maxSpeed = 1.25 * cfg.speed;
    vel[0] += (dx * stiffness - vel[0] * damping) * clampedDt;
    vel[1] += (dy * stiffness - vel[1] * damping) * clampedDt;
    vel[2] += (dz * stiffness - vel[2] * damping) * clampedDt;
    const spd = Math.hypot(vel[0], vel[1], vel[2]);
    if (spd > maxSpeed) {
      const k = maxSpeed / spd;
      vel[0] *= k; vel[1] *= k; vel[2] *= k;
    }
    pos[0] += vel[0] * clampedDt;
    pos[1] += vel[1] * clampedDt;
    pos[2] += vel[2] * clampedDt;

    if (dFront < 0.095 || possessTimer > 4.5) {
      possessPhase = "enter";
      possessTimer = 0;
      vel[0] = vel[1] = vel[2] = 0;
    }
  } else if (possessPhase === "enter") {
    const pCoords = getPossessCoords();
    const frontPos = pCoords.front;
    const glassPos = pCoords.glass;
    const dur = 0.62;
    possessTimer += clampedDt;
    const t = Math.min(1, possessTimer / dur);
    const easeIn = t * t * t;
    possessProgress = t;
    pos[0] = frontPos[0] + (glassPos[0] - frontPos[0]) * easeIn;
    pos[1] = frontPos[1] + (glassPos[1] - frontPos[1]) * easeIn;
    pos[2] = frontPos[2] + (glassPos[2] - frontPos[2]) * easeIn;
    possessScaleMul = Math.max(0.04, 1.0 - easeIn * 0.94);
    possessOpacityMul = Math.max(0, 1.0 - t * 1.15);
    possessLightBoost = 1.0 - easeIn * 0.85;
    possessRipple = Math.sin(t * PI);
    if (t >= 1) {
      possessPhase = "inside";
      possessTimer = 0;
      possessEyeX = 0; possessEyeY = 0;
      possessTargetEyeX = 0; possessTargetEyeY = 0;
      possessEyeMoveTimer = 0.45;
      possessBlink = 0;
      possessBlinkTimer = 1.1;
      possessHappy = 0;
    }
  } else if (possessPhase === "inside") {
    const glassPos = getPossessCoords().glass;
    const dur = 14.0;
    possessTimer += clampedDt;
    possessProgress = Math.min(1, possessTimer / dur);
    pos[0] = glassPos[0];
    pos[1] = glassPos[1];
    pos[2] = glassPos[2];
    possessScaleMul = 0.0;
    possessOpacityMul = 0.0;
    possessLightBoost = 0.0; // The monitor light takes over in the avatar's color

    // Animated eyes inside the monitor
    possessEyeMoveTimer -= clampedDt;
    if (possessEyeMoveTimer <= 0) {
      possessEyeMoveTimer = 0.65 + Math.random() * 0.85;
      const roll = Math.random();
      if (roll < 0.25) {
        possessTargetEyeX = 0;
        possessTargetEyeY = 0;
      } else {
        possessTargetEyeX = (Math.random() - 0.5) * 1.5;
        possessTargetEyeY = (Math.random() - 0.5) * 0.72;
      }
      possessHappy = (possessTimer > 6.0 && Math.random() < 0.45) ? 1.0 : 0.0;
    }
    possessEyeX += (possessTargetEyeX - possessEyeX) * Math.min(1, clampedDt * 8.5);
    possessEyeY += (possessTargetEyeY - possessEyeY) * Math.min(1, clampedDt * 8.5);

    possessBlinkTimer -= clampedDt;
    if (possessBlinkTimer <= 0) {
      possessBlinkTimer = 1.4 + Math.random() * 1.8;
      possessBlink = 1.0;
    } else if (possessBlink > 0) {
      possessBlink = Math.max(0, possessBlink - clampedDt * 7.2);
    }

    if (possessTimer >= dur) {
      possessPhase = "exit";
      possessTimer = 0;
      setAnimState("happy");
      if (avatarCtrl) {
        try { avatarCtrl.blink(); } catch (_) {}
      }
    }
  } else if (possessPhase === "exit") {
    const pCoords = getPossessCoords();
    const frontPos = pCoords.front;
    const glassPos = pCoords.glass;
    const dur = 0.68;
    possessTimer += clampedDt;
    const t = Math.min(1, possessTimer / dur);
    // Elastic pop-out (easeOutBack)
    const c1 = 1.70158, c3 = c1 + 1;
    const easeOut = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    const outPos = Math.max(0, Math.min(1.08, easeOut));
    possessProgress = t;
    pos[0] = glassPos[0] + (frontPos[0] - glassPos[0]) * outPos;
    pos[1] = glassPos[1] + (frontPos[1] - glassPos[1]) * outPos;
    pos[2] = glassPos[2] + (frontPos[2] - glassPos[2]) * outPos;
    possessScaleMul = Math.max(0.05, Math.min(1.18, easeOut));
    possessOpacityMul = Math.min(1, t * 1.45);
    possessLightBoost = t;
    possessRipple = Math.sin(t * PI);
    if (t >= 1) {
      possessPhase = "none";
      possessTimer = 0;
      possessCooldown = 16.0 + Math.random() * 8.0;
      pokeBounce = 0.7;
      pickNextTarget();
      pauseTimer = 1.2;
      if (cfg.mood === "idle") setAnimState("idle");
    }
  } else {
    // Normal continuous 3D autonomous flight
    possessCooldown -= clampedDt;
    if (possessCooldown <= 0) {
      triggerPossess();
    }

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
  let clipResult = { anyVisible: true, topVisible: true };

  if (visible) {
    const ndcX = (x1 / camDist) / (aspect * tanHalfFov);
    const ndcY = (y2 / camDist) / tanHalfFov;
    if (Math.abs(ndcX) > 1.22 || Math.abs(ndcY) > 1.22) {
      visible = false;
    } else {
      const vw = viewportW || window.innerWidth;
      const vh = viewportH || window.innerHeight;
      screenPxX = (ndcX * 0.5 + 0.5) * vw;
      screenPxY = (0.5 - ndcY * 0.5) * vh;

      const bounceBoost = pokeBounce > 0 ? Math.sin(pokeBounce * PI) * 0.14 : 0;
      perspScale = Math.max(0.04, Math.min(2.0, (1.26 / Math.max(0.48, camDist)) * cfg.scale)) * (1 + bounceBoost) * possessScaleMul;

      const targetTilt = customizerOpen ? 0 : Math.max(-10, Math.min(10, vx1 * 18));
      smoothTiltZ += (targetTilt - smoothTiltZ) * Math.min(1, clampedDt * 6.5);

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

      // Clip the real repo SVG pixel-by-pixel against depth.jpg silhouette
      clipResult = applyPerPixelDepthMask(cam, screenPxX, screenPxY, perspScale, avatarDist);
    }
  }

  orbIntensity = (0.94 + Math.sin(tSec * 2.8) * 0.04) * possessLightBoost;

  if (avatarEl) {
    if (!visible || !clipResult.anyVisible || possessOpacityMul <= 0.01) {
      avatarEl.style.opacity = "0";
      avatarEl.style.pointerEvents = "none";
    } else {
      avatarEl.style.opacity = possessOpacityMul.toFixed(3);
      avatarEl.style.pointerEvents = possessPhase === "none" ? "auto" : "none";
      avatarEl.style.transform = `translate3d(${screenPxX.toFixed(1)}px, ${screenPxY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${perspScale.toFixed(3)})`;
      if (haloEl) {
        const haloVis = clipResult.topVisible ? 1.0 : 0.45;
        haloEl.style.opacity = (haloVis * Math.min(1, orbIntensity * 1.05)).toFixed(3);
      }
      if (stageEl) {
        stageEl.style.transform = `rotate(${smoothTiltZ.toFixed(1)}deg)`;
      }
    }
    if (nameTagEl) {
      nameTagEl.classList.toggle("hidden", !cfg.showName || !clipResult.topVisible);
    }
  }

  return {
    worldPos: pos,
    worldDir: [pos[0] / avatarDist, pos[1] / avatarDist, pos[2] / avatarDist],
    colorRgb: orbColorRgb,
    intensity: orbIntensity,
    visible: visible && clipResult.anyVisible && possessOpacityMul > 0.05,
    enabled: true,
    possession: {
      target: possessTarget,
      phase: possessPhase,
      progress: possessProgress,
      ripple: possessRipple,
      eyeX: possessEyeX,
      eyeY: possessEyeY,
      blink: possessBlink,
      happy: possessHappy,
      colorHex: getEffectiveColorHex(),
      colorRgb: orbColorRgb
    }
  };
}

function onPointerMove() {}
function onPointerLeave() {}

window.KokoAvatarOrb = {
  step,
  setDepthMap,
  onPointerMove,
  onPointerLeave,
  toggleCustomizer,
  triggerPossess,
  isEnabled: () => avatarEnabled,
  setEnabled: setAvatarEnabled,
  toggleEnabled: toggleAvatarEnabled,
  setShape: applyShape,
  setColor: applyColor,
  setName: applyName,
  getConfig: () => ({ ...cfg }),
  SHAPES: SHAPE_POOL
};
