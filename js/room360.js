// KOKO OS — True 360° Spherical WebGL Room + 3D Floating Green Orbital Point-Light + Raymarched Depth Shadows + Gyro + VR
(function () {
  const DATA = window.KOKO_DATA;
  const OS = window.KokoOS;
  const roomView = document.getElementById("room-view");
  const glCanvas = document.getElementById("room-gl");
  const gl = glCanvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
  const hsLayer = document.getElementById("hotspots");
  const anglesEl = document.getElementById("room-angles");
  const gyroBtn = document.getElementById("gyro-btn");
  const vrBtn = document.getElementById("vr-btn");
  const vrOverlay = document.getElementById("vr-overlay");

  const PI = Math.PI;
  const TWO_PI = Math.PI * 2;
  const baseYaw = (DATA.initialCamera.yawTargetU - 0.5) * TWO_PI;

  let yaw = baseYaw;
  let pitch = DATA.initialCamera.pitch;
  let fovDeg = DATA.initialCamera.fovDeg;
  let velYaw = 0, velPitch = 0;
  let dragging = false, lastX = 0, lastY = 0;
  let vrMode = false, gyroEnabled = false, gyroBaseAlpha = null;

  // 3D floating green orbital light tracking cursor in NDC (-1..1)
  let mouseNdcX = 0, mouseNdcY = 0;
  let orbNdcX = 0, orbNdcY = 0;
  let targetOrbActive = 0, orbActive = 0;

  function runHotspotAction(action) {
    if (action === "os") OS.switchView("os");
    else if (action === "graffiti") OS.openGraffiti();
    else if (action === "content") OS.openFolder("content");
    else if (action === "propio") OS.openFolder("propio");
    else if (action === "player") OS.togglePlayer(true);
    else if (action === "about") OS.openAbout();
    else if (action === "contact") OS.openContact();
    else if (action === "runner") OS.openRunner();
  }

  function uvToDir(u, v) {
    const lon = (u - 0.5) * TWO_PI;
    const lat = (0.5 - v) * PI;
    const c = Math.cos(lat);
    return [c * Math.sin(lon), Math.sin(lat), -c * Math.cos(lon)];
  }

  const hsEls = DATA.hotspots.map(h => {
    const btn = document.createElement("button");
    btn.className = "hotspot";
    btn.type = "button";
    btn.innerHTML = `<span class="hs-dot"></span><span>${h.label}</span>`;
    btn.addEventListener("click", e => { e.stopPropagation(); runHotspotAction(h.action); });
    hsLayer.appendChild(btn);
    return { ...h, dir: uvToDir(h.u, h.v), el: btn };
  });

  function updateCursorNdc(e) {
    const r = glCanvas.getBoundingClientRect();
    mouseNdcX = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouseNdcY = 1 - ((e.clientY - r.top) / r.height) * 2;
    targetOrbActive = 1;
  }

  // Direct mouse drag on 360° viewport (slower, smoother precision movement)
  roomView.addEventListener("pointerdown", e => {
    if (OS.getCurrentView() !== "room") return;
    if (e.target.closest(".hotspot")) return;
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

    // Slower precision sensitivity for accurate 360° camera control
    const sens = (fovDeg / 75) * 0.0020;
    velYaw = -dx * sens;
    velPitch = dy * sens;
    yaw += velYaw;
    pitch = Math.max(-1.28, Math.min(1.28, pitch + velPitch));
  });

  const endDrag = () => { dragging = false; };
  roomView.addEventListener("pointerup", endDrag);
  roomView.addEventListener("pointercancel", endDrag);
  roomView.addEventListener("pointerleave", () => {
    dragging = false;
    targetOrbActive = 0;
  });

  // Scroll wheel zoom (FOV)
  roomView.addEventListener("wheel", e => {
    e.preventDefault();
    fovDeg = Math.max(42, Math.min(102, fovDeg + e.deltaY * 0.032));
  }, { passive: false });

  // WebGL Spherical Ray Projection + 3D Floating Green Orbital Point-Light + 8-Step Depth Raymarched Shadows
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
    uniform sampler2D uColor;
    uniform sampler2D uDepth;
    uniform sampler2D uNormal;
    uniform float uYaw;
    uniform float uPitch;
    uniform float uTanHalfFov;
    uniform float uAspect;
    uniform vec2 uMouse;
    uniform float uMouseActive;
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
      return vec2(lon / TWO_PI + 0.5, 0.5 - lat / PI);
    }

    vec3 acesToneMap(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 rd = ndcToRay(vNdc);
      vec2 uv = rayToUv(rd);

      vec3 colSrgb = texture2D(uColor, uv).rgb;
      vec3 albedo = pow(max(colSrgb, vec3(0.0001)), vec3(2.2));
      float depth = texture2D(uDepth, uv).r;

      // Reconstruct 3D surface point inside room (brighter depth = closer to camera)
      float distF = mix(3.6, 0.85, depth);
      vec3 posF = rd * distF;

      // Proper spherical tangent-space to world-space normal decoding
      vec3 N0 = -rd;
      vec3 upRef = abs(N0.y) > 0.99 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
      vec3 T = normalize(cross(upRef, N0));
      vec3 B = cross(N0, T);
      vec3 nTex = texture2D(uNormal, uv).rgb * 2.0 - 1.0;
      nTex.xy *= 1.55;
      vec3 worldN = normalize(T * nTex.x + B * nTex.y + N0 * max(0.08, nTex.z));

      // Deepen ambient when orbital light is active for dramatic, high-contrast shadows
      vec3 linearCol = albedo * mix(1.05, 0.22, uMouseActive);

      if (uMouseActive > 0.005) {
        vec3 rdMouse = ndcToRay(uMouse);
        vec2 uvMouse = rayToUv(rdMouse);
        float depthMouse = texture2D(uDepth, uvMouse).r;

        // True 3D floating orbital point-light hovering in front of the hovered surface
        float distSurfaceM = mix(3.6, 0.85, depthMouse);
        float distOrb = max(0.45, distSurfaceM - 0.42);
        vec3 posOrb = rdMouse * distOrb;

        // Omnidirectional 3D vector from surface point to floating orb (NOT a camera spotlight)
        vec3 toOrb = posOrb - posF;
        float d = length(toOrb);
        vec3 L = toOrb / max(d, 0.0001);
        vec3 V = -rd;

        // Localized inverse-square orbital falloff
        float atten = 1.0 / (1.0 + 2.4 * d * d + 5.0 * d * d * d * d);

        // 8-step depth-map raymarched exaggerated directional shadows
        float shadow = 1.0;
        if (d > 0.05 && d < 2.4) {
          float occ = 0.0;
          for (int i = 1; i <= 8; i++) {
            float t = float(i) / 9.0;
            vec3 p = mix(posF, posOrb, t);
            float rSample = length(p);
            vec2 uvS = rayToUv(p / max(rSample, 0.0001));
            float dSurf = mix(3.6, 0.85, texture2D(uDepth, uvS).r);
            float pen = (rSample - dSurf) - 0.04;
            if (pen > 0.0) {
              occ += clamp(pen * 4.2, 0.0, 1.0);
            }
          }
          shadow = clamp(1.0 - occ * 0.62, 0.03, 1.0);
        }

        // Exaggerated normal-mapped diffuse + grazing self-shadowing
        float rawNdl = dot(worldN, L);
        float ndl = max(rawNdl, 0.0);
        float selfShadow = smoothstep(-0.04, 0.38, rawNdl);
        float finalShadow = shadow * mix(0.22, 1.0, selfShadow);

        // Crisp Blinn-Phong specular & silhouette rim from high-res normal map
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(worldN, H), 0.0), 28.0) * 0.58 * ndl;
        float rim = pow(1.0 - max(dot(worldN, V), 0.0), 3.0) * ndl * 0.32;

        vec3 orbColor = vec3(0.58, 1.0, 0.05);
        vec3 direct = (albedo * orbColor * (ndl * 2.8 + rim) + orbColor * spec) * atten * finalShadow;
        linearCol += direct * uMouseActive;

        // Visible depth-occluded floating green 3D orb sphere
        float tClosest = dot(posOrb, rd);
        if (tClosest > 0.0 && tClosest < distF + 0.04) {
          vec3 closestPt = rd * tClosest;
          float distToOrb = length(closestPt - posOrb);
          float core = exp(-distToOrb * distToOrb * 540.0);
          float halo = exp(-distToOrb * distToOrb * 44.0) * 0.36;
          linearCol += (vec3(0.92, 1.0, 0.72) * core * 1.9 + orbColor * halo) * uMouseActive;
        }
      }

      vec3 mapped = acesToneMap(linearCol);
      vec3 finalSrgb = pow(mapped, vec3(1.0 / 2.2));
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

  let uYawL, uPitchL, uFovL, uAspectL, uMouseL, uMouseActiveL, glReady = false;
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
    uMouseL = gl.getUniformLocation(prog, "uMouse");
    uMouseActiveL = gl.getUniformLocation(prog, "uMouseActive");

    let loaded = 0;
    const loadTex = (unit, name, src) => {
      const tex = gl.createTexture();
      const img = new Image();
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.uniform1i(gl.getUniformLocation(prog, name), unit);
        if (++loaded === 3) glReady = true;
      };
      img.src = src;
    };

    loadTex(0, "uColor", DATA.assets.roomColor);
    loadTex(1, "uNormal", DATA.assets.roomNormal);
    loadTex(2, "uDepth", DATA.assets.roomDepth);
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
        pitch = Math.max(-1.28, Math.min(1.28, pitch + velPitch));
        velYaw *= 0.88;
        velPitch *= 0.88;
      }

      // Smoothly glide the floating 3D orbital light toward the cursor
      orbNdcX += (mouseNdcX - orbNdcX) * 0.24;
      orbNdcY += (mouseNdcY - orbNdcY) * 0.24;
      orbActive += (targetOrbActive - orbActive) * 0.14;

      const tanHalfFov = Math.tan((fovDeg * PI / 180) * 0.5);
      const aspect = vrMode
        ? (glCanvas.width * 0.5) / Math.max(1, glCanvas.height)
        : glCanvas.width / Math.max(1, glCanvas.height);

      gl.uniform2f(uMouseL, orbNdcX, orbNdcY);
      gl.uniform1f(uMouseActiveL, vrMode ? 0.0 : orbActive);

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

      const yawDeg = (((yaw * 180 / PI) % 360) + 360) % 360;
      anglesEl.textContent = `YAW ${Math.round(yawDeg)}° · PITCH ${Math.round(pitch * 180 / PI)}° · FOV ${Math.round(fovDeg)}°`;

      const cy = Math.cos(-yaw), sy = Math.sin(-yaw);
      const cp = Math.cos(-pitch), sp = Math.sin(-pitch);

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
            h.el.style.display = "inline-flex";
            h.el.style.left = ((ndcX * 0.5 + 0.5) * 100) + "%";
            h.el.style.top = ((0.5 - ndcY * 0.5) * 100) + "%";
          }
        }
      });
    }
    requestAnimationFrame(renderRoom);
  }

  // Mobile Gyroscope + Stereoscopic VR
  function handleOrientation(e) {
    if (!gyroEnabled || OS.getCurrentView() !== "room") return;
    if (e.alpha == null || e.beta == null) return;
    if (gyroBaseAlpha === null) gyroBaseAlpha = e.alpha;
    const dAlpha = ((e.alpha - gyroBaseAlpha + 540) % 360) - 180;
    yaw = baseYaw - dAlpha * (PI / 180);
    const betaAdj = (e.beta - 82) * (PI / 180);
    pitch = Math.max(-1.25, Math.min(1.25, betaAdj));
  }

  async function toggleGyro() {
    if (gyroEnabled) {
      gyroEnabled = false;
      gyroBaseAlpha = null;
      window.removeEventListener("deviceorientation", handleOrientation);
      gyroBtn.classList.remove("btn-accent");
      gyroBtn.textContent = "GIRO";
      return;
    }
    if (typeof DeviceOrientationEvent === "undefined") {
      gyroBtn.textContent = "SIN GIRO";
      setTimeout(() => { gyroBtn.textContent = "GIRO"; }, 1800);
      return;
    }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") {
          gyroBtn.textContent = "DENEGADO";
          setTimeout(() => { gyroBtn.textContent = "GIRO"; }, 1800);
          return;
        }
      }
      gyroEnabled = true;
      gyroBaseAlpha = null;
      window.addEventListener("deviceorientation", handleOrientation);
      gyroBtn.classList.add("btn-accent");
      gyroBtn.textContent = "GIRO ON";
    } catch {
      gyroBtn.textContent = "SIN PERMISO";
      setTimeout(() => { gyroBtn.textContent = "GIRO"; }, 1800);
    }
  }

  function toggleVR() {
    vrMode = !vrMode;
    vrOverlay.classList.toggle("active", vrMode);
    document.body.classList.toggle("vr-mode", vrMode);
    vrBtn.classList.toggle("btn-accent", vrMode);
    vrBtn.textContent = vrMode ? "VR ON" : "VR";
    if (vrMode && OS.getCurrentView() !== "room") OS.switchView("room");
    if (vrMode && !gyroEnabled && typeof DeviceOrientationEvent !== "undefined") {
      toggleGyro();
    }
  }

  gyroBtn.addEventListener("click", toggleGyro);
  vrBtn.addEventListener("click", toggleVR);

  requestAnimationFrame(renderRoom);
})();
