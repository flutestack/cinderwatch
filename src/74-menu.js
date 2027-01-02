
// Cinematic Three.js Intro, Seamless Indie Main Menu Overlay, How-To-Play Modal & Live Art Style Skin Bar
// Loaded after 72-ui.js and before 75-devpanel.js.

const MenuSystem = (() => {
  const DIFF_STORAGE_KEY = 'cinderwatch.difficulty.v1';
  const DIFFICULTIES = [
    {
      id: 'standard',
      label: 'Standard',
      desc: 'Balanced wave scaling and steady gold income. AI assists until you take over.',
      hpMul: 1.0,
      budgetMul: 1.0,
      adaptive: false,
      startGoldMul: 1.0,
    },
    {
      id: 'adaptive',
      label: 'Adaptive',
      desc: 'Dynamic enemy pressure responds to clean clears, leaks, and beacon health.',
      hpMul: 1.05,
      budgetMul: 1.05,
      adaptive: true,
      startGoldMul: 1.0,
    },
    {
      id: 'brutal',
      label: 'Brutal Warlord',
      desc: '+45% enemy health, +25% larger waves, and relentless siege pressure.',
      hpMul: 1.45,
      budgetMul: 1.25,
      adaptive: true,
      startGoldMul: 0.92,
    },
  ];

  const INTRO_DUR = 4.5;
  const TRANS_DUR = 1.15;
  const GAME_YAW = PI / 4;
  const GAME_ELEV = 38 * PI / 180;

  const S = {
    initialized: false,
    mode: 'playing', // 'intro' | 'menu' | 'transition' | 'playing'
    hasStarted: false,
    introT: 0,
    orbitYaw: PI * 0.42,
    emberAcc: 0,
    transT: 0,
    transFrom: null,
    difficulty: 'standard',
    activeStyleId: 'ashen',
    howtoOpen: false,
    reducedMotion: false,
    // DOM refs
    rootEl: null,
    introEl: null,
    panelEl: null,
    skinBarEl: null,
    skinBtns: {},
    diffBtns: {},
    diffDescEl: null,
    playBtn: null,
    playLabelEl: null,
    restartBtn: null,
    howtoEl: null,
    styleNameEl: null,
  };

  function getDiffConfig(id) {
    const key = id || S.difficulty || (typeof G !== 'undefined' && G.difficulty) || 'standard';
    return DIFFICULTIES.find(d => d.id === key) || DIFFICULTIES[0];
  }

  function setDifficulty(id, persist = true) {
    const cfg = getDiffConfig(id);
    S.difficulty = cfg.id;
    if (typeof G !== 'undefined') G.difficulty = cfg.id;
    if (persist) {
      try { localStorage.setItem(DIFF_STORAGE_KEY, cfg.id); } catch (e) {}
    }
    for (const k of Object.keys(S.diffBtns)) {
      const btn = S.diffBtns[k];
      if (!btn) continue;
      const on = k === cfg.id;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (S.diffDescEl) S.diffDescEl.textContent = cfg.desc;
  }

  function easeInOutCubic(t) {
    const u = sat(t);
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    const u = sat(t);
    return 1 - Math.pow(1 - u, 3);
  }

  function shortestAngleDelta(from, to) {
    return ((to - from + PI) % TAU + TAU) % TAU - PI;
  }

  function syncBodyState() {
    if (typeof document === 'undefined' || !document.body) return;
    const active = S.mode === 'intro' || S.mode === 'menu';
    document.body.classList.toggle('cw-menu-active', active);
    if (S.rootEl) {
      S.rootEl.dataset.mode = S.mode;
      S.rootEl.classList.toggle('is-intro', S.mode === 'intro');
      S.rootEl.classList.toggle('is-menu', S.mode === 'menu');
      S.rootEl.classList.toggle('is-transition', S.mode === 'transition');
      S.rootEl.classList.toggle('is-playing', S.mode === 'playing');
    }
    if (S.playLabelEl) {
      S.playLabelEl.textContent = S.hasStarted ? 'Resume Campaign' : 'Play Campaign';
    } else if (S.playBtn) {
      S.playBtn.textContent = S.hasStarted ? 'Resume Campaign' : 'Play Campaign';
    }
    if (S.restartBtn) {
      S.restartBtn.style.display = S.hasStarted ? '' : 'none';
    }
  }

  function syncActiveStyleUI(styleId) {
    const styles = window.__cwArtStyles || {};
    const obj = styles[styleId] || styles.ashen;
    S.activeStyleId = obj ? obj.id : String(styleId || 'ashen');
    for (const k of Object.keys(S.skinBtns)) {
      const btn = S.skinBtns[k];
      if (!btn) continue;
      const on = k === S.activeStyleId;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (S.styleNameEl && obj) {
      S.styleNameEl.textContent = `${obj.name} · ${obj.desc}`;
    }
  }

  function selectArtStyle(styleId, opts) {
    if (window.__cw && typeof window.__cw.applyArtStyle === 'function') {
      window.__cw.applyArtStyle(styleId, opts);
    } else if (typeof applyArtStyle === 'function') {
      applyArtStyle(styleId, opts);
    }
    syncActiveStyleUI(styleId);
  }

  function ensureDOM() {
    if (S.rootEl || typeof document === 'undefined' || !document.head || !document.body) return;

    const style = document.createElement('style');
    style.textContent = `
#cw-menu-root, #cw-menu-root *, #cw-howto-modal, #cw-howto-modal * {
  box-sizing: border-box;
}
#cw-menu-root {
  position: fixed;
  inset: 0;
  z-index: 9500;
  pointer-events: none;
  opacity: 1;
  transition: opacity 0.65s cubic-bezier(0.16, 1, 0.3, 1);
  font-family: var(--ui-font-body, 'Plus Jakarta Sans', system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
  color: var(--ui-text, #f3ead8);
}
#cw-menu-root.is-playing {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
#cw-menu-root.is-transition {
  opacity: 0;
  pointer-events: none;
}

/* Seamless Left-Edge Dark Vignette Gradient (no boxed panel over the 3D diorama) */
.cwm-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(4, 5, 10, 0.90) 0%, rgba(5, 7, 13, 0.74) 24%, rgba(6, 8, 15, 0.34) 44%, rgba(6, 8, 15, 0.0) 68%),
    linear-gradient(0deg, rgba(3, 4, 9, 0.76) 0%, rgba(3, 4, 9, 0.16) 18%, rgba(3, 4, 9, 0.0) 34%),
    radial-gradient(ellipse at 72% 46%, rgba(8, 10, 16, 0.0) 20%, rgba(3, 4, 9, 0.44) 100%);
  opacity: 1;
  transition: opacity 0.75s ease;
}
#cw-menu-root.is-intro .cwm-scrim {
  background:
    radial-gradient(ellipse at 50% 48%, rgba(8, 10, 16, 0.04) 0%, rgba(4, 5, 10, 0.58) 78%, rgba(2, 3, 7, 0.88) 100%);
}

/* Centered Cinematic Intro Title */
.cwm-intro {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
  pointer-events: auto;
  cursor: pointer;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.55s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.55s;
}
#cw-menu-root.is-intro .cwm-intro {
  opacity: 1;
  visibility: visible;
}
.cwm-intro-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  transform: translateY(12px);
  opacity: 0;
  transition: opacity 0.95s cubic-bezier(0.16, 1, 0.3, 1), transform 1.15s cubic-bezier(0.16, 1, 0.3, 1);
}
.cwm-intro-inner.show {
  opacity: 1;
  transform: translateY(0);
}
.cwm-title-hero {
  margin: 0;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: clamp(2.6rem, 6.4vw, 5.1rem);
  font-weight: 700;
  letter-spacing: 0.24em;
  line-height: 1.04;
  color: var(--ui-text, #f3ead8);
  text-shadow:
    0 2px 28px var(--cw-accent-glow, rgba(232, 176, 74, 0.34)),
    0 0 64px var(--cw-accent-glow, rgba(232, 176, 74, 0.34)),
    0 6px 22px rgba(0, 0, 0, 0.9);
  padding-left: 0.24em;
}
.cwm-engraved-rule {
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(290px, 60vw);
}
.cwm-engraved-rule::before,
.cwm-engraved-rule::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--ui-accent, #e8b04a), transparent);
  opacity: 0.78;
}
.cwm-engraved-rule.left::before {
  flex: 0 0 18px;
  background: linear-gradient(90deg, var(--ui-accent, #e8b04a), var(--ui-accent, #e8b04a));
}
.cwm-engraved-rule.left::after {
  background: linear-gradient(90deg, var(--ui-accent, #e8b04a), rgba(255, 240, 214, 0.12) 65%, transparent);
}
.cwm-rule-gem {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  background: var(--ui-accent, #e8b04a);
  box-shadow: 0 0 10px var(--cw-accent-glow, rgba(232, 176, 74, 0.45));
  flex-shrink: 0;
}
.cwm-subtitle-hero {
  margin: 0;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: clamp(0.78rem, 1.3vw, 1.02rem);
  font-weight: 600;
  letter-spacing: 0.4em;
  color: var(--ui-accent, #e8b04a);
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.9);
  padding-left: 0.4em;
}
.cwm-skip-hint {
  position: absolute;
  bottom: 34px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: rgba(240, 232, 216, 0.72);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.92);
  white-space: nowrap;
}

/* Seamless Left-Anchored Indie Menu Column (Unboxed over Vignette) */
.cwm-panel {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 84px;
  width: 440px;
  max-width: calc(100vw - 24px);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 28px;
  padding: 44px 36px 28px 54px;
  background: transparent;
  border: none;
  box-shadow: none;
  pointer-events: auto;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--ui-border, rgba(232, 176, 74, 0.34)) transparent;
  opacity: 0;
  transform: translateX(-26px);
  visibility: hidden;
  transition: opacity 0.52s cubic-bezier(0.16, 1, 0.3, 1), transform 0.52s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.52s;
}
#cw-menu-root.is-menu .cwm-panel {
  opacity: 1;
  transform: translateX(0);
  visibility: visible;
}
.cwm-brand {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cwm-brand-title {
  margin: 0;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: clamp(2.15rem, 3.2vw, 2.85rem);
  font-weight: 700;
  letter-spacing: 0.2em;
  line-height: 1.04;
  color: var(--ui-text, #f3ead8);
  text-shadow:
    0 2px 26px var(--cw-accent-glow, rgba(232, 176, 74, 0.36)),
    0 0 46px var(--ui-accent-soft, rgba(232, 176, 74, 0.16)),
    0 4px 16px rgba(0, 0, 0, 0.88);
}
.cwm-brand-divider {
  width: 100%;
  max-width: 310px;
}
.cwm-brand-sub {
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.36em;
  color: var(--ui-accent, #e8b04a);
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.85);
}

/* Sleek Borderless Left-Accented Menu Navigation Items */
.cwm-nav {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.cwm-nav-item {
  position: relative;
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  min-height: 44px;
  padding: 8px 20px 8px 14px;
  margin-left: -14px;
  border: 0;
  background: transparent;
  color: rgba(243, 234, 216, 0.84);
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), color 0.18s ease, text-shadow 0.2s ease, background 0.2s ease;
}
.cwm-nav-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 22%;
  bottom: 22%;
  width: 2px;
  background: var(--ui-accent, #e8b04a);
  opacity: 0;
  transform: scaleY(0.35);
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 0 12px var(--cw-accent-glow, rgba(232, 176, 74, 0.45));
}
.cwm-nav-gem {
  width: 7px;
  height: 7px;
  transform: rotate(45deg) scale(0.72);
  border: 1px solid rgba(243, 234, 216, 0.42);
  background: transparent;
  flex-shrink: 0;
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background 0.18s ease, border-color 0.18s ease, box-shadow 0.2s ease;
}
.cwm-nav-item:hover,
.cwm-nav-item:focus-visible {
  transform: translateX(9px);
  color: #ffffff;
  text-shadow: 0 0 18px var(--cw-accent-glow, rgba(232, 176, 74, 0.42));
  background: linear-gradient(90deg, var(--ui-accent-soft, rgba(232, 176, 74, 0.16)), transparent 88%);
  outline: none;
}
.cwm-nav-item:hover::before,
.cwm-nav-item:focus-visible::before {
  opacity: 1;
  transform: scaleY(1);
}
.cwm-nav-item:hover .cwm-nav-gem,
.cwm-nav-item:focus-visible .cwm-nav-gem {
  transform: rotate(45deg) scale(1.12);
  border-color: var(--ui-accent, #e8b04a);
  background: var(--ui-accent, #e8b04a);
  box-shadow: 0 0 12px var(--ui-accent, #e8b04a), 0 0 22px var(--cw-accent-glow, rgba(232, 176, 74, 0.55));
}
.cwm-nav-item:active {
  transform: translateX(11px);
}

/* Primary Play CTA emphasis + subtle animated sheen on hover */
.cwm-nav-item.primary {
  min-height: 50px;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--ui-accent, #e8b04a);
  text-shadow: 0 2px 20px var(--cw-accent-glow, rgba(232, 176, 74, 0.4));
}
.cwm-nav-item.primary::before {
  opacity: 0.72;
  transform: scaleY(0.75);
}
.cwm-nav-item.primary .cwm-nav-gem {
  width: 8px;
  height: 8px;
  border-color: var(--ui-accent, #e8b04a);
  background: var(--ui-accent, #e8b04a);
  box-shadow: 0 0 10px var(--cw-accent-glow, rgba(232, 176, 74, 0.5));
  transform: rotate(45deg) scale(0.95);
}
.cwm-nav-item.primary:hover,
.cwm-nav-item.primary:focus-visible {
  color: #fffaf0;
}
.cwm-nav-sep {
  width: 160px;
  height: 1px;
  margin: 6px 0;
  background: linear-gradient(90deg, var(--ui-border, rgba(232, 176, 74, 0.34)), transparent);
}
.cwm-nav-item.subtle {
  min-height: 38px;
  font-family: var(--ui-font-body, 'Plus Jakarta Sans', sans-serif);
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: none;
  color: var(--ui-muted, #a79d8a);
}
.cwm-nav-item.subtle:hover {
  color: var(--ui-text, #f3ead8);
}

/* Understated Difficulty Selector Block */
.cwm-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 344px;
}
.cwm-block-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--ui-muted, #a79d8a);
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.cwm-diff-seg {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 4px;
  background: var(--ui-bg, rgba(9, 11, 17, 0.78));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  clip-path: var(--ui-chamfer-xs, polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px));
}
.cwm-diff-btn {
  appearance: none;
  height: 34px;
  padding: 0 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ui-muted, #a79d8a);
  font-family: var(--ui-font-body, 'Plus Jakarta Sans', sans-serif);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.cwm-diff-btn:hover {
  color: var(--ui-text, #f3ead8);
  background: rgba(255, 255, 255, 0.05);
}
.cwm-diff-btn.active {
  background: var(--ui-accent-soft, rgba(232, 176, 74, 0.16));
  border-color: var(--ui-accent, #e8b04a);
  color: var(--ui-accent, #e8b04a);
}
.cwm-diff-btn:focus-visible,
.cwm-skin-btn:focus-visible {
  outline: 2px solid var(--ui-accent, #e8b04a);
  outline-offset: 2px;
}
.cwm-diff-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--ui-muted, #a79d8a);
  min-height: 34px;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.85);
}
.cwm-style-caption {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--ui-muted, #a79d8a);
  letter-spacing: 0.02em;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.9);
}

/* Bottom Live Art Style Skin Bar — Refined Translucent Chips */
.cwm-skin-dock {
  position: absolute;
  left: 54px;
  right: 36px;
  bottom: 22px;
  display: flex;
  align-items: center;
  gap: 10px;
  pointer-events: auto;
  overflow-x: auto;
  padding: 4px 2px;
  scrollbar-width: thin;
  scrollbar-color: var(--ui-border, rgba(232, 176, 74, 0.34)) transparent;
  opacity: 0;
  transform: translateY(16px);
  visibility: hidden;
  transition: opacity 0.48s cubic-bezier(0.16, 1, 0.3, 1) 0.06s, transform 0.48s cubic-bezier(0.16, 1, 0.3, 1) 0.06s, visibility 0.48s;
}
#cw-menu-root.is-menu .cwm-skin-dock {
  opacity: 1;
  transform: translateY(0);
  visibility: visible;
}
.cwm-skin-label {
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ui-muted, #a79d8a);
  white-space: nowrap;
  flex-shrink: 0;
  padding-right: 10px;
  border-right: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.85);
}
.cwm-skin-list {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1;
  min-width: 0;
}
.cwm-skin-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 13px;
  border: 1px solid rgba(255, 244, 224, 0.14);
  background: var(--ui-bg, rgba(9, 11, 17, 0.72));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  clip-path: var(--ui-chamfer-xs, polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px));
  color: rgba(240, 232, 216, 0.84);
  font-family: var(--ui-font-body, 'Plus Jakarta Sans', sans-serif);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), inset 0 0 0 1px rgba(255, 246, 224, 0.04);
  transition: transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), background 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.18s ease;
}
.cwm-skin-btn:hover {
  background: var(--ui-surface, rgba(18, 21, 31, 0.86));
  border-color: var(--ui-border, rgba(232, 176, 74, 0.42));
  color: #ffffff;
  transform: translateY(-2px);
}
.cwm-skin-btn.active {
  background: linear-gradient(180deg, var(--ui-accent-soft, rgba(232, 176, 74, 0.18)), var(--ui-surface, rgba(18, 21, 31, 0.88)));
  border-color: var(--ui-accent, #e8b04a);
  color: #ffffff;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.55), 0 0 18px var(--ui-accent-soft, rgba(232, 176, 74, 0.24));
}
.cwm-swatch-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.35), 0 0 8px currentColor;
}

/* How To Play Modal (inherits chamfered frosted dark glass from 71-ui-theme.js) */
#cw-howto-modal {
  position: fixed;
  inset: 0;
  z-index: 9800;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(3, 4, 9, 0.72);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  pointer-events: auto;
  font-family: var(--ui-font-body, 'Plus Jakarta Sans', sans-serif);
  color: var(--ui-text, #f3ead8);
}
#cw-howto-modal.open {
  display: flex;
}
.cwm-modal-card {
  position: relative;
  width: min(780px, 95vw);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.cwm-modal-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 24px;
  border-bottom: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent), var(--ui-surface, rgba(18, 21, 31, 0.88));
}
.cwm-modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}
.cwm-modal-emblem {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-accent, #e8b04a);
  background: linear-gradient(180deg, var(--ui-accent-soft, rgba(232, 176, 74, 0.16)), rgba(8, 10, 16, 0.72));
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.38));
  clip-path: var(--ui-chamfer-xs, polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px));
  flex-shrink: 0;
}
.cwm-modal-hdr h2 {
  margin: 0;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ui-accent, #e8b04a);
  line-height: 1.15;
}
.cwm-modal-sub {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ui-muted, #a79d8a);
}
.cwm-modal-close {
  appearance: none;
  padding: 7px 15px;
  clip-path: var(--ui-chamfer-xs, polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px));
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  background: var(--ui-bg, rgba(9, 11, 17, 0.78));
  color: var(--ui-text, #f3ead8);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.cwm-modal-close:hover {
  border-color: var(--ui-accent, #e8b04a);
  background: var(--ui-accent-soft, rgba(232, 176, 74, 0.16));
  color: #ffffff;
}
.cwm-modal-body {
  padding: 20px 24px 24px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
  gap: 14px;
}
.cwm-guide-sec {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 15px 16px 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), rgba(0, 0, 0, 0.18)), var(--ui-surface, rgba(16, 19, 28, 0.88));
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.3));
  clip-path: var(--ui-chamfer-sm, polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px));
  box-shadow: inset 0 1px 0 rgba(255, 248, 232, 0.06), inset 0 0 0 1px rgba(255, 248, 232, 0.025);
}
.cwm-guide-hdr {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ui-border, rgba(232, 176, 74, 0.24));
}
.cwm-guide-ico {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-accent, #e8b04a);
  background: rgba(6, 8, 13, 0.65);
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.32));
  clip-path: var(--ui-chamfer-xs, polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px));
  flex-shrink: 0;
}
.cwm-guide-sec h3 {
  margin: 0;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ui-text, #f3ead8);
}
.cwm-guide-sec p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.56;
  color: var(--ui-muted, #a79d8a);
}
.cwm-guide-sec strong {
  color: var(--ui-text, #f3ead8);
  font-weight: 600;
}
.cwm-kbd-grid {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.cwm-kbd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: var(--ui-muted, #a79d8a);
}
.cwm-kbd-keys {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.cwm-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  padding: 2px 7px 3px;
  border-radius: 4px;
  background: linear-gradient(180deg, rgba(38, 43, 60, 0.96), rgba(17, 20, 30, 0.98));
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.36));
  border-bottom: 2px solid rgba(0, 0, 0, 0.85);
  box-shadow: inset 0 1px 0 rgba(255, 250, 238, 0.14), 0 1px 3px rgba(0, 0, 0, 0.55);
  color: var(--ui-accent, #e8b04a);
  font: 700 10.5px/1.2 var(--ui-font-body, 'Plus Jakarta Sans', sans-serif);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 720px) {
  .cwm-panel {
    width: auto;
    right: 0;
    padding: 26px 22px 18px 24px;
    justify-content: flex-start;
    gap: 20px;
  }
  .cwm-skin-dock {
    left: 16px;
    right: 16px;
    bottom: 14px;
  }
}
`;
    document.head.appendChild(style);

    // Root container
    const root = document.createElement('div');
    root.id = 'cw-menu-root';
    root.innerHTML = `
      <div class="cwm-scrim"></div>
      <div class="cwm-intro" data-cwm-intro="1" role="button" tabindex="0" aria-label="Skip intro">
        <div class="cwm-intro-inner" data-cwm-intro-inner="1">
          <h1 class="cwm-title-hero">HOLDFAST</h1>
          <div class="cwm-engraved-rule"><span class="cwm-rule-gem"></span></div>
          <p class="cwm-subtitle-hero">STAND AGAINST THE ASHEN HORDE</p>
        </div>
        <div class="cwm-skip-hint">Click or press Space to skip</div>
      </div>
      <aside class="cwm-panel" aria-label="Main Menu">
        <div class="cwm-brand">
          <h1 class="cwm-brand-title">HOLDFAST</h1>
          <div class="cwm-engraved-rule left cwm-brand-divider"><span class="cwm-rule-gem"></span></div>
          <div class="cwm-brand-sub">STAND AGAINST THE ASHEN HORDE</div>
        </div>
        <nav class="cwm-nav" aria-label="Campaign Navigation">
          <button type="button" class="cwm-nav-item primary cw-sheen-btn" data-cwm-play="1">
            <span class="cwm-nav-gem" aria-hidden="true"></span>
            <span data-cwm-play-label="1">Play Campaign</span>
          </button>
          <button type="button" class="cwm-nav-item" data-cwm-restart="1" style="display:none">
            <span class="cwm-nav-gem" aria-hidden="true"></span>
            <span>Restart Campaign</span>
          </button>
          <button type="button" class="cwm-nav-item" data-cwm-howto="1">
            <span class="cwm-nav-gem" aria-hidden="true"></span>
            <span>How to Play &amp; Win</span>
          </button>
          <div class="cwm-nav-sep" aria-hidden="true"></div>
          <button type="button" class="cwm-nav-item subtle" data-cwm-ld="1">
            <span class="cwm-nav-gem" aria-hidden="true"></span>
            <span>Level Designer</span>
          </button>
          <button type="button" class="cwm-nav-item subtle" data-cwm-em="1">
            <span class="cwm-nav-gem" aria-hidden="true"></span>
            <span>Enemy Maker</span>
          </button>
        </nav>
        <div class="cwm-block">
          <div class="cwm-block-label">Difficulty</div>
          <div class="cwm-diff-seg" data-cwm-diff="1"></div>
          <p class="cwm-diff-desc" data-cwm-diff-desc="1"></p>
        </div>
        <div class="cwm-style-caption" data-cwm-style-name="1">Ashen Pass · Moonlit slate & warm beacon embers</div>
      </aside>
      <div class="cwm-skin-dock" role="region" aria-label="Art Style Selector">
        <span class="cwm-skin-label">Art Style</span>
        <div class="cwm-skin-list" data-cwm-skins="1"></div>
      </div>
    `;
    document.body.appendChild(root);

    S.rootEl = root;
    S.introEl = root.querySelector('[data-cwm-intro]');
    S.panelEl = root.querySelector('.cwm-panel');
    S.skinBarEl = root.querySelector('[data-cwm-skins]');
    S.diffDescEl = root.querySelector('[data-cwm-diff-desc]');
    S.playBtn = root.querySelector('[data-cwm-play]');
    S.playLabelEl = root.querySelector('[data-cwm-play-label]');
    S.restartBtn = root.querySelector('[data-cwm-restart]');
    S.styleNameEl = root.querySelector('[data-cwm-style-name]');

    // Populate difficulty buttons
    const diffHost = root.querySelector('[data-cwm-diff]');
    for (const d of DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cwm-diff-btn';
      btn.textContent = d.label;
      btn.dataset.diff = d.id;
      btn.addEventListener('click', () => setDifficulty(d.id, true));
      diffHost.appendChild(btn);
      S.diffBtns[d.id] = btn;
    }

    // Populate 10 Art Style skin buttons from window.__cwArtStyles
    const styles = window.__cwArtStyles || {};
    const order = (Array.isArray(window.__cwArtStyleOrder) && window.__cwArtStyleOrder.length)
      ? window.__cwArtStyleOrder
      : Object.keys(styles);
    for (const id of order) {
      const st = styles[id];
      if (!st) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cwm-skin-btn';
      btn.dataset.styleId = st.id;
      btn.title = st.desc || st.name;
      const sw = st.swatch || st.accent || '#e8b04a';
      btn.innerHTML = `<span class="cwm-swatch-dot" style="background:${sw};color:${sw}"></span><span>${st.name}</span>`;
      btn.addEventListener('click', () => selectArtStyle(st.id, { instant: false, persist: true }));
      S.skinBarEl.appendChild(btn);
      S.skinBtns[st.id] = btn;
    }

    // How to Play & Win modal
    const ico = (name, sz) => (window.__cwIcons && typeof window.__cwIcons.get === 'function')
      ? window.__cwIcons.get(name, sz || 18)
      : '';
    const modal = document.createElement('div');
    modal.id = 'cw-howto-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'How to Play and Win Holdfast');
    modal.innerHTML = `
      <div class="cwm-modal-card">
        <div class="cwm-modal-hdr">
          <div class="cwm-modal-title-wrap">
            <span class="cwm-modal-emblem" aria-hidden="true">${ico('trophy', 19)}</span>
            <div>
              <h2>How to Play &amp; Win</h2>
              <div class="cwm-modal-sub">Holdfast Field Guide</div>
            </div>
          </div>
          <button type="button" class="cwm-modal-close" data-cwm-howto-close="1">Close</button>
        </div>
        <div class="cwm-modal-body">
          <div class="cwm-guide-sec">
            <div class="cwm-guide-hdr">
              <span class="cwm-guide-ico" aria-hidden="true">${ico('shield', 16)}</span>
              <h3>Defend the Holdfast</h3>
            </div>
            <p>Click any glowing build pad along the pass to raise <strong>Towers</strong>, <strong>Infantry Garrisons</strong>, or <strong>Road Traps</strong>. Position road hazards and chokepoints so raiders never breach the Castle Beacon.</p>
          </div>
          <div class="cwm-guide-sec">
            <div class="cwm-guide-hdr">
              <span class="cwm-guide-ico" aria-hidden="true">${ico('trophy', 16)}</span>
              <h3>Victory &amp; Progression</h3>
            </div>
            <p>Survive every wave and slay the pass <strong>Boss</strong> with Beacon health remaining to claim victory and march to the next pass. Earn <strong>Skill Points</strong> and <strong>Research Points</strong> (+2 RP per wave, +5 RP per boss, +1 RP calling waves early).</p>
          </div>
          <div class="cwm-guide-sec">
            <div class="cwm-guide-hdr">
              <span class="cwm-guide-ico" aria-hidden="true">${ico('castle', 16)}</span>
              <h3>Stronghold, Codex &amp; Air</h3>
            </div>
            <p>Click the <strong>Castle Stronghold</strong> to construct Rampart Archers, Boiling Oil, and Keep Mortars or open the <strong>Research Codex</strong>. Flying raiders soar over traps and melee blockers—counter them with Archers, Storm Spires, Ballistae, Sun Lenses, Musketeers, or Falconry Roosts.</p>
          </div>
          <div class="cwm-guide-sec">
            <div class="cwm-guide-hdr">
              <span class="cwm-guide-ico" aria-hidden="true">${ico('keys', 16)}</span>
              <h3>Controls &amp; Hotkeys</h3>
            </div>
            <div class="cwm-kbd-grid">
              <div class="cwm-kbd-row"><span>Pan &amp; Zoom Camera</span><span class="cwm-kbd-keys"><span class="cwm-kbd">Drag</span><span class="cwm-kbd">WASD</span><span class="cwm-kbd">Wheel</span></span></div>
              <div class="cwm-kbd-row"><span>Aegis Parry (Boss Glint)</span><span class="cwm-kbd-keys"><span class="cwm-kbd">F</span></span></div>
              <div class="cwm-kbd-row"><span>Call Next Wave Early (+1 RP)</span><span class="cwm-kbd-keys"><span class="cwm-kbd">Space</span></span></div>
              <div class="cwm-kbd-row"><span>Cycle Speed (1x–3x)</span><span class="cwm-kbd-keys"><span class="cwm-kbd">Tab</span></span></div>
              <div class="cwm-kbd-row"><span>Skill Tree / Pause / Menu</span><span class="cwm-kbd-keys"><span class="cwm-kbd">K</span><span class="cwm-kbd">P</span><span class="cwm-kbd">Esc</span></span></div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    S.howtoEl = modal;

    // Event wiring
    const stopProp = e => e.stopPropagation();
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'wheel', 'touchstart', 'touchend']) {
      S.panelEl.addEventListener(ev, stopProp, { passive: ev === 'wheel' });
      root.querySelector('.cwm-skin-dock').addEventListener(ev, stopProp, { passive: ev === 'wheel' });
      modal.addEventListener(ev, stopProp, { passive: ev === 'wheel' });
    }

    S.introEl.addEventListener('click', e => {
      e.stopPropagation();
      if (S.mode === 'intro') skipIntro();
    });
    S.playBtn.addEventListener('click', () => playCampaign());
    S.restartBtn.addEventListener('click', () => restartCampaign());
    root.querySelector('[data-cwm-howto]').addEventListener('click', () => setHowToOpen(true));
    modal.querySelector('[data-cwm-howto-close]').addEventListener('click', () => setHowToOpen(false));
    modal.addEventListener('click', e => { if (e.target === modal) setHowToOpen(false); });

    root.querySelector('[data-cwm-ld]').addEventListener('click', () => openStudioTool('level'));
    root.querySelector('[data-cwm-em]').addEventListener('click', () => openStudioTool('enemy'));

    window.addEventListener('keydown', e => {
      if (S.howtoOpen && e.key === 'Escape') {
        e.preventDefault();
        setHowToOpen(false);
        return;
      }
      if (S.mode === 'intro' && (e.code === 'Space' || e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        skipIntro();
      } else if (S.mode === 'menu' && !S.howtoOpen && e.key === 'Escape' && S.hasStarted) {
        e.preventDefault();
        playCampaign();
      }
    });

    window.addEventListener('cw:artstyle', e => {
      if (e && e.detail && e.detail.id) syncActiveStyleUI(e.detail.id);
    });
  }

  function setHowToOpen(next) {
    S.howtoOpen = !!next;
    if (S.howtoEl) S.howtoEl.classList.toggle('open', S.howtoOpen);
  }

  function getIntroTargets() {
    const B = typeof G !== 'undefined' ? G.B : null;
    const beacon = (B && B.beacon) ? B.beacon : { x: 8, y: 1.5, z: -6 };
    let vx = -6, vy = 0.2, vz = 8;
    if (B && B.px && B.pz && B.n > 6) {
      const idx = Math.floor(B.n * 0.22);
      vx = B.px[idx];
      vz = B.pz[idx];
      vy = (typeof B.heightAt === 'function' ? B.heightAt(vx, vz) : 0) + 0.25;
    } else if (B && B.cave) {
      vx = B.cave.x;
      vy = B.cave.y + 0.3;
      vz = B.cave.z;
    }
    return {
      start: { x: vx, y: vy, z: vz, yaw: PI * 0.88, elev: 0.24, zoom: 1.58 },
      end:   { x: beacon.x * 0.58, y: (beacon.y || 1.2) + 0.4, z: beacon.z * 0.58, yaw: PI * 0.42, elev: 0.54, zoom: 1.04 },
    };
  }

  function spawnIntroEmbers(dt) {
    if (typeof G === 'undefined' || !G.B || typeof fxPart !== 'function') return;
    S.emberAcc += dt;
    if (S.emberAcc < 0.08) return;
    S.emberAcc = 0;
    const B = G.B;
    const b = B.beacon || { x: 0, y: 1.2, z: 0 };
    for (let i = 0; i < 2; i++) {
      fxPart(
        b.x + rr(-3.2, 3.2),
        (b.y || 1) + rr(0.1, 2.2),
        b.z + rr(-3.2, 3.2),
        rr(-0.35, 0.35),
        rr(0.9, 2.1),
        rr(-0.35, 0.35),
        rr(1.2, 2.4),
        rr(0.04, 0.075),
        2.6, 1.1, 0.24,
        { grav: -0.25, drag: 0.35, wob: 1.2 }
      );
    }
    if (S.mode === 'intro' && B.px && B.n > 6) {
      const idx = Math.floor(rnd() * Math.min(B.n - 1, Math.floor(B.n * 0.65)));
      const rx = B.px[idx] + rr(-2.2, 2.2);
      const rz = B.pz[idx] + rr(-2.2, 2.2);
      const ry = (typeof B.heightAt === 'function' ? B.heightAt(rx, rz) : 0) + rr(0.2, 1.6);
      fxPart(rx, ry, rz, rr(-0.4, 0.4), rr(0.6, 1.5), rr(-0.4, 0.4), rr(1.0, 2.0), rr(0.035, 0.065), 2.4, 0.95, 0.2, { grav: -0.18, drag: 0.3, wob: 1.4 });
    }
  }

  function skipIntro() {
    if (S.mode !== 'intro') return;
    const tg = getIntroTargets();
    S.introT = INTRO_DUR;
    S.orbitYaw = tg.end.yaw;
    S.mode = 'menu';
    syncBodyState();
  }

  function openMenu() {
    ensureDOM();
    setHowToOpen(false);
    if (typeof UI !== 'undefined' && UI.closeMenu) UI.closeMenu();
    if (typeof CastleSystem !== 'undefined' && CastleSystem.setOpen) CastleSystem.setOpen(false);
    if (typeof SkillTree !== 'undefined' && SkillTree.setOpen) SkillTree.setOpen(false);
    if (typeof CAM !== 'undefined') S.orbitYaw = CAM.yaw;
    S.mode = 'menu';
    syncBodyState();
  }

  function playCampaign() {
    ensureDOM();
    setHowToOpen(false);
    S.hasStarted = true;
    if (typeof G !== 'undefined') G.paused = false;
    if (S.activeStyleId && typeof applyArtStyle === 'function') {
      applyArtStyle(S.activeStyleId, { instant: false, persist: true });
    }
    if (typeof CAM !== 'undefined') {
      S.transFrom = {
        x: CAM.x, y: CAM.y, z: CAM.z,
        yaw: CAM.yaw, elev: CAM.elev, zoom: CAM.zoom,
      };
      S.transT = 0;
      CAM.man = false;
      CAM.za = null;
      S.mode = 'transition';
    } else {
      S.mode = 'playing';
    }
    if (typeof UI !== 'undefined') UI.titleT = 99;
    syncBodyState();
  }

  function restartCampaign() {
    setHowToOpen(false);
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.resetRunStats) {
      StoryCampaign.resetRunStats();
    }
    if (typeof rebuildLevel === 'function') {
      const keepStyle = S.activeStyleId;
      rebuildLevel('0', { banner: false });
      if (keepStyle && typeof applyArtStyle === 'function') {
        applyArtStyle(keepStyle, { instant: true, persist: true });
      }
    }
    playCampaign();
  }

  function openStudioTool(which) {
    playCampaign();
    setTimeout(() => {
      if (which === 'level' && window.__cwLevelDesigner && window.__cwLevelDesigner.open) {
        window.__cwLevelDesigner.open();
      } else if (which === 'enemy' && window.__cwEnemyMaker && window.__cwEnemyMaker.open) {
        window.__cwEnemyMaker.open();
      }
    }, 180);
  }

  function updateCamera(dt) {
    if (typeof CAM === 'undefined') return false;
    if (S.mode === 'playing') return false;

    if (S.mode === 'intro') {
      const speed = S.reducedMotion ? 2.4 : 1.0;
      S.introT += dt * speed;
      const u = easeInOutCubic(S.introT / INTRO_DUR);
      const tg = getIntroTargets();
      CAM.x = lerp(tg.start.x, tg.end.x, u);
      CAM.y = lerp(tg.start.y, tg.end.y, u);
      CAM.z = lerp(tg.start.z, tg.end.z, u);
      CAM.yaw = lerp(tg.start.yaw, tg.end.yaw, u);
      CAM.elev = lerp(tg.start.elev, tg.end.elev, u);
      CAM.zoom = lerp(tg.start.zoom, tg.end.zoom, u);
      CAM.sx = CAM.fx = CAM.x;
      CAM.sz = CAM.fz = CAM.z;
      spawnIntroEmbers(dt);

      const inner = S.introEl && S.introEl.querySelector('[data-cwm-intro-inner]');
      if (inner && S.introT > 0.35 && !inner.classList.contains('show')) {
        inner.classList.add('show');
      }
      if (S.introT >= INTRO_DUR) {
        S.orbitYaw = tg.end.yaw;
        S.mode = 'menu';
        syncBodyState();
      }
      return true;
    }

    if (S.mode === 'menu') {
      const rate = S.reducedMotion ? 0.02 : 0.085;
      S.orbitYaw += dt * rate;
      const B = typeof G !== 'undefined' ? G.B : null;
      const b = (B && B.beacon) ? B.beacon : { x: 0, y: 1.0, z: 0 };
      const sy = Math.sin(S.orbitYaw), cy = Math.cos(S.orbitYaw);
      const rightX = cy, rightZ = -sy;
      const shiftLeft = (typeof window !== 'undefined' && window.innerWidth > 760) ? -4.2 : 0;
      const tx = b.x * 0.42 + rightX * shiftLeft;
      const tz = b.z * 0.42 + rightZ * shiftLeft;
      const ty = (b.y || 1.0) * 0.55;
      CAM.yaw = damp(CAM.yaw, S.orbitYaw, 5, dt);
      CAM.elev = damp(CAM.elev, 0.54, 4, dt);
      CAM.zoom = damp(CAM.zoom, 1.02, 4, dt);
      CAM.x = damp(CAM.x, tx, 3.2, dt);
      CAM.y = damp(CAM.y, ty, 3.2, dt);
      CAM.z = damp(CAM.z, tz, 3.2, dt);
      CAM.sx = CAM.fx = CAM.x;
      CAM.sz = CAM.fz = CAM.z;
      spawnIntroEmbers(dt);
      return true;
    }

    if (S.mode === 'transition') {
      S.transT += dt;
      const u = easeOutCubic(S.transT / TRANS_DUR);
      const fr = S.transFrom || { x: CAM.x, y: CAM.y, z: CAM.z, yaw: CAM.yaw, elev: CAM.elev, zoom: CAM.zoom };
      const dYaw = shortestAngleDelta(fr.yaw, GAME_YAW);
      CAM.yaw = fr.yaw + dYaw * u;
      CAM.elev = lerp(fr.elev, GAME_ELEV, u);
      CAM.x = lerp(fr.x, 0, u);
      CAM.y = lerp(fr.y, 0.4, u);
      CAM.z = lerp(fr.z, 0, u);
      CAM.zoom = lerp(fr.zoom, 1.0, u);
      CAM.sx = CAM.fx = CAM.x;
      CAM.sz = CAM.fz = CAM.z;
      if (S.transT >= TRANS_DUR) {
        CAM.yaw = GAME_YAW;
        CAM.elev = GAME_ELEV;
        CAM.zoom = 1.0;
        S.mode = 'playing';
        syncBodyState();
      }
      return true;
    }

    return false;
  }

  function init() {
    if (S.initialized) return;
    S.initialized = true;
    S.reducedMotion = !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    let savedDiff = 'standard';
    try {
      const d = localStorage.getItem(DIFF_STORAGE_KEY);
      if (d && DIFFICULTIES.some(x => x.id === d)) savedDiff = d;
    } catch (e) {}

    const savedStyle = typeof getSavedArtStyleId === 'function' ? getSavedArtStyleId() : null;
    const currentBioKey = (typeof G !== 'undefined' && G.B && G.B.bio && G.B.bio.key) || 'ashen';
    const initialStyle = (savedStyle && window.__cwArtStyles && window.__cwArtStyles[savedStyle])
      ? savedStyle
      : ((window.__cwArtStyles && window.__cwArtStyles[currentBioKey]) ? currentBioKey : 'ashen');

    ensureDOM();
    setDifficulty(savedDiff, false);
    selectArtStyle(initialStyle, { instant: true, persist: false });

    const skipAll = typeof HASH !== 'undefined' && (HASH.manual || HASH.ff || HASH.skipIntro);
    if (skipAll) {
      S.mode = 'playing';
      S.hasStarted = true;
      if (typeof UI !== 'undefined') UI.titleT = 99;
    } else {
      S.mode = 'intro';
      S.introT = 0;
      const tg = getIntroTargets();
      if (typeof CAM !== 'undefined') {
        CAM.x = tg.start.x; CAM.y = tg.start.y; CAM.z = tg.start.z;
        CAM.yaw = tg.start.yaw; CAM.elev = tg.start.elev; CAM.zoom = tg.start.zoom;
      }
    }
    syncBodyState();
  }

  return {
    DIFFICULTIES,
    get mode() { return S.mode; },
    get difficulty() { return S.difficulty; },
    get activeStyleId() { return S.activeStyleId; },
    get hasStarted() { return S.hasStarted; },
    isActive: () => S.mode === 'intro' || S.mode === 'menu',
    isCameraControlled: () => S.mode !== 'playing',
    getDiffConfig,
    setDifficulty,
    selectArtStyle,
    skipIntro,
    openMenu,
    playCampaign,
    restartCampaign,
    setHowToOpen,
    updateCamera,
    init,
  };
})();

window.MenuSystem = MenuSystem;
