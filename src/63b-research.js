
// Castle Research Tree — 3-Column Codex (Tower Foundry, Barracks & Command, Siege Engineering)
// Divided by engraved TIER I / TIER II / TIER III headers with custom SVG icons & golden unlock flash.
// Loaded immediately after 63-skilltree.js. Persists RP & unlocked nodes in localStorage.

const CASTLE_RESEARCH_BRANCHES = [
  { id: 'foundry',  name: 'Tower Foundry',      color: '#ff944d', icon: 'tower',  desc: 'Ranged towers, range optics, and Lv 4 masterworks.' },
  { id: 'barracks', name: 'Barracks & Command', color: '#7fa8e8', icon: 'knight', desc: 'Infantry garrisons, armor plating, and combined arms.' },
  { id: 'siege',    name: 'Siege Engineering',  color: '#d4b46a', icon: 'gears',  desc: 'Road traps, auto-reset gears, and synergy damage.' },
];

const CASTLE_RESEARCH_NODES = [
  // --- TOWER FOUNDRY ---
  { id: 'res_tf_starter',        branch: 'foundry',  tier: 0, cost: 0, starter: true, icon: 'tower',    tag: 'TOWER',   name: 'Foundry Basics',     desc: 'Archer Tower, Bombard, and Storm Spire.',                        unlocks: ['archer', 'bombard', 'spire', 'storm_spire'], requires: [], effects: [] },
  { id: 'res_frost_obelisk',     branch: 'foundry',  tier: 1, cost: 1, icon: 'frost',    tag: 'TOWER',   name: 'Frost Obelisk',      desc: 'Unlocks Frost Obelisk (AoE chill & slow).',                      unlocks: ['frost_obelisk'], requires: ['res_tf_starter'], effects: [] },
  { id: 'res_alchemist_vat',     branch: 'foundry',  tier: 1, cost: 1, icon: 'acid',     tag: 'TOWER',   name: 'Alchemist Vat',      desc: 'Unlocks Alchemist Vat (acid pools & DoT).',                      unlocks: ['alchemist_vat'], requires: ['res_tf_starter'], effects: [] },
  { id: 'res_ballista_bastion',  branch: 'foundry',  tier: 1, cost: 2, icon: 'ballista', tag: 'TOWER',   name: 'Ballista Bastion',   desc: 'Unlocks Ballista Bastion (piercing bolts, air & ground).',       unlocks: ['ballista_bastion'], requires: ['res_tf_starter'], effects: [] },
  { id: 'res_pyre_brazier',      branch: 'foundry',  tier: 2, cost: 2, icon: 'flame',    tag: 'TOWER',   name: 'Pyre Brazier',       desc: 'Unlocks Pyre Brazier (scorching ground-only fire bursts).',       unlocks: ['pyre_brazier'], requires: ['res_alchemist_vat'], effects: [] },
  { id: 'res_war_belfry',        branch: 'foundry',  tier: 2, cost: 2, icon: 'belfry',   tag: 'TOWER',   name: 'War Belfry',         desc: 'Unlocks War Belfry (ringing support chime & AoE pulse).',         unlocks: ['war_belfry'], requires: ['res_ballista_bastion'], effects: [] },
  { id: 'res_rifled_optics',     branch: 'foundry',  tier: 2, cost: 2, icon: 'eye',      tag: 'UPGRADE', name: 'Rifled Optics',      desc: '+15% range on all towers.',                                      unlocks: [], requires: ['res_frost_obelisk'], effects: [{ key: 'tower.all.range', mult: 0.15 }] },
  { id: 'res_sun_lens',          branch: 'foundry',  tier: 3, cost: 3, icon: 'sun',      tag: 'TOWER',   name: 'Sun Lens',           desc: 'Unlocks Sun Lens (focused solar beam vs air & ground).',          unlocks: ['sun_lens'], requires: ['res_pyre_brazier', 'res_rifled_optics'], effects: [] },
  { id: 'res_masterwork_forges', branch: 'foundry',  tier: 3, cost: 4, icon: 'anvil',    tag: 'UPGRADE', name: 'Masterwork Forges',  desc: 'Unlocks Lv 4 upgrades for all towers.',                          unlocks: [], requires: ['res_war_belfry', 'res_rifled_optics'], effects: [{ key: 'tower.maxLevel', flag: true }] },

  // --- BARRACKS & COMMAND ---
  { id: 'res_bc_starter',        branch: 'barracks', tier: 0, cost: 0, starter: true, icon: 'shield',   tag: 'INFANTRY', name: 'Garrison Charter',   desc: 'Guard Post footmen.',                                            unlocks: ['guard', 'guard_post'], requires: [], effects: [] },
  { id: 'res_pikeman_garrison',  branch: 'barracks', tier: 1, cost: 1, icon: 'pike',     tag: 'INFANTRY', name: 'Pikeman Garrison',   desc: 'Unlocks Pikeman Garrison (bonus vs armor & bosses).',             unlocks: ['pikeman_garrison'], requires: ['res_bc_starter'], effects: [] },
  { id: 'res_musketeer_outpost', branch: 'barracks', tier: 1, cost: 2, icon: 'musket',   tag: 'INFANTRY', name: 'Musketeer Outpost',  desc: 'Unlocks Musketeer Outpost (ranged volleys vs air & ground).',    unlocks: ['musketeer_outpost'], requires: ['res_bc_starter'], effects: [] },
  { id: 'res_tempered_plate',    branch: 'barracks', tier: 2, cost: 2, icon: 'armor',    tag: 'UPGRADE',  name: 'Tempered Plate',     desc: '+30% HP for all garrison units.',                                unlocks: [], requires: ['res_pikeman_garrison'], effects: [{ key: 'tower.guard.hp', mult: 0.30 }] },
  { id: 'res_rapid_muster',      branch: 'barracks', tier: 2, cost: 2, icon: 'horn',     tag: 'UPGRADE',  name: 'Rapid Muster',       desc: '-25% respawn time for all infantry buildings.',                  unlocks: [], requires: ['res_musketeer_outpost'], effects: [{ key: 'tower.infantry.respawn', mult: -0.25 }] },
  { id: 'res_sapper_workshop',   branch: 'barracks', tier: 3, cost: 3, icon: 'sapper',   tag: 'INFANTRY', name: 'Sapper Workshop',    desc: 'Unlocks Sapper Workshop (explosive road runners).',              unlocks: ['sapper_workshop'], requires: ['res_tempered_plate'], effects: [] },
  { id: 'res_falconry_roost',    branch: 'barracks', tier: 3, cost: 3, icon: 'falcon',   tag: 'INFANTRY', name: 'Falconry Roost',     desc: 'Unlocks Falconry Roost (swooping air & ground falcons).',        unlocks: ['falconry_roost'], requires: ['res_rapid_muster'], effects: [] },
  { id: 'res_combined_arms',     branch: 'barracks', tier: 3, cost: 3, icon: 'sword',    tag: 'UPGRADE',  name: 'Combined Arms',      desc: '+25% unit damage when fighting near friendly towers.',           unlocks: [], requires: ['res_tempered_plate', 'res_rapid_muster'], effects: [{ key: 'tower.infantry.nearTowerDmg', flag: true }] },

  // --- SIEGE ENGINEERING ---
  { id: 'res_se_starter',          branch: 'siege', tier: 0, cost: 0, starter: true, icon: 'barricade', tag: 'TRAP',    name: 'Field Obstacles',     desc: 'Barricade Wright and Caltrop Forge.',                            unlocks: ['barricade_wright', 'caltrop_forge'], requires: [], effects: [] },
  { id: 'res_trench_maker',        branch: 'siege', tier: 1, cost: 1, icon: 'trench',    tag: 'TRAP',    name: 'Trench Maker',        desc: 'Unlocks Trench Maker (pit trap & trample crush).',               unlocks: ['trench_maker'], requires: ['res_se_starter'], effects: [] },
  { id: 'res_tar_boiler',          branch: 'siege', tier: 1, cost: 1, icon: 'tar',       tag: 'TRAP',    name: 'Tar Boiler',          desc: 'Unlocks Tar Boiler (slows & ignites with fire).',                unlocks: ['tar_boiler'], requires: ['res_se_starter'], effects: [] },
  { id: 'res_powder_keg_shed',     branch: 'siege', tier: 1, cost: 2, icon: 'sapper',    tag: 'TRAP',    name: 'Powder Keg Shed',     desc: 'Unlocks Powder Keg Shed (proximity landmines).',                 unlocks: ['powder_keg_shed'], requires: ['res_se_starter'], effects: [] },
  { id: 'res_auto_reset',          branch: 'siege', tier: 2, cost: 2, icon: 'gears',     tag: 'UPGRADE', name: 'Auto-Reset Gears',    desc: '-25% cooldown on all road traps.',                               unlocks: [], requires: ['res_trench_maker'], effects: [{ key: 'trap.all.cd', mult: -0.25 }] },
  { id: 'res_springboard_foundry', branch: 'siege', tier: 2, cost: 2, icon: 'spring',    tag: 'TRAP',    name: 'Springboard Foundry', desc: 'Unlocks Springboard Foundry (flings foes backward).',            unlocks: ['springboard_foundry'], requires: ['res_trench_maker'], effects: [] },
  { id: 'res_timber_mill',         branch: 'siege', tier: 2, cost: 2, icon: 'timber',    tag: 'TRAP',    name: 'Timber Mill',         desc: 'Unlocks Timber Mill (rolling spiked log).',                      unlocks: ['timber_mill'], requires: ['res_tar_boiler'], effects: [] },
  { id: 'res_sawblade_workshop',   branch: 'siege', tier: 2, cost: 2, icon: 'saw',       tag: 'TRAP',    name: 'Sawblade Workshop',   desc: 'Unlocks Sawblade Workshop (armor-shredding saw).',               unlocks: ['sawblade_workshop'], requires: ['res_powder_keg_shed'], effects: [] },
  { id: 'res_iron_snare_camp',     branch: 'siege', tier: 3, cost: 3, icon: 'snare',     tag: 'TRAP',    name: 'Iron Snare Camp',     desc: 'Unlocks Iron Snare Camp (roots elites & +30% vuln).',             unlocks: ['iron_snare_camp'], requires: ['res_springboard_foundry'], effects: [] },
  { id: 'res_arc_pylon_post',      branch: 'siege', tier: 3, cost: 3, icon: 'coil',      tag: 'TRAP',    name: 'Arc Pylon Post',      desc: 'Unlocks Arc Pylon Post (electric tripwire vs air & ground).',    unlocks: ['arc_pylon_post'], requires: ['res_sawblade_workshop'], effects: [] },
  { id: 'res_bramble_nursery',     branch: 'siege', tier: 3, cost: 3, icon: 'bramble',   tag: 'TRAP',    name: 'Bramble Nursery',     desc: 'Unlocks Bramble Nursery (self-mending poison vines).',           unlocks: ['bramble_nursery'], requires: ['res_timber_mill'], effects: [] },
  { id: 'res_volatile_pitch',      branch: 'siege', tier: 3, cost: 3, icon: 'flame',     tag: 'UPGRADE', name: 'Volatile Pitch',      desc: '+50% trap synergy & ignited tar damage.',                        unlocks: [], requires: ['res_auto_reset', 'res_timber_mill'], effects: [{ key: 'trap.synergyDmg', mult: 0.50 }] },
];

window.CASTLE_RESEARCH_BRANCHES = CASTLE_RESEARCH_BRANCHES;
window.CASTLE_RESEARCH_NODES = CASTLE_RESEARCH_NODES;

const CastleResearch = (() => {
  const STORAGE_KEY = 'cinderwatch.research.v1';
  const TIER_ROMAN = { 0: 'STARTER', 1: 'TIER I', 2: 'TIER II', 3: 'TIER III' };
  const nodeMap = {};
  const buildingGate = {};
  for (const n of CASTLE_RESEARCH_NODES) {
    nodeMap[n.id] = n;
    for (const b of (n.unlocks || [])) buildingGate[b] = n.id;
  }

  const state = {
    rp: 2,
    unlocked: {},
    initialized: false,
    _applying: false,
    lastUnlockedId: null,
    lastUnlockedAt: 0,
  };

  function iconSvg(name, size) {
    if (typeof window !== 'undefined' && window.__cwIcons && typeof window.__cwIcons.get === 'function') {
      return window.__cwIcons.get(name, size);
    }
    return '';
  }

  function ensureStarters() {
    for (const n of CASTLE_RESEARCH_NODES) {
      if (n.starter) state.unlocked[n.id] = true;
    }
  }

  function syncGlobalRP() {
    if (typeof G !== 'undefined' && G) G.rp = state.rp;
    if (window.__cw && window.__cw.G) window.__cw.G.rp = state.rp;
  }

  function load() {
    state.rp = 2;
    state.unlocked = {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          if (isFinite(Number(data.rp))) state.rp = Math.max(0, Math.floor(Number(data.rp)));
          if (data.unlocked && typeof data.unlocked === 'object') {
            for (const id of Object.keys(nodeMap)) {
              if (data.unlocked[id]) state.unlocked[id] = true;
            }
          }
        }
      }
    } catch (e) {}
    ensureStarters();
    syncGlobalRP();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        rp: state.rp,
        unlocked: state.unlocked,
      }));
    } catch (e) {}
  }

  function applyModifiers() {
    if (state._applying || typeof ModifierSystem === 'undefined') return;
    state._applying = true;
    try {
      for (const n of CASTLE_RESEARCH_NODES) {
        if (!state.unlocked[n.id] || !n.effects || !n.effects.length) continue;
        for (const eff of n.effects) {
          ModifierSystem.applyEffect(eff, 1);
        }
      }
    } finally {
      state._applying = false;
    }
  }

  function rebuildAllModifiers() {
    if (typeof SkillTree !== 'undefined' && typeof SkillTree.rebuildModifiers === 'function') {
      SkillTree.rebuildModifiers();
    } else if (typeof ModifierSystem !== 'undefined') {
      ModifierSystem.reset();
      applyModifiers();
      if (typeof ModifierSystem.reapplyTemp === 'function') ModifierSystem.reapplyTemp();
    }
    if (typeof CastleSystem !== 'undefined' && CastleSystem.popoverOpen && CastleSystem.renderPopover) {
      CastleSystem.renderPopover();
    }
  }

  function isUnlocked(nodeId) {
    return !!state.unlocked[nodeId];
  }

  function isBuildingUnlocked(kind) {
    const alias = kind === 'storm_spire' ? 'spire' : (kind === 'guard_post' ? 'guard' : kind);
    const nid = buildingGate[kind] || buildingGate[alias];
    if (!nid) return true;
    return !!state.unlocked[nid];
  }

  function canResearch(nodeId) {
    const n = nodeMap[nodeId];
    if (!n || state.unlocked[nodeId]) return false;
    if (state.rp < n.cost) return false;
    return (n.requires || []).every(r => !!state.unlocked[r]);
  }

  function research(nodeId) {
    const n = nodeMap[nodeId];
    if (!canResearch(nodeId)) return false;
    state.rp = Math.max(0, state.rp - n.cost);
    state.unlocked[nodeId] = true;
    state.lastUnlockedId = nodeId;
    state.lastUnlockedAt = Date.now();
    syncGlobalRP();
    save();
    rebuildAllModifiers();
    if (window.__cwUISfx && typeof window.__cwUISfx.unlock === 'function') window.__cwUISfx.unlock();
    else if (typeof sfx === 'function' && typeof CAM !== 'undefined') sfx('buildDone', CAM.x || 0, CAM.z || 0, 0.7, 1.2);
    if (typeof CastleSystem !== 'undefined' && CastleSystem.popoverOpen && CastleSystem.renderPopover) {
      CastleSystem.renderPopover();
    }
    return true;
  }

  function addRP(n) {
    const delta = Math.floor(Number(n) || 0);
    if (!delta) return state.rp;
    state.rp = Math.max(0, state.rp + delta);
    syncGlobalRP();
    save();
    if (typeof CastleSystem !== 'undefined' && CastleSystem.popoverOpen && CastleSystem.renderPopover) {
      CastleSystem.renderPopover();
    }
    return state.rp;
  }

  function unlockAll() {
    for (const n of CASTLE_RESEARCH_NODES) state.unlocked[n.id] = true;
    save();
    rebuildAllModifiers();
    return Object.keys(state.unlocked).length;
  }

  function reset() {
    state.rp = 2;
    state.unlocked = {};
    ensureStarters();
    syncGlobalRP();
    save();
    rebuildAllModifiers();
  }

  function getState() {
    return {
      rp: state.rp,
      unlocked: Object.assign({}, state.unlocked),
    };
  }

  function setState(st) {
    state.rp = (st && isFinite(Number(st.rp))) ? Math.max(0, Math.floor(Number(st.rp))) : state.rp;
    state.unlocked = {};
    if (st && st.unlocked && typeof st.unlocked === 'object') {
      for (const id of Object.keys(nodeMap)) {
        if (st.unlocked[id]) state.unlocked[id] = true;
      }
    }
    ensureStarters();
    syncGlobalRP();
    save();
    rebuildAllModifiers();
  }

  function renderInto(container) {
    if (!container) return;
    const now = Date.now();
    const flashId = (state.lastUnlockedId && now - state.lastUnlockedAt < 900) ? state.lastUnlockedId : null;
    const totalUnlocked = CASTLE_RESEARCH_NODES.filter(n => !n.starter && state.unlocked[n.id]).length;
    const totalResearchable = CASTLE_RESEARCH_NODES.filter(n => !n.starter).length;

    let html = `<div class="cwr-banner">
      <div class="cwr-banner-l">
        <span class="cwr-rp-val">${state.rp} RP Available</span>
        <span class="cwr-rp-sep" aria-hidden="true">·</span>
        <span class="cwr-rp-prog">${totalUnlocked} / ${totalResearchable} Researched</span>
      </div>
      <span class="cwr-rp-hint">+2/wave · +5/boss · +1 early call</span>
    </div>
    <div class="cwr-codex-grid">`;

    for (const br of CASTLE_RESEARCH_BRANCHES) {
      const brNodes = CASTLE_RESEARCH_NODES.filter(n => n.branch === br.id);
      const starter = brNodes.find(n => n.tier === 0);
      html += `<section class="cwr-col" data-cwr-branch="${br.id}">
        <div class="cwr-col-hdr">
          <span class="cwr-col-ico" style="color:${br.color}">${iconSvg(br.icon || 'tower', 18)}</span>
          <div style="min-width:0;">
            <div class="cwr-col-title" style="color:${br.color}">${br.name}</div>
            <div class="cwr-col-sub">${starter ? starter.desc : br.desc}</div>
          </div>
        </div>`;

      for (const tier of [1, 2, 3]) {
        const tierNodes = brNodes.filter(n => n.tier === tier);
        if (!tierNodes.length) continue;
        html += `<div class="cwr-tier-hdr">
          <span class="cwr-tier-line"></span>
          <span class="cwr-tier-label">${TIER_ROMAN[tier]}</span>
          <span class="cwr-tier-line"></span>
        </div>
        <div class="cwr-nodes">`;
        for (const n of tierNodes) {
          const done = !!state.unlocked[n.id];
          const reqOk = (n.requires || []).every(r => !!state.unlocked[r]);
          const can = !done && reqOk && state.rp >= n.cost;
          const flashCls = flashId === n.id ? ' cw-gold-flash' : '';
          const reqNames = !reqOk && n.requires.length
            ? `<div class="cwr-node-req">Requires: ${n.requires.map(r => (nodeMap[r] && nodeMap[r].name) || r).join(', ')}</div>`
            : '';
          const badgeText = done ? 'UNLOCKED' : `${n.cost} RP`;
          const btnLabel = done ? 'Unlocked' : (can ? `Research · ${n.cost} RP` : (!reqOk ? 'Locked' : `Need ${n.cost} RP`));
          html += `<div class="cwr-card${done ? ' done' : can ? ' can' : ' locked'}${flashCls}" data-cwr-card="${n.id}">
            <div class="cwr-card-top">
              <span class="cwr-card-ico" style="color:${done ? '#b7f5c8' : br.color}">${iconSvg(n.icon || br.icon || 'shield', 18)}</span>
              <div class="cwr-card-meta">
                <div class="cwr-card-headrow">
                  <span class="cwr-tag">${n.tag || 'UPGRADE'}</span>
                  <span class="cwr-rp-badge${done ? ' done' : can ? ' can' : ''}">${badgeText}</span>
                </div>
                <div class="cwr-node-name">${n.name}</div>
              </div>
            </div>
            <div class="cwr-node-desc">${n.desc}</div>
            ${reqNames}
            <button type="button" class="cwr-buy cw-sheen-btn${done ? ' done' : can ? ' can' : ''}" data-cwr-buy="${n.id}" ${done || !can ? 'disabled' : ''}>${btnLabel}</button>
          </div>`;
        }
        html += `</div>`;
      }
      html += `</section>`;
    }
    html += `</div>`;

    container.innerHTML = html;
    for (const btn of container.querySelectorAll('[data-cwr-buy]')) {
      btn.addEventListener('click', () => {
        research(btn.getAttribute('data-cwr-buy'));
      });
    }
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    load();
    rebuildAllModifiers();
  }

  return {
    BRANCHES: CASTLE_RESEARCH_BRANCHES,
    NODES: CASTLE_RESEARCH_NODES,
    get rp() { return state.rp; },
    get unlocked() { return state.unlocked; },
    init,
    load,
    save,
    applyModifiers,
    isUnlocked,
    isBuildingUnlocked,
    canResearch,
    research,
    addRP,
    unlockAll,
    reset,
    getState,
    setState,
    renderInto,
  };
})();

window.CastleResearch = CastleResearch;
