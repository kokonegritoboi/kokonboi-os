// KOKO OS — Real Liquid Glass Desktop (No topbar, centered clock, top hot-edge exit, freely draggable tool icons, fixed-height dynamic-width section Dock)
(function () {
  const TWO_PI = Math.PI * 2;
  const DATA = window.KOKO_DATA;

  // ===== Centered Wallpaper Clock (2x2 Stacked Digits + Live Analog Hands) =====
  const h1El = document.getElementById("os-h1");
  const h2El = document.getElementById("os-h2");
  const m1El = document.getElementById("os-m1");
  const m2El = document.getElementById("os-m2");
  const handHour = document.getElementById("hand-hour");
  const handMin = document.getElementById("hand-min");
  const osDateEl = document.getElementById("os-date");
  function updateClock() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = d.getSeconds();
    if (h1El) h1El.textContent = hh[0];
    if (h2El) h2El.textContent = hh[1];
    if (m1El) m1El.textContent = mm[0];
    if (m2El) m2El.textContent = mm[1];
    const hAngle = ((d.getHours() % 12) + d.getMinutes() / 60) * 30;
    const mAngle = (d.getMinutes() + ss / 60) * 6;
    if (handHour) handHour.setAttribute("transform", `rotate(${hAngle.toFixed(1)} 50 50)`);
    if (handMin) handMin.setAttribute("transform", `rotate(${mAngle.toFixed(1)} 50 50)`);
    if (osDateEl) {
      const wd = d.toLocaleDateString("es-MX", { weekday: "short" }).replace(/\./g, "").toUpperCase();
      const day = d.getDate();
      const mo = d.toLocaleDateString("es-MX", { month: "short" }).replace(/\./g, "").toUpperCase();
      osDateEl.textContent = `${wd} · ${day} ${mo}`;
    }
  }
  updateClock();
  setInterval(updateClock, 1000);

  // ===== View Switching (360° Loft <-> PC Desktop) =====
  let currentView = "room";
  const roomView = document.getElementById("room-view");
  const osView = document.getElementById("os-view");
  const hotzone = document.getElementById("os-top-hotzone");

  function switchView(target) {
    currentView = target === "os" ? "os" : "room";
    document.body.classList.toggle("os-active", currentView === "os");
    if (currentView === "room") {
      roomView.classList.remove("hidden");
      osView.classList.add("hidden");
      if (hotzone) hotzone.classList.remove("is-revealed");
    } else {
      osView.classList.remove("hidden");
      roomView.classList.add("hidden");
      resizeOsWp();
      clampDesktopIcons();
      const fabPanel = document.getElementById("room-fab-panel");
      const fabTrig = document.getElementById("room-fab-trigger");
      if (fabPanel && fabTrig) {
        fabPanel.classList.add("hidden");
        fabTrig.classList.remove("is-open");
        fabTrig.setAttribute("aria-expanded", "false");
      }
    }
  }

  // ===== Top Hot-Edge Exit Trigger =====
  const osBackRoomBtn = document.getElementById("os-back-room-btn");
  if (osBackRoomBtn) osBackRoomBtn.addEventListener("click", () => switchView("room"));

  if (hotzone) {
    let hideTimer = null;
    window.addEventListener("pointermove", e => {
      if (currentView !== "os" || e.pointerType === "touch") return;
      if (e.clientY <= 44) {
        clearTimeout(hideTimer);
        hotzone.classList.add("is-revealed");
      } else if (e.clientY > 110 && hotzone.classList.contains("is-revealed")) {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => hotzone.classList.remove("is-revealed"), 260);
      }
    });
  }

  // ===== Ambient Dynamic Wallpaper Canvas (Day & Night reactive) =====
  const wp = document.getElementById("wp-canvas");
  const wctx = wp ? wp.getContext("2d") : null;
  let W = 0, H = 0;
  const blobs = Array.from({ length: 6 }, (_, i) => ({
    x: 0.16 + (i % 3) * 0.34,
    y: 0.24 + Math.floor(i / 3) * 0.48,
    vx: (i % 2 === 0 ? 1 : -1) * (0.00038 + i * 0.00007),
    vy: (i % 2 === 0 ? -1 : 1) * (0.00032 + i * 0.00005),
    r: 0.26 + (i % 3) * 0.07
  }));

  function resizeOsWp() {
    if (!wp) return;
    W = wp.width = osView.clientWidth || window.innerWidth;
    H = wp.height = osView.clientHeight || window.innerHeight;
  }
  window.addEventListener("resize", () => {
    if (currentView === "os") {
      resizeOsWp();
      clampDesktopIcons();
    }
  });

  function renderAmbientBg() {
    if (currentView === "os" && wctx && W > 0 && H > 0) {
      const isDark = document.documentElement.dataset.theme !== "light";
      const baseGrad = wctx.createLinearGradient(0, 0, W, H);
      if (isDark) {
        baseGrad.addColorStop(0, "#0b0d11");
        baseGrad.addColorStop(0.5, "#151922");
        baseGrad.addColorStop(1, "#090b0f");
      } else {
        baseGrad.addColorStop(0, "#e3e7ed");
        baseGrad.addColorStop(0.5, "#d2d8e1");
        baseGrad.addColorStop(1, "#eaedf2");
      }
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
          g.addColorStop(0, isDark ? "rgba(139, 230, 213, 0.16)" : "rgba(25, 28, 34, 0.22)");
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
        } else {
          g.addColorStop(0, isDark ? "rgba(212, 246, 91, 0.18)" : "rgba(212, 246, 91, 0.34)");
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

  // ===== Fixed-Height, Dynamic-Width Liquid Glass Dock =====
  // Dock cell height is locked to 64px in CSS; icons grow upward smoothly while gap stays constant (10px)
  const dock = document.getElementById("dock");
  const dockItems = dock ? Array.from(dock.querySelectorAll(".dock-item")) : [];
  const BASE_SIZE = 44;
  const MAX_ADD = 24;
  const MAG_RADIUS = 128;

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
        sz = 38;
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

  // ===== Freely Draggable Desktop Tool Icons (persisted in localStorage) =====
  const deskIcons = Array.from(document.querySelectorAll(".desk-icon"));
  const POS_KEY = "koko_desk_pos_v5";
  let savedPos = {};
  try {
    savedPos = JSON.parse(localStorage.getItem(POS_KEY) || "{}") || {};
  } catch (_) {}

  function iconKey(el, idx) {
    return el.dataset.tool || el.dataset.open || ("icon_" + idx);
  }

  const RIGHT_SIDE_AI = ["Gemini", "Claude", "Muse"];
  function defaultIconPos(key, idx) {
    if (key === "trash") {
      return { x: Math.max(24, window.innerWidth - 118), y: Math.max(24, window.innerHeight - 190) };
    }
    const aiIdx = RIGHT_SIDE_AI.indexOf(key);
    if (aiIdx !== -1) {
      return { x: Math.max(24, window.innerWidth - 118), y: 28 + aiIdx * 106 };
    }
    const colH = Math.max(1, Math.floor((window.innerHeight - 180) / 106));
    const col = Math.floor(idx / colH);
    const row = idx % colH;
    return { x: 24 + col * 108, y: 28 + row * 106 };
  }

  function savePositions() {
    try { localStorage.setItem(POS_KEY, JSON.stringify(savedPos)); } catch (_) {}
  }

  function setIconPos(el, x, y) {
    const maxX = Math.max(12, window.innerWidth - 100);
    const maxY = Math.max(12, window.innerHeight - 114);
    const cx = Math.max(8, Math.min(maxX, x));
    const cy = Math.max(14, Math.min(maxY, y));
    el.style.left = `${Math.round(cx)}px`;
    el.style.top = `${Math.round(cy)}px`;
    return { x: Math.round(cx), y: Math.round(cy) };
  }

  function clampDesktopIcons() {
    if (window.innerWidth <= 640) {
      deskIcons.forEach(el => {
        el.style.left = "";
        el.style.top = "";
      });
      return;
    }
    deskIcons.forEach((el, idx) => {
      const k = iconKey(el, idx);
      const p = savedPos[k] || defaultIconPos(k, idx);
      savedPos[k] = setIconPos(el, p.x, p.y);
    });
  }
  clampDesktopIcons();

  deskIcons.forEach((icon, idx) => {
    const key = iconKey(icon, idx);
    let dragging = false, moved = false;
    let startX = 0, startY = 0, origX = 0, origY = 0;

    icon.addEventListener("click", () => {
      if (window.innerWidth <= 640) {
        openIconTarget(icon);
      }
    });

    icon.addEventListener("pointerdown", e => {
      if (window.innerWidth <= 640) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.stopPropagation();
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      origX = parseFloat(icon.style.left) || 24;
      origY = parseFloat(icon.style.top) || 28;
      icon.setPointerCapture(e.pointerId);
    });

    icon.addEventListener("pointermove", e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true;
        icon.classList.add("is-dragging");
      }
      if (moved) {
        savedPos[key] = setIconPos(icon, origX + dx, origY + dy);
      }
    });

    const finishDrag = () => {
      if (!dragging) return;
      dragging = false;
      icon.classList.remove("is-dragging");
      if (moved) {
        savePositions();
      } else {
        openIconTarget(icon);
      }
    };
    icon.addEventListener("pointerup", finishDrag);
    icon.addEventListener("pointercancel", finishDrag);
  });

  osView.addEventListener("pointerdown", e => {
    if (!e.target.closest(".desk-icon")) {
      deskIcons.forEach(ic => ic.classList.remove("is-selected"));
    }
  });

  function openIconTarget(icon) {
    if (icon.dataset.tool) openTool(icon.dataset.tool);
    else if (icon.dataset.open) triggerOpen(icon.dataset.open);
  }

  // ===== Floating Liquid Glass Window Manager =====
  const windowsLayer = document.getElementById("windows-layer");
  let zTop = 880;
  const openWins = {};
  const setDot = (k, on) => dockItems.forEach(d => { if (d.dataset.open === k) d.classList.toggle("active", on); });

  function focusWin(key) {
    if (openWins[key]) openWins[key].style.zIndex = ++zTop;
  }

  function openWindow(key, title, code, html, wO) {
    if (openWins[key]) {
      focusWin(key);
      return openWins[key];
    }
    const win = document.createElement("section");
    win.className = "win";
    win.style.zIndex = ++zTop;
    if (wO) win.style.width = wO;
    const off = Object.keys(openWins).length * 24;
    const defaultW = Math.min(680, window.innerWidth - 28);
    win.style.left = Math.max(14, Math.min(168 + off, window.innerWidth - defaultW - 14)) + "px";
    win.style.top = Math.min(72 + off, 140) + "px";
    win.innerHTML = `<div class="win-bar"><div class="win-left"><div class="traffic"><button class="t-close" type="button" aria-label="Cerrar"></button><button class="t-min" type="button" aria-label="Minimizar"></button><button class="t-max" type="button" aria-label="Maximizar"></button></div><span class="win-code">${code}</span><span>${title}</span></div><span style="font-family:var(--font-mono);font-size:10px;opacity:0.55;">KOKO.OS</span></div><div class="win-body">${html}</div>`;
    win.addEventListener("pointerdown", () => focusWin(key));
    const close = () => { win.remove(); delete openWins[key]; setDot(key, false); };
    win.querySelector(".t-close").addEventListener("click", close);
    win.querySelector(".t-min").addEventListener("click", close);
    let maxed = false;
    win.querySelector(".t-max").addEventListener("click", () => {
      maxed = !maxed;
      win.classList.toggle("is-maximized", maxed);
      win.style.left = maxed ? "14px" : Math.max(14, Math.min(168 + off, window.innerWidth - defaultW - 14)) + "px";
      win.style.top = maxed ? "14px" : Math.min(72 + off, 140) + "px";
      win.style.width = maxed ? "calc(100vw - 28px)" : (wO || "min(680px, calc(100vw - 28px))");
      win.style.height = maxed ? "calc(100dvh - 108px)" : "";
      win.style.maxHeight = maxed ? "calc(100dvh - 108px)" : "calc(100dvh - 140px)";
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
      win.style.top = Math.max(12, oy + e.clientY - sy) + "px";
    });
    bar.addEventListener("pointerup", () => { drag = false; });
    windowsLayer.appendChild(win);
    openWins[key] = win;
    setDot(key, true);
    return win;
  }

  function renderProjectCards(items) {
    return `
      <div class="win-grid">
        ${items.map((it, idx) => {
          const cls = idx === 0 ? "is-lime" : idx === 1 ? "is-obsidian" : "";
          const tools = Array.isArray(it.tools) ? it.tools : [];
          return `
            <article class="desk-card ${cls}">
              <div>
                <div class="desk-card-top">
                  <div>
                    <div class="desk-card-title">${it.title}</div>
                    <div class="desk-card-meta">${it.year} · ${it.role}</div>
                  </div>
                  <span class="desk-tag">${it.tag}</span>
                </div>
                <p class="desk-card-desc">${it.desc}</p>
                ${tools.length ? `<div class="tool-chips">${tools.map(t => `<span class="tool-chip">${t}</span>`).join("")}</div>` : ""}
              </div>
              ${it.links && it.links.length ? `<div class="desk-links">${it.links.map(l => `<a class="pill-btn" href="${l.url}" target="_blank" rel="noreferrer">${l.label} ↗</a>`).join("")}</div>` : ""}
            </article>
          `;
        }).join("")}
      </div>
    `;
  }

  // ===== Open projects filtered by Tool (Desktop Icons) =====
  function openTool(toolName) {
    if (currentView !== "os") switchView("os");
    const meta = (DATA.toolsMeta && DATA.toolsMeta[toolName]) || { code: "APP", subtitle: `Proyectos desarrollados con ${toolName}.` };
    const matched = (DATA.projects || []).filter(p => Array.isArray(p.tools) && p.tools.includes(toolName));
    const html = `<p class="win-sub">${meta.subtitle}</p>${matched.length ? renderProjectCards(matched) : `<p class="win-sub">Sin proyectos listados todavía.</p>`}`;
    openWindow(`tool_${toolName}`, toolName, meta.code, html);
  }

  // ===== Open projects by Category (Dock Sections) =====
  function openCategory(cat, title, code, subtitle) {
    if (currentView !== "os") switchView("os");
    const matched = cat === "all"
      ? (DATA.projects || [])
      : (DATA.projects || []).filter(p => p.category === cat);
    const html = `<p class="win-sub">${subtitle}</p>${renderProjectCards(matched)}`;
    openWindow(cat === "all" ? "propio" : cat, title, code, html);
  }

  // ===== RUNNER.app (Fullscreen 8-bit runner: idle, run, jump + faster fluid anim) =====
  let runnerKeyBound = false;
  let runnerJumpFn = null;
  let runnerCloseFn = null;
  function openRunner() {
    let overlay = document.getElementById("runner-fullscreen");
    if (overlay) {
      overlay.classList.remove("hidden");
      return;
    }

    overlay = document.createElement("section");
    overlay.id = "runner-fullscreen";
    overlay.className = "runner-fullscreen";
    overlay.setAttribute("aria-label", "RUNNER.app");
    overlay.innerHTML = `
      <canvas id="runner-canvas" class="runner-fullscreen-canvas" style="touch-action:none;"></canvas>
      <button id="runner-exit-btn" class="runner-exit-btn" type="button">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
        <span>Salir al cuarto</span>
      </button>
      <div class="runner-hud">
        <span id="runner-score">SCORE: 0</span>
        <span id="runner-best" class="runner-best">BEST: ${localStorage.getItem("koko_runner_best") || 0}</span>
        <button id="runner-start" class="tool-btn btn-accent" type="button">JUGAR</button>
      </div>
      <div class="runner-touch-controls" id="runner-touch-controls" aria-hidden="true">
        <div class="runner-touch-group">
          <button class="runner-pad-btn" data-key="left" type="button" aria-label="Izquierda">◀</button>
          <button class="runner-pad-btn" data-key="right" type="button" aria-label="Derecha">▶</button>
        </div>
        <div class="runner-touch-group">
          <button class="runner-pad-btn" data-key="down" type="button" aria-label="Agacharse">▼</button>
          <button class="runner-pad-btn runner-pad-jump" data-key="jump" type="button" aria-label="Saltar">▲</button>
        </div>
      </div>
      <div class="runner-bottom-hint">WASD / Flechas · Espacio saltar · Esc salir</div>
    `;
    document.body.appendChild(overlay);

    const c = document.getElementById("runner-canvas");
    const ctx = c.getContext("2d");
    const scoreEl = document.getElementById("runner-score");
    const bestEl = document.getElementById("runner-best");
    const startBtn = document.getElementById("runner-start");
    const exitBtn = document.getElementById("runner-exit-btn");

    const SPR = { fw: 48, fh: 76, nf: 8 };
    const runFw = 56;
    const hurtFw = 54;
    const imgs = {
      idle: new Image(),
      run: new Image(),
      jump: new Image(),
      hurt: new Image(),
      crouch: new Image(),
      e1: new Image(),
      e2: new Image(),
      bg1: new Image(),
      bg2: new Image(),
      bg3: new Image(),
    };
    imgs.idle.src   = "assets/runner/koko-idle.png?v=2";
    imgs.run.src    = "assets/runner/koko-run.png?v=3";
    imgs.jump.src   = "assets/runner/koko-jump.png?v=2";
    imgs.hurt.src   = "assets/runner/koko-hurt.png?v=3";
    imgs.crouch.src = "assets/runner/koko-crouch.png?v=1";
    imgs.e1.src     = "assets/runner/enemy1-walk.png?v=1";
    imgs.e2.src     = "assets/runner/enemy2-walk.png?v=1";
    imgs.bg1.src    = "assets/runner/bg-1.webp?v=2";
    imgs.bg2.src    = "assets/runner/bg-2.webp?v=2";
    imgs.bg3.src    = "assets/runner/bg-3.webp?v=2";
    const bgList = [imgs.bg1, imgs.bg2, imgs.bg3];

    let W = 0, H = 0, dpr = 1, GROUND_Y = 0, dw = 96, dh = 152, runDw = 112, hurtDw = 108;
    const p = {
      x: 120, y: 0, vx: 0, vy: 0,
      w: 40, h: 74, standH: 74, crouchH: 50,
      onGround: true, facing: 1, crouching: false, crouchT: 0,
    };

    const keys = { left: false, right: false, down: false };
    let platforms = [], enemies = [], pops = [];
    let camX = 0, maxWorldX = 0, genX = 0, bonusScore = 0, sc = 0;
    let alive = false, gameOver = false, animT = 0, enemyAnimT = 0, hitT = 0, hurtAnim = 0;
    let jumpBuf = 0, coyote = 0, raf = null, lastTs = 0, renderAcc = 0, simAcc = 0;

    // Sweet spot: smooth 60 fps motion/scroll/physics + classic pixel-art sprite cadence
    const FRAME_MS = 1000 / 60;
    const SIM_MS = 1000 / 60;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GROUND_Y = Math.round(H * 0.80);
      // Lock sprite scale to an exact integer multiple of physical screen pixels
      const targetPhysH = Math.max(88, Math.min(138, H * 0.21)) * dpr;
      const physScale = Math.max(1, Math.round(targetPhysH / SPR.fh));
      dh = (SPR.fh * physScale) / dpr;
      dw = (SPR.fw * physScale) / dpr;
      runDw = (runFw * physScale) / dpr;
      hurtDw = (hurtFw * physScale) / dpr;
      p.w = Math.round(dw * 0.54);
      p.standH = Math.round(dh * 0.72);
      p.crouchH = Math.round(dh * 0.50);
      const prevBottom = p.y + p.h;
      p.h = p.crouching ? p.crouchH : p.standH;
      if (p.onGround || prevBottom === 0) p.y = GROUND_Y - p.h;
      else p.y = Math.min(GROUND_Y - p.h, prevBottom - p.h);
    }
    resize();

    function spawnChunk(startX) {
      // Starter Mario-style elevated platforms (clean brutalist neon blocks)
      const pw = Math.round(Math.max(110, Math.min(200, W * 0.19)));
      const gap = Math.round(140 + Math.random() * 140);
      const px = startX + gap;
      const lowTier = GROUND_Y - Math.round(dh * (0.95 + Math.random() * 0.28));
      platforms.push({ x: px, y: lowTier, w: pw, h: 18 });

      if (Math.random() < 0.55) {
        const pw2 = Math.round(90 + Math.random() * 90);
        const px2 = px + pw + Math.round(70 + Math.random() * 80);
        const highTier = lowTier - Math.round(dh * (0.62 + Math.random() * 0.22));
        if (highTier > 90) {
          platforms.push({ x: px2, y: highTier, w: pw2, h: 18 });
        }
      }

      // Ground enemy patrolling left/right
      const kind = Math.random() < 0.5 ? 0 : 1;
      const ew = Math.round(runDw * (kind === 0 ? 0.56 : 0.44));
      const eh = Math.round(dh * (kind === 0 ? 0.42 : 0.56));
      const ex = startX + Math.round(220 + Math.random() * 220);
      const speed = (kind === 0 ? 1.55 : 1.95) + Math.min(1.6, sc / 3000);
      enemies.push({
        x: ex, y: GROUND_Y - eh, w: ew, h: eh, kind,
        vx: -speed, minX: Math.max(260, ex - 220), maxX: ex + 220, alive: true,
      });

      // Occasional enemy walking on the elevated platform
      if (Math.random() < 0.45) {
        const pk = Math.random() < 0.5 ? 0 : 1;
        const pew = Math.round(runDw * (pk === 0 ? 0.56 : 0.44));
        const peh = Math.round(dh * (pk === 0 ? 0.42 : 0.56));
        enemies.push({
          x: px + pw / 2 - pew / 2, y: lowTier - peh, w: pew, h: peh, kind: pk,
          vx: -(1.25 + Math.random() * 0.5), minX: px + 4, maxX: px + pw - pew - 4, alive: true,
        });
      }

      return px + pw + Math.round(170 + Math.random() * 140);
    }

    function ensureWorld() {
      const target = camX + W + 900;
      while (genX < target) {
        genX = spawnChunk(genX);
      }
      // Trim far-behind items to keep memory tiny
      const cullX = camX - W;
      if (platforms.length > 28) platforms = platforms.filter(pl => pl.x + pl.w > cullX);
      if (enemies.length > 28) enemies = enemies.filter(en => en.alive && en.x + en.w > cullX);
    }

    function resetWorld() {
      platforms = [];
      enemies = [];
      pops = [];
      camX = 0;
      maxWorldX = 0;
      bonusScore = 0;
      sc = 0;
      p.x = Math.round(Math.max(80, W * 0.16));
      p.h = p.standH;
      p.y = GROUND_Y - p.h;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
      p.crouching = false;
      p.crouchT = 0;
      p.onGround = true;
      genX = Math.max(420, W * 0.58);
      ensureWorld();
      scoreEl.textContent = "SCORE: 0";
    }

    function drawBackground() {
      // Continuous seamless panorama: bg1 -> bg2 -> bg3 -> bg1...
      // Re-enable high-quality smoothing (sprites turn it off right after).
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const ready = bgList.every(b => b && b.complete && b.naturalWidth > 0);
      if (ready) {
        const aspect = bgList[0].naturalWidth / bgList[0].naturalHeight;
        const drawH = Math.max(H, 1);
        const tileW = Math.round(drawH * aspect);
        const stripW = tileW * bgList.length;
        const scroll = ((camX * 0.28) % stripW + stripW) % stripW;
        const firstIdx = Math.floor(scroll / tileW);
        let drawX = -(scroll - firstIdx * tileW);
        let idx = firstIdx % bgList.length;
        while (drawX < W + 2) {
          ctx.drawImage(bgList[idx], Math.floor(drawX), 0, tileW + 1, drawH);
          drawX += tileW;
          idx = (idx + 1) % bgList.length;
        }
        // Subtle dark scrim so 8-bit characters & platforms pop clearly
        ctx.fillStyle = "rgba(8, 12, 10, 0.28)";
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = "#0b100e";
        ctx.fillRect(0, 0, W, H);
      }
    }

    function drawGroundAndPlatforms() {
      // Floor
      ctx.fillStyle = "rgba(10, 14, 12, 0.88)";
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = "#c6ff00";
      ctx.fillRect(0, GROUND_Y, W, 4);
      const tickOff = ((Math.floor(camX) % 48) + 48) % 48;
      ctx.fillStyle = "rgba(198, 255, 0, 0.24)";
      for (let x = -tickOff; x < W; x += 48) {
        ctx.fillRect(x, GROUND_Y + 14, 16, 2);
      }

      // Platforms
      for (let i = 0; i < platforms.length; i++) {
        const pl = platforms[i];
        const sx = Math.round(pl.x - camX);
        if (sx + pl.w < -40 || sx > W + 40) continue;
        ctx.fillStyle = "rgba(14, 19, 17, 0.94)";
        ctx.fillRect(sx, pl.y, pl.w, pl.h);
        ctx.fillStyle = "#c6ff00";
        ctx.fillRect(sx, pl.y, pl.w, 4);
        ctx.strokeStyle = "rgba(198, 255, 0, 0.25)";
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 0.5, pl.y + 0.5, pl.w - 1, pl.h - 1);
      }
    }

    function drawSpriteMirrored(img, sx, sy, sw, sh, dx, dy, drawW, drawH, flipX) {
      if (!flipX) {
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
      } else {
        ctx.save();
        ctx.translate(dx + drawW, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, drawW, drawH);
        ctx.restore();
      }
    }

    function drawEnemies() {
      ctx.imageSmoothingEnabled = false;
      const eFrame = Math.floor(enemyAnimT) % SPR.nf;
      const pxStep = dh / SPR.fh;
      for (let i = 0; i < enemies.length; i++) {
        const en = enemies[i];
        if (!en.alive) continue;
        const sx = en.x - camX;
        if (sx + runDw < -40 || sx - runDw > W + 40) continue;
        const eImg = en.kind === 1 ? imgs.e2 : imgs.e1;
        if (eImg.complete && eImg.naturalWidth > 0) {
          const ex = Math.round((sx + en.w / 2 - runDw / 2) * dpr) / dpr;
          const ey = Math.round((en.y + en.h - dh) * dpr) / dpr + pxStep;
          // Enemies natively face left; flip horizontally only when patrolling right
          drawSpriteMirrored(eImg, eFrame * runFw, 0, runFw, SPR.fh, ex, ey, runDw, dh, en.vx > 0);
        } else {
          ctx.fillStyle = "#00e5d1";
          ctx.fillRect(Math.round(sx), Math.round(en.y), en.w, en.h);
        }
      }
    }

    function drawPops() {
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = "center";
      for (let i = 0; i < pops.length; i++) {
        const pp = pops[i];
        ctx.fillStyle = `rgba(198, 255, 0, ${Math.max(0, pp.life).toFixed(2)})`;
        ctx.fillText(pp.text, Math.round(pp.x - camX), Math.round(pp.y));
      }
      ctx.textAlign = "start";
    }

    function drawPlayer(state) {
      ctx.imageSmoothingEnabled = false;
      let img = imgs.idle, frame = 0, fw = SPR.fw, drawW = dw;
      if (state === "hurt") {
        img = imgs.hurt;
        fw = hurtFw;
        drawW = hurtDw;
        frame = 0;
      } else if (state === "crouch") {
        img = imgs.crouch;
        fw = runFw;
        drawW = runDw;
        // Animate smoothly into crouch hold frames (0→1→2→3/4)
        frame = p.crouchT < 3 ? Math.floor(p.crouchT) : (3 + (Math.floor(animT * 0.35) % 2));
      } else if (state === "run") {
        img = imgs.run;
        fw = runFw;
        drawW = runDw;
        frame = Math.floor(animT) % SPR.nf;
      } else if (state === "jump") {
        img = imgs.jump;
        if (p.vy < -8.5) frame = 2;
        else if (p.vy < -3.0) frame = 3;
        else if (p.vy < 3.0) frame = 4;
        else if (p.vy < 8.5) frame = 5;
        else frame = 6;
      } else {
        img = imgs.idle;
        frame = Math.floor(animT) % SPR.nf;
      }

      if (img.complete && img.naturalWidth > 0) {
        const pxStep = dh / SPR.fh;
        let offX = 0, offY = 0;
        if (state === "hurt") {
          const recoilDir = -p.facing;
          const recoilX = recoilDir * (hitT * 18) + (hitT > 0 ? (Math.random() - 0.5) * hitT * 10 : 0);
          const hopY = hitT > 0 ? -Math.sin(Math.min(1, hitT) * Math.PI) * 20 : 0;
          const pulseY = hitT <= 0 ? Math.round(Math.sin(hurtAnim * 0.16)) * pxStep : 0;
          offX = Math.round(recoilX * dpr) / dpr;
          offY = Math.round(hopY * dpr) / dpr + pulseY;
        }
        const screenX = p.x - camX;
        const dx = Math.round((screenX + p.w / 2 - drawW / 2) * dpr) / dpr + offX;
        const dy = Math.round((p.y + p.h - dh) * dpr) / dpr + pxStep + offY;
        drawSpriteMirrored(img, frame * fw, 0, fw, SPR.fh, dx, dy, drawW, dh, p.facing < 0);
      } else {
        ctx.fillStyle = "#9f5f34"; ctx.fillRect(Math.round(p.x - camX), Math.round(p.y + 12), p.w, p.h - 12);
        ctx.fillStyle = "#0a0c0b"; ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), p.w, 14);
      }
    }

    function drawOverlayText(title, sub) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#c6ff00";
      ctx.font = `700 ${Math.round(Math.max(22, Math.min(34, W * 0.032)))}px "IBM Plex Mono", monospace`;
      ctx.fillText(title, W / 2, Math.round(H * 0.36));
      if (sub) {
        ctx.fillStyle = "rgba(238,243,240,0.82)";
        ctx.font = `500 13px "IBM Plex Mono", monospace`;
        ctx.fillText(sub, W / 2, Math.round(H * 0.36) + 30);
      }
      ctx.textAlign = "start";
    }

    const doJump = () => {
      p.crouching = false;
      p.h = p.standH;
      p.vy = -(Math.max(13.8, Math.min(18.0, H * 0.0235)));
      p.y -= 2;
      p.onGround = false;
      jumpBuf = 0;
      coyote = 0;
    };

    const jump = () => {
      if (!alive) return;
      if (p.onGround || coyote > 0) {
        doJump();
        renderFrame();
      } else {
        jumpBuf = 9; // ~150 ms buffer
      }
    };
    runnerJumpFn = jump;

    function startGame() {
      if (raf) cancelAnimationFrame(raf);
      resetWorld();
      alive = true;
      gameOver = false;
      animT = 0;
      enemyAnimT = 0;
      hitT = 0;
      hurtAnim = 0;
      jumpBuf = 0;
      coyote = 0;
      lastTs = 0;
      renderAcc = FRAME_MS;
      simAcc = 0;
      startBtn.textContent = "REINICIAR";
      raf = requestAnimationFrame(loop);
    }

    function closeGame() {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      overlay.remove();
      runnerJumpFn = null;
      runnerCloseFn = null;
    }
    runnerCloseFn = closeGame;

    function stepGame(steps) {
      for (let s = 0; s < steps; s++) {
        if (!alive) {
          if (gameOver) {
            hurtAnim++;
            if (hitT > 0) hitT = Math.max(0, hitT - 0.045);
          } else {
            animT += 8 / 60;
            enemyAnimT += 10 / 60;
          }
          continue;
        }

        // Jump buffer & coyote time
        if (jumpBuf > 0) jumpBuf--;
        if (p.onGround) coyote = 5;
        else if (coyote > 0) coyote--;

        if (jumpBuf > 0 && (p.onGround || coyote > 0)) {
          doJump();
        }

        // Crouch state (only when grounded)
        const wantCrouch = keys.down && p.onGround;
        if (wantCrouch !== p.crouching) {
          const bottom = p.y + p.h;
          p.crouching = wantCrouch;
          p.h = p.crouching ? p.crouchH : p.standH;
          p.y = bottom - p.h;
          if (!wantCrouch) p.crouchT = 0;
        }
        if (p.crouching && p.crouchT < 4) p.crouchT += 0.35;

        // Horizontal movement (WASD / Arrows)
        const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        const maxVx = p.crouching ? 2.1 : Math.max(5.0, Math.min(7.2, W * 0.0058));
        if (moveDir !== 0) {
          p.vx += (moveDir * maxVx - p.vx) * 0.32;
          p.facing = moveDir;
        } else {
          p.vx *= 0.72;
          if (Math.abs(p.vx) < 0.1) p.vx = 0;
        }
        p.x = Math.max(24, p.x + p.vx);

        // Gravity & platform/ground collisions
        const prevBottom = p.y + p.h;
        const gravity = Math.max(0.68, Math.min(0.92, H * 0.00112));
        p.vy += gravity;
        p.y += p.vy;
        p.onGround = false;

        if (p.vy >= 0) {
          for (let i = 0; i < platforms.length; i++) {
            const pl = platforms[i];
            if (p.x + p.w > pl.x + 4 && p.x < pl.x + pl.w - 4) {
              if (prevBottom <= pl.y + 8 && p.y + p.h >= pl.y) {
                p.y = pl.y - p.h;
                p.vy = 0;
                p.onGround = true;
                break;
              }
            }
          }
        }
        if (p.y + p.h >= GROUND_Y) {
          p.y = GROUND_Y - p.h;
          p.vy = 0;
          p.onGround = true;
        }

        // Camera smoothly follows player forward/backward
        const desiredCam = Math.max(0, p.x - W * 0.32);
        camX += (desiredCam - camX) * 0.18;
        if (p.x > maxWorldX) maxWorldX = p.x;
        sc = Math.floor(maxWorldX / 12) + bonusScore;
        ensureWorld();

        // Sprite cadences
        if (p.onGround) {
          if (Math.abs(p.vx) > 0.6 && !p.crouching) {
            animT += Math.min(16, 12 + sc / 600) / 60;
          } else {
            animT += 8 / 60;
          }
        }
        enemyAnimT += Math.min(14, 10 + sc / 500) / 60;

        // Enemy patrol & collisions (Mario-style stomp on top vs hurt on side)
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (!en.alive) continue;
          en.x += en.vx;
          if (en.x < en.minX) { en.x = en.minX; en.vx = Math.abs(en.vx); }
          if (en.x > en.maxX) { en.x = en.maxX; en.vx = -Math.abs(en.vx); }

          if (p.x < en.x + en.w && p.x + p.w > en.x && p.y < en.y + en.h && p.y + p.h > en.y) {
            const isStomp = p.vy > 0 && (prevBottom <= en.y + en.h * 0.45);
            if (isStomp) {
              en.alive = false;
              p.vy = -(Math.max(10.5, Math.min(13.5, H * 0.017)));
              p.onGround = false;
              bonusScore += 100;
              pops.push({ x: en.x + en.w / 2, y: en.y, text: "+100", life: 1.0 });
            } else {
              alive = false;
              gameOver = true;
              hitT = 1.0;
              const b = Math.max(sc, Number(localStorage.getItem("koko_runner_best") || 0));
              localStorage.setItem("koko_runner_best", b);
              bestEl.textContent = "BEST: " + b;
              startBtn.textContent = "REINTENTAR";
              break;
            }
          }
        }

        // Update floating score pops
        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 0.9;
          pops[i].life -= 0.03;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }
      }
      if (alive) scoreEl.textContent = "SCORE: " + sc;
    }

    function renderFrame() {
      ctx.clearRect(0, 0, W, H);
      drawBackground();
      drawGroundAndPlatforms();
      drawEnemies();
      drawPops();
      if (!alive) {
        if (gameOver) {
          drawPlayer("hurt");
          if (hitT > 0.15) {
            ctx.fillStyle = `rgba(255, 70, 50, ${(hitT * 0.22).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);
          }
          drawOverlayText("GAME OVER", `SCORE: ${sc} · PULSA REINTENTAR O ESPACIO`);
        } else {
          drawPlayer("idle");
          drawOverlayText("RUNNER.app", "WASD / FLECHAS · ESPACIO SALTAR");
        }
        return;
      }
      if (!p.onGround) drawPlayer("jump");
      else if (p.crouching) drawPlayer("crouch");
      else if (Math.abs(p.vx) > 0.6) drawPlayer("run");
      else drawPlayer("idle");
    }

    function loop(now) {
      if (!document.getElementById("runner-canvas")) return;
      const dt = Math.min(100, lastTs ? (now - lastTs) : FRAME_MS);
      lastTs = now;
      renderAcc += dt;
      simAcc += dt;
      if (renderAcc < FRAME_MS) {
        raf = requestAnimationFrame(loop);
        return;
      }
      renderAcc %= FRAME_MS;
      const simSteps = Math.min(6, Math.floor(simAcc / SIM_MS));
      if (simSteps > 0) {
        simAcc -= simSteps * SIM_MS;
        stepGame(simSteps);
      }
      renderFrame();
      raf = requestAnimationFrame(loop);
    }

    function onKeyDown(e) {
      if (!document.getElementById("runner-fullscreen")) return;
      if (e.code === "Escape") { e.preventDefault(); closeGame(); return; }
      if (e.code === "KeyA" || e.code === "ArrowLeft")  { e.preventDefault(); keys.left = true; }
      if (e.code === "KeyD" || e.code === "ArrowRight") { e.preventDefault(); keys.right = true; }
      if (e.code === "KeyS" || e.code === "ArrowDown")  { e.preventDefault(); keys.down = true; }
      if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") {
        e.preventDefault();
        if (!alive) startGame();
        else jump();
      }
    }
    function onKeyUp(e) {
      if (e.code === "KeyA" || e.code === "ArrowLeft")  keys.left = false;
      if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = false;
      if (e.code === "KeyS" || e.code === "ArrowDown")  keys.down = false;
    }

    // Mobile touch pad buttons
    overlay.querySelectorAll(".runner-pad-btn").forEach(btn => {
      const k = btn.dataset.key;
      const down = e => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add("is-down");
        if (k === "jump") {
          if (!alive) startGame();
          else jump();
        } else {
          keys[k] = true;
        }
      };
      const up = e => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.remove("is-down");
        if (k !== "jump") keys[k] = false;
      };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("pointerleave", up);
    });

    startBtn.addEventListener("click", startGame);
    exitBtn.addEventListener("click", closeGame);
    overlay.addEventListener("pointerdown", e => {
      if (e.target.closest("#runner-start, #runner-exit-btn, .runner-pad-btn")) return;
      e.preventDefault();
      if (!alive) startGame();
      else jump();
    });
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    resetWorld();
    renderAcc = FRAME_MS;
    raf = requestAnimationFrame(loop);
  }

  // ===== Audio Engine (synced between 360° Mini Player & Audio Section) =====
  const playerPanel = document.getElementById("mini-player");
  const pTitle = document.getElementById("player-title");
  const pMeta = document.getElementById("player-meta");
  const pToggle = document.getElementById("player-toggle");
  let tIdx = 0, actx = null, stimer = null, audioEl = null, playing = false;

  const togglePlayer = show => {
    if (!playerPanel) return;
    if (show) playerPanel.classList.remove("hidden");
    else playerPanel.classList.toggle("hidden");
  };

  function renderAudioWindowHtml() {
    const cur = DATA.tracks[tIdx];
    const audioProjects = (DATA.projects || []).filter(p => p.category === "audio");
    return `
      <div class="desk-card is-obsidian" style="flex-direction:row;align-items:center;flex-wrap:wrap;">
        <div>
          <span class="desk-tag">KOKO_PLAYER · SYNTH</span>
          <div style="font-size:19px;font-weight:800;margin-top:8px;">${cur.title}</div>
          <div style="font-family:var(--font-mono);font-size:11px;opacity:0.72;margin-top:2px;">${cur.meta}</div>
        </div>
        <button class="pill-btn is-accent" id="win-music-toggle" type="button">${playing ? "Pausar" : "Reproducir ▶"}</button>
      </div>
      <div style="margin-top:10px;">
        ${DATA.tracks.map((tr, i) => `
          <div class="track-row ${i === tIdx ? "is-active" : ""}">
            <div>
              <strong style="font-size:13.5px;display:block;">${tr.title}</strong>
              <span style="font-family:var(--font-mono);font-size:11px;opacity:0.74;">${tr.meta}</span>
            </div>
            <button class="pill-btn" data-win-track="${i}" type="button">${i === tIdx && playing ? "Pausar" : "Escuchar ▶"}</button>
          </div>
        `).join("")}
      </div>
      <div style="margin-top:16px;">${renderProjectCards(audioProjects)}</div>
    `;
  }

  function refreshAudioWindow() {
    const aw = openWins["audio"];
    if (!aw) return;
    const body = aw.querySelector(".win-body");
    body.innerHTML = renderAudioWindowHtml();
    body.querySelector("#win-music-toggle")?.addEventListener("click", () => playing ? stopPlayback() : startPlayback());
    body.querySelectorAll("[data-win-track]").forEach(btn => {
      btn.addEventListener("click", () => playTrackIndex(Number(btn.dataset.winTrack)));
    });
  }

  function syncPlayerUI() {
    const t = DATA.tracks[tIdx];
    if (pTitle) pTitle.textContent = t.title;
    if (pMeta) pMeta.textContent = t.meta;
    if (pToggle) pToggle.textContent = playing ? "PAUSE" : "PLAY";
    if (playerPanel) playerPanel.classList.toggle("playing", playing);
    refreshAudioWindow();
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
  document.getElementById("player-close")?.addEventListener("click", () => playerPanel.classList.add("hidden"));
  document.getElementById("player-prev")?.addEventListener("click", () => loadT(tIdx - 1));
  document.getElementById("player-next")?.addEventListener("click", () => loadT(tIdx + 1));
  if (pToggle) pToggle.addEventListener("click", () => playing ? stopPlayback() : startPlayback());

  // ===== Other Window Openers =====
  function openFolder(key) {
    if (key === "propio") {
      openCategory("all", "Proyectos", "DIR-01", "Todos los proyectos activos de @koko_nboi.");
      return;
    }
    if (key === "content") {
      openCategory("video", "Video & Visuales", "DIR-02", "Edición de video, dirección visual y piezas cortas.");
      return;
    }
    if (currentView !== "os") switchView("os");
    const f = DATA.folders[key];
    if (!f) return;
    openWindow(key, f.title, f.code, `<p class="win-sub">${f.subtitle}</p>${renderProjectCards(f.items)}`);
  }

  function openAudio() {
    if (currentView !== "os") switchView("os");
    openWindow("audio", "Audio", "SEC-03", renderAudioWindowHtml(), "min(620px, calc(100vw - 28px))");
    refreshAudioWindow();
  }

  function openContact() {
    if (currentView !== "os") switchView("os");
    const p = DATA.profile;
    const html = `
      <div class="win-grid">
        <article class="desk-card is-obsidian">
          <div>
            <span class="desk-tag">CORREO DIRECTO</span>
            <div class="desk-card-title" style="margin-top:12px;">${p.handle}</div>
            <p class="desk-card-desc">Disponible para colaboraciones de música, dirección visual, eventos y desarrollo web.</p>
          </div>
          <div class="desk-links">
            <a class="pill-btn" href="mailto:${p.email}">${p.email} ↗</a>
            <button class="pill-btn is-accent" id="copy-email-btn" type="button">Copiar correo</button>
          </div>
        </article>
        <article class="desk-card is-lime">
          <div>
            <div class="desk-card-title">Redes & Plataformas</div>
            <p class="desk-card-desc">Lanzamientos, directos de producción y repositorios abiertos.</p>
          </div>
          <div class="desk-links">
            ${p.socials.map(s => `<a class="pill-btn" href="${s.url}" target="_blank" rel="noreferrer">${s.label} ↗</a>`).join("")}
          </div>
        </article>
      </div>
    `;
    const win = openWindow("contact", "Contacto", "MAIL", html, "min(620px, calc(100vw - 28px))");
    const copyBtn = win.querySelector("#copy-email-btn");
    if (copyBtn && !copyBtn.dataset.bound) {
      copyBtn.dataset.bound = "1";
      copyBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(p.email).catch(() => {});
        copyBtn.textContent = "Copiado";
        setTimeout(() => { copyBtn.textContent = "Copiar correo"; }, 1600);
      });
    }
  }

  function triggerOpen(id) {
    if (id === "propio") openCategory("all", "Proyectos", "DIR-01", "Todos los proyectos activos de @koko_nboi.");
    else if (id === "video") openCategory("video", "Video", "SEC-01", "Edición de video, reels y dirección visual.");
    else if (id === "imagen") openCategory("imagen", "Imagen", "SEC-02", "Diseño gráfico, flyers, portadas y apps visuales.");
    else if (id === "audio") openAudio();
    else if (id === "trash") openFolder("trash");
    else if (id === "contact") openContact();
    else if (id === "runner") openRunner();
  }

  dockItems.forEach(btn => btn.addEventListener("click", () => triggerOpen(btn.dataset.open)));

  // Public API for room360.js
  window.KokoOS = {
    getCurrentView: () => currentView,
    switchView,
    openFolder,
    openTool,
    openAudio,
    openContact,
    openRunner,
    togglePlayer
  };
})();
