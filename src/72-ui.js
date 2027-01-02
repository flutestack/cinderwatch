
const UI = (() => {
  const U = {
    ctx: null, s: 3, insetTop: 0, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, hintT: 0, titleT: 0, rangeMesh: null, padMesh: null, soundRect: null, cmdRect: null, manual: false, moved: 99, focus: 0, slainBump: 0, lastSlain: 0,
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, followRect: null, menuRect: null, wake: null, panning: false,
    hud: [], tips: [], tip: null, keys: new Set(), sndArmed: false, vvT: 0, vvN: 0, moveTrap: null,
  };
  const COLR = { bg: 'rgba(9,11,17,0.84)', bg2: 'rgba(22,26,38,0.94)', bd: 'rgba(232,176,74,0.42)', bdHi: '#e8b04a', tx: '#f3ead8', dim: '#a79d8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a', inner: 'rgba(255,246,224,0.09)' };
  function syncHudTheme(styleObj) {
    if (!styleObj) return;
    const ui = styleObj.ui || {};
    const accent = ui.accent || styleObj.accent || '#e8b04a';
    COLR.bg = ui.bg || 'rgba(9,11,17,0.84)';
    COLR.bg2 = ui.surface || 'rgba(22,26,38,0.94)';
    COLR.bd = ui.border || 'rgba(232,176,74,0.42)';
    COLR.bdHi = accent;
    COLR.amber = accent;
    COLR.tx = ui.text || '#f3ead8';
    COLR.dim = ui.muted || '#a79d8a';
    COLR.inner = ui.accentSoft || 'rgba(232,176,74,0.16)';
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('cw:artstyle', e => {
      if (e && e.detail && e.detail.style) syncHudTheme(e.detail.style);
    });
  }
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function proj(x, y, z) { _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj;
  U.playerActive = () => U.manual;
  U.setManual = on => { U.manual = !!on; if (!on) { U.menu = null; U.armed = null; U.moveTrap = null; if (typeof TrapSystem !== 'undefined') TrapSystem.setPreview(null); } };
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.ping = (x, y, z, byPlayer) => { fxTimed(4, x, y + .12, z, 5, 5, byPlayer ? 1.0 : 1.5, byPlayer ? 1.4 : 1.1, byPlayer ? 1.8 : .5, .7, .55, { ground: true }); };
  U.closeMenu = () => { U.menu = null; U.armed = null; U.moveTrap = null; if (typeof TrapSystem !== 'undefined') TrapSystem.setPreview(null); };
  U.coinFrom = (x, y, z, value) => {
    if (U.coins.length > 70) { U.goldShown += value; return; }
    const p = proj(x, y, z); U.coins.push({ sx: p.x, sy: p.y, t: 0, T: rr(.55, .8), value, cx: p.x + rr(-60, 60) * U.s, cy: p.y - rr(30, 70) * U.s });
  };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
    c.fillStyle = o.hi || COLR.inner;
    c.fillRect(x + 2 * s, y + s, w - 4 * s, Math.max(1, Math.floor(s * 0.5)));
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, str, x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(str) * U.s;

  function initUI() {
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    const mk = (seg, col) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3)); const idx = [];
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.seg = seg; R.scene.add(m); return m;
    };
    U.rangeMesh = mk(96, new THREE.Color(1.5, 1.15, .6)); U.padMesh = mk(40, new THREE.Color(2.2, 1.7, .9));
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    const inDevUI = e => {
      const t = e && e.target;
      return !!(t && t.closest && t.closest('#cw-devpanel, #cw-dev-toggle, #cw-build-menu, #cw-level-designer, #cw-ld-toggle, #cw-enemy-maker, #cw-em-toggle, #cw-hud-bl, #cw-hud-menu-btn, #cw-aegis-parry-btn, #cw-boss-hud, #cw-lore-banner, #cw-victory-overlay, #cw-menu-root, #cw-howto-modal, #cw-castle-pop, #cw-castle-hud'));
    };
    const isMenuActive = () => !!(typeof window !== 'undefined' && window.MenuSystem && typeof window.MenuSystem.isActive === 'function' && window.MenuSystem.isActive());
    const isTyping = e => {
      const el = (e && e.target && e.target.tagName) ? e.target : document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
    };
    initBuildPopover();
    initHudControls();
    const isEditMode = () => !!((window.__cwDev && window.__cwDev.editMode) || (window.__cwLevelDesigner && window.__cwLevelDesigner.toolActive && window.__cwLevelDesigner.toolActive()));
    window.addEventListener('pointerdown', e => {
      if (isMenuActive() || inDevUI(e) || (isEditMode() && e.button === 0)) return;
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.gp.active = false; U.moved = 0;
      U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
      audioGesture();
      CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!b || hudAt(x, y), btn: b }; U.press = b ? b.id : null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      if (inDevUI(e)) return;
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; U.moved = 0; U.gp.active = false; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) {
        p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return;
      }
      if (g && g.mode === 'tap' && !g.hud && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) { g.mode = 'pan'; U.press = null; }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) { if (!inDevUI(e) && g && g.mode === 'tap' && e.type === 'pointerup') onTap(p.x, p.y, g.btn); U.gest = null; U.press = null; if (U.touch) U.inside = false; }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('pointerleave', () => { if (!U.ptrs.size) U.inside = false; });
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { if (isMenuActive() || inDevUI(e)) return; const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (isMenuActive() || inDevUI(e)) return; if (e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchstart', e => {
      if (inDevUI(e)) return;
      stop(e); const n = e.touches.length;
      if (n < U.ptrs.size) { const keys = [...U.ptrs.keys()]; for (let i = 0; i < keys.length - n; i++) U.ptrs.delete(keys[i]); if (U.ptrs.size <= 1) { const p = [...U.ptrs.values()][0]; U.gest = p ? { mode: 'tap', hud: !!btnAt(p.x, p.y) || hudAt(p.x, p.y) } : null; } }
    }, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, fixPageZoom);
    try { if (localStorage.getItem('cinderwatch.muted') === '1') AU.muted = true; G.best = +localStorage.getItem('cinderwatch.best') || 0; } catch (e) {}
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => U.keys.clear());
    window.addEventListener('contextmenu', e => { if (!inDevUI(e)) e.preventDefault(); });
    window.addEventListener('keydown', e => {
      if (isMenuActive()) return;
      if (typeof SkillTree !== 'undefined' && SkillTree.open) { if (e.key === 'Escape' || e.key === 'k' || e.key === 'K') { e.preventDefault(); SkillTree.setOpen(false); } return; }
      if (isTyping(e) || inDevUI(e) || e.code === 'Backquote' || e.key === '`' || (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'KeyD' || e.key === 'D' || e.key === 'd' || e.code === 'KeyH' || e.key === 'H' || e.key === 'h'))) return;
      if (window.__cwDev && window.__cwDev.freeCam) return;
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if (k >= '1' && k <= '9') { const keys = getTowerKeys(), idx = +k - 1; if (idx < keys.length) { pickKind(keys[idx]); e.preventDefault(); } }
      else if (k === 'k' || k === 'K') { if (typeof SkillTree !== 'undefined') SkillTree.toggle(); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') {
        if (U.menu || U.armed || U.moveTrap) U.closeMenu();
        else if (window.MenuSystem && typeof window.MenuSystem.openMenu === 'function') window.MenuSystem.openMenu();
      }
      else if (k === 'u' || k === 'U') { const t = (U.menu && U.menu.tower) || (U.hover && U.hover.tower); if (t) { touchInput(); doUpgrade(t); } }
      else if (k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') { const t = U.menu && U.menu.tower; if (t) { touchInput(); if (U.menu.sellArm) doSell(t); else { U.menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); } } }
      else if (k === 'p' || k === 'P') { togglePause(); }
      else if (k === 'Tab') { cycleSpeed(); e.preventDefault(); }
      else if (k === '0') { camReset(); }
      else if (k === 'm' || k === 'M') { setMute(!AU.muted); }
      else if (k === '+' || k === '=') { camZoomBy(1.4); }
      else if (k === '-' || k === '_') { camZoomBy(1 / 1.4); }
      else if (k === 'c' || k === 'C') { toggleCommand(); }
      else if (k === 'f' || k === 'F') { if (typeof triggerAegisParry === 'function') triggerAegisParry(); e.preventDefault(); }
      else if (k === 'Home') { camReset(); }
    });
  }
  let bmEl = null, bmBody = null, bmTabs = null, bmTab = 'tower', bmSig = '', bmCloseBtn = null;
  function initBuildPopover() {
    if (bmEl || typeof document === 'undefined' || !document.head || !document.body) return;
    const st = document.createElement('style');
    st.textContent = `
#cw-build-menu {
  position: fixed;
  z-index: 9400;
  width: 276px;
  max-width: calc(100vw - 16px);
  background: rgba(9, 11, 17, 0.94);
  border: 1px solid #8a6a3a;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(232, 176, 74, 0.25);
  border-radius: 6px;
  color: #efe4cd;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  display: none;
  flex-direction: column;
  overflow: hidden;
  user-select: none;
  pointer-events: auto;
}
#cw-build-menu.open { display: flex; }
#cw-build-menu .cwbm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  background: rgba(20, 23, 33, 0.92);
  border-bottom: 1px solid #4a3d2b;
}
#cw-build-menu .cwbm-title { color: #e8b04a; font-weight: 700; font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; }
#cw-build-menu .cwbm-close {
  background: transparent; border: 1px solid #5d4c35; color: #a79e8a; border-radius: 3px;
  width: 18px; height: 18px; line-height: 14px; font-size: 12px; cursor: pointer; padding: 0;
}
#cw-build-menu .cwbm-close:hover { color: #efe4cd; border-color: #e8b04a; }
#cw-build-menu .cwbm-tabs {
  display: flex;
  border-bottom: 1px solid #4a3d2b;
  background: rgba(14, 16, 24, 0.95);
}
#cw-build-menu .cwbm-tab {
  flex: 1;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: #a79e8a;
  font: inherit;
  font-weight: 700;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 6px 4px;
  cursor: pointer;
}
#cw-build-menu .cwbm-tab:hover { color: #efe4cd; }
#cw-build-menu .cwbm-tab.active { color: #e8b04a; border-bottom-color: #e8b04a; background: rgba(232, 176, 74, 0.08); }
#cw-build-menu .cwbm-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  max-height: 244px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #5d4c35 transparent;
}
#cw-build-menu .cwbm-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  text-align: left;
  background: rgba(18, 21, 31, 0.95);
  border: 1px solid #4b3e2d;
  border-radius: 4px;
  padding: 6px 7px;
  cursor: pointer;
  color: #efe4cd;
  font: inherit;
  transition: border-color 0.1s, background 0.1s;
}
#cw-build-menu .cwbm-card:hover { background: rgba(34, 38, 54, 0.98); border-color: #e8b04a; }
#cw-build-menu .cwbm-card.locked { opacity: 0.56; border-color: #3a342c; }
#cw-build-menu .cwbm-card.locked:hover { border-color: #e5553c; }
#cw-build-menu .cwbm-top { display: flex; align-items: center; gap: 6px; }
#cw-build-menu .cwbm-swatch {
  width: 10px; height: 10px; border-radius: 2px; flex: 0 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.35);
}
#cw-build-menu .cwbm-name { font-weight: 700; font-size: 11px; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#cw-build-menu .cwbm-key { color: #7e7768; font-size: 9px; padding: 0 3px; border: 1px solid #3c362c; border-radius: 2px; }
#cw-build-menu .cwbm-cost { font-weight: 700; font-size: 11px; color: #e8b04a; white-space: nowrap; }
#cw-build-menu .cwbm-cost.bad { color: #e5553c; }
#cw-build-menu .cwbm-desc { font-size: 10px; color: #a79e8a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.25; }
#cw-build-menu .cwbm-empty { padding: 14px 8px; text-align: center; color: #8c8472; font-size: 10px; }
`;
    document.head.appendChild(st);
    bmEl = document.createElement('div');
    bmEl.id = 'cw-build-menu';
    bmEl.innerHTML = '<div class="cwbm-head"><span class="cwbm-title">Build Here</span><button type="button" class="cwbm-close" aria-label="Close">&times;</button></div><div class="cwbm-tabs"></div><div class="cwbm-list"></div>';
    bmCloseBtn = bmEl.querySelector('.cwbm-close');
    bmTabs = bmEl.querySelector('.cwbm-tabs');
    bmBody = bmEl.querySelector('.cwbm-list');
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'click', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu']) {
      bmEl.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' });
    }
    bmCloseBtn.addEventListener('click', () => { U.closeMenu(); hideBuildMenu(); });
    document.body.appendChild(bmEl);
  }
  let hudBlEl = null, hudBlBtns = {}, hudBlSig = '', hudMenuBtn = null;
  function initHudControls() {
    if (hudBlEl || typeof document === 'undefined' || !document.head || !document.body) return;
    const st = document.createElement('style');
    st.textContent = `
#cw-hud-bl {
  position: fixed;
  left: max(12px, env(safe-area-inset-left, 0px));
  bottom: max(12px, env(safe-area-inset-bottom, 0px));
  z-index: 8900;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  pointer-events: auto;
  user-select: none;
}
#cw-hud-bl .cwh-btn, #cw-hud-menu-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 5px;
  background: rgba(11, 14, 22, 0.92);
  border: 1px solid #6b563a;
  color: #efe4cd;
  font: 700 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.1s ease;
}
#cw-hud-bl .cwh-btn.icon-only {
  width: 36px;
  padding: 0;
}
#cw-hud-bl .cwh-btn:hover, #cw-hud-menu-btn:hover {
  background: rgba(26, 30, 44, 0.96);
  border-color: var(--cw-accent, #e8b04a);
  color: #fff6e0;
}
#cw-hud-bl .cwh-btn:active, #cw-hud-menu-btn:active {
  transform: translateY(1px);
}
#cw-hud-bl .cwh-btn:focus-visible, #cw-hud-menu-btn:focus-visible {
  outline: 2px solid var(--cw-accent, #e8b04a);
  outline-offset: 2px;
}
#cw-hud-bl .cwh-btn.on {
  border-color: var(--cw-accent, #e8b04a);
  color: var(--cw-accent, #e8b04a);
  background: rgba(34, 28, 18, 0.94);
}
#cw-hud-menu-btn {
  position: fixed;
  top: max(12px, env(safe-area-inset-top, 0px));
  left: max(12px, env(safe-area-inset-left, 0px));
  z-index: 8900;
  padding: 0 11px;
  height: 36px;
  pointer-events: auto;
  user-select: none;
}
#cw-hud-menu-btn svg, #cw-hud-bl .cwh-btn svg {
  width: 14px;
  height: 14px;
  display: block;
  flex-shrink: 0;
}
body.cw-menu-active #cw-hud-bl,
body.cw-menu-active #cw-hud-menu-btn,
body.cw-clean-capture #cw-hud-bl,
body.cw-clean-capture #cw-hud-menu-btn {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
`;
    document.head.appendChild(st);

    hudMenuBtn = document.createElement('button');
    hudMenuBtn.id = 'cw-hud-menu-btn';
    hudMenuBtn.type = 'button';
    hudMenuBtn.title = 'Main Menu / Pause (Esc)';
    hudMenuBtn.setAttribute('aria-label', 'Open Main Menu');
    hudMenuBtn.innerHTML = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="2.5" y1="4" x2="13.5" y2="4"/><line x1="2.5" y1="8" x2="13.5" y2="8"/><line x1="2.5" y1="12" x2="13.5" y2="12"/></svg><span>Menu</span>`;
    hudMenuBtn.addEventListener('click', e => {
      e.stopPropagation();
      audioGesture();
      if (window.MenuSystem && typeof window.MenuSystem.openMenu === 'function') window.MenuSystem.openMenu();
      else togglePause();
    });
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'wheel', 'touchstart', 'touchend']) {
      hudMenuBtn.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' });
    }
    document.body.appendChild(hudMenuBtn);

    hudBlEl = document.createElement('div');
    hudBlEl.id = 'cw-hud-bl';
    hudBlEl.setAttribute('role', 'toolbar');
    hudBlEl.setAttribute('aria-label', 'Battle Controls');

    const mkBtn = (id, cls, title, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cwh-btn' + (cls ? ' ' + cls : '');
      b.title = title;
      b.dataset.hudBtn = id;
      b.addEventListener('click', e => {
        e.stopPropagation();
        audioGesture();
        onClick();
      });
      hudBlEl.appendChild(b);
      hudBlBtns[id] = b;
      return b;
    };

    mkBtn('pause', 'icon-only', 'Pause / Resume (P)', () => togglePause());
    mkBtn('speed', '', 'Game Speed (Tab)', () => cycleSpeed());
    mkBtn('sound', 'icon-only', 'Toggle Sound (M)', () => {
      if (!AU.ready) { audioGesture(); U.sndArmed = true; }
      else setMute(!AU.muted);
    });
    mkBtn('skills', '', 'Skill Tree (K)', () => {
      if (typeof SkillTree !== 'undefined') SkillTree.setOpen(true);
    });
    mkBtn('research', '', 'Castle Research', () => {
      if (typeof CastleSystem !== 'undefined' && CastleSystem.openResearch) CastleSystem.openResearch();
    });

    // Aegis Parry [F] button inside bottom-left flex toolbar
    const parryIco = (typeof window !== 'undefined' && window.__cwIcons && window.__cwIcons.get)
      ? window.__cwIcons.get('shield', 14)
      : '';
    const parryBtn = document.createElement('button');
    parryBtn.id = 'cw-aegis-parry-btn';
    parryBtn.type = 'button';
    parryBtn.title = 'Aegis Parry [F] — Press during the 0.35s gold-crimson Boss Glint for a Perfect Parry';
    parryBtn.setAttribute('aria-label', 'Aegis Parry (F)');
    parryBtn.innerHTML = `<span class="cw-parry-ico" aria-hidden="true">${parryIco}</span><span class="cw-parry-lbl">Aegis Parry</span><span class="cw-parry-key">F</span><span class="cw-parry-cd-bar"></span>`;
    parryBtn.addEventListener('click', e => {
      e.stopPropagation();
      audioGesture();
      if (typeof triggerAegisParry === 'function') triggerAegisParry();
    });
    hudBlEl.appendChild(parryBtn);
    hudBlBtns.parry = parryBtn;

    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'wheel', 'touchstart', 'touchend']) {
      hudBlEl.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' });
    }
    document.body.appendChild(hudBlEl);

    // Soulsborne Bottom-Center Boss Health & Posture Bar
    if (!document.getElementById('cw-boss-hud')) {
      bossHudEl = document.createElement('div');
      bossHudEl.id = 'cw-boss-hud';
      bossHudEl.setAttribute('aria-live', 'polite');
      bossHudEl.innerHTML = `
        <div class="cwb-head">
          <div class="cwb-title-group">
            <span class="cwb-name" data-cwb-name></span>
            <span class="cwb-epithet" data-cwb-epithet></span>
          </div>
          <span class="cwb-hp-num" data-cwb-hp></span>
        </div>
        <div class="cwb-hp-track">
          <div class="cwb-hp-trail" data-cwb-trail></div>
          <div class="cwb-hp-fill" data-cwb-fill></div>
        </div>
        <div class="cwb-posture-wrap">
          <div class="cwb-posture-track">
            <div class="cwb-posture-fill" data-cwb-posture></div>
          </div>
          <span class="cwb-status" data-cwb-status>POSTURE</span>
        </div>
      `;
      document.body.appendChild(bossHudEl);
      bossHudParts = {
        name: bossHudEl.querySelector('[data-cwb-name]'),
        epithet: bossHudEl.querySelector('[data-cwb-epithet]'),
        hp: bossHudEl.querySelector('[data-cwb-hp]'),
        trail: bossHudEl.querySelector('[data-cwb-trail]'),
        fill: bossHudEl.querySelector('[data-cwb-fill]'),
        posture: bossHudEl.querySelector('[data-cwb-posture]'),
        status: bossHudEl.querySelector('[data-cwb-status]'),
      };
    }

    // Floating Parry / Posture Broken Callout
    if (!document.getElementById('cw-parry-callout')) {
      parryCalloutEl = document.createElement('div');
      parryCalloutEl.id = 'cw-parry-callout';
      parryCalloutEl.innerHTML = '<div class="cwp-call-main" data-cwp-main></div><div class="cwp-call-sub" data-cwp-sub></div>';
      document.body.appendChild(parryCalloutEl);
    }

    // TITAN FELLED Full-Width Soulsborne Banner
    if (!document.getElementById('cw-titan-felled')) {
      titanBannerEl = document.createElement('div');
      titanBannerEl.id = 'cw-titan-felled';
      titanBannerEl.setAttribute('aria-live', 'assertive');
      titanBannerEl.innerHTML = '<div class="cwtf-title">TITAN FELLED</div><div class="cwtf-sub" data-cwtf-sub></div>';
      document.body.appendChild(titanBannerEl);
    }

    syncHudControls();
  }
  let bossHudEl = null, bossHudParts = null, parryCalloutEl = null, titanBannerEl = null;
  let _parryCalloutTimer = null, _titanBannerTimer = null, _missShakeTimer = null, _lastBossId = null;

  U.showParryCallout = (mainText, subText) => {
    if (!parryCalloutEl) return;
    const mEl = parryCalloutEl.querySelector('[data-cwp-main]');
    const sEl = parryCalloutEl.querySelector('[data-cwp-sub]');
    if (mEl) mEl.textContent = mainText || 'PERFECT PARRY';
    if (sEl) sEl.textContent = subText || '';
    parryCalloutEl.classList.remove('active');
    void parryCalloutEl.offsetWidth;
    parryCalloutEl.classList.add('active');
    if (_parryCalloutTimer) clearTimeout(_parryCalloutTimer);
    _parryCalloutTimer = setTimeout(() => {
      if (parryCalloutEl) parryCalloutEl.classList.remove('active');
    }, 1300);
  };

  U.onParryMiss = () => {
    const btn = hudBlBtns.parry;
    if (!btn) return;
    btn.classList.remove('miss-shake');
    void btn.offsetWidth;
    btn.classList.add('miss-shake');
    if (_missShakeTimer) clearTimeout(_missShakeTimer);
    _missShakeTimer = setTimeout(() => btn.classList.remove('miss-shake'), 320);
  };

  U.showTitanFelled = m => {
    if (!titanBannerEl) return;
    const subEl = titanBannerEl.querySelector('[data-cwtf-sub]');
    const meta = (typeof getBossDisplayMeta === 'function' && m) ? getBossDisplayMeta(m) : { title: (m && m.def && m.def.name) || 'TITAN', epithet: '' };
    if (subEl) subEl.textContent = meta.epithet ? (meta.title + ' · ' + meta.epithet) : meta.title;
    titanBannerEl.classList.remove('active');
    void titanBannerEl.offsetWidth;
    titanBannerEl.classList.add('active');
    if (typeof window !== 'undefined' && window.__cwUISfx && window.__cwUISfx.titanFelled) {
      window.__cwUISfx.titanFelled();
    }
    if (_titanBannerTimer) clearTimeout(_titanBannerTimer);
    _titanBannerTimer = setTimeout(() => {
      if (titanBannerEl) titanBannerEl.classList.remove('active');
    }, 3400);
  };

  let _lastHudTopCss = -1;
  function syncBossAndParryHud(hideAll) {
    const pBtn = hudBlBtns.parry;
    const cd = Math.max(0, G.parryCd || 0);
    const parryTarget = (!hideAll && G.phase === 'play' && !G.paused && typeof getParryableTarget === 'function') ? getParryableTarget() : null;
    if (pBtn) {
      const winActive = !!(parryTarget && cd <= 0);
      pBtn.classList.toggle('window-active', winActive);
      pBtn.classList.toggle('on-cd', cd > 0);
      const keyEl = pBtn.querySelector('.cw-parry-key');
      const barEl = pBtn.querySelector('.cw-parry-cd-bar');
      if (keyEl) keyEl.textContent = cd > 0 ? (cd.toFixed(1) + 's') : 'F';
      if (barEl) barEl.style.width = cd > 0 ? (clamp(cd / 6.0, 0, 1) * 100).toFixed(1) + '%' : '0%';
    }

    if (!bossHudEl || !bossHudParts) {
      if (typeof document !== 'undefined' && document.body) document.body.classList.remove('cw-boss-active');
      return;
    }
    if (hideAll || G.phase !== 'play') {
      bossHudEl.classList.remove('open', 'staggered', 'parry-alert');
      document.body.classList.remove('cw-boss-active');
      return;
    }
    let boss = null;
    if (Array.isArray(G.mons)) {
      for (let i = 0; i < G.mons.length; i++) {
        const m = G.mons[i];
        if (m && !m.dead && m.hp > 0 && m.def && (m.def.boss || m.def.isBoss)) {
          boss = m;
          break;
        }
      }
    }
    if (!boss) {
      bossHudEl.classList.remove('open', 'staggered', 'parry-alert');
      document.body.classList.remove('cw-boss-active');
      _lastBossId = null;
      return;
    }
    document.body.classList.add('cw-boss-active');
    const meta = (typeof getBossDisplayMeta === 'function') ? getBossDisplayMeta(boss) : { title: (boss.def.name || boss.type).toUpperCase(), epithet: '' };
    const bossKey = (boss.uid || boss.type) + ':' + meta.title;
    if (_lastBossId !== bossKey) {
      _lastBossId = bossKey;
      bossHudParts.name.textContent = meta.title;
      bossHudParts.epithet.textContent = meta.epithet ? ('· ' + meta.epithet) : '';
    }
    const hpPct = clamp(boss.hp / Math.max(1, boss.maxHp), 0, 1) * 100;
    const posPct = boss.maxPosture > 0 ? clamp((boss.posture || 0) / boss.maxPosture, 0, 1) * 100 : 0;
    const isStag = (boss.staggerT || 0) > 0;
    const inWin = typeof isInParryWindow === 'function' && isInParryWindow(boss);
    bossHudParts.hp.textContent = Math.ceil(boss.hp).toLocaleString() + ' / ' + Math.ceil(boss.maxHp).toLocaleString();
    bossHudParts.fill.style.width = hpPct.toFixed(2) + '%';
    bossHudParts.trail.style.width = hpPct.toFixed(2) + '%';
    bossHudParts.posture.style.width = (isStag ? clamp(boss.staggerT / 4.5, 0, 1) * 100 : posPct).toFixed(1) + '%';
    bossHudParts.status.textContent = isStag
      ? ('STAGGERED · 2.5× CRIT (' + boss.staggerT.toFixed(1) + 's)')
      : (inWin ? 'PARRY NOW [F]' : ('POSTURE ' + Math.round(posPct) + '%'));
    bossHudEl.classList.add('open');
    bossHudEl.classList.toggle('staggered', isStag);
    bossHudEl.classList.toggle('parry-alert', inWin && !isStag);
  }
  function syncHudControls() {
    if (!hudBlEl) return;
    const sp = (typeof SkillTree !== 'undefined' && SkillTree) ? (SkillTree.points || 0) : -1;
    const rp = (typeof CastleResearch !== 'undefined' && CastleResearch) ? (CastleResearch.rp || 0) : -1;
    const sndOn = AU.ready && !AU.muted;
    const sig = [G.paused ? 1 : 0, G.speed || 1, AU.ready ? 1 : 0, sndOn ? 1 : 0, sp, rp].join('|');
    if (sig === hudBlSig) return;
    hudBlSig = sig;

    const pBtn = hudBlBtns.pause;
    if (pBtn) {
      pBtn.classList.toggle('on', !!G.paused);
      pBtn.title = G.paused ? 'Resume (P)' : 'Pause (P)';
      pBtn.setAttribute('aria-label', G.paused ? 'Resume' : 'Pause');
      pBtn.innerHTML = G.paused
        ? `<svg viewBox="0 0 16 16" fill="currentColor"><path d="M5 3.2L13 8l-8 4.8V3.2z"/></svg>`
        : `<svg viewBox="0 0 16 16" fill="currentColor"><rect x="4" y="3" width="3" height="10" rx="0.6"/><rect x="9" y="3" width="3" height="10" rx="0.6"/></svg>`;
    }
    const spBtn = hudBlBtns.speed;
    if (spBtn) {
      spBtn.textContent = (G.speed || 1) + 'x';
      spBtn.classList.toggle('on', (G.speed || 1) > 1);
    }
    const sBtn = hudBlBtns.sound;
    if (sBtn) {
      sBtn.classList.toggle('on', !AU.ready);
      sBtn.title = AU.ready ? (AU.muted ? 'Sound is off (M)' : 'Sound is on (M)') : 'Enable Sound';
      sBtn.setAttribute('aria-label', sBtn.title);
      sBtn.innerHTML = sndOn
        ? `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.2h2.6L9 3.4v9.2L5.6 9.8H3z" fill="currentColor"/><path d="M11.4 5.6a3.4 3.4 0 0 1 0 4.8"/><path d="M13.2 3.8a5.8 5.8 0 0 1 0 8.4"/></svg>`
        : `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.2h2.6L9 3.4v9.2L5.6 9.8H3z" fill="currentColor"/><line x1="11.2" y1="5.6" x2="14.4" y2="10.4"/><line x1="14.4" y1="5.6" x2="11.2" y2="10.4"/></svg>`;
    }
    const skBtn = hudBlBtns.skills;
    if (skBtn) {
      skBtn.style.display = sp >= 0 ? '' : 'none';
      if (sp >= 0) {
        skBtn.textContent = sp > 0 ? `Skills (${sp})` : 'Skills';
        skBtn.classList.toggle('on', sp > 0);
      }
    }
    const rBtn = hudBlBtns.research;
    if (rBtn) {
      rBtn.style.display = rp >= 0 ? '' : 'none';
      if (rp >= 0) {
        rBtn.textContent = `Research (${rp} RP)`;
        rBtn.classList.toggle('on', rp > 0);
      }
    }
  }
  function hideBuildMenu() {
    if (bmEl && bmEl.classList.contains('open')) bmEl.classList.remove('open');
    bmSig = '';
  }
  function syncBuildMenu(m, projPt) {
    if (!bmEl) initBuildPopover();
    if (!bmEl) return;
    const reg = (window.__cwRegistries && window.__cwRegistries.towers) || TOWER || {};
    const allKeys = Object.keys(reg);
    const towerKeys = [], infKeys = [], trapKeys = [];
    for (const k of allKeys) {
      if (typeof towerIsTrap === 'function' && towerIsTrap(reg[k])) trapKeys.push(k);
      else if (towerIsInfantry(reg[k])) infKeys.push(k);
      else towerKeys.push(k);
    }
    if (bmTab === 'infantry' && !infKeys.length) bmTab = towerKeys.length ? 'tower' : (trapKeys.length ? 'trap' : 'tower');
    if (bmTab === 'trap' && !trapKeys.length) bmTab = towerKeys.length ? 'tower' : (infKeys.length ? 'infantry' : 'tower');
    if (bmTab === 'tower' && !towerKeys.length) bmTab = infKeys.length ? 'infantry' : (trapKeys.length ? 'trap' : 'tower');
    const goldFloor = Math.floor(G.gold);
    const listKeys = bmTab === 'infantry' ? infKeys : bmTab === 'trap' ? trapKeys : towerKeys;
    const sig = bmTab + '|' + goldFloor + '|' + allKeys.map(k => {
      const d = reg[k] || {};
      const catTag = (typeof towerIsTrap === 'function' && towerIsTrap(d)) ? 'p' : towerIsInfantry(d) ? 'i' : 't';
      const resOk = (typeof CastleResearch === 'undefined' || !CastleResearch.isBuildingUnlocked) ? true : CastleResearch.isBuildingUnlocked(k);
      return k + ':' + (d.name || '') + ':' + towerBuildCost(k) + ':' + towerColorHex(d) + ':' + towerDescText(d) + ':' + catTag + ':' + (resOk ? '1' : '0');
    }).join(';;');
    if (!bmEl.classList.contains('open')) bmEl.classList.add('open');
    if (sig !== bmSig) {
      bmSig = sig;
      bmTabs.innerHTML = '';
      for (const [id, label, count] of [['tower', 'Towers', towerKeys.length], ['infantry', 'Infantry', infKeys.length], ['trap', 'Traps', trapKeys.length]]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cwbm-tab' + (bmTab === id ? ' active' : '');
        b.textContent = label + ' (' + count + ')';
        b.addEventListener('click', () => { bmTab = id; bmSig = ''; syncBuildMenu(U.menu, projPt); });
        bmTabs.appendChild(b);
      }
      bmBody.innerHTML = '';
      if (!listKeys.length) {
        const emp = document.createElement('div');
        emp.className = 'cwbm-empty';
        emp.textContent = 'No buildings in this category.';
        bmBody.appendChild(emp);
      } else {
        for (const kind of listKeys) {
          const d = reg[kind] || {};
          const cost = towerBuildCost(kind);
          const resOk = (typeof CastleResearch === 'undefined' || !CastleResearch.isBuildingUnlocked) ? true : CastleResearch.isBuildingUnlocked(kind);
          const can = resOk && G.gold >= cost;
          const hk = allKeys.indexOf(kind);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'cwbm-card' + (can ? '' : ' locked');
          card.dataset.kind = kind;
          if (!resOk) card.title = 'Research at Castle';
          const top = document.createElement('div');
          top.className = 'cwbm-top';
          const sw = document.createElement('span');
          sw.className = 'cwbm-swatch';
          sw.style.background = resOk ? towerColorHex(d, '#e8b04a') : '#4a4540';
          const nm = document.createElement('span');
          nm.className = 'cwbm-name';
          nm.textContent = (resOk ? '' : '🔒 ') + (d.name || kind);
          top.appendChild(sw);
          top.appendChild(nm);
          if (resOk && hk >= 0 && hk < 9 && !U.touch) {
            const kb = document.createElement('span');
            kb.className = 'cwbm-key';
            kb.textContent = '' + (hk + 1);
            top.appendChild(kb);
          }
          const cs = document.createElement('span');
          cs.className = 'cwbm-cost' + (can ? '' : ' bad');
          cs.textContent = resOk ? (cost + 'g') : 'Locked';
          top.appendChild(cs);
          const ds = document.createElement('div');
          ds.className = 'cwbm-desc';
          ds.textContent = resOk ? (towerDescText(d) || 'Custom building.') : 'Research at Castle';
          card.appendChild(top);
          card.appendChild(ds);
          if (resOk) {
            card.addEventListener('pointerenter', () => { if (U.menu && !U.menu.tower) U.menu.sel = kind; });
            card.addEventListener('pointerleave', () => { if (U.menu && U.menu.sel === kind) U.menu.sel = null; });
            card.addEventListener('click', () => { if (U.menu && U.menu.pad) doBuild(U.menu.pad, kind); });
          } else {
            card.addEventListener('click', () => {
              U.closeMenu();
              hideBuildMenu();
              if (typeof CastleSystem !== 'undefined' && CastleSystem.openResearch) CastleSystem.openResearch();
            });
          }
          bmBody.appendChild(card);
        }
      }
    }
    const dpr = R.dpr || 1, cssW = window.innerWidth || (R.dw / dpr), cssH = window.innerHeight || (R.dh / dpr);
    const mw = bmEl.offsetWidth || 276, mh = bmEl.offsetHeight || 220;
    const cx = projPt.x / dpr, cy = projPt.y / dpr;
    const left = clamp(Math.round(cx - mw / 2), 8, Math.max(8, cssW - mw - 8));
    let top = Math.round(cy - mh - 18);
    if (top < 58) top = clamp(Math.round(cy + 28), 58, Math.max(58, cssH - mh - 52));
    bmEl.style.left = left + 'px';
    bmEl.style.top = top + 'px';
    U.menuRect = { x: left * dpr, y: top * dpr, w: mw * dpr, h: mh * dpr };
  }
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  function togglePause() { G.paused = !G.paused; sfx('uiClick', CAM.x, CAM.z, .6); }
  function cycleSpeed() { G.speed = G.speed % 3 + 1; if (G.paused) G.paused = false; sfx('uiClick', CAM.x, CAM.z, .6); }
  function soundTap() { if (AU.ready && U.sndArmed) setMute(!AU.muted); }
  U.sawMonster = type => { if (G.seen[type]) return; G.seen[type] = 1; if (MON[type] && MON[type].tip && U.tips.length < 4) U.tips.push(type); };
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };
  function fixPageZoom() {
    const vv = window.visualViewport, m = document.getElementById('vp'); if (!vv || !m || Math.abs(vv.scale - 1) < .02) { U.vvN = 0; return; }
    const now = performance.now(); if (now - U.vvT < 250 || U.vvN > 12) return; U.vvT = now; U.vvN++;
    const c = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    m.setAttribute('content', c + ',shrink-to-fit=no'); setTimeout(() => { m.setAttribute('content', c); try { window.scrollTo(0, 0); } catch (e) {} resizeRenderer(); }, 40);
  }
  function setMute(b) { AU.setMuted(b); try { localStorage.setItem('cinderwatch.muted', b ? '1' : '0'); } catch (e) {} }
  function fullscreenOK() { const d = document; return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !(window.navigator.standalone); }
  function isFull() { const d = document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function toggleFull() {
    const d = document, el = d.documentElement;
    try { if (isFull()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
  }
  function buzz(p) { if (U.touch && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function inRect(r, x, y, min = 0) {
    if (!r) return false; const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2;
    return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh;
  }
  function btnAt(x, y) { const m = U.touch ? 44 : 0; for (const b of U.btns) if (inRect(b, x, y, m)) return b; for (const b of U.hud) if (inRect(b, x, y, m)) return b; return null; }
  function hudAt(x, y) { return inRect(U.menuRect, x, y, 0); }
  function callWave() { touchInput(); if (callWaveEarly()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } else sfx('uiDeny', CAM.x, CAM.z, .5); }
  function audioGesture() { if (!AU.ready) AU.unlock(); }
  function touchInput() { U.idle = 0; U.manual = true; }
  function toggleCommand() { U.setManual(!U.manual); U.idle = 0; sfx('uiClick', CAM.x, CAM.z, .8); }
  function deny() { U.deny = 1; sfx('uiDeny', CAM.x, CAM.z, .6); buzz([18, 40, 18]); }
  function doBuild(pad, kind) { touchInput(); if (buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
  function doUpgrade(t) { if (upgradeTower(t, true)) { sfx('uiClick', t.x, t.z, .8); buzz(12); U.menu = null; return true; } deny(); return false; }
  function doSell(t) { if (sellTower(t)) { U.menu = null; return true; } return false; }
  function pickKind(kind) {
    touchInput();
    if (U.menu && U.menu.pad && !U.menu.pad.tower) { doBuild(U.menu.pad, kind); return; }
    if (U.hover && !U.hover.tower) { doBuild(U.hover.pad, kind); return; }
    if (U.gp.active && U.gp.sel >= 0 && !G.B.pads[U.gp.sel].tower) { doBuild(G.B.pads[U.gp.sel], kind); return; }
    U.armed = U.armed === kind ? null : kind; U.menu = null; sfx('uiHover', CAM.x, CAM.z, .7);
  }
  function pickPad(mx, my) {
    if (!G.B || G.phase !== 'play') return null;
    const cam = R.cam; _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam); cam.getWorldDirection(_d);
    let best = null, bd = 1e9; const slop = U.touch ? clamp(24 * (R.viewW || 40) / (R.cssW || 800), 1.55, 2.3) : 1.55;
    for (const pad of G.B.pads) {
      const top = pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function pickGround(mx, my) {
    if (!G.B || !R.cam) return null;
    const cam = R.cam;
    _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam);
    cam.getWorldDirection(_d);
    if (Math.abs(_d.y) < 1e-4) return null;
    const t = -_o.y / _d.y;
    return { x: _o.x + _d.x * t, z: _o.z + _d.z * t };
  }
  function onTap(x, y, held) {
    const now = performance.now();
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (U.moveTrap && G.phase === 'play') {
      const pt = pickGround(x, y);
      if (pt && typeof TrapSystem !== 'undefined' && TrapSystem.setTarget) {
        TrapSystem.setTarget(U.moveTrap, pt.x, pt.z);
        TrapSystem.setPreview(null);
      }
      U.moveTrap = null;
      return;
    }
    if (inRect(U.menuRect, x, y, 0)) return;
    const h = pickPad(x, y);
    if (h) {
      touchInput(); U.lastTap.t = -9;
      if (!h.tower && U.armed) { doBuild(h.pad, U.armed); return; }
      if (U.menu && U.menu.pad === h.pad) { U.menu = null; return; }
      U.menu = { pad: h.pad, tower: h.tower, t: 0, focus: 0, sel: null, sellArm: false }; U.armed = null; sfx('uiHover', h.pad.x, h.pad.z, .9); buzz(6); return;
    }
    if (U.menu || U.armed) { U.menu = null; U.armed = null; U.lastTap.t = -9; return; }
    if (now - U.lastTap.t < 330 && Math.hypot(x - U.lastTap.x, y - U.lastTap.y) < 40 * (R.dpr || 1)) { U.lastTap.t = -9; if (CAM.man && CAM.mzoom > 1.3) camReset(); else camZoomTo(Math.max(1.9, (CAM.man ? CAM.mzoom : CAM.zoom) * 1.6), x, y); }
    else { U.lastTap.t = now; U.lastTap.x = x; U.lastTap.y = y; }
  }
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
  }
  function pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp || !G.B || G.phase !== 'play') return;
    const st = U.gp, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!st.prev[i], hit = i => b(i) && !was(i);
    let ax = (Math.abs(gp.axes[0]) > .5 ? Math.sign(gp.axes[0]) : 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), ay = (Math.abs(gp.axes[1]) > .5 ? Math.sign(gp.axes[1]) : 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    st.t -= dt;
    if ((ax || ay) && st.t <= 0) {
      st.t = .22; st.active = true; touchInput(); audioGesture();
      if (U.menu) { const n = U.btns.length || 1; U.menu.focus = ((U.menu.focus + (ax || ay)) % n + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
      else {
        const P = G.B.pads; if (st.sel < 0) st.sel = 0; const cur = proj(P[st.sel].x, P[st.sel].y, P[st.sel].z); let best = -1, bs = 1e9;
        P.forEach((p, i) => { if (i === st.sel) return; const q = proj(p.x, p.y, p.z), dx = q.x - cur.x, dy = q.y - cur.y, along = dx * ax + dy * ay; if (along <= 4) return; const off = Math.abs(-dx * ay + dy * ax), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; } });
        if (best >= 0) { st.sel = best; sfx('uiHover', CAM.x, CAM.z, .6); }
      }
    }
    if (!ax && !ay) st.t = 0;
    if (hit(0)) { touchInput(); audioGesture(); st.active = true; if (st.sel < 0) st.sel = 0; if (U.menu) { const bt = U.btns[U.menu.focus]; if (bt) bt.fn(); } else { const pad = G.B.pads[st.sel]; U.menu = { pad, tower: pad.tower, t: 0, focus: 0, sel: null, sellArm: false }; sfx('uiHover', pad.x, pad.z, .9); } }
    if (hit(1)) { U.closeMenu(); touchInput(); }
    if (hit(2)) { const pad = st.sel >= 0 ? G.B.pads[st.sel] : null; if (pad && pad.tower) { touchInput(); doUpgrade(pad.tower); } }
    if (hit(3) || hit(9)) callWave();
    for (let i = 0; i < 16; i++) st.prev[i] = b(i);
  }

  function update(dt) {
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', G.lives], ['coin', Math.floor(U.goldShown)], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure('General commander'), PX.measure(U.touch ? 'Tap a pad to play' : 'Click a pad to take over'), PX.measure(U.touch ? 'Tap for your Generals' : 'Click here for your Generals')) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (AU.ready && !U.ptrs.size) U.sndArmed = true;
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) U.tip = { type: U.tips.shift(), t: 0 };
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) fixPageZoom();
    pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play') U.menu = null; else if (U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play') { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    if (U.moveTrap && (!U.moveTrap.alive || G.phase !== 'play')) { U.moveTrap = null; if (typeof TrapSystem !== 'undefined') TrapSystem.setPreview(null); }
    if (U.moveTrap && typeof TrapSystem !== 'undefined' && U.inside) {
      const gp = pickGround(U.mx, U.my);
      if (gp) TrapSystem.setPreview(U.moveTrap, gp.x, gp.z);
    } else if (typeof TrapSystem !== 'undefined' && !U.moveTrap) {
      TrapSystem.setPreview(null);
    }
    const tgt = U.moveTrap ? { pad: U.moveTrap.pad, tower: U.moveTrap } : U.menu ? U.menu : (U.gp.active && U.gp.sel >= 0 && G.phase === 'play' ? { pad: G.B.pads[U.gp.sel], tower: G.B.pads[U.gp.sel].tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5);
      setRing(U.padMesh, pad.x, pad.z, 1.5, .1); U.padMesh.material.opacity = .45 + .25 * pulse;
      let range = 0; if (tgt.tower) range = tgt.tower.range; else { const kind = (U.menu && (U.menu.sel || (U.hotBtn && U.hotBtn.kind))) || U.armed || (U.menu && U.btns[U.menu.focus] && U.gp.active && U.btns[U.menu.focus].kind) || 'archer'; range = towerRange(kind, 0); }
      setRing(U.rangeMesh, pad.x, pad.z, range, .07); U.rangeMesh.material.opacity = .34;
    } else { U.padMesh.visible = false; U.rangeMesh.visible = false; }
    R.canvas.style.cursor = U.moveTrap ? 'crosshair' : U.panning ? 'grabbing' : (U.hotBtn || U.hover || U.hudHot) ? 'pointer' : 'default';
  }

  function draw() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s;
    c.clearRect(0, 0, W, H); U.btns.length = 0; let hot = null;
    if (typeof window !== 'undefined' && window.MenuSystem && typeof window.MenuSystem.isActive === 'function' && window.MenuSystem.isActive()) {
      U.hud.length = 0; U.hudHot = false; U.menuRect = null; hideBuildMenu();
      syncBossAndParryHud(true);
      return;
    }
    syncHudControls();
    syncBossAndParryHud(false);
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 28 : b.isElite ? 14 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 && !(b.posture > 0.01) ? .4 : .95;
      c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.boss ? '#c92e34' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32')); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h);
      if (b.posture !== undefined && b.posture >= 0 && (b.isElite || b.boss)) {
        const py = y + h + pix;
        const ph = Math.max(1, pix);
        c.fillStyle = COLR.dark; c.fillRect(x - pix, py, w + 2 * pix, ph + pix);
        c.fillStyle = b.staggered ? '#fff2b8' : '#e8b84a';
        if (b.posture > 0.01 || b.staggered) c.fillRect(x, py, Math.max(pix, Math.round(w * (b.staggered ? 1 : b.posture))), ph);
      }
      c.globalAlpha = 1;
    }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning;
    const dpr0 = R.dpr || 1;
    const menuRightPx = (hudMenuBtn && hudMenuBtn.offsetWidth) ? Math.round((hudMenuBtn.getBoundingClientRect().right + 8) * dpr0) : Math.round(5 * s + iL);
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const stats = [['flame', '' + G.lives, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + Math.floor(U.goldShown), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + Math.max(tw(st[1]), tw('000')) + 6 * s; wS += pad - 6 * s;
    const hS = 10 * s + pad * 2 - 2 * s, x0 = Math.max(5 * s + iL, menuRightPx), y0 = 5 * s + iT + U.insetTop;
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((hS - ih * s) / 2);
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((hS - LH) / 2) + s, st[2]); x += Math.max(tw(st[1]), tw('000')) + 6 * s;
    }
    const wn = 'Wave ' + Math.max(1, waveNumber()), callable = G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4;
    let sub, frac = -1;
    if (G.phase === 'play') { if (!G.spawning && !G.bossWave && G.nextIn > 0) { sub = callable && (tch || over(U.waveRect ? U.waveRect.x : -1, U.waveRect ? U.waveRect.y : -1, U.waveRect ? U.waveRect.w : 0, U.waveRect ? U.waveRect.h : 0)) ? (tch ? 'Tap to call · +' : 'Call now · +') + Math.round(G.nextIn * 3) : 'Next wave in ' + Math.ceil(G.nextIn); frac = 1 - G.nextIn / 6.5; } else { const n = G.mons.length + G.queue.length; sub = n + ' on the road'; } }
    else sub = G.phase === 'defeat' ? 'The fire has died' : G.phase === 'clear' ? 'Boss defeated' : 'A new pass awaits';
    const bw = PX.iconSize('banner')[0] * s, wW = Math.max(bw + 3 * s + tw(wn), tw(sub), tw('Next wave in 0'), tw('Tap to call · +00')) + pad * 2 + 4 * s, hW = LH * 2 + pad * 2 + s;
    const you = U.playerActive(), ct = you ? 'You command' : 'General commander', cs = tch ? (you ? 'Tap for your Generals' : 'Tap a pad to play') : (you ? 'Click here for your Generals' : 'Click a pad to take over');
    const ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, cW = Math.max(icw + 3 * s + tw(ct), tw(cs)) + pad * 2 + 2 * s, xc = Wr - cW - 5 * s, g3 = 3 * s;
    const xw = Math.round(W / 2 - wW / 2);
    let yc = y0, yw = y0;
    if (xc < x0 + wS + g3) yc = y0 + hS + g3;
    if (xw < x0 + wS + g3 || (yc === y0 && xw + wW > xc - g3) || yc !== y0) yw = Math.max(y0 + hS, yc + (yc === y0 || xw + wW > xc - g3 ? hW : 0)) + g3;
    const topH = Math.max(y0 + hS, yc + hW, yw + hW) - y0; R.hudTop = y0 + topH;
    const hudTopCss = Math.ceil(R.hudTop / (dpr0 || 1));
    if (hudTopCss !== _lastHudTopCss && typeof document !== 'undefined' && document.documentElement) {
      _lastHudTopCss = hudTopCss;
      document.documentElement.style.setProperty('--cw-hud-top', hudTopCss + 'px');
    }
    U.hud.length = 0; U.hudHot = false;
    const hotW = callable && over(xw, yw, wW, hW); U.waveRect = callable ? { id: 'wave', x: xw, y: yw, w: wW, h: hW, hot: hotW, fn: callWave, hud: true } : null; if (callable) U.hud.push(U.waveRect); if (hotW) U.hudHot = true;
    plate(xw, yw, wW, hW, hotW ? { bd: COLR.bdHi, bg: COLR.bg2 } : callable && tch ? { bd: '#8a6a3a' } : {});
    const tx0 = Math.round(W / 2 - (bw + 3 * s + tw(wn)) / 2);
    PX.icon(c, 'banner', tx0, yw + pad - s, s); text(wn, tx0 + bw + 3 * s, yw + pad, COLR.amber);
    text(sub, W / 2, yw + pad + LH + s, callable && (tch || hotW) ? COLR.tx : COLR.dim, { align: 'c' });
    if (frac >= 0) { c.fillStyle = '#2a2620'; c.fillRect(xw + 3 * s, yw + hW - 3 * s, wW - 6 * s, s); c.fillStyle = COLR.amber; c.fillRect(xw + 3 * s, yw + hW - 3 * s, Math.round((wW - 6 * s) * sat(frac)), s); }
    const hotC = over(xc, yc, cW, hW); U.cmdRect = { id: 'cmd', x: xc, y: yc, w: cW, h: hW, hot: hotC, fn: toggleCommand, hud: true }; U.hud.push(U.cmdRect); if (hotC) U.hudHot = true;
    plate(xc, yc, cW, hW, hotC ? { bd: COLR.bdHi, bg: COLR.bg2 } : you ? { bd: COLR.bdHi } : {});
    PX.icon(c, ic, xc + pad, yc + pad - s, s); text(ct, xc + pad + icw + 3 * s, yc + pad, you ? COLR.amber : COLR.tx); text(cs, xc + pad, yc + pad + LH + s, COLR.dim);
    const dpr = R.dpr || 1, hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB, yB = Hb - zb - 5 * s; let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on) => {
      const r = { id, x, y: yB, w, h: zb, fn, hud: true }, hot = over(x, yB, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; tipB = { x: x + w / 2, tip }; }
      plate(x, yB + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, yB + dy, hot || down); return r;
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    const corners = (x, y) => { const u = Math.round(zb / 9), q = Math.round(zb / 5), f = isFull(); c.fillStyle = COLR.tx; for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (ax ? zb - q - u : q), cy = y + (ay ? zb - q - u : q), ix = f ? (ax ? -1 : 1) : (ax ? 1 : -1), iy = f ? (ay ? -1 : 1) : (ay ? 1 : -1); c.fillRect(cx, cy, u, u); c.fillRect(cx - ix * u, cy, u, u); c.fillRect(cx, cy - iy * u, u, u); } };
    const play = G.phase === 'play' || G.phase === 'defeat', nR = (fullscreenOK() && tch ? 3 : 2), rightW = nR * zb + (nR - 1) * g3;
    let xl = (hudBlEl && hudBlEl.offsetWidth) ? Math.round((hudBlEl.getBoundingClientRect().right + 10) * dpr) : (5 * s + iL);
    U.soundRect = null;
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    if (nR === 3) { sq('full', xr, zb, toggleFull, 'Full screen', corners, false); xr -= zb + g3; }
    sq('zin', xr, zb, () => camZoomBy(1.5), 'Zoom in (+)', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), 'Zoom out (-)', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = yB - g3;
    if (CAM.man && play) {
      const lbl = 'Follow the fight', w = tw(lbl) + pad * 2, fits = xr - g3 - w >= xl, xf2 = fits ? xr - g3 - w : Wr - w - 5 * s, yf = fits ? yB + Math.round((zb - hB) / 2) : yB - g3 - hB, hotF = over(xf2, yf, w, hB);
      plate(xf2, yf, w, hB, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' }); text(lbl, xf2 + pad, yf + pad - s, COLR.tx);
      U.followRect = { id: 'follow', x: xf2, y: yf, w, h: hB, hot: hotF, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(U.followRect); if (hotF) U.hudHot = true; if (!fits) yUp = yf - g3;
    } else U.followRect = null;
    if (tipB && !tch) { const w = tw(tipB.tip) + pad * 2, x = clamp(Math.round(tipB.x - w / 2), 4 * s + iL, Wr - w - 4 * s); plate(x, yB - g3 - hB, w, hB, { bd: COLR.bdHi }); text(tipB.tip, x + pad, yB - g3 - hB + pad - s, COLR.tx); yUp = Math.min(yUp, yB - g3 - hB - g3); }
    const wrap = (str, maxW) => { const out = []; let cur2 = ''; for (const wd of str.split(' ')) { const t = cur2 ? cur2 + ' ' + wd : wd; if (cur2 && tw(t) > maxW) { out.push(cur2); cur2 = wd; } else cur2 = t; } if (cur2) out.push(cur2); return out; };
    const boxW = Wr - iL - 10 * s;
    if (G.paused) { const k = s + 1, t1 = 'Paused', w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; }
    if (U.tip && !U.menu) {
      const d = MON[U.tip.type], a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2)), head = (d.boss ? 'Boss: ' : 'New: ') + d.name, lines = wrap(d.tip, Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: d.boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    } else {
      const first = U.titleT < 16, a = tch ? sat(Math.min(U.titleT - 7.2, first ? 1 : 3 - U.moved, U.manual && !first ? 0 : 1, 62 - U.titleT)) : sat(Math.min(U.titleT - 7.2, 3 - Math.min(U.moved, U.idle > 20 ? U.moved : 0) + (U.titleT < 18 ? 8 : 0)));
      if (a > .02 && !U.menu && !G.paused) {
        const parts = tch ? ['Tap a pad to build', 'Drag to look around', 'Pinch or double-tap to zoom'] : ['Click a pad to build', '1-4 pick a tower', 'Space calls the next wave', 'Wheel zooms, drag moves the view'];
        let lines = [parts.join(' · ')]; if (tw(lines[0]) + pad * 2 > boxW) { lines = parts.length > 3 ? [parts.slice(0, 2).join(' · '), parts.slice(2).join(' · ')] : parts; if (lines.some(l => tw(l) + pad * 2 > boxW)) lines = parts; }
        let w = 0; for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * lines.length + pad * 2 - s, hx = Math.round((iL + Wr - w) / 2), hy = yUp - h;
        if (w <= boxW) { c.globalAlpha = a; plate(hx, hy, w, h); lines.forEach((l, k) => text(l, hx + w / 2, hy + pad - s + k * LH, COLR.dim, { align: 'c' })); c.globalAlpha = 1; }
      }
    }
    for (let i = U.coins.length - 1; i >= 0; i--) {
      const q = U.coins[i]; q.t += R.frameDt; const u = sat(q.t / q.T), e = u * u * (3 - 2 * u), a = 1 - e;
      const px = a * a * q.sx + 2 * a * e * q.cx + e * e * goldPos.x, py = a * a * q.sy + 2 * a * e * q.cy + e * e * goldPos.y;
      PX.icon(c, 'coin', Math.round(px - 4 * s * .75), Math.round(py - 4 * s * .75), Math.max(2, s - 1), 1);
      if (u >= 1) { U.goldShown = Math.min(G.gold, U.goldShown + q.value); U.goldBump = 1; sfx('coin', CAM.x, CAM.z, .35, rnd()); U.coins.splice(i, 1); }
    }
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else { let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(m.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(m.text) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), y0 + topH + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi }); PX.text(c, m.text, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; }
    }
    U.menuRect = null;
    if (U.menu && G.phase === 'play') {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => { const below = p.y - hP - 7 * s < y0 + topH + 2 * s && p.y + 26 * s + hP < Hb - 4 * s; return [clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s), below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(y0 + topH + 4 * s, Hb - hP - 4 * s), Hb - hP - 4 * s)]; };
      c.globalAlpha = a;
      if (!m.tower) {
        syncBuildMenu(m, p);
      } else {
        hideBuildMenu();
        const t = m.tower, d = t.def || {}, maxed = t.lvl >= 2, upc = maxed ? 0 : towerUpgradeCost(t), can = !maxed && G.gold >= upc && t.state === 'active', refund = Math.round(t.spent * clamp(modGet('economy.sellRefund', .6), .3, 1)), L1 = t.lvl + 1;
        const isInf = t.kind === 'guard' || towerIsInfantry(d);
        const isTrap = typeof towerIsTrap === 'function' && towerIsTrap(d);
        const ul = maxed ? 'Max level' : 'Upgrade ' + upc, sl = m.sellArm ? 'Confirm +' + refund : 'Sell +' + refund, iw9 = 9 * s, bw3 = Math.max(tw(ul), tw(sl), tw('Confirm +' + refund)) + iw9 + 11 * s, bh = (tch ? 24 : 15) * s, by0 = Math.round((bh - LH) / 2);
        const unitStat = lv => {
          const cnt = towerTierVal(d.n, lv, 2), ut = d.unitType || 'guard';
          if (ut === 'pikeman') return cnt + ' pikemen · ' + Math.round(towerTierVal(d.hp, lv, 92)) + ' HP · ' + towerTierVal(d.armorBonus, lv, 1.75).toFixed(2) + 'x armor';
          if (ut === 'musketeer') return cnt + ' musketeers · ' + Math.round(towerDmg(t.kind, lv)) + ' dmg · R' + towerRange(t.kind, lv).toFixed(1);
          if (ut === 'sapper') return cnt + (cnt === 1 ? ' sapper' : ' sappers') + ' · ' + Math.round(towerDmg(t.kind, lv)) + ' blast · ' + towerTierVal(d.splash, lv, 2.2).toFixed(1) + 'm';
          if (ut === 'falcon') return cnt + ' falcons · ' + Math.round(towerDmg(t.kind, lv)) + ' dmg · R' + towerRange(t.kind, lv).toFixed(1);
          return cnt + ' footmen · ' + Math.round(modGet('tower.guard.hp', towerTierVal(d.hp, lv, 60))) + ' health';
        };
        const trapStat = lv => {
          const dm = Math.round(typeof TrapSystem !== 'undefined' ? TrapSystem.trapDmg(t.kind, lv) : towerTierVal(d.dmg, lv, 20));
          const cd = (typeof TrapSystem !== 'undefined' ? TrapSystem.trapCd(t.kind, lv) : towerTierVal(d.rate, lv, 5)).toFixed(1);
          if (d.trapType === 'trench') return 'Cap ' + towerTierVal(d.capacity, lv, 3) + ' · Trample ' + dm + ' · Slow 35%';
          if (d.trapType === 'barricade') return 'HP ' + Math.round(towerTierVal(d.hp, lv, 180)) + ' · Thorns ' + dm + ' · Cd ' + cd + 's';
          if (d.trapType === 'tar') return 'Slow 45% · Burn ' + dm + ' dps · Oil';
          if (d.trapType === 'springboard') return 'Fling ' + towerTierVal(d.knockback, lv, 3.6).toFixed(1) + 'm · Stun ' + towerTierVal(d.stun, lv, 1.1).toFixed(1) + 's';
          if (d.trapType === 'sawblade') return 'Saw ' + dm + ' dps · Shred ' + Math.round(towerTierVal(d.shred, lv, .25) * 100) + '%';
          if (d.trapType === 'caltrop') return 'Bleed ' + dm + ' · Charges ' + (typeof TrapSystem !== 'undefined' ? TrapSystem.trapDurability(t.kind, lv, 14) : towerTierVal(d.durability, lv, 14));
          if (d.trapType === 'powder_keg') return towerTierVal(d.count, lv, 2) + ' mines · ' + dm + ' blast · ' + towerTierVal(d.stun, lv, .75).toFixed(2) + 's stun';
          if (d.trapType === 'iron_snare') return 'Root ' + towerTierVal(d.rootDur, lv, 2.6).toFixed(1) + 's · +30% vuln · ' + dm + ' dmg';
          if (d.trapType === 'arc_pylon') return 'Shock ' + dm + ' · Chain ' + towerTierVal(d.jumps, lv, 3) + ' · Cd ' + cd + 's';
          if (d.trapType === 'bramble') return 'Slow ' + Math.round(towerTierVal(d.slow, lv, .4) * 100) + '% · Poison ' + dm + ' dps · Kill heal';
          return 'Log ' + dm + ' dmg · Dur ' + towerTierVal(d.durability, lv, 4) + ' · Cd ' + cd + 's';
        };
        const st = isTrap ? trapStat(t.lvl) : isInf ? unitStat(t.lvl) : 'Range ' + towerRange(t.kind, t.lvl).toFixed(1) + ' · Damage ' + Math.round(towerDmg(t.kind, t.lvl));
        const nx = maxed ? t.kills + ' kills' : (isTrap ? 'Next: ' + trapStat(L1) : isInf ? 'Next: ' + unitStat(L1) : 'Next: range ' + towerRange(t.kind, L1).toFixed(1) + ' · damage ' + Math.round(towerDmg(t.kind, L1)));
        const nm = d.name || t.kind;
        const nBtns = isTrap ? 3 : 2;
        const mvLabel = 'Move Trap';
        const colW = isTrap ? Math.max(bw3, tw(mvLabel) + 12 * s) : bw3;
        const wP = Math.max(colW * nBtns + 3 * s * (nBtns - 1), tw(nm) + 26 * s, tw(st), tw(nx)) + mp * 2, hP = mp * 2 + LH * 3 + 6 * s + bh, [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(nm, px + mp, py + mp - s, COLR.amber);
        for (let i = 0; i < 3; i++) PX.icon(c, i <= t.lvl ? 'star' : 'starEmpty', px + wP - mp - (3 - i) * 6 * s, py + mp, s);
        text(st, px + mp, py + mp + LH + s, COLR.tx); text(nx, px + mp, py + mp + LH * 2 + 2 * s, maxed ? COLR.dim : COLR.ok);
        const by = py + mp + LH * 3 + 6 * s, bwf = Math.floor((wP - mp * 2 - 3 * s * (nBtns - 1)) / nBtns);
        let r = button(px + mp, by, bwf, bh, 'up', can, () => doUpgrade(t), null, false);
        PX.icon(c, 'upgrade', px + mp + 4 * s, by + by0 + r.dy, s, can ? 1 : .4); text(ul, px + mp + 4 * s + iw9 + 3 * s, by + by0 + r.dy, can ? COLR.tx : (maxed ? COLR.dim : COLR.red));
        if (isTrap) {
          const mx = px + mp + bwf + 3 * s;
          r = button(mx, by, bwf, bh, 'moveTrap', t.state === 'active', () => { U.moveTrap = t; U.menu = null; sfx('uiClick', t.x, t.z, .85); }, null, U.moveTrap === t);
          text(mvLabel, mx + Math.round((bwf - tw(mvLabel)) / 2), by + by0 + r.dy, COLR.amber);
          const sx = mx + bwf + 3 * s;
          r = button(sx, by, bwf, bh, 'sell', true, () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } }, null, m.sellArm);
          PX.icon(c, 'sell', sx + 4 * s, by + by0 + r.dy, s); text(sl, sx + 4 * s + iw9 + 3 * s, by + by0 + r.dy, m.sellArm ? COLR.ember : COLR.tx);
        } else {
          r = button(px + mp + bwf + 3 * s, by, bwf, bh, 'sell', true, () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } }, null, m.sellArm);
          PX.icon(c, 'sell', px + mp + bwf + 7 * s, by + by0 + r.dy, s); text(sl, px + mp + bwf + 7 * s + iw9 + 3 * s, by + by0 + r.dy, m.sellArm ? COLR.ember : COLR.tx);
        }
      }
      c.globalAlpha = 1;
    } else {
      hideBuildMenu();
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (U.moveTrap && mouse && G.phase === 'play') { const l = 'Click road to place trap (Esc cancels)', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.amber); }
    if (U.armed && TOWER[U.armed] && mouse && G.phase === 'play') { const l = (TOWER[U.armed].name || U.armed) + ': click a pad', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (U.titleT < 7 && !U.menu) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const sc = s * 2, t1 = 'HOLDFAST', full = G.B.bio.name + ' · Stand against the Ashen Horde.', t2 = tw(full) + pad * 4 > Wr - iL - 6 * s ? [G.B.bio.name, 'Stand against', 'the Ashen Horde.'] : [full]; if (G.best > 5) t2.push('Best run: wave ' + G.best);
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = Hb - h - 12 * s - zb;
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k === 0 && t2.length > 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (HASH.fps) { text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark }); }
  }
  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();
