// KOKO OS — Desktop emulation, 60fps metaball lava-lamp reveal, windows, miniapps & player
(function () {
  const TWO_PI = Math.PI * 2;
  const DATA = window.KOKO_DATA;

  // Live clock
  const clockEl = document.getElementById("live-clock");
  function updateClock() {
    const d = new Date();
    clockEl.textContent = d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  updateClock();
  setInterval(updateClock, 15000);

  // View switching
  let currentView = "room";
  const roomView = document.getElementById("room-view");
  const osView = document.getElementById("os-view");
  const modePill = document.getElementById("mode-pill");
  const toggleBtn = document.getElementById("toggle-view-btn");

  function switchView(target) {
    currentView = target;
    if (target === "room") {
      roomView.classList.remove("hidden");
      osView.classList.add("hidden");
      modePill.textContent = "360° SPHERE // ORB-LIGHT";
      toggleBtn.textContent = "IR A PC (KOKO OS)";
    } else {
      osView.classList.remove("hidden");
      roomView.classList.add("hidden");
      modePill.textContent = "KOKO OS // LAVA 60FPS";
      toggleBtn.textContent = "VOLVER AL CUARTO 360°";
      resizeOsWp();
    }
  }
  toggleBtn.addEventListener("click", () => switchView(currentView === "room" ? "os" : "room"));

  // ===== 60FPS KOKO OS LAVA WALLPAPER =====
  const wp = document.getElementById("wp-canvas");
  const wctx = wp.getContext("2d");
  const baseC = document.createElement("canvas");
  const bctx = baseC.getContext("2d");
  const spideyC = document.createElement("canvas");
  const sctx = spideyC.getContext("2d");
  const MW = 120, MH = 68;
  const maskC = document.createElement("canvas");
  maskC.width = MW;
  maskC.height = MH;
  const mctx = maskC.getContext("2d");
  const compC = document.createElement("canvas");
  const cctx = compC.getContext("2d");

  let W = 0, H = 0;
  const wpPtr = { x: 0.5, y: 0.5, active: false };
  const lava = Array.from({ length: 7 }, (_, i) => ({
    x: 0.35 + Math.random() * 0.3,
    y: 0.25 + Math.random() * 0.5,
    vx: (Math.random() - 0.5) * 0.0022,
    vy: (Math.random() - 0.5) * 0.0032,
    r: 10 + Math.random() * 9,
    p: i * 1.1
  }));

  function drawCenteredLego(ctx, isSpidey) {
    ctx.fillStyle = isSpidey ? "#dfe4ea" : "#eceee9";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = isSpidey ? "rgba(230,36,41,0.08)" : "rgba(10,12,11,0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const cx = W * 0.5, cy = H * 0.52, s = Math.min(W, H) / 460;
    ctx.strokeStyle = isSpidey ? "rgba(17,86,194,0.16)" : "rgba(10,12,11,0.08)";
    for (let r = 110; r <= 300; r += 48) { ctx.beginPath(); ctx.arc(cx, H * 0.49, r, 0, TWO_PI); ctx.stroke(); }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = isSpidey ? "#e62429" : "#0a0c0b";
    ctx.font = '700 12px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText(isSpidey ? "ALT-ID // SPIDER-MAN LEGO" : "SYS-ID // KOKO NBOI LEGO", 0, 168);

    ctx.beginPath();
    ctx.moveTo(-72, 34); ctx.lineTo(72, 34); ctx.lineTo(88, 144); ctx.lineTo(-88, 144); ctx.closePath();
    ctx.fillStyle = isSpidey ? "#1156c2" : "#111312";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0a0c0b";
    ctx.stroke();

    if (isSpidey) {
      ctx.fillStyle = "#e62429";
      ctx.fillRect(-38, 34, 76, 110);
      ctx.fillStyle = "#0a0c0b";
      ctx.beginPath(); ctx.ellipse(0, 86, 8, 14, 0, 0, TWO_PI); ctx.fill();
    } else {
      ctx.fillStyle = "#d9ddd8";
      for (let i = -6; i <= 6; i++) {
        const t = i / 6;
        ctx.beginPath(); ctx.arc(t * 44, 42 + (1 - t * t) * 40, 2.7, 0, TWO_PI); ctx.fill();
      }
    }

    ctx.fillStyle = isSpidey ? "#e62429" : "#9f5f34";
    ctx.fillRect(-26, 20, 52, 16);
    ctx.fillRect(-25, -110, 50, 24);
    ctx.strokeRect(-25, -110, 50, 24);
    ctx.beginPath();
    ctx.roundRect(-64, -90, 128, 114, 24);
    ctx.fill();
    ctx.stroke();

    if (isSpidey) {
      ctx.fillStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-48, -50); ctx.quadraticCurveTo(-18, -32, -10, -14); ctx.quadraticCurveTo(-40, -10, -48, -50); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(48, -50); ctx.quadraticCurveTo(18, -32, 10, -14); ctx.quadraticCurveTo(40, -10, 48, -50); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = "#111211";
      [[-46, -86, 26], [-20, -102, 28], [14, -102, 28], [44, -86, 26], [-56, -64, 18], [56, -64, 18], [0, -90, 26]].forEach(([x, y, r]) => {
        ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
      });
      ctx.fillStyle = "#0a0c0b";
      ctx.beginPath(); ctx.arc(-22, -32, 8.5, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = "#0a0c0b";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, -32); ctx.quadraticCurveTo(24, -40, 36, -32); ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(-31, -8, 62, 22, 10); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function resizeOsWp() {
    W = wp.width = osView.clientWidth || window.innerWidth;
    H = wp.height = osView.clientHeight || window.innerHeight;
    [baseC, spideyC, compC].forEach(c => { c.width = W; c.height = H; });
    drawCenteredLego(bctx, false);
    drawCenteredLego(sctx, true);
  }
  window.addEventListener("resize", () => { if (currentView === "os") resizeOsWp(); });
  wp.addEventListener("pointermove", e => {
    const r = wp.getBoundingClientRect();
    wpPtr.x = (e.clientX - r.left) / r.width;
    wpPtr.y = (e.clientY - r.top) / r.height;
    wpPtr.active = true;
  });
  wp.addEventListener("pointerleave", () => { wpPtr.active = false; });

  const mImg = mctx.createImageData(MW, MH);
  function renderOsLava(t) {
    if (currentView === "os" && W > 0 && H > 0) {
      const time = t * 0.001;
      lava.forEach(b => {
        b.x += b.vx + Math.sin(time + b.p) * 0.0008;
        b.y += b.vy + Math.cos(time * 0.8 + b.p) * 0.001;
        if (b.x < 0.2 || b.x > 0.8) b.vx *= -1;
        if (b.y < 0.14 || b.y > 0.86) b.vy *= -1;
      });
      const d = mImg.data, px = wpPtr.x * MW, py = wpPtr.y * MH;
      for (let y = 0; y < MH; y++) {
        for (let x = 0; x < MW; x++) {
          let sum = 0;
          for (let i = 0; i < lava.length; i++) {
            const b = lava[i], dx = x - b.x * MW, dy = y - b.y * MH;
            sum += (b.r * b.r) / (dx * dx + dy * dy + 1);
          }
          if (wpPtr.active) {
            const dx = x - px, dy = y - py;
            sum += 260 / (dx * dx + dy * dy + 1);
          }
          d[(y * MW + x) * 4 + 3] = sum > 1.25 ? 255 : 0;
        }
      }
      mctx.putImageData(mImg, 0, 0);
      cctx.clearRect(0, 0, W, H);
      cctx.drawImage(spideyC, 0, 0);
      cctx.globalCompositeOperation = "destination-in";
      cctx.imageSmoothingEnabled = true;
      cctx.drawImage(maskC, 0, 0, W, H);
      cctx.globalCompositeOperation = "source-over";
      wctx.clearRect(0, 0, W, H);
      wctx.drawImage(baseC, 0, 0);
      wctx.drawImage(compC, 0, 0);
    }
    requestAnimationFrame(renderOsLava);
  }
  requestAnimationFrame(renderOsLava);

  // ===== Draggable Desktop Folders =====
  document.querySelectorAll(".desktop-icon").forEach(icon => {
    let down = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
    icon.addEventListener("pointerdown", e => {
      down = true; moved = false; sx = e.clientX; sy = e.clientY;
      ox = icon.offsetLeft; oy = icon.offsetTop;
      icon.setPointerCapture(e.pointerId);
    });
    icon.addEventListener("pointermove", e => {
      if (!down) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) > 5) {
        moved = true;
        icon.style.left = Math.max(4, Math.min(osView.clientWidth - 96, ox + dx)) + "px";
        icon.style.top = Math.max(4, Math.min(osView.clientHeight - 110, oy + dy)) + "px";
      }
    });
    icon.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      if (!moved) triggerOpen(icon.dataset.open);
    });
  });

  // ===== True macOS Growing Dock (real layout resize, constant gap, zero overlap) =====
  const dock = document.getElementById("dock");
  const dockItems = Array.from(dock.querySelectorAll(".dock-item"));
  const BASE_SIZE = 42;
  const MAX_ADD = 20;
  const MAG_RADIUS = 120;

  function applyDockSizes(pointerX, smooth) {
    dockItems.forEach(item => {
      const icon = item.querySelector(".dock-icon");
      let sz = BASE_SIZE;
      if (pointerX !== null && window.innerWidth > 640) {
        const r = item.getBoundingClientRect();
        const dist = Math.abs(pointerX - (r.left + r.width / 2));
        if (dist < MAG_RADIUS) {
          const inf = 0.5 * (1 + Math.cos(Math.PI * (dist / MAG_RADIUS)));
          sz = BASE_SIZE + inf * MAX_ADD;
        }
      } else if (window.innerWidth <= 640) {
        sz = 36;
      }
      const trans = smooth ? "width 0.18s ease-out, height 0.18s ease-out" : "none";
      item.style.transition = trans;
      icon.style.transition = trans;
      item.style.width = `${sz.toFixed(1)}px`;
      item.style.height = `${sz.toFixed(1)}px`;
      icon.style.width = `${sz.toFixed(1)}px`;
      icon.style.height = `${sz.toFixed(1)}px`;
    });
  }

  dock.addEventListener("pointermove", e => {
    if (window.innerWidth <= 640) return;
    applyDockSizes(e.clientX, false);
  });
  dock.addEventListener("pointerleave", () => applyDockSizes(null, true));

  // ===== Window Manager =====
  const windowsLayer = document.getElementById("windows-layer");
  let zTop = 410;
  const openWins = {};
  const setDot = (k, on) => dockItems.forEach(d => { if (d.dataset.open === k) d.classList.toggle("active", on); });

  function openWindow(key, title, code, html, wO) {
    if (openWins[key]) { openWins[key].style.zIndex = ++zTop; return; }
    const win = document.createElement("section");
    win.className = "win";
    win.style.zIndex = ++zTop;
    if (wO) win.style.width = wO;
    const off = Object.keys(openWins).length * 20;
    win.style.left = Math.min(120 + off, Math.max(10, window.innerWidth - 570)) + "px";
    win.style.top = Math.min(20 + off, 76) + "px";
    win.innerHTML = `<div class="win-bar"><div class="win-left"><div class="traffic"><button class="t-close" type="button"></button><button class="t-min" type="button"></button><button class="t-max" type="button"></button></div><span class="win-code">${code}</span><span>${title}</span></div><span style="font-size:9px;color:#7c8580;">KOKO.SYS</span></div><div class="win-body">${html}</div>`;
    win.addEventListener("pointerdown", () => { win.style.zIndex = ++zTop; });
    const close = () => { win.remove(); delete openWins[key]; setDot(key, false); };
    win.querySelector(".t-close").addEventListener("click", close);
    win.querySelector(".t-min").addEventListener("click", close);
    let maxed = false;
    win.querySelector(".t-max").addEventListener("click", () => {
      maxed = !maxed;
      win.style.left = maxed ? "10px" : "120px";
      win.style.top = maxed ? "10px" : "20px";
      win.style.width = maxed ? "calc(100vw - 44px)" : (wO || "min(550px, 90vw)");
    });
    const bar = win.querySelector(".win-bar");
    let drag = false, sx = 0, sy = 0, ox = 0, oy = 0;
    bar.addEventListener("pointerdown", e => {
      if (window.innerWidth <= 640 || e.target.closest(".traffic")) return;
      drag = true; sx = e.clientX; sy = e.clientY; ox = win.offsetLeft; oy = win.offsetTop;
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", e => {
      if (!drag) return;
      win.style.left = (ox + e.clientX - sx) + "px";
      win.style.top = Math.max(0, oy + e.clientY - sy) + "px";
    });
    bar.addEventListener("pointerup", () => { drag = false; });
    windowsLayer.appendChild(win);
    openWins[key] = win;
    setDot(key, true);
  }

  function openFolder(key) {
    const f = DATA.folders[key];
    openWindow(key, f.title, f.code, `<p class="win-sub">${f.subtitle}</p><div class="project-grid">${f.items.map(it => `<article class="card"><div class="card-top"><div class="card-title">${it.title}</div><span class="tag ${it.tagCls}">${it.tag}</span></div><div class="card-role">${it.year} · ${it.role}</div><p class="card-desc">${it.desc}</p>${it.links.length ? `<div class="card-links">${it.links.map(l => `<a class="link-chip" href="${l.url}" target="_blank" rel="noreferrer">${l.label} ↗</a>`).join("")}</div>` : ""}</article>`).join("")}</div>`);
  }

  function openAbout() {
    const p = DATA.profile;
    openWindow("about", "SOBRE_MI/", "SYS-ID", `<p class="win-sub">${p.name} · ${p.location}</p><p class="card-desc">${p.bio}</p>${p.skills.map(s => `<div class="skill-row"><div class="skill-meta"><span>${s.name} [${s.area}]</span><span>${s.level}%</span></div><div class="skill-track"><div class="skill-fill ${s.lime ? "lime" : ""}" style="width:${s.level}%"></div></div></div>`).join("")}`);
  }

  function openContact() {
    const p = DATA.profile;
    openWindow("contact", "CONTACTO // BOOKING", "LINK", `<p class="win-sub">Acceso persistente — música, dirección visual, contenido y apps.</p><div class="card"><div class="card-title" style="margin-bottom:4px;">${p.handle}</div><p class="card-desc">Correo directo: <strong>${p.email}</strong></p><div class="card-links">${p.socials.map(s => `<a class="link-chip" href="${s.url}" target="_blank" rel="noreferrer">${s.label} ↗</a>`).join("")}</div></div>`, "min(430px, 90vw)");
  }

  function openGraffiti() {
    if (openWins["graffiti"]) { openWins["graffiti"].style.zIndex = ++zTop; return; }
    openWindow("graffiti", "PIZARRA // GRAFFITI.app", "APP-01", `<p class="win-sub">Pared local — raya con aerosol y descarga tu PNG.</p><div class="app-toolbar"><button class="swatch active" data-color="#c6ff00" style="background:#c6ff00"></button><button class="swatch" data-color="#00e5d1" style="background:#00e5d1"></button><button class="swatch" data-color="#ff2e63" style="background:#ff2e63"></button><button class="swatch" data-color="#ffffff" style="background:#ffffff"></button><button id="graf-clear" class="tool-btn" type="button">LIMPIAR</button><button id="graf-save" class="tool-btn btn-accent" type="button">DESCARGAR PNG</button></div><canvas id="graf-canvas" class="canvas-frame" width="510" height="260"></canvas>`);
    const c = document.getElementById("graf-canvas"), ctx = c.getContext("2d");
    let col = "#c6ff00", paint = false;
    const spray = e => {
      const r = c.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * c.width;
      const y = ((e.clientY - r.top) / r.height) * c.height;
      ctx.fillStyle = col;
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * TWO_PI, rad = Math.random() * 14;
        ctx.globalAlpha = 0.2 + Math.random() * 0.45;
        ctx.fillRect(x + Math.cos(a) * rad, y + Math.sin(a) * rad, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    };
    c.addEventListener("pointerdown", e => { paint = true; spray(e); });
    c.addEventListener("pointermove", e => { if (paint) spray(e); });
    window.addEventListener("pointerup", () => { paint = false; });
    document.querySelectorAll(".swatch").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll(".swatch").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      col = b.dataset.color;
    }));
    document.getElementById("graf-clear").addEventListener("click", () => ctx.clearRect(0, 0, c.width, c.height));
    document.getElementById("graf-save").addEventListener("click", () => {
      const a = document.createElement("a");
      a.download = "koko-graffiti.png";
      a.href = c.toDataURL();
      a.click();
    });
  }

  function openRunner() {
    if (openWins["runner"]) { openWins["runner"].style.zIndex = ++zTop; return; }
    openWindow("runner", "RUNNER.app", "APP-02", `<p class="win-sub">MVP procedural — Espacio o tap para saltar.</p><div class="app-toolbar"><span id="runner-score">SCORE: 0</span><span id="runner-best" style="color:var(--muted);">BEST: ${localStorage.getItem("koko_runner_best") || 0}</span><button id="runner-start" class="tool-btn btn-accent" type="button">JUGAR</button></div><canvas id="runner-canvas" class="canvas-frame" width="510" height="190"></canvas>`);
    const c = document.getElementById("runner-canvas"), ctx = c.getContext("2d");
    const scoreEl = document.getElementById("runner-score"), bestEl = document.getElementById("runner-best");
    const p = { x: 48, y: 138, vy: 0, w: 22, h: 32, g: 138 };
    let obs = [], sc = 0, alive = false, f = 0, raf;
    ctx.fillStyle = "#c6ff00"; ctx.fillRect(0, 170, c.width, 3);
    ctx.font = '700 13px "IBM Plex Mono", monospace'; ctx.fillText("PULSA JUGAR", 200, 92);
    const jump = () => { if (alive && p.y >= p.g) p.vy = -10.5; };
    function loop() {
      if (!alive || !document.getElementById("runner-canvas")) return;
      ctx.clearRect(0, 0, c.width, c.height);
      f++; sc++; scoreEl.textContent = "SCORE: " + sc;
      ctx.fillStyle = "#c6ff00"; ctx.fillRect(0, 170, c.width, 3);
      p.vy += 0.62; p.y += p.vy;
      if (p.y > p.g) { p.y = p.g; p.vy = 0; }
      ctx.fillStyle = "#9f5f34"; ctx.fillRect(p.x, p.y + 8, p.w, p.h - 8);
      ctx.fillStyle = "#0a0c0b"; ctx.fillRect(p.x, p.y, p.w, 9);
      if (f % Math.max(46, 76 - Math.floor(sc / 260)) === 0) obs.push({ x: c.width, w: 14 + Math.random() * 14, h: 20 + Math.random() * 24 });
      ctx.fillStyle = "#00e5d1";
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i]; o.x -= 4.6 + sc / 1100;
        ctx.fillRect(o.x, 170 - o.h, o.w, o.h);
        if (p.x < o.x + o.w && p.x + p.w > o.x && p.y + p.h > 170 - o.h) {
          alive = false;
          const b = Math.max(sc, Number(localStorage.getItem("koko_runner_best") || 0));
          localStorage.setItem("koko_runner_best", b);
          bestEl.textContent = "BEST: " + b;
          ctx.fillStyle = "#c6ff00"; ctx.fillText("GAME OVER", 210, 92);
          return;
        }
        if (o.x + o.w < 0) obs.splice(i, 1);
      }
      raf = requestAnimationFrame(loop);
    }
    document.getElementById("runner-start").addEventListener("click", () => {
      if (raf) cancelAnimationFrame(raf);
      p.y = p.g; p.vy = 0; obs = []; sc = 0; alive = true; f = 0; loop();
    });
    c.addEventListener("pointerdown", jump);
    window.addEventListener("keydown", e => {
      if (e.code === "Space" && openWins["runner"]) { e.preventDefault(); jump(); }
    });
  }

  // ===== Mini Player (real MP3 via track.src, Web Audio synth fallback) =====
  const playerPanel = document.getElementById("mini-player");
  const pTitle = document.getElementById("player-title");
  const pMeta = document.getElementById("player-meta");
  const pToggle = document.getElementById("player-toggle");
  let tIdx = 0, actx = null, stimer = null, audioEl = null, playing = false;

  const togglePlayer = show => show ? playerPanel.classList.remove("hidden") : playerPanel.classList.toggle("hidden");
  const loadT = i => {
    tIdx = (i + DATA.tracks.length) % DATA.tracks.length;
    pTitle.textContent = DATA.tracks[tIdx].title;
    pMeta.textContent = DATA.tracks[tIdx].meta;
    if (playing) { stopPlayback(); startPlayback(); }
  };

  function startPlayback() {
    const t = DATA.tracks[tIdx];
    if (t.src) {
      audioEl = new Audio(t.src);
      audioEl.loop = true;
      audioEl.play().catch(() => {});
    } else {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      const pat = [1, 1.2, 1.5, 1.2, 1.33, 1.5, 1.8, 1.2];
      let st = 0;
      stimer = setInterval(() => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "triangle";
        o.frequency.value = t.freq * pat[st++ % pat.length];
        g.gain.setValueAtTime(0.055, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + t.step * 0.9);
        o.connect(g); g.connect(actx.destination);
        o.start(); o.stop(actx.currentTime + t.step);
      }, t.step * 1000);
    }
    playing = true;
    pToggle.textContent = "PAUSE";
    playerPanel.classList.add("playing");
  }

  function stopPlayback() {
    clearInterval(stimer);
    stimer = null;
    if (audioEl) { audioEl.pause(); audioEl = null; }
    playing = false;
    pToggle.textContent = "PLAY";
    playerPanel.classList.remove("playing");
  }

  loadT(0);
  document.getElementById("top-player-btn").addEventListener("click", () => togglePlayer());
  document.getElementById("player-close").addEventListener("click", () => playerPanel.classList.add("hidden"));
  document.getElementById("player-prev").addEventListener("click", () => loadT(tIdx - 1));
  document.getElementById("player-next").addEventListener("click", () => loadT(tIdx + 1));
  pToggle.addEventListener("click", () => playing ? stopPlayback() : startPlayback());

  function triggerOpen(id) {
    if (id === "propio" || id === "content" || id === "trash") openFolder(id);
    else if (id === "about") openAbout();
    else if (id === "contact") openContact();
    else if (id === "graffiti") openGraffiti();
    else if (id === "runner") openRunner();
  }

  dockItems.forEach(btn => btn.addEventListener("click", () => {
    if (btn.dataset.action) switchView(btn.dataset.action);
    else triggerOpen(btn.dataset.open);
  }));
  document.getElementById("top-contact-btn").addEventListener("click", openContact);

  // Public API for room360.js
  window.KokoOS = {
    getCurrentView: () => currentView,
    switchView,
    openFolder,
    openAbout,
    openContact,
    openGraffiti,
    openRunner,
    togglePlayer
  };
})();
