// KOKO OS — Living Avatar Orb Controller (powered by grok-bot-avatar-engine, MIT)
// Follow mode: floats near cursor and acts as the 3D orbital light source.
// Standby mode (manual toggle or auto-idle): autonomously explores the full 360° loft in 3D space.
import { createAvatar } from "./vendor/avatar-engine/index.mjs";

const PI = Math.PI;
const TWO_PI = Math.PI * 2;
const SHAPE_POOL = ["sparkle", "blob", "star", "gem", "cloud", "clover", "hex"];

// Curated 3D loft waypoints (u, v in 4:1 panorama coordinates) for autonomous Standby exploration
const LOFT_WAYPOINTS = [
  { name: "loft-bed", u: 0.495, v: 0.34 },
  { name: "posters", u: 0.442, v: 0.54 },
  { name: "green-sofa", u: 0.610, v: 0.70 },
  { name: "tv-speakers", u: 0.655, v: 0.56 },
  { name: "eight-ball", u: 0.760, v: 0.68 },
  { name: "right-window", u: 0.855, v: 0.48 },
  { name: "desk-pc", u: 0.212, v: 0.56 },
  { name: "closet-rack", u: 0.288, v: 0.52 },
  { name: "globe-lamps", u: 0.415, v: 0.60 },
  { name: "left-window", u: 0.055, v: 0.50 }
];

const avatarEl = document.getElementById("koko-avatar");
const standbyBtn = document.getElementById("standby-btn");

let avatarCtrl = null;
let shapeIdx = 0;

if (avatarEl) {
  avatarCtrl = createAvatar(avatarEl, {
    shape: SHAPE_POOL[shapeIdx],
    color: "#b8ff1a",
    state: "idle",
    size: 76,
    id: "koko-orb-avatar",
    fill: 0.72
  });

  // Playful poke on click, cycle shape on double-click
  avatarEl.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!avatarCtrl) return;
    try {
      avatarCtrl.poke("happy", 1);
      avatarCtrl.blink();
    } catch (_) {}
    avatarEl.classList.remove("poked");
    void avatarEl.offsetWidth;
    avatarEl.classList.add("poked");
  });

  avatarEl.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    cycleShape();
  });
}

function cycleShape() {
  shapeIdx = (shapeIdx + 1) % SHAPE_POOL.length;
  const next = SHAPE_POOL[shapeIdx];
  if (avatarCtrl) {
    try { avatarCtrl.setBody(next); } catch (_) {}
  }
  return next;
}

function setShape(name) {
  const i = SHAPE_POOL.indexOf(name);
  if (i >= 0) shapeIdx = i;
  if (avatarCtrl) {
    try { avatarCtrl.setBody(name); } catch (_) {}
  }
}

// State
let manualStandby = false;
let autoStandby = false;
let pointerInside = false;
let lastPointerTime = performance.now();
const AUTO_STANDBY_DELAY_MS = 9500;

// Follow-mode screen NDC spring state
let cursorNdcX = 0.0;
let cursorNdcY = 0.0;
let curNdcX = 0.08;
let curNdcY = 0.06;
let velNdcX = 0.0;
let velNdcY = 0.0;

// Standby-mode 3D spherical exploration state
let worldYaw = 0.0;
let worldPitch = 0.02;
let startYaw = 0.0;
let startPitch = 0.02;
let targetYaw = 0.0;
let targetPitch = 0.02;
let wpIdx = 0;
let moveProgress = 1.0;
let moveDuration = 4.2;
let pauseTimer = 1.6;
let currentAnimState = "idle";
let blinkTimer = 3.2;

// Current output world direction
let orbWorldDir = [0, 0, -1];
let orbIntensity = 0.92;
let standbyInitialized = false;

function getBandHalfLat() {
  const deg = (window.KOKO_DATA && window.KOKO_DATA.assets && window.KOKO_DATA.assets.bandHalfLatDeg) || 45;
  return (deg * PI) / 180;
}

function uvToYawPitch(u, v) {
  const halfLat = getBandHalfLat();
  const lon = (u - 0.5) * TWO_PI;
  const lat = (0.5 - v) * (2.0 * halfLat);
  return { yaw: lon, pitch: lat };
}

function yawPitchToDir(y, p) {
  const c = Math.cos(p);
  return [c * Math.sin(y), Math.sin(p), -c * Math.cos(y)];
}

function dirToYawPitch(dir) {
  const [x, y, z] = dir;
  return {
    yaw: Math.atan2(x, -z),
    pitch: Math.asin(Math.max(-0.99, Math.min(0.99, y)))
  };
}

function ndcToWorldDir(ndcX, ndcY, camYaw, camPitch, aspect, tanHalfFov) {
  let dx = ndcX * aspect * tanHalfFov;
  let dy = ndcY * tanHalfFov;
  let dz = -1.0;
  const len = Math.hypot(dx, dy, dz) || 1.0;
  dx /= len; dy /= len; dz /= len;

  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const d1x = dx;
  const d1y = cp * dy - sp * dz;
  const d1z = sp * dy + cp * dz;

  const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
  return [
    cy * d1x - sy * d1z,
    d1y,
    sy * d1x + cy * d1z
  ];
}

function shortestAngleDiff(from, to) {
  let d = (to - from) % TWO_PI;
  if (d > PI) d -= TWO_PI;
  if (d < -PI) d += TWO_PI;
  return d;
}

function setAnimState(st) {
  if (!avatarCtrl || currentAnimState === st) return;
  currentAnimState = st;
  try { avatarCtrl.setState(st); } catch (_) {}
}

function pickNextWaypoint() {
  let next = Math.floor(Math.random() * LOFT_WAYPOINTS.length);
  if (next === wpIdx) next = (next + 1) % LOFT_WAYPOINTS.length;
  wpIdx = next;
  const wp = LOFT_WAYPOINTS[wpIdx];
  const yp = uvToYawPitch(wp.u, wp.v);
  startYaw = worldYaw;
  startPitch = worldPitch;
  targetYaw = startYaw + shortestAngleDiff(startYaw, yp.yaw);
  targetPitch = Math.max(-0.56, Math.min(0.46, yp.pitch));
  moveProgress = 0.0;
  const angDist = Math.hypot(targetYaw - startYaw, targetPitch - startPitch);
  moveDuration = Math.max(2.8, Math.min(6.2, 2.2 + angDist * 1.45));
  setAnimState("searching");
}

function updateStandbyUI() {
  if (!standbyBtn) return;
  const active = manualStandby || autoStandby;
  standbyBtn.classList.toggle("btn-accent", manualStandby);
  standbyBtn.textContent = manualStandby ? "STANDBY ON" : (autoStandby ? "EXPLORANDO" : "STANDBY");
  standbyBtn.title = active
    ? "El avatar está explorando el cuarto 360° (clic para volver al cursor)"
    : "Activar modo Standby para que el avatar explore todo el cuarto";
}

function setStandby(flag) {
  manualStandby = Boolean(flag);
  if (manualStandby) {
    autoStandby = false;
    const yp = dirToYawPitch(orbWorldDir);
    worldYaw = yp.yaw;
    worldPitch = yp.pitch;
    standbyInitialized = true;
    pickNextWaypoint();
  } else {
    autoStandby = false;
    lastPointerTime = performance.now();
    setAnimState("idle");
  }
  updateStandbyUI();
}

if (standbyBtn) {
  standbyBtn.addEventListener("click", () => setStandby(!manualStandby));
}
updateStandbyUI();

function onPointerMove(ndcX, ndcY) {
  cursorNdcX = ndcX;
  cursorNdcY = ndcY;
  pointerInside = true;
  lastPointerTime = performance.now();
  if (autoStandby && !manualStandby) {
    autoStandby = false;
    setAnimState("idle");
    updateStandbyUI();
  }
}

function onPointerLeave() {
  pointerInside = false;
  if (!manualStandby) {
    // Gently begin exploring when cursor leaves the viewport
    const yp = dirToYawPitch(orbWorldDir);
    worldYaw = yp.yaw;
    worldPitch = yp.pitch;
    standbyInitialized = true;
    autoStandby = true;
    pickNextWaypoint();
    updateStandbyUI();
  }
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function step(now, dt, cam) {
  const { yaw: camYaw, pitch: camPitch, aspect, tanHalfFov, vrMode, viewActive } = cam;
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const tSec = now * 0.001;

  // Trigger auto-standby after inactivity when not manually locked
  if (!manualStandby && !autoStandby && (now - lastPointerTime) > AUTO_STANDBY_DELAY_MS) {
    const yp = dirToYawPitch(orbWorldDir);
    worldYaw = yp.yaw;
    worldPitch = yp.pitch;
    standbyInitialized = true;
    autoStandby = true;
    pickNextWaypoint();
    updateStandbyUI();
  }

  // Occasional natural blink
  blinkTimer -= clampedDt;
  if (blinkTimer <= 0) {
    blinkTimer = 3.0 + Math.random() * 4.5;
    if (avatarCtrl) {
      try { avatarCtrl.blink(); } catch (_) {}
    }
  }

  const inStandby = manualStandby || autoStandby;
  let screenX = 50;
  let screenY = 50;
  let visible = !vrMode && viewActive;
  let tiltDeg = 0;

  if (inStandby) {
    if (!standbyInitialized) {
      const yp = dirToYawPitch(orbWorldDir);
      worldYaw = yp.yaw;
      worldPitch = yp.pitch;
      standbyInitialized = true;
      pickNextWaypoint();
    }

    if (moveProgress < 1.0) {
      moveProgress = Math.min(1.0, moveProgress + clampedDt / moveDuration);
      const e = easeInOutCubic(moveProgress);
      const prevYaw = worldYaw;
      worldYaw = startYaw + (targetYaw - startYaw) * e;
      worldPitch = startPitch + (targetPitch - startPitch) * e;
      // Subtle organic levitation arc while flying
      const hoverYaw = Math.sin(tSec * 1.4) * 0.016;
      const hoverPitch = Math.sin(tSec * 2.1) * 0.022;
      orbWorldDir = yawPitchToDir(worldYaw + hoverYaw, worldPitch + hoverPitch);
      tiltDeg = Math.max(-16, Math.min(16, (worldYaw - prevYaw) * 900));

      if (moveProgress >= 1.0) {
        pauseTimer = 2.4 + Math.random() * 2.6;
        setAnimState(Math.random() > 0.45 ? "listening" : "idle");
        if (avatarCtrl) {
          try { avatarCtrl.look((Math.random() - 0.5) * 1.6); } catch (_) {}
        }
      }
    } else {
      // Hovering curiously at waypoint
      const hoverYaw = Math.sin(tSec * 1.2) * 0.022;
      const hoverPitch = Math.sin(tSec * 2.3) * 0.026;
      orbWorldDir = yawPitchToDir(worldYaw + hoverYaw, worldPitch + hoverPitch);
      tiltDeg = Math.sin(tSec * 1.5) * 4.0;
      pauseTimer -= clampedDt;
      if (pauseTimer <= 0) {
        pickNextWaypoint();
      }
    }

    // Project 3D worldDir onto current camera viewport (same transform as hotspots)
    const [wx, wy, wz] = orbWorldDir;
    const cy = Math.cos(-camYaw), sy = Math.sin(-camYaw);
    const cp = Math.cos(-camPitch), sp = Math.sin(-camPitch);
    const x1 = cy * wx - sy * wz;
    const z1 = sy * wx + cy * wz;
    const y2 = cp * wy - sp * z1;
    const z2 = sp * wy + cp * z1;

    if (z2 >= -0.05) {
      visible = false;
    } else {
      const ndcX = (x1 / -z2) / (aspect * tanHalfFov);
      const ndcY = (y2 / -z2) / tanHalfFov;
      if (Math.abs(ndcX) > 1.12 || Math.abs(ndcY) > 1.12) {
        visible = false;
      } else {
        curNdcX = ndcX;
        curNdcY = ndcY;
        screenX = (ndcX * 0.5 + 0.5) * 100;
        screenY = (0.5 - ndcY * 0.5) * 100;
      }
    }
  } else {
    // FOLLOW MODE: float smoothly right near the cursor (offset slightly so it never blocks hotspot clicks)
    const offsetX = cursorNdcX > 0.72 ? -0.07 : 0.065;
    const offsetY = cursorNdcY > 0.72 ? -0.075 : 0.06;
    const targetX = Math.max(-0.92, Math.min(0.92, cursorNdcX + offsetX));
    const targetY = Math.max(-0.86, Math.min(0.88, cursorNdcY + offsetY + Math.sin(tSec * 2.8) * 0.014));

    // Smooth critically-damped spring follow
    const stiffness = 26.0;
    const damping = 8.4;
    velNdcX += ((targetX - curNdcX) * stiffness - velNdcX * damping) * clampedDt;
    velNdcY += ((targetY - curNdcY) * stiffness - velNdcY * damping) * clampedDt;
    curNdcX += velNdcX * clampedDt;
    curNdcY += velNdcY * clampedDt;

    tiltDeg = Math.max(-18, Math.min(18, velNdcX * 14.0));

    // Gaze subtly toward the actual cursor
    if (avatarCtrl && pointerInside) {
      try {
        avatarCtrl.gaze({
          x: Math.max(-1, Math.min(1, (cursorNdcX - curNdcX) * 6.0)),
          y: Math.max(-1, Math.min(1, (curNdcY - cursorNdcY) * 6.0))
        });
      } catch (_) {}
    }

    orbWorldDir = ndcToWorldDir(curNdcX, curNdcY, camYaw, camPitch, aspect, tanHalfFov);
    screenX = (curNdcX * 0.5 + 0.5) * 100;
    screenY = (0.5 - curNdcY * 0.5) * 100;
  }

  // Subtle organic breathing pulse on light intensity
  orbIntensity = 0.94 + Math.sin(tSec * 3.1) * 0.05;

  if (avatarEl) {
    if (!visible) {
      avatarEl.style.opacity = "0";
      avatarEl.style.pointerEvents = "none";
    } else {
      avatarEl.style.opacity = "1";
      avatarEl.style.pointerEvents = "auto";
      avatarEl.style.left = screenX.toFixed(2) + "%";
      avatarEl.style.top = screenY.toFixed(2) + "%";
      avatarEl.style.transform = `translate(-50%, -50%) rotate(${tiltDeg.toFixed(1)}deg)`;
    }
  }

  return {
    worldDir: orbWorldDir,
    intensity: orbIntensity,
    standby: inStandby,
    visible
  };
}

window.KokoAvatarOrb = {
  step,
  onPointerMove,
  onPointerLeave,
  isStandby: () => manualStandby || autoStandby,
  setStandby,
  toggleStandby: () => setStandby(!manualStandby),
  setShape,
  cycleShape,
  SHAPES: SHAPE_POOL
};
