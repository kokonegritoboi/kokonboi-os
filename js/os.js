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
        <span id="runner-lvl">NVL 1</span>
        <span id="runner-coins">● 0</span>
        <span id="runner-score">SCORE: 0</span>
        <span id="runner-weapon" class="runner-weapon hidden">ARMA</span>
        <span id="runner-best" class="runner-best">BEST: ${localStorage.getItem("koko_runner_best") || 0}</span>
        <button id="runner-menu-btn" class="tool-btn" type="button">MENÚ</button>
      </div>

      <div class="runner-menu-overlay" id="runner-menu-overlay">
        <div class="runner-menu-card">
          <div class="runner-menu-eyebrow">KOKO OS · PLATAFORMAS 8-BIT</div>
          <h2 class="runner-menu-title" id="runner-menu-title">RUNNER.app</h2>
          <p class="runner-menu-sub" id="runner-menu-sub">Elige un nivel para empezar</p>
          <div class="runner-level-grid" id="runner-level-grid">
            <button class="runner-lvl-btn is-selected" data-lvl="0" type="button"><strong>01</strong><span>Calle</span></button>
            <button class="runner-lvl-btn" data-lvl="1" type="button"><strong>02</strong><span>Aeropuerto</span></button>
            <button class="runner-lvl-btn" data-lvl="2" type="button"><strong>03</strong><span>México</span></button>
          </div>
          <div class="runner-menu-actions">
            <button id="runner-play-btn" class="tool-btn btn-accent" type="button">JUGAR</button>
          </div>
        </div>
      </div>

      <div class="runner-touch-controls" id="runner-touch-controls" aria-hidden="true">
        <div class="runner-touch-group">
          <button class="runner-pad-btn" data-key="left" type="button" aria-label="Izquierda">◀</button>
          <button class="runner-pad-btn" data-key="right" type="button" aria-label="Derecha">▶</button>
        </div>
        <div class="runner-touch-group">
          <button class="runner-pad-btn" data-key="down" type="button" aria-label="Agacharse">▼</button>
          <button class="runner-pad-btn runner-pad-fire" data-key="fire" type="button" aria-label="Disparar">●</button>
          <button class="runner-pad-btn runner-pad-jump" data-key="jump" type="button" aria-label="Saltar">▲</button>
        </div>
      </div>
      <div class="runner-bottom-hint">WASD / Flechas · Espacio saltar · S+Espacio bajar · F/Shift disparar · Esc salir</div>
    `;
    document.body.appendChild(overlay);

    const c = document.getElementById("runner-canvas");
    const ctx = c.getContext("2d");
    const lvlEl = document.getElementById("runner-lvl");
    const coinsEl = document.getElementById("runner-coins");
    const scoreEl = document.getElementById("runner-score");
    const weaponEl = document.getElementById("runner-weapon");
    const bestEl = document.getElementById("runner-best");
    const menuBtn = document.getElementById("runner-menu-btn");
    const menuOverlay = document.getElementById("runner-menu-overlay");
    const menuTitle = document.getElementById("runner-menu-title");
    const menuSub = document.getElementById("runner-menu-sub");
    const playBtn = document.getElementById("runner-play-btn");
    const exitBtn = document.getElementById("runner-exit-btn");

    const SPR = { fw: 48, fh: 76, nf: 8 };
    const runFw = 56;
    const hurtFw = 54;
    const SAFE_ZONE_X = 560;
    const imgs = {
      idle: new Image(), run: new Image(), jump: new Image(), hurt: new Image(), crouch: new Image(),
      e1: new Image(), e2: new Image(), e1Hurt: new Image(), e2Hurt: new Image(),
      bg1: new Image(), bg2: new Image(), bg3: new Image(),
      street: new Image(), p1: new Image(), p2: new Image(), p3: new Image(),
    };
    imgs.idle.src   = "assets/runner/koko-idle.png?v=2";
    imgs.run.src    = "assets/runner/koko-run.png?v=3";
    imgs.jump.src   = "assets/runner/koko-jump.png?v=2";
    imgs.hurt.src   = "assets/runner/koko-hurt.png?v=3";
    imgs.crouch.src = "assets/runner/koko-crouch.png?v=1";
    imgs.e1.src     = "assets/runner/enemy1-walk.png?v=1";
    imgs.e2.src     = "assets/runner/enemy2-walk.png?v=1";
    imgs.e1Hurt.src = "assets/runner/enemy1-hurt.png?v=1";
    imgs.e2Hurt.src = "assets/runner/enemy2-hurt.png?v=1";
    imgs.bg1.src    = "assets/runner/bg-1.webp?v=2";
    imgs.bg2.src    = "assets/runner/bg-2.webp?v=2";
    imgs.bg3.src    = "assets/runner/bg-3.webp?v=2";
    imgs.street.src = "assets/runner/street-ground.webp?v=1";
    imgs.p1.src     = "assets/runner/plat-1.png?v=1";
    imgs.p2.src     = "assets/runner/plat-2.png?v=1";
    imgs.p3.src     = "assets/runner/plat-3.png?v=1";
    const bgList = [imgs.bg1, imgs.bg2, imgs.bg3];
    const platTiles = [imgs.p1, imgs.p2, imgs.p3];

    const LEVELS = [
      { name: "Calle",      theme: "street",  length: 2400, enemySpeed: 1.45, density: 1.0 },
      { name: "Aeropuerto", theme: "airport", length: 2800, enemySpeed: 1.85, density: 1.2 },
      { name: "México",     theme: "mexico",  length: 3400, enemySpeed: 2.2,  density: 1.4 },
    ];
    let curLevel = 0;

    let W = 0, H = 0, dpr = 1, GROUND_Y = 0, dw = 96, dh = 152, runDw = 112, hurtDw = 108;
    const p = {
      x: 120, y: 0, vx: 0, vy: 0,
      w: 32, h: 64, standH: 64, crouchH: 44,
      onGround: true, facing: 1, crouching: false, crouchT: 0, dropT: 0,
      hasWeapon: false, fireCd: 0, invulnT: 0,
    };

    const keys = { left: false, right: false, down: false, jumpHeld: false };
    let platforms = [], enemies = [], pops = [], coins = [], blocks = [], powerups = [], bullets = [], sparks = [], props = [];
    let camX = 0, maxWorldX = 0, bonusScore = 0, sc = 0, coinCount = 0, goalX = 2400;
    let mode = "menu"; // "menu" | "play" | "gameover" | "win"
    let animT = 0, enemyAnimT = 0, hitT = 0, hurtAnim = 0, worldT = 0, demoT = 0;
    let jumpBuf = 0, coyote = 0, raf = null, lastTs = 0, renderAcc = 0, simAcc = 0;

    const FRAME_MS = 1000 / 60;
    const SIM_MS = 1000 / 60;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GROUND_Y = Math.round(H * 0.78);
      const targetPhysH = Math.max(88, Math.min(134, H * 0.205)) * dpr;
      const physScale = Math.max(1, Math.round(targetPhysH / SPR.fh));
      dh = (SPR.fh * physScale) / dpr;
      dw = (SPR.fw * physScale) / dpr;
      runDw = (runFw * physScale) / dpr;
      hurtDw = (hurtFw * physScale) / dpr;
      p.w = Math.round(dw * 0.44);
      p.standH = Math.round(dh * 0.66);
      p.crouchH = Math.round(dh * 0.46);
      const prevBottom = p.y + p.h;
      p.h = p.crouching ? p.crouchH : p.standH;
      if (p.onGround || prevBottom === 0) p.y = GROUND_Y - p.h;
      else p.y = Math.min(GROUND_Y - p.h, prevBottom - p.h);
    }
    resize();

    function syncWeaponHud() {
      weaponEl.classList.toggle("hidden", !p.hasWeapon);
      const fireBtn = overlay.querySelector(".runner-pad-fire");
      if (fireBtn) fireBtn.classList.toggle("is-armed", p.hasWeapon);
    }

    function spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 3.8;
        sparks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 1.2, life: 1.0, color });
      }
    }

    function buildLevel(idx) {
      curLevel = idx;
      const lv = LEVELS[idx];
      lvlEl.textContent = `NVL ${idx + 1}`;
      goalX = lv.length;
      platforms = [];
      enemies = [];
      pops = [];
      coins = [];
      blocks = [];
      powerups = [];
      bullets = [];
      sparks = [];
      props = [];

      let seed = (idx + 1) * 9301 + 49297;
      const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

      // Safe-zone starter coins + first '?' block right after safe start so power-up is easy to discover
      coins.push({ x: 300, y: GROUND_Y - Math.round(dh * 0.45), collected: false });
      coins.push({ x: 350, y: GROUND_Y - Math.round(dh * 0.58), collected: false });
      coins.push({ x: 400, y: GROUND_Y - Math.round(dh * 0.45), collected: false });
      blocks.push({
        x: 430, y: GROUND_Y - Math.round(dh * 1.15), size: 34,
        used: false, bumpY: 0, reward: "weapon",
      });

      // Decorative placeholder props along entire level
      const propTypes = lv.theme === "airport"
        ? ["cart", "sign", "pylon"]
        : lv.theme === "mexico"
        ? ["cactus", "pot", "awning", "papel"]
        : ["lamp", "hydrant", "cone", "trash"];
      for (let px = 190; px < goalX - 160; px += 220 + Math.round(rnd() * 140)) {
        props.push({ x: px, type: propTypes[Math.floor(rnd() * propTypes.length)] });
      }

      // Main level platforms, enemies, coins & '?' blocks (strictly after SAFE_ZONE_X)
      let x = SAFE_ZONE_X + 10;
      let tileIdx = 0;
      let blockCount = 1;
      while (x < goalX - 240) {
        const pw = Math.round(135 + rnd() * 75);
        const lowY = GROUND_Y - Math.round(dh * (0.86 + rnd() * 0.2));
        platforms.push({ x, y: lowY, w: pw, h: 28, tile: tileIdx % 3 });
        tileIdx++;

        // Coin arc above platform
        const cCount = 3;
        for (let ci = 0; ci < cCount; ci++) {
          coins.push({
            x: x + 28 + ci * Math.max(28, (pw - 56) / Math.max(1, cCount - 1)),
            y: lowY - 38 - (ci === 1 ? 14 : 0),
            collected: false,
          });
        }

        // Occasional '?' block between platforms
        if (rnd() < 0.48 && x + pw + 75 < goalX - 240) {
          blocks.push({
            x: x + pw + 44,
            y: GROUND_Y - Math.round(dh * (1.05 + rnd() * 0.16)),
            size: 34,
            used: false,
            bumpY: 0,
            reward: (blockCount % 3 === 0) ? "weapon" : "coin",
          });
          blockCount++;
        }

        // Secondary elevated platform
        if (rnd() < (0.38 + idx * 0.16)) {
          const pw2 = Math.round(115 + rnd() * 55);
          const x2 = x + pw + Math.round(70 + rnd() * 70);
          const highY = lowY - Math.round(dh * (0.62 + rnd() * 0.16));
          if (highY > 105 && x2 + pw2 < goalX - 180) {
            platforms.push({ x: x2, y: highY, w: pw2, h: 28, tile: tileIdx % 3 });
            tileIdx++;
            coins.push({ x: x2 + pw2 / 2, y: highY - 36, collected: false });
          }
        }

        // Ground patrolling enemy (clamped outside SAFE_ZONE_X)
        if (rnd() < 0.78) {
          const kind = rnd() < 0.5 ? 0 : 1;
          const ew = Math.round(runDw * (kind === 0 ? 0.44 : 0.34));
          const eh = Math.round(dh * (kind === 0 ? 0.36 : 0.48));
          const ex = Math.max(SAFE_ZONE_X + 60, x + Math.round(rnd() * 90));
          enemies.push({
            x: ex, y: GROUND_Y - eh, w: ew, h: eh, kind,
            vx: -lv.enemySpeed * (0.9 + rnd() * 0.25),
            minX: Math.max(SAFE_ZONE_X - 40, ex - 180), maxX: Math.min(goalX - 120, ex + 190),
            alive: true, dying: false, hurtT: 0, knockDir: 1,
          });
        }

        // Elevated enemy on platforms
        if (rnd() < (0.28 + idx * 0.14)) {
          const kind = rnd() < 0.5 ? 0 : 1;
          const ew = Math.round(runDw * (kind === 0 ? 0.44 : 0.34));
          const eh = Math.round(dh * (kind === 0 ? 0.36 : 0.48));
          enemies.push({
            x: x + pw / 2 - ew / 2, y: lowY - eh, w: ew, h: eh, kind,
            vx: -lv.enemySpeed * 0.75,
            minX: x + 6, maxX: x + pw - ew - 6,
            alive: true, dying: false, hurtT: 0, knockDir: 1,
          });
        }

        x += pw + Math.round(Math.max(150, 260 - idx * 35) + rnd() * 140);
      }

      camX = 0;
      maxWorldX = 0;
      bonusScore = 0;
      sc = 0;
      coinCount = 0;
      p.x = Math.round(Math.max(76, W * 0.11));
      p.h = p.standH;
      p.y = GROUND_Y - p.h;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
      p.crouching = false;
      p.crouchT = 0;
      p.dropT = 0;
      p.onGround = true;
      p.hasWeapon = false;
      p.fireCd = 0;
      p.invulnT = 90;
      coinsEl.textContent = "● 0";
      scoreEl.textContent = "SCORE: 0";
      syncWeaponHud();
    }

    function showMenu(state, title, sub, btnLabel) {
      mode = state;
      if (state === "menu") {
        demoT = 0;
        buildLevel(0);
      }
      menuTitle.textContent = title;
      menuSub.textContent = sub;
      playBtn.textContent = btnLabel;
      menuOverlay.classList.remove("hidden");
      overlay.querySelectorAll(".runner-lvl-btn").forEach(b => {
        b.classList.toggle("is-selected", Number(b.dataset.lvl) === curLevel);
      });
    }

    function startLevel(idx) {
      if (raf) cancelAnimationFrame(raf);
      buildLevel(idx);
      mode = "play";
      menuOverlay.classList.add("hidden");
      animT = 0; enemyAnimT = 0; hitT = 0; hurtAnim = 0;
      jumpBuf = 0; coyote = 0; lastTs = 0; renderAcc = FRAME_MS; simAcc = 0;
      raf = requestAnimationFrame(loop);
    }

    function fireWeapon() {
      if (!p.hasWeapon || p.fireCd > 0) return;
      p.fireCd = 16;
      const bx = p.facing > 0 ? p.x + p.w + 4 : p.x - 16;
      const by = p.y + p.h * 0.44;
      bullets.push({ x: bx, y: by, vx: p.facing * 12, life: 70 });
      spawnSparks(bx, by, "#c6ff00", 5);
    }

    function drawBackground() {
      const lv = LEVELS[curLevel];
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (lv.theme === "street") {
        // All 3 panoramic backgrounds belong to Level 1 simultaneously
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, "#0b1110");
        skyGrad.addColorStop(1, "#141d19");
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, GROUND_Y);

        const ready = bgList.every(b => b && b.complete && b.naturalWidth > 0);
        if (ready) {
          const drawH = Math.round(GROUND_Y * 0.94);
          const bgTop = GROUND_Y - drawH;
          const aspect = bgList[0].naturalWidth / bgList[0].naturalHeight;
          const tileW = Math.round(drawH * aspect);
          const stripW = tileW * bgList.length;
          const scroll = ((camX * 0.22) % stripW + stripW) % stripW;
          const firstIdx = Math.floor(scroll / tileW);
          let drawX = -(scroll - firstIdx * tileW);
          let idx = firstIdx % bgList.length;
          while (drawX < W + 2) {
            ctx.drawImage(bgList[idx], Math.floor(drawX), bgTop, tileW + 1, drawH);
            drawX += tileW;
            idx = (idx + 1) % bgList.length;
          }
          ctx.fillStyle = "rgba(8, 12, 10, 0.22)";
          ctx.fillRect(0, bgTop, W, drawH);
        }
      } else if (lv.theme === "airport") {
        // Level 2 placeholder: Aeropuerto (pure shapes)
        const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        sky.addColorStop(0, "#102133");
        sky.addColorStop(1, "#2a475e");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, GROUND_Y);

        // Distant hangars & control tower
        const off = -((camX * 0.18) % 620);
        for (let tx = off - 620; tx < W + 620; tx += 620) {
          ctx.fillStyle = "#192d40";
          ctx.fillRect(tx + 40, GROUND_Y - 120, 260, 120);
          ctx.beginPath();
          ctx.arc(tx + 170, GROUND_Y - 120, 130, Math.PI, 0);
          ctx.fill();
          // Terminal glass strip
          ctx.fillStyle = "rgba(120, 210, 255, 0.35)";
          ctx.fillRect(tx + 70, GROUND_Y - 78, 200, 26);
          // Control tower
          ctx.fillStyle = "#1e364c";
          ctx.fillRect(tx + 420, GROUND_Y - 240, 34, 240);
          ctx.fillStyle = "#2b4d68";
          ctx.fillRect(tx + 392, GROUND_Y - 280, 90, 44);
          ctx.fillStyle = "rgba(190, 235, 255, 0.45)";
          ctx.fillRect(tx + 400, GROUND_Y - 270, 74, 18);
          // Blinking beacon
          if (Math.floor(worldT / 25) % 2 === 0) {
            ctx.fillStyle = "#ff5b5b";
            ctx.beginPath();
            ctx.arc(tx + 437, GROUND_Y - 292, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          // Silhouette plane
          ctx.fillStyle = "rgba(220, 238, 255, 0.18)";
          ctx.fillRect(tx + 290, 90, 90, 10);
          ctx.fillRect(tx + 318, 76, 18, 38);
          ctx.fillRect(tx + 365, 76, 10, 18);
        }
      } else {
        // Level 3 placeholder: México (pure shapes)
        const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        sky.addColorStop(0, "#24112e");
        sky.addColorStop(0.55, "#6b2d47");
        sky.addColorStop(1, "#c86d42");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, GROUND_Y);

        // Warm sun
        ctx.fillStyle = "rgba(255, 214, 110, 0.35)";
        ctx.beginPath();
        ctx.arc(W * 0.72, GROUND_Y * 0.36, 78, 0, Math.PI * 2);
        ctx.fill();

        const off = -((camX * 0.16) % 720);
        for (let tx = off - 720; tx < W + 720; tx += 720) {
          // Distant volcano silhouette
          ctx.fillStyle = "#3f1d32";
          ctx.beginPath();
          ctx.moveTo(tx + 20, GROUND_Y);
          ctx.lineTo(tx + 170, GROUND_Y - 220);
          ctx.lineTo(tx + 330, GROUND_Y);
          ctx.closePath();
          ctx.fill();
          // Snow cap
          ctx.fillStyle = "rgba(255, 235, 220, 0.28)";
          ctx.beginPath();
          ctx.moveTo(tx + 170, GROUND_Y - 220);
          ctx.lineTo(tx + 128, GROUND_Y - 158);
          ctx.lineTo(tx + 212, GROUND_Y - 158);
          ctx.closePath();
          ctx.fill();
          // Stepped pyramid silhouette
          ctx.fillStyle = "#522536";
          ctx.fillRect(tx + 410, GROUND_Y - 52, 220, 52);
          ctx.fillRect(tx + 440, GROUND_Y - 98, 160, 46);
          ctx.fillRect(tx + 470, GROUND_Y - 140, 100, 42);
          ctx.fillRect(tx + 494, GROUND_Y - 166, 52, 26);
        }
      }
    }

    function drawProps() {
      const lv = LEVELS[curLevel];
      for (let i = 0; i < props.length; i++) {
        const pr = props[i];
        const sx = Math.round(pr.x - camX);
        if (sx < -120 || sx > W + 120) continue;
        if (pr.type === "lamp") {
          ctx.fillStyle = "rgba(26, 36, 32, 0.9)";
          ctx.fillRect(sx, GROUND_Y - 128, 6, 128);
          ctx.fillRect(sx - 10, GROUND_Y - 128, 28, 6);
          ctx.fillStyle = "rgba(255, 230, 140, 0.55)";
          ctx.fillRect(sx + 8, GROUND_Y - 122, 12, 8);
        } else if (pr.type === "hydrant") {
          ctx.fillStyle = "rgba(198, 62, 62, 0.8)";
          ctx.fillRect(sx, GROUND_Y - 28, 14, 28);
          ctx.fillRect(sx - 3, GROUND_Y - 22, 20, 6);
          ctx.fillRect(sx + 2, GROUND_Y - 33, 10, 5);
        } else if (pr.type === "cone") {
          ctx.fillStyle = "rgba(255, 138, 40, 0.85)";
          ctx.beginPath();
          ctx.moveTo(sx + 10, GROUND_Y - 24);
          ctx.lineTo(sx + 20, GROUND_Y);
          ctx.lineTo(sx, GROUND_Y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.fillRect(sx + 6, GROUND_Y - 11, 8, 4);
        } else if (pr.type === "trash") {
          ctx.fillStyle = "rgba(58, 72, 68, 0.85)";
          ctx.fillRect(sx, GROUND_Y - 34, 22, 34);
          ctx.fillStyle = "rgba(88, 104, 98, 0.9)";
          ctx.fillRect(sx - 2, GROUND_Y - 38, 26, 5);
        } else if (pr.type === "cart") {
          ctx.fillStyle = "#8aa2b8";
          ctx.fillRect(sx, GROUND_Y - 16, 40, 6);
          ctx.fillRect(sx + 34, GROUND_Y - 46, 5, 30);
          ctx.fillStyle = "#d96b43";
          ctx.fillRect(sx + 4, GROUND_Y - 32, 20, 16);
          ctx.fillStyle = "#2b4d68";
          ctx.fillRect(sx + 10, GROUND_Y - 44, 18, 12);
        } else if (pr.type === "sign") {
          ctx.fillStyle = "#5c7084";
          ctx.fillRect(sx + 12, GROUND_Y - 78, 4, 78);
          ctx.fillStyle = "#ffd15c";
          ctx.fillRect(sx - 10, GROUND_Y - 94, 48, 22);
          ctx.fillStyle = "#182430";
          ctx.font = '700 9px "IBM Plex Mono", monospace';
          ctx.fillText("GATE", sx + 1, GROUND_Y - 80);
        } else if (pr.type === "pylon") {
          ctx.fillStyle = "#ffae33";
          ctx.fillRect(sx, GROUND_Y - 26, 12, 26);
          ctx.fillStyle = "#1a2836";
          ctx.fillRect(sx, GROUND_Y - 16, 12, 5);
        } else if (pr.type === "cactus") {
          ctx.fillStyle = "#3f7d58";
          ctx.fillRect(sx + 10, GROUND_Y - 56, 12, 56);
          ctx.fillRect(sx, GROUND_Y - 38, 10, 8);
          ctx.fillRect(sx, GROUND_Y - 50, 8, 14);
          ctx.fillRect(sx + 22, GROUND_Y - 30, 10, 8);
          ctx.fillRect(sx + 24, GROUND_Y - 46, 8, 18);
        } else if (pr.type === "pot") {
          ctx.fillStyle = "#c85f3c";
          ctx.fillRect(sx, GROUND_Y - 24, 24, 24);
          ctx.fillStyle = "#a14628";
          ctx.fillRect(sx - 3, GROUND_Y - 28, 30, 6);
        } else if (pr.type === "awning") {
          ctx.fillStyle = "#5b3b2c";
          ctx.fillRect(sx, GROUND_Y - 68, 5, 68);
          ctx.fillRect(sx + 58, GROUND_Y - 68, 5, 68);
          for (let ai = 0; ai < 4; ai++) {
            ctx.fillStyle = ai % 2 === 0 ? "#e83f6f" : "#fff1d0";
            ctx.fillRect(sx - 4 + ai * 18, GROUND_Y - 78, 18, 14);
          }
        } else if (pr.type === "papel") {
          const colors = ["#ff4d6d", "#ffd166", "#06d6a0", "#4cc9f0", "#c77dff"];
          const py = GROUND_Y - Math.round(dh * 1.9);
          ctx.strokeStyle = "rgba(255,255,255,0.4)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(sx - 30, py);
          ctx.lineTo(sx + 70, py);
          ctx.stroke();
          for (let bi = 0; bi < 5; bi++) {
            ctx.fillStyle = colors[(bi + i) % colors.length];
            ctx.fillRect(sx - 24 + bi * 18, py + 1, 14, 16);
          }
        }
      }
      void lv;
    }

    function drawGroundAndPlatforms() {
      const lv = LEVELS[curLevel];
      ctx.imageSmoothingEnabled = false;

      // Ground strip
      if (lv.theme === "street") {
        ctx.fillStyle = "#16181a";
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
        if (imgs.street.complete && imgs.street.naturalWidth > 0) {
          const gh = Math.max(76, Math.min(130, H - GROUND_Y));
          const gw = Math.round(gh * (imgs.street.naturalWidth / imgs.street.naturalHeight));
          const off = ((Math.floor(camX) % gw) + gw) % gw;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "medium";
          for (let tx = -off; tx < W + gw; tx += gw) {
            ctx.drawImage(imgs.street, Math.floor(tx), GROUND_Y, gw + 1, gh);
          }
          ctx.imageSmoothingEnabled = false;
        } else {
          ctx.fillStyle = "#2b3033";
          ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
        }
      } else if (lv.theme === "airport") {
        // Runway tarmac placeholder
        ctx.fillStyle = "#212a34";
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
        ctx.fillStyle = "#485869";
        ctx.fillRect(0, GROUND_Y, W, 6);
        const dashOff = -((Math.floor(camX)) % 96);
        ctx.fillStyle = "#ffd15c";
        for (let tx = dashOff - 96; tx < W + 96; tx += 96) {
          ctx.fillRect(tx, GROUND_Y + 34, 48, 8);
        }
      } else {
        // México terracotta cobblestone placeholder
        ctx.fillStyle = "#6e3226";
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
        ctx.fillStyle = "#c46b45";
        ctx.fillRect(0, GROUND_Y, W, 8);
        const brickOff = -((Math.floor(camX)) % 64);
        ctx.strokeStyle = "rgba(38, 14, 10, 0.45)";
        ctx.lineWidth = 2;
        for (let tx = brickOff - 64; tx < W + 64; tx += 64) {
          ctx.strokeRect(tx, GROUND_Y + 12, 60, 22);
          ctx.strokeRect(tx + 30, GROUND_Y + 36, 60, 22);
        }
      }

      // Safe zone indicator strip at start of level
      const szEnd = Math.round(SAFE_ZONE_X - camX);
      if (szEnd > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(198, 255, 0, 0.16)";
        ctx.fillRect(0, GROUND_Y - 4, Math.min(W, szEnd), 4);
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = "rgba(198, 255, 0, 0.72)";
        ctx.fillText("ZONA SEGURA", Math.max(12, Math.round(90 - camX)), GROUND_Y + 22);
        ctx.restore();
      }

      // Floating platforms: plat-1/2/3 ONLY for Level 1, themed shapes for L2/L3
      for (let i = 0; i < platforms.length; i++) {
        const pl = platforms[i];
        const sx = Math.round(pl.x - camX);
        if (sx + pl.w < -40 || sx > W + 40) continue;
        if (lv.theme === "street") {
          const tImg = platTiles[pl.tile];
          if (tImg && tImg.complete && tImg.naturalWidth > 0) {
            ctx.drawImage(tImg, sx, pl.y - 2, pl.w, Math.round(pl.w * tImg.naturalHeight / tImg.naturalWidth));
          } else {
            ctx.fillStyle = "rgba(14, 19, 17, 0.94)";
            ctx.fillRect(sx, pl.y, pl.w, pl.h);
            ctx.fillStyle = "#c6ff00";
            ctx.fillRect(sx, pl.y, pl.w, 4);
          }
        } else if (lv.theme === "airport") {
          ctx.fillStyle = "#4f6275";
          ctx.fillRect(sx, pl.y, pl.w, 22);
          ctx.fillStyle = "#79d2ff";
          ctx.fillRect(sx, pl.y, pl.w, 4);
          ctx.fillStyle = "#2b3946";
          ctx.fillRect(sx + 8, pl.y + 10, pl.w - 16, 4);
        } else {
          const colors = ["#e83f6f", "#06d6a0", "#ff9f1c"];
          ctx.fillStyle = "#3a1e2e";
          ctx.fillRect(sx, pl.y, pl.w, 22);
          ctx.fillStyle = colors[pl.tile % 3];
          ctx.fillRect(sx, pl.y, pl.w, 6);
        }
      }

      // '?' placeholder blocks
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const sx = Math.round(b.x - camX);
        if (sx + b.size < -20 || sx > W + 20) continue;
        const by = Math.round(b.y + b.bumpY);
        ctx.fillStyle = b.used ? "#4a4f4c" : "#ffb703";
        ctx.fillRect(sx, by, b.size, b.size);
        ctx.strokeStyle = b.used ? "#232624" : "#fff3b0";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 1, by + 1, b.size - 2, b.size - 2);
        ctx.fillStyle = b.used ? "#9aa39e" : "#1a1400";
        ctx.font = '800 18px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(b.used ? "·" : "?", sx + b.size / 2, by + b.size - 10);
        ctx.textAlign = "start";
      }

      // Goal flag & portal arch placeholder
      const gx = Math.round(goalX - camX);
      if (gx > -80 && gx < W + 80) {
        const poleH = Math.round(dh * 1.55);
        ctx.fillStyle = "rgba(198, 255, 0, 0.16)";
        ctx.fillRect(gx - 18, GROUND_Y - Math.round(dh * 1.1), 42, Math.round(dh * 1.1));
        ctx.fillStyle = "#f4f7f5";
        ctx.fillRect(gx, GROUND_Y - poleH, 6, poleH);
        ctx.fillStyle = "#c6ff00";
        ctx.beginPath();
        ctx.moveTo(gx + 6, GROUND_Y - poleH);
        ctx.lineTo(gx + 56, GROUND_Y - poleH + 22);
        ctx.lineTo(gx + 6, GROUND_Y - poleH + 44);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawCollectiblesAndProjectiles() {
      // Coins
      for (let i = 0; i < coins.length; i++) {
        const cn = coins[i];
        if (cn.collected) continue;
        const sx = Math.round(cn.x - camX);
        if (sx < -20 || sx > W + 20) continue;
        const bob = Math.sin(worldT * 0.08 + i * 0.7) * 4;
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(sx, Math.round(cn.y + bob), 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff4c2";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Power-ups ("hongo" placeholder)
      for (let i = 0; i < powerups.length; i++) {
        const pu = powerups[i];
        if (!pu.alive) continue;
        const sx = Math.round(pu.x - camX);
        if (sx < -30 || sx > W + 30) continue;
        // Stem
        ctx.fillStyle = "#f4f1de";
        ctx.fillRect(sx + 6, Math.round(pu.y + 12), 14, 14);
        // Cap
        ctx.fillStyle = "#c6ff00";
        ctx.beginPath();
        ctx.arc(sx + 13, Math.round(pu.y + 13), 13, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + 7, Math.round(pu.y + 5), 4, 4);
        ctx.fillRect(sx + 16, Math.round(pu.y + 7), 4, 4);
      }

      // Projectiles
      for (let i = 0; i < bullets.length; i++) {
        const bl = bullets[i];
        const sx = Math.round(bl.x - camX);
        if (sx < -20 || sx > W + 20) continue;
        ctx.fillStyle = "#c6ff00";
        ctx.fillRect(sx - 6, Math.round(bl.y - 4), 14, 8);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx - 2, Math.round(bl.y - 2), 6, 4);
      }

      // Sparks
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x - camX), Math.round(sp.y), 4, 4);
      }
      ctx.globalAlpha = 1;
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
        if (en.dying) {
          const hImg = en.kind === 1 ? imgs.e2Hurt : imgs.e1Hurt;
          const hf = Math.min(SPR.nf - 1, Math.floor(en.hurtT * SPR.nf));
          const hop = -Math.sin(Math.min(1, en.hurtT) * Math.PI) * 18;
          ctx.globalAlpha = Math.max(0, 1 - Math.max(0, en.hurtT - 0.55) / 0.45);
          if (hImg.complete && hImg.naturalWidth > 0) {
            const ex = Math.round((sx + en.w / 2 - runDw / 2) * dpr) / dpr;
            const ey = Math.round((en.y + en.h - dh + hop) * dpr) / dpr + pxStep;
            drawSpriteMirrored(hImg, hf * runFw, 0, runFw, SPR.fh, ex, ey, runDw, dh, en.knockDir > 0);
          } else {
            ctx.fillStyle = "#ff5b5b";
            ctx.fillRect(Math.round(sx), Math.round(en.y + hop), en.w, en.h);
          }
          ctx.globalAlpha = 1;
        } else {
          const eImg = en.kind === 1 ? imgs.e2 : imgs.e1;
          if (eImg.complete && eImg.naturalWidth > 0) {
            const ex = Math.round((sx + en.w / 2 - runDw / 2) * dpr) / dpr;
            const ey = Math.round((en.y + en.h - dh) * dpr) / dpr + pxStep;
            drawSpriteMirrored(eImg, eFrame * runFw, 0, runFw, SPR.fh, ex, ey, runDw, dh, en.vx > 0);
          } else {
            ctx.fillStyle = "#00e5d1";
            ctx.fillRect(Math.round(sx), Math.round(en.y), en.w, en.h);
          }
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
        img = imgs.hurt; fw = hurtFw; drawW = hurtDw; frame = 0;
      } else if (state === "crouch") {
        img = imgs.crouch; fw = runFw; drawW = runDw;
        frame = p.crouchT < 3 ? Math.floor(p.crouchT) : (3 + (Math.floor(animT * 0.35) % 2));
      } else if (state === "run") {
        img = imgs.run; fw = runFw; drawW = runDw;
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

      if (p.invulnT > 0 && mode === "play" && Math.floor(p.invulnT / 5) % 2 === 0) {
        ctx.globalAlpha = 0.55;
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

        // Placeholder weapon blaster indicator when powered up
        if (p.hasWeapon && state !== "hurt") {
          const wx = p.facing > 0 ? screenX + p.w + 2 : screenX - 18;
          const wy = Math.round(p.y + p.h * 0.42);
          ctx.fillStyle = "#1b2421";
          ctx.fillRect(wx, wy, 16, 7);
          ctx.fillStyle = "#c6ff00";
          ctx.fillRect(p.facing > 0 ? wx + 12 : wx, wy + 1, 4, 5);
        }
      }
      ctx.globalAlpha = 1;
    }

    const doJump = () => {
      if (keys.down && p.onGround && p.y + p.h < GROUND_Y - 2) {
        p.dropT = 14;
        p.y += 4;
        p.onGround = false;
        p.vy = 2.0;
        jumpBuf = 0;
        coyote = 0;
        return;
      }
      p.crouching = false;
      p.h = p.standH;
      p.vy = -(Math.max(13.6, Math.min(17.8, H * 0.023)));
      p.y -= 2;
      p.onGround = false;
      jumpBuf = 0;
      coyote = 0;
    };

    const jump = () => {
      if (mode !== "play") return;
      if (p.onGround || coyote > 0) {
        doJump();
        renderFrame();
      } else {
        jumpBuf = 9;
      }
    };
    runnerJumpFn = jump;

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

    function killEnemy(en, knockDir, pts, label) {
      en.dying = true;
      en.hurtT = 0;
      en.knockDir = knockDir;
      bonusScore += pts;
      pops.push({ x: en.x + en.w / 2, y: en.y, text: label, life: 1.0 });
      spawnSparks(en.x + en.w / 2, en.y + en.h / 2, "#c6ff00", 8);
    }

    function stepDemo() {
      // Short, repeatable attract-mode gameplay preview behind the menu
      demoT++;
      if (demoT > 620) {
        demoT = 0;
        buildLevel(0);
      }
      p.hasWeapon = demoT > 180;
      const moveVx = 4.2;
      p.vx = moveVx;
      p.facing = 1;
      p.x += p.vx;
      if (demoT === 95 || demoT === 260 || demoT === 420) {
        p.vy = -13.5;
        p.onGround = false;
      }
      if ((demoT === 225 || demoT === 360 || demoT === 500) && p.hasWeapon) {
        fireWeapon();
      }
      p.vy = Math.min(18, p.vy + 0.78);
      p.y += p.vy;
      if (p.y + p.h >= GROUND_Y) {
        p.y = GROUND_Y - p.h;
        p.vy = 0;
        p.onGround = true;
      }
      if (p.fireCd > 0) p.fireCd--;
      camX += (Math.max(0, p.x - W * 0.28) - camX) * 0.14;
      animT += 13 / 60;
      enemyAnimT += 10 / 60;

      for (let i = coins.length - 1; i >= 0; i--) {
        const cn = coins[i];
        if (!cn.collected && Math.hypot(p.x + p.w / 2 - cn.x, p.y + p.h / 2 - cn.y) < 34) {
          cn.collected = true;
          spawnSparks(cn.x, cn.y, "#ffd166", 6);
        }
      }
      for (let i = bullets.length - 1; i >= 0; i--) {
        const bl = bullets[i];
        bl.x += bl.vx;
        bl.life--;
        let hit = false;
        for (let j = 0; j < enemies.length; j++) {
          const en = enemies[j];
          if (en.alive && !en.dying && bl.x > en.x && bl.x < en.x + en.w && bl.y > en.y && bl.y < en.y + en.h) {
            killEnemy(en, 1, 0, "+100");
            hit = true;
            break;
          }
        }
        if (hit || bl.life <= 0) bullets.splice(i, 1);
      }
      for (let i = 0; i < enemies.length; i++) {
        const en = enemies[i];
        if (!en.alive) continue;
        if (en.dying) {
          en.hurtT += 0.032;
          en.x += en.knockDir * 1.4;
          if (en.hurtT >= 1.0) en.alive = false;
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        sparks[i].x += sparks[i].vx;
        sparks[i].y += sparks[i].vy;
        sparks[i].life -= 0.05;
        if (sparks[i].life <= 0) sparks.splice(i, 1);
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        pops[i].y -= 0.9;
        pops[i].life -= 0.03;
        if (pops[i].life <= 0) pops.splice(i, 1);
      }
    }

    function stepGame(steps) {
      for (let s = 0; s < steps; s++) {
        worldT++;
        if (mode === "menu") {
          stepDemo();
          continue;
        }
        if (mode !== "play") {
          if (mode === "gameover") {
            hurtAnim++;
            if (hitT > 0) hitT = Math.max(0, hitT - 0.045);
          } else {
            animT += 8 / 60;
            enemyAnimT += 10 / 60;
          }
          continue;
        }

        if (jumpBuf > 0) jumpBuf--;
        if (p.dropT > 0) p.dropT--;
        if (p.fireCd > 0) p.fireCd--;
        if (p.invulnT > 0) p.invulnT--;
        if (p.onGround) coyote = 5;
        else if (coyote > 0) coyote--;
        if (jumpBuf > 0 && (p.onGround || coyote > 0)) doJump();

        const wantCrouch = keys.down && p.onGround;
        if (wantCrouch !== p.crouching) {
          const bottom = p.y + p.h;
          p.crouching = wantCrouch;
          p.h = p.crouching ? p.crouchH : p.standH;
          p.y = bottom - p.h;
          if (!wantCrouch) p.crouchT = 0;
        }
        if (p.crouching && p.crouchT < 4) p.crouchT += 0.35;

        const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        const maxVx = p.crouching ? 2.2 : Math.max(5.4, Math.min(7.6, W * 0.0062));
        if (moveDir !== 0) {
          const reversing = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== moveDir;
          const accel = p.onGround ? (reversing ? 0.58 : 0.38) : 0.24;
          p.vx += (moveDir * maxVx - p.vx) * accel;
          p.facing = moveDir;
        } else {
          p.vx *= p.onGround ? 0.68 : 0.88;
          if (Math.abs(p.vx) < 0.08) p.vx = 0;
        }
        p.x = Math.max(24, Math.min(goalX + 40, p.x + p.vx));

        const prevBottom = p.y + p.h;
        const prevTop = p.y;
        let gravity = Math.max(0.68, Math.min(0.92, H * 0.00112));
        if (p.vy < 0 && !keys.jumpHeld) gravity *= 1.65;
        if (p.vy > 0) gravity *= 1.18;
        p.vy = Math.min(18, p.vy + gravity);
        p.y += p.vy;
        p.onGround = false;

        // '?' block bump from underneath
        for (let i = 0; i < blocks.length; i++) {
          const b = blocks[i];
          if (b.bumpY < 0) b.bumpY = Math.min(0, b.bumpY + 1.5);
          if (p.x + p.w > b.x + 2 && p.x < b.x + b.size - 2) {
            if (p.vy < 0 && prevTop >= b.y + b.size - 10 && p.y <= b.y + b.size) {
              p.y = b.y + b.size;
              p.vy = 2.0;
              if (!b.used) {
                b.used = true;
                b.bumpY = -10;
                if (b.reward === "weapon") {
                  powerups.push({ x: b.x + 4, y: b.y - 28, vx: 1.6, vy: -4.0, alive: true });
                  pops.push({ x: b.x + b.size / 2, y: b.y - 10, text: "¡HONGO!", life: 1.0 });
                } else {
                  coinCount++;
                  bonusScore += 50;
                  coinsEl.textContent = "● " + coinCount;
                  pops.push({ x: b.x + b.size / 2, y: b.y - 10, text: "+50", life: 1.0 });
                  spawnSparks(b.x + b.size / 2, b.y, "#ffd166", 7);
                }
              }
            } else if (p.vy >= 0 && prevBottom <= b.y + 10 && p.y + p.h >= b.y) {
              p.y = b.y - p.h;
              p.vy = 0;
              p.onGround = true;
            }
          }
        }

        if (p.vy >= 0 && p.dropT <= 0) {
          for (let i = 0; i < platforms.length; i++) {
            const pl = platforms[i];
            if (p.x + p.w > pl.x + 6 && p.x < pl.x + pl.w - 6) {
              if (prevBottom <= pl.y + 10 && p.y + p.h >= pl.y) {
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

        // Coins
        for (let i = 0; i < coins.length; i++) {
          const cn = coins[i];
          if (cn.collected) continue;
          if (Math.hypot(p.x + p.w / 2 - cn.x, p.y + p.h / 2 - cn.y) < 30) {
            cn.collected = true;
            coinCount++;
            bonusScore += 25;
            coinsEl.textContent = "● " + coinCount;
            spawnSparks(cn.x, cn.y, "#ffd166", 5);
          }
        }

        // Power-ups ("hongo" placeholder)
        for (let i = 0; i < powerups.length; i++) {
          const pu = powerups[i];
          if (!pu.alive) continue;
          pu.x += pu.vx;
          pu.vy = Math.min(12, pu.vy + 0.5);
          pu.y += pu.vy;
          if (pu.y + 26 >= GROUND_Y) {
            pu.y = GROUND_Y - 26;
            pu.vy = 0;
          }
          if (
            p.x + p.w > pu.x && p.x < pu.x + 26 &&
            p.y + p.h > pu.y && p.y < pu.y + 26
          ) {
            pu.alive = false;
            p.hasWeapon = true;
            syncWeaponHud();
            bonusScore += 150;
            pops.push({ x: pu.x + 13, y: pu.y, text: "¡ARMA!", life: 1.0 });
            spawnSparks(pu.x + 13, pu.y + 13, "#c6ff00", 10);
          }
        }

        // Projectiles vs enemies
        for (let i = bullets.length - 1; i >= 0; i--) {
          const bl = bullets[i];
          bl.x += bl.vx;
          bl.life--;
          let hit = false;
          for (let j = 0; j < enemies.length; j++) {
            const en = enemies[j];
            if (en.alive && !en.dying && bl.x > en.x && bl.x < en.x + en.w && bl.y > en.y && bl.y < en.y + en.h) {
              killEnemy(en, Math.sign(bl.vx) || 1, 100, "+100");
              hit = true;
              break;
            }
          }
          if (hit || bl.life <= 0) bullets.splice(i, 1);
        }

        // Camera smoothly follows player forward/backward
        const desiredCam = Math.max(0, Math.min(goalX - W * 0.6, p.x - W * 0.34));
        camX += (desiredCam - camX) * 0.2;
        if (p.x > maxWorldX) maxWorldX = p.x;
        sc = Math.floor(maxWorldX / 10) + bonusScore;

        // Check goal reached
        if (p.x + p.w >= goalX) {
          bonusScore += 500;
          sc += 500;
          const b = Math.max(sc, Number(localStorage.getItem("koko_runner_best") || 0));
          localStorage.setItem("koko_runner_best", b);
          bestEl.textContent = "BEST: " + b;
          const nextIdx = curLevel + 1;
          if (nextIdx < LEVELS.length) {
            curLevel = nextIdx;
            showMenu("win", `¡NIVEL ${nextIdx} COMPLETADO!`, `SCORE: ${sc} · Siguiente: ${LEVELS[nextIdx].name}`, "SIGUIENTE NIVEL");
          } else {
            curLevel = 0;
            showMenu("win", "¡COMPLETASTE LOS 3 NIVELES!", `SCORE FINAL: ${sc}`, "VOLVER A JUGAR");
          }
          break;
        }

        if (p.onGround) {
          if (Math.abs(p.vx) > 0.6 && !p.crouching) {
            animT += Math.min(16, 12 + Math.abs(p.vx) * 0.5) / 60;
          } else {
            animT += 8 / 60;
          }
        }
        enemyAnimT += Math.min(14, 10 + sc / 500) / 60;

        // Enemy patrol & hurt/stomp collisions
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (!en.alive) continue;
          if (en.dying) {
            en.hurtT += 0.032;
            en.x += en.knockDir * 1.6;
            if (en.hurtT >= 1.0) en.alive = false;
            continue;
          }
          en.x += en.vx;
          if (en.x < en.minX) { en.x = en.minX; en.vx = Math.abs(en.vx); }
          if (en.x > en.maxX) { en.x = en.maxX; en.vx = -Math.abs(en.vx); }

          const inset = 4;
          if (
            p.x + inset < en.x + en.w &&
            p.x + p.w - inset > en.x &&
            p.y + inset < en.y + en.h &&
            p.y + p.h > en.y
          ) {
            const isStomp = p.vy > 0 && (prevBottom <= en.y + en.h * 0.52);
            if (isStomp) {
              p.vy = -(Math.max(10.8, Math.min(13.8, H * 0.0175)));
              p.onGround = false;
              killEnemy(en, p.facing, 100, "+100");
            } else if (p.invulnT <= 0) {
              if (p.hasWeapon) {
                p.hasWeapon = false;
                syncWeaponHud();
                p.invulnT = 90;
                p.vy = -8;
                p.vx = -p.facing * 5;
                hitT = 0.45;
                pops.push({ x: p.x + p.w / 2, y: p.y - 8, text: "¡SIN ARMA!", life: 1.0 });
                spawnSparks(p.x + p.w / 2, p.y + p.h / 2, "#ff5b5b", 10);
              } else {
                hitT = 1.0;
                const b = Math.max(sc, Number(localStorage.getItem("koko_runner_best") || 0));
                localStorage.setItem("koko_runner_best", b);
                bestEl.textContent = "BEST: " + b;
                showMenu("gameover", "GAME OVER", `SCORE: ${sc} · Nivel ${curLevel + 1}: ${LEVELS[curLevel].name}`, "REINTENTAR");
                break;
              }
            }
          }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          sparks[i].x += sparks[i].vx;
          sparks[i].y += sparks[i].vy;
          sparks[i].life -= 0.05;
          if (sparks[i].life <= 0) sparks.splice(i, 1);
        }
        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 0.9;
          pops[i].life -= 0.03;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }
      }
      if (mode === "play") scoreEl.textContent = "SCORE: " + sc;
    }

    function renderFrame() {
      ctx.clearRect(0, 0, W, H);
      drawBackground();
      drawProps();
      drawGroundAndPlatforms();
      drawCollectiblesAndProjectiles();
      drawEnemies();
      drawPops();
      if (mode === "gameover") {
        drawPlayer("hurt");
        if (hitT > 0.15) {
          ctx.fillStyle = `rgba(255, 70, 50, ${(hitT * 0.22).toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else if (mode === "play" || mode === "menu") {
        if (!p.onGround) drawPlayer("jump");
        else if (p.crouching) drawPlayer("crouch");
        else if (Math.abs(p.vx) > 0.6) drawPlayer("run");
        else drawPlayer("idle");
        if (hitT > 0 && mode === "play") {
          hitT = Math.max(0, hitT - 0.03);
          ctx.fillStyle = `rgba(255, 70, 50, ${(hitT * 0.18).toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else {
        drawPlayer("idle");
      }
    }

    function loop(now) {
      if (!document.getElementById("runner-canvas")) return;
      const dt = Math.min(100, lastTs ? (now - lastTs) : FRAME_MS);
      lastTs = now;
      renderAcc += dt;
      simAcc += dt;
      if (renderAcc < FRAME_MS) { raf = requestAnimationFrame(loop); return; }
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
      if (e.code === "KeyF" || e.code === "KeyJ" || e.code === "KeyX" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
        if (mode === "play") { e.preventDefault(); fireWeapon(); }
      }
      if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") {
        e.preventDefault();
        keys.jumpHeld = true;
        if (mode !== "play") startLevel(curLevel);
        else jump();
      }
    }
    function onKeyUp(e) {
      if (e.code === "KeyA" || e.code === "ArrowLeft")  keys.left = false;
      if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = false;
      if (e.code === "KeyS" || e.code === "ArrowDown")  keys.down = false;
      if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") keys.jumpHeld = false;
    }

    overlay.querySelectorAll(".runner-lvl-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        curLevel = Number(btn.dataset.lvl);
        overlay.querySelectorAll(".runner-lvl-btn").forEach(b => b.classList.toggle("is-selected", b === btn));
        buildLevel(curLevel);
        renderFrame();
      });
    });

    playBtn.addEventListener("click", () => startLevel(curLevel));
    menuBtn.addEventListener("click", () => {
      showMenu("menu", "RUNNER.app", "Elige un nivel para empezar", "JUGAR");
    });
    exitBtn.addEventListener("click", closeGame);

    overlay.querySelectorAll(".runner-pad-btn").forEach(btn => {
      const k = btn.dataset.key;
      const down = e => {
        e.preventDefault(); e.stopPropagation();
        btn.classList.add("is-down");
        if (k === "jump") {
          keys.jumpHeld = true;
          if (mode === "play") jump();
        } else if (k === "fire") {
          if (mode === "play") fireWeapon();
        } else {
          keys[k] = true;
        }
      };
      const up = e => {
        e.preventDefault(); e.stopPropagation();
        btn.classList.remove("is-down");
        if (k === "jump") keys.jumpHeld = false;
        else if (k !== "fire") keys[k] = false;
      };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("pointerleave", up);
    });

    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    buildLevel(0);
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
