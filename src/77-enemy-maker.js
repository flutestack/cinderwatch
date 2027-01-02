
// Enemy Maker UI & Trait/Ability Editor
// Loaded after 76-level-designer.js. Syncs directly with window.__cwRegistries.enemies.

const ENEMY_ABILITY_OPTIONS = [
  { key: 'none',              label: 'None (Standard)' },
  { key: 'siegeMult',         label: 'Siege Multiplier (3x Barricades & Gate)' },
  { key: 'onDeathSplit',      label: 'On-Death Split (Spawns Magma Minis)' },
  { key: 'onDeathExplode',    label: 'On-Death Explode (AoE vs Infantry & Traps)' },
  { key: 'onDeathToxicCloud', label: 'On-Death Toxic Cloud (Damages Melee)' },
  { key: 'frontShield',       label: 'Front Shield (Blocks Shots for Allies)' },
  { key: 'trapLeap',          label: 'Trap Leap (Hops Trenches/Tar/Caltrops)' },
  { key: 'burrow',            label: 'Burrow (Untargetable 2.5s; no Bridges)' },
  { key: 'mortarStun',        label: 'Mortar Stun (Telegraphed 2s Tower Disable)' },
  { key: 'aegisShield',       label: 'Aegis Shield (Shields 2 Nearest Allies / 4s)' },
  { key: 'speedAura',         label: 'Speed Aura (+35% Speed to Nearby Allies)' },
  { key: 'phaseBlink',        label: 'Phase Blink (Blink +2.5u & Cleanse / 30% HP)' },
  { key: 'resurrectHusks',    label: 'Resurrect Husks (Raises 2 Ash Husks)' },
  { key: 'dropRaiders',       label: 'Drop Raiders (4 Rats at 50% HP & Death)' },
  { key: 'staticSlow',        label: 'Static Slow (-25% Tower Fire Rate, 3s)' },
  { key: 'stoneForm',         label: 'Stone Form (Land, -80% Dmg & Heal at 40%)' },
];

function resolveEnemyRigKey(raw) {
  if (typeof resolveRigKey === 'function') return resolveRigKey(raw);
  if (!raw) return 'skel';
  const k = String(raw);
  if (k === 'skeleton') return 'skel';
  if (k === 'bone_giant') return 'giant';
  return k;
}

function initEnemyMaker() {
  if (typeof document === 'undefined' || !document.head || !document.body) return null;
  if (document.getElementById('cw-enemy-maker')) return window.__cwEnemyMaker;

  const STORAGE_KEY = 'cinderwatch.customEnemies.v1';
  const state = { open: false, selectedId: 'ironclad_ram' };

  // Ensure pristine built-in enemy snapshots exist before loading any localStorage overrides
  if (!window.__cwDefaultEnemies && window.__cwRegistries && window.__cwRegistries.enemies) {
    const snap = {};
    for (const k of Object.keys(window.__cwRegistries.enemies)) {
      snap[k] = JSON.parse(JSON.stringify(window.__cwRegistries.enemies[k]));
    }
    window.__cwDefaultEnemies = snap;
  }
  const defaultEnemies = window.__cwDefaultEnemies || {};

  function cloneEnemyDef(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function applyRigBinding(enemyId, rigKey) {
    const rk = resolveEnemyRigKey(rigKey || enemyId);
    const defaultRigs = (typeof window !== 'undefined' && window.__cwDefaultRigs) ? window.__cwDefaultRigs : null;
    const defaultEyes = (typeof window !== 'undefined' && window.__cwDefaultEyes) ? window.__cwDefaultEyes : null;
    if (typeof RIGS !== 'undefined') {
      const fn = (defaultRigs && defaultRigs[rk]) || RIGS[rk];
      if (fn) RIGS[enemyId] = fn;
    }
    if (typeof EYES !== 'undefined') {
      const eyeVal = (defaultEyes && defaultEyes[rk] !== undefined) ? defaultEyes[rk] : EYES[rk];
      if (eyeVal !== undefined) EYES[enemyId] = eyeVal;
    }
  }

  function saveCustomEnemies() {
    try {
      if (typeof localStorage === 'undefined' || !window.__cwRegistries) return;
      const enemies = window.__cwRegistries.enemies;
      const out = {};
      for (const id of Object.keys(enemies)) {
        const def = enemies[id];
        if (!def) continue;
        if (def.custom) {
          out[id] = def;
        } else if (defaultEnemies[id]) {
          if (JSON.stringify(def) !== JSON.stringify(defaultEnemies[id])) {
            out[id] = def;
          }
        } else if (def.traits || def.ability || def.affix) {
          out[id] = def;
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
    } catch (e) {}
  }

  function loadCustomEnemies() {
    try {
      if (typeof localStorage === 'undefined' || !window.__cwRegistries) return;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      const enemies = window.__cwRegistries.enemies;
      let cleaned = false;

      for (const id of Object.keys(data)) {
        const entry = data[id];
        if (!entry || typeof entry !== 'object') continue;
        const orig = defaultEnemies[id];

        if (orig && !entry.custom) {
          const savedRig = resolveEnemyRigKey(entry.rigTemplate);
          // Sanitize stale overrides that accidentally defaulted non-skeleton built-in enemies to 'skel'/'skeleton'
          if (!entry.rigTemplate || (id !== 'skel' && savedRig === 'skel' && !entry._rigUserSet)) {
            entry.rigTemplate = orig.rigTemplate || id;
            cleaned = true;
          } else if (entry.rigTemplate !== savedRig) {
            entry.rigTemplate = savedRig;
            cleaned = true;
          }
          // Preserve boss metadata & object-typed signature ability if an earlier save stripped them
          if (orig.isBoss && entry.isBoss === undefined) {
            entry.isBoss = orig.isBoss;
            entry.boss = orig.boss;
            cleaned = true;
          }
          if (orig.bossArchetype && !entry.bossArchetype) {
            entry.bossArchetype = orig.bossArchetype;
            cleaned = true;
          }
          if (orig.ability && typeof orig.ability === 'object' && (!entry.ability || typeof entry.ability !== 'object')) {
            entry.ability = cloneEnemyDef(orig.ability);
            cleaned = true;
          }
        }

        const tpl = resolveEnemyRigKey(entry.rigTemplate || (orig && orig.rigTemplate) || id);
        if (!entry.rigTemplate) entry.rigTemplate = tpl;
        enemies[id] = entry;
        applyRigBinding(id, tpl);
      }

      if (cleaned) saveCustomEnemies();
    } catch (e) {}
  }

  loadCustomEnemies();

  const style = document.createElement('style');
  style.textContent = `
#cw-enemy-maker, #cw-enemy-maker * { box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
#cw-em-toggle {
  position: fixed; top: 82px; right: 162px;
  z-index: 99998; pointer-events: auto;
  appearance: none; padding: 7px 12px;
  font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  letter-spacing: 0.12em; text-transform: uppercase;
  color: #ffc8b0; background: rgba(24, 14, 16, 0.92);
  border: 1.5px solid rgba(255, 118, 76, 0.65);
  border-radius: 6px; cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.52);
  transition: right 0.18s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s, color 0.15s;
}
#cw-em-toggle:hover, #cw-em-toggle.active { color: #160909; background: #ff7b52; border-color: #ffd5c2; }
#cw-devpanel.open ~ #cw-em-toggle { right: calc(min(340px, 92vw) + 162px); }
#cw-enemy-maker {
  position: fixed; top: 118px; right: 12px; width: 300px; max-width: calc(100vw - 24px);
  max-height: calc(100vh - 132px);
  z-index: 99997; display: none; flex-direction: column;
  background: rgba(16, 12, 16, 0.95);
  border: 1px solid rgba(255, 118, 76, 0.4);
  border-radius: 8px;
  color: #f4e8e2; font-size: 11px; line-height: 1.35;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.62);
  overflow: hidden; pointer-events: auto;
}
#cw-enemy-maker.open { display: flex; }
#cw-devpanel.open ~ #cw-enemy-maker { right: calc(min(340px, 92vw) + 12px); }
.cwem-hdr { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; background: rgba(28, 18, 22, 0.96); border-bottom: 1px solid rgba(255, 118, 76, 0.25); }
.cwem-title { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: #ff8e66; text-transform: uppercase; }
.cwem-close { background: transparent; border: 1px solid rgba(255, 118, 76, 0.3); color: #cca89c; width: 22px; height: 22px; border-radius: 4px; cursor: pointer; }
.cwem-body { padding: 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
.cwem-sec { font-size: 10px; font-weight: 700; color: #ffb294; letter-spacing: 0.08em; text-transform: uppercase; border-bottom: 1px solid rgba(255, 118, 76, 0.16); padding-bottom: 2px; }
.cwem-inp, .cwem-sel { width: 100%; padding: 5px 6px; font-size: 11px; color: #f6ece6; background: rgba(26, 20, 26, 0.95); border: 1px solid rgba(255, 118, 76, 0.32); border-radius: 4px; }
.cwem-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.cwem-chk { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: #ebd8ce; cursor: pointer; }
.cwem-btn { appearance: none; padding: 6px 8px; font-size: 10.5px; font-weight: 700; color: #ffece2; background: rgba(54, 28, 28, 0.92); border: 1px solid rgba(255, 118, 76, 0.42); border-radius: 5px; cursor: pointer; }
.cwem-btn:hover { background: rgba(86, 40, 36, 0.96); }
.cwem-btn.ok { color: #d6ffe2; background: rgba(20, 48, 34, 0.92); border-color: rgba(92, 224, 140, 0.45); }
.cwem-btn.warn { color: #ffd9b8; background: rgba(58, 36, 18, 0.92); border-color: rgba(240, 168, 86, 0.45); }
.cwem-btn.warn:hover { background: rgba(86, 52, 24, 0.96); }
.cwem-note { font-size: 10px; color: #bfa69e; line-height: 1.3; }
body.cw-menu-active #cw-em-toggle,
body.cw-clean-capture #cw-em-toggle, body.cw-clean-capture #cw-enemy-maker { display: none !important; }
`;
  document.head.appendChild(style);

  const toggleBtn = document.createElement('button');
  toggleBtn.id = 'cw-em-toggle';
  toggleBtn.type = 'button';
  toggleBtn.textContent = 'ENEMIES';
  toggleBtn.title = 'Open Enemy Maker & Traits Editor';

  const panel = document.createElement('div');
  panel.id = 'cw-enemy-maker';
  panel.innerHTML = `
    <div class="cwem-hdr">
      <div class="cwem-title">Enemy Maker</div>
      <button type="button" class="cwem-close">&times;</button>
    </div>
    <div class="cwem-body">
      <div class="cwem-sec">Select Enemy</div>
      <select id="cwem-select" class="cwem-sel"></select>
      <div class="cwem-grid">
        <div><div class="cwem-note">Name</div><input id="cwem-name" class="cwem-inp" type="text"></div>
        <div><div class="cwem-note">Rig Template</div><select id="cwem-rig" class="cwem-sel"></select></div>
      </div>
      <div class="cwem-grid">
        <div><div class="cwem-note">HP</div><input id="cwem-hp" class="cwem-inp" type="number" min="1" max="50000"></div>
        <div><div class="cwem-note">Speed</div><input id="cwem-spd" class="cwem-inp" type="number" min="0.2" max="6" step="0.05"></div>
      </div>
      <label class="cwem-chk"><input type="checkbox" id="cwem-flying"><span>Is Flying (hover +3.5, bypass traps &amp; guards)</span></label>
      <div class="cwem-sec">Primary Ability</div>
      <select id="cwem-ability" class="cwem-sel"></select>
      <div class="cwem-sec">Monster Affix</div>
      <select id="cwem-affix" class="cwem-sel"></select>
      <div class="cwem-sec">Traits</div>
      <div id="cwem-traits" style="display:flex;flex-direction:column;gap:4px;"></div>
      <div class="cwem-grid">
        <button type="button" class="cwem-btn ok" id="cwem-save">Apply &amp; Save</button>
        <button type="button" class="cwem-btn" id="cwem-spawn">Test Spawn</button>
      </div>
      <div class="cwem-grid">
        <button type="button" class="cwem-btn" id="cwem-new">+ Create Custom</button>
        <button type="button" class="cwem-btn warn" id="cwem-reset">Reset Enemy to Default</button>
      </div>
      <div class="cwem-note" id="cwem-status">All traits sync live to the Dev Panel and Wave Builder.</div>
    </div>
  `;

  document.body.appendChild(toggleBtn);
  document.body.appendChild(panel);

  const selEl = panel.querySelector('#cwem-select');
  const nameEl = panel.querySelector('#cwem-name');
  const rigEl = panel.querySelector('#cwem-rig');
  const hpEl = panel.querySelector('#cwem-hp');
  const spdEl = panel.querySelector('#cwem-spd');
  const abEl = panel.querySelector('#cwem-ability');
  const affEl = panel.querySelector('#cwem-affix');
  const flyEl = panel.querySelector('#cwem-flying');
  const traitsEl = panel.querySelector('#cwem-traits');
  const statusEl = panel.querySelector('#cwem-status');

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function populateRigSelect() {
    const reg = (typeof window !== 'undefined' && window.__cwRigTemplates) ? window.__cwRigTemplates : {};
    const groupOrder = (typeof window !== 'undefined' && Array.isArray(window.__cwRigTemplateGroups))
      ? window.__cwRigTemplateGroups
      : ['Base', 'Siege / Swarm', 'Arcane / Flying', 'Bosses'];
    const byGroup = {};
    for (const g of groupOrder) byGroup[g] = [];
    const seen = new Set();

    for (const key of Object.keys(reg)) {
      const entry = reg[key];
      if (!entry) continue;
      const id = entry.id || key;
      if (seen.has(id)) continue;
      seen.add(id);
      const grp = entry.group || 'Base';
      if (!byGroup[grp]) byGroup[grp] = [];
      byGroup[grp].push({ id, label: entry.label || id });
    }

    // Safety fallback: include any extra RIGS keys not listed in __cwRigTemplates
    if (typeof RIGS !== 'undefined') {
      const aliases = (typeof window !== 'undefined' && window.__cwRigAliases) ? window.__cwRigAliases : { skeleton: 'skel', bone_giant: 'giant' };
      for (const rk of Object.keys(RIGS)) {
        if (aliases[rk] || seen.has(rk)) continue;
        seen.add(rk);
        if (!byGroup.Base) byGroup.Base = [];
        byGroup.Base.push({ id: rk, label: rk });
      }
    }

    const parts = [];
    for (const grp of Object.keys(byGroup)) {
      const list = byGroup[grp];
      if (!list || !list.length) continue;
      parts.push(`<optgroup label="${escHtml(grp)}">${list.map(t => `<option value="${escHtml(t.id)}">${escHtml(t.label)}</option>`).join('')}</optgroup>`);
    }
    rigEl.innerHTML = parts.join('');
  }

  // Populate static option lists & dynamic grouped rig templates
  abEl.innerHTML = ENEMY_ABILITY_OPTIONS.map(o => `<option value="${o.key}">${o.label}</option>`).join('');
  populateRigSelect();
  const affReg = (window.__cwRegistries && window.__cwRegistries.affixes) ? window.__cwRegistries.affixes : {};
  affEl.innerHTML = ['<option value="none">None</option>']
    .concat(Object.keys(affReg).map(k => `<option value="${k}">${affReg[k].name || k} — ${affReg[k].short || k}</option>`))
    .join('');

  const traitCheckDefs = ENEMY_ABILITY_OPTIONS.filter(o => o.key !== 'none');

  function hasRigOption(val) {
    if (!val) return false;
    for (let i = 0; i < rigEl.options.length; i++) {
      if (rigEl.options[i].value === val) return true;
    }
    return false;
  }

  function populateEnemyList() {
    const enemies = (window.__cwRegistries && window.__cwRegistries.enemies) || {};
    const keys = Object.keys(enemies);
    if (!enemies[state.selectedId] && keys.length) state.selectedId = keys[0];
    selEl.innerHTML = keys.map(k => `<option value="${escHtml(k)}">${escHtml(enemies[k].name || k)} (${escHtml(k)})</option>`).join('');
    selEl.value = state.selectedId;
  }

  function loadSelectedIntoForm() {
    const enemies = (window.__cwRegistries && window.__cwRegistries.enemies) || {};
    const def = enemies[state.selectedId];
    if (!def) return;
    if (!rigEl.options.length) populateRigSelect();

    nameEl.value = def.name || state.selectedId;
    const preferredRig = resolveEnemyRigKey(def.rigTemplate || state.selectedId);
    const selfRig = resolveEnemyRigKey(state.selectedId);
    if (hasRigOption(preferredRig)) {
      rigEl.value = preferredRig;
    } else if (hasRigOption(selfRig)) {
      rigEl.value = selfRig;
    } else {
      rigEl.value = 'skel';
    }

    hpEl.value = String(def.hp || 50);
    spdEl.value = String(def.spd || 1.2);

    const oldBossOpt = abEl.querySelector('option[value="__boss_ability__"]');
    if (oldBossOpt) oldBossOpt.remove();
    if (def.ability && typeof def.ability === 'object') {
      const bossOpt = document.createElement('option');
      bossOpt.value = '__boss_ability__';
      bossOpt.textContent = `Boss: ${def.ability.name || def.ability.id || 'Signature'}`;
      abEl.insertBefore(bossOpt, abEl.firstChild);
      abEl.value = '__boss_ability__';
    } else {
      abEl.value = def.ability || 'none';
    }

    if (affEl) affEl.value = (def.affix && affReg[def.affix]) ? def.affix : 'none';
    if (flyEl) flyEl.checked = !!(def.isFlying || def.fly);
    traitsEl.innerHTML = traitCheckDefs.map(t => {
      const has = !!(def.traits && def.traits[t.key]);
      return `<label class="cwem-chk"><input type="checkbox" data-trait="${t.key}" ${has ? 'checked' : ''}><span>${t.label}</span></label>`;
    }).join('');
  }

  function applyForm() {
    const enemies = (window.__cwRegistries && window.__cwRegistries.enemies) || {};
    const def = enemies[state.selectedId];
    if (!def) return;
    def.name = (nameEl.value || state.selectedId).trim();
    def.hp = Math.max(1, Number(hpEl.value) || 50);
    def.spd = Math.max(0.2, Math.min(6, Number(spdEl.value) || 1.2));
    if (abEl.value === '__boss_ability__' && def.ability && typeof def.ability === 'object') {
      // Preserve signature boss ability object
    } else {
      def.ability = abEl.value || 'none';
    }
    if (affEl) def.affix = affEl.value === 'none' ? '' : affEl.value;

    const chosenRig = resolveEnemyRigKey(rigEl.value || state.selectedId || 'skel');
    def.rigTemplate = chosenRig;
    const orig = defaultEnemies[state.selectedId];
    if (orig && !def.custom) {
      const origRig = resolveEnemyRigKey(orig.rigTemplate || state.selectedId);
      if (chosenRig !== origRig) def._rigUserSet = true;
      else delete def._rigUserSet;
    }

    const isFly = !!(flyEl && flyEl.checked);
    def.isFlying = isFly;
    def.fly = isFly;
    if (isFly) {
      if (!def.alt) def.alt = [3.5, 3.5];
      if (!def.flap) def.flap = 10;
    }
    const nextTraits = Object.assign({}, def.traits || {});
    traitsEl.querySelectorAll('input[data-trait]').forEach(chk => {
      const k = chk.getAttribute('data-trait');
      if (chk.checked) {
        if (!nextTraits[k]) {
          nextTraits[k] = (typeof MONSTER_TRAIT_DEFAULTS !== 'undefined' && MONSTER_TRAIT_DEFAULTS[k] !== undefined)
            ? JSON.parse(JSON.stringify(MONSTER_TRAIT_DEFAULTS[k]))
            : true;
        }
      } else {
        delete nextTraits[k];
      }
    });
    def.traits = nextTraits;

    applyRigBinding(state.selectedId, def.rigTemplate);
    if (typeof syncEnemyStats === 'function') syncEnemyStats(state.selectedId);
    saveCustomEnemies();
    populateEnemyList();
    if (window.__cwLevelDesigner && window.__cwLevelDesigner.refreshWaves) window.__cwLevelDesigner.refreshWaves();
    statusEl.textContent = `Saved ${def.name}.`;
  }

  function resetSelectedEnemy(targetId) {
    const id = targetId || state.selectedId;
    const enemies = (window.__cwRegistries && window.__cwRegistries.enemies) || {};
    if (!enemies[id]) return false;

    const orig = defaultEnemies[id];
    if (orig) {
      const restored = cloneEnemyDef(orig);
      if (!restored.rigTemplate) restored.rigTemplate = id;
      enemies[id] = restored;
      const defaultRigs = (typeof window !== 'undefined' && window.__cwDefaultRigs) ? window.__cwDefaultRigs : null;
      const defaultEyes = (typeof window !== 'undefined' && window.__cwDefaultEyes) ? window.__cwDefaultEyes : null;
      if (typeof RIGS !== 'undefined') {
        const fn = (defaultRigs && defaultRigs[id]) || RIGS[resolveEnemyRigKey(restored.rigTemplate)];
        if (fn) RIGS[id] = fn;
      }
      if (typeof EYES !== 'undefined') {
        const eyeVal = (defaultEyes && defaultEyes[id] !== undefined) ? defaultEyes[id] : EYES[resolveEnemyRigKey(restored.rigTemplate)];
        if (eyeVal !== undefined) EYES[id] = eyeVal;
      }
      if (typeof syncEnemyStats === 'function') syncEnemyStats(id);
      saveCustomEnemies();
      populateEnemyList();
      if (id === state.selectedId) loadSelectedIntoForm();
      if (window.__cwLevelDesigner && window.__cwLevelDesigner.refreshWaves) window.__cwLevelDesigner.refreshWaves();
      statusEl.textContent = `Reset ${restored.name || id} to default.`;
      return true;
    }

    // Custom user-created enemy: reset to clean custom defaults
    const cur = enemies[id];
    cur.hp = 110;
    cur.spd = 1.35;
    cur.rigTemplate = 'skel';
    cur.ability = 'none';
    cur.affix = '';
    cur.isFlying = false;
    cur.fly = false;
    cur.traits = {};
    applyRigBinding(id, 'skel');
    if (typeof syncEnemyStats === 'function') syncEnemyStats(id);
    saveCustomEnemies();
    populateEnemyList();
    if (id === state.selectedId) loadSelectedIntoForm();
    if (window.__cwLevelDesigner && window.__cwLevelDesigner.refreshWaves) window.__cwLevelDesigner.refreshWaves();
    statusEl.textContent = `Reset custom enemy ${cur.name || id}.`;
    return true;
  }

  function setOpen(open) {
    state.open = !!open;
    panel.classList.toggle('open', state.open);
    toggleBtn.classList.toggle('active', state.open);
    if (state.open) {
      populateRigSelect();
      populateEnemyList();
      loadSelectedIntoForm();
    }
  }

  toggleBtn.addEventListener('click', () => setOpen(!state.open));
  panel.querySelector('.cwem-close').addEventListener('click', () => setOpen(false));
  selEl.addEventListener('change', () => { state.selectedId = selEl.value; loadSelectedIntoForm(); });
  panel.querySelector('#cwem-save').addEventListener('click', applyForm);
  panel.querySelector('#cwem-spawn').addEventListener('click', () => {
    applyForm();
    if (typeof spawnMonster === 'function' && typeof G !== 'undefined' && G.B) {
      const def = window.__cwRegistries && window.__cwRegistries.enemies[state.selectedId];
      const caveS = (G.B.cave && isFinite(G.B.cave.s)) ? G.B.cave.s + 1.8 : 1.2;
      const atPos = G.B.cave ? [G.B.cave.x, G.B.cave.z] : undefined;
      const m = spawnMonster(state.selectedId, {
        s: Math.max(1.2, caveS),
        hpMul: 1,
        vis: true,
        atPos,
        affix: (def && def.affix) || undefined,
      });
      statusEl.textContent = m ? `Spawned ${state.selectedId} (${m.rigTemplate || def.rigTemplate || state.selectedId})!` : 'Spawn failed.';
    }
  });
  panel.querySelector('#cwem-new').addEventListener('click', () => {
    const enemies = window.__cwRegistries.enemies;
    let i = 1;
    let id = `custom_foe_${i}`;
    while (enemies[id]) { i++; id = `custom_foe_${i}`; }
    enemies[id] = {
      name: `Custom Foe ${i}`, tip: 'Custom Enemy Maker unit.', hp: 110, spd: 1.35,
      rad: 0.34, mass: 1.5, bounty: 12, lives: 1, hitH: 0.72, top: 1.4, dmg: 10, atkT: 1.0,
      eye: [3.2, 1.4, 0.4], scale: 1.0, death: 'bones', custom: true,
      rigTemplate: 'skel', ability: 'none', traits: {},
    };
    applyRigBinding(id, 'skel');
    state.selectedId = id;
    saveCustomEnemies();
    populateEnemyList();
    loadSelectedIntoForm();
    if (window.__cwLevelDesigner && window.__cwLevelDesigner.refreshWaves) window.__cwLevelDesigner.refreshWaves();
    statusEl.textContent = `Created ${id}.`;
  });
  panel.querySelector('#cwem-reset').addEventListener('click', () => resetSelectedEnemy(state.selectedId));

  window.__cwEnemyMaker = {
    ABILITIES: ENEMY_ABILITY_OPTIONS,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!state.open),
    refresh: () => { populateRigSelect(); populateEnemyList(); loadSelectedIntoForm(); },
    populateRigSelect,
    resetEnemy: (id) => resetSelectedEnemy(id),
    selectEnemy: (id) => { state.selectedId = id; populateEnemyList(); loadSelectedIntoForm(); },
  };
  populateEnemyList();
  loadSelectedIntoForm();
  console.log('[EnemyMaker] Ready');
  return window.__cwEnemyMaker;
}
