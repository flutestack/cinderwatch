
// Collapsible Level Designer Overlay (Terrain Sculpting, Water, Bridges & JSON I/O)
// Loaded after 75-devpanel.js. Keeps Dev Panel intact and isolates inputs from gameplay.

function initLevelDesigner() {
  if (typeof document === 'undefined' || !document.head || !document.body) return null;
  if (document.getElementById('cw-level-designer')) return window.__cwLevelDesigner;

  const state = {
    open: false,
    tool: 'none', // 'none' | 'raise' | 'lower' | 'pond' | 'river' | 'bridge'
    radius: 3.4,
    strength: 0.65,
    pondRadius: 2.6,
    pondDepth: 0.68,
    riverWidth: 2.4,
    riverDepth: 0.72,
    bridgeStyle: 'timber',
    riverDraft: [],
    sculpting: false,
    lastSculptAt: 0,
  };

  let previewLine = null;
  let brushRing = null;
  let toastTimer = 0;

  const raycaster = (typeof THREE !== 'undefined' && THREE.Raycaster) ? new THREE.Raycaster() : null;
  const ndc = (typeof THREE !== 'undefined' && THREE.Vector2) ? new THREE.Vector2() : null;
  const groundPlane = (typeof THREE !== 'undefined' && THREE.Plane && THREE.Vector3)
    ? new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    : null;
  const hitPt = (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null;

  // --- Styles (solid rgba surfaces, no backdrop-filter over WebGL) ---
  const style = document.createElement('style');
  style.textContent = `
#cw-level-designer, #cw-level-designer * { box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
#cw-ld-toggle {
  position: fixed; top: 82px; right: 78px;
  z-index: 99998; pointer-events: auto;
  appearance: none;
  padding: 7px 12px;
  font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  letter-spacing: 0.12em; text-transform: uppercase;
  color: #a8e4ff; background: rgba(12, 19, 30, 0.92);
  border: 1.5px solid rgba(94, 200, 255, 0.65);
  border-radius: 6px; cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.52);
  transition: right 0.18s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s, color 0.15s;
}
#cw-ld-toggle:hover, #cw-ld-toggle.active { color: #08121a; background: #5ec8ff; border-color: #c2eeff; }
#cw-devpanel.open ~ #cw-ld-toggle { right: calc(min(340px, 92vw) + 78px); }
#cw-level-designer {
  position: fixed; top: 118px; right: 12px; width: 286px; max-width: calc(100vw - 24px);
  max-height: calc(100vh - 132px);
  z-index: 99997; display: none; flex-direction: column;
  background: rgba(10, 14, 22, 0.94);
  border: 1px solid rgba(94, 200, 255, 0.36);
  border-radius: 8px;
  color: #e8eef5; font-size: 11px; line-height: 1.35;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.62);
  overflow: hidden;
  pointer-events: auto;
  user-select: none;
}
#cw-level-designer.open { display: flex; }
#cw-devpanel.open ~ #cw-level-designer { right: calc(min(340px, 92vw) + 12px); }
.cwld-hdr {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 10px;
  background: rgba(16, 24, 38, 0.95);
  border-bottom: 1px solid rgba(94, 200, 255, 0.22);
}
.cwld-title { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: #5ec8ff; text-transform: uppercase; }
.cwld-close {
  background: transparent; border: 1px solid rgba(94, 200, 255, 0.28); color: #9eb4c8;
  width: 22px; height: 22px; border-radius: 4px; cursor: pointer; font-size: 13px; line-height: 1;
}
.cwld-close:hover { color: #fff; border-color: #5ec8ff; }
.cwld-body { padding: 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 9px; }
.cwld-sec { font-size: 10px; font-weight: 700; color: #8fd2ff; letter-spacing: 0.08em; text-transform: uppercase; margin-top: 2px; border-bottom: 1px solid rgba(94, 200, 255, 0.14); padding-bottom: 3px; }
.cwld-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
.cwld-grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
.cwld-btn {
  appearance: none; padding: 6px 6px; font-size: 10.5px; font-weight: 600;
  color: #dce9f5; background: rgba(24, 34, 52, 0.9);
  border: 1px solid rgba(94, 200, 255, 0.24); border-radius: 5px;
  cursor: pointer; text-align: center;
}
.cwld-btn:hover { background: rgba(38, 56, 84, 0.95); border-color: rgba(94, 200, 255, 0.55); }
.cwld-btn.active { color: #06121b; background: #5ec8ff; border-color: #c2eeff; }
.cwld-btn.warn { color: #ffd4b0; border-color: rgba(255, 138, 76, 0.35); background: rgba(46, 26, 22, 0.88); }
.cwld-btn.warn:hover { background: rgba(74, 38, 30, 0.95); border-color: rgba(255, 138, 76, 0.7); }
.cwld-btn.good { color: #d8ffe4; border-color: rgba(92, 220, 140, 0.38); background: rgba(20, 44, 34, 0.9); }
.cwld-btn.good:hover { background: rgba(30, 68, 50, 0.96); }
.cwld-row { display: flex; flex-direction: column; gap: 3px; }
.cwld-lbl { display: flex; justify-content: space-between; font-size: 10px; color: #b5c6d8; }
.cwld-lbl span:last-child { color: #5ec8ff; font-weight: 700; }
.cwld-range { width: 100%; accent-color: #5ec8ff; cursor: pointer; margin: 0; }
.cwld-sel {
  width: 100%; padding: 5px 6px; font-size: 11px; color: #e8eef5;
  background: rgba(18, 26, 40, 0.95); border: 1px solid rgba(94, 200, 255, 0.32); border-radius: 4px;
}
.cwld-note { font-size: 10px; color: #8da2b8; line-height: 1.3; }
.cwld-toast {
  position: fixed; bottom: 18px; right: 18px; z-index: 100000;
  padding: 6px 12px; border-radius: 5px; font: 600 11px/1.2 ui-monospace, Menlo, monospace;
  color: #e6f7ff; background: rgba(14, 26, 42, 0.95); border: 1px solid rgba(94, 200, 255, 0.55);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); display: none; pointer-events: none;
}
body.cw-menu-active #cw-ld-toggle,
body.cw-clean-capture #cw-ld-toggle, body.cw-clean-capture #cw-level-designer { display: none !important; }
`;
  document.head.appendChild(style);

  // --- DOM ---
  const toggleBtn = document.createElement('button');
  toggleBtn.id = 'cw-ld-toggle';
  toggleBtn.type = 'button';
  toggleBtn.textContent = 'TERRAIN';
  toggleBtn.title = 'Toggle Level Designer (Terrain, Water, Bridges)';

  const panel = document.createElement('div');
  panel.id = 'cw-level-designer';
  panel.innerHTML = `
    <div class="cwld-hdr">
      <div class="cwld-title">Level Designer</div>
      <button type="button" class="cwld-close" title="Close">&times;</button>
    </div>
    <div class="cwld-body">
      <div class="cwld-sec">Sculpt Terrain</div>
      <div class="cwld-grid3">
        <button type="button" class="cwld-btn" data-tool="none">Pan</button>
        <button type="button" class="cwld-btn" data-tool="raise">Raise Hill</button>
        <button type="button" class="cwld-btn" data-tool="lower">Lower</button>
      </div>
      <div class="cwld-row">
        <div class="cwld-lbl"><span>Brush Radius</span><span id="cwld-rad-v">3.4</span></div>
        <input id="cwld-rad" class="cwld-range" type="range" min="1.2" max="9.0" step="0.2" value="3.4">
      </div>
      <div class="cwld-row">
        <div class="cwld-lbl"><span>Brush Strength</span><span id="cwld-str-v">0.65</span></div>
        <input id="cwld-str" class="cwld-range" type="range" min="0.15" max="2.0" step="0.05" value="0.65">
      </div>
      <button type="button" class="cwld-btn warn" id="cwld-flatten">Flatten Terrain</button>

      <div class="cwld-sec">Water (Ponds &amp; Rivers)</div>
      <div class="cwld-grid">
        <button type="button" class="cwld-btn" data-tool="pond">Place Pond</button>
        <button type="button" class="cwld-btn" data-tool="river">Draw River</button>
      </div>
      <div class="cwld-row">
        <div class="cwld-lbl"><span>Pond Radius / River Width</span><span id="cwld-wr-v">2.6</span></div>
        <input id="cwld-wr" class="cwld-range" type="range" min="1.2" max="6.0" step="0.2" value="2.6">
      </div>
      <div class="cwld-row">
        <div class="cwld-lbl"><span>Water Depth</span><span id="cwld-wd-v">0.70</span></div>
        <input id="cwld-wd" class="cwld-range" type="range" min="0.3" max="1.8" step="0.05" value="0.70">
      </div>
      <div class="cwld-grid" id="cwld-river-actions" style="display:none;">
        <button type="button" class="cwld-btn good" id="cwld-river-finish">Finish River (0)</button>
        <button type="button" class="cwld-btn" id="cwld-river-undo">Undo Point</button>
      </div>
      <button type="button" class="cwld-btn warn" id="cwld-clear-water">Clear Water</button>

      <div class="cwld-sec">Bridges</div>
      <select id="cwld-bridge-style" class="cwld-sel">
        <option value="timber">Timber Bridge</option>
        <option value="stone_arch">Stone Arch Bridge</option>
        <option value="iron_truss">Iron Truss Bridge</option>
      </select>
      <div class="cwld-grid">
        <button type="button" class="cwld-btn good" id="cwld-auto-bridge">Auto-Place Bridges</button>
        <button type="button" class="cwld-btn" data-tool="bridge">Manual Bridge</button>
      </div>
      <button type="button" class="cwld-btn warn" id="cwld-clear-bridges">Clear Bridges</button>

      <div class="cwld-sec">Wave Builder</div>
      <div class="cwld-grid">
        <select id="cwld-wb-enemy" class="cwld-sel"></select>
        <input id="cwld-wb-count" class="cwld-sel" type="number" min="1" max="50" value="4" title="Count">
      </div>
      <button type="button" class="cwld-btn good" id="cwld-wb-add">Add Group to Wave 1</button>
      <div class="cwld-note" id="cwld-wb-info">Includes all built-in, Set 1/2, and Enemy Maker units.</div>

      <div class="cwld-sec">Level JSON</div>
      <div class="cwld-grid">
        <button type="button" class="cwld-btn" id="cwld-export">Export JSON</button>
        <button type="button" class="cwld-btn" id="cwld-import">Import JSON</button>
      </div>
      <div class="cwld-note" id="cwld-hint">Select a tool above, then click on the battlefield. Changes auto-save to localStorage.</div>
    </div>
  `;

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.style.display = 'none';

  const toast = document.createElement('div');
  toast.className = 'cwld-toast';

  document.body.appendChild(toggleBtn);
  document.body.appendChild(panel);
  document.body.appendChild(fileInput);
  document.body.appendChild(toast);

  function showToast(msg) {
    toast.textContent = msg;
    toast.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.style.display = 'none'; }, 1800);
  }

  function envSys() {
    return typeof EnvironmentSystem !== 'undefined' ? EnvironmentSystem : window.EnvironmentSystem;
  }

  function updateUI() {
    panel.classList.toggle('open', state.open);
    toggleBtn.classList.toggle('active', state.open);
    panel.querySelectorAll('[data-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tool') === state.tool);
    });
    const riverActions = panel.querySelector('#cwld-river-actions');
    const finishBtn = panel.querySelector('#cwld-river-finish');
    if (riverActions) riverActions.style.display = (state.tool === 'river' || state.riverDraft.length > 0) ? 'grid' : 'none';
    if (finishBtn) finishBtn.textContent = `Finish River (${state.riverDraft.length})`;

    const hint = panel.querySelector('#cwld-hint');
    if (hint) {
      const hints = {
        none: 'Pan mode: normal gameplay controls active.',
        raise: 'Click or drag on the terrain to raise smooth hills.',
        lower: 'Click or drag on the terrain to carve valleys.',
        pond: 'Click anywhere on the terrain to place a pond.',
        river: 'Click multiple points to draw a river, then click Finish River.',
        bridge: 'Click on or near the road to place an aligned bridge.',
      };
      hint.textContent = hints[state.tool] || hints.none;
    }
    if (state.tool !== 'raise' && state.tool !== 'lower' && brushRing) {
      brushRing.visible = false;
    }
  }

  function setTool(tool) {
    state.tool = tool || 'none';
    updateUI();
  }

  function setOpen(open) {
    state.open = !!open;
    if (!state.open && state.tool !== 'none') {
      state.tool = 'none';
      if (brushRing) brushRing.visible = false;
    }
    updateUI();
  }

  // --- Preview Helpers ---
  function ensurePreviewLine() {
    if (previewLine || typeof THREE === 'undefined' || !R || !R.scene) return;
    const geo = new THREE.BufferGeometry();
    const mat = new THREE.LineBasicMaterial({ color: 0x5ec8ff, transparent: true, opacity: 0.9 });
    previewLine = new THREE.Line(geo, mat);
    previewLine.frustumCulled = false;
    previewLine.renderOrder = 10;
    R.scene.add(previewLine);
  }

  function updateRiverPreview() {
    if (!state.riverDraft.length) {
      if (previewLine) previewLine.visible = false;
      return;
    }
    ensurePreviewLine();
    if (!previewLine) return;
    const arr = [];
    for (const p of state.riverDraft) {
      const y = (typeof getTerrainHeight === 'function' ? getTerrainHeight(p[0], p[1]) : 0) + 0.35;
      arr.push(p[0], y, p[1]);
    }
    previewLine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    previewLine.visible = true;
  }

  function ensureBrushRing() {
    if (brushRing || typeof THREE === 'undefined' || !R || !R.scene) return;
    const geo = new THREE.RingGeometry(0.92, 1.0, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x5ec8ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
    brushRing = new THREE.Mesh(geo, mat);
    brushRing.visible = false;
    brushRing.renderOrder = 10;
    R.scene.add(brushRing);
  }

  function raycastGround(e) {
    if (!raycaster || !ndc || !R || !R.cam || !R.canvas) return null;
    const rect = R.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, R.cam);

    // Try hitting chunk meshes first for accurate height placement
    if (typeof G !== 'undefined' && G.B && G.B.pieces) {
      const targets = [];
      for (const pc of G.B.pieces) if (pc.kind === 'chunk' && pc.mesh) targets.push(pc.mesh);
      if (targets.length) {
        const hits = raycaster.intersectObjects(targets, false);
        if (hits.length) {
          return { x: hits[0].point.x, y: hits[0].point.y, z: hits[0].point.z };
        }
      }
    }
    if (groundPlane && hitPt && raycaster.ray.intersectPlane(groundPlane, hitPt)) {
      return { x: hitPt.x, y: hitPt.y, z: hitPt.z };
    }
    return null;
  }

  function insideUI(e) {
    const t = e && e.target;
    return !!(t && t.closest && t.closest('#cw-level-designer, #cw-ld-toggle, #cw-devpanel, #cw-dev-toggle'));
  }

  function applyToolAt(pt) {
    const sys = envSys();
    if (!sys || !pt) return;
    if (state.tool === 'raise') {
      sys.sculptHill(pt.x, pt.z, state.radius, state.strength * 0.45);
    } else if (state.tool === 'lower') {
      sys.sculptHill(pt.x, pt.z, state.radius, -state.strength * 0.45);
    } else if (state.tool === 'pond') {
      sys.addPond(pt.x, pt.z, { rx: state.pondRadius, rz: state.pondRadius * 0.85, depth: state.pondDepth });
      showToast('Placed pond');
    } else if (state.tool === 'river') {
      state.riverDraft.push([pt.x, pt.z]);
      updateRiverPreview();
      updateUI();
    } else if (state.tool === 'bridge') {
      const b = sys.addManualBridge(pt.x, pt.z, state.bridgeStyle);
      showToast(b ? `Placed ${state.bridgeStyle} bridge` : 'Bridge failed');
    }
  }

  // --- Wire Controls ---
  toggleBtn.addEventListener('click', () => setOpen(!state.open));
  panel.querySelector('.cwld-close').addEventListener('click', () => setOpen(false));
  panel.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => setTool(btn.getAttribute('data-tool')));
  });

  const radEl = panel.querySelector('#cwld-rad');
  const radVal = panel.querySelector('#cwld-rad-v');
  radEl.addEventListener('input', () => {
    state.radius = parseFloat(radEl.value) || 3.4;
    radVal.textContent = state.radius.toFixed(1);
    if (brushRing) brushRing.scale.set(state.radius, 1, state.radius);
  });

  const strEl = panel.querySelector('#cwld-str');
  const strVal = panel.querySelector('#cwld-str-v');
  strEl.addEventListener('input', () => {
    state.strength = parseFloat(strEl.value) || 0.65;
    strVal.textContent = state.strength.toFixed(2);
  });

  const wrEl = panel.querySelector('#cwld-wr');
  const wrVal = panel.querySelector('#cwld-wr-v');
  wrEl.addEventListener('input', () => {
    const v = parseFloat(wrEl.value) || 2.6;
    state.pondRadius = v;
    state.riverWidth = v;
    wrVal.textContent = v.toFixed(1);
  });

  const wdEl = panel.querySelector('#cwld-wd');
  const wdVal = panel.querySelector('#cwld-wd-v');
  wdEl.addEventListener('input', () => {
    const v = parseFloat(wdEl.value) || 0.7;
    state.pondDepth = v;
    state.riverDepth = v;
    wdVal.textContent = v.toFixed(2);
  });

  panel.querySelector('#cwld-bridge-style').addEventListener('change', e => {
    state.bridgeStyle = e.target.value;
  });

  panel.querySelector('#cwld-flatten').addEventListener('click', () => {
    const sys = envSys();
    if (sys) { sys.flattenTerrain(); showToast('Terrain flattened'); }
  });

  panel.querySelector('#cwld-river-finish').addEventListener('click', () => {
    const sys = envSys();
    if (state.riverDraft.length < 2) {
      showToast('Add at least 2 points for a river');
      return;
    }
    if (sys) {
      sys.addRiver(state.riverDraft, { width: state.riverWidth, depth: state.riverDepth });
      state.riverDraft.length = 0;
      updateRiverPreview();
      updateUI();
      showToast('River placed');
    }
  });

  panel.querySelector('#cwld-river-undo').addEventListener('click', () => {
    state.riverDraft.pop();
    updateRiverPreview();
    updateUI();
  });

  panel.querySelector('#cwld-clear-water').addEventListener('click', () => {
    const sys = envSys();
    state.riverDraft.length = 0;
    updateRiverPreview();
    if (sys) { sys.clearWater(); showToast('Cleared water'); }
  });

  panel.querySelector('#cwld-auto-bridge').addEventListener('click', () => {
    const sys = envSys();
    if (!sys) return;
    const placed = sys.autoPlaceBridges(null, null, state.bridgeStyle);
    showToast(placed.length ? `Auto-placed ${placed.length} ${state.bridgeStyle} bridge(s)` : 'No road-water crossings found');
  });

  panel.querySelector('#cwld-clear-bridges').addEventListener('click', () => {
    const sys = envSys();
    if (sys) { sys.clearBridges(); showToast('Cleared bridges'); }
  });

  panel.querySelector('#cwld-export').addEventListener('click', () => {
    const sys = envSys();
    if (!sys) return;
    const json = sys.exportEnvironmentJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cinderwatch-level-${typeof G !== 'undefined' ? (G.levelId || G.level || 0) : 0}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported level JSON');
  });

  panel.querySelector('#cwld-import').addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const sys = envSys();
        if (sys) sys.importEnvironmentJSON(String(reader.result || '{}'));
        showToast('Imported level environment');
      } catch (err) {
        console.error('[LevelDesigner] Import failed:', err);
        showToast('Invalid level JSON');
      }
    };
    reader.readAsText(file);
  });

  // --- Pointer Sculpting & Placement ---
  window.addEventListener('pointerdown', e => {
    if (!state.open || state.tool === 'none' || e.button !== 0 || insideUI(e)) return;
    const pt = raycastGround(e);
    if (!pt) return;
    e.preventDefault();
    applyToolAt(pt);
    if (state.tool === 'raise' || state.tool === 'lower') {
      state.sculpting = true;
      state.lastSculptAt = performance.now();
    }
  }, { passive: false });

  window.addEventListener('pointermove', e => {
    if (!state.open || state.tool === 'none' || insideUI(e)) {
      if (brushRing) brushRing.visible = false;
      return;
    }
    const pt = raycastGround(e);
    if (!pt) return;
    if (state.tool === 'raise' || state.tool === 'lower') {
      ensureBrushRing();
      if (brushRing) {
        brushRing.visible = true;
        brushRing.position.set(pt.x, (typeof getTerrainHeight === 'function' ? getTerrainHeight(pt.x, pt.z) : 0) + 0.12, pt.z);
        brushRing.scale.set(state.radius, 1, state.radius);
        if (brushRing.material) brushRing.material.color.setHex(state.tool === 'raise' ? 0x5ec8ff : 0xff9b5e);
      }
      if (state.sculpting) {
        const now = performance.now();
        if (now - state.lastSculptAt > 55) {
          state.lastSculptAt = now;
          applyToolAt(pt);
        }
      }
    }
  });

  window.addEventListener('pointerup', () => { state.sculpting = false; });

  const wbEnemyEl = panel.querySelector('#cwld-wb-enemy');
  const wbCountEl = panel.querySelector('#cwld-wb-count');
  const wbInfoEl = panel.querySelector('#cwld-wb-info');
  function refreshWaves() {
    if (!wbEnemyEl || !window.__cwRegistries || !window.__cwRegistries.enemies) return;
    const prev = wbEnemyEl.value;
    const enemies = window.__cwRegistries.enemies;
    const keys = Object.keys(enemies);
    wbEnemyEl.innerHTML = keys.map(k => `<option value="${k}">${enemies[k].name || k}</option>`).join('');
    if (prev && enemies[prev]) wbEnemyEl.value = prev;
  }
  refreshWaves();

  const wbAddBtn = panel.querySelector('#cwld-wb-add');
  if (wbAddBtn) {
    wbAddBtn.addEventListener('click', () => {
      const lvl = (typeof regGetLevel === 'function') ? regGetLevel(typeof G !== 'undefined' ? (G.levelId !== undefined ? G.levelId : G.level) : '0') : null;
      if (!lvl || !lvl.waves) return;
      if (!Array.isArray(lvl.waves.custom)) lvl.waves.custom = [[]];
      const ty = wbEnemyEl.value || 'skel';
      const cnt = Math.max(1, Math.min(50, Math.round(Number(wbCountEl.value) || 4)));
      lvl.waves.custom[0].push({ type: ty, count: cnt, gap: 0.65 });
      if (wbInfoEl) wbInfoEl.textContent = `Wave 1 now has ${lvl.waves.custom[0].length} group(s).`;
      showToast(`Added ${cnt}x ${ty} to Wave 1`);
    });
  }

  window.__cwLevelDesigner = {
    open: () => { setOpen(true); refreshWaves(); },
    close: () => setOpen(false),
    toggle: () => { const next = !state.open; setOpen(next); if (next) refreshWaves(); },
    setTool,
    refreshWaves,
    toolActive: () => state.open && state.tool !== 'none',
    get state() { return state; },
  };
  updateUI();
  console.log('[LevelDesigner] Ready');
  return window.__cwLevelDesigner;
}
