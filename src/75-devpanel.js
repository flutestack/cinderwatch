
// Collapsible Dev Panel for Cinderwatch (Phase 2)
// Right-side 340px translucent drawer toggled via backtick (`) or ?dev=1.
// Tabs: Biomes, Level Editor, Enemies, Director / I/O.

function initDevPanel() {
  if (document.getElementById('cw-devpanel')) return;
  const cw = window.__cw;
  if (!cw || !cw.REGISTRIES) return;

  const WEATHER_PRESETS = {
    clear:  { n: [.05, 0],   velA: [.35, -.12, .18], swayA: [.5, .5],   sizeA: [.03, .055], colA: [.75, .8, .95, 1],   alA: [.5, 0, 0],    yA: [-1, 9],  velB: [0, 0, 0],     swayB: [0, 0],   sizeB: [.05, .05],  colB: [1, 1, 1, 1],     alB: [0, 0, 0],   yB: [0, 1],    amb: [.1, .14, .22] },
    rain:   { n: [.72, .18], velA: [-.8, -8.5, .4],  swayA: [.06, .8],  sizeA: [.022, .038], colA: [.62, .76, 1.0, .9], alA: [.62, 0, 1.8], yA: [-2, 16], velB: [-.5, -6.5, .3], swayB: [.05, .6], sizeB: [.018, .03], colB: [.75, .86, 1, .9], alB: [.42, 0, 1.2], yB: [-2, 12], amb: [.22, .28, .42] },
    snow:   { n: [.68, .16], velA: [.55, -1.5, .3],  swayA: [.28, 1.1], sizeA: [.055, .1],  colA: [1, 1.05, 1.15, 1],  alA: [.95, 0, .12], yA: [-3, 15], velB: [2.6, -1.1, 1.3], swayB: [.5, 1.6], sizeB: [.035, .06], colB: [.95, 1, 1.1, 1], alB: [.6, 0, .5],  yB: [-2, 9],  amb: [.4, .48, .62] },
    ash:    { n: [.26, .12], velA: [.3, -.42, .16],  swayA: [.5, .7],   sizeA: [.035, .07], colA: [.3, .28, .3, 1],    alA: [.85, 0, 0],   yA: [-3, 14], velB: [.2, .85, .12],  swayB: [.7, .9],  sizeB: [.03, .05],  colB: [2.6, .9, .14, 0], alB: [1, 2.2, .3], yB: [-2, 10], amb: [.5, .3, .26] },
    spores: { n: [.08, .16], velA: [.12, .05, .08],  swayA: [1.3, .45], sizeA: [.05, .085], colA: [1.3, 1.9, .4, 0],   alA: [1, 1.3, 0],   yA: [.3, 3.8], velB: [.2, -.07, .12], swayB: [.6, .4], sizeB: [.03, .05], colB: [.7, .95, .7, 1], alB: [.5, 0, 0],   yB: [-1, 7],  amb: [.09, .2, .15] },
    sand:   { n: [.16, .34], velA: [.5, -.05, .25],  swayA: [.6, .5],   sizeA: [.03, .05],  colA: [.95, .78, .6, 1],   alA: [.5, 0, 0],    yA: [-1, 8],  velB: [4.2, -.1, 1.9], swayB: [.25, 1.2], sizeB: [.025, .045], colB: [.9, .72, .55, 1], alB: [.42, 0, .9], yB: [-.5, 4.5], amb: [.3, .22, .3] },
  };

  function detectWeatherType(bio) {
    if (bio && bio.weatherType && WEATHER_PRESETS[bio.weatherType]) return bio.weatherType;
    const w = (bio && (bio.weather || bio.wx)) || WEATHER_PRESETS.clear;
    if (!w) return 'clear';
    if (w.velA && w.velA[1] < -4) return 'rain';
    if (w.colB && w.colB[0] > 1.8 && w.colB[2] < 0.4) return 'ash';
    if (w.colA && w.colA[1] > 1.4 && w.colA[0] > 1.0 && w.colA[2] < 0.7) return 'spores';
    if (w.velB && w.velB[0] > 3.2) return 'sand';
    if (w.n && w.n[0] > 0.45) return 'snow';
    return 'clear';
  }

  function detectWeatherIntensity(bio, type) {
    if (bio && typeof bio.weatherIntensity === 'number') return bio.weatherIntensity;
    const w = bio && (bio.weather || bio.wx);
    const p = WEATHER_PRESETS[type] || WEATHER_PRESETS.clear;
    if (!w || !w.n) return 0.6;
    const denom = Math.max(0.05, p.n[0] + p.n[1]);
    return clamp((w.n[0] + w.n[1]) / denom, 0, 1.5);
  }

  const _tc = new THREE.Color();
  function rgbToHex(arr, fallback) {
    const c = Array.isArray(arr) ? arr : (arr !== undefined && arr !== null ? C(arr) : fallback || [.5, .5, .5]);
    const mx = Math.max(1, c[0], c[1], c[2]);
    _tc.setRGB(clamp(c[0] / mx, 0, 1), clamp(c[1] / mx, 0, 1), clamp(c[2] / mx, 0, 1));
    return '#' + _tc.getHexString();
  }
  function hexToRgb(hex, gain = 1) {
    _tc.set(hex);
    return [_tc.r * gain, _tc.g * gain, _tc.b * gain];
  }
  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const urlDev = (() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      return qs.get('dev') === '1' || HASH.dev === '1' || HASH.dev === true;
    } catch (e) { return false; }
  })();

  const state = {
    open: urlDev,
    tab: 'biomes',
    biomeId: (G.B && G.B.bio && G.B.bio.key) || 'ashen',
    levelId: String(G.levelId !== undefined ? G.levelId : (G.level || 0)),
    enemyId: 'skel',
    editMode: false,
    editSub: 'waypoint', // 'waypoint' | 'pad'
    dragIdx: -1,
    hoverIdx: -1,
    telSort: 'totalDamage', // 'name' | 'totalDamage' | 'dps' | 'efficiency'
    telDir: -1,
    confirmClear: false,
    showRanges: false,
    showHitboxes: false,
    showHeatmap: false,
    showProfiler: true,
    freeCam: false,
    freeCamSpeed: 14,
    cleanCapture: false,
    heatCount: 0,
    toast: '',
    toastTimer: null,
  };
  let telTimer = null;
  const SNAP_KEY = 'cinderwatch.snapshots.v1';

  // --- Styles ---
  const style = document.createElement('style');
  style.textContent = `
#cw-devpanel, #cw-devpanel * { box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
#cw-devpanel {
  position: fixed; top: 0; right: 0; bottom: 0; width: 340px; max-width: 92vw;
  z-index: 99998; display: flex; flex-direction: column;
  background: rgba(10, 12, 18, 0.92);
  border-left: 1px solid rgba(232, 176, 74, 0.34);
  color: #efe4cd; font-size: 12px; line-height: 1.35;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.6);
  transform: translateX(100%);
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  user-select: text; -webkit-user-select: text;
  touch-action: pan-y;
  pointer-events: auto;
}
#cw-devpanel.open { transform: translateX(0); }
#cw-dev-toggle {
  position: fixed; top: 82px; right: 12px;
  z-index: 99999; pointer-events: auto;
  appearance: none;
  padding: 7px 13px;
  font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  letter-spacing: 0.14em; text-transform: uppercase;
  color: #ffe2a0; background: rgba(14, 18, 28, 0.92);
  border: 1.5px solid rgba(232, 176, 74, 0.72);
  border-radius: 6px; cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
  transition: right 0.18s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s, border-color 0.15s, color 0.15s;
}
#cw-dev-toggle:hover { color: #090b11; background: #e8b04a; border-color: #ffe2a0; }
#cw-devpanel.open + #cw-dev-toggle { right: calc(min(340px, 92vw) + 12px); }
.cwd-hdr {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px; border-bottom: 1px solid rgba(232, 176, 74, 0.2);
  background: rgba(18, 21, 30, 0.7);
}
.cwd-title { font-size: 11px; font-weight: 700; letter-spacing: 0.14em; color: #e8b04a; text-transform: uppercase; }
.cwd-close {
  background: transparent; border: 1px solid rgba(232, 176, 74, 0.25); color: #a79e8a;
  width: 24px; height: 24px; border-radius: 4px; cursor: pointer; font-size: 14px; line-height: 1;
}
.cwd-close:hover { color: #efe4cd; border-color: #e8b04a; }
.cwd-tabs {
  display: grid; grid-template-columns: repeat(3, 1fr);
  border-bottom: 1px solid rgba(232, 176, 74, 0.2);
  background: rgba(14, 17, 25, 0.65);
}
.cwd-tab {
  appearance: none; background: transparent; border: 0; border-bottom: 2px solid transparent;
  color: #a79e8a; padding: 8px 4px; font-size: 9.5px; font-weight: 700;
  letter-spacing: 0.05em; text-transform: uppercase; cursor: pointer; white-space: nowrap;
}
.cwd-tab:hover { color: #efe4cd; }
.cwd-tab.active { color: #e8b04a; border-bottom-color: #e8b04a; background: rgba(232, 176, 74, 0.07); }
.cwd-body {
  flex: 1; overflow-y: auto; overflow-x: hidden; padding: 12px;
  display: flex; flex-direction: column; gap: 10px;
  -webkit-overflow-scrolling: touch;
}
.cwd-row { display: flex; align-items: center; gap: 8px; }
.cwd-col { display: flex; flex-direction: column; gap: 4px; }
.cwd-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.cwd-lbl {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 10px; color: #a79e8a; text-transform: uppercase; letter-spacing: 0.06em;
}
.cwd-val { color: #e8b04a; font-weight: 700; font-size: 11px; }
.cwd-sep { height: 1px; background: rgba(232, 176, 74, 0.14); margin: 2px 0; }
.cwd-sec { font-size: 10px; font-weight: 700; color: #8fc7ff; letter-spacing: 0.1em; text-transform: uppercase; margin-top: 2px; }
#cw-devpanel select, #cw-devpanel input[type="number"], #cw-devpanel input[type="text"] {
  width: 100%; padding: 6px 8px; border-radius: 4px;
  background: rgba(24, 28, 39, 0.92); color: #efe4cd;
  border: 1px solid rgba(167, 158, 138, 0.35); font-size: 12px; outline: none;
}
#cw-devpanel select:focus, #cw-devpanel input[type="number"]:focus, #cw-devpanel input[type="text"]:focus {
  border-color: #e8b04a;
}
#cw-devpanel input[type="color"] {
  width: 100%; height: 28px; padding: 2px; border-radius: 4px;
  background: rgba(24, 28, 39, 0.92); border: 1px solid rgba(167, 158, 138, 0.35); cursor: pointer;
}
#cw-devpanel input[type="range"] {
  width: 100%; accent-color: #e8b04a; cursor: pointer; height: 18px;
}
.cwd-btn {
  appearance: none; padding: 7px 10px; border-radius: 4px; cursor: pointer;
  background: rgba(30, 35, 48, 0.92); color: #efe4cd;
  border: 1px solid rgba(232, 176, 74, 0.32); font-size: 11px; font-weight: 700;
  letter-spacing: 0.04em; transition: background 0.12s, border-color 0.12s, color 0.12s;
  white-space: nowrap;
}
.cwd-btn:hover { background: rgba(48, 55, 74, 0.95); border-color: #e8b04a; }
.cwd-btn.primary { background: rgba(232, 176, 74, 0.18); border-color: #e8b04a; color: #ffe2a0; }
.cwd-btn.primary:hover { background: rgba(232, 176, 74, 0.3); }
.cwd-btn.active { background: #e8b04a; color: #090b11; border-color: #ffe2a0; }
.cwd-btn.warn { background: rgba(229, 85, 60, 0.18); border-color: rgba(229, 85, 60, 0.65); color: #ffb3a6; }
.cwd-btn.warn.active { background: #e5553c; color: #090b11; border-color: #ff9c8a; }
.cwd-btn.ok { background: rgba(159, 208, 138, 0.16); border-color: rgba(159, 208, 138, 0.55); color: #d5f2c8; }
.cwd-btn.ok:hover { background: rgba(159, 208, 138, 0.28); }
.cwd-note { font-size: 10px; color: #8c8472; line-height: 1.4; }
.cwd-stat {
  padding: 6px 8px; border-radius: 4px; background: rgba(20, 24, 34, 0.75);
  border: 1px solid rgba(167, 158, 138, 0.18); font-size: 11px; color: #c9bfaa;
  display: flex; justify-content: space-between;
}
.cwd-ftr {
  padding: 7px 12px; border-top: 1px solid rgba(232, 176, 74, 0.16);
  font-size: 10px; color: #a79e8a; display: flex; justify-content: space-between; align-items: center;
  min-height: 28px; background: rgba(12, 15, 22, 0.8);
}
.cwd-toast { color: #9fd08a; font-weight: 700; }
.cwd-colorcard { display: flex; flex-direction: column; gap: 3px; }
.cwd-colorcard span { font-size: 10px; color: #a79e8a; text-transform: uppercase; letter-spacing: 0.05em; }
.cwd-chk {
  display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 4px;
  background: rgba(20, 24, 34, 0.78); border: 1px solid rgba(167, 158, 138, 0.22);
  font-size: 11px; color: #efe4cd; cursor: pointer; user-select: none;
}
.cwd-chk input { accent-color: #e8b04a; width: 14px; height: 14px; cursor: pointer; margin: 0; }
.cwd-slot {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 6px 8px; border-radius: 4px;
  background: rgba(18, 22, 32, 0.85); border: 1px solid rgba(167, 158, 138, 0.2);
}
.cwd-slot-info { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.cwd-slot-name { font-size: 10px; font-weight: 700; color: #e8b04a; letter-spacing: 0.06em; text-transform: uppercase; }
.cwd-slot-meta { font-size: 9.5px; color: #9c9482; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cwd-slot-btns { display: flex; gap: 4px; flex-shrink: 0; }
.cwd-slot-btns .cwd-btn { padding: 4px 8px; font-size: 10px; }
.cwd-tbl { width: 100%; border-collapse: collapse; font-size: 10.5px; }
.cwd-tbl th {
  text-align: right; padding: 6px 4px; border-bottom: 1px solid rgba(232, 176, 74, 0.3);
  color: #a79e8a; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  cursor: pointer; user-select: none; white-space: nowrap;
}
.cwd-tbl th:first-child, .cwd-tbl td:first-child { text-align: left; }
.cwd-tbl th.sort-active { color: #e8b04a; }
.cwd-tbl td {
  text-align: right; padding: 5px 4px; border-bottom: 1px solid rgba(167, 158, 138, 0.12);
  color: #efe4cd; font-variant-numeric: tabular-nums;
}
.cwd-tbl tr:hover td { background: rgba(232, 176, 74, 0.05); }
.cwd-wlog { display: flex; flex-direction: column; gap: 4px; max-height: 220px; overflow-y: auto; }
.cwd-wrow {
  padding: 5px 7px; border-radius: 4px;
  background: rgba(18, 22, 32, 0.78); border: 1px solid rgba(167, 158, 138, 0.16);
  font-size: 10px; display: flex; flex-direction: column; gap: 2px;
}
.cwd-wrow-top { display: flex; justify-content: space-between; color: #efe4cd; font-weight: 700; }
.cwd-wrow-leak { font-size: 9.5px; color: #ff9c8a; }
.cwd-wrow-clean { font-size: 9.5px; color: #9fd08a; }
#cw-profiler {
  position: fixed; top: 66px; left: 12px; z-index: 99997; pointer-events: none;
  display: flex; align-items: center; gap: 10px; flex-wrap: nowrap;
  padding: 5px 10px; border-radius: 5px;
  background: rgba(10, 12, 18, 0.86);
  border: 1px solid rgba(232, 176, 74, 0.35);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
  font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #efe4cd; font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
#cw-profiler.hidden { display: none; }
#cw-profiler .cwp-item { display: inline-flex; align-items: baseline; gap: 3px; }
#cw-profiler .cwp-k { color: #8c8472; font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; }
#cw-profiler .cwp-v { color: #efe4cd; font-weight: 700; }
#cw-profiler .cwp-v.ok { color: #9fd08a; }
#cw-profiler .cwp-v.warn { color: #f6c844; }
#cw-profiler .cwp-v.bad { color: #ff5a4f; }
body.cw-menu-active #cw-dev-toggle,
body.cw-menu-active #cw-profiler,
body.cw-clean-capture #hud,
body.cw-clean-capture #cw-dev-toggle,
body.cw-clean-capture #cw-devpanel,
body.cw-clean-capture #cw-profiler,
body.cw-clean-capture #cw-build-menu {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
`;
  document.head.appendChild(style);

  // --- DOM ---
  const panel = document.createElement('aside');
  panel.id = 'cw-devpanel';
  panel.setAttribute('aria-label', 'Holdfast Dev Panel');

  const handle = document.createElement('button');
  handle.id = 'cw-dev-toggle';
  handle.type = 'button';
  handle.title = 'Toggle Dev Panel (` or Shift+D)';
  handle.textContent = 'DEV';

  document.body.appendChild(panel);
  document.body.appendChild(handle);

  // Compact top-left Three.js Performance Profiler bar
  const profiler = document.createElement('div');
  profiler.id = 'cw-profiler';
  profiler.innerHTML =
    `<span class="cwp-item"><span class="cwp-k">FPS</span><span class="cwp-v ok" id="cwp-fps">--</span></span>` +
    `<span class="cwp-item"><span class="cwp-v" id="cwp-ms">--ms</span></span>` +
    `<span class="cwp-item"><span class="cwp-k">Calls</span><span class="cwp-v ok" id="cwp-calls">0</span></span>` +
    `<span class="cwp-item"><span class="cwp-k">Tris</span><span class="cwp-v" id="cwp-tris">0</span></span>` +
    `<span class="cwp-item"><span class="cwp-k">Mem</span><span class="cwp-v" id="cwp-mem">0/0</span></span>` +
    `<span class="cwp-item"><span class="cwp-k">Ents</span><span class="cwp-v" id="cwp-ents">0</span></span>`;
  document.body.appendChild(profiler);
  const pFps = profiler.querySelector('#cwp-fps');
  const pMs = profiler.querySelector('#cwp-ms');
  const pCalls = profiler.querySelector('#cwp-calls');
  const pTris = profiler.querySelector('#cwp-tris');
  const pMem = profiler.querySelector('#cwp-mem');
  const pEnts = profiler.querySelector('#cwp-ents');
  const syncProfilerVis = () => profiler.classList.toggle('hidden', !state.showProfiler);
  syncProfilerVis();

  const isTypingTarget = el => {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable || (tag === 'INPUT' && (el.type === 'text' || el.type === 'number' || el.type === 'search' || el.type === 'password' || el.type === 'email'));
  };
  const isToggleKey = e =>
    e.code === 'Backquote' ||
    e.key === '`' ||
    (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'KeyD' || e.key === 'D' || e.key === 'd'));

  // Isolate all input/pointer/wheel events so canvas & camera behind panel never react
  const stopBubble = e => { e.stopPropagation(); };
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu']) {
    panel.addEventListener(ev, stopBubble);
    handle.addEventListener(ev, stopBubble);
  }
  panel.addEventListener('keydown', e => {
    if (isToggleKey(e) && !isTypingTarget(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!state.open);
      return;
    }
    e.stopPropagation();
  });
  for (const ev of ['keyup', 'keypress']) {
    panel.addEventListener(ev, stopBubble);
  }

  // Hidden file input for Import JSON
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.style.display = 'none';
  panel.appendChild(fileInput);

  const hdr = document.createElement('div');
  hdr.className = 'cwd-hdr';
  hdr.innerHTML = `<span class="cwd-title">Dev Studio</span><button type="button" class="cwd-close" title="Close (\` or Shift+D)">&times;</button>`;
  const closeBtn = hdr.querySelector('.cwd-close');

  const tabsBar = document.createElement('div');
  tabsBar.className = 'cwd-tabs';
  const tabDefs = [
    ['biomes', 'Art Style'],
    ['level', 'Level'],
    ['enemies', 'Enemies'],
    ['telemetry', 'Telemetry'],
    ['debug', 'Debug / Cam'],
    ['director', 'Dir / I/O'],
  ];
  const tabBtns = {};
  for (const [id, label] of tabDefs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cwd-tab';
    b.textContent = label;
    b.addEventListener('click', () => {
      state.tab = id;
      updateTabUI();
      renderBody();
    });
    tabsBar.appendChild(b);
    tabBtns[id] = b;
  }

  const body = document.createElement('div');
  body.className = 'cwd-body';

  const ftr = document.createElement('div');
  ftr.className = 'cwd-ftr';
  const ftrLeft = document.createElement('span');
  ftrLeft.textContent = '` or Shift+D toggle';
  const ftrToast = document.createElement('span');
  ftrToast.className = 'cwd-toast';
  ftr.appendChild(ftrLeft);
  ftr.appendChild(ftrToast);

  panel.appendChild(hdr);
  panel.appendChild(tabsBar);
  panel.appendChild(body);
  panel.appendChild(ftr);

  function showToast(msg) {
    state.toast = msg;
    ftrToast.textContent = msg;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      state.toast = '';
      ftrToast.textContent = '';
    }, 2400);
  }

  function updateTabUI() {
    for (const [id, b] of Object.entries(tabBtns)) {
      b.classList.toggle('active', state.tab === id);
    }
  }

  function stopTelTimer() {
    if (telTimer) { clearInterval(telTimer); telTimer = null; }
  }

  function syncTelTimer() {
    stopTelTimer();
    if (state.open && state.tab === 'telemetry') {
      telTimer = setInterval(() => {
        if (!state.open || state.tab !== 'telemetry') { stopTelTimer(); return; }
        refreshTelemetryUI();
      }, 250);
    }
  }

  function setOpen(next) {
    state.open = !!next;
    panel.classList.toggle('open', state.open);
    if (state.open) {
      if (G.B && G.B.bio && cw.REGISTRIES.biomes[G.B.bio.key]) state.biomeId = G.B.bio.key;
      state.levelId = String(G.levelId !== undefined ? G.levelId : (G.level || 0));
      updateTabUI();
      renderBody();
    } else if (state.editMode) {
      setEditMode(false);
    }
    syncTelTimer();
  }

  handle.addEventListener('click', () => setOpen(!state.open));
  closeBtn.addEventListener('click', () => setOpen(false));

  const isCleanCaptureKey = e =>
    e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'KeyH' || e.key === 'H' || e.key === 'h');

  function setCleanCapture(next) {
    state.cleanCapture = !!next;
    document.body.classList.toggle('cw-clean-capture', state.cleanCapture);
    if (!state.cleanCapture && state.open && state.tab === 'debug') renderBody();
  }

  window.addEventListener('keydown', e => {
    if (isCleanCaptureKey(e)) {
      if (!isTypingTarget(document.activeElement) && !isTypingTarget(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        setCleanCapture(!state.cleanCapture);
      }
      return;
    }
    if (isToggleKey(e)) {
      if (!isTypingTarget(document.activeElement) && !isTypingTarget(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        if (state.cleanCapture) setCleanCapture(false);
        setOpen(!state.open);
      }
    }
  });

  // --- Level Edit Mode: Three.js Raycaster + Wireframe Waypoint/Pad Markers ---
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPt = new THREE.Vector3();

  const editorGroup = new THREE.Group();
  editorGroup.visible = false;
  editorGroup.renderOrder = 12;
  R.scene.add(editorGroup);

  const wpSphereGeo = new THREE.SphereGeometry(0.68, 12, 8);
  const padRingGeo = new THREE.RingGeometry(1.15, 1.48, 24);
  padRingGeo.rotateX(-PI / 2);

  let wpMeshes = [];
  let wpLine = null;
  let padRingMeshes = [];
  let dragDirty = false;
  let activePointerId = null;

  function ensureEditableLevel() {
    const lvl = regGetLevel(state.levelId);
    if (!lvl) return null;
    const B = G.B;
    if (lvl._generated || !Array.isArray(lvl.waypoints) || lvl.waypoints.length < 2) {
      const mir = !!(B && B.mirrored);
      if (B && B.lay && Array.isArray(B.lay.way) && B.lay.way.length >= 2) {
        lvl.waypoints = B.lay.way.map(p => mir ? [p[1], p[0]] : [p[0], p[1]]);
      } else if (Array.isArray(lvl.waypoints) && lvl.waypoints.length >= 2) {
        lvl.waypoints = lvl.waypoints.map(p => mir ? [p[1], p[0]] : [p[0], p[1]]);
      } else {
        lvl.waypoints = [[-16, 0], [-6, 4], [4, -4], [12, -10]];
      }
      if (B && Array.isArray(B.pads) && B.pads.length > 0) {
        lvl.pads = B.pads.map(p => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), s: p.s, side: p.side, cov: p.cov }));
      } else if (Array.isArray(lvl.pads)) {
        lvl.pads = lvl.pads.map(p => mir ? Object.assign({}, p, { x: p.z, z: p.x }) : Object.assign({}, p));
      } else {
        lvl.pads = [];
      }
      lvl.mirrored = false;
      lvl._generated = false;
    }
    if (!Array.isArray(lvl.pads)) lvl.pads = [];
    return lvl;
  }

  function clearEditorMarkers() {
    for (const m of wpMeshes) { editorGroup.remove(m); if (m.material) m.material.dispose(); }
    wpMeshes = [];
    if (wpLine) { editorGroup.remove(wpLine); wpLine.geometry.dispose(); wpLine.material.dispose(); wpLine = null; }
    for (const m of padRingMeshes) { editorGroup.remove(m); if (m.material) m.material.dispose(); }
    padRingMeshes = [];
  }

  function wpColor(i, total) {
    if (i === state.dragIdx || i === state.hoverIdx) return 0xffe066;
    if (i === 0) return 0x66ff99;
    if (i === total - 1) return 0xff6633;
    return 0x55d8ff;
  }

  function syncEditorMarkers() {
    clearEditorMarkers();
    editorGroup.visible = state.editMode;
    if (!state.editMode) return;
    const lvl = ensureEditableLevel();
    if (!lvl) return;
    const B = G.B;
    const yAt = (x, z) => (B && B.heightAt ? Math.max(0.25, B.heightAt(x, z) + 0.95) : 1.0);

    const pts = [];
    const total = lvl.waypoints.length;
    for (let i = 0; i < total; i++) {
      const wp = lvl.waypoints[i];
      const wx = Number(wp[0]), wz = Number(wp[1]);
      const wy = yAt(wx, wz);
      pts.push(new THREE.Vector3(wx, wy, wz));
      const mat = new THREE.MeshBasicMaterial({
        color: wpColor(i, total),
        wireframe: true,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      });
      const mesh = new THREE.Mesh(wpSphereGeo, mat);
      mesh.position.set(wx, wy, wz);
      mesh.userData = { wpIndex: i };
      mesh.renderOrder = 15;
      editorGroup.add(mesh);
      wpMeshes.push(mesh);
    }
    if (pts.length >= 2) {
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const lm = new THREE.LineBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0.85, depthTest: false });
      wpLine = new THREE.Line(lg, lm);
      wpLine.renderOrder = 14;
      editorGroup.add(wpLine);
    }
    if (state.editSub === 'pad' || lvl.pads.length) {
      const padColor = state.editSub === 'pad' ? 0xf5b942 : 0x998866;
      const padOp = state.editSub === 'pad' ? 0.88 : 0.35;
      for (let i = 0; i < lvl.pads.length; i++) {
        const pd = lvl.pads[i];
        const py = B && B.heightAt ? B.heightAt(pd.x, pd.z) + 0.25 : 0.25;
        const rm = new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: padOp, side: THREE.DoubleSide, depthTest: false });
        const ring = new THREE.Mesh(padRingGeo, rm);
        ring.position.set(pd.x, py, pd.z);
        ring.userData = { padIndex: i };
        ring.renderOrder = 13;
        editorGroup.add(ring);
        padRingMeshes.push(ring);
      }
    }
  }

  function updateMarkerColorsAndLine() {
    const lvl = regGetLevel(state.levelId);
    if (!lvl || !wpMeshes.length) return;
    const total = lvl.waypoints.length;
    const B = G.B;
    const yAt = (x, z) => (B && B.heightAt ? Math.max(0.25, B.heightAt(x, z) + 0.95) : 1.0);
    const pts = [];
    for (let i = 0; i < wpMeshes.length; i++) {
      const wp = lvl.waypoints[i];
      if (!wp) continue;
      const wx = Number(wp[0]), wz = Number(wp[1]), wy = yAt(wx, wz);
      wpMeshes[i].position.set(wx, wy, wz);
      wpMeshes[i].material.color.setHex(wpColor(i, total));
      pts.push(new THREE.Vector3(wx, wy, wz));
    }
    if (wpLine && pts.length >= 2) {
      wpLine.geometry.setFromPoints(pts);
    }
  }

  function setEditMode(on) {
    state.editMode = !!on;
    state.dragIdx = -1;
    state.hoverIdx = -1;
    activePointerId = null;
    if (state.editMode) ensureEditableLevel();
    syncEditorMarkers();
    if (state.open && state.tab === 'level') renderBody();
    R.canvas.style.cursor = state.editMode ? 'crosshair' : '';
  }

  function raycastGround(clientX, clientY) {
    const rect = R.canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, R.cam);
    const avgY = (G.B && G.B.py && G.B.py.length) ? G.B.py[Math.floor(G.B.py.length / 2)] : 0;
    groundPlane.constant = -avgY;
    const hit = raycaster.ray.intersectPlane(groundPlane, hitPt);
    if (!hit) return null;
    return [clamp(+hitPt.x.toFixed(2), -BH + 1.8, BH - 1.8), clamp(+hitPt.z.toFixed(2), -BH + 1.8, BH - 1.8)];
  }

  function findHitWaypoint(clientX, clientY) {
    const rect = R.canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, R.cam);
    const hits = raycaster.intersectObjects(wpMeshes, false);
    if (hits.length && hits[0].object.userData.wpIndex !== undefined) {
      return hits[0].object.userData.wpIndex;
    }
    return -1;
  }

  function insertIndexForPoint(way, x, z) {
    if (way.length < 2) return way.length;
    let bestSeg = way.length - 1, bestD = 1e9;
    for (let i = 0; i < way.length - 1; i++) {
      const a = way[i], b = way[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestD) { bestD = d; bestSeg = i + 1; }
    }
    const endDist = Math.hypot(x - way[way.length - 1][0], z - way[way.length - 1][1]);
    if (bestD < 3.5) return bestSeg;
    if (endDist < 6) return way.length;
    return Math.max(1, way.length - 1);
  }

  function applyLevelRebuild() {
    cw.rebuildLevel(state.levelId, { banner: false });
    syncEditorMarkers();
    if (state.open && state.tab === 'level') {
      const cnt = body.querySelector('#cwd-lv-stats');
      const lvl = regGetLevel(state.levelId);
      if (cnt && lvl) cnt.textContent = `${lvl.waypoints.length} pts · ${lvl.pads.length} pads`;
    }
  }

  function onCanvasPointerDown(e) {
    if (!state.editMode) return;
    if (e.target && e.target.closest && e.target.closest('#cw-devpanel, #cw-dev-toggle')) return;
    const lvl = ensureEditableLevel();
    if (!lvl) return;

    if (state.editSub === 'waypoint') {
      const wpIdx = findHitWaypoint(e.clientX, e.clientY);
      if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
        if (wpIdx >= 0 && lvl.waypoints.length > 2) {
          e.preventDefault();
          e.stopPropagation();
          lvl.waypoints.splice(wpIdx, 1);
          applyLevelRebuild();
          showToast('Waypoint removed');
        }
        return;
      }
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (wpIdx >= 0) {
        state.dragIdx = wpIdx;
        dragDirty = false;
        activePointerId = e.pointerId;
        updateMarkerColorsAndLine();
      } else {
        const pt = raycastGround(e.clientX, e.clientY);
        if (pt) {
          const ins = insertIndexForPoint(lvl.waypoints, pt[0], pt[1]);
          lvl.waypoints.splice(ins, 0, pt);
          state.dragIdx = ins;
          dragDirty = true;
          activePointerId = e.pointerId;
          syncEditorMarkers();
          showToast(`Waypoint added @ ${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}`);
        }
      }
    } else if (state.editSub === 'pad' && e.button === 0) {
      e.preventDefault();
      e.stopPropagation();
      const pt = raycastGround(e.clientX, e.clientY);
      if (!pt) return;
      let hitPad = -1, bestD = 2.1;
      for (let i = 0; i < lvl.pads.length; i++) {
        const d = Math.hypot(lvl.pads[i].x - pt[0], lvl.pads[i].z - pt[1]);
        if (d < bestD) { bestD = d; hitPad = i; }
      }
      if (hitPad >= 0) {
        lvl.pads.splice(hitPad, 1);
        applyLevelRebuild();
        showToast('Build pad deleted');
      } else {
        lvl.pads.push({ x: pt[0], z: pt[1] });
        applyLevelRebuild();
        showToast(`Pad placed @ ${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}`);
      }
    }
  }

  function onCanvasPointerMove(e) {
    if (!state.editMode) return;
    if (state.dragIdx >= 0 && e.pointerId === activePointerId) {
      const lvl = regGetLevel(state.levelId);
      const pt = raycastGround(e.clientX, e.clientY);
      if (lvl && pt && lvl.waypoints[state.dragIdx]) {
        lvl.waypoints[state.dragIdx] = pt;
        dragDirty = true;
        updateMarkerColorsAndLine();
        const rd = body.querySelector('#cwd-lv-cursor');
        if (rd) rd.textContent = `WP ${state.dragIdx}: ${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}`;
      }
      e.stopPropagation();
      return;
    }
    if (state.editSub === 'waypoint') {
      const idx = findHitWaypoint(e.clientX, e.clientY);
      if (idx !== state.hoverIdx) {
        state.hoverIdx = idx;
        updateMarkerColorsAndLine();
        R.canvas.style.cursor = idx >= 0 ? 'grab' : 'crosshair';
      }
    }
  }

  function onCanvasPointerUp(e) {
    if (!state.editMode || state.dragIdx < 0 || e.pointerId !== activePointerId) return;
    state.dragIdx = -1;
    activePointerId = null;
    if (dragDirty) {
      dragDirty = false;
      applyLevelRebuild();
      showToast('Level rebuilt');
    } else {
      updateMarkerColorsAndLine();
    }
  }

  window.addEventListener('pointerdown', onCanvasPointerDown, true);
  window.addEventListener('pointermove', onCanvasPointerMove, true);
  window.addEventListener('pointerup', onCanvasPointerUp, true);
  window.addEventListener('pointercancel', onCanvasPointerUp, true);
  window.addEventListener('contextmenu', e => {
    if (state.editMode && !(e.target && e.target.closest && e.target.closest('#cw-devpanel, #cw-dev-toggle'))) {
      e.preventDefault();
    }
  }, true);

  // --- Helper builders for compact controls ---
  function makeSelect(options, value, onChange) {
    const sel = document.createElement('select');
    for (const [val, label] of options) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = label;
      if (String(val) === String(value)) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  }

  function makeColor(label, hex, onInput) {
    const wrap = document.createElement('label');
    wrap.className = 'cwd-colorcard';
    const sp = document.createElement('span');
    sp.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.value = hex;
    inp.addEventListener('input', () => onInput(inp.value));
    wrap.appendChild(sp);
    wrap.appendChild(inp);
    return wrap;
  }

  function makeSlider(label, value, min, max, step, fmt, onInput) {
    const wrap = document.createElement('div');
    wrap.className = 'cwd-col';
    const lbl = document.createElement('div');
    lbl.className = 'cwd-lbl';
    const t = document.createElement('span');
    t.textContent = label;
    const v = document.createElement('span');
    v.className = 'cwd-val';
    v.textContent = fmt(value);
    lbl.appendChild(t);
    lbl.appendChild(v);
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.addEventListener('input', () => {
      const num = parseFloat(inp.value);
      v.textContent = fmt(num);
      onInput(num);
    });
    wrap.appendChild(lbl);
    wrap.appendChild(inp);
    return wrap;
  }

  function makeBtn(label, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cwd-btn' + (cls ? ' ' + cls : '');
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  // --- Tab 1: Biomes ---
  function renderBiomesTab() {
    const biomes = cw.REGISTRIES.biomes;
    const keys = Object.keys(biomes);
    if (!biomes[state.biomeId] && keys.length) state.biomeId = keys[0];
    const bio = biomes[state.biomeId];
    if (!bio) return;
    if (!bio.col) bio.col = {};
    if (!bio.mist) bio.mist = [-.3, .42, .75, .1];
    if (!bio.moon) bio.moon = [0xa9c0f6, 1.55];
    if (!bio.sky) bio.sky = [.012, .022, .045];
    if (!bio.mistAmb) bio.mistAmb = [.05, .08, .14];
    if (!bio.weather) bio.weather = cloneDeep(WEATHER_PRESETS.clear);

    const applySelectedTheme = (val, toastMsg) => {
      state.biomeId = val;
      if (window.__cwArtStyles && window.__cwArtStyles[val] && typeof cw.applyArtStyle === 'function') {
        cw.applyArtStyle(val, { instant: true });
      } else {
        cw.applyBiome(val, { instant: true });
      }
      if (toastMsg) showToast(toastMsg);
    };

    const topRow = document.createElement('div');
    topRow.className = 'cwd-row';
    const sel = makeSelect(keys.map(k => [k, `${biomes[k].name || k} (${k})`]), state.biomeId, val => {
      applySelectedTheme(val, `Art Style: ${val}`);
      renderBody();
    });
    sel.style.flex = '1';
    const cloneBtn = makeBtn('Clone', 'primary', () => {
      let n = 1;
      let newId = `${state.biomeId}_${n}`;
      while (biomes[newId]) { n++; newId = `${state.biomeId}_${n}`; }
      const copy = cloneDeep(bio);
      copy.key = newId;
      copy.name = `${bio.name || state.biomeId} Copy ${n}`;
      biomes[newId] = copy;
      state.biomeId = newId;
      cw.applyBiome(newId, { instant: true });
      showToast(`Cloned -> ${newId}`);
      renderBody();
    });
    topRow.appendChild(sel);
    topRow.appendChild(cloneBtn);
    body.appendChild(topRow);

    // Quick 10-theme Art Style swatch strip
    const artStyles = window.__cwArtStyles || {};
    const artOrder = window.__cwArtStyleOrder || Object.keys(artStyles);
    if (artOrder.length) {
      const strip = document.createElement('div');
      strip.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:6px 0 8px;';
      for (const sid of artOrder) {
        const st = artStyles[sid];
        if (!st) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.title = `${st.name} — ${st.desc || ''}`;
        const active = state.biomeId === sid;
        b.style.cssText =
          `display:flex;align-items:center;gap:4px;padding:4px 5px;border-radius:4px;cursor:pointer;` +
          `font:600 9.5px/1.1 system-ui,sans-serif;color:${active ? '#fff' : '#cfc6b4'};` +
          `background:${active ? 'rgba(232,176,74,0.22)' : 'rgba(18,22,32,0.72)'};` +
          `border:1px solid ${active ? (st.swatch || '#e8b04a') : 'rgba(167,158,138,0.22)'};` +
          `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
        b.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;flex:none;background:${st.swatch || '#e8b04a'}"></span><span style="overflow:hidden;text-overflow:ellipsis">${st.name.split(' ')[0]}</span>`;
        b.addEventListener('click', () => {
          applySelectedTheme(sid, `Art Style: ${st.name}`);
          renderBody();
        });
        strip.appendChild(b);
      }
      body.appendChild(strip);
    }

    // Active World Profile readout & Layer Toggles
    const activeStyle = artStyles[state.biomeId] || (typeof getActiveArtStyle === 'function' ? getActiveArtStyle() : null);
    const wp = activeStyle && activeStyle.worldProfile;
    if (wp) {
      const info = document.createElement('div');
      info.style.cssText = 'font:500 9.5px/1.4 ui-monospace,monospace;color:#a79e8a;background:rgba(12,15,24,0.7);border:1px solid rgba(167,158,138,0.16);border-radius:4px;padding:5px 7px;margin-bottom:6px;';
      info.textContent = `Trees: ${wp.treeStyle} | Landmarks: ${wp.landmarkStyle} | Bridge: ${wp.bridgeStyle} | Water: ${wp.waterStyle}`;
      body.appendChild(info);
    }

    const secLayers = document.createElement('div');
    secLayers.className = 'cwd-sec';
    secLayers.textContent = '3D World Swap Layers';
    body.appendChild(secLayers);

    const styleOpts = window.__cwArtStyleOptions || (window.__cwArtStyleOptions = {
      swapScenery: true,
      reskinArchitecture: true,
      swapWaterBridges: true,
      shadingOverride: 'auto',
      outlineOverride: 'auto',
    });

    const mkToggle = (label, key) => {
      const row = document.createElement('label');
      row.style.cssText = 'display:flex;align-items:center;gap:7px;font-size:11px;color:#efe4cd;cursor:pointer;padding:2px 0;user-select:none;';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = styleOpts[key] !== false;
      cb.style.accentColor = '#e8b04a';
      cb.addEventListener('change', () => {
        styleOpts[key] = cb.checked;
        applySelectedTheme(state.biomeId, `${label}: ${cb.checked ? 'ON' : 'OFF'}`);
      });
      const txt = document.createElement('span');
      txt.textContent = label;
      row.appendChild(cb);
      row.appendChild(txt);
      return row;
    };

    const toggleBox = document.createElement('div');
    toggleBox.style.cssText = 'display:flex;flex-direction:column;gap:2px;padding:4px 6px;border-radius:4px;background:rgba(16,20,30,0.62);border:1px solid rgba(167,158,138,0.16);margin-bottom:6px;';
    toggleBox.appendChild(mkToggle('Swap Trees & Landmarks', 'swapScenery'));
    toggleBox.appendChild(mkToggle('Re-skin Towers & Castle', 'reskinArchitecture'));
    toggleBox.appendChild(mkToggle('Swap Water & Bridges', 'swapWaterBridges'));
    body.appendChild(toggleBox);

    const modeGrid = document.createElement('div');
    modeGrid.className = 'cwd-grid2';
    const shCol = document.createElement('div');
    shCol.className = 'cwd-col';
    const shLbl = document.createElement('div');
    shLbl.className = 'cwd-lbl';
    shLbl.textContent = 'Shading Mode';
    shCol.appendChild(shLbl);
    shCol.appendChild(makeSelect([
      ['auto', 'Theme Default'],
      ['pbr', 'PBR Standard'],
      ['toon', 'Stylized Toon'],
      ['flat', 'Flat Faceted'],
      ['wireframe', 'Wireframe'],
    ], styleOpts.shadingOverride || 'auto', val => {
      styleOpts.shadingOverride = val;
      applySelectedTheme(state.biomeId, `Shading: ${val}`);
    }));
    const olCol = document.createElement('div');
    olCol.className = 'cwd-col';
    const olLbl = document.createElement('div');
    olLbl.className = 'cwd-lbl';
    olLbl.textContent = 'Edge Outlines';
    olCol.appendChild(olLbl);
    olCol.appendChild(makeSelect([
      ['auto', 'Theme Default'],
      ['on', 'Force On'],
      ['off', 'Force Off'],
    ], styleOpts.outlineOverride || 'auto', val => {
      styleOpts.outlineOverride = val;
      applySelectedTheme(state.biomeId, `Outlines: ${val}`);
    }));
    modeGrid.appendChild(shCol);
    modeGrid.appendChild(olCol);
    body.appendChild(modeGrid);

    const scatterRow = document.createElement('div');
    scatterRow.className = 'cwd-row';
    scatterRow.style.marginTop = '6px';
    const scatterBtn = makeBtn('Scatter Theme Scenery', 'primary', () => {
      if (cw.Environment && typeof cw.Environment.scatterThemeScenery === 'function') {
        const res = cw.Environment.scatterThemeScenery({ trees: 16, landmarks: 8 });
        showToast(`Scattered +${res.treesAdded} trees & +${res.landmarksAdded} landmarks`);
        renderBody();
      }
    });
    scatterBtn.style.flex = '1';
    const clearPropsBtn = makeBtn('Clear Added', '', () => {
      if (cw.Environment && typeof cw.Environment.getCurrentEnv === 'function') {
        const env = cw.Environment.getCurrentEnv();
        if (env && Array.isArray(env.props)) {
          env.props.length = 0;
          cw.Environment.saveToStorage();
          if (G.B) cw.Environment.rebuildScenery(G.B);
          showToast('Cleared scattered scenery');
          renderBody();
        }
      }
    });
    scatterRow.appendChild(scatterBtn);
    scatterRow.appendChild(clearPropsBtn);
    body.appendChild(scatterRow);

    const sep0 = document.createElement('div');
    sep0.className = 'cwd-sep';
    body.appendChild(sep0);

    const sec1 = document.createElement('div');
    sec1.className = 'cwd-sec';
    sec1.textContent = 'Palette';
    body.appendChild(sec1);

    const basePal = regPaletteFor(bio);
    const grid = document.createElement('div');
    grid.className = 'cwd-grid2';

    const applyLive = () => cw.applyBiome(state.biomeId, { instant: true });

    grid.appendChild(makeColor('Sky', rgbToHex(bio.sky, [.02, .03, .06]), hex => {
      bio.sky = hexToRgb(hex, 0.35);
      applyLive();
    }));
    grid.appendChild(makeColor('Fog', rgbToHex(bio.fog ? bio.fog.color : bio.mistAmb, [.05, .08, .14]), hex => {
      const rgb = hexToRgb(hex, 0.45);
      bio.mistAmb = rgb.slice();
      bio.fog = Object.assign({}, bio.fog || {}, { color: rgb.slice() });
      applyLive();
    }));
    grid.appendChild(makeColor('Ground', rgbToHex(basePal.grass, [.2, .25, .2]), hex => {
      const rgb = hexToRgb(hex, 1);
      bio.col.grass = rgb.slice();
      bio.col.earth = [rgb[0] * 0.78, rgb[1] * 0.72, rgb[2] * 0.68];
      applyLive();
    }));
    grid.appendChild(makeColor('Path', rgbToHex(basePal.road, [.35, .32, .28]), hex => {
      bio.col.road = hexToRgb(hex, 1);
      applyLive();
    }));
    grid.appendChild(makeColor('Sun / Moon', rgbToHex(bio.moon[0], [.8, .85, 1]), hex => {
      bio.moon[0] = hexToRgb(hex, 1);
      applyLive();
    }));
    body.appendChild(grid);

    const sep = document.createElement('div');
    sep.className = 'cwd-sep';
    body.appendChild(sep);

    const sec2 = document.createElement('div');
    sec2.className = 'cwd-sec';
    sec2.textContent = 'Atmosphere & Weather';
    body.appendChild(sec2);

    const fogDen = (bio.fog && bio.fog.density !== undefined) ? bio.fog.density : (bio.mist[2] !== undefined ? bio.mist[2] : 0.75);
    body.appendChild(makeSlider('Fog Density', fogDen, 0, 2.5, 0.02, v => v.toFixed(2), v => {
      bio.mist[2] = v;
      bio.fog = Object.assign({}, bio.fog || {}, { density: v });
      applyLive();
    }));

    body.appendChild(makeSlider('Sun Intensity', bio.moon[1] !== undefined ? bio.moon[1] : 1.4, 0, 4.0, 0.05, v => v.toFixed(2), v => {
      bio.moon[1] = v;
      applyLive();
    }));

    const curWType = detectWeatherType(bio);
    const curWInt = detectWeatherIntensity(bio, curWType);

    function applyWeather(type, intensity) {
      const preset = cloneDeep(WEATHER_PRESETS[type] || WEATHER_PRESETS.clear);
      preset.n = [clamp(preset.n[0] * intensity, 0, 1), clamp(preset.n[1] * intensity, 0, 1)];
      if (preset.alA) preset.alA[0] = clamp(preset.alA[0] * lerp(0.35, 1.15, sat(intensity)), 0, 1);
      if (preset.alB) preset.alB[0] = clamp(preset.alB[0] * lerp(0.35, 1.15, sat(intensity)), 0, 1);
      bio.weatherType = type;
      bio.weatherIntensity = intensity;
      bio.weather = preset;
      applyLive();
    }

    const wRow = document.createElement('div');
    wRow.className = 'cwd-col';
    const wLbl = document.createElement('div');
    wLbl.className = 'cwd-lbl';
    wLbl.textContent = 'Weather Type';
    let liveWType = curWType;
    let liveWInt = curWInt;
    const wSel = makeSelect([
      ['clear', 'Clear / Dust'],
      ['rain', 'Rain'],
      ['snow', 'Snow'],
      ['ash', 'Ash & Embers'],
      ['spores', 'Fireflies / Spores'],
      ['sand', 'Sandstorm'],
    ], curWType, val => {
      liveWType = val;
      applyWeather(liveWType, liveWInt);
    });
    wRow.appendChild(wLbl);
    wRow.appendChild(wSel);
    body.appendChild(wRow);

    body.appendChild(makeSlider('Weather Intensity', curWInt, 0, 1.5, 0.02, v => Math.round(v * 100) + '%', v => {
      liveWInt = v;
      applyWeather(liveWType, liveWInt);
    }));
  }

  // --- Tab 2: Level Editor ---
  function renderLevelTab() {
    const levels = cw.REGISTRIES.levels;
    const keys = Object.keys(levels);
    if (!levels[state.levelId] && keys.length) state.levelId = keys[0];
    const lvl = levels[state.levelId];

    const lvRow = document.createElement('div');
    lvRow.className = 'cwd-row';
    const sel = makeSelect(keys.map(k => [k, `${levels[k].name || ('Level ' + k)} (#${k})`]), state.levelId, val => {
      state.levelId = val;
      cw.rebuildLevel(val, { banner: true });
      syncEditorMarkers();
      showToast(`Loaded level #${val}`);
      renderBody();
    });
    sel.style.flex = '1';
    lvRow.appendChild(sel);
    body.appendChild(lvRow);

    const editBtn = makeBtn(state.editMode ? 'Edit Mode: ON' : 'Edit Mode: OFF', state.editMode ? 'active' : 'primary', () => {
      setEditMode(!state.editMode);
      showToast(state.editMode ? 'Edit Mode active' : 'Edit Mode off');
    });
    body.appendChild(editBtn);

    const sec = document.createElement('div');
    sec.className = 'cwd-sec';
    sec.textContent = 'Sub-Modes';
    body.appendChild(sec);

    const subGrid = document.createElement('div');
    subGrid.className = 'cwd-grid2';
    subGrid.appendChild(makeBtn('Add/Drag WP', state.editSub === 'waypoint' ? 'active' : '', () => {
      state.editSub = 'waypoint';
      if (!state.editMode) setEditMode(true);
      else { syncEditorMarkers(); renderBody(); }
    }));
    subGrid.appendChild(makeBtn('Place/Del Pad', state.editSub === 'pad' ? 'active' : '', () => {
      state.editSub = 'pad';
      if (!state.editMode) setEditMode(true);
      else { syncEditorMarkers(); renderBody(); }
    }));
    body.appendChild(subGrid);

    const testBtn = makeBtn('Test Wave', 'ok', () => {
      if (G.phase !== 'play') G.phase = 'play';
      G.spawnsPaused = false;
      startWave();
      showToast(`Testing wave ${waveNumber()}`);
    });
    body.appendChild(testBtn);

    const stat = document.createElement('div');
    stat.className = 'cwd-stat';
    const wpCount = lvl && Array.isArray(lvl.waypoints) ? lvl.waypoints.length : 0;
    const pdCount = lvl && Array.isArray(lvl.pads) ? lvl.pads.length : 0;
    stat.innerHTML = `<span id="cwd-lv-stats">${wpCount} pts · ${pdCount} pads</span><span id="cwd-lv-cursor">ready</span>`;
    body.appendChild(stat);

    const rebuildBtn = makeBtn('Rebuild Current Level', '', () => {
      cw.rebuildLevel(state.levelId, { banner: false });
      syncEditorMarkers();
      showToast('Rebuilt level');
    });
    body.appendChild(rebuildBtn);

    const note = document.createElement('div');
    note.className = 'cwd-note';
    note.textContent = state.editSub === 'waypoint'
      ? 'Waypoint mode: Click ground to add a glowing node, drag any sphere to reshape the road spline, Shift+Click or Right-Click a sphere to delete it. Green = spawn, Orange = gate.'
      : 'Pad mode: Click empty ground to place a build pad. Click near an existing amber ring to delete it.';
    body.appendChild(note);
  }

  // --- Tab 3: Enemies ---
  function renderEnemiesTab() {
    const enemies = cw.REGISTRIES.enemies;
    const keys = Object.keys(enemies);
    if (!enemies[state.enemyId] && keys.length) state.enemyId = keys[0];
    const def = enemies[state.enemyId];
    if (!def) return;

    const topRow = document.createElement('div');
    topRow.className = 'cwd-row';
    const sel = makeSelect(keys.map(k => [k, `${enemies[k].name || k} (${k})`]), state.enemyId, val => {
      state.enemyId = val;
      renderBody();
    });
    sel.style.flex = '1';
    const cloneBtn = makeBtn('Clone', 'primary', () => {
      let n = 2;
      let newId = `${state.enemyId}_${n}`;
      while (enemies[newId]) { n++; newId = `${state.enemyId}_${n}`; }
      const copy = cloneDeep(def);
      copy.name = `${def.name || state.enemyId} ${n}`;
      enemies[newId] = copy;
      // Copy rig & eye mapping if available so clones render immediately
      const cloneRig = copy.rigTemplate || state.enemyId;
      if (typeof RIGS !== 'undefined' && RIGS[cloneRig] && !RIGS[newId]) RIGS[newId] = RIGS[cloneRig];
      if (typeof EYES !== 'undefined' && EYES[cloneRig] !== undefined && EYES[newId] === undefined) EYES[newId] = EYES[cloneRig];
      state.enemyId = newId;
      showToast(`Cloned -> ${newId}`);
      renderBody();
    });
    topRow.appendChild(sel);
    topRow.appendChild(cloneBtn);
    body.appendChild(topRow);

    const syncLive = () => cw.syncEnemyStats(state.enemyId);

    // HP
    const hpWrap = document.createElement('div');
    hpWrap.className = 'cwd-col';
    const hpLbl = document.createElement('div');
    hpLbl.className = 'cwd-lbl';
    hpLbl.innerHTML = `<span>HP</span><span class="cwd-val">${def.hp}</span>`;
    const hpInp = document.createElement('input');
    hpInp.type = 'number';
    hpInp.min = '1';
    hpInp.max = '50000';
    hpInp.step = '1';
    hpInp.value = String(def.hp);
    hpInp.addEventListener('input', () => {
      const n = Math.max(1, Number(hpInp.value) || 1);
      def.hp = n;
      hpLbl.querySelector('.cwd-val').textContent = String(n);
      syncLive();
    });
    hpWrap.appendChild(hpLbl);
    hpWrap.appendChild(hpInp);
    body.appendChild(hpWrap);

    // Speed
    body.appendChild(makeSlider('Speed', def.spd, 0.1, 6.0, 0.05, v => v.toFixed(2), v => {
      def.spd = v;
      syncLive();
    }));

    // Armor (% arrow reduction; internal def.armor is arrow damage multiplier)
    const armorPct = def.armor !== undefined && def.armor !== null ? Math.round((1 - def.armor) * 100) : 0;
    body.appendChild(makeSlider('Arrow Armor (%)', clamp(armorPct, 0, 95), 0, 95, 5, v => `${Math.round(v)}%`, v => {
      def.armor = v > 0 ? +(1 - v / 100).toFixed(2) : undefined;
      syncLive();
    }));

    // Reward (Bounty)
    const rwWrap = document.createElement('div');
    rwWrap.className = 'cwd-col';
    const rwLbl = document.createElement('div');
    rwLbl.className = 'cwd-lbl';
    rwLbl.innerHTML = `<span>Reward (Gold)</span><span class="cwd-val">${def.bounty}</span>`;
    const rwInp = document.createElement('input');
    rwInp.type = 'number';
    rwInp.min = '0';
    rwInp.max = '5000';
    rwInp.step = '1';
    rwInp.value = String(def.bounty);
    rwInp.addEventListener('input', () => {
      const n = Math.max(0, Math.round(Number(rwInp.value) || 0));
      def.bounty = n;
      rwLbl.querySelector('.cwd-val').textContent = String(n);
      syncLive();
    });
    rwWrap.appendChild(rwLbl);
    rwWrap.appendChild(rwInp);
    body.appendChild(rwWrap);

    // Scale
    body.appendChild(makeSlider('Scale', def.scale || 1, 0.3, 5.0, 0.05, v => v.toFixed(2) + 'x', v => {
      def.scale = v;
      syncLive();
    }));

    // Color Tint
    body.appendChild(makeColor('Color / Tint', rgbToHex(def.tint, [1, 1, 1]), hex => {
      def.tint = hexToRgb(hex, 1.35);
      syncLive();
    }));

    // Modular Affix Selector
    const affixesReg = (cw.REGISTRIES && cw.REGISTRIES.affixes) ? cw.REGISTRIES.affixes : {};
    const affixOpts = [['none', 'None']];
    for (const aid of Object.keys(affixesReg)) {
      affixOpts.push([aid, affixesReg[aid].name || aid]);
    }
    const affWrap = document.createElement('div');
    affWrap.className = 'cwd-col';
    const affLbl = document.createElement('div');
    affLbl.className = 'cwd-lbl';
    const curAff = (def.affix && affixesReg[def.affix]) ? def.affix : 'none';
    affLbl.innerHTML = `<span>Affix</span><span class="cwd-val">${curAff === 'none' ? 'None' : (affixesReg[curAff].name || curAff)}</span>`;
    const affDesc = document.createElement('div');
    affDesc.className = 'cwd-note';
    affDesc.style.marginTop = '2px';
    affDesc.textContent = curAff !== 'none' && affixesReg[curAff] ? (affixesReg[curAff].desc || '') : '';
    affDesc.style.display = affDesc.textContent ? 'block' : 'none';
    const affSel = makeSelect(affixOpts, curAff, val => {
      def.affix = val === 'none' ? '' : val;
      affLbl.querySelector('.cwd-val').textContent = val === 'none' ? 'None' : (affixesReg[val] ? affixesReg[val].name : val);
      affDesc.textContent = val !== 'none' && affixesReg[val] ? (affixesReg[val].desc || '') : '';
      affDesc.style.display = affDesc.textContent ? 'block' : 'none';
      syncLive();
    });
    affSel.id = 'cwd-enemy-affix';
    affWrap.appendChild(affLbl);
    affWrap.appendChild(affSel);
    affWrap.appendChild(affDesc);
    body.appendChild(affWrap);

    const sep = document.createElement('div');
    sep.className = 'cwd-sep';
    body.appendChild(sep);

    const spGrid = document.createElement('div');
    spGrid.className = 'cwd-grid2';
    spGrid.appendChild(makeBtn('Spawn 1', 'ok', () => spawnAtStart(state.enemyId, 1)));
    spGrid.appendChild(makeBtn('Spawn 5', 'primary', () => spawnAtStart(state.enemyId, 5)));
    body.appendChild(spGrid);

    const bSep = document.createElement('div');
    bSep.className = 'cwd-sep';
    body.appendChild(bSep);

    const bSec = document.createElement('div');
    bSec.className = 'cwd-sec';
    bSec.textContent = 'Quick-Spawn Bosses';
    body.appendChild(bSec);

    const bossList = [
      ['frost_warden', 'Spawn Frost Warden', '#38e8ff'],
      ['ash_broodmother', 'Spawn Ash Broodmother', '#ff6e28'],
      ['tempest_sovereign', 'Spawn Tempest Sovereign', '#7b96ff'],
    ];
    for (const [bId, bLabel, bColor] of bossList) {
      if (!enemies[bId]) continue;
      const bb = makeBtn(bLabel, '', () => spawnAtStart(bId, 1));
      bb.style.borderColor = bColor;
      bb.style.color = '#efe4cd';
      body.appendChild(bb);
    }

    const note = document.createElement('div');
    note.className = 'cwd-note';
    note.textContent = 'Edits update active enemies immediately and apply to all future spawns. Spawn buttons drop enemies at waypoints[0].';
    body.appendChild(note);
  }

  function spawnAtStart(enemyId, count) {
    const B = G.B;
    const lvl = regGetLevel(state.levelId);
    const wp0 = (lvl && Array.isArray(lvl.waypoints) && lvl.waypoints[0])
      ? (B && B.mirrored && lvl._generated ? [lvl.waypoints[0][1], lvl.waypoints[0][0]] : lvl.waypoints[0])
      : (B && B.cave ? [B.cave.x, B.cave.z] : [-14, 0]);
    const baseS = (B && B.px) ? pathNear(B, wp0[0], wp0[1], 0, B.n).s : 0.4;
    const defAffix = cw.REGISTRIES && cw.REGISTRIES.enemies[enemyId] ? cw.REGISTRIES.enemies[enemyId].affix : '';
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      const m = cw.spawnMonster(enemyId, {
        s: Math.max(0.35, baseS + i * 0.45),
        lat: rr(-0.55, 0.55),
        hpMul: 1,
        vis: true,
        atPos: wp0,
        affix: defAffix || undefined,
      });
      if (m) spawned++;
    }
    showToast(`Spawned ${spawned}× ${enemyId}`);
  }

  // --- Snapshot Storage Helpers ---
  function readSnapshots() {
    try {
      const raw = localStorage.getItem(SNAP_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) { return {}; }
  }

  function writeSnapshots(obj) {
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(obj)); return true; } catch (e) { return false; }
  }

  function clearActiveCombat() {
    if (Array.isArray(G.mons)) {
      for (const m of G.mons) { if (m && !m.dead) removeMonster(m); }
      G.mons.length = 0;
    }
    if (Array.isArray(G.men)) {
      for (const f of G.men) {
        if (!f) continue;
        f.dead = f.gone = true; f.alive = false;
        if (f.flame) { removeFlame(f.flame); f.flame = null; }
      }
      G.men.length = 0;
    }
    if (Array.isArray(G.arrows)) G.arrows.length = 0;
    if (Array.isArray(G.shells)) G.shells.length = 0;
    if (Array.isArray(G.stuck)) G.stuck.length = 0;
    if (Array.isArray(G.burnZones)) G.burnZones.length = 0;
    if (Array.isArray(G.queue)) G.queue.length = 0;
    if (typeof clearWeatherOverride === 'function') clearWeatherOverride();
    if (typeof ModifierSystem !== 'undefined' && ModifierSystem.clearAllTemp) ModifierSystem.clearAllTemp();
    G.bossAlive = false;
    G.bossDown = false;
  }

  function saveSnapshot(slotId) {
    const B = G.B;
    const snap = {
      savedAt: Date.now(),
      levelId: String(G.levelId !== undefined ? G.levelId : (G.level || 0)),
      level: G.level || 0,
      waveIndex: Math.max(0, G.k || 0),
      gold: Math.round(G.gold || 0),
      beaconHp: Math.round(G.lives || 0),
      maxBeaconHp: Math.round(G.maxLives || 20),
      artStyleId: G.artStyleId || (B && B.bio && B.bio.key) || 'ashen',
      towers: (G.towers || []).filter(t => t && t.alive).map(t => ({
        padIndex: B && Array.isArray(B.pads) ? B.pads.indexOf(t.pad) : t.idx,
        type: t.kind,
        lvl: t.lvl || 0,
        spent: t.spent || 0,
        rally: t.rally ? { x: t.rally.x, z: t.rally.z } : null,
      })),
      skillTree: {
        points: window.SkillTree ? window.SkillTree.points : 0,
        ranks: window.SkillTree ? Object.assign({}, window.SkillTree.ranks) : {},
      },
      research: (window.CastleResearch && typeof window.CastleResearch.getState === 'function')
        ? window.CastleResearch.getState()
        : null,
    };
    const all = readSnapshots();
    all[slotId] = snap;
    if (writeSnapshots(all)) {
      showToast(`Saved ${slotId}`);
      renderBody();
    } else {
      showToast('Snapshot save failed');
    }
  }

  function loadSnapshot(slotId) {
    const all = readSnapshots();
    const snap = all[slotId];
    if (!snap) { showToast(`${slotId} is empty`); return; }

    // 1. Rebuild target level cleanly (clears old towers, enemies, projectiles)
    const targetLvlId = snap.levelId !== undefined ? String(snap.levelId) : String(snap.level || 0);
    if (cw.REGISTRIES.levels[targetLvlId] !== undefined) {
      cw.rebuildLevel(targetLvlId, { banner: false });
      state.levelId = targetLvlId;
    }

    // 2. Restore SkillTree & CastleResearch & reapply ModifierSystem
    if (snap.skillTree && window.SkillTree && typeof window.SkillTree.setState === 'function') {
      window.SkillTree.setState(snap.skillTree.ranks, snap.skillTree.points);
    } else if (window.SkillTree && typeof window.SkillTree.rebuildModifiers === 'function') {
      window.SkillTree.rebuildModifiers();
    }
    if (snap.research && window.CastleResearch && typeof window.CastleResearch.setState === 'function') {
      window.CastleResearch.setState(snap.research);
    } else if (window.CastleResearch && typeof window.CastleResearch.applyModifiers === 'function') {
      window.CastleResearch.applyModifiers();
    }

    // 3. Clear intro monsters & projectiles so wave starts clean
    clearActiveCombat();

    // 4. Restore artStyleId / biome palette look
    if (snap.artStyleId) {
      G.artStyleId = snap.artStyleId;
      if (window.__cwArtStyles && window.__cwArtStyles[snap.artStyleId] && typeof cw.applyArtStyle === 'function') {
        state.biomeId = snap.artStyleId;
        cw.applyArtStyle(snap.artStyleId, { instant: true });
      } else if (cw.REGISTRIES.biomes[snap.artStyleId]) {
        state.biomeId = snap.artStyleId;
        cw.applyBiome(snap.artStyleId, { instant: true });
      }
    }

    // 5. Restore economy, beacon HP, and pre-wave state
    if (isFinite(Number(snap.level))) G.level = Number(snap.level);
    G.levelId = targetLvlId;
    G.gold = Math.max(0, Math.round(Number(snap.gold) || 0));
    UI.goldShown = G.gold;
    const baseHp = (typeof activeLevelDef === 'function' && activeLevelDef() && activeLevelDef().baseHp !== undefined) ? activeLevelDef().baseHp : 20;
    G.maxLives = Math.max(1, Math.round(typeof modGet === 'function' ? modGet('beacon.maxHp', baseHp) : (snap.maxBeaconHp || baseHp)));
    G.lives = clamp(Math.round(Number(snap.beaconHp) || G.maxLives), 0, G.maxLives);
    LT.beaconGutter = 0;

    // 6. Rebuild saved towers immediately in completed state
    const B = G.B;
    if (B && Array.isArray(B.pads) && Array.isArray(snap.towers) && typeof Tower === 'function') {
      for (const td of snap.towers) {
        const pad = B.pads[td.padIndex];
        if (!pad || pad.tower || !TOWER[td.type]) continue;
        const tw = new Tower(pad, td.type, td.padIndex);
        tw.lvl = clamp(Math.floor(Number(td.lvl) || 0), 0, 2);
        tw.spent = Number(td.spent) || (typeof towerCostAt === 'function' ? towerCostAt(TOWER[td.type], 0) : 100);
        if (td.rally && isFinite(td.rally.x) && isFinite(td.rally.z)) {
          tw.rally = { x: td.rally.x, z: td.rally.z };
        }
        tw.begin();
        tw.bt = tw.tEnd;
        tw.finish();
        tw.appear = 1;
        G.towers.push(tw);
      }
    }

    // 7. Rewind wave counter so resuming launches the saved wave immediately, and pause
    const lvlDef = activeLevelDef();
    const count = (lvlDef && lvlDef.waves && lvlDef.waves.count) || 5;
    const savedWaveIdx = Math.max(0, Math.floor(Number(snap.waveIndex) || 0));
    G.k = savedWaveIdx > 0 ? ((savedWaveIdx - 1) % count) : 0;
    G.spawning = false;
    G.bossWave = false;
    G.nextIn = 0.6;
    G.spawnsPaused = false;
    G.paused = true;
    G.phase = 'play';

    syncEditorMarkers();
    renderBody();
    showToast(`Loaded ${slotId} · Paused pre-W${savedWaveIdx || 1}`);
  }

  // --- Combat & Boss Stress Helpers ---
  function jumpToWave(targetNum) {
    const n = Math.max(1, Math.floor(Number(targetNum) || 1));
    const lvlDef = activeLevelDef();
    const count = (lvlDef && lvlDef.waves && lvlDef.waves.count) || 5;
    clearActiveCombat();
    G.phase = 'play';
    G.paused = false;
    G.spawnsPaused = false;
    G.level = Math.floor((n - 1) / count);
    G.k = (n - 1) % count;
    G.nextIn = 0;
    if (typeof startWave === 'function') startWave();
    showToast(`Jumped to Wave ${waveNumber()}`);
    renderBody();
  }

  function wipeAllEnemies() {
    const n = Array.isArray(G.mons) ? G.mons.filter(m => m && !m.dead).length : 0;
    clearActiveCombat();
    showToast(`Wiped ${n} enemies`);
    renderBody();
  }

  function maxUpgradeAllTowers() {
    let upgraded = 0;
    for (const tw of (G.towers || [])) {
      if (!tw || !tw.alive || tw.lvl >= 2) continue;
      tw.lvl = 2;
      tw.spent = (tw.def && tw.def.cost) ? tw.def.cost.reduce((a, b) => a + b, 0) : tw.spent;
      for (const m of (tw.men || [])) m.lvlUp = true;
      tw.begin();
      tw.bt = tw.tEnd;
      tw.finish();
      tw.appear = 1;
      upgraded++;
    }
    showToast(upgraded ? `Max-upgraded ${upgraded} towers` : 'All towers already max');
  }

  // --- Tab 4: Live Balance & DPS Telemetry ---
  let telTableBody = null;
  let telWaveLogEl = null;
  let telHeaders = {};

  function formatNum(v) {
    if (!isFinite(v)) return '0';
    if (v >= 10000) return (v / 1000).toFixed(1) + 'k';
    return Math.round(v).toString();
  }

  function refreshTelemetryUI() {
    if (!telTableBody || !telWaveLogEl || typeof Telemetry === 'undefined') return;
    const rows = Telemetry.getRows();
    const key = state.telSort || 'totalDamage';
    const dir = state.telDir || -1;
    rows.sort((a, b) => {
      if (key === 'name') return a.name.localeCompare(b.name) * dir;
      return ((a[key] || 0) - (b[key] || 0)) * dir;
    });
    for (const [col, th] of Object.entries(telHeaders)) {
      const arrow = col === key ? (dir < 0 ? ' ▼' : ' ▲') : '';
      th.textContent = th.dataset.label + arrow;
      th.classList.toggle('sort-active', col === key);
    }
    telTableBody.innerHTML = rows.map(r => (
      `<tr>` +
      `<td>${r.name}</td>` +
      `<td>${formatNum(r.totalDamage)}</td>` +
      `<td>${r.dps.toFixed(1)}</td>` +
      `<td>${r.totalGoldSpent > 0 ? r.efficiency.toFixed(2) : '—'}</td>` +
      `</tr>`
    )).join('');

    const log = Telemetry.waveLog || [];
    if (!log.length) {
      telWaveLogEl.innerHTML = '<div class="cwd-note">No completed waves logged yet.</div>';
    } else {
      telWaveLogEl.innerHTML = log.map(w => {
        const leakEntries = Object.entries(w.leaks || {});
        const leakHtml = leakEntries.length
          ? `<div class="cwd-wrow-leak">Leaked: ${leakEntries.map(([t, c]) => `${t}×${c}`).join(', ')}</div>`
          : `<div class="cwd-wrow-clean">Clean clear (no leaks)</div>`;
        return (
          `<div class="cwd-wrow">` +
          `<div class="cwd-wrow-top"><span>Wave ${w.wave} (Lv ${w.level})</span><span>${w.duration.toFixed(1)}s · +${w.goldEarned}g</span></div>` +
          leakHtml +
          `</div>`
        );
      }).join('');
    }
  }

  function renderTelemetryTab() {
    const hdrRow = document.createElement('div');
    hdrRow.className = 'cwd-row';
    hdrRow.style.justifyContent = 'space-between';
    const sec1 = document.createElement('div');
    sec1.className = 'cwd-sec';
    sec1.textContent = 'Tower DPS & Efficiency';
    const resetBtn = makeBtn('Reset Stats', 'warn', () => {
      if (typeof Telemetry !== 'undefined') Telemetry.reset();
      refreshTelemetryUI();
      showToast('Telemetry reset');
    });
    resetBtn.style.padding = '4px 8px';
    resetBtn.style.fontSize = '10px';
    hdrRow.appendChild(sec1);
    hdrRow.appendChild(resetBtn);
    body.appendChild(hdrRow);

    const tbl = document.createElement('table');
    tbl.className = 'cwd-tbl';
    const thead = document.createElement('thead');
    const trH = document.createElement('tr');
    telHeaders = {};
    const cols = [
      ['name', 'Tower Type'],
      ['totalDamage', 'Total Dmg'],
      ['dps', 'Live DPS'],
      ['efficiency', 'Dmg/Gold'],
    ];
    for (const [col, label] of cols) {
      const th = document.createElement('th');
      th.dataset.label = label;
      th.textContent = label;
      th.addEventListener('click', () => {
        if (state.telSort === col) state.telDir *= -1;
        else { state.telSort = col; state.telDir = col === 'name' ? 1 : -1; }
        refreshTelemetryUI();
      });
      telHeaders[col] = th;
      trH.appendChild(th);
    }
    thead.appendChild(trH);
    telTableBody = document.createElement('tbody');
    tbl.appendChild(thead);
    tbl.appendChild(telTableBody);
    body.appendChild(tbl);

    const note = document.createElement('div');
    note.className = 'cwd-note';
    note.textContent = 'Live DPS is a 5.0s rolling window. Click any column header to sort.';
    body.appendChild(note);

    const sep = document.createElement('div');
    sep.className = 'cwd-sep';
    body.appendChild(sep);

    const sec2 = document.createElement('div');
    sec2.className = 'cwd-sec';
    sec2.textContent = 'Wave Log';
    body.appendChild(sec2);

    telWaveLogEl = document.createElement('div');
    telWaveLogEl.className = 'cwd-wlog';
    body.appendChild(telWaveLogEl);

    refreshTelemetryUI();
  }

  // --- Tab 5: Director / I/O ---
  function renderDirectorTab() {
    // Section 1: Mid-Run State Snapshots
    const snapSec = document.createElement('div');
    snapSec.className = 'cwd-sec';
    snapSec.textContent = 'Mid-Run Snapshots';
    body.appendChild(snapSec);

    const allSnaps = readSnapshots();
    for (const slotId of ['Slot 1', 'Slot 2', 'Slot 3']) {
      const s = allSnaps[slotId];
      const row = document.createElement('div');
      row.className = 'cwd-slot';
      const info = document.createElement('div');
      info.className = 'cwd-slot-info';
      const nm = document.createElement('div');
      nm.className = 'cwd-slot-name';
      nm.textContent = slotId;
      const meta = document.createElement('div');
      meta.className = 'cwd-slot-meta';
      meta.textContent = s
        ? `Lv ${s.levelId} · W${s.waveIndex || 1} · ${s.gold}g · ${s.beaconHp}hp · ${(s.towers || []).length} twr`
        : 'Empty';
      info.appendChild(nm);
      info.appendChild(meta);

      const btns = document.createElement('div');
      btns.className = 'cwd-slot-btns';
      btns.appendChild(makeBtn('Save', 'primary', () => saveSnapshot(slotId)));
      const loadBtn = makeBtn('Load', s ? 'ok' : '', () => loadSnapshot(slotId));
      if (!s) loadBtn.disabled = true;
      btns.appendChild(loadBtn);

      row.appendChild(info);
      row.appendChild(btns);
      body.appendChild(row);
    }

    const sep0 = document.createElement('div');
    sep0.className = 'cwd-sep';
    body.appendChild(sep0);

    // Section 2: Combat & Boss Stress-Test Controls
    const sec1 = document.createElement('div');
    sec1.className = 'cwd-sec';
    sec1.textContent = 'Combat & Boss Stress-Test';
    body.appendChild(sec1);

    const jumpRow = document.createElement('div');
    jumpRow.className = 'cwd-row';
    const jumpInp = document.createElement('input');
    jumpInp.type = 'number';
    jumpInp.min = '1';
    jumpInp.max = '999';
    jumpInp.step = '1';
    jumpInp.value = String(typeof waveNumber === 'function' ? waveNumber() : Math.max(1, G.k || 1));
    jumpInp.title = 'Target wave number';
    jumpInp.style.flex = '1';
    const goBtn = makeBtn('Go', 'primary', () => jumpToWave(jumpInp.value));
    const jLbl = document.createElement('span');
    jLbl.style.cssText = 'font-size:10px;color:#a79e8a;text-transform:uppercase;white-space:nowrap;';
    jLbl.textContent = 'Wave';
    jumpRow.appendChild(jLbl);
    jumpRow.appendChild(jumpInp);
    jumpRow.appendChild(goBtn);
    body.appendChild(jumpRow);

    body.appendChild(makeBtn('Force Boss Ability', 'warn', () => {
      const fn = (typeof forceBossAbility === 'function') ? forceBossAbility : cw.forceBossAbility;
      const res = fn ? fn() : null;
      if (res) showToast(`${res.bossName}: ${res.abilityName}`);
      else showToast('No active boss on field');
    }));

    const godLbl = document.createElement('label');
    godLbl.className = 'cwd-chk';
    const godChk = document.createElement('input');
    godChk.type = 'checkbox';
    godChk.checked = !!G.godMode;
    godChk.addEventListener('change', () => {
      G.godMode = godChk.checked;
      if (G.godMode) { G.lives = G.maxLives; LT.beaconGutter = 0; }
      showToast(G.godMode ? 'God Mode: ON' : 'God Mode: OFF');
    });
    const godTxt = document.createElement('span');
    godTxt.textContent = 'God Mode (Infinite Beacon HP)';
    godLbl.appendChild(godChk);
    godLbl.appendChild(godTxt);
    body.appendChild(godLbl);

    const stressGrid = document.createElement('div');
    stressGrid.className = 'cwd-grid2';
    stressGrid.appendChild(makeBtn('Wipe Enemies', 'warn', wipeAllEnemies));
    stressGrid.appendChild(makeBtn('Max Towers', 'ok', maxUpgradeAllTowers));
    body.appendChild(stressGrid);

    body.appendChild(makeBtn('Spawn Mixed Assault Wave', 'primary', () => {
      if (typeof spawnMonster !== 'function' || !G || !G.B) {
        showToast('Game board not ready');
        return;
      }
      const mix = [
        ['shield_phalanx', 0.8],
        ['ironclad_ram', 1.2],
        ['war_drummer', 1.7],
        ['aegis_weaver', 2.2],
        ['phase_wraith', 2.6],
        ['ash_necromancer', 3.1],
        ['cinder_wyvern', 0.9],
        ['cinder_wyvern', 1.6],
        ['sky_dropper', 2.1],
        ['storm_manta', 2.8],
        ['dread_gargoyle', 3.4],
      ];
      let n = 0;
      for (const [id, s] of mix) {
        const m = spawnMonster(id, { s, hpMul: 1, vis: true });
        if (m) n++;
      }
      showToast(`Spawned Mixed Assault (${n} foes: ground + support + air)`);
    }));

    const castleGrid = document.createElement('div');
    castleGrid.className = 'cwd-grid2';
    castleGrid.appendChild(makeBtn('Max All Castle Add-ons', 'ok', () => {
      if (typeof CastleSystem !== 'undefined' && CastleSystem.maxAllAddons) {
        const built = CastleSystem.maxAllAddons();
        showToast(built > 0 ? `Built ${built} castle add-ons` : 'All 10 castle add-ons already built');
      }
    }));
    castleGrid.appendChild(makeBtn('Test Castle Breach (10 Enemies Near Gate)', 'warn', () => {
      if (typeof CastleSystem !== 'undefined' && CastleSystem.testBreach) {
        const n = CastleSystem.testBreach(10);
        showToast(`Spawned ${n} enemies near gate`);
      }
    }));
    body.appendChild(castleGrid);

    const btnGrid = document.createElement('div');
    btnGrid.className = 'cwd-grid2';
    btnGrid.appendChild(makeBtn('+500 Gold', 'ok', () => {
      G.gold += 500;
      UI.goldShown = G.gold;
      showToast('+500 Gold');
    }));
    btnGrid.appendChild(makeBtn('Heal Beacon', 'primary', () => {
      G.lives = G.maxLives;
      LT.beaconGutter = 0;
      showToast('Beacon healed');
    }));
    body.appendChild(btnGrid);

    const pauseGrid = document.createElement('div');
    pauseGrid.className = 'cwd-grid2';
    pauseGrid.appendChild(makeBtn(G.paused ? 'Resume Game' : 'Pause Game', G.paused ? 'ok active' : '', () => {
      G.paused = !G.paused;
      showToast(G.paused ? 'Game paused' : 'Game resumed');
      renderBody();
    }));
    pauseGrid.appendChild(makeBtn(G.spawnsPaused ? 'Resume Spawns' : 'Pause Spawns', G.spawnsPaused ? 'warn active' : 'warn', () => {
      G.spawnsPaused = !G.spawnsPaused;
      showToast(G.spawnsPaused ? 'Spawns paused' : 'Spawns resumed');
      renderBody();
    }));
    body.appendChild(pauseGrid);

    const spBtn = makeBtn('+10 Skill Points', 'primary', () => {
      if (window.SkillTree && window.SkillTree.addPoints) {
        window.SkillTree.addPoints(10);
        showToast(`+10 SP (Total: ${window.SkillTree.points})`);
      }
    });
    body.appendChild(spBtn);

    const rpGrid = document.createElement('div');
    rpGrid.className = 'cwd-grid2';
    rpGrid.appendChild(makeBtn('+20 RP', 'primary', () => {
      if (window.CastleResearch && window.CastleResearch.addRP) {
        window.CastleResearch.addRP(20);
        showToast(`+20 RP (Total: ${window.CastleResearch.rp})`);
      }
    }));
    rpGrid.appendChild(makeBtn('Unlock All Research', 'ok', () => {
      if (window.CastleResearch && window.CastleResearch.unlockAll) {
        window.CastleResearch.unlockAll();
        showToast('All Castle Research unlocked');
      }
    }));
    body.appendChild(rpGrid);

    const resetBtn = makeBtn(
      state.confirmClear ? 'Click Again to Wipe Save' : 'Reset Skill Tree / Clear Save',
      state.confirmClear ? 'warn active' : 'warn',
      () => {
        if (!state.confirmClear) {
          state.confirmClear = true;
          renderBody();
          setTimeout(() => { if (state.confirmClear) { state.confirmClear = false; if (state.open && state.tab === 'director') renderBody(); } }, 3500);
          return;
        }
        state.confirmClear = false;
        if (window.SkillTree && window.SkillTree.hardClear) window.SkillTree.hardClear();
        try {
          localStorage.removeItem('cinderwatch.best');
          localStorage.removeItem(SNAP_KEY);
        } catch (e) {}
        G.best = 0;
        showToast('Cleared skill tree & saves');
        renderBody();
      }
    );
    body.appendChild(resetBtn);

    body.appendChild(makeSlider('Time Scale', G.timeScale || 1, 0.5, 4.0, 0.1, v => v.toFixed(1) + 'x', v => {
      G.timeScale = v;
    }));

    const sep = document.createElement('div');
    sep.className = 'cwd-sep';
    body.appendChild(sep);

    const sec2 = document.createElement('div');
    sec2.className = 'cwd-sec';
    sec2.textContent = 'Config JSON I/O';
    body.appendChild(sec2);

    const serialize = () => JSON.stringify(window.__cwRegistries, null, 2);

    body.appendChild(makeBtn('Export JSON', 'primary', () => {
      try {
        const blob = new Blob([serialize()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'holdfast-config.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Exported JSON');
      } catch (err) {
        showToast('Export failed');
      }
    }));

    const ioGrid = document.createElement('div');
    ioGrid.className = 'cwd-grid2';
    ioGrid.appendChild(makeBtn('Copy JSON', '', async () => {
      const txt = serialize();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
        } else {
          const ta = document.createElement('textarea');
          ta.value = txt;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast('Copied JSON');
      } catch (err) {
        showToast('Copy failed');
      }
    }));
    ioGrid.appendChild(makeBtn('Import JSON', 'ok', () => {
      fileInput.value = '';
      fileInput.click();
    }));
    body.appendChild(ioGrid);

    const note = document.createElement('div');
    note.className = 'cwd-note';
    note.textContent = 'Exports and imports biomes, levels (waypoints, pads, waves), and enemies from window.__cwRegistries.';
    body.appendChild(note);
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (!data || typeof data !== 'object') throw new Error('Invalid JSON');
        const reg = window.__cwRegistries;
        for (const section of ['biomes', 'levels', 'enemies']) {
          if (data[section] && typeof data[section] === 'object') {
            for (const k of Object.keys(reg[section])) delete reg[section][k];
            Object.assign(reg[section], data[section]);
          }
        }
        // Keep enemy RIGS/EYES mappings alive for any cloned/imported custom enemy ids
        if (typeof RIGS !== 'undefined') {
          for (const id of Object.keys(reg.enemies)) {
            const rk = reg.enemies[id].rigTemplate || id;
            if (!reg.enemies[id].rigTemplate) reg.enemies[id].rigTemplate = id;
            if (!RIGS[id] && !reg.enemies[id].isBoss) RIGS[id] = RIGS[rk] || RIGS.skel;
          }
        }
        if (typeof EYES !== 'undefined') {
          for (const id of Object.keys(reg.enemies)) {
            const rk = reg.enemies[id].rigTemplate || id;
            if (EYES[id] === undefined) EYES[id] = EYES[rk] !== undefined ? EYES[rk] : EYES.skel;
          }
        }
        if (typeof ensureLevelEnv === 'function') {
          for (const id of Object.keys(reg.levels)) ensureLevelEnv(reg.levels[id]);
        }
        if (typeof EnvironmentSystem !== 'undefined' && EnvironmentSystem.saveToStorage) {
          EnvironmentSystem.saveToStorage();
        }
        if (reg.levels[state.levelId] === undefined) state.levelId = Object.keys(reg.levels)[0] || '0';
        if (reg.biomes[state.biomeId] === undefined) state.biomeId = Object.keys(reg.biomes)[0] || 'ashen';
        if (reg.enemies[state.enemyId] === undefined) state.enemyId = Object.keys(reg.enemies)[0] || 'skel';
        cw.rebuildLevel(state.levelId, { banner: false });
        if (reg.biomes[state.biomeId]) cw.applyBiome(state.biomeId, { instant: true });
        syncEditorMarkers();
        renderBody();
        showToast('Imported config JSON');
      } catch (err) {
        console.error('[Cinderwatch Dev] Import JSON error:', err);
        showToast('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  });

  // =========================================================================
  // Visual Debug Overlays (Dedicated THREE.Group) + Profiler + Free-Cam
  // =========================================================================
  const debugGroup = new THREE.Group();
  debugGroup.renderOrder = 10;
  R.scene.add(debugGroup);

  const rangeGroup = new THREE.Group();
  rangeGroup.visible = false;
  debugGroup.add(rangeGroup);

  const hitboxGroup = new THREE.Group();
  hitboxGroup.visible = false;
  debugGroup.add(hitboxGroup);

  const heatGroup = new THREE.Group();
  heatGroup.visible = false;
  debugGroup.add(heatGroup);

  // Reusable scratch objects for zero-GC per-frame debug updates
  const _dMat = new THREE.Matrix4();
  const _dPos = new THREE.Vector3();
  const _dQuat = new THREE.Quaternion();
  const _dScl = new THREE.Vector3();
  const _dCol = new THREE.Color();
  const _dEuler = new THREE.Euler();

  // Unit ring & disc geometries
  const unitRingGeo = new THREE.RingGeometry(0.955, 1.0, 48);
  unitRingGeo.rotateX(-PI / 2);
  const unitFillGeo = new THREE.CircleGeometry(1.0, 48);
  unitFillGeo.rotateX(-PI / 2);

  // Range ring pool (rebuilt on tower count/range change)
  let rangeKey = '';
  const RANGE_COLORS = { archer: 0x62ff9e, bombard: 0xff9a3c, spire: 0x5ea8ff, guard: 0xffe066 };

  function syncRangeRings() {
    if (!state.showRanges) return;
    const towers = (G.towers || []).filter(t => t && t.alive);
    const key = towers.map(t => `${t.idx}:${t.kind}:${t.lvl}:${(typeof towerRange === 'function' ? towerRange(t.kind, t.lvl) : 0).toFixed(2)}`).join('|');
    if (key === rangeKey) return;
    rangeKey = key;
    while (rangeGroup.children.length) {
      const ch = rangeGroup.children.pop();
      if (ch.material) ch.material.dispose();
    }
    for (const tw of towers) {
      const r = Math.max(0.5, typeof towerRange === 'function' ? towerRange(tw.kind, tw.lvl) : (tw.range || 5));
      const col = RANGE_COLORS[tw.kind] || (TOWER[tw.kind] && typeof towerColorHex === 'function' ? towerColorHex(TOWER[tw.kind], '#55d8ff') : 0x55d8ff);
      const fillMat = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: 0.08, side: THREE.DoubleSide,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      });
      const fill = new THREE.Mesh(unitFillGeo, fillMat);
      fill.position.set(tw.x, (tw.y || 0) + 0.11, tw.z);
      fill.scale.set(r, 1, r);
      fill.renderOrder = 10;
      const edgeMat = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
      });
      const edge = new THREE.Mesh(unitRingGeo, edgeMat);
      edge.position.set(tw.x, (tw.y || 0) + 0.13, tw.z);
      edge.scale.set(r, 1, r);
      edge.renderOrder = 10;
      rangeGroup.add(fill, edge);
    }
  }

  // Hitboxes (single InstancedMesh), Road Spline Line, Infantry Rally/Aggro Radii
  const MAX_HITBOX = 200;
  const hbGeo = new THREE.SphereGeometry(1, 8, 6);
  const hbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7, depthWrite: false });
  const hbInst = new THREE.InstancedMesh(hbGeo, hbMat, MAX_HITBOX);
  hbInst.count = 0;
  hbInst.frustumCulled = false;
  hbInst.renderOrder = 11;
  hitboxGroup.add(hbInst);

  const AGGRO_MAX = 80;
  const aggroMat = new THREE.MeshBasicMaterial({
    color: 0xffe066, transparent: true, opacity: 0.58, side: THREE.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
  });
  const aggroInst = new THREE.InstancedMesh(unitRingGeo, aggroMat, AGGRO_MAX);
  aggroInst.count = 0;
  aggroInst.frustumCulled = false;
  aggroInst.renderOrder = 10;
  hitboxGroup.add(aggroInst);

  let splineLine = null;
  let splineBoardRef = null;
  let splineLen = -1;

  function syncRoadSpline() {
    const B = G.B;
    if (!B || !B.ax || !B.az) return;
    if (B === splineBoardRef && B.n === splineLen && splineLine) return;
    splineBoardRef = B;
    splineLen = B.n;
    if (splineLine) {
      hitboxGroup.remove(splineLine);
      splineLine.geometry.dispose();
      splineLine.material.dispose();
      splineLine = null;
    }
    const pts = [];
    for (let i = 0; i < B.n; i++) {
      const x = B.ax[i], z = B.az[i];
      const y = (B.heightAt ? B.heightAt(x, z) : 0) + 0.24;
      pts.push(new THREE.Vector3(x, y, z));
    }
    if (pts.length >= 2) {
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      const m = new THREE.LineBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.92, depthTest: false });
      splineLine = new THREE.Line(g, m);
      splineLine.renderOrder = 12;
      hitboxGroup.add(splineLine);
    }
  }

  function syncHitboxes() {
    if (!state.showHitboxes) return;
    syncRoadSpline();
    let hc = 0;
    const mons = G.mons || [];
    for (let i = 0; i < mons.length && hc < MAX_HITBOX; i++) {
      const m = mons[i];
      if (!m || m.dead) continue;
      const rad = Math.max(0.18, m.rad || (m.def && m.def.rad) || 0.35);
      const hh = m.hitH || 0.5;
      _dPos.set(m.x, (m.y || 0) + hh * 0.55, m.z);
      _dQuat.identity();
      _dScl.set(rad, Math.max(rad, hh * 0.65), rad);
      _dMat.compose(_dPos, _dQuat, _dScl);
      hbInst.setMatrixAt(hc, _dMat);
      if (m.def && m.def.boss) _dCol.setHex(0xff3864);
      else if (m.fly) _dCol.setHex(0xffe066);
      else _dCol.setHex(0x38ff9c);
      hbInst.setColorAt(hc, _dCol);
      hc++;
    }
    hbInst.count = hc;
    if (hbInst.instanceMatrix) hbInst.instanceMatrix.needsUpdate = true;
    if (hbInst.instanceColor) hbInst.instanceColor.needsUpdate = true;

    // Guard tower rally radius + footman aggro rings
    let ac = 0;
    for (const tw of (G.towers || [])) {
      if (!tw || !tw.alive || tw.kind !== 'guard' || ac >= AGGRO_MAX) continue;
      const r = typeof towerRange === 'function' ? towerRange('guard', tw.lvl) : (tw.range || 3.4);
      const rx = tw.rally ? tw.rally.x : tw.x;
      const rz = tw.rally ? tw.rally.z : tw.z;
      const ry = (G.B && G.B.heightAt ? G.B.heightAt(rx, rz) : (tw.y || 0)) + 0.16;
      _dMat.compose(_dPos.set(rx, ry, rz), _dQuat.identity(), _dScl.set(r, 1, r));
      aggroInst.setMatrixAt(ac++, _dMat);
    }
    for (const f of (G.men || [])) {
      if (!f || f.dead || ac >= AGGRO_MAX) continue;
      const r = 2.4;
      _dMat.compose(_dPos.set(f.x, (f.y || 0) + 0.14, f.z), _dQuat.identity(), _dScl.set(r, 1, r));
      aggroInst.setMatrixAt(ac++, _dMat);
    }
    aggroInst.count = ac;
    if (aggroInst.instanceMatrix) aggroInst.instanceMatrix.needsUpdate = true;
  }

  // Kill Heatmap (single InstancedMesh of glowing red/orange dots, ring buffer)
  const MAX_HEAT = 1500;
  const heatGeo = new THREE.CircleGeometry(0.32, 10);
  heatGeo.rotateX(-PI / 2);
  const heatMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const heatInst = new THREE.InstancedMesh(heatGeo, heatMat, MAX_HEAT);
  heatInst.count = 0;
  heatInst.frustumCulled = false;
  heatInst.renderOrder = 11;
  heatGroup.add(heatInst);
  let heatCursor = 0;
  let heatTotal = 0;

  function recordKillHeat(x, y, z, isBoss) {
    if (!isFinite(x) || !isFinite(z)) return;
    if (typeof recordKillHeatPoint === 'function') recordKillHeatPoint(x, z, isBoss);
    const sc = isBoss ? 2.4 : (0.78 + Math.random() * 0.42);
    _dPos.set(x + (Math.random() - 0.5) * 0.18, (y || 0) + 0.12, z + (Math.random() - 0.5) * 0.18);
    _dQuat.identity();
    _dScl.set(sc, 1, sc);
    _dMat.compose(_dPos, _dQuat, _dScl);
    heatInst.setMatrixAt(heatCursor, _dMat);
    if (isBoss) _dCol.setRGB(1.0, 0.85, 0.18);
    else if (Math.random() < 0.45) _dCol.setRGB(1.0, 0.24, 0.08);
    else _dCol.setRGB(1.0, 0.48, 0.08);
    heatInst.setColorAt(heatCursor, _dCol);
    heatCursor = (heatCursor + 1) % MAX_HEAT;
    heatTotal = Math.min(MAX_HEAT, heatTotal + 1);
    state.heatCount = heatTotal;
    heatInst.count = heatTotal;
    if (heatInst.instanceMatrix) heatInst.instanceMatrix.needsUpdate = true;
    if (heatInst.instanceColor) heatInst.instanceColor.needsUpdate = true;
  }
  window.recordKillHeat = recordKillHeat;

  function clearHeatmap() {
    if (typeof clearKillHeatPoints === 'function') clearKillHeatPoints();
    heatCursor = 0;
    heatTotal = 0;
    state.heatCount = 0;
    heatInst.count = 0;
    if (heatInst.instanceMatrix) heatInst.instanceMatrix.needsUpdate = true;
    showToast('Heatmap cleared');
    if (state.open && state.tab === 'debug') renderBody();
  }

  // --- Performance Profiler (sampled every 250ms right after renderer.render) ---
  let profLastTs = 0;
  let profFrameSum = 0;
  let profFrameCount = 0;

  R.onPostRender = (renderer, sceneCalls, sceneTris) => {
    const dtMs = (R.rawFrameDt || 0.016) * 1000;
    profFrameSum += dtMs;
    profFrameCount++;
    if (!state.showProfiler || state.cleanCapture) return;
    const now = performance.now();
    if (now - profLastTs < 250) return;
    profLastTs = now;
    const avgMs = profFrameCount > 0 ? profFrameSum / profFrameCount : dtMs;
    const fps = avgMs > 0.01 ? 1000 / avgMs : 0;
    profFrameSum = 0;
    profFrameCount = 0;

    const calls = sceneCalls !== undefined ? sceneCalls : (renderer.info.render.calls || 0);
    const tris = sceneTris !== undefined ? sceneTris : (renderer.info.render.triangles || 0);
    const geos = renderer.info.memory ? renderer.info.memory.geometries : 0;
    const texs = renderer.info.memory ? renderer.info.memory.textures : 0;
    const ents = (G.mons ? G.mons.length : 0) + (G.arrows ? G.arrows.length : 0) + (G.shells ? G.shells.length : 0) + (G.men ? G.men.length : 0);

    pFps.textContent = fps.toFixed(0);
    pFps.className = 'cwp-v ' + (fps >= 50 ? 'ok' : fps >= 30 ? 'warn' : 'bad');
    pMs.textContent = avgMs.toFixed(1) + 'ms';
    pCalls.textContent = String(calls);
    pCalls.className = 'cwp-v ' + (calls > 300 ? 'bad' : calls > 150 ? 'warn' : 'ok');
    pTris.textContent = tris >= 1000 ? (tris / 1000).toFixed(1) + 'k' : String(tris);
    pMem.textContent = `${geos}/${texs}`;
    pEnts.textContent = String(ents);
  };

  // --- Free-Cam (PerspectiveCamera + WASD / Q/E / Right-click mouse-look) ---
  let freeCam = null;
  let savedCamState = null;
  let fcYaw = 0;
  let fcPitch = -0.55;
  let fcLooking = false;
  let fcLastX = 0;
  let fcLastY = 0;
  const fcKeys = new Set();
  const _fcFwd = new THREE.Vector3();
  const _fcRight = new THREE.Vector3();
  const _fcUp = new THREE.Vector3(0, 1, 0);

  function setFreeCam(next) {
    const want = !!next;
    if (want === state.freeCam) return;
    state.freeCam = want;
    if (want) {
      savedCamState = {
        x: CAM.x, y: CAM.y, z: CAM.z, zoom: CAM.zoom,
        man: CAM.man, mx: CAM.mx, mz: CAM.mz, mzoom: CAM.mzoom,
      };
      const aspect = Math.max(0.2, (R.dw || window.innerWidth) / Math.max(1, R.dh || window.innerHeight));
      freeCam = new THREE.PerspectiveCamera(52, aspect, 0.25, 260);
      freeCam.rotation.order = 'YXZ';
      const dist = 28;
      const e = CAM.elev || 0.66;
      const yw = CAM.yaw || PI / 4;
      freeCam.position.set(
        CAM.x + Math.cos(e) * Math.sin(yw) * dist,
        Math.max(3, CAM.y + Math.sin(e) * dist),
        CAM.z + Math.cos(e) * Math.cos(yw) * dist
      );
      freeCam.lookAt(CAM.x, CAM.y + 0.8, CAM.z);
      _dEuler.setFromQuaternion(freeCam.quaternion, 'YXZ');
      fcPitch = _dEuler.x;
      fcYaw = _dEuler.y;
      R.camOverride = freeCam;
      if (typeof UI !== 'undefined' && UI.keys && UI.keys.clear) UI.keys.clear();
      showToast('Free-Cam ON · WASD/QE + RMB Look');
    } else {
      fcKeys.clear();
      fcLooking = false;
      R.camOverride = null;
      if (savedCamState) {
        CAM.man = savedCamState.man;
        CAM.mx = savedCamState.mx;
        CAM.mz = savedCamState.mz;
        CAM.mzoom = savedCamState.mzoom;
        CAM.x = savedCamState.x;
        CAM.y = savedCamState.y;
        CAM.z = savedCamState.z;
        CAM.zoom = savedCamState.zoom;
        savedCamState = null;
      }
      freeCam = null;
      showToast('Free-Cam OFF · Isometric restored');
    }
    if (state.open && state.tab === 'debug') renderBody();
  }

  window.addEventListener('keydown', e => {
    if (!state.freeCam || isTypingTarget(document.activeElement) || isTypingTarget(e.target)) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      fcKeys.add(e.code);
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', e => { fcKeys.delete(e.code); });
  window.addEventListener('blur', () => { fcKeys.clear(); fcLooking = false; });

  window.addEventListener('pointerdown', e => {
    if (!state.freeCam || e.button !== 2) return;
    if (e.target && e.target.closest && e.target.closest('#cw-devpanel, #cw-dev-toggle')) return;
    fcLooking = true;
    fcLastX = e.clientX;
    fcLastY = e.clientY;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  window.addEventListener('pointermove', e => {
    if (!state.freeCam || !fcLooking) return;
    const dx = e.clientX - fcLastX;
    const dy = e.clientY - fcLastY;
    fcLastX = e.clientX;
    fcLastY = e.clientY;
    fcYaw -= dx * 0.0045;
    fcPitch = clamp(fcPitch - dy * 0.0045, -PI * 0.49, PI * 0.49);
    e.stopPropagation();
  }, true);
  window.addEventListener('pointerup', e => {
    if (e.button === 2 && fcLooking) { fcLooking = false; }
  }, true);
  window.addEventListener('wheel', e => {
    if (!state.freeCam || !freeCam) return;
    if (e.target && e.target.closest && e.target.closest('#cw-devpanel, #cw-dev-toggle')) return;
    freeCam.getWorldDirection(_fcFwd);
    freeCam.position.addScaledVector(_fcFwd, -Math.sign(e.deltaY) * 2.2);
    e.preventDefault();
    e.stopPropagation();
  }, { passive: false, capture: true });

  // Unified per-frame debug tick (runs even when game is paused)
  R.onDebugTick = (dt) => {
    rangeGroup.visible = state.showRanges;
    hitboxGroup.visible = state.showHitboxes;
    heatGroup.visible = state.showHeatmap;
    if (state.showRanges) syncRangeRings();
    if (state.showHitboxes) syncHitboxes();
    if (state.freeCam && freeCam) {
      const aspect = Math.max(0.2, (R.dw || window.innerWidth) / Math.max(1, R.dh || window.innerHeight));
      if (Math.abs(freeCam.aspect - aspect) > 0.001) {
        freeCam.aspect = aspect;
        freeCam.updateProjectionMatrix();
      }
      freeCam.rotation.set(fcPitch, fcYaw, 0, 'YXZ');
      const spd = (state.freeCamSpeed || 14) * (fcKeys.has('ShiftLeft') || fcKeys.has('ShiftRight') ? 2.4 : 1.0) * Math.min(0.05, dt || 0.016);
      freeCam.getWorldDirection(_fcFwd);
      _fcRight.crossVectors(_fcFwd, _fcUp).normalize();
      if (fcKeys.has('KeyW')) freeCam.position.addScaledVector(_fcFwd, spd);
      if (fcKeys.has('KeyS')) freeCam.position.addScaledVector(_fcFwd, -spd);
      if (fcKeys.has('KeyD')) freeCam.position.addScaledVector(_fcRight, spd);
      if (fcKeys.has('KeyA')) freeCam.position.addScaledVector(_fcRight, -spd);
      if (fcKeys.has('KeyE')) freeCam.position.y += spd;
      if (fcKeys.has('KeyQ')) freeCam.position.y -= spd;
      freeCam.updateMatrixWorld(true);
    }
  };

  function makeCheckRow(label, checked, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'cwd-chk';
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.checked = !!checked;
    inp.addEventListener('change', () => onChange(inp.checked));
    const sp = document.createElement('span');
    sp.textContent = label;
    lbl.appendChild(inp);
    lbl.appendChild(sp);
    return lbl;
  }

  // --- Tab 5: Debug / Cam ---
  function renderDebugTab() {
    const sec1 = document.createElement('div');
    sec1.className = 'cwd-sec';
    sec1.textContent = 'Visual Debug Overlays';
    body.appendChild(sec1);

    body.appendChild(makeCheckRow('All Range Rings', state.showRanges, v => {
      state.showRanges = v;
      rangeKey = '';
      rangeGroup.visible = v;
      if (v) syncRangeRings();
    }));
    body.appendChild(makeCheckRow('Hitboxes & Path Spline', state.showHitboxes, v => {
      state.showHitboxes = v;
      hitboxGroup.visible = v;
      if (v) syncHitboxes();
    }));
    body.appendChild(makeCheckRow(`Kill Heatmap (${state.heatCount} dots)`, state.showHeatmap, v => {
      state.showHeatmap = v;
      heatGroup.visible = v;
    }));
    body.appendChild(makeBtn('Clear Heatmap', 'warn', clearHeatmap));

    const sep1 = document.createElement('div');
    sep1.className = 'cwd-sep';
    body.appendChild(sep1);

    const sec2 = document.createElement('div');
    sec2.className = 'cwd-sec';
    sec2.textContent = 'Performance Profiler';
    body.appendChild(sec2);

    body.appendChild(makeCheckRow('Show Top-Left Profiler Bar', state.showProfiler, v => {
      state.showProfiler = v;
      syncProfilerVis();
      showToast(v ? 'Profiler visible' : 'Profiler hidden');
    }));

    const pNote = document.createElement('div');
    pNote.className = 'cwd-note';
    pNote.textContent = 'Samples every 250ms post-render. Draw Calls highlight yellow >150 and red >300.';
    body.appendChild(pNote);

    const sep2 = document.createElement('div');
    sep2.className = 'cwd-sep';
    body.appendChild(sep2);

    const sec3 = document.createElement('div');
    sec3.className = 'cwd-sec';
    sec3.textContent = 'Free-Cam & Capture';
    body.appendChild(sec3);

    body.appendChild(makeCheckRow('Free-Cam (Perspective Fly)', state.freeCam, v => {
      setFreeCam(v);
    }));
    body.appendChild(makeSlider('Fly Speed', state.freeCamSpeed, 4, 36, 1, v => v + ' u/s', v => {
      state.freeCamSpeed = v;
    }));

    body.appendChild(makeBtn('Clean Capture Mode (Shift+H)', 'primary', () => {
      setCleanCapture(!state.cleanCapture);
    }));

    const cNote = document.createElement('div');
    cNote.className = 'cwd-note';
    cNote.textContent = 'Free-Cam: WASD move, Q/E down/up, Shift sprint, Right-click drag mouse-look, Wheel zoom. Press Shift+H anytime to hide/restore HUD, DEV button, drawer, and profiler.';
    body.appendChild(cNote);
  }

  function renderBody() {
    body.innerHTML = '';
    telTableBody = null;
    telWaveLogEl = null;
    if (state.tab === 'biomes') renderBiomesTab();
    else if (state.tab === 'level') renderLevelTab();
    else if (state.tab === 'enemies') renderEnemiesTab();
    else if (state.tab === 'telemetry') renderTelemetryTab();
    else if (state.tab === 'debug') renderDebugTab();
    else if (state.tab === 'director') renderDirectorTab();
    syncTelTimer();
  }

  window.__cwDev = {
    get open() { return state.open; },
    get editMode() { return state.editMode; },
    get freeCam() { return state.freeCam; },
    get cleanCapture() { return state.cleanCapture; },
    setOpen,
    setEditMode,
    setFreeCam,
    setCleanCapture,
    setProfiler(v) { state.showProfiler = !!v; syncProfilerVis(); },
    setDebugOverlay(name, v) {
      if (name === 'ranges') { state.showRanges = !!v; rangeKey = ''; rangeGroup.visible = state.showRanges; if (v) syncRangeRings(); }
      else if (name === 'hitboxes') { state.showHitboxes = !!v; hitboxGroup.visible = state.showHitboxes; if (v) syncHitboxes(); }
      else if (name === 'heatmap') { state.showHeatmap = !!v; heatGroup.visible = state.showHeatmap; }
    },
    clearHeatmap,
    setTab(t) { state.tab = t; updateTabUI(); renderBody(); },
    saveSnapshot,
    loadSnapshot,
    jumpToWave,
    wipeAllEnemies,
    maxUpgradeAllTowers,
    refresh() { syncEditorMarkers(); if (state.open) renderBody(); },
  };

  if (state.open) {
    setOpen(true);
  } else {
    updateTabUI();
  }
  console.log('[DevPanel] Ready');
}
