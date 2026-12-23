// KOKO OS — Pure 360° WebGL Room (Day/Night window toggle, real depth/normal lighting, orbital avatar, auto-gyro on mobile, bottom-right VR/Contact menu)
(function () {
  const DATA = window.KOKO_DATA;
  const OS = window.KokoOS;
  const roomView = document.getElementById("room-view");
  const glCanvas = document.getElementById("room-gl");
  const gl = glCanvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
  const hsLayer = document.getElementById("hotspots");
  const gyroBtn = document.getElementById("gyro-btn");
  const gyroState = document.getElementById("gyro-state");
  const vrBtn = document.getElementById("vr-btn");
  const vrState = document.getElementById("vr-state");
  const vrOverlay = document.getElementById("vr-overlay");
  const fabTrigger = document.getElementById("room-fab-trigger");
  const fabPanel = document.getElementById("room-fab-panel");
  const roomContactBtn = document.getElementById("room-contact-btn");

  const PI = Math.PI;
  const TWO_PI = Math.PI * 2;
  const useMaps = DATA.assets.useMaps !== false;
  const hasNightTex = Boolean(DATA.assets.roomColorNight);
  const bandHalfLatDeg = DATA.assets.bandHalfLatDeg || 90;
  const bandHalfLat = (bandHalfLatDeg * PI) / 180;
  const maxPitch = bandHalfLatDeg < 80 ? 0.72 : 1.28;
  const baseYaw = (DATA.initialCamera.yawTargetU - 0.5) * TWO_PI;

  // Theme controller ("dark" = Night loft illuminated by orb, "light" = Day loft)
  let currentTheme = DATA.assets.defaultTheme || "dark";
  try {
    const saved = localStorage.getItem("koko_theme");
    if (saved === "dark" || saved === "light") currentTheme = saved;
  } catch (_) {}

  let targetNightMix = currentTheme === "dark" && hasNightTex ? 1.0 : 0.0;
  let nightMix = targetNightMix;
  let hsEls = [];

  function syncThemeHotspotLabels() {
    hsEls.forEach(h => {
      if (h.action === "theme") {
        const span = h.el.querySelector(".hs-label");
        if (span) span.textContent = currentTheme === "dark" ? "VENTANA · ☾ NOCHE" : "VENTANA · ☀ DÍA";
      }
    });
  }

  function applyTheme(theme, persist = true) {
    currentTheme = theme === "light" ? "light" : "dark";
    targetNightMix = currentTheme === "dark" && hasNightTex ? 1.0 : 0.0;
    document.documentElement.dataset.theme = currentTheme;
    syncThemeHotspotLabels();
    if (persist) {
      try { localStorage.setItem("koko_theme", currentTheme); } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent("koko:themechange", { detail: { theme: currentTheme } }));
  }

  window.KokoTheme = {
    get: () => currentTheme,
    set: (t) => applyTheme(t, true),
    toggle: () => applyTheme(currentTheme === "dark" ? "light" : "dark", true)
  };
  applyTheme(currentTheme, false);

  let yaw = baseYaw;
  let pitch = Math.max(-maxPitch, Math.min(maxPitch, DATA.initialCamera.pitch));
  let fovDeg = DATA.initialCamera.fovDeg;
  let velYaw = 0, velPitch = 0;
  let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0, downTime = 0;
  let vrMode = false, gyroEnabled = false, gyroBaseAlpha = null;
  let orbActive = 0;

  function setFabOpen(open) {
    if (!fabPanel || !fabTrigger) return;
    fabPanel.classList.toggle("hidden", !open);
    fabTrigger.classList.toggle("is-open", open);
    fabTrigger.setAttribute("aria-expanded", String(open));
  }
  if (fabTrigger && fabPanel) {
    fabTrigger.addEventListener("click", e => {
      e.stopPropagation();
      setFabOpen(fabPanel.classList.contains("hidden"));
    });
    document.addEventListener("click", e => {
      if (!e.target.closest("#room-fab-wrap")) setFabOpen(false);
    });
  }
  if (roomContactBtn) {
    roomContactBtn.addEventListener("click", () => {
      setFabOpen(false);
      OS.openContact();
    });
  }

  function runHotspotAction(action) {
    if (action === "os") OS.switchView("os");
    else if (action === "content") OS.openFolder("content");
    else if (action === "propio") OS.openFolder("propio");
    else if (action === "player") OS.togglePlayer(true);
    else if (action === "about") OS.openAbout();
    else if (action === "contact") OS.openContact();
    else if (action === "runner") OS.openRunner();
    else if (action === "theme") window.KokoTheme.toggle();
  }

  function uvToDir(u, v) {
    const lon = (u - 0.5) * TWO_PI;
    const lat = (0.5 - v) * (2.0 * bandHalfLat);
    const c = Math.cos(lat);
    return [c * Math.sin(lon), Math.sin(lat), -c * Math.cos(lon)];
  }

  hsEls = DATA.hotspots.map(h => {
    const btn = document.createElement("button");
    btn.className = h.action === "theme" ? "hotspot hs-theme" : "hotspot";
    btn.type = "button";
    const initLabel = h.action === "theme"
      ? (currentTheme === "dark" ? "VENTANA · ☾ NOCHE" : "VENTANA · ☀ DÍA")
      : h.label;
    btn.innerHTML = `<span class="hs-dot"></span><span class="hs-label">${initLabel}</span>`;
    btn.addEventListener("click", e => { e.stopPropagation(); runHotspotAction(h.action); });
    hsLayer.appendChild(btn);
    return { ...h, dir: uvToDir(h.u, h.v), el: btn };
  });

  function updateCursorNdc(e) {
    const r = glCanvas.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const my = 1 - ((e.clientY - r.top) / r.height) * 2;
    if (window.KokoAvatarOrb && window.KokoAvatarOrb.onPointerMove) {
      window.KokoAvatarOrb.onPointerMove(mx, my);
    }
  }

  // Direct mouse drag on 360° viewport
  roomView.addEventListener("pointerdown", e => {
    if (OS.getCurrentView() !== "room") return;
    if (e.target.closest(".hotspot") || e.target.closest(".avatar-customizer") || e.target.closest(".koko-avatar") || e.target.closest("#room-fab-wrap")) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
    velYaw = 0;
    velPitch = 0;
    updateCursorNdc(e);
    roomView.setPointerCapture(e.pointerId);
  });

  roomView.addEventListener("pointermove", e => {
    if (OS.getCurrentView() !== "room") return;
    updateCursorNdc(e);
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    const sens = (fovDeg / 75) * 0.0020;
    velYaw = -dx * sens;
    velPitch = dy * sens;
    yaw += velYaw;
    pitch = Math.max(-maxPitch, Math.min(maxPitch, pitch + velPitch));
  });

  function screenPxToUv(clientX, clientY) {
    const rect = glCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2.0 - 1.0;
    const ndcY = 1.0 - ((clientY - rect.top) / rect.height) * 2.0;
    const tanHalfFov = Math.tan((fovDeg * PI / 180) * 0.5);
    const aspect = rect.width / rect.height;
    let dx = ndcX * aspect * tanHalfFov;
    let dy = ndcY * tanHalfFov;
    let dz = -1.0;
    const il = 1.0 / Math.hypot(dx, dy, dz);
    dx *= il; dy *= il; dz *= il;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const d1x = dx, d1y = cp * dy - sp * dz, d1z = sp * dy + cp * dz;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const rdx = cy * d1x - sy * d1z;
    const rdy = d1y;
    const rdz = sy * d1x + cy * d1z;
    const lon = Math.atan2(rdx, -rdz);
    const lat = Math.asin(Math.max(-1.0, Math.min(1.0, rdy)));
    const u = lon / TWO_PI + 0.5;
    const v = 0.5 - lat / (2.0 * bandHalfLat);
    return { u: u - Math.floor(u), v };
  }
  const endDrag = (e) => {
    const wasTap = dragging && e && Math.hypot(e.clientX - downX, e.clientY - downY) < 7 && (performance.now() - downTime) < 350;
    dragging = false;
    if (wasTap && !vrMode && OS.getCurrentView() === "room") {
      const hit = screenPxToUv(e.clientX, e.clientY);
      if (hit && hit.u >= 0.1987 && hit.u <= 0.2217 && hit.v >= 0.5570 && hit.v <= 0.6080) {
        OS.switchView("os");
      } else if (hit && hit.u >= 0.6240 && hit.u <= 0.6668 && hit.v >= 0.5280 && hit.v <= 0.6235) {
        OS.openRunner();
      }
    }
  };
  roomView.addEventListener("pointerup", endDrag);
  roomView.addEventListener("pointercancel", endDrag);
  roomView.addEventListener("pointerleave", () => {
    dragging = false;
    if (window.KokoAvatarOrb && window.KokoAvatarOrb.onPointerLeave) {
      window.KokoAvatarOrb.onPointerLeave();
    }
  });

  roomView.addEventListener("wheel", e => {
    e.preventDefault();
    fovDeg = Math.max(42, Math.min(96, fovDeg + e.deltaY * 0.032));
  }, { passive: false });

  const vsSrc = `
    attribute vec2 aPos;
    varying vec2 vNdc;
    void main() {
      vNdc = aPos;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const fsSrc = `
    precision highp float;
    varying vec2 vNdc;
    uniform sampler2D uColorDay;
    uniform sampler2D uColorNight;
    uniform sampler2D uDepth;
    uniform sampler2D uNormal;
    uniform sampler2D uPcScreen;
    uniform float uPcTime;
    uniform vec3 uPcPos;
    uniform vec3 uPcFwd;
    uniform vec3 uPcGlowCol;
    uniform float uPcIntensity;
    uniform sampler2D uTvScreen;
    uniform vec3 uTvPos;
    uniform vec3 uTvFwd;
    uniform vec3 uTvGlowCol;
    uniform float uTvIntensity;
    uniform float uYaw;
    uniform float uPitch;
    uniform float uTanHalfFov;
    uniform float uAspect;
    uniform vec3 uOrbPos;
    uniform vec3 uOrbColor;
    uniform float uMouseActive;
    uniform float uBandHalfLat;
    uniform float uUseMaps;
    uniform float uNightMix;
    const float PI = 3.14159265359;
    const float TWO_PI = 6.28318530718;

    vec3 ndcToRay(vec2 ndc) {
      vec3 d = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));
      float cp = cos(uPitch), sp = sin(uPitch);
      vec3 d1 = vec3(d.x, cp * d.y - sp * d.z, sp * d.y + cp * d.z);
      float cy = cos(uYaw), sy = sin(uYaw);
      return normalize(vec3(cy * d1.x - sy * d1.z, d1.y, sy * d1.x + cy * d1.z));
    }

    vec2 rayToUv(vec3 rd) {
      float lon = atan(rd.x, -rd.z);
      float lat = asin(clamp(rd.y, -1.0, 1.0));
      float v = 0.5 - lat / (2.0 * uBandHalfLat);
      return vec2(fract(lon / TWO_PI + 0.5), clamp(v, 0.002, 0.998));
    }

    float getBandVisibility(vec3 rd) {
      if (uBandHalfLat >= 1.52) return 1.0;
      float absLat = abs(asin(clamp(rd.y, -1.0, 1.0)));
      return 1.0 - smoothstep(uBandHalfLat * 0.76, uBandHalfLat * 0.985, absLat);
    }

    float depthToDist(float d) {
      return 1.0 / (0.22 + clamp(d, 0.0, 1.0) * 0.92);
    }

    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    float orenNayar(vec3 N, vec3 L, vec3 V, float roughness) {
      float ndl = max(dot(N, L), 0.0);
      float ndv = max(dot(N, V), 0.0);
      float r2 = roughness * roughness;
      float A = 1.0 - 0.5 * (r2 / (r2 + 0.33));
      float B = 0.45 * (r2 / (r2 + 0.09));
      vec3 lProj = L - N * ndl;
      vec3 vProj = V - N * ndv;
      float cosPhi = dot(lProj, vProj) * inversesqrt(max(dot(lProj, lProj) * dot(vProj, vProj), 0.0001));
      float sinAlpha = sqrt(max(0.0, 1.0 - min(ndl, ndv) * min(ndl, ndv)));
      float tanBeta = sqrt(max(0.0, 1.0 - max(ndl, ndv) * max(ndl, ndv))) / max(max(ndl, ndv), 0.001);
      return ndl * (A + B * max(0.0, cosPhi) * sinAlpha * tanBeta);
    }

    vec3 acesToneMap(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 rd = ndcToRay(vNdc);
      vec2 uv = rayToUv(rd);

      float bandVis = getBandVisibility(rd);
      vec3 daySrgb = texture2D(uColorDay, uv).rgb;
      vec3 nightSrgb = texture2D(uColorNight, uv).rgb;
      vec3 dayLin = pow(max(daySrgb, vec3(0.0001)), vec3(2.2));
      vec3 nightLin = pow(max(nightSrgb, vec3(0.0001)), vec3(2.2));

      vec3 baseAmbientAlbedo = mix(dayLin, nightLin, uNightMix);
      vec3 litAlbedo = mix(dayLin, min(nightLin * 3.8, vec3(0.95)), uNightMix);

      float depth = uUseMaps > 0.5 ? texture2D(uDepth, uv).r : 0.55;
      float distF = depthToDist(depth);
      vec3 posF = rd * distF;

      float lon = atan(rd.x, -rd.z);
      vec3 horizIn = vec3(-sin(lon), 0.0, cos(lon));
      vec3 horizLeft = vec3(-cos(lon), 0.0, -sin(lon));
      vec3 worldUp = vec3(0.0, 1.0, 0.0);

      vec3 nTex = uUseMaps > 0.5 ? (texture2D(uNormal, uv).rgb * 2.0 - 1.0) : vec3(0.0, 0.0, 1.0);
      vec3 worldN = normalize(horizLeft * nTex.x + worldUp * nTex.y + horizIn * nTex.z);

      float cavityAO = 1.0;
      if (uUseMaps > 0.5) {
        vec2 texel = vec2(1.0 / 4096.0, 1.0 / 1024.0) * 3.0;
        float dAvg = 0.25 * (
          texture2D(uDepth, uv + vec2(texel.x, 0.0)).r +
          texture2D(uDepth, uv - vec2(texel.x, 0.0)).r +
          texture2D(uDepth, uv + vec2(0.0, texel.y)).r +
          texture2D(uDepth, uv - vec2(0.0, texel.y)).r
        );
        cavityAO = clamp(1.0 - max(0.0, dAvg - depth) * 4.5, 0.68, 1.0);
      }

      float idleAmbient = mix(1.02, 0.48, uNightMix);
      float orbAmbient = uUseMaps > 0.5 ? mix(0.28, 0.045, uNightMix) : mix(0.62, 0.14, uNightMix);
      vec3 linearCol = baseAmbientAlbedo * mix(idleAmbient, orbAmbient, uMouseActive) * cavityAO;

      float orbCoreMask = 0.0;
      float orbHaloMask = 0.0;

      if (uMouseActive > 0.005) {
        vec3 posOrb = uOrbPos;
        vec3 toOrb = posOrb - posF;
        float d = length(toOrb);
        vec3 L = toOrb / max(d, 0.0001);
        vec3 V = -rd;
        float atten = 1.0 / (1.0 + 4.0 * d * d + 6.5 * d * d * d * d);

        float shadow = 1.0;
        if (uUseMaps > 0.5 && d > 0.04 && d < 2.2) {
          float jitter = ign(gl_FragCoord.xy);
          float vis = 1.0;
          for (int i = 0; i < 24; i++) {
            float t = (float(i) + jitter) / 24.0;
            if (t > 0.05 && t < 0.94) {
              vec3 p = mix(posF, posOrb, t);
              float rSample = length(p);
              vec2 uvS = rayToUv(p / max(rSample, 0.0001));
              float dSurf = depthToDist(texture2D(uDepth, uvS).r);
              float pen = rSample - dSurf;
              float hit = smoothstep(0.025, 0.14, pen) * (1.0 - smoothstep(0.50, 0.95, pen));
              vis *= (1.0 - hit * 0.32);
            }
          }
          shadow = clamp(vis, 0.03, 1.0);
        }

        float rawNdl = dot(worldN, L);
        float diffuse = orenNayar(worldN, L, V, 0.88);
        float selfShadow = smoothstep(-0.08, 0.28, rawNdl);
        float finalShadow = shadow * mix(0.16, 1.0, selfShadow);
        float ndv = max(dot(worldN, V), 0.0);
        float fabricSheen = pow(1.0 - ndv, 3.2) * max(rawNdl, 0.0) * 0.09;

        vec3 orbColor = mix(uOrbColor * 0.92, min(uOrbColor * 1.12 + vec3(0.06), vec3(1.0)), uNightMix);
        float directGain = uUseMaps > 0.5 ? mix(1.65, 2.35, uNightMix) : 0.95;
        vec3 direct = litAlbedo * orbColor * (diffuse * directGain + fabricSheen) * atten * finalShadow;

        float giAtten = 1.0 / (1.0 + 1.35 * d * d);
        float wrapNdl = max(0.0, (rawNdl + 0.72) / 1.72);
        vec3 hemiTint = mix(uOrbColor * 0.24, uOrbColor * 0.14 + vec3(0.04), worldN.y * 0.5 + 0.5);
        vec3 giBounce = litAlbedo * (orbColor * wrapNdl * 0.22 + hemiTint * 0.10) * giAtten * cavityAO;

        linearCol += (direct + giBounce) * uMouseActive;

        float tClosest = dot(posOrb, rd);
        if (tClosest > 0.0) {
          vec3 closestPt = rd * tClosest;
          float distToOrb = length(closestPt - posOrb);
          float orbDist = max(length(posOrb), 0.35);
          // Smooth occlusion fade instead of a hard depth cut
          float occFade = smoothstep(-0.08, 0.16, distF - tClosest);
          float normD = distToOrb / (0.14 + orbDist * 0.06);
          orbCoreMask = exp(-normD * normD * 7.5) * 0.26 * occFade * uMouseActive;
          orbHaloMask = exp(-normD * normD * 2.2) * mix(0.26, 0.42, uNightMix) * occFade * uMouseActive;
        }
      }

      // Dynamic PC monitor emissive light illuminating the desk, keyboard, chair, and surrounding wall
      {
        vec3 toPc = uPcPos - posF;
        float dPc = length(toPc);
        vec3 LPc = toPc / max(dPc, 0.0001);
        float frontFacing = smoothstep(-0.22, 0.55, dot(-LPc, uPcFwd));
        float pcPulse = 0.94 + 0.06 * sin(uPcTime * 1.8);
        float pcAtten = (1.0 / (1.0 + 7.2 * dPc * dPc + 16.0 * dPc * dPc * dPc * dPc)) * frontFacing;
        float pcNdl = max(dot(worldN, LPc), 0.0);
        float pcWrap = max(0.0, (dot(worldN, LPc) + 0.45) / 1.45);
        float pcStrength = mix(0.45, 1.85, uNightMix) * pcPulse * uPcIntensity;
        linearCol += litAlbedo * uPcGlowCol * (pcNdl * 0.78 + pcWrap * 0.22) * pcAtten * pcStrength;
      }

      // Dynamic TV screen emissive light bouncing onto the sofa, floor, table, and wall
      {
        vec3 toTv = uTvPos - posF;
        float dTv = length(toTv);
        vec3 LTv = toTv / max(dTv, 0.0001);
        float tvFrontFacing = smoothstep(-0.20, 0.52, dot(-LTv, uTvFwd));
        float tvPulse = 0.92 + 0.08 * sin(uPcTime * 2.4 + 1.1);
        float tvAtten = (1.0 / (1.0 + 3.8 * dTv * dTv + 5.8 * dTv * dTv * dTv * dTv)) * tvFrontFacing;
        float tvNdl = max(dot(worldN, LTv), 0.0);
        float tvWrap = max(0.0, (dot(worldN, LTv) + 0.48) / 1.48);
        float tvStrength = mix(0.42, 1.75, uNightMix) * tvPulse * uTvIntensity;
        linearCol += litAlbedo * uTvGlowCol * (tvNdl * 0.76 + tvWrap * 0.24) * tvAtten * tvStrength;
      }

      vec3 mapped = acesToneMap(linearCol);
      vec3 finalSrgb = pow(mapped, vec3(1.0 / 2.2));
      vec3 orbHaloCol = uOrbColor * 0.85;
      vec3 orbCoreCol = min(uOrbColor + vec3(0.18), vec3(1.0));
      finalSrgb = clamp(finalSrgb + orbHaloCol * orbHaloMask, 0.0, 1.0);
      finalSrgb = mix(finalSrgb, orbCoreCol, clamp(orbCoreMask * 0.90, 0.0, 0.90));

      // Always-on live KOKO OS desktop mapped directly onto the iMac monitor perspective quad
      float pcU0 = 0.19873;
      float pcU1 = 0.22168;
      if (uv.x >= pcU0 && uv.x <= pcU1) {
        float sx = (uv.x - pcU0) / (pcU1 - pcU0);
        float pcVTop = mix(0.55762, 0.55859, sx);
        float pcVBot = mix(0.60547, 0.60742, sx);
        if (uv.y >= pcVTop && uv.y <= pcVBot) {
          float sy = (uv.y - pcVTop) / (pcVBot - pcVTop);
          vec2 scrUv = vec2(sx, sy);
          vec3 scrCol = texture2D(uPcScreen, scrUv).rgb;
          // Subtle glass sheen + backlit glow boost
          float edgeX = smoothstep(0.0, 0.025, sx) * smoothstep(1.0, 0.975, sx);
          float edgeY = smoothstep(0.0, 0.04, sy) * smoothstep(1.0, 0.96, sy);
          float scrMask = edgeX * edgeY;
          float sheen = pow(clamp(1.0 - (sx * 0.65 + sy * 0.55), 0.0, 1.0), 3.0) * 0.08;
          vec3 litScr = clamp(scrCol * mix(1.06, 1.18, uNightMix) + vec3(sheen), 0.0, 1.0);
          finalSrgb = mix(finalSrgb, litScr, scrMask * 0.97);
        }
      }

      // Always-on live RUNNER.app arcade preview mapped onto the TV screen perspective quad
      float tvU0 = 0.62402;
      float tvU1 = 0.66675;
      if (uv.x >= tvU0 && uv.x <= tvU1) {
        float sx = (uv.x - tvU0) / (tvU1 - tvU0);
        float tvVTop = mix(0.52930, 0.52832, sx);
        float tvVBot = mix(0.62012, 0.62305, sx);
        if (uv.y >= tvVTop && uv.y <= tvVBot) {
          float sy = (uv.y - tvVTop) / (tvVBot - tvVTop);
          vec2 tvScrUv = vec2(sx, sy);
          vec3 tvCol = texture2D(uTvScreen, tvScrUv).rgb;
          float edgeX = smoothstep(0.0, 0.018, sx) * smoothstep(1.0, 0.982, sx);
          float edgeY = smoothstep(0.0, 0.028, sy) * smoothstep(1.0, 0.972, sy);
          float tvMask = edgeX * edgeY;
          float tvSheen = pow(clamp(1.0 - (sx * 0.62 + sy * 0.52), 0.0, 1.0), 3.0) * 0.06;
          vec3 litTv = clamp(tvCol * mix(1.05, 1.20, uNightMix) + vec3(tvSheen), 0.0, 1.0);
          finalSrgb = mix(finalSrgb, litTv, tvMask * 0.97);
        }
      }

      finalSrgb *= bandVis;
      gl_FragColor = vec4(finalSrgb, 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(s));
    }
    return s;
  }

  let uYawL, uPitchL, uFovL, uAspectL, uOrbPosL, uOrbColorL, uMouseActiveL, uBandHalfLatL, uUseMapsL, uNightMixL, uPcTimeL, uPcPosL, uPcFwdL, uPcGlowColL, uPcIntensityL, uTvPosL, uTvFwdL, uTvGlowColL, uTvIntensityL, pcTex = null, pcCanvas = null, pcCtx = null, lastPcDraw = 0, tvTex = null, tvCanvas = null, tvCtx = null, lastTvDraw = 0, glReady = false, currentPossess = null;
  function initWebGL() {
    if (!gl) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uYawL = gl.getUniformLocation(prog, "uYaw");
    uPitchL = gl.getUniformLocation(prog, "uPitch");
    uFovL = gl.getUniformLocation(prog, "uTanHalfFov");
    uAspectL = gl.getUniformLocation(prog, "uAspect");
    uOrbPosL = gl.getUniformLocation(prog, "uOrbPos");
    uOrbColorL = gl.getUniformLocation(prog, "uOrbColor");
    uMouseActiveL = gl.getUniformLocation(prog, "uMouseActive");
    uBandHalfLatL = gl.getUniformLocation(prog, "uBandHalfLat");
    uUseMapsL = gl.getUniformLocation(prog, "uUseMaps");
    uNightMixL = gl.getUniformLocation(prog, "uNightMix");
    uPcTimeL = gl.getUniformLocation(prog, "uPcTime");
    uPcPosL = gl.getUniformLocation(prog, "uPcPos");
    uPcFwdL = gl.getUniformLocation(prog, "uPcFwd");
    uPcGlowColL = gl.getUniformLocation(prog, "uPcGlowCol");
    uPcIntensityL = gl.getUniformLocation(prog, "uPcIntensity");
    gl.uniform3f(uPcGlowColL, 0.83, 0.96, 0.46);
    gl.uniform1f(uPcIntensityL, 1.0);

    // Monitor world position (slightly in front of the glass at u=0.2102, v=0.5825, dist=1.34)
    const pcDir = uvToDir(0.2102, 0.5825);
    gl.uniform3f(uPcPosL, pcDir[0] * 1.34, pcDir[1] * 1.34, pcDir[2] * 1.34);
    gl.uniform3f(uPcFwdL, -pcDir[0], -pcDir[1], -pcDir[2]);

    // Offscreen 512x288 live mini KOKO OS desktop canvas (TEXTURE4)
    pcCanvas = document.createElement("canvas");
    pcCanvas.width = 512;
    pcCanvas.height = 288;
    pcCtx = pcCanvas.getContext("2d");
    pcTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, pcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    drawPcScreenCanvas();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pcCanvas);
    gl.uniform1i(gl.getUniformLocation(prog, "uPcScreen"), 4);

    // TV screen uniforms & world position (u=0.6454, v=0.5752, dist=1.76)
    uTvPosL = gl.getUniformLocation(prog, "uTvPos");
    uTvFwdL = gl.getUniformLocation(prog, "uTvFwd");
    uTvGlowColL = gl.getUniformLocation(prog, "uTvGlowCol");
    uTvIntensityL = gl.getUniformLocation(prog, "uTvIntensity");
    gl.uniform3f(uTvGlowColL, 0.55, 0.90, 0.84);
    gl.uniform1f(uTvIntensityL, 1.0);
    const tvDir = uvToDir(0.6454, 0.5752);
    gl.uniform3f(uTvPosL, tvDir[0] * 1.76, tvDir[1] * 1.76, tvDir[2] * 1.76);
    gl.uniform3f(uTvFwdL, -tvDir[0], -tvDir[1], -tvDir[2]);

    // Offscreen 512x288 live mini RUNNER.app arcade canvas (TEXTURE5)
    tvCanvas = document.createElement("canvas");
    tvCanvas.width = 512;
    tvCanvas.height = 288;
    tvCtx = tvCanvas.getContext("2d");
    tvTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, tvTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    drawTvScreenCanvas();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tvCanvas);
    gl.uniform1i(gl.getUniformLocation(prog, "uTvScreen"), 5);

    gl.uniform1f(uBandHalfLatL, bandHalfLat);
    gl.uniform1f(uUseMapsL, useMaps ? 1.0 : 0.0);
    gl.uniform1f(uNightMixL, nightMix);

    const bindDummyTex = (unit, name, r, g, b) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b]));
      gl.uniform1i(gl.getUniformLocation(prog, name), unit);
    };

    const requiredCount = 1 + (hasNightTex ? 1 : 0) + (useMaps ? 2 : 0);
    let loaded = 0;
    const loadTex = (unit, name, src) => {
      const tex = gl.createTexture();
      const img = new Image();
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.uniform1i(gl.getUniformLocation(prog, name), unit);
        if (name === "uDepth") {
          try {
            const natW = img.naturalWidth || img.width || 1024;
            const natH = img.naturalHeight || img.height || 512;
            const maxW = 4096;
            const scale = natW > maxW ? (maxW / natW) : 1;
            const dw = Math.max(512, Math.round(natW * scale));
            const dh = Math.max(128, Math.round(natH * scale));
            const dc = document.createElement("canvas");
            dc.width = dw; dc.height = dh;
            const dctx = dc.getContext("2d");
            dctx.imageSmoothingEnabled = true;
            dctx.imageSmoothingQuality = "high";
            dctx.drawImage(img, 0, 0, dw, dh);
            const px = dctx.getImageData(0, 0, dw, dh).data;
            window.__KOKO_DEPTH_CACHE__ = { px, w: dw, h: dh };
            if (window.KokoAvatarOrb && window.KokoAvatarOrb.setDepthMap) {
              window.KokoAvatarOrb.setDepthMap(px, dw, dh);
            }
          } catch (_) {}
        }
        if (++loaded === requiredCount) glReady = true;
      };
      img.src = src;
    };

    loadTex(0, "uColorDay", DATA.assets.roomColor);
    if (hasNightTex) loadTex(3, "uColorNight", DATA.assets.roomColorNight);
    else bindDummyTex(3, "uColorNight", 32, 32, 32);

    if (useMaps) {
      loadTex(1, "uNormal", DATA.assets.roomNormal);
      loadTex(2, "uDepth", DATA.assets.roomDepth);
    } else {
      bindDummyTex(1, "uNormal", 128, 128, 255);
      bindDummyTex(2, "uDepth", 140, 140, 140);
    }
  }
  initWebGL();

  function resizeRoom() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    glCanvas.width = roomView.clientWidth * dpr;
    glCanvas.height = roomView.clientHeight * dpr;
    if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  }
  window.addEventListener("resize", resizeRoom);
  resizeRoom();

  function drawPcScreenCanvas() {
    if (!pcCtx || !pcCanvas) return;
    const W = pcCanvas.width, H = pcCanvas.height;
    const isLight = currentTheme === "light";

    // Wallpaper gradient matching KOKO OS theme
    const bg = pcCtx.createLinearGradient(0, 0, W, H);
    if (isLight) {
      bg.addColorStop(0, "#e4e8ee");
      bg.addColorStop(0.5, "#cfd6e0");
      bg.addColorStop(1, "#eaeef3");
    } else {
      bg.addColorStop(0, "#0b0d12");
      bg.addColorStop(0.5, "#151a24");
      bg.addColorStop(1, "#090b10");
    }
    pcCtx.fillStyle = bg;
    pcCtx.fillRect(0, 0, W, H);

    // Soft ambient lime/mint wallpaper blobs
    const g1 = pcCtx.createRadialGradient(W * 0.25, H * 0.3, 0, W * 0.25, H * 0.3, 180);
    g1.addColorStop(0, isLight ? "rgba(212,246,91,0.42)" : "rgba(212,246,91,0.28)");
    g1.addColorStop(1, "rgba(0,0,0,0)");
    pcCtx.fillStyle = g1;
    pcCtx.fillRect(0, 0, W, H);

    const g2 = pcCtx.createRadialGradient(W * 0.78, H * 0.62, 0, W * 0.78, H * 0.62, 160);
    g2.addColorStop(0, isLight ? "rgba(139,230,213,0.35)" : "rgba(139,230,213,0.24)");
    g2.addColorStop(1, "rgba(0,0,0,0)");
    pcCtx.fillStyle = g2;
    pcCtx.fillRect(0, 0, W, H);

    // Subtle wallpaper grid
    pcCtx.strokeStyle = isLight ? "rgba(15,18,23,0.06)" : "rgba(255,255,255,0.055)";
    pcCtx.lineWidth = 1;
    for (let x = 0; x < W; x += 28) {
      pcCtx.beginPath(); pcCtx.moveTo(x, 0); pcCtx.lineTo(x, H); pcCtx.stroke();
    }
    for (let y = 0; y < H; y += 28) {
      pcCtx.beginPath(); pcCtx.moveTo(0, y); pcCtx.lineTo(W, y); pcCtx.stroke();
    }

    // Left column mini app icons
    const leftColors = ["#fb923c", "#38bdf8", "#a855f7", "#e5e7eb", "#34d399", "#1f2937"];
    leftColors.forEach((col, i) => {
      const ix = 22 + (i >= 4 ? 40 : 0);
      const iy = 22 + (i % 4) * 50;
      pcCtx.fillStyle = col;
      pcCtx.beginPath();
      pcCtx.roundRect(ix, iy, 28, 28, 8);
      pcCtx.fill();
      pcCtx.fillStyle = isLight ? "rgba(15,18,23,0.28)" : "rgba(255,255,255,0.22)";
      pcCtx.fillRect(ix + 2, iy + 32, 24, 4);
    });

    // Right column AI icons (Gemini, Claude, Muse) + Trash
    const rightIcons = [
      { y: 22, c: "#1e293b" },
      { y: 72, c: "#f5e6d3" },
      { y: 122, c: "#e5e7eb" },
      { y: 196, c: "rgba(255,255,255,0.28)" }
    ];
    rightIcons.forEach(it => {
      pcCtx.fillStyle = it.c;
      pcCtx.beginPath();
      pcCtx.roundRect(W - 50, it.y, 28, 28, 8);
      pcCtx.fill();
    });

    // Centered KOKO Acid Lime 2x2 clock squircle with live ticking analog hands
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = d.getSeconds();
    const sq = 132, sx = (W - sq) * 0.5, sy = (H - sq) * 0.5 - 16;
    pcCtx.save();
    pcCtx.beginPath();
    pcCtx.roundRect(sx, sy, sq, sq, 30);
    pcCtx.fillStyle = "#d4f65b";
    pcCtx.fill();
    pcCtx.clip();

    // Stretched 2x2 digits
    pcCtx.fillStyle = "#0b0d09";
    pcCtx.font = "900 54px 'Unbounded', 'Plus Jakarta Sans', sans-serif";
    pcCtx.textAlign = "center";
    pcCtx.textBaseline = "middle";
    const coords = [
      [hh[0], sx + sq * 0.27, sy + sq * 0.26],
      [hh[1], sx + sq * 0.73, sy + sq * 0.26],
      [mm[0], sx + sq * 0.27, sy + sq * 0.74],
      [mm[1], sx + sq * 0.73, sy + sq * 0.74]
    ];
    coords.forEach(([ch, cx, cy]) => {
      pcCtx.save();
      pcCtx.translate(cx, cy);
      pcCtx.scale(1.04, 1.48);
      pcCtx.fillText(ch, 0, 2);
      pcCtx.restore();
    });

    // White overlaid analog hands
    const ocx = sx + sq * 0.5, ocy = sy + sq * 0.5;
    const hAng = (((d.getHours() % 12) + d.getMinutes() / 60) * 30 - 90) * (PI / 180);
    const mAng = ((d.getMinutes() + ss / 60) * 6 - 90) * (PI / 180);
    pcCtx.strokeStyle = "#ffffff";
    pcCtx.lineCap = "round";
    pcCtx.lineWidth = 4;
    pcCtx.beginPath(); pcCtx.moveTo(ocx, ocy); pcCtx.lineTo(ocx + Math.cos(hAng) * 34, ocy + Math.sin(hAng) * 34); pcCtx.stroke();
    pcCtx.lineWidth = 2.8;
    pcCtx.beginPath(); pcCtx.moveTo(ocx, ocy); pcCtx.lineTo(ocx + Math.cos(mAng) * 48, ocy + Math.sin(mAng) * 48); pcCtx.stroke();
    pcCtx.fillStyle = "#ffffff";
    pcCtx.beginPath(); pcCtx.arc(ocx, ocy, 4, 0, TWO_PI); pcCtx.fill();
    pcCtx.restore();

    // Bottom Liquid Glass Dock pill
    const dockW = 166, dockH = 34, dx = (W - dockW) * 0.5, dy = H - 46;
    pcCtx.fillStyle = isLight ? "rgba(255,255,255,0.68)" : "rgba(20,24,32,0.72)";
    pcCtx.strokeStyle = isLight ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.22)";
    pcCtx.lineWidth = 1.5;
    pcCtx.beginPath();
    pcCtx.roundRect(dx, dy, dockW, dockH, 14);
    pcCtx.fill();
    pcCtx.stroke();
    const dCols = ["#17191f", "#8be6d5", "#e5e7eb", "#d4f65b"];
    dCols.forEach((c, idx) => {
      const ix = dx + 14 + idx * 36 + (idx === 3 ? 6 : 0);
      pcCtx.fillStyle = c;
      pcCtx.beginPath();
      pcCtx.roundRect(ix, dy + 6, 22, 22, 7);
      pcCtx.fill();
    });

    // Possession overlay: ONLY the avatar's animated eyes take over the PC monitor
    if (currentPossess && (!currentPossess.target || currentPossess.target === "pc")) {
      drawPossessionOverlay(pcCtx, W, H, currentPossess);
    }
  }

  function drawPossessionOverlay(ctx, W, H, possess) {
    if (!possess || !(possess.phase === "inside" || possess.phase === "enter" || possess.phase === "exit")) return;
    const ph = possess.phase;
    const pColor = possess.colorHex || "#d4f65b";
    const rgb = possess.colorRgb || [0.83, 0.96, 0.36];
    const cr = Math.round(rgb[0] * 255);
    const cg = Math.round(rgb[1] * 255);
    const cb = Math.round(rgb[2] * 255);

    let fade = 1.0;
    if (ph === "enter") fade = Math.max(0, (possess.progress - 0.55) / 0.45);
    else if (ph === "exit") fade = Math.max(0, 1.0 - possess.progress * 1.9);

    if (fade > 0.01) {
      ctx.fillStyle = `rgba(5, 7, 10, ${(0.91 * fade).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);

      const aura = ctx.createRadialGradient(W * 0.5, H * 0.5, 10, W * 0.5, H * 0.5, 195);
      aura.addColorStop(0, `rgba(${cr},${cg},${cb},${(0.32 * fade).toFixed(3)})`);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = `rgba(255,255,255,${(0.035 * fade).toFixed(3)})`;
      for (let y = 0; y < H; y += 6) {
        ctx.fillRect(0, y, W, 1.5);
      }

      const gazeX = (possess.eyeX || 0) * 38;
      const gazeY = (possess.eyeY || 0) * 24;
      const blink = possess.blink || 0;
      const eyeOpen = Math.max(0.08, 1.0 - Math.sin(blink * PI));
      const breathe = 1.0 + Math.sin(performance.now() * 0.005) * 0.04;
      const eyeW = 54 * breathe;
      const eyeH = 74 * breathe * eyeOpen;
      const eyeGap = 72;
      const cy = H * 0.5 + gazeY;

      ctx.save();
      ctx.shadowColor = pColor;
      ctx.shadowBlur = 28 * fade;
      ctx.fillStyle = pColor;
      ctx.strokeStyle = pColor;
      ctx.globalAlpha = fade;

      [-1, 1].forEach(side => {
        const ex = W * 0.5 + side * eyeGap + gazeX;
        if (possess.happy > 0.5 && eyeOpen > 0.45) {
          ctx.lineWidth = 14;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(ex, cy + 16, 28 * breathe, PI * 1.12, PI * 1.88);
          ctx.stroke();
        } else {
          ctx.beginPath();
          const rx = eyeW * 0.5;
          const ry = Math.max(4, eyeH * 0.5);
          ctx.roundRect(ex - rx, cy - ry, eyeW, Math.max(8, eyeH), Math.min(rx, ry));
          ctx.fill();

          if (eyeOpen > 0.5) {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.85)";
            ctx.beginPath();
            ctx.arc(ex - eyeW * 0.16, cy - eyeH * 0.2, 6, 0, TWO_PI);
            ctx.fill();
            ctx.restore();
          }
        }
      });
      ctx.restore();
    }

    const rip = possess.ripple || 0;
    if (rip > 0.02) {
      const rad = (ph === "enter" ? possess.progress : (1 - possess.progress)) * 210 + 24;
      ctx.save();
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${(rip * 0.9).toFixed(3)})`;
      ctx.lineWidth = 4 + rip * 4;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, rad, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTvScreenCanvas() {
    if (!tvCtx || !tvCanvas) return;
    const W = tvCanvas.width, H = tvCanvas.height;
    const t = performance.now() * 0.001;

    // Brutalist dark arcade sky
    const bg = tvCtx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#090c12");
    bg.addColorStop(0.62, "#101a24");
    bg.addColorStop(1, "#0a1412");
    tvCtx.fillStyle = bg;
    tvCtx.fillRect(0, 0, W, H);

    // Subtle glowing horizon sun/moon
    const sunG = tvCtx.createRadialGradient(W * 0.72, H * 0.52, 8, W * 0.72, H * 0.52, 115);
    sunG.addColorStop(0, "rgba(139, 230, 213, 0.34)");
    sunG.addColorStop(0.5, "rgba(212, 246, 91, 0.12)");
    sunG.addColorStop(1, "rgba(0,0,0,0)");
    tvCtx.fillStyle = sunG;
    tvCtx.fillRect(0, 0, W, H);

    // Scrolling perspective floor grid
    const horizonY = H * 0.70;
    tvCtx.strokeStyle = "rgba(139, 230, 213, 0.24)";
    tvCtx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const f = ((i / 6) + (t * 0.45)) % 1;
      const gy = horizonY + f * f * (H - horizonY);
      tvCtx.beginPath(); tvCtx.moveTo(0, gy); tvCtx.lineTo(W, gy); tvCtx.stroke();
    }
    const scrollOff = (t * 140) % 48;
    for (let x = -48; x <= W + 48; x += 48) {
      const bx = x - scrollOff;
      tvCtx.beginPath();
      tvCtx.moveTo(W * 0.5 + (bx - W * 0.5) * 0.32, horizonY);
      tvCtx.lineTo(bx, H);
      tvCtx.stroke();
    }

    // Horizon laser bar
    tvCtx.fillStyle = "#d4f65b";
    tvCtx.fillRect(0, horizonY - 2, W, 3.5);

    // Obstacles scrolling left
    const obsSpeed = 195;
    const period = 360;
    const obs1X = W - ((t * obsSpeed) % period);
    const obs2X = W - (((t * obsSpeed) + 190) % period);
    const runnerX = 112;

    // Jump arc when an obstacle approaches the runner
    let jumpH = 0;
    [obs1X, obs2X].forEach(ox => {
      const dist = ox - runnerX;
      if (dist > -45 && dist < 85) {
        const u = 1.0 - Math.abs((dist - 20) / 65);
        if (u > 0) jumpH = Math.max(jumpH, Math.sin(u * PI * 0.85) * 68);
      }
    });

    // Draw obstacles
    [[obs1X, 26, 38, "#ff6b6b"], [obs2X, 22, 28, "#8be6d5"]].forEach(([ox, ow, oh, col]) => {
      tvCtx.save();
      tvCtx.fillStyle = col;
      tvCtx.shadowColor = col;
      tvCtx.shadowBlur = 12;
      tvCtx.beginPath();
      tvCtx.roundRect(ox, horizonY - oh - 2, ow, oh, 6);
      tvCtx.fill();
      tvCtx.restore();
    });

    // Mini running orb player
    const ry = horizonY - 22 - jumpH;
    tvCtx.save();
    tvCtx.fillStyle = "#d4f65b";
    tvCtx.shadowColor = "#d4f65b";
    tvCtx.shadowBlur = 18;
    tvCtx.beginPath();
    tvCtx.arc(runnerX, ry, 18, 0, TWO_PI);
    tvCtx.fill();
    tvCtx.shadowBlur = 0;
    tvCtx.fillStyle = "#0b0d09";
    tvCtx.fillRect(runnerX + 3, ry - 6, 4.5, 9);
    tvCtx.fillRect(runnerX + 10, ry - 6, 4.5, 9);
    tvCtx.restore();

    // HUD: RUNNER.app title + live score
    tvCtx.fillStyle = "rgba(255,255,255,0.92)";
    tvCtx.font = "800 26px 'Unbounded', 'Plus Jakarta Sans', sans-serif";
    tvCtx.textAlign = "left";
    tvCtx.fillText("RUNNER", 28, 48);
    tvCtx.fillStyle = "#d4f65b";
    tvCtx.font = "700 13px 'JetBrains Mono', monospace";
    tvCtx.fillText(".APP  //  CLICK PARA JUGAR", 28, 70);

    const score = String(Math.floor(t * 28) % 99999).padStart(5, "0");
    tvCtx.textAlign = "right";
    tvCtx.fillStyle = "#8be6d5";
    tvCtx.font = "700 20px 'JetBrains Mono', monospace";
    tvCtx.fillText(score, W - 28, 48);
    tvCtx.fillStyle = "rgba(255,255,255,0.5)";
    tvCtx.font = "600 11px 'JetBrains Mono', monospace";
    tvCtx.fillText("LIVE ARCADE", W - 28, 66);

    // Subtle CRT scanlines
    tvCtx.fillStyle = "rgba(255,255,255,0.032)";
    for (let y = 0; y < H; y += 6) {
      tvCtx.fillRect(0, y, W, 1.5);
    }

    // Possession overlay: ONLY the avatar's animated eyes take over the TV
    if (currentPossess && currentPossess.target === "tv") {
      drawPossessionOverlay(tvCtx, W, H, currentPossess);
    }
  }

  function renderRoom() {
    if (OS.getCurrentView() === "room" && glReady) {
      if (!dragging) {
        yaw += velYaw;
        pitch = Math.max(-maxPitch, Math.min(maxPitch, pitch + velPitch));
        velYaw *= 0.88;
        velPitch *= 0.88;
      }

      const nowMs = performance.now();
      const dtSec = renderRoom._lastNow ? (nowMs - renderRoom._lastNow) * 0.001 : 0.016;
      renderRoom._lastNow = nowMs;

      nightMix += (targetNightMix - nightMix) * 0.08;

      const tanHalfFov = Math.tan((fovDeg * PI / 180) * 0.5);
      const aspect = vrMode
        ? (glCanvas.width * 0.5) / Math.max(1, glCanvas.height)
        : glCanvas.width / Math.max(1, glCanvas.height);

      let orbPos = [Math.sin(yaw) * 1.15, Math.sin(pitch) * 1.15, -Math.cos(yaw) * 1.15];
      let orbCol = [0.83, 0.96, 0.36];
      let lightStrength = 0.94;
      let orbVisible = false;
      currentPossess = null;
      if (window.KokoAvatarOrb) {
        const av = window.KokoAvatarOrb.step(nowMs, dtSec, {
          yaw, pitch, aspect, tanHalfFov, vrMode, viewActive: true,
          viewportW: roomView.clientWidth, viewportH: roomView.clientHeight
        });
        if (av.worldPos) orbPos = av.worldPos;
        if (av.colorRgb) orbCol = av.colorRgb;
        lightStrength = av.intensity;
        orbVisible = Boolean(av.visible);
        if (av.possession) currentPossess = av.possession;
      }
      orbActive += (lightStrength - orbActive) * 0.14;

      const isPossessingAny = Boolean(currentPossess && (currentPossess.phase === "inside" || currentPossess.phase === "enter" || currentPossess.phase === "exit"));
      const isPossessingPc = isPossessingAny && (!currentPossess.target || currentPossess.target === "pc");
      const isPossessingTv = isPossessingAny && currentPossess.target === "tv";
      const tSecNow = nowMs * 0.001;

      if (isPossessingPc && currentPossess.colorRgb) {
        const pr = currentPossess.colorRgb;
        const boost = currentPossess.phase === "inside" ? 1.55 : (1.1 + (currentPossess.ripple || 0) * 0.9);
        gl.uniform3f(uPcGlowColL, pr[0], pr[1], pr[2]);
        gl.uniform1f(uPcIntensityL, boost);
      } else {
        const mMix = 0.35 + 0.25 * Math.sin(tSecNow * 0.65);
        gl.uniform3f(uPcGlowColL, 0.83 + (0.72 - 0.83) * mMix, 0.96 + (0.94 - 0.96) * mMix, 0.46 + (0.86 - 0.46) * mMix);
        gl.uniform1f(uPcIntensityL, 1.0);
      }

      if (isPossessingTv && currentPossess.colorRgb) {
        const tr = currentPossess.colorRgb;
        const tvBoost = currentPossess.phase === "inside" ? 1.65 : (1.15 + (currentPossess.ripple || 0) * 0.95);
        gl.uniform3f(uTvGlowColL, tr[0], tr[1], tr[2]);
        gl.uniform1f(uTvIntensityL, tvBoost);
      } else {
        const tMix = 0.5 + 0.5 * Math.sin(tSecNow * 1.15);
        gl.uniform3f(uTvGlowColL, 0.54 + (0.83 - 0.54) * tMix, 0.90 + (0.96 - 0.90) * tMix, 0.83 + (0.36 - 0.83) * tMix);
        gl.uniform1f(uTvIntensityL, 1.0);
      }

      gl.uniform3f(uOrbPosL, orbPos[0], orbPos[1], orbPos[2]);
      gl.uniform3f(uOrbColorL, orbCol[0], orbCol[1], orbCol[2]);
      gl.uniform1f(uMouseActiveL, vrMode ? 0.0 : orbActive);
      gl.uniform1f(uNightMixL, nightMix);
      gl.uniform1f(uPcTimeL, tSecNow);
      const pcRefreshMs = isPossessingPc ? 16 : 500;
      if (pcTex && pcCanvas && nowMs - lastPcDraw >= pcRefreshMs) {
        lastPcDraw = nowMs;
        drawPcScreenCanvas();
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, pcTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pcCanvas);
      }
      const tvRefreshMs = isPossessingTv ? 16 : 33;
      if (tvTex && tvCanvas && nowMs - lastTvDraw >= tvRefreshMs) {
        lastTvDraw = nowMs;
        drawTvScreenCanvas();
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D, tvTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tvCanvas);
      }

      if (vrMode) {
        const hw = Math.floor(glCanvas.width * 0.5);
        gl.viewport(0, 0, hw, glCanvas.height);
        gl.uniform1f(uYawL, yaw - 0.014);
        gl.uniform1f(uPitchL, pitch);
        gl.uniform1f(uFovL, tanHalfFov);
        gl.uniform1f(uAspectL, aspect);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.viewport(hw, 0, glCanvas.width - hw, glCanvas.height);
        gl.uniform1f(uYawL, yaw + 0.014);
        gl.uniform1f(uPitchL, pitch);
        gl.uniform1f(uFovL, tanHalfFov);
        gl.uniform1f(uAspectL, aspect);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      } else {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.uniform1f(uYawL, yaw);
        gl.uniform1f(uPitchL, pitch);
        gl.uniform1f(uFovL, tanHalfFov);
        gl.uniform1f(uAspectL, aspect);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      const cy = Math.cos(-yaw), sy = Math.sin(-yaw);
      const cp = Math.cos(-pitch), sp = Math.sin(-pitch);
      const vw = roomView.clientWidth || window.innerWidth;
      const vh = roomView.clientHeight || window.innerHeight;

      let orbScreenOk = false;
      let orbPxX = 0, orbPxY = 0, orbRadiusPx = 46;
      if (orbVisible && !vrMode) {
        const ox1 = cy * orbPos[0] - sy * orbPos[2];
        const oz1 = sy * orbPos[0] + cy * orbPos[2];
        const oy2 = cp * orbPos[1] - sp * oz1;
        const oz2 = sp * orbPos[1] + cp * oz1;
        if (oz2 < -0.25) {
          const oCamDist = -oz2;
          const oNdcX = (ox1 / oCamDist) / (aspect * tanHalfFov);
          const oNdcY = (oy2 / oCamDist) / tanHalfFov;
          if (Math.abs(oNdcX) <= 1.25 && Math.abs(oNdcY) <= 1.25) {
            orbScreenOk = true;
            orbPxX = (oNdcX * 0.5 + 0.5) * vw;
            orbPxY = (0.5 - oNdcY * 0.5) * vh;
            const cfgScale = (window.KokoAvatarOrb && window.KokoAvatarOrb.getConfig)
              ? (window.KokoAvatarOrb.getConfig().scale || 1)
              : 1;
            const perspScale = Math.max(0.36, Math.min(2.0, (1.26 / Math.max(0.48, oCamDist)) * cfgScale));
            orbRadiusPx = 44 * perspScale;
          }
        }
      }

      hsEls.forEach(h => {
        const [wx, wy, wz] = h.dir;
        const x1 = cy * wx - sy * wz;
        const z1 = sy * wx + cy * wz;
        const y2 = cp * wy - sp * z1;
        const z2 = sp * wy + cp * z1;

        if (vrMode || z2 >= -0.05) {
          h.el.style.display = "none";
        } else {
          const ndcX = (x1 / -z2) / (aspect * tanHalfFov);
          const ndcY = (y2 / -z2) / tanHalfFov;
          if (Math.abs(ndcX) > 1.05 || Math.abs(ndcY) > 1.05) {
            h.el.style.display = "none";
          } else {
            const hsPxX = (ndcX * 0.5 + 0.5) * vw;
            const hsPxY = (0.5 - ndcY * 0.5) * vh;
            h.el.style.display = "inline-flex";
            h.el.style.left = ((ndcX * 0.5 + 0.5) * 100) + "%";
            h.el.style.top = ((0.5 - ndcY * 0.5) * 100) + "%";
            if (!h.el.style.transition) {
              h.el.style.transition = "opacity 0.22s ease";
            }
            if (orbScreenOk) {
              const dx = Math.abs(hsPxX - orbPxX);
              const dy = Math.abs(hsPxY - orbPxY);
              if (dx < (orbRadiusPx + 82) && dy < (orbRadiusPx + 42)) {
                h.el.style.opacity = "0";
                h.el.style.pointerEvents = "none";
              } else {
                h.el.style.opacity = "1";
                h.el.style.pointerEvents = "auto";
              }
            } else {
              h.el.style.opacity = "1";
              h.el.style.pointerEvents = "auto";
            }
          }
        }
      });
    } else if (window.KokoAvatarOrb) {
      const avEl = document.getElementById("koko-avatar");
      if (avEl) avEl.style.opacity = "0";
    }
    requestAnimationFrame(renderRoom);
  }

  // Mobile Gyroscope (default ON on phones) + Stereoscopic VR
  function syncGyroUI() {
    if (gyroBtn) gyroBtn.classList.toggle("is-active", gyroEnabled);
    if (gyroState) gyroState.textContent = gyroEnabled ? "ON" : "OFF";
  }

  function syncVrUI() {
    if (vrBtn) vrBtn.classList.toggle("is-active", vrMode);
    if (vrState) vrState.textContent = vrMode ? "ON" : "OFF";
  }

  function handleOrientation(e) {
    if (!gyroEnabled || OS.getCurrentView() !== "room") return;
    if (e.alpha == null || e.beta == null) return;
    if (gyroBaseAlpha === null) gyroBaseAlpha = e.alpha;
    const dAlpha = ((e.alpha - gyroBaseAlpha + 540) % 360) - 180;
    yaw = baseYaw - dAlpha * (PI / 180);
    const betaAdj = (e.beta - 82) * (PI / 180);
    pitch = Math.max(-maxPitch, Math.min(maxPitch, betaAdj));
  }

  async function enableGyro(silent) {
    if (gyroEnabled || typeof DeviceOrientationEvent === "undefined") return false;
    try {
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        if (silent) return false; // iOS requires user gesture
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") {
          if (gyroState) gyroState.textContent = "DENEGADO";
          setTimeout(syncGyroUI, 1600);
          return false;
        }
      }
      gyroEnabled = true;
      gyroBaseAlpha = null;
      window.addEventListener("deviceorientation", handleOrientation);
      syncGyroUI();
      return true;
    } catch {
      if (!silent && gyroState) {
        gyroState.textContent = "NO DISP";
        setTimeout(syncGyroUI, 1600);
      }
      return false;
    }
  }

  async function toggleGyro() {
    if (gyroEnabled) {
      gyroEnabled = false;
      gyroBaseAlpha = null;
      window.removeEventListener("deviceorientation", handleOrientation);
      syncGyroUI();
      return;
    }
    await enableGyro(false);
  }

  function toggleVR() {
    vrMode = !vrMode;
    vrOverlay.classList.toggle("active", vrMode);
    document.body.classList.toggle("vr-mode", vrMode);
    syncVrUI();
    if (vrMode && OS.getCurrentView() !== "room") OS.switchView("room");
    if (vrMode && !gyroEnabled) enableGyro(false);
  }

  if (gyroBtn) gyroBtn.addEventListener("click", toggleGyro);
  if (vrBtn) vrBtn.addEventListener("click", toggleVR);

  // Auto-enable gyroscope by default on mobile devices
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.matchMedia("(pointer: coarse)").matches;
  if (isMobile && typeof DeviceOrientationEvent !== "undefined") {
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      // iOS 13+: arm one-shot gesture listener so first tap activates gyro
      const armIOS = () => {
        enableGyro(false);
        roomView.removeEventListener("pointerdown", armIOS);
      };
      roomView.addEventListener("pointerdown", armIOS, { once: true });
    } else {
      enableGyro(true);
    }
  }

  syncGyroUI();
  syncVrUI();
  requestAnimationFrame(renderRoom);
})();
