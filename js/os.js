// KOKO OS - Spatial Frosted-Glass Bento Workspace, 60fps ambient canvas, Runner & Synth Player
(function () {
  const TWO_PI = Math.PI * 2;
  const DATA = window.KOKO_DATA;

  // ===== Live Clock & Date =====
  const clockEl = document.getElementById("live-clock");
  const osClockBig = document.getElementById("os-clock-big");
  const osDateSmall = document.getElementById("os-date-small");

  function updateClock() {
    const d = new Date();
    const hm = d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false });
    const dayStr = d.toLocaleDateString("es-MX", { day: "numeric", month: "short", weekday: "short" });
    if (clockEl) clockEl.textContent = hm;
    if (osClockBig) osClockBig.textContent = hm;
    if (osDateSmall) osDateSmall.textContent = dayStr.replace(/\./g, "");
  }
  updateClock();
  setInterval(updateClock, 15000);

  // ===== View Switching (Room 360° <-> Spatial Bento OS) =====
  let currentView = "room";
  let currentSection = "overview";
  const roomView = document.getElementById("room-view");
  const osView = document.getElementById("os-view");
  const modePill = document.getElementById("mode-pill");
  const toggleBtn = document.getElementById("toggle-view-btn");

  function switchView(target) {
    currentView = target;
    document.body.classList.toggle("os-active", target === "os");
    if (target === "room") {
      roomView.classList.remove("hidden");
      osView.classList.add("hidden");
      if (modePill) modePill.textContent = "360° Loft · Orbe activo";
      if (toggleBtn) toggleBtn.textContent = "KOKO OS";
    } else {
      osView.classList.remove("hidden");
      roomView.classList.add("hidden");
      if (modePill) modePill.textContent = "KOKO OS · Workspace";
      if (toggleBtn) toggleBtn.textContent = "Loft 360°";
      resizeOsWp();
      renderSection(currentSection);
    }
  }

  if (toggleBtn) toggleBtn.addEventListener("click", () => switchView(currentView === "room" ? "os" : "room"));
  const brandHomeBtn = document.getElementById("brand-home-btn");
  if (brandHomeBtn) brandHomeBtn.addEventListener("click", () => switchView("room"));
  const osBackRoomBtn = document.getElementById("os-back-room-btn");
  if (osBackRoomBtn) osBackRoomBtn.addEventListener("click", () => switchView("room"));

  // ===== Subtle 60fps Ambient Wallpaper Canvas behind Frosted OS Shell =====
  const wp = document.getElementById("wp-canvas");
  const wctx = wp ? wp.getContext("2d") : null;
  let W = 0, H = 0;
  const blobs = Array.from({ length: 6 }, (_, i) => ({
    x: 0.18 + (i % 3) * 0.32,
    y: 0.25 + Math.floor(i / 3) * 0.48,
    vx: (i % 2 === 0 ? 1 : -1) * (0.00045 + i * 0.00008),
    vy: (i % 2 === 0 ? -1 : 1) * (0.00038 + i * 0.00006),
    r: 0.24 + (i % 3) * 0.07
  }));

  function resizeOsWp() {
    if (!wp) return;
    W = wp.width = osView.clientWidth || window.innerWidth;
    H = wp.height = osView.clientHeight || window.innerHeight;
  }
  window.addEventListener("resize", () => { if (currentView === "os") resizeOsWp(); });

  function renderAmbientBg() {
    if (currentView === "os" && wctx && W > 0 && H > 0) {
      wctx.clearRect(0, 0, W, H);
      const baseGrad = wctx.createLinearGradient(0, 0, W, H);
      baseGrad.addColorStop(0, "#dfe3e8");
      baseGrad.addColorStop(0.5, "#cfd5dd");
      baseGrad.addColorStop(1, "#e5e8ec");
      wctx.fillStyle = baseGrad;
      wctx.fillRect(0, 0, W, H);

      const minDim = Math.min(W, H);
      blobs.forEach((b, idx) => {
        b.x += b.vx;
        b.y += b.vy;
        if (b.x < 0.08 || b.x > 0.92) b.vx *= -1;
        if (b.y < 0.08 || b.y > 0.92) b.vy *= -1;
        const cx = b.x * W;
        const cy = b.y * H;
        const rad = b.r * minDim;
        const g = wctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        if (idx % 2 === 0) {
          g.addColorStop(0, "rgba(25, 28, 34, 0.34)");
          g.addColorStop(1, "rgba(25, 28, 34, 0)");
        } else {
          g.addColorStop(0, "rgba(212, 246, 91, 0.28)");
          g.addColorStop(1, "rgba(212, 246, 91, 0)");
        }
        wctx.fillStyle = g;
        wctx.beginPath();
        wctx.arc(cx, cy, rad, 0, TWO_PI);
        wctx.fill();
      });
    }
    requestAnimationFrame(renderAmbientBg);
  }
  requestAnimationFrame(renderAmbientBg);

  // ===== Growing Glass Dock (360° Room) =====
  const dock = document.getElementById("dock");
  const dockItems = dock ? Array.from(dock.querySelectorAll(".dock-item")) : [];
  const BASE_SIZE = 42;
  const MAX_ADD = 18;
  const MAG_RADIUS = 118;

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
  if (dock) {
    dock.addEventListener("pointermove", e => {
      if (window.innerWidth <= 640) return;
      applyDockSizes(e.clientX, false);
    });
    dock.addEventListener("pointerleave", () => applyDockSizes(null, true));
  }

  // ===== Floating Window Manager (preserved for RUNNER.app) =====
  const windowsLayer = document.getElementById("windows-layer");
  let zTop = 870;
  const openWins = {};
  const setDot = (k, on) => dockItems.forEach(d => { if (d.dataset.open === k) d.classList.toggle("active", on); });

  function openWindow(key, title, code, html, wO) {
    if (openWins[key]) { openWins[key].style.zIndex = ++zTop; return; }
    const win = document.createElement("section");
    win.className = "win";
    win.style.zIndex = ++zTop;
    if (wO) win.style.width = wO;
    const off = Object.keys(openWins).length * 20;
    win.style.left = Math.min(120 + off, Math.max(12, window.innerWidth - 575)) + "px";
    win.style.top = Math.min(82 + off, 128) + "px";
    win.innerHTML = `<div class="win-bar"><div class="win-left"><div class="traffic"><button class="t-close" type="button" aria-label="Cerrar"></button><button class="t-min" type="button" aria-label="Minimizar"></button><button class="t-max" type="button" aria-label="Maximizar"></button></div><span class="win-code">${code}</span><span>${title}</span></div><span style="font-size:10px;opacity:0.65;">KOKO.SYS</span></div><div class="win-body">${html}</div>`;
    win.addEventListener("pointerdown", () => { win.style.zIndex = ++zTop; });
    const close = () => { win.remove(); delete openWins[key]; setDot(key, false); };
    win.querySelector(".t-close").addEventListener("click", close);
    win.querySelector(".t-min").addEventListener("click", close);
    let maxed = false;
    win.querySelector(".t-max").addEventListener("click", () => {
      maxed = !maxed;
      win.style.left = maxed ? "12px" : "120px";
      win.style.top = maxed ? "74px" : "82px";
      win.style.width = maxed ? "calc(100vw - 24px)" : (wO || "min(560px, calc(100vw - 24px))");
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
      win.style.top = Math.max(10, oy + e.clientY - sy) + "px";
    });
    bar.addEventListener("pointerup", () => { drag = false; });
    windowsLayer.appendChild(win);
    openWins[key] = win;
    setDot(key, true);
  }

  // ===== RUNNER.app (game logic untouched per user request) =====
  function openRunner() {
    if (openWins["runner"]) { openWins["runner"].style.zIndex = ++zTop; return; }
    openWindow("runner", "RUNNER.app", "APP-02", `<p class="win-sub">MVP procedural - Espacio o tap para saltar.</p><div class="app-toolbar"><span id="runner-score">SCORE: 0</span><span id="runner-best" style="color:var(--ink-secondary);">BEST: ${localStorage.getItem("koko_runner_best") || 0}</span><button id="runner-start" class="tool-btn btn-accent" type="button">JUGAR</button></div><canvas id="runner-canvas" class="canvas-frame" width="510" height="190"></canvas>`);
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

  // ===== Audio Engine (synced between Mini Player, Sidebar Notes & Right Rail) =====
  const playerPanel = document.getElementById("mini-player");
  const pTitle = document.getElementById("player-title");
  const pMeta = document.getElementById("player-meta");
  const pToggle = document.getElementById("player-toggle");
  const railPlayerTitle = document.getElementById("rail-player-title");
  const railPlayerMeta = document.getElementById("rail-player-meta");
  const railTrackName = document.getElementById("os-rail-track-name");
  const railPlayBtn = document.getElementById("rail-play-btn");
  const railPlayIcon = document.getElementById("rail-play-icon");

  let tIdx = 0, actx = null, stimer = null, audioEl = null, playing = false;

  const togglePlayer = show => {
    if (!playerPanel) return;
    if (show) playerPanel.classList.remove("hidden");
    else playerPanel.classList.toggle("hidden");
  };

  function syncPlayerUI() {
    const t = DATA.tracks[tIdx];
    if (pTitle) pTitle.textContent = t.title;
    if (pMeta) pMeta.textContent = t.meta;
    if (railPlayerTitle) railPlayerTitle.textContent = t.title;
    if (railPlayerMeta) railPlayerMeta.textContent = t.meta;
    if (railTrackName) railTrackName.textContent = t.title;
    if (pToggle) pToggle.textContent = playing ? "PAUSE" : "PLAY";
    if (playerPanel) playerPanel.classList.toggle("playing", playing);
    document.body.classList.toggle("audio-playing", playing);
    if (railPlayIcon) {
      railPlayIcon.innerHTML = playing
        ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
        : '<polygon points="7,5 19,12 7,19"/>';
    }
    if (currentSection === "music") renderSection("music");
  }

  function loadT(i) {
    tIdx = (i + DATA.tracks.length) % DATA.tracks.length;
    if (playing) { stopPlayback(); startPlayback(); }
    else syncPlayerUI();
  }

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
    syncPlayerUI();
  }

  function stopPlayback() {
    clearInterval(stimer);
    stimer = null;
    if (audioEl) { audioEl.pause(); audioEl = null; }
    playing = false;
    syncPlayerUI();
  }

  function playTrackIndex(idx) {
    if (tIdx === idx && playing) { stopPlayback(); return; }
    tIdx = idx;
    stopPlayback();
    startPlayback();
  }

  loadT(0);
  const topPlayerBtn = document.getElementById("top-player-btn");
  if (topPlayerBtn) topPlayerBtn.addEventListener("click", () => togglePlayer());
  const playerCloseBtn = document.getElementById("player-close");
  if (playerCloseBtn) playerCloseBtn.addEventListener("click", () => playerPanel.classList.add("hidden"));
  const playerPrev = document.getElementById("player-prev");
  if (playerPrev) playerPrev.addEventListener("click", () => loadT(tIdx - 1));
  const playerNext = document.getElementById("player-next");
  if (playerNext) playerNext.addEventListener("click", () => loadT(tIdx + 1));
  if (pToggle) pToggle.addEventListener("click", () => playing ? stopPlayback() : startPlayback());
  if (railPlayBtn) railPlayBtn.addEventListener("click", () => playing ? stopPlayback() : startPlayback());

  // ===== Sidebar Audio Notes & Right Rail Waveform =====
  const sbNotesEl = document.getElementById("sb-audio-notes");
  if (sbNotesEl) {
    const classes = ["is-lime", "is-mint", ""];
    sbNotesEl.innerHTML = DATA.tracks.map((tr, idx) => `
      <button class="sb-note-pill ${classes[idx % classes.length]}" data-track="${idx}" type="button">
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:96px;">${tr.title.split(" ")[0]}</span>
        <span class="sb-note-bars" aria-hidden="true">
          <i style="height:6px"></i><i style="height:12px"></i><i style="height:8px"></i><i style="height:14px"></i><i style="height:7px"></i><i style="height:11px"></i>
        </span>
      </button>
    `).join("");
    sbNotesEl.querySelectorAll("[data-track]").forEach(btn => {
      btn.addEventListener("click", () => playTrackIndex(Number(btn.dataset.track)));
    });
  }

  const waveEl = document.getElementById("rail-wave-bars");
  if (waveEl) {
    const heights = [10, 18, 28, 14, 24, 34, 20, 12, 26, 32, 18, 30, 14, 22, 34, 26, 16, 20, 12, 28, 16, 22, 10, 14, 18, 12];
    waveEl.innerHTML = heights.map((h, i) => `<span class="${i < 16 ? "is-hot" : ""}" style="height:${h}px"></span>`).join("");
  }

  // ===== Right Rail Theme Switch (synced with KokoTheme) =====
  const osThemeSwitch = document.getElementById("os-theme-switch");
  if (osThemeSwitch) {
    osThemeSwitch.addEventListener("click", () => {
      if (window.KokoTheme) window.KokoTheme.toggle();
      else {
        const cur = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = cur;
      }
    });
  }

  // ===== Right Rail Activity Calendar =====
  const calGrid = document.getElementById("os-cal-grid");
  const calMonthLabel = document.getElementById("cal-month-label");
  const calFilterRow = document.getElementById("cal-filter-row");
  const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  let calMonthOffset = 0;
  let calFilter = "all";

  const ACTIVE_PATTERNS = {
    all: [2, 5, 6, 8, 12, 13, 14, 18, 21, 22, 26, 27, 29, 30],
    audio: [2, 6, 12, 14, 18, 22, 27, 30],
    visual: [5, 8, 13, 21, 26, 29],
    dev: [5, 6, 12, 13, 21, 22, 27]
  };

  function renderCalendar() {
    if (!calGrid) return;
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() + calMonthOffset, 1);
    const daysInMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const startWeekday = (target.getDay() + 6) % 7;
    if (calMonthLabel) calMonthLabel.textContent = `${MONTHS[target.getMonth()]} ${target.getFullYear()}`;
    const activeSet = new Set(ACTIVE_PATTERNS[calFilter] || ACTIVE_PATTERNS.all);

    let html = "";
    for (let i = 0; i < startWeekday; i++) {
      html += `<span class="cal-day is-dashed" aria-hidden="true"></span>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cls = activeSet.has(d) ? "cal-day is-active" : "cal-day";
      html += `<span class="${cls}">${d}</span>`;
    }
    calGrid.innerHTML = html;
  }
  renderCalendar();

  if (calFilterRow) {
    calFilterRow.querySelectorAll(".filter-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        calFilter = btn.dataset.filter;
        calFilterRow.querySelectorAll(".filter-pill").forEach(b => b.classList.toggle("active", b === btn));
        renderCalendar();
      });
    });
  }
  const calPrevBtn = document.getElementById("cal-prev-btn");
  const calNextBtn = document.getElementById("cal-next-btn");
  if (calPrevBtn) calPrevBtn.addEventListener("click", () => { calMonthOffset--; renderCalendar(); });
  if (calNextBtn) calNextBtn.addEventListener("click", () => { calMonthOffset++; renderCalendar(); });

  // ===== Right Rail Session Timer =====
  const timerEl = document.getElementById("os-session-timer");
  const timerToggleBtn = document.getElementById("timer-toggle-btn");
  const timerResetBtn = document.getElementById("timer-reset-btn");
  let sessionSec = 0;
  let timerRunning = true;

  function formatSec(s) {
    const h = String(Math.floor(s / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const sec = String(s % 60).padStart(2, "0");
    return `${h}:${m}:${sec}`;
  }
  setInterval(() => {
    if (!timerRunning) return;
    sessionSec++;
    if (timerEl) timerEl.textContent = formatSec(sessionSec);
  }, 1000);

  if (timerToggleBtn) {
    timerToggleBtn.addEventListener("click", () => {
      timerRunning = !timerRunning;
      timerToggleBtn.textContent = timerRunning ? "❚❚" : "▶";
    });
  }
  if (timerResetBtn) {
    timerResetBtn.addEventListener("click", () => {
      sessionSec = 0;
      if (timerEl) timerEl.textContent = "00:00:00";
    });
  }

  // ===== Center Bento Workspace Renderer =====
  const osContent = document.getElementById("os-content");
  const osPageTitle = document.getElementById("os-page-title");
  const osPageSub = document.getElementById("os-page-sub");
  const navButtons = Array.from(document.querySelectorAll(".os-nav-item"));

  const SECTION_META = {
    overview: { title: "KOKO OS Workspace", sub: "Música, dirección visual, apps y proyectos de @koko_nboi" },
    propio: { title: "Proyectos Propios", sub: DATA.folders.propio.subtitle },
    content: { title: "Contenido & Visuales", sub: DATA.folders.content.subtitle },
    music: { title: "Música & Beats", sub: "Demos en vivo, loops de sintetizador y pistas de estudio" },
    about: { title: "Sobre mí", sub: `${DATA.profile.name} · ${DATA.profile.location}` },
    contact: { title: "Contacto & Booking", sub: "Música, dirección visual, contenido y desarrollo web" },
    trash: { title: "Archivo & Bocetos", sub: DATA.folders.trash.subtitle }
  };

  function setActiveNav(sec) {
    navButtons.forEach(btn => btn.classList.toggle("active", btn.dataset.section === sec));
  }

  function renderOverview() {
    const totalProjects = DATA.folders.propio.items.length + DATA.folders.content.items.length;
    const bars = [
      { m: "Ene", h: 52 },
      { m: "Feb", h: 86 },
      { m: "Mar", h: 62 },
      { m: "Abr", h: 74 },
      { m: "May", h: 100 },
      { m: "Jun", h: 88, dashed: true },
      { m: "Jul", h: 46 }
    ];
    return `
      <div class="bento-top-row">
        <article class="bento-card card-surface metric-card" data-jump="propio">
          <div class="bento-card-head">
            <div class="card-kicker"><span>Proyectos</span></div>
            <span class="circle-arrow-btn">↗</span>
          </div>
          <div class="big-metric">${totalProjects} activos</div>
          <div class="split-progress" aria-hidden="true">
            <span class="seg-lime"></span>
            <span class="seg-mint"></span>
          </div>
          <div class="progress-legend">
            <span class="legend-item"><i class="dot-sm dot-lime"></i> En producción</span>
            <span class="legend-item"><i class="dot-sm dot-mint"></i> Publicados</span>
          </div>
        </article>

        <article class="bento-card card-lime core-card" data-jump="about">
          <div class="bento-card-head">
            <div>
              <div class="card-kicker"><strong>KOKO NBOI</strong></div>
              <span class="card-sub-dark">R&B / Reggaetón Alt · Dir. Creativa</span>
            </div>
            <span class="circle-arrow-btn">↗</span>
          </div>
          <div class="core-avatars">
            <div class="chip-stack">
              <span class="chip-dark-soft">Audio</span>
              <span class="chip-dark-soft">Visual</span>
              <span class="chip-dark-soft">Web Apps</span>
            </div>
            <span class="badge-obsidian-circle">+${DATA.profile.skills.length}</span>
          </div>
        </article>

        <button class="dashed-portal-card" id="bento-enter-room" type="button">
          <span class="portal-pill-tip">Explorar en 360°</span>
          <span class="portal-title">Volver al Loft</span>
          <span class="portal-plus">↗</span>
        </button>
      </div>

      <section class="bento-card card-obsidian bento-obsidian-row">
        <div class="studio-chart-wrap">
          <div class="studio-bars">
            ${bars.map(b => `
              <div class="studio-bar-col">
                <div class="studio-bar ${b.dashed ? "is-dashed" : ""}" style="height:${b.h}%"></div>
                <span>${b.m}</span>
              </div>
            `).join("")}
          </div>
          <svg class="studio-wave-svg" viewBox="0 0 280 80" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="kokoWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#8be6d5"/>
                <stop offset="55%" stop-color="#d4f65b"/>
                <stop offset="100%" stop-color="#d4f65b"/>
              </linearGradient>
            </defs>
            <path d="M 4 64 C 36 22, 62 24, 92 52 C 122 76, 152 60, 178 24 C 202 -2, 232 28, 276 58" fill="none" stroke="url(#kokoWaveGrad)" stroke-width="3.5" stroke-linecap="round"/>
          </svg>
        </div>

        <div class="studio-stats-panel">
          <div class="stat-line">
            <div class="stat-line-left">
              <span class="stat-icon-circle">♪</span>
              <div class="stat-line-text">Pistas & Sketches<br><span style="opacity:0.6;font-weight:500;">KOKO_PLAYER</span></div>
            </div>
            <span class="stat-badge-pill">${DATA.tracks.length} demos</span>
          </div>
          <div class="stat-line">
            <div class="stat-line-left">
              <span class="stat-icon-circle">↑</span>
              <div class="stat-line-text">Ecosistema Web<br><span style="opacity:0.6;font-weight:500;">Apps & Loft 360°</span></div>
            </div>
            <span class="stat-badge-pill">${DATA.folders.propio.items.length} live</span>
          </div>
          <div class="stat-foot-legend">
            <span class="legend-item"><i class="dot-sm dot-lime"></i> 2026-2027</span>
            <span class="legend-item"><i class="dot-sm dot-mint"></i> Activo</span>
          </div>
        </div>
      </section>

      <section class="bento-card card-surface bento-schedule-card">
        <div class="schedule-head">
          <div class="card-kicker"><span>Roadmap & Entregas</span></div>
          <span class="schedule-range">2026 - 2027</span>
          <button class="pill-action-sm" data-jump="propio" type="button">Ver proyectos +</button>
        </div>
        <div class="schedule-body">
          <div class="schedule-left-stack">
            <div class="mini-white-tile" data-jump="about">
              <strong>${DATA.profile.skills.length} áreas<br>creativas</strong>
              <span class="circle-arrow-btn">↗</span>
            </div>
            <div class="process-lime-tile">
              <div class="bento-card-head">
                <strong style="font-size:13px;">Pipeline</strong>
                <span class="circle-arrow-btn" style="width:26px;height:26px;font-size:11px;">↗</span>
              </div>
              <div class="process-row"><span class="process-pill-solid">En Estudio</span><span class="process-pill-dash"></span></div>
              <div class="process-row"><span class="process-pill-solid">En Mezcla</span><span class="process-pill-dash"></span></div>
              <div class="process-row"><span class="process-pill-solid">Publicado</span><span class="process-pill-dash"></span></div>
            </div>
          </div>

          <div class="timeline-lanes">
            ${DATA.folders.propio.items.map((it, idx) => `
              <div class="timeline-item ${idx === 0 ? "is-featured" : ""}" data-jump="propio">
                <div class="timeline-item-left">
                  <span class="timeline-dot-badge">0${idx + 1}</span>
                  <div class="timeline-meta">
                    <strong>${it.title}</strong>
                    <span>${it.role}</span>
                  </div>
                </div>
                <span class="timeline-pct">${it.tag}</span>
              </div>
            `).join("")}
          </div>
        </div>
      </section>
    `;
  }

  function renderFolderSection(key) {
    const f = DATA.folders[key];
    return `
      <div class="section-bento-grid">
        ${f.items.map((it, idx) => {
          const styleCls = idx === 0 ? "card-lime" : idx === 1 ? "card-obsidian" : "card-surface";
          return `
            <article class="bento-card ${styleCls} project-bento-card">
              <div>
                <div class="project-card-top">
                  <div>
                    <div class="project-card-title">${it.title}</div>
                    <div class="project-card-role">${it.year} · ${it.role}</div>
                  </div>
                  <span class="project-tag-pill">${it.tag}</span>
                </div>
                <p class="project-card-desc" style="margin-top:10px;">${it.desc}</p>
              </div>
              ${it.links.length ? `<div class="project-links-row">${it.links.map(l => `<a class="pill-link-btn" href="${l.url}" target="_blank" rel="noreferrer">${l.label} ↗</a>`).join("")}</div>` : ""}
            </article>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderMusicSection() {
    return `
      <section class="bento-card card-obsidian" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div>
          <span class="project-tag-pill">KOKO_PLAYER · SYNTH ENGINE</span>
          <h2 style="font-size:22px;font-weight:800;letter-spacing:-0.03em;margin-top:8px;">${DATA.tracks[tIdx].title}</h2>
          <p style="font-size:12.5px;opacity:0.72;margin-top:3px;">${DATA.tracks[tIdx].meta}</p>
        </div>
        <button class="pill-action-sm btn-accent" id="music-main-toggle" type="button" style="height:38px;padding:0 18px;">
          ${playing ? "Pausar reproducción" : "Reproducir ahora"}
        </button>
      </section>
      <div class="track-deck-list">
        ${DATA.tracks.map((tr, i) => `
          <div class="track-deck-row ${i === tIdx ? "is-active" : ""}">
            <div>
              <strong style="font-size:14px;display:block;">${tr.title}</strong>
              <span style="font-family:var(--font-mono);font-size:11px;opacity:0.74;">${tr.meta}</span>
            </div>
            <button class="pill-action-sm" data-play-idx="${i}" type="button">
              ${i === tIdx && playing ? "Pausar" : "Escuchar ▶"}
            </button>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderAboutSection() {
    const p = DATA.profile;
    return `
      <section class="bento-card card-lime" style="display:flex;flex-direction:column;gap:10px;">
        <div class="bento-card-head">
          <div>
            <strong style="font-size:20px;letter-spacing:-0.03em;">${p.name}</strong>
            <span class="card-sub-dark">${p.handle} · ${p.location}</span>
          </div>
          <span class="badge-obsidian-circle">KN</span>
        </div>
        <p style="font-size:13.5px;line-height:1.58;max-width:62ch;">${p.bio}</p>
      </section>
      <section class="bento-card card-surface">
        <div class="bento-card-head" style="margin-bottom:14px;">
          <div class="card-kicker"><span>Herramientas & Disciplinas</span></div>
          <span style="font-family:var(--font-mono);font-size:11px;color:var(--ink-muted);">${p.skills.length} áreas</span>
        </div>
        <div class="skills-bento-list">
          ${p.skills.map(s => `
            <div class="skill-bento-row">
              <div class="skill-bento-meta">
                <span>${s.name} · <span style="opacity:0.65;">${s.area}</span></span>
                <span>${s.level}%</span>
              </div>
              <div class="skill-bento-bar">
                <div class="skill-bento-fill ${s.lime ? "is-lime" : ""}" style="width:${s.level}%"></div>
              </div>
            </div>
          `).join("")}
        </div>
      </section>
    `;
  }

  function renderContactSection() {
    const p = DATA.profile;
    return `
      <div class="section-bento-grid">
        <article class="bento-card card-obsidian project-bento-card">
          <div>
            <span class="project-tag-pill">CORREO DIRECTO</span>
            <h2 style="font-size:20px;font-weight:800;margin-top:12px;">${p.handle}</h2>
            <p class="project-card-desc" style="margin-top:6px;">Disponible para colaboraciones de música, dirección visual, eventos y desarrollo web.</p>
          </div>
          <div class="project-links-row">
            <a class="pill-link-btn" href="mailto:${p.email}">${p.email} ↗</a>
            <button class="pill-action-sm" id="copy-email-btn" type="button">Copiar correo</button>
          </div>
        </article>
        <article class="bento-card card-lime project-bento-card">
          <div>
            <div class="project-card-title">Redes & Plataformas</div>
            <p class="project-card-desc" style="margin-top:8px;">Sigue lanzamientos, directos de producción y repositorios abiertos.</p>
          </div>
          <div class="project-links-row">
            ${p.socials.map(s => `<a class="pill-link-btn" href="${s.url}" target="_blank" rel="noreferrer">${s.label} ↗</a>`).join("")}
          </div>
        </article>
      </div>
    `;
  }

  function renderSection(sec) {
    if (sec === "runner") {
      openRunner();
      return;
    }
    currentSection = SECTION_META[sec] ? sec : "overview";
    setActiveNav(currentSection);
    const meta = SECTION_META[currentSection];
    if (osPageTitle) osPageTitle.textContent = meta.title;
    if (osPageSub) osPageSub.textContent = meta.sub;
    if (!osContent) return;

    if (currentSection === "overview") osContent.innerHTML = renderOverview();
    else if (currentSection === "propio" || currentSection === "content" || currentSection === "trash") osContent.innerHTML = renderFolderSection(currentSection);
    else if (currentSection === "music") osContent.innerHTML = renderMusicSection();
    else if (currentSection === "about") osContent.innerHTML = renderAboutSection();
    else if (currentSection === "contact") osContent.innerHTML = renderContactSection();

    osContent.querySelectorAll("[data-jump]").forEach(el => {
      el.addEventListener("click", () => renderSection(el.dataset.jump));
    });
    const backRoomTile = osContent.querySelector("#bento-enter-room");
    if (backRoomTile) backRoomTile.addEventListener("click", () => switchView("room"));

    osContent.querySelectorAll("[data-play-idx]").forEach(btn => {
      btn.addEventListener("click", () => playTrackIndex(Number(btn.dataset.playIdx)));
    });
    const musicMainToggle = osContent.querySelector("#music-main-toggle");
    if (musicMainToggle) musicMainToggle.addEventListener("click", () => playing ? stopPlayback() : startPlayback());

    const copyBtn = osContent.querySelector("#copy-email-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(DATA.profile.email).catch(() => {});
        copyBtn.textContent = "Copiado";
        setTimeout(() => { copyBtn.textContent = "Copiar correo"; }, 1600);
      });
    }
  }

  navButtons.forEach(btn => {
    btn.addEventListener("click", () => renderSection(btn.dataset.section));
  });

  const sbOpenContact = document.getElementById("sb-open-contact");
  if (sbOpenContact) sbOpenContact.addEventListener("click", () => renderSection("contact"));
  const osNotifBtn = document.getElementById("os-notif-btn");
  if (osNotifBtn) osNotifBtn.addEventListener("click", () => renderSection("music"));
  const railAllTracks = document.getElementById("rail-all-tracks");
  if (railAllTracks) railAllTracks.addEventListener("click", () => renderSection("music"));
  const railCalAction = document.getElementById("rail-cal-action");
  if (railCalAction) railCalAction.addEventListener("click", () => renderSection("propio"));
  const railProfileBtn = document.getElementById("os-rail-profile-btn");
  if (railProfileBtn) railProfileBtn.addEventListener("click", () => renderSection("about"));
  const railRunnerBtn = document.getElementById("rail-runner-btn");
  if (railRunnerBtn) railRunnerBtn.addEventListener("click", openRunner);

  function openFolder(key) {
    switchView("os");
    renderSection(key);
  }
  function openAbout() {
    switchView("os");
    renderSection("about");
  }
  function openContact() {
    switchView("os");
    renderSection("contact");
  }

  function triggerOpen(id) {
    if (id === "propio" || id === "content" || id === "trash") openFolder(id);
    else if (id === "about") openAbout();
    else if (id === "contact") openContact();
    else if (id === "runner") openRunner();
  }

  dockItems.forEach(btn => btn.addEventListener("click", () => {
    if (btn.dataset.action) switchView(btn.dataset.action);
    else triggerOpen(btn.dataset.open);
  }));
  const topContactBtn = document.getElementById("top-contact-btn");
  if (topContactBtn) topContactBtn.addEventListener("click", openContact);

  renderSection("overview");

  window.KokoOS = {
    getCurrentView: () => currentView,
    switchView,
    openFolder,
    openAbout,
    openContact,
    openRunner,
    togglePlayer
  };
})();
