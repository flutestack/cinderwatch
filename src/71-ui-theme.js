
// Global Indie Strategy UI Theme Stylesheet & Web Audio UI Synthesizer
// Inspired by Thronefall, Hades, and Darkest Dungeon.
// Loaded right before 72-ui.js. Keeps Dev Panel / Studio Editors compact & utilitarian.

const UITheme = (() => {
  let initialized = false;

  // Tiny inline SVG fractalNoise grain tile for subtle tactile stone/parchment texture
  const NOISE_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")";

  // ---------------------------------------------------------------------------
  // 1. Web Audio UI Synthesizer (window.__cwUISfx)
  // ---------------------------------------------------------------------------
  const UISfx = (() => {
    let ctx = null;
    let noiseBuf = null;
    let lastHover = 0;

    function getCtx() {
      if (typeof window === 'undefined') return null;
      if (typeof AU !== 'undefined' && AU && AU.muted) return null;
      if (typeof AU !== 'undefined' && AU && AU.ctx) {
        if (AU.ctx.state === 'suspended') { try { AU.ctx.resume(); } catch (e) {} }
        return AU.ctx;
      }
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
      }
      if (ctx && ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
      return ctx;
    }

    function getNoiseBuffer(ac) {
      if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
      const len = Math.floor(ac.sampleRate * 0.08);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      }
      noiseBuf = buf;
      return buf;
    }

    function hover() {
      const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (nowMs - lastHover < 48) return;
      lastHover = nowMs;
      const ac = getCtx();
      if (!ac) return;
      try {
        const t = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(980, t);
        osc.frequency.exponentialRampToValueAtTime(620, t + 0.026);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.024, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.036);
      } catch (e) {}
    }

    function click() {
      const ac = getCtx();
      if (!ac) return;
      try {
        const t = ac.currentTime;
        // Crisp carved stone body tap
        const osc = ac.createOscillator();
        const g1 = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(118, t + 0.055);
        g1.gain.setValueAtTime(0.0001, t);
        g1.gain.linearRampToValueAtTime(0.072, t + 0.004);
        g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.062);
        osc.connect(g1);
        g1.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.068);

        // Filtered transient stone click
        const src = ac.createBufferSource();
        src.buffer = getNoiseBuffer(ac);
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1950, t);
        bp.Q.setValueAtTime(2.4, t);
        const g2 = ac.createGain();
        g2.gain.setValueAtTime(0.048, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.034);
        src.connect(bp);
        bp.connect(g2);
        g2.connect(ac.destination);
        src.start(t);
        src.stop(t + 0.04);
      } catch (e) {}
    }

    function unlock() {
      const ac = getCtx();
      if (!ac) return;
      try {
        const t = ac.currentTime;
        // Warm harmonic chime (D4 - A4 - D5 - F#5 staggered arpeggio)
        const freqs = [293.66, 440.0, 587.33, 739.99];
        freqs.forEach((f, i) => {
          const st = t + i * 0.055;
          const osc = ac.createOscillator();
          const osc2 = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc2.type = 'triangle';
          osc.frequency.setValueAtTime(f, st);
          osc2.frequency.setValueAtTime(f * 2, st);

          const g2 = ac.createGain();
          g2.gain.setValueAtTime(0.18, st);
          osc2.connect(g2);
          g2.connect(gain);
          osc.connect(gain);

          gain.gain.setValueAtTime(0.0001, st);
          gain.gain.linearRampToValueAtTime(0.048 - i * 0.006, st + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, st + 0.62 - i * 0.04);

          gain.connect(ac.destination);
          osc.start(st);
          osc2.start(st);
          osc.stop(st + 0.66);
          osc2.stop(st + 0.66);
        });
      } catch (e) {}
    }

    function parry() {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime;
        // Sharp metallic strike transient (high-pass noise burst)
        const nLen = Math.floor(c.sampleRate * 0.09);
        const buf = c.createBuffer(1, nLen, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < nLen; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (nLen * 0.22));
        const ns = c.createBufferSource();
        ns.buffer = buf;
        const hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1600, t);
        const ng = c.createGain();
        ng.gain.setValueAtTime(0.24, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        ns.connect(hp); hp.connect(ng); ng.connect(c.destination);
        ns.start(t);

        // Resonant steel/bell inharmonic partials — iconic metallic CLANG
        const partials = [
          { f: 225, g: 0.14, d: 0.32, type: 'triangle' },
          { f: 560, g: 0.16, d: 0.68, type: 'sine' },
          { f: 1185, g: 0.13, d: 0.82, type: 'triangle' },
          { f: 1920, g: 0.095, d: 0.72, type: 'sine' },
          { f: 2840, g: 0.06, d: 0.56, type: 'sine' },
        ];
        partials.forEach(p => {
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = p.type;
          osc.frequency.setValueAtTime(p.f * 1.03, t);
          osc.frequency.exponentialRampToValueAtTime(p.f, t + 0.045);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(p.g, t + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + p.d);
          osc.connect(gain); gain.connect(c.destination);
          osc.start(t);
          osc.stop(t + p.d + 0.02);
        });
      } catch (e) {}
    }

    function parryMiss() {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime;
        const freqs = [165, 292];
        freqs.forEach((f, idx) => {
          const osc = c.createOscillator();
          const flt = c.createBiquadFilter();
          const gain = c.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sawtooth';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 0.68, t + 0.13);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(520, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.05, t + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          osc.connect(flt); flt.connect(gain); gain.connect(c.destination);
          osc.start(t);
          osc.stop(t + 0.16);
        });
      } catch (e) {}
    }

    function stagger() {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime;
        // Deep sub-bass drop
        const sub = c.createOscillator();
        const sg = c.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(118, t);
        sub.frequency.exponentialRampToValueAtTime(34, t + 0.62);
        sg.gain.setValueAtTime(0.001, t);
        sg.gain.linearRampToValueAtTime(0.28, t + 0.025);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        sub.connect(sg); sg.connect(c.destination);
        sub.start(t);
        sub.stop(t + 0.75);

        // Armor shatter overtone
        const body = c.createOscillator();
        const bf = c.createBiquadFilter();
        const bg = c.createGain();
        body.type = 'sawtooth';
        body.frequency.setValueAtTime(190, t);
        body.frequency.exponentialRampToValueAtTime(62, t + 0.35);
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(900, t);
        bf.frequency.exponentialRampToValueAtTime(160, t + 0.38);
        bg.gain.setValueAtTime(0.11, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        body.connect(bf); bf.connect(bg); bg.connect(c.destination);
        body.start(t);
        body.stop(t + 0.45);
      } catch (e) {}
    }

    function titanFelled() {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime;
        // Resonant dark-fantasy brass/bell chord (D2, A2, D3, A3)
        const notes = [73.42, 110.0, 146.83, 220.0, 293.66];
        notes.forEach((freq, i) => {
          const osc = c.createOscillator();
          const flt = c.createBiquadFilter();
          const gain = c.createGain();
          osc.type = i < 2 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(i < 2 ? 320 : 1200, t);
          flt.frequency.exponentialRampToValueAtTime(i < 2 ? 180 : 520, t + 2.4);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(i < 2 ? 0.08 : 0.06, t + 0.28 + i * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + 2.6);
          osc.connect(flt); flt.connect(gain); gain.connect(c.destination);
          osc.start(t);
          osc.stop(t + 2.65);
        });
      } catch (e) {}
    }

    function phase2() {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime;
        // Dramatic low brass swell + dissonant shimmer for Phase 2 eruption
        const notes = [65.41, 98.0, 130.81, 155.56, 261.63];
        notes.forEach((f, i) => {
          const osc = c.createOscillator();
          const flt = c.createBiquadFilter();
          const g = c.createGain();
          osc.type = i < 3 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(f * 0.96, t);
          osc.frequency.exponentialRampToValueAtTime(f, t + 0.25);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(i < 2 ? 280 : 1400, t);
          flt.frequency.exponentialRampToValueAtTime(i < 2 ? 520 : 650, t + 1.35);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(i < 2 ? 0.095 : 0.055, t + 0.14 + i * 0.03);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 1.55);
          osc.connect(flt); flt.connect(g); g.connect(c.destination);
          osc.start(t);
          osc.stop(t + 1.6);
        });
      } catch (e) {}
    }

    function victoryChord() {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime;
        // Radiant warm sunrise major-9th harmonic chord (D2, A2, D3, F#3, A3, C#4, E4, A4)
        const chord = [73.42, 110.0, 146.83, 185.0, 220.0, 277.18, 329.63, 440.0];
        chord.forEach((f, i) => {
          const st = t + i * 0.065;
          const osc = c.createOscillator();
          const osc2 = c.createOscillator();
          const flt = c.createBiquadFilter();
          const g = c.createGain();
          osc.type = i < 2 ? 'sawtooth' : 'triangle';
          osc2.type = 'sine';
          osc.frequency.setValueAtTime(f, st);
          osc2.frequency.setValueAtTime(f * 2, st);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(i < 2 ? 420 : 2400, st);
          flt.frequency.exponentialRampToValueAtTime(i < 2 ? 220 : 900, st + 3.2);
          g.gain.setValueAtTime(0.001, st);
          g.gain.linearRampToValueAtTime(i < 2 ? 0.075 : 0.055, st + 0.24);
          g.gain.exponentialRampToValueAtTime(0.0008, st + 3.4);
          osc.connect(flt); osc2.connect(flt); flt.connect(g); g.connect(c.destination);
          osc.start(st); osc2.start(st);
          osc.stop(st + 3.5); osc2.stop(st + 3.5);
        });
      } catch (e) {}
    }

    return { hover, click, unlock, parry, parryMiss, stagger, titanFelled, phase2, victoryChord };
  })();

  if (typeof window !== 'undefined') {
    window.__cwUISfx = UISfx;
  }

  // ---------------------------------------------------------------------------
  // 2. Google Fonts Loader (Cinzel 600/700 + Plus Jakarta Sans 500/600/700)
  // ---------------------------------------------------------------------------
  function loadFonts() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('cw-indie-fonts')) return;
    const pre1 = document.createElement('link');
    pre1.rel = 'preconnect';
    pre1.href = 'https://fonts.googleapis.com';
    const pre2 = document.createElement('link');
    pre2.rel = 'preconnect';
    pre2.href = 'https://fonts.gstatic.com';
    pre2.crossOrigin = 'anonymous';
    const link = document.createElement('link');
    link.id = 'cw-indie-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap';
    document.head.appendChild(pre1);
    document.head.appendChild(pre2);
    document.head.appendChild(link);
  }

  // ---------------------------------------------------------------------------
  // 3. Global Indie Strategy Stylesheet
  // ---------------------------------------------------------------------------
  function injectStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('cw-indie-theme-css')) return;
    const st = document.createElement('style');
    st.id = 'cw-indie-theme-css';
    st.textContent = `
:root {
  --ui-bg: rgba(9, 11, 17, 0.78);
  --ui-surface: rgba(17, 20, 30, 0.86);
  --ui-border: rgba(232, 176, 74, 0.34);
  --ui-accent: #e8b04a;
  --ui-accent-soft: rgba(232, 176, 74, 0.16);
  --ui-text: #f3ead8;
  --ui-muted: #a69c89;
  --ui-font-display: 'Cinzel', 'Trajan Pro', 'Palatino Linotype', Georgia, serif;
  --ui-font-body: 'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif;
  --ui-noise: ${NOISE_SVG};
  --ui-chamfer: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
  --ui-chamfer-sm: polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px);
  --ui-chamfer-xs: polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px);
}

@keyframes cwSheenSweep {
  0% { transform: translateX(-140%) skewX(-22deg); opacity: 0; }
  25% { opacity: 0.42; }
  75% { opacity: 0.28; }
  100% { transform: translateX(240%) skewX(-22deg); opacity: 0; }
}
@keyframes cwGoldFlash {
  0% { box-shadow: 0 0 0 0 rgba(255, 218, 120, 0.92), inset 0 0 28px rgba(255, 224, 130, 0.72); border-color: #fff2be; }
  45% { box-shadow: 0 0 26px 4px rgba(255, 206, 92, 0.65), inset 0 0 18px rgba(255, 218, 118, 0.42); border-color: #ffd875; }
  100% { box-shadow: 0 0 0 0 rgba(255, 206, 92, 0), inset 0 0 0 rgba(255, 206, 92, 0); }
}
.cw-gold-flash {
  animation: cwGoldFlash 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards !important;
}

/* Loading splash refined */
#load {
  font-family: var(--ui-font-display) !important;
  color: var(--ui-accent) !important;
  letter-spacing: 0.2em !important;
  text-shadow: 0 2px 24px var(--ui-accent-soft);
}
#load small {
  font-family: var(--ui-font-body) !important;
  color: var(--ui-muted) !important;
  letter-spacing: 0.08em !important;
}

/* Reusable chamfered frosted dark-glass panel & noise grain */
.cw-ui-panel,
#cw-build-menu,
#cw-castle-pop,
#cw-howto-modal .cwm-modal-card {
  background: var(--ui-bg) !important;
  backdrop-filter: blur(14px) saturate(118%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(118%) !important;
  border: 1px solid var(--ui-border) !important;
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer);
  box-shadow:
    0 24px 64px rgba(0, 0, 0, 0.72),
    inset 0 0 0 1px rgba(255, 246, 224, 0.07),
    inset 0 0 0 4px rgba(0, 0, 0, 0.28),
    inset 0 0 0 5px var(--ui-accent-soft) !important;
  color: var(--ui-text) !important;
  font-family: var(--ui-font-body) !important;
  font-variant-numeric: tabular-nums;
}

.cw-ui-panel::before,
#cw-build-menu::before,
#cw-castle-pop::before,
#cw-howto-modal .cwm-modal-card::before,
#cw-skill-overlay::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: var(--ui-noise);
  background-size: 140px 140px;
  opacity: 0.055;
  pointer-events: none;
  z-index: 0;
  mix-blend-mode: overlay;
}
#cw-build-menu > *,
#cw-castle-pop > *,
#cw-howto-modal .cwm-modal-card > *,
#cw-skill-overlay > * {
  position: relative;
  z-index: 1;
}

/* Primary button animated sheen */
.cw-sheen-btn,
.cwc-buy:not(:disabled):not(.built),
.cwr-buy:not(:disabled):not(.done) {
  position: relative;
  overflow: hidden;
}
.cw-sheen-btn::after,
.cwc-buy:not(:disabled):not(.built)::after,
.cwr-buy:not(:disabled):not(.done)::after {
  content: '';
  position: absolute;
  top: -20%;
  left: 0;
  width: 44%;
  height: 140%;
  background: linear-gradient(90deg, transparent, rgba(255, 248, 228, 0.36), transparent);
  transform: translateX(-140%) skewX(-22deg);
  pointer-events: none;
}
.cw-sheen-btn:hover::after,
.cwc-buy:not(:disabled):not(.built):hover::after,
.cwr-buy:not(:disabled):not(.done):hover::after {
  animation: cwSheenSweep 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

/* =========================================================================
   PLAYER-FACING HUD TOOLBAR (#cw-hud-bl & #cw-hud-menu-btn)
   ========================================================================= */
#cw-hud-bl .cwh-btn,
#cw-hud-menu-btn {
  position: relative;
  overflow: hidden;
  font-family: var(--ui-font-body) !important;
  font-weight: 600 !important;
  font-size: 12px !important;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums !important;
  background: var(--ui-bg) !important;
  backdrop-filter: blur(14px) !important;
  -webkit-backdrop-filter: blur(14px) !important;
  border: 1px solid var(--ui-border) !important;
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-sm);
  color: var(--ui-text) !important;
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.52),
    inset 0 0 0 1px rgba(255, 246, 224, 0.07),
    inset 0 0 0 3px rgba(0, 0, 0, 0.22) !important;
  transition: transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.16s ease, color 0.16s ease, background 0.16s ease !important;
}
#cw-hud-bl .cwh-btn:hover,
#cw-hud-menu-btn:hover {
  background: var(--ui-surface) !important;
  border-color: var(--ui-accent) !important;
  color: #ffffff !important;
  transform: translateY(-1px);
}
#cw-hud-bl .cwh-btn.on {
  background: linear-gradient(180deg, var(--ui-accent-soft), var(--ui-surface)) !important;
  border-color: var(--ui-accent) !important;
  color: var(--ui-accent) !important;
}
#cw-hud-bl .cwh-btn:focus-visible,
#cw-hud-menu-btn:focus-visible {
  outline: 2px solid var(--ui-accent) !important;
  outline-offset: 2px !important;
}

/* =========================================================================
   BUILD PAD POPOVER (#cw-build-menu)
   ========================================================================= */
#cw-build-menu, #cw-build-menu * {
  font-family: var(--ui-font-body) !important;
  font-variant-numeric: tabular-nums;
}
#cw-build-menu {
  width: 292px !important;
}
#cw-build-menu .cwbm-head {
  padding: 10px 12px !important;
  background: var(--ui-surface) !important;
  border-bottom: 1px solid var(--ui-border) !important;
}
#cw-build-menu .cwbm-title {
  font-family: var(--ui-font-display) !important;
  color: var(--ui-accent) !important;
  font-size: 13px !important;
  font-weight: 700 !important;
  letter-spacing: 0.14em !important;
}
#cw-build-menu .cwbm-close {
  width: 24px !important;
  height: 24px !important;
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  border: 1px solid var(--ui-border) !important;
  background: var(--ui-bg) !important;
  color: var(--ui-muted) !important;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
#cw-build-menu .cwbm-close:hover {
  border-color: var(--ui-accent) !important;
  color: var(--ui-text) !important;
}
#cw-build-menu .cwbm-tabs {
  background: rgba(5, 7, 12, 0.45) !important;
  border-bottom: 1px solid var(--ui-border) !important;
  padding: 0 6px;
}
#cw-build-menu .cwbm-tab {
  font-family: var(--ui-font-display) !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  letter-spacing: 0.1em !important;
  padding: 8px 6px !important;
  color: var(--ui-muted) !important;
  transition: color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
#cw-build-menu .cwbm-tab:hover {
  color: var(--ui-text) !important;
}
#cw-build-menu .cwbm-tab.active {
  color: var(--ui-accent) !important;
  border-bottom-color: var(--ui-accent) !important;
  background: var(--ui-accent-soft) !important;
}
#cw-build-menu .cwbm-list {
  padding: 8px !important;
  gap: 6px !important;
  max-height: 274px !important;
  scrollbar-color: var(--ui-border) transparent !important;
}
#cw-build-menu .cwbm-card {
  background: var(--ui-surface) !important;
  border: 1px solid rgba(255, 244, 224, 0.1) !important;
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  padding: 8px 10px !important;
  gap: 3px !important;
  color: var(--ui-text) !important;
  transition: transform 0.14s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.14s ease, background 0.14s ease !important;
}
#cw-build-menu .cwbm-card:hover {
  background: linear-gradient(90deg, var(--ui-accent-soft), var(--ui-surface)) !important;
  border-color: var(--ui-accent) !important;
  transform: translateX(3px);
}
#cw-build-menu .cwbm-name {
  font-weight: 700 !important;
  font-size: 12px !important;
  color: var(--ui-text) !important;
}
#cw-build-menu .cwbm-cost {
  color: var(--ui-accent) !important;
  font-size: 12px !important;
}
#cw-build-menu .cwbm-cost.bad {
  color: #f06a56 !important;
}
#cw-build-menu .cwbm-desc {
  font-size: 11px !important;
  color: var(--ui-muted) !important;
}
#cw-build-menu .cwbm-key {
  font-size: 10px !important;
  color: var(--ui-muted) !important;
  border-color: var(--ui-border) !important;
  padding: 0 4px !important;
}

/* =========================================================================
   CASTLE STRONGHOLD MODAL & RESEARCH TAB (#cw-castle-pop & #cw-castle-hud)
   ========================================================================= */
#cw-castle-pop, #cw-castle-pop *,
#cw-castle-hud, #cw-castle-hud * {
  font-family: var(--ui-font-body) !important;
  font-variant-numeric: tabular-nums;
}
#cw-castle-pop {
  width: min(740px, 94vw) !important;
  max-height: 88vh !important;
  transition: width 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}
#cw-castle-pop.codex-wide {
  width: min(1140px, 95vw) !important;
}
.cwc-hdr {
  padding: 14px 22px !important;
  background: var(--ui-surface) !important;
  border-bottom: 1px solid var(--ui-border) !important;
}
.cwc-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}
.cwc-title-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-accent-soft);
  border: 1px solid var(--ui-border);
  color: var(--ui-accent);
}
.cwc-title {
  font-family: var(--ui-font-display) !important;
  font-size: 18px !important;
  font-weight: 700 !important;
  letter-spacing: 0.16em !important;
  color: var(--ui-accent) !important;
  text-shadow: 0 2px 14px var(--ui-accent-soft);
}
.cwc-close {
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-bg) !important;
  border: 1px solid var(--ui-border) !important;
  color: var(--ui-text) !important;
  padding: 6px 14px !important;
  font-size: 11.5px !important;
  font-weight: 600 !important;
  transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
}
.cwc-close:hover {
  border-color: var(--ui-accent) !important;
  background: var(--ui-accent-soft) !important;
  color: #ffffff !important;
}
.cwc-stats {
  padding: 12px 22px !important;
  background: rgba(5, 7, 12, 0.44) !important;
  border-bottom: 1px solid var(--ui-border) !important;
  gap: 14px !important;
}
.cwc-stat {
  font-size: 11px !important;
  color: var(--ui-muted) !important;
  font-weight: 600;
}
.cwc-stat b {
  font-size: 14px !important;
  color: var(--ui-text) !important;
  font-weight: 700;
}
.cwc-gold-val {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ui-accent);
  margin-top: 3px;
}
.cwc-bar {
  height: 5px !important;
  background: rgba(255, 255, 255, 0.08) !important;
  border-radius: 0 !important;
}
.cwc-bar > i {
  background: var(--ui-accent) !important;
}
.cwc-tabs {
  padding: 10px 22px !important;
  gap: 6px !important;
  border-bottom: 1px solid var(--ui-border) !important;
  background: rgba(6, 8, 14, 0.34);
}
.cwc-tab {
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-bg) !important;
  border: 1px solid rgba(255, 244, 224, 0.12) !important;
  color: var(--ui-muted) !important;
  padding: 6px 12px !important;
  font-size: 11.5px !important;
  font-weight: 600 !important;
  transition: all 0.14s ease;
}
.cwc-tab:hover {
  color: var(--ui-text) !important;
  border-color: var(--ui-border) !important;
}
.cwc-tab.active {
  color: var(--ui-accent) !important;
  border-color: var(--ui-accent) !important;
  background: var(--ui-accent-soft) !important;
}
.cwc-list {
  padding: 16px 22px 20px !important;
  gap: 12px !important;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)) !important;
}
.cwc-list.cwc-codex-host {
  display: flex !important;
  flex-direction: column !important;
}
.cwc-card {
  padding: 13px 14px !important;
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-sm);
  background: var(--ui-surface) !important;
  border: 1px solid rgba(255, 244, 224, 0.12) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 246, 224, 0.04);
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}
.cwc-card.can:hover {
  border-color: var(--ui-accent) !important;
  transform: translateY(-2px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.48), inset 0 0 0 1px rgba(255, 246, 224, 0.08);
}
.cwc-card.built {
  border-color: rgba(118, 214, 146, 0.48) !important;
  background: linear-gradient(155deg, rgba(24, 54, 38, 0.56), var(--ui-surface)) !important;
}
.cwc-card-top {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}
.cwc-card-ico {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  clip-path: var(--ui-chamfer-xs);
  background: rgba(8, 10, 16, 0.72);
  border: 1px solid var(--ui-border);
}
.cwc-card-meta {
  flex: 1;
  min-width: 0;
}
.cwc-ctop {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 3px;
}
.cwc-slot {
  font-size: 9.5px !important;
  font-weight: 700 !important;
  letter-spacing: 0.12em !important;
  color: var(--ui-muted) !important;
  background: transparent !important;
  padding: 0 !important;
}
.cwc-cost-badge {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 2px 7px;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-bg);
  border: 1px solid var(--ui-border);
  color: var(--ui-accent);
  white-space: nowrap;
}
.cwc-cost-badge.bad {
  color: #e68272;
  border-color: rgba(230, 130, 114, 0.35);
}
.cwc-cost-badge.built {
  color: #b7f5c8;
  border-color: rgba(118, 214, 146, 0.45);
  background: rgba(22, 54, 36, 0.75);
}
.cwc-cname {
  font-family: var(--ui-font-display) !important;
  font-size: 13.5px !important;
  font-weight: 700 !important;
  letter-spacing: 0.05em;
  line-height: 1.2;
}
.cwc-cdesc {
  font-size: 11.5px !important;
  color: var(--ui-muted) !important;
  line-height: 1.44 !important;
  margin: 8px 0 11px !important;
}
.cwc-buy {
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  padding: 8px 10px !important;
  font-family: var(--ui-font-display) !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  letter-spacing: 0.12em !important;
  text-transform: uppercase;
  border: 1px solid var(--ui-accent) !important;
  background: linear-gradient(180deg, var(--ui-accent-soft), rgba(14, 17, 26, 0.88)) !important;
  color: var(--ui-text) !important;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}
.cwc-buy:hover:not(:disabled) {
  background: var(--ui-accent) !important;
  color: #0b0d14 !important;
}
.cwc-buy.built {
  background: rgba(24, 54, 38, 0.72) !important;
  border-color: rgba(118, 214, 146, 0.52) !important;
  color: #b7f5c8 !important;
}

/* =========================================================================
   3-COLUMN RESEARCH CODEX (inside Castle Stronghold Research tab)
   ========================================================================= */
.cwr-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  margin-bottom: 14px;
  background: var(--ui-accent-soft);
  border: 1px solid var(--ui-border);
  clip-path: var(--ui-chamfer-xs);
  font-size: 12px;
}
.cwr-banner-l {
  display: flex;
  align-items: center;
  gap: 9px;
}
.cwr-rp-val {
  font-family: var(--ui-font-display) !important;
  color: var(--ui-accent);
  font-weight: 700;
  font-size: 13px;
  letter-spacing: 0.08em;
}
.cwr-rp-sep { color: var(--ui-muted); }
.cwr-rp-prog { color: var(--ui-text); font-weight: 600; font-size: 11.5px; }
.cwr-rp-hint { color: var(--ui-muted); font-size: 11px; }

.cwr-codex-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}
@media (max-width: 880px) {
  .cwr-codex-grid {
    grid-template-columns: 1fr;
  }
}
.cwr-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: rgba(8, 10, 16, 0.56);
  border: 1px solid rgba(255, 244, 224, 0.1);
  clip-path: var(--ui-chamfer-sm);
}
.cwr-col-hdr {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--ui-border);
}
.cwr-col-ico {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-surface);
  border: 1px solid var(--ui-border);
}
.cwr-col-title {
  font-family: var(--ui-font-display) !important;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.cwr-col-sub {
  font-size: 10.5px;
  color: var(--ui-muted);
  margin-top: 2px;
  line-height: 1.3;
}

/* Engraved TIER I / TIER II / TIER III Headers */
.cwr-tier-hdr {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 2px;
}
.cwr-tier-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--ui-border), transparent);
}
.cwr-tier-label {
  font-family: var(--ui-font-display) !important;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: var(--ui-accent);
  white-space: nowrap;
}

.cwr-nodes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cwr-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 11px;
  background: var(--ui-surface);
  border: 1px solid rgba(255, 244, 224, 0.1);
  clip-path: var(--ui-chamfer-xs);
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}
.cwr-card.locked { opacity: 0.72; }
.cwr-card.can {
  border-color: var(--ui-border);
}
.cwr-card.can:hover {
  border-color: var(--ui-accent);
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.44);
}
.cwr-card.done {
  border-color: rgba(110, 214, 144, 0.45);
  background: linear-gradient(155deg, rgba(24, 56, 38, 0.56), var(--ui-surface));
}
.cwr-card-top {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}
.cwr-card-ico {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  clip-path: var(--ui-chamfer-xs);
  background: rgba(8, 10, 16, 0.78);
  border: 1px solid rgba(255, 244, 224, 0.12);
}
.cwr-card.can .cwr-card-ico { border-color: var(--ui-border); }
.cwr-card.done .cwr-card-ico { border-color: rgba(110, 214, 144, 0.45); }
.cwr-card-meta { flex: 1; min-width: 0; }
.cwr-card-headrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 2px;
}
.cwr-tag {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--ui-muted);
}
.cwr-rp-badge {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 1px 6px;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-bg);
  border: 1px solid rgba(255, 244, 224, 0.16);
  color: var(--ui-muted);
  white-space: nowrap;
}
.cwr-rp-badge.can {
  border-color: var(--ui-accent);
  color: var(--ui-accent);
  background: var(--ui-accent-soft);
}
.cwr-rp-badge.done {
  border-color: rgba(110, 214, 144, 0.45);
  color: #b7f5c8;
  background: rgba(24, 58, 38, 0.75);
}
.cwr-node-name {
  font-family: var(--ui-font-display) !important;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--ui-text);
  line-height: 1.2;
}
.cwr-node-desc {
  font-size: 11px;
  color: var(--ui-muted);
  line-height: 1.38;
}
.cwr-node-req {
  font-size: 10px;
  color: #e48c7c;
}
.cwr-buy {
  width: 100%;
  padding: 6px 10px;
  font-family: var(--ui-font-display) !important;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  clip-path: var(--ui-chamfer-xs);
  border: 1px solid rgba(255, 244, 224, 0.14);
  background: var(--ui-bg);
  color: var(--ui-muted);
  cursor: default;
  white-space: nowrap;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.cwr-buy.can {
  border-color: var(--ui-accent);
  background: var(--ui-accent-soft);
  color: var(--ui-text);
  cursor: pointer;
}
.cwr-buy.can:hover {
  background: var(--ui-accent);
  color: #0b0d14;
}
.cwr-buy.done {
  border-color: rgba(110, 214, 144, 0.45);
  background: rgba(24, 58, 38, 0.8);
  color: #b7f5c8;
}

/* Top-left Last Stand Castle HUD */
.cwa-btn {
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-sm);
  background: var(--ui-bg) !important;
  backdrop-filter: blur(14px) !important;
  -webkit-backdrop-filter: blur(14px) !important;
  border: 1px solid var(--ui-border) !important;
  color: var(--ui-text) !important;
  padding: 5px 10px !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.52), inset 0 0 0 1px rgba(255, 246, 224, 0.06) !important;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease !important;
}
.cwa-btn:hover:not(:disabled) {
  background: var(--ui-surface) !important;
  border-color: var(--ui-accent) !important;
  transform: translateY(-2px);
}
.cwa-btn small {
  font-size: 9.5px !important;
  color: var(--ui-muted) !important;
}

/* =========================================================================
   SKILL TREE FULLSCREEN MODAL (#cw-skill-overlay)
   ========================================================================= */
#cw-skill-overlay, #cw-skill-overlay * {
  font-family: var(--ui-font-body) !important;
  font-variant-numeric: tabular-nums;
}
#cw-skill-overlay {
  background: radial-gradient(circle at 50% 18%, var(--ui-surface), rgba(5, 7, 12, 0.94)) !important;
  backdrop-filter: blur(14px) saturate(118%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(118%) !important;
  color: var(--ui-text) !important;
}
.cws-hdr {
  padding: 16px 26px !important;
  border-bottom: 1px solid var(--ui-border) !important;
  background: var(--ui-bg) !important;
  box-shadow: inset 0 -1px 0 rgba(255, 246, 224, 0.06);
}
.cws-title {
  font-family: var(--ui-font-display) !important;
  font-size: 20px !important;
  font-weight: 700 !important;
  letter-spacing: 0.18em !important;
  color: var(--ui-accent) !important;
  text-shadow: 0 2px 18px var(--ui-accent-soft);
}
.cws-pts {
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-accent-soft) !important;
  border: 1px solid var(--ui-accent) !important;
  color: var(--ui-text) !important;
  padding: 7px 14px !important;
  font-size: 12.5px !important;
  font-weight: 700 !important;
}
.cws-tab, .cws-btn {
  border-radius: 0 !important;
  clip-path: var(--ui-chamfer-xs);
  background: var(--ui-surface) !important;
  border: 1px solid var(--ui-border) !important;
  color: var(--ui-text) !important;
  padding: 7px 14px !important;
  font-size: 12px !important;
  font-weight: 600 !important;
  letter-spacing: 0.05em !important;
  transition: all 0.15s ease;
}
.cws-tab {
  font-family: var(--ui-font-display) !important;
  color: var(--ui-muted) !important;
}
.cws-tab:hover, .cws-btn:hover {
  border-color: var(--ui-accent) !important;
  background: var(--ui-accent-soft) !important;
  color: #ffffff !important;
}
.cws-tab.active {
  background: var(--ui-accent-soft) !important;
  border-color: var(--ui-accent) !important;
  color: var(--ui-accent) !important;
}

/* =========================================================================
   HOLDFAST — Soulsborne Aegis Parry, Boss Health/Posture Bar & Titan Felled
   ========================================================================= */
@keyframes cwParryWindowPulse {
  0%, 100% {
    box-shadow: 0 0 0 1px #ffdf7a, 0 0 22px rgba(255, 198, 72, 0.72), 0 0 38px rgba(220, 48, 54, 0.55), inset 0 0 18px rgba(255, 214, 102, 0.34);
    transform: translateY(-1px) scale(1.03);
  }
  50% {
    box-shadow: 0 0 0 2px #fff2ba, 0 0 32px rgba(255, 212, 92, 0.95), 0 0 48px rgba(235, 58, 62, 0.75), inset 0 0 26px rgba(255, 232, 146, 0.52);
    transform: translateY(-2px) scale(1.06);
  }
}
@keyframes cwParryMissShake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-4px); }
  45% { transform: translateX(4px); }
  70% { transform: translateX(-2px); }
}
@keyframes cwCalloutPop {
  0% { opacity: 0; transform: translate(-50%, -44%) scale(0.9); letter-spacing: 0.36em; }
  14% { opacity: 1; transform: translate(-50%, -50%) scale(1.03); letter-spacing: 0.24em; }
  74% { opacity: 1; transform: translate(-50%, -52%) scale(1); letter-spacing: 0.26em; }
  100% { opacity: 0; transform: translate(-50%, -60%) scale(1.04); letter-spacing: 0.32em; }
}
@keyframes cwStaggerPulse {
  0%, 100% { opacity: 0.88; filter: brightness(1.05); }
  50% { opacity: 1; filter: brightness(1.38); }
}
@keyframes cwTitanFelledReveal {
  0% { opacity: 0; }
  14% { opacity: 1; }
  78% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes cwTitanTextGlide {
  0% { opacity: 0; letter-spacing: 0.44em; transform: scale(0.96); }
  18% { opacity: 1; letter-spacing: 0.30em; transform: scale(1); }
  80% { opacity: 1; letter-spacing: 0.34em; transform: scale(1.02); }
  100% { opacity: 0; letter-spacing: 0.40em; transform: scale(1.04); }
}

#cw-aegis-parry-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 0;
  clip-path: var(--ui-chamfer-xs);
  background: rgba(16, 17, 24, 0.88);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(232, 176, 74, 0.38);
  color: var(--ui-text);
  font-family: var(--ui-font-display);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease, opacity 0.18s ease;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(255, 246, 224, 0.06);
}
#cw-aegis-parry-btn:hover:not(.on-cd) {
  border-color: var(--ui-accent);
  background: rgba(28, 26, 32, 0.94);
}
#cw-aegis-parry-btn .cw-parry-ico {
  display: inline-flex;
  color: var(--ui-accent);
}
#cw-aegis-parry-btn .cw-parry-key {
  font-family: var(--ui-font-body);
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border: 1px solid rgba(232, 176, 74, 0.45);
  background: rgba(232, 176, 74, 0.12);
  color: var(--ui-accent);
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
}
#cw-aegis-parry-btn .cw-parry-cd-bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 0%;
  background: linear-gradient(90deg, #b83238, #e8b04a);
  pointer-events: none;
}
#cw-aegis-parry-btn.window-active {
  background: linear-gradient(135deg, rgba(168, 28, 36, 0.92), rgba(206, 134, 28, 0.92)) !important;
  border-color: #ffe48f !important;
  color: #fffaf0 !important;
  animation: cwParryWindowPulse 0.34s ease-in-out infinite;
}
#cw-aegis-parry-btn.window-active .cw-parry-ico,
#cw-aegis-parry-btn.window-active .cw-parry-key {
  color: #fff8df !important;
  border-color: rgba(255, 244, 200, 0.78) !important;
  background: rgba(255, 232, 150, 0.22) !important;
}
#cw-aegis-parry-btn.on-cd {
  opacity: 0.62;
  border-color: rgba(160, 150, 136, 0.28);
  color: var(--ui-muted);
  cursor: default;
}
#cw-aegis-parry-btn.on-cd .cw-parry-ico {
  color: var(--ui-muted);
}
#cw-aegis-parry-btn.miss-shake {
  animation: cwParryMissShake 0.28s ease-out;
  border-color: rgba(214, 70, 70, 0.75) !important;
}

/* Soulsborne Top-Center Boss Bar */
#cw-boss-hud {
  position: fixed;
  left: 50%;
  top: calc(var(--cw-hud-top, 68px) + 8px);
  bottom: auto;
  transform: translateX(-50%);
  width: min(640px, calc(100vw - 44px));
  z-index: 9400;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.32s ease, visibility 0.32s ease, transform 0.32s ease;
}
#cw-boss-hud.open {
  opacity: 1;
  visibility: visible;
}
body.cw-menu-active #cw-boss-hud,
body.cw-menu-open #cw-boss-hud,
body.cw-clean-capture #cw-boss-hud,
body.cw-menu-active #cw-parry-callout,
body.cw-menu-open #cw-parry-callout,
body.cw-clean-capture #cw-parry-callout {
  opacity: 0 !important;
  visibility: hidden !important;
}
.cwb-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 5px;
  padding: 0 2px;
}
.cwb-title-group {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}
.cwb-name {
  font-family: var(--ui-font-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #f6ecd6;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.92), 0 0 18px rgba(232, 176, 74, 0.25);
  white-space: nowrap;
}
.cwb-epithet {
  font-family: var(--ui-font-display);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(232, 176, 74, 0.82);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.95);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cwb-hp-num {
  font-family: var(--ui-font-body);
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgba(243, 234, 216, 0.82);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.95);
  white-space: nowrap;
}
.cwb-hp-track {
  position: relative;
  height: 11px;
  background: rgba(8, 9, 13, 0.86);
  border: 1px solid rgba(232, 176, 74, 0.42);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.72), inset 0 1px 4px rgba(0, 0, 0, 0.85);
  overflow: hidden;
}
.cwb-hp-trail {
  position: absolute;
  inset: 1px auto 1px 1px;
  width: 100%;
  background: linear-gradient(90deg, rgba(235, 168, 72, 0.82), rgba(255, 220, 132, 0.9));
  transition: width 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}
.cwb-hp-fill {
  position: absolute;
  inset: 1px auto 1px 1px;
  width: 100%;
  background: linear-gradient(180deg, #c6282e 0%, #8f161b 58%, #690e13 100%);
  box-shadow: inset 0 1px 0 rgba(255, 155, 145, 0.38);
}
.cwb-posture-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.cwb-posture-track {
  position: relative;
  flex: 1;
  height: 5px;
  background: rgba(8, 9, 13, 0.82);
  border: 1px solid rgba(232, 176, 74, 0.28);
  overflow: hidden;
}
.cwb-posture-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 0%;
  background: linear-gradient(90deg, #b8842a 0%, #e8b84a 65%, #ffe69c 100%);
  transition: width 0.14s ease-out;
}
#cw-boss-hud.staggered .cwb-posture-track {
  border-color: #fff0b8;
  box-shadow: 0 0 16px rgba(255, 214, 102, 0.65);
}
#cw-boss-hud.staggered .cwb-posture-fill {
  background: linear-gradient(90deg, #ffd25a, #fff6cf, #ffd25a);
  animation: cwStaggerPulse 0.45s ease-in-out infinite;
}
.cwb-status {
  font-family: var(--ui-font-display);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(232, 176, 74, 0.72);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.95);
  white-space: nowrap;
}
#cw-boss-hud.staggered .cwb-status {
  color: #fff2b8;
  text-shadow: 0 0 14px rgba(255, 206, 84, 0.92), 0 1px 6px rgba(0, 0, 0, 0.95);
}
#cw-boss-hud.parry-alert .cwb-hp-track {
  border-color: #ffdf7a;
  box-shadow: 0 0 22px rgba(255, 198, 72, 0.52), 0 6px 20px rgba(0, 0, 0, 0.72);
}

/* Floating Parry / Stagger Callout */
#cw-parry-callout {
  position: fixed;
  left: 50%;
  top: 29%;
  transform: translate(-50%, -50%);
  z-index: 9850;
  pointer-events: none;
  text-align: center;
  opacity: 0;
  visibility: hidden;
}
#cw-parry-callout.active {
  visibility: visible;
  animation: cwCalloutPop 1.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.cwp-call-main {
  font-family: var(--ui-font-display);
  font-size: clamp(22px, 3vw, 34px);
  font-weight: 700;
  text-transform: uppercase;
  color: #ffe9a8;
  text-shadow:
    0 2px 16px rgba(0, 0, 0, 0.95),
    0 0 26px rgba(232, 176, 74, 0.85),
    0 0 48px rgba(196, 48, 44, 0.42);
  white-space: nowrap;
}
.cwp-call-sub {
  margin-top: 3px;
  font-family: var(--ui-font-body);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: rgba(246, 232, 198, 0.9);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.95);
}

/* TITAN FELLED — Soulsborne Full-Width Cinematic Banner */
#cw-titan-felled {
  position: fixed;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  z-index: 9920;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 24px;
  background: linear-gradient(180deg, rgba(4, 5, 8, 0) 0%, rgba(4, 5, 8, 0.82) 18%, rgba(4, 5, 8, 0.88) 50%, rgba(4, 5, 8, 0.82) 82%, rgba(4, 5, 8, 0) 100%);
  opacity: 0;
  visibility: hidden;
}
#cw-titan-felled::before,
#cw-titan-felled::after {
  content: '';
  position: absolute;
  left: 12%;
  right: 12%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(232, 176, 74, 0.58), transparent);
}
#cw-titan-felled::before { top: 14px; }
#cw-titan-felled::after { bottom: 14px; }
#cw-titan-felled.active {
  visibility: visible;
  animation: cwTitanFelledReveal 3.3s ease-in-out forwards;
}
.cwtf-title {
  font-family: var(--ui-font-display);
  font-size: clamp(30px, 5vw, 54px);
  font-weight: 700;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: #e9c067;
  text-shadow:
    0 3px 24px rgba(0, 0, 0, 0.96),
    0 0 36px rgba(232, 176, 74, 0.58),
    0 0 70px rgba(210, 128, 32, 0.3);
  padding-left: 0.32em;
  text-align: center;
}
#cw-titan-felled.active .cwtf-title {
  animation: cwTitanTextGlide 3.3s ease-out forwards;
}
.cwtf-sub {
  margin-top: 6px;
  font-family: var(--ui-font-display);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: rgba(243, 234, 216, 0.72);
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.95);
  padding-left: 0.28em;
}

@media (max-width: 720px) {
  #cw-boss-hud { top: calc(var(--cw-hud-top, 68px) + 8px); bottom: auto; width: calc(100vw - 24px); }
  .cwb-epithet { display: none; }
  .cwb-name { font-size: 13.5px; }
}
@media (prefers-reduced-motion: reduce) {
  #cw-aegis-parry-btn.window-active,
  #cw-boss-hud.staggered .cwb-posture-fill,
  #cw-parry-callout.active,
  #cw-titan-felled.active,
  #cw-titan-felled.active .cwtf-title {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}

/* =========================================================================
   HOLDFAST — Atmospheric Lore Dispatches, Phase-2 Banner & Victory Screen
   ========================================================================= */
#cw-lore-banner {
  position: fixed;
  top: calc(var(--cw-hud-top, 68px) + 10px);
  left: 50%;
  transform: translate(-50%, -10px);
  width: min(680px, calc(100vw - 36px));
  z-index: 9450;
  padding: 14px 26px 12px;
  text-align: center;
  background: linear-gradient(90deg, rgba(6, 7, 11, 0) 0%, rgba(9, 10, 16, 0.84) 14%, rgba(9, 10, 16, 0.88) 50%, rgba(9, 10, 16, 0.84) 86%, rgba(6, 7, 11, 0) 100%);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-top: 1px solid rgba(232, 176, 74, 0.34);
  border-bottom: 1px solid rgba(232, 176, 74, 0.34);
  cursor: pointer;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.55s ease, transform 0.55s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.55s ease;
}
#cw-lore-banner.open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translate(-50%, 0);
}
body.cw-boss-active #cw-lore-banner {
  top: calc(var(--cw-hud-top, 68px) + 74px);
}
body.cw-menu-active #cw-lore-banner,
body.cw-clean-capture #cw-lore-banner,
body.cw-menu-active #cw-phase2-banner,
body.cw-clean-capture #cw-phase2-banner {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
.cwl-eyebrow {
  font-family: var(--ui-font-display);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: rgba(232, 176, 74, 0.84);
  margin-bottom: 5px;
}
.cwl-text {
  font-family: var(--ui-font-display);
  font-style: italic;
  font-size: clamp(14px, 1.7vw, 17px);
  font-weight: 600;
  line-height: 1.48;
  letter-spacing: 0.03em;
  color: #f5ecda;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.94);
}
.cwl-hint {
  margin-top: 5px;
  font-family: var(--ui-font-body);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(180, 168, 146, 0.54);
}

@keyframes cwPhase2Fade {
  0% { opacity: 0; transform: translate(-50%, -44%) scale(0.96); }
  14% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  80% { opacity: 1; transform: translate(-50%, -50%) scale(1.01); }
  100% { opacity: 0; transform: translate(-50%, -55%) scale(1.03); }
}
#cw-phase2-banner {
  position: fixed;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  width: min(620px, calc(100vw - 32px));
  z-index: 9880;
  padding: 18px 28px;
  text-align: center;
  pointer-events: none;
  background: linear-gradient(90deg, rgba(10, 6, 8, 0) 0%, rgba(16, 8, 10, 0.84) 18%, rgba(16, 8, 10, 0.88) 50%, rgba(16, 8, 10, 0.84) 82%, rgba(10, 6, 8, 0) 100%);
  opacity: 0;
  visibility: hidden;
}
#cw-phase2-banner.active {
  visibility: visible;
  animation: cwPhase2Fade 3.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.cwp2-rule {
  height: 1px;
  margin: 0 auto;
  width: 72%;
  background: linear-gradient(90deg, transparent, rgba(235, 166, 72, 0.72), transparent);
}
.cwp2-title {
  margin: 10px 0 4px;
  font-family: var(--ui-font-display);
  font-size: clamp(20px, 2.8vw, 30px);
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: #ffd984;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.96), 0 0 28px rgba(226, 98, 42, 0.65);
}
.cwp2-sub {
  margin-bottom: 10px;
  font-family: var(--ui-font-body);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: rgba(246, 234, 210, 0.9);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.95);
}

/* Campaign Victory Screen — THE ASHEN HORDE IS BROKEN */
#cw-victory-overlay {
  position: fixed;
  inset: 0;
  z-index: 9960;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(circle at 50% 38%, rgba(44, 28, 12, 0.42) 0%, rgba(5, 6, 10, 0.82) 72%);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.6s ease, visibility 0.6s ease;
}
#cw-victory-overlay.open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.cwv-card {
  position: relative;
  width: min(640px, 100%);
  padding: 36px 34px 32px;
  text-align: center;
}
.cwv-eyebrow {
  font-family: var(--ui-font-display);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: rgba(232, 176, 74, 0.85);
}
.cwv-title {
  margin: 10px 0 0;
  font-family: var(--ui-font-display);
  font-size: clamp(26px, 4.2vw, 40px);
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #ffe299;
  text-shadow: 0 3px 22px rgba(0, 0, 0, 0.9), 0 0 36px rgba(232, 176, 74, 0.48);
}
.cwv-divider {
  position: relative;
  height: 1px;
  width: 68%;
  margin: 16px auto 14px;
  background: linear-gradient(90deg, transparent, rgba(232, 176, 74, 0.65), transparent);
}
.cwv-gem {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 7px;
  height: 7px;
  background: #ffd97a;
  transform: translate(-50%, -50%) rotate(45deg);
  box-shadow: 0 0 12px rgba(255, 217, 122, 0.9);
}
.cwv-lead {
  margin: 0 auto 24px;
  max-width: 480px;
  font-family: var(--ui-font-body);
  font-size: 13.5px;
  line-height: 1.55;
  color: rgba(243, 234, 216, 0.82);
}
.cwv-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 26px;
}
.cwv-stat {
  padding: 14px 12px;
  background: rgba(14, 16, 24, 0.78);
  border: 1px solid rgba(232, 176, 74, 0.26);
  clip-path: var(--ui-chamfer-xs);
}
.cwv-stat-val {
  font-family: var(--ui-font-display);
  font-size: 22px;
  font-weight: 700;
  color: #ffe299;
  font-variant-numeric: tabular-nums;
}
.cwv-stat-lbl {
  margin-top: 4px;
  font-family: var(--ui-font-body);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ui-muted);
}
.cwv-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}
.cwv-btn {
  padding: 12px 22px;
  border-radius: 0;
  clip-path: var(--ui-chamfer-sm);
  background: var(--ui-surface);
  border: 1px solid var(--ui-border);
  color: var(--ui-text);
  font-family: var(--ui-font-display);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, transform 0.12s ease;
}
.cwv-btn:hover {
  border-color: var(--ui-accent);
  background: var(--ui-accent-soft);
  color: #ffffff;
}
.cwv-btn.primary {
  background: linear-gradient(135deg, rgba(196, 132, 34, 0.9), rgba(232, 176, 74, 0.92));
  border-color: #ffe6a0;
  color: #120d05;
  box-shadow: 0 10px 28px rgba(232, 176, 74, 0.34);
}
.cwv-btn.primary:hover {
  background: linear-gradient(135deg, rgba(218, 152, 46, 0.96), rgba(248, 200, 96, 0.98));
  color: #0d0903;
}
`;
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------------------
  // 4. Custom Inline SVG Icon Library (window.__cwIcons)
  // ---------------------------------------------------------------------------
  const SVG_PATHS = {
    // Combat & Offense
    sword:       '<path d="M14.5 4.5L19.5 4.5L19.5 9.5L10.5 18.5L5.5 13.5Z"/><path d="M8 16L4.5 19.5"/><path d="M6 12L12 18"/>',
    bow:         '<path d="M5 19C5 11.5 11.5 5 19 5"/><path d="M5 19L19 5"/><path d="M14 5H19V10"/><path d="M7 17L4 20"/>',
    cannon:      '<rect x="4" y="9" width="13" height="6" rx="2" transform="rotate(-18 10 12)"/><circle cx="9.5" cy="17" r="2.5"/><path d="M17.5 6.5L20 4.5M19 8.5L21 7.5"/>',
    eye:         '<path d="M2.5 12C5 7.5 8.5 5.5 12 5.5C15.5 5.5 19 7.5 21.5 12C19 16.5 15.5 18.5 12 18.5C8.5 18.5 5 16.5 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    blast:       '<polygon points="12,2.5 14.3,8.2 20.5,6.8 16.5,11.6 21,16.5 14.8,15.8 12,21.5 9.2,15.8 3,16.5 7.5,11.6 3.5,6.8 9.7,8.2"/>',
    crosshair:   '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5V6M12 18V21.5M2.5 12H6M18 12H21.5"/><circle cx="12" cy="12" r="1.5"/>',
    crown:       '<path d="M3.5 17.5L5 7.5L9.5 12L12 5.5L14.5 12L19 7.5L20.5 17.5Z"/><path d="M4 20H20"/>',
    // Arcane & Elements
    bolt:        '<polygon points="13.5,2.5 5.5,13 11.5,13 10.5,21.5 18.5,11 12.5,11"/>',
    flame:       '<path d="M12 2.5C15.8 6.8 18 10 18 13.8C18 17.4 15.3 20.5 12 20.5C8.7 20.5 6 17.4 6 13.8C6 11.2 7.4 8.7 9.2 6.8C9.2 9 10.4 10.2 11.3 10.5C10.8 7.8 11.1 5 12 2.5Z"/>',
    chain:       '<path d="M8.5 4L4.5 10.5H9L6.5 17"/><path d="M17.5 7L13.5 13.5H18L15.5 20"/><path d="M9.5 10.5L14 12"/>',
    frost:       '<path d="M12 3V21M3 12H21M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4"/><path d="M10 5L12 7L14 5M10 19L12 17L14 19M5 10L7 12L5 14M19 10L17 12L19 14"/>',
    acid:        '<path d="M9.5 3.5H14.5M10.5 3.5V8.5L5.2 17.8C4.6 18.9 5.4 20.2 6.6 20.2H17.4C18.6 20.2 19.4 18.9 18.8 17.8L13.5 8.5V3.5"/><path d="M7.5 15H16.5"/>',
    sun:         '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5V5.2M12 18.8V21.5M2.5 12H5.2M18.8 12H21.5M5.3 5.3L7.2 7.2M16.8 16.8L18.7 18.7M18.7 5.3L16.8 7.2M7.2 16.8L5.3 18.7"/>',
    nova:        '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5" stroke-dasharray="3 2.5"/><path d="M12 2V4.5M12 19.5V22M2 12H4.5M19.5 12H22"/>',
    skull:       '<path d="M6.5 15.5V11C6.5 7.4 8.9 4.5 12 4.5C15.1 4.5 17.5 7.4 17.5 11V15.5L15.5 17V19.5H8.5V17Z"/><circle cx="9.8" cy="11.5" r="1.2"/><circle cx="14.2" cy="11.5" r="1.2"/><path d="M10.5 19.5V17.5M13.5 19.5V17.5"/>',
    // Fortification, Castle & Infantry
    shield:      '<path d="M12 3L19 6V11.8C19 16.2 16 19.3 12 21C8 19.3 5 16.2 5 11.8V6Z"/>',
    castle:      '<path d="M4 20V8H7V11H10V6H14V11H17V8H20V20Z"/><path d="M10 20V15.5C10 14.4 10.9 13.5 12 13.5C13.1 13.5 14 14.4 14 15.5V20"/>',
    portcullis:  '<path d="M4.5 20V9C4.5 5.4 7.8 3.5 12 3.5C16.2 3.5 19.5 5.4 19.5 9V20"/><path d="M8 5.5V20M12 3.8V20M16 5.5V20M4.5 10H19.5M4.5 15H19.5"/>',
    oil:         '<path d="M5 7H19L17.2 13.5C16.8 14.8 15.6 15.5 14.2 15.5H9.8C8.4 15.5 7.2 14.8 6.8 13.5Z"/><path d="M9 15.5V19M12 15.5V20.5M15 15.5V18.5"/><path d="M8.5 4.5C9.5 3.5 10.5 3.5 11.5 4.5M12.5 4.5C13.5 3.5 14.5 3.5 15.5 4.5"/>',
    ward:        '<path d="M4 18.5C4 12 7.5 6 12 4.5C16.5 6 20 12 20 18.5Z"/><path d="M12 4.5V18.5M7.5 11.5H16.5"/>',
    spikes:      '<path d="M3 19L6.5 7L10 19M8.5 19L12 5L15.5 19M14 19L17.5 7L21 19"/><path d="M2.5 19.5H21.5"/>',
    knight:      '<path d="M7 19V11.5C7 7.5 9.2 5 12 5C14.8 5 17 7.5 17 11.5V19Z"/><path d="M7 11H17M12 11V19M9.5 3.5L12 5L14.5 3.5"/>',
    coil:        '<path d="M12 7.5V20.5"/><circle cx="12" cy="5.5" r="2.2"/><ellipse cx="12" cy="11.5" rx="5.5" ry="1.8"/><ellipse cx="12" cy="15.5" rx="4.2" ry="1.5"/><path d="M8 20.5H16"/>',
    horn:        '<path d="M4 14.5C7 14 12 11.5 17.5 6.5L19.5 13.5C14 14.5 8.5 16.5 5 17.5Z"/><path d="M19 6.5C20.5 8 21 10.5 20.2 13"/>',
    vault:       '<rect x="4" y="6" width="16" height="13" rx="1.5"/><circle cx="12" cy="12.5" r="3"/><path d="M12 9.5V15.5M9 12.5H15M6 19V21M18 19V21"/>',
    pike:        '<path d="M6 20L17.5 4.5"/><path d="M14.5 4L18.5 3.5L18 7.5L15.2 6.8Z"/><path d="M12 8.5L16.5 10.5"/>',
    musket:      '<path d="M3.5 15.5L8 13L18.5 7.5L20 9.5L9.5 15L7 18.5L4.5 18Z"/><path d="M15 9.5L17 6.5"/>',
    sapper:      '<circle cx="11" cy="14" r="5.5"/><path d="M14.5 9.5L17.5 6.5"/><path d="M18.5 4.5L20 3.5M19.5 7L21.5 7.2M16.8 4L16.5 2"/>',
    falcon:      '<path d="M3 10.5C7 8 10 8.5 12 11.5C14 8.5 17 8 21 10.5C18 12.5 15.5 14 12 17.5C8.5 14 6 12.5 3 10.5Z"/><path d="M12 6.5L13.5 9.5L12 11L10.5 9.5Z"/>',
    armor:       '<path d="M6 5L12 3.5L18 5L19.5 9.5L16.5 11.5V19.5H7.5V11.5L4.5 9.5Z"/><path d="M12 3.5V19.5"/>',
    belfry:      '<path d="M6.5 16.5C6.5 11.5 8 7.5 12 6.5C16 7.5 17.5 11.5 17.5 16.5Z"/><path d="M5 16.5H19M10.5 18.5C10.5 19.6 13.5 19.6 13.5 18.5M12 4V6.5"/>',
    ballista:    '<path d="M4 9C8 5.5 16 5.5 20 9"/><path d="M4 9L12 15L20 9"/><path d="M12 4V20"/><path d="M9.5 6.5L12 4L14.5 6.5"/>',
    // Traps & Engineering
    barricade:   '<path d="M4 18L10 6M14 18L20 6M10 18L4 6M20 18L14 6"/><path d="M3 12H21M3 16.5H21"/>',
    caltrop:     '<path d="M12 4L12 14M12 14L4.5 19M12 14L19.5 19M7 11L17 11"/>',
    trench:      '<path d="M2.5 8H7L9.5 17.5H14.5L17 8H21.5"/><path d="M9.5 13H14.5M12 8V13"/>',
    tar:         '<path d="M12 3.5C15.5 8.5 17.5 11.5 17.5 14.5C17.5 17.8 15 20 12 20C9 20 6.5 17.8 6.5 14.5C6.5 11.5 8.5 8.5 12 3.5Z"/><path d="M9.5 15.5C9.8 16.8 11 17.5 12.2 17.5"/>',
    gears:       '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5V6M12 18V20.5M3.5 12H6M18 12H20.5M6 6L7.8 7.8M16.2 16.2L18 18M18 6L16.2 7.8M7.8 16.2L6 18"/>',
    spring:      '<path d="M5 19H19M7 16L17 13.5L7 11L17 8.5L7 6"/><path d="M9 4.5L12 2.5L15 4.5"/>',
    timber:      '<ellipse cx="6.5" cy="12" rx="2.5" ry="5"/><path d="M6.5 7H17.5C19 7 20 9.2 20 12C20 14.8 19 17 17.5 17H6.5"/><path d="M11 7V4.5M15 7V4.5M11 17V19.5M15 17V19.5"/>',
    saw:         '<circle cx="12" cy="12" r="3"/><path d="M12 3L14 6.5L18.2 5.8L17.5 10L21 12L17.5 14L18.2 18.2L14 17.5L12 21L10 17.5L5.8 18.2L6.5 14L3 12L6.5 10L5.8 5.8L10 6.5Z"/>',
    snare:       '<path d="M4 15.5C5.5 10 8.5 7 12 7C15.5 7 18.5 10 20 15.5Z"/><path d="M7.5 15.5L9.5 12L12 15.5L14.5 12L16.5 15.5"/><path d="M9 19H15"/>',
    bramble:     '<path d="M4 18C7 14 9 10 12 12C15 14 17 9 20 6"/><path d="M6 12L4 9M10 14L11.5 17.5M15 9L13.5 6M18 11L20.5 12.5"/>',
    // Economy & Misc
    coin:        '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.5V16.5M9.5 10C9.5 8.8 14.5 8.8 14.5 10.5C14.5 12.2 9.5 11.8 9.5 13.8C9.5 15.2 14.5 15.2 14.5 14"/>',
    scroll:      '<path d="M7 4.5H17C18.4 4.5 19.5 5.6 19.5 7V17C19.5 18.4 18.4 19.5 17 19.5H7C5.6 19.5 4.5 18.4 4.5 17V7C4.5 5.6 5.6 4.5 7 4.5Z"/><path d="M8.5 9H15.5M8.5 12.5H15.5M8.5 16H12.5"/>',
    anvil:       '<path d="M4 9H19.5L16.5 13.5H14.5L16 18.5H8L9.5 13.5H6.5L4 9Z"/><path d="M5 19.5H19"/>',
    heart:       '<path d="M12 20C12 20 4.5 14.8 4.5 9.4C4.5 6.8 6.6 5 9 5C10.5 5 11.5 5.8 12 6.8C12.5 5.8 13.5 5 15 5C17.4 5 19.5 6.8 19.5 9.4C19.5 14.8 12 20 12 20Z"/>',
    tower:       '<path d="M7.5 20L9 9H15L16.5 20Z"/><path d="M7 9V5.5H9.5V7.5H11V5.5H13V7.5H14.5V5.5H17V9Z"/><path d="M10.5 20V15.5H13.5V20"/>',
    trophy:      '<path d="M7 4.5H17V9.5C17 12.5 14.8 14.5 12 14.5C9.2 14.5 7 12.5 7 9.5Z"/><path d="M7 6.5H4.5C4.5 9.5 5.5 11 7.2 11.2M17 6.5H19.5C19.5 9.5 18.5 11 16.8 11.2"/><path d="M12 14.5V18.5M8.5 19.5H15.5"/>',
    keys:        '<rect x="3.5" y="6.5" width="7" height="6" rx="1"/><rect x="13.5" y="6.5" width="7" height="6" rx="1"/><rect x="8.5" y="13.5" width="7" height="6" rx="1"/>',
  };

  function getIconSvg(name, size) {
    const px = size || 22;
    const body = SVG_PATHS[name] || SVG_PATHS.shield;
    return `<svg class="cw-svg-ico" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  const Icons = {
    paths: SVG_PATHS,
    get: getIconSvg,
  };
  if (typeof window !== 'undefined') {
    window.__cwIcons = Icons;
  }

  // ---------------------------------------------------------------------------
  // 5. Delegated UI Audio Wiring (Player-Facing Menus, HUD, Skills, Research)
  // ---------------------------------------------------------------------------
  const PLAYER_UI_SCOPE = '#cw-menu-root, #cw-howto-modal, #cw-hud-bl, #cw-hud-menu-btn, #cw-build-menu, #cw-castle-pop, #cw-castle-hud, #cw-skill-overlay';
  const INTERACTIVE_SEL = 'button:not(:disabled), [role="button"]';

  function bindAudioDelegation() {
    if (typeof document === 'undefined') return;
    let lastHoverBtn = null;
    document.addEventListener('pointerover', e => {
      const t = e && e.target && e.target.closest ? e.target.closest(INTERACTIVE_SEL) : null;
      if (!t || t === lastHoverBtn) return;
      if (!t.closest(PLAYER_UI_SCOPE)) return;
      lastHoverBtn = t;
      UISfx.hover();
    }, true);
    document.addEventListener('pointerout', e => {
      if (lastHoverBtn && e && e.target && e.target.closest && e.target.closest(INTERACTIVE_SEL) === lastHoverBtn) {
        if (!e.relatedTarget || !lastHoverBtn.contains(e.relatedTarget)) lastHoverBtn = null;
      }
    }, true);
    document.addEventListener('click', e => {
      const t = e && e.target && e.target.closest ? e.target.closest(INTERACTIVE_SEL) : null;
      if (!t || !t.closest(PLAYER_UI_SCOPE)) return;
      // Avoid double-triggering click right on top of unlock chime or Aegis Parry buttons
      if (t.hasAttribute('data-cwr-buy') || t.hasAttribute('data-cwc-buy') || t.hasAttribute('data-cws-unlock') || t.id === 'cw-aegis-parry-btn') return;
      UISfx.click();
    }, true);
  }

  function init() {
    if (initialized) return;
    initialized = true;
    loadFonts();
    injectStyles();
    bindAudioDelegation();
  }

  // Run immediately if DOM is ready so styles are active before UI panels mount
  if (typeof document !== 'undefined' && document.head) {
    init();
  }

  return { init, sfx: UISfx, icons: Icons };
})();

window.UITheme = UITheme;

