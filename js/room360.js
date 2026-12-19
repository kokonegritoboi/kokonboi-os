// KOKO OS — True 360° Spherical WebGL Room + Mobile Gyroscope + Stereoscopic VR Mode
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

  // Pointer drag (full 360° yaw + pitch + inertia)
  roomView.addEventListener("pointerdown", e => {
    if (e.target.closest(".hotspot")) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    velYaw = 0; velPitch = 0;
    roomView.setPointerCapture(e.pointerId);
  });
  roomView.addEventListener("pointermove", e => {
    if (!dragging || OS.getCurrentView() !== "room") return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    const sens = (fovDeg / 75) * 0.0045;
    velYaw = -dx * sens;
    velPitch = dy * sens;
    yaw += velYaw;
    pitch = Math.max(-1.32, Math.min(1.32, pitch + velPitch));
  });
  const endDrag = () => { dragging = false; };
  roomView.addEventListener("pointerup", endDrag);
  roomView.addEventListener("pointercancel", endDrag);

  roomView.addEventListener("wheel", e => {
    e.preventDefault();
    fovDeg = Math.max(42, Math.min(102, fovDeg + e.deltaY * 0.04));
  }, { passive: false });

  // WebGL Spherical Ray Projection Shader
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
    const float PI = 3.14159265359;
    const float TWO_PI = 6.28318530718;

    void main() {
      vec3 d = normalize(vec3(vNdc.x * uAspect * uTanHalfFov, vNdc.y * uTanHalfFov, -1.0));
      float cp = cos(uPitch), sp = sin(uPitch);
      vec3 d1 = vec3(d.x, cp * d.y - sp * d.z, sp * d.y + cp * d.z);
      float cy = cos(uYaw), sy = sin(uYaw);
      vec3 rd = normalize(vec3(cy * d1.x - sy * d1.z, d1.y, sy * d1.x + cy * d1.z));

      float lon = atan(rd.x, -rd.z);
      float lat = asin(clamp(rd.y, -1.0, 1.0));
      vec2 uv = vec2(lon / TWO_PI + 0.5, 0.5 - lat / PI);

      float depth = texture2D(uDepth, uv).r;
      vec3 col = texture2D(uColor, uv).rgb;
      vec3 n = texture2D(uNormal, uv).rgb * 2.0 - 1.0;

      vec3 lightDir = normalize(vec3(-sin(uYaw) * 0.6, 0.55, -cos(uYaw) * 0.6));
      float diff = max(dot(normalize(n), lightDir), 0.0);
      col *= (0.88 + diff * 0.22 + depth * 0.04);
      col = clamp((col - 0.5) * 1.08 + 0.5, 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  let uYawL, uPitchL, uFovL, uAspectL, glReady = false;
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

    let loaded = 0;
    const loadTex = (unit, name, src) => {
      const tex = gl.createTexture();
      const img = new Image();
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
        pitch = Math.max(-1.32, Math.min(1.32, pitch + velPitch));
        velYaw *= 0.92;
        velPitch *= 0.92;
      }
      const tanHalfFov = Math.tan((fovDeg * PI / 180) * 0.5);
      const aspect = vrMode
        ? (glCanvas.width * 0.5) / Math.max(1, glCanvas.height)
        : glCanvas.width / Math.max(1, glCanvas.height);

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
