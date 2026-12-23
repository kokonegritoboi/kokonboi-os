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
  let dragging = false, lastX = 0, lastY = 0;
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

  const endDrag = () => { dragging = false; };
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
        cavityAO = clamp(1.0 - max(0.0, dAvg - depth) * 7.5, 0.52, 1.0);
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
        if (tClosest > 0.0 && tClosest < distF + 0.04) {
          vec3 closestPt = rd * tClosest;
          float distToOrb = length(closestPt - posOrb);
          orbCoreMask = exp(-distToOrb * distToOrb * 420.0) * 0.28 * uMouseActive;
          orbHaloMask = exp(-distToOrb * distToOrb * 140.0) * mix(0.24, 0.36, uNightMix) * uMouseActive;
        }
      }

      vec3 mapped = acesToneMap(linearCol);
      vec3 finalSrgb = pow(mapped, vec3(1.0 / 2.2));
      vec3 orbHaloCol = uOrbColor * 0.85;
      vec3 orbCoreCol = min(uOrbColor + vec3(0.18), vec3(1.0));
      finalSrgb = clamp(finalSrgb + orbHaloCol * orbHaloMask, 0.0, 1.0);
      finalSrgb = mix(finalSrgb, orbCoreCol, clamp(orbCoreMask * 0.90, 0.0, 0.90));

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

  let uYawL, uPitchL, uFovL, uAspectL, uOrbPosL, uOrbColorL, uMouseActiveL, uBandHalfLatL, uUseMapsL, uNightMixL, glReady = false;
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
            const maxW = 2048;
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
      if (window.KokoAvatarOrb) {
        const av = window.KokoAvatarOrb.step(nowMs, dtSec, {
          yaw, pitch, aspect, tanHalfFov, vrMode, viewActive: true,
          viewportW: roomView.clientWidth, viewportH: roomView.clientHeight
        });
        if (av.worldPos) orbPos = av.worldPos;
        if (av.colorRgb) orbCol = av.colorRgb;
        lightStrength = av.intensity;
        orbVisible = Boolean(av.visible);
      }
      orbActive += (lightStrength - orbActive) * 0.14;

      gl.uniform3f(uOrbPosL, orbPos[0], orbPos[1], orbPos[2]);
      gl.uniform3f(uOrbColorL, orbCol[0], orbCol[1], orbCol[2]);
      gl.uniform1f(uMouseActiveL, vrMode ? 0.0 : orbActive);
      gl.uniform1f(uNightMixL, nightMix);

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
