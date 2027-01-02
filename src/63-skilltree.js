
// Visual Skill Tree & Persistence for Holdfast — Constellation & Blueprint Overhaul
// 5 branch tabs: Offense, Arcane, Fortification, Economy, Castle (3 sub-constellations).
// 72% interactive blueprint constellation canvas + 28% right-hand Inspector Panel.

const SKILL_TREE_BRANCHES = [
  { id: 'offense',          name: 'Offense',               short: 'Offense',       color: '#ff8a3c', desc: 'Raw firepower, fire rate, and range.', tab: 'offense', icon: 'sword' },
  { id: 'arcane',           name: 'Arcane / Status',       short: 'Arcane',        color: '#79c8ff', desc: 'Burn spread, scorched earth, shock & slow.', tab: 'arcane', icon: 'bolt' },
  { id: 'fort',             name: 'Fortification / Beacon',short: 'Fortification', color: '#9fd08a', desc: 'Beacon endurance, nova pulses, and guards.', tab: 'fort', icon: 'shield' },
  { id: 'economy',          name: 'Economy',               short: 'Economy',       color: '#e8b04a', desc: 'Kill bounty, build discounts, and wave rewards.', tab: 'economy', icon: 'coin' },
  { id: 'castle_bastion',   name: 'Bastion',               short: 'Bastion',       color: '#7cc4ff', desc: 'Castle armor, arcane shield, and moat hazards.', tab: 'castle', icon: 'castle' },
  { id: 'castle_laststand', name: 'Last Stand',            short: 'Last Stand',    color: '#ff7d52', desc: 'Unlock active stronghold crisis abilities.', tab: 'castle', icon: 'flame' },
  { id: 'castle_command',   name: 'Citadel Command',       short: 'Command',       color: '#ffd166', desc: 'Add-on power, garrison size, and vault yields.', tab: 'castle', icon: 'crown' },
];
const CASTLE_SKILL_BRANCHES = SKILL_TREE_BRANCHES.filter(b => b.tab === 'castle');
window.CASTLE_SKILL_BRANCHES = CASTLE_SKILL_BRANCHES;

const SKILL_TREE_TABS = [
  { id: 'offense', label: 'Offense',       icon: 'sword',  branches: ['offense'] },
  { id: 'arcane',  label: 'Arcane',        icon: 'bolt',   branches: ['arcane'] },
  { id: 'fort',    label: 'Fortification', icon: 'shield', branches: ['fort'] },
  { id: 'economy', label: 'Economy',       icon: 'coin',   branches: ['economy'] },
  { id: 'castle',  label: 'Castle',        icon: 'castle', branches: ['castle_bastion', 'castle_laststand', 'castle_command'] },
];

// Each node positions logically on a constellation grid (row 0..4, col 0..1 within branch)
const SKILL_TREE_NODES = [
  // --- OFFENSE (7 nodes) ---
  { id: 'off_sharpen', branch: 'offense', row: 0, col: 0.5, maxRank: 3, cost: 1, icon: 'sword',     name: 'Sharpened Tips',  desc: '+10% all tower damage per rank.', requires: [], effects: [{ key: 'tower.all.dmg', mult: 0.10 }] },
  { id: 'off_fletch',  branch: 'offense', row: 1, col: 0,   maxRank: 3, cost: 1, icon: 'bow',       name: 'Quick Draw',      desc: '-8% archer cooldown per rank.', requires: ['off_sharpen'], effects: [{ key: 'tower.archer.rate', mult: -0.08 }] },
  { id: 'off_powder',  branch: 'offense', row: 1, col: 1,   maxRank: 3, cost: 1, icon: 'cannon',    name: 'Heavy Powder',    desc: '+15% bombard damage per rank.', requires: ['off_sharpen'], effects: [{ key: 'tower.bombard.dmg', mult: 0.15 }] },
  { id: 'off_eagle',   branch: 'offense', row: 2, col: 0,   maxRank: 2, cost: 1, icon: 'eye',       name: 'Eagle Eyes',      desc: '+10% archer range per rank.', requires: ['off_fletch'], effects: [{ key: 'tower.archer.range', mult: 0.10 }] },
  { id: 'off_blast',   branch: 'offense', row: 2, col: 1,   maxRank: 2, cost: 1, icon: 'blast',     name: 'Siege Shells',    desc: '+16% bombard splash radius per rank.', requires: ['off_powder'], effects: [{ key: 'tower.bombard.splash', mult: 0.16 }] },
  { id: 'off_crit',    branch: 'offense', row: 3, col: 0,   maxRank: 1, cost: 2, icon: 'crosshair', name: 'Volley Master',   desc: 'Arrows gain 22% chance to deal 2x critical damage.', requires: ['off_eagle'], effects: [{ key: 'tower.archer.crit', flag: true }] },
  { id: 'off_barrage', branch: 'offense', row: 4, col: 0.5, maxRank: 3, cost: 2, icon: 'crown',     name: 'Warlord Decree',  desc: '+12% all tower damage & -5% cooldown per rank.', requires: ['off_eagle', 'off_blast'], effects: [{ key: 'tower.all.dmg', mult: 0.12 }, { key: 'tower.all.rate', mult: -0.05 }] },

  // --- ARCANE / STATUS (7 nodes) ---
  { id: 'arc_conduit', branch: 'arcane', row: 0, col: 0.5, maxRank: 3, cost: 1, icon: 'bolt',   name: 'Storm Conduit',    desc: '+10% storm spire damage per rank.', requires: [], effects: [{ key: 'tower.spire.dmg', mult: 0.10 }] },
  { id: 'arc_fire',    branch: 'arcane', row: 1, col: 0,   maxRank: 1, cost: 1, icon: 'flame',  name: 'Ignited Shafts',   desc: 'Flaming arrows ignite foes and spread burn nearby.', requires: ['arc_conduit'], effects: [{ key: 'tower.fire.burnSpread', flag: true }] },
  { id: 'arc_chain',   branch: 'arcane', row: 1, col: 1,   maxRank: 2, cost: 1, icon: 'chain',  name: 'Forked Lightning', desc: '+1 chain lightning jump per rank.', requires: ['arc_conduit'], effects: [{ key: 'tower.spire.jumps', flat: 1 }] },
  { id: 'arc_napalm',  branch: 'arcane', row: 2, col: 0,   maxRank: 1, cost: 2, icon: 'tar',    name: 'Scorched Earth',   desc: 'Bombard shells ignite the ground for 4.5s.', requires: ['arc_fire'], effects: [{ key: 'tower.cannon.burnGround', flag: true }] },
  { id: 'arc_frost',   branch: 'arcane', row: 2, col: 1,   maxRank: 2, cost: 1, icon: 'frost',  name: 'Permafrost Core',  desc: '+12% spire slow & +25% slow duration per rank.', requires: ['arc_chain'], effects: [{ key: 'tower.spire.slow', mult: 0.12 }, { key: 'tower.spire.slowT', mult: 0.25 }] },
  { id: 'arc_shock',   branch: 'arcane', row: 3, col: 1,   maxRank: 1, cost: 2, icon: 'nova',   name: 'Tempest Shock',    desc: 'Spire lightning bursts AoE shock on final jump.', requires: ['arc_frost'], effects: [{ key: 'tower.spire.shockNova', flag: true }] },
  { id: 'arc_exec',    branch: 'arcane', row: 4, col: 0.5, maxRank: 1, cost: 2, icon: 'skull',  name: 'Arcane Execution', desc: '+40% damage vs slowed or burning enemies.', requires: ['arc_napalm', 'arc_shock'], effects: [{ key: 'tower.spire.arcExecute', flag: true }] },

  // --- FORTIFICATION / BEACON (7 nodes) ---
  { id: 'frt_stone',    branch: 'fort', row: 0, col: 0.5, maxRank: 3, cost: 1, icon: 'shield',     name: 'Reinforced Hearth', desc: '+4 max Beacon HP per rank.', requires: [], effects: [{ key: 'beacon.maxHp', flat: 4 }] },
  { id: 'frt_steel',    branch: 'fort', row: 1, col: 0,   maxRank: 3, cost: 1, icon: 'armor',      name: 'Tempered Steel',    desc: '+20% guard footman HP per rank.', requires: ['frt_stone'], effects: [{ key: 'tower.guard.hp', mult: 0.20 }] },
  { id: 'frt_nova',     branch: 'fort', row: 1, col: 1,   maxRank: 1, cost: 2, icon: 'nova',       name: 'Beacon Nova',       desc: 'Beacon unleashes periodic AoE fire shockwaves.', requires: ['frt_stone'], effects: [{ key: 'beacon.novaPulse', flag: true }] },
  { id: 'frt_blade',    branch: 'fort', row: 2, col: 0,   maxRank: 3, cost: 1, icon: 'pike',       name: 'Veteran Drills',    desc: '+18% guard footman damage per rank.', requires: ['frt_steel'], effects: [{ key: 'tower.guard.dmg', mult: 0.18 }] },
  { id: 'frt_nova_pow', branch: 'fort', row: 2, col: 1,   maxRank: 2, cost: 1, icon: 'sun',        name: 'Solar Flare',       desc: '+35% nova damage & -15% cooldown per rank.', requires: ['frt_nova'], effects: [{ key: 'beacon.novaDmg', mult: 0.35 }, { key: 'beacon.novaCooldown', mult: -0.15 }] },
  { id: 'frt_regen',    branch: 'fort', row: 3, col: 1,   maxRank: 1, cost: 2, icon: 'heart',      name: 'Living Flame',      desc: 'Beacon slowly restores 1 HP every 14 seconds.', requires: ['frt_nova_pow'], effects: [{ key: 'beacon.wardRegen', flag: true }] },
  { id: 'frt_bastion',  branch: 'fort', row: 4, col: 0.5, maxRank: 1, cost: 2, icon: 'portcullis', name: 'Unbroken Gate',     desc: 'Guard posts rally-heal and leaks trigger gate blasts.', requires: ['frt_blade', 'frt_regen'], effects: [{ key: 'beacon.emberShield', flag: true }, { key: 'tower.guard.rallyHeal', flag: true }] },

  // --- ECONOMY (7 nodes) ---
  { id: 'eco_tithe',   branch: 'economy', row: 0, col: 0.5, maxRank: 3, cost: 1, icon: 'coin',   name: 'War Spoils',      desc: '+12% gold from enemy kills per rank.', requires: [], effects: [{ key: 'economy.killGold', mult: 0.12 }] },
  { id: 'eco_purse',   branch: 'economy', row: 1, col: 0,   maxRank: 3, cost: 1, icon: 'vault',  name: 'Royal Treasury',  desc: '+60 starting gold per level per rank.', requires: ['eco_tithe'], effects: [{ key: 'economy.startGold', flat: 60 }] },
  { id: 'eco_mason',   branch: 'economy', row: 1, col: 1,   maxRank: 2, cost: 1, icon: 'anvil',  name: 'Guild Masons',    desc: '-7% tower build cost per rank.', requires: ['eco_tithe'], effects: [{ key: 'economy.buildCost', mult: -0.07 }] },
  { id: 'eco_wave',    branch: 'economy', row: 2, col: 0,   maxRank: 3, cost: 1, icon: 'scroll', name: 'Bounty Charters', desc: '+18% wave clear gold bonus per rank.', requires: ['eco_purse'], effects: [{ key: 'economy.waveBonus', mult: 0.18 }] },
  { id: 'eco_craft',   branch: 'economy', row: 2, col: 1,   maxRank: 2, cost: 1, icon: 'gears',  name: 'Masterwork',      desc: '-8% tower upgrade cost per rank.', requires: ['eco_mason'], effects: [{ key: 'economy.upgradeCost', mult: -0.08 }] },
  { id: 'eco_salvage', branch: 'economy', row: 3, col: 1,   maxRank: 2, cost: 1, icon: 'trench', name: 'Salvage Rights',  desc: '+10% tower sell refund per rank.', requires: ['eco_craft'], effects: [{ key: 'economy.sellRefund', flat: 0.10 }] },
  { id: 'eco_horn',    branch: 'economy', row: 4, col: 0.5, maxRank: 2, cost: 2, icon: 'horn',   name: "Herald's Pay",    desc: '+35% early wave call bonus per rank.', requires: ['eco_wave', 'eco_salvage'], effects: [{ key: 'economy.earlyGold', mult: 0.35 }] },

  // --- CASTLE: BASTION (6 nodes) ---
  { id: 'cas_armor',  branch: 'castle_bastion', row: 0, col: 0.5, maxRank: 3, cost: 1, icon: 'portcullis', name: 'Iron Bulwark',        desc: '+8% Castle armor per rank.', requires: [], effects: [{ key: 'castle.armor', flat: 0.08 }] },
  { id: 'cas_shield', branch: 'castle_bastion', row: 1, col: 0,   maxRank: 3, cost: 1, icon: 'ward',       name: 'Runic Aegis',         desc: '+25 max Arcane Shield per rank.', requires: ['cas_armor'], effects: [{ key: 'castle.maxShield', flat: 25 }] },
  { id: 'cas_hp',     branch: 'castle_bastion', row: 1, col: 1,   maxRank: 3, cost: 1, icon: 'castle',     name: 'Granite Foundations', desc: '+6 max Castle HP per rank.', requires: ['cas_armor'], effects: [{ key: 'beacon.maxHp', flat: 6 }] },
  { id: 'cas_regen',  branch: 'castle_bastion', row: 2, col: 0,   maxRank: 2, cost: 1, icon: 'coil',       name: 'Aether Conduit',      desc: '+2.0 shield regen/sec per rank.', requires: ['cas_shield'], effects: [{ key: 'castle.shieldRegen', flat: 2.0 }] },
  { id: 'cas_spikes', branch: 'castle_bastion', row: 2, col: 1,   maxRank: 2, cost: 1, icon: 'spikes',     name: 'Barbed Moat',         desc: '+7 moat spike bleed DPS per rank.', requires: ['cas_hp'], effects: [{ key: 'castle.spikeBleed', flat: 7 }] },
  { id: 'cas_pulse',  branch: 'castle_bastion', row: 3, col: 0.5, maxRank: 2, cost: 2, icon: 'nova',       name: 'Shatterwave',         desc: '+2.5 Arcane Ward pulse radius per rank.', requires: ['cas_regen', 'cas_spikes'], effects: [{ key: 'castle.pulseR', flat: 2.5 }] },

  // --- CASTLE: LAST STAND (6 nodes) ---
  { id: 'cas_repulse', branch: 'castle_laststand', row: 0, col: 0.5, maxRank: 1, cost: 1, icon: 'nova',   name: 'Repulse Nova',      desc: 'Unlock [Q] shockwave pushing enemies back.', requires: [], effects: [{ key: 'castle.ability.repulseNova', flag: true }] },
  { id: 'cas_arrows',  branch: 'castle_laststand', row: 1, col: 0,   maxRank: 1, cost: 1, icon: 'bow',    name: 'Arrow Rain',        desc: 'Unlock [W] flaming arrow barrage.', requires: ['cas_repulse'], effects: [{ key: 'castle.ability.arrowRain', flag: true }] },
  { id: 'cas_militia', branch: 'castle_laststand', row: 1, col: 1,   maxRank: 1, cost: 1, icon: 'knight', name: 'Emergency Militia', desc: 'Unlock [E] deploy 4 elite gate knights.', requires: ['cas_repulse'], effects: [{ key: 'castle.ability.emergencyMilitia', flag: true }] },
  { id: 'cas_scorch',  branch: 'castle_laststand', row: 2, col: 0,   maxRank: 1, cost: 2, icon: 'flame',  name: 'Scorched Earth',    desc: 'Unlock [R] ignite burning ground on the path.', requires: ['cas_arrows'], effects: [{ key: 'castle.ability.scorchedEarth', flag: true }] },
  { id: 'cas_power',   branch: 'castle_laststand', row: 2, col: 1,   maxRank: 3, cost: 1, icon: 'blast',  name: 'Heroic Fervor',     desc: '+22% Last Stand ability power per rank.', requires: ['cas_militia'], effects: [{ key: 'castle.abilityPower', mult: 0.22 }] },
  { id: 'cas_haste',   branch: 'castle_laststand', row: 3, col: 0.5, maxRank: 2, cost: 2, icon: 'gears',  name: 'Desperate Cadence', desc: '-18% Last Stand ability cooldown per rank.', requires: ['cas_scorch', 'cas_power'], effects: [{ key: 'castle.abilityCdMul', mult: -0.18 }] },

  // --- CASTLE: CITADEL COMMAND (6 nodes) ---
  { id: 'cas_discount', branch: 'castle_command', row: 0, col: 0.5, maxRank: 3, cost: 1, icon: 'scroll', name: 'Royal Charter',   desc: '-10% Castle add-on cost per rank.', requires: [], effects: [{ key: 'castle.addonCost', mult: -0.10 }] },
  { id: 'cas_dmg',      branch: 'castle_command', row: 1, col: 0,   maxRank: 3, cost: 1, icon: 'sword',  name: 'Citadel Armory',  desc: '+16% Castle add-on damage per rank.', requires: ['cas_discount'], effects: [{ key: 'castle.dmgMul', mult: 0.16 }] },
  { id: 'cas_rate',     branch: 'castle_command', row: 1, col: 1,   maxRank: 2, cost: 1, icon: 'belfry', name: 'Drill Sergeants', desc: '-12% Castle add-on cooldown per rank.', requires: ['cas_discount'], effects: [{ key: 'castle.rateMul', mult: -0.12 }] },
  { id: 'cas_volley',   branch: 'castle_command', row: 2, col: 0,   maxRank: 2, cost: 1, icon: 'pike',   name: 'Garrison Volley', desc: '+1 rampart arrow & +1 sally knight per rank.', requires: ['cas_dmg'], effects: [{ key: 'castle.extraArrows', flat: 1 }, { key: 'castle.extraKnights', flat: 1 }] },
  { id: 'cas_vault',    branch: 'castle_command', row: 2, col: 1,   maxRank: 2, cost: 1, icon: 'vault',  name: 'Gilded Coffers',  desc: '+2% wave interest & +15% gate kill gold per rank.', requires: ['cas_rate'], effects: [{ key: 'castle.interest', flat: 0.02 }, { key: 'castle.killBonus', flat: 0.15 }] },
  { id: 'cas_horn',     branch: 'castle_command', row: 3, col: 0.5, maxRank: 2, cost: 2, icon: 'horn',   name: 'Grand War Horn',  desc: '+10% horn dmg buff & +5s duration per rank.', requires: ['cas_volley', 'cas_vault'], effects: [{ key: 'castle.warHornDmg', flat: 0.10 }, { key: 'castle.warHornDur', flat: 5 }] },
];

window.SKILL_TREE_NODES = SKILL_TREE_NODES;

const SkillTree = (() => {
  const STORAGE_KEY = 'cinderwatch.skills.v1';
  const nodeMap = {};
  const branchMap = {};
  for (const b of SKILL_TREE_BRANCHES) branchMap[b.id] = b;
  for (const n of SKILL_TREE_NODES) nodeMap[n.id] = n;

  const EFFECT_LABELS = {
    'tower.all.dmg': ['All Tower Damage', '%'],
    'tower.all.rate': ['All Tower Cooldown', '%'],
    'tower.archer.rate': ['Archer Cooldown', '%'],
    'tower.archer.range': ['Archer Range', '%'],
    'tower.archer.crit': ['Arrow Criticals (22% × 2x)', 'flag'],
    'tower.bombard.dmg': ['Bombard Damage', '%'],
    'tower.bombard.splash': ['Bombard Splash Radius', '%'],
    'tower.spire.dmg': ['Storm Spire Damage', '%'],
    'tower.spire.jumps': ['Chain Lightning Jumps', 'flat'],
    'tower.spire.slow': ['Spire Slow Strength', '%'],
    'tower.spire.slowT': ['Slow Duration', '%'],
    'tower.spire.shockNova': ['Final Jump Shock Nova', 'flag'],
    'tower.spire.arcExecute': ['Damage vs Slowed/Burning (+40%)', 'flag'],
    'tower.fire.burnSpread': ['Ignite & Burn Spread', 'flag'],
    'tower.cannon.burnGround': ['Scorched Ground (4.5s)', 'flag'],
    'beacon.maxHp': ['Max Beacon / Castle HP', 'flat'],
    'beacon.novaPulse': ['Periodic Beacon Nova', 'flag'],
    'beacon.novaDmg': ['Beacon Nova Damage', '%'],
    'beacon.novaCooldown': ['Beacon Nova Cooldown', '%'],
    'beacon.wardRegen': ['Beacon HP Regeneration', 'flag'],
    'beacon.emberShield': ['Gate Leak Ember Blast', 'flag'],
    'tower.guard.hp': ['Footman Health', '%'],
    'tower.guard.dmg': ['Footman Damage', '%'],
    'tower.guard.rallyHeal': ['Guard Rally Heal', 'flag'],
    'economy.killGold': ['Enemy Kill Bounty', '%'],
    'economy.startGold': ['Starting Gold', 'gold'],
    'economy.buildCost': ['Tower Build Cost', '%'],
    'economy.waveBonus': ['Wave Clear Gold', '%'],
    'economy.upgradeCost': ['Tower Upgrade Cost', '%'],
    'economy.sellRefund': ['Tower Sell Refund', 'pctflat'],
    'economy.earlyGold': ['Early Wave Call Bonus', '%'],
    'castle.armor': ['Castle Armor', 'pctflat'],
    'castle.maxShield': ['Max Arcane Shield', 'flat'],
    'castle.shieldRegen': ['Shield Regen / sec', 'dec'],
    'castle.spikeBleed': ['Moat Spike Bleed DPS', 'flat'],
    'castle.pulseR': ['Arcane Ward Pulse Radius', 'dec'],
    'castle.ability.repulseNova': ['[Q] Repulse Nova', 'flag'],
    'castle.ability.arrowRain': ['[W] Arrow Rain', 'flag'],
    'castle.ability.emergencyMilitia': ['[E] Emergency Militia', 'flag'],
    'castle.ability.scorchedEarth': ['[R] Scorched Earth', 'flag'],
    'castle.abilityPower': ['Last Stand Ability Power', '%'],
    'castle.abilityCdMul': ['Last Stand Cooldown', '%'],
    'castle.addonCost': ['Castle Add-On Cost', '%'],
    'castle.dmgMul': ['Castle Add-On Damage', '%'],
    'castle.rateMul': ['Castle Add-On Cooldown', '%'],
    'castle.extraArrows': ['Rampart Volley Arrows', 'flat'],
    'castle.extraKnights': ['Sally Port Knights', 'flat'],
    'castle.interest': ['Wave Treasury Interest', 'pctflat'],
    'castle.killBonus': ['Gate Kill Gold Bonus', 'pctflat'],
    'castle.warHornDmg': ['War Horn Damage Buff', 'pctflat'],
    'castle.warHornDur': ['War Horn Duration', 'sec'],
  };

  const state = {
    ranks: {},
    points: 0,
    open: false,
    prevPaused: false,
    tab: 'offense', // 'offense' | 'arcane' | 'fort' | 'economy' | 'castle'
    selectedId: 'off_sharpen',
    hoveredId: null,
  };

  let overlay = null;
  let ptsEl = null;
  let svgEl = null;
  let stageEl = null;
  let gridEl = null;
  let branchMetaEl = null;
  let inspectorEl = null;
  const tabBtns = {};
  const branchEls = {};
  const btnRefs = {};

  function iconSvg(name, size) {
    if (typeof window !== 'undefined' && window.__cwIcons && typeof window.__cwIcons.get === 'function') {
      return window.__cwIcons.get(name, size);
    }
    return '';
  }

  function formatEffectVal(eff, rank) {
    const meta = EFFECT_LABELS[eff.key] || [eff.key, eff.flag ? 'flag' : eff.mult !== undefined ? '%' : 'flat'];
    const kind = meta[1];
    if (eff.flag || kind === 'flag') return rank > 0 ? 'Active' : 'Locked';
    const raw = (eff.mult !== undefined ? eff.mult : (eff.flat || 0)) * rank;
    if (raw === 0) {
      if (kind === '%' || kind === 'pctflat') return '0%';
      if (kind === 'gold') return '0g';
      if (kind === 'sec') return '0s';
      return '0';
    }
    const sign = raw > 0 ? '+' : '';
    if (kind === '%' || kind === 'pctflat') return `${sign}${Math.round(raw * 100)}%`;
    if (kind === 'gold') return `${sign}${Math.round(raw)}g`;
    if (kind === 'sec') return `${sign}${Math.round(raw)}s`;
    if (kind === 'dec') return `${sign}${raw.toFixed(1)}`;
    return `${sign}${Math.round(raw)}`;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          state.points = Math.max(0, Math.floor(Number(data.points) || 0));
          state.ranks = {};
          if (data.ranks && typeof data.ranks === 'object') {
            for (const id of Object.keys(nodeMap)) {
              const r = Math.floor(Number(data.ranks[id]) || 0);
              if (r > 0) state.ranks[id] = Math.min(nodeMap[id].maxRank, r);
            }
          }
        }
      }
    } catch (e) {}
    rebuildModifiers();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        points: state.points,
        ranks: state.ranks,
      }));
    } catch (e) {}
  }

  function rebuildModifiers() {
    const prevMaxHp = typeof G !== 'undefined' ? G.maxLives : 20;
    ModifierSystem.reset();
    for (const node of SKILL_TREE_NODES) {
      const r = state.ranks[node.id] || 0;
      if (r <= 0) continue;
      for (const eff of node.effects) ModifierSystem.applyEffect(eff, r);
    }
    if (typeof CastleResearch !== 'undefined' && typeof CastleResearch.applyModifiers === 'function') CastleResearch.applyModifiers();
    if (typeof ModifierSystem.reapplyTemp === 'function') ModifierSystem.reapplyTemp();
    if (typeof G !== 'undefined' && G.B) {
      const baseHp = (typeof activeLevelDef === 'function' && activeLevelDef() && activeLevelDef().baseHp !== undefined) ? activeLevelDef().baseHp : 20;
      const newMax = Math.max(1, Math.round(ModifierSystem.get('beacon.maxHp', baseHp)));
      if (newMax !== prevMaxHp) {
        const diff = newMax - prevMaxHp;
        G.maxLives = newMax;
        if (diff > 0) G.lives = Math.min(newMax, G.lives + diff);
        else G.lives = Math.min(G.lives, newMax);
      }
    }
    if (typeof CastleSystem !== 'undefined' && CastleSystem.syncStats) {
      CastleSystem.syncStats();
      if (CastleSystem.updateHUD) CastleSystem.updateHUD();
      if (CastleSystem.popoverOpen && CastleSystem.renderPopover) CastleSystem.renderPopover();
    }
  }

  function getRank(nodeId) {
    return state.ranks[nodeId] || 0;
  }

  function reqsMet(node) {
    if (!node.requires || !node.requires.length) return true;
    return node.requires.every(id => getRank(id) > 0);
  }

  function canBuy(nodeId) {
    const node = nodeMap[nodeId];
    if (!node) return false;
    return reqsMet(node) && getRank(nodeId) < node.maxRank && state.points >= node.cost;
  }

  function flashNode(nodeId) {
    const el = btnRefs[nodeId];
    if (!el) return;
    const frame = el.querySelector('.cws-frame');
    if (!frame) return;
    frame.classList.remove('cw-gold-flash');
    void frame.offsetWidth;
    frame.classList.add('cw-gold-flash');
  }

  function buyNode(nodeId) {
    if (!canBuy(nodeId)) return false;
    const node = nodeMap[nodeId];
    state.points -= node.cost;
    state.ranks[nodeId] = getRank(nodeId) + 1;
    state.selectedId = nodeId;
    rebuildModifiers();
    save();
    if (window.__cwUISfx && typeof window.__cwUISfx.unlock === 'function') window.__cwUISfx.unlock();
    else if (typeof sfx === 'function' && typeof CAM !== 'undefined') sfx('uiClick', CAM.x, CAM.z, 0.9);
    renderUI();
    flashNode(nodeId);
    return true;
  }

  function addPoints(n) {
    const add = Math.floor(Number(n) || 0);
    if (!add) return;
    state.points = Math.max(0, state.points + add);
    save();
    if (state.open) renderUI();
  }

  function resetAll() {
    let refund = 0;
    for (const node of SKILL_TREE_NODES) {
      refund += (state.ranks[node.id] || 0) * node.cost;
    }
    state.ranks = {};
    state.points += refund;
    rebuildModifiers();
    save();
    renderUI();
  }

  function pickDefaultSelectionForTab(tabId) {
    const tab = SKILL_TREE_TABS.find(t => t.id === tabId) || SKILL_TREE_TABS[0];
    const brSet = new Set(tab.branches);
    const list = SKILL_TREE_NODES.filter(n => brSet.has(n.branch));
    if (state.selectedId && nodeMap[state.selectedId] && brSet.has(nodeMap[state.selectedId].branch)) {
      return state.selectedId;
    }
    const avail = list.find(n => canBuy(n.id));
    return (avail && avail.id) || (list[0] && list[0].id) || 'off_sharpen';
  }

  function ensureDOM() {
    if (overlay) return;
    const style = document.createElement('style');
    style.textContent = `
@keyframes cwsDashFlow {
  0% { stroke-dashoffset: 32; }
  100% { stroke-dashoffset: 0; }
}
@keyframes cwsAvailPulse {
  0%, 100% { box-shadow: 0 0 0 0 var(--ui-accent-soft, rgba(232, 176, 74, 0.2)), inset 0 0 12px var(--ui-accent-soft, rgba(232, 176, 74, 0.16)); }
  50% { box-shadow: 0 0 22px 2px var(--cw-accent-glow, rgba(232, 176, 74, 0.42)), inset 0 0 16px var(--cw-accent-glow, rgba(232, 176, 74, 0.3)); }
}
#cw-skill-overlay, #cw-skill-overlay * {
  box-sizing: border-box;
  font-family: var(--ui-font-body, 'Plus Jakarta Sans', system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
}
#cw-skill-overlay {
  position: fixed; inset: 0; z-index: 9500;
  display: none; flex-direction: column;
  background: radial-gradient(circle at 36% 24%, rgba(20, 24, 38, 0.92), rgba(5, 7, 13, 0.96));
  backdrop-filter: blur(14px) saturate(118%);
  -webkit-backdrop-filter: blur(14px) saturate(118%);
  color: var(--ui-text, #f3ead8);
  overflow: hidden;
  user-select: none; -webkit-user-select: none;
}
#cw-skill-overlay.open { display: flex; }

.cws-hdr {
  display: flex; align-items: center; justify-content: space-between; gap: 14px;
  padding: 14px 24px;
  border-bottom: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  background: var(--ui-bg, rgba(9, 11, 17, 0.84));
  flex-shrink: 0;
  flex-wrap: wrap;
}
.cws-hdr-l { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.cws-title {
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 19px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase;
  color: var(--ui-accent, #e8b04a);
  text-shadow: 0 2px 18px var(--ui-accent-soft, rgba(232, 176, 74, 0.24));
}
.cws-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cws-tab {
  appearance: none; display: inline-flex; align-items: center; gap: 7px;
  padding: 7px 13px; cursor: pointer;
  clip-path: var(--ui-chamfer-xs, polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px));
  background: var(--ui-surface, rgba(18, 21, 31, 0.86));
  color: var(--ui-muted, #a79d8a);
  border: 1px solid rgba(255, 244, 224, 0.14);
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
  transition: all 0.16s ease;
}
.cws-tab:hover { border-color: var(--ui-accent, #e8b04a); color: var(--ui-text, #f3ead8); }
.cws-tab.active {
  background: var(--ui-accent-soft, rgba(232, 176, 74, 0.18));
  border-color: var(--ui-accent, #e8b04a);
  color: var(--ui-accent, #e8b04a);
}
.cws-hdr-r { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cws-pts {
  padding: 7px 14px;
  clip-path: var(--ui-chamfer-xs, none);
  background: var(--ui-accent-soft, rgba(232, 176, 74, 0.16));
  border: 1px solid var(--ui-accent, #e8b04a);
  color: var(--ui-text, #f3ead8);
  font-size: 12px; font-weight: 700; letter-spacing: 0.06em;
}
.cws-btn {
  appearance: none; padding: 7px 14px; cursor: pointer;
  clip-path: var(--ui-chamfer-xs, none);
  background: var(--ui-surface, rgba(18, 21, 31, 0.86));
  color: var(--ui-text, #f3ead8);
  border: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  font-size: 12px; font-weight: 600; letter-spacing: 0.04em;
  transition: all 0.15s ease;
}
.cws-btn:hover { background: var(--ui-accent-soft, rgba(232, 176, 74, 0.18)); border-color: var(--ui-accent, #e8b04a); color: #ffffff; }
.cws-btn.warn { border-color: rgba(229, 85, 60, 0.55); color: #ffb3a6; }

/* 72% Constellation Canvas + 28% Right-Hand Inspector Panel */
.cws-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 72%) minmax(280px, 28%);
}

/* Blueprint Constellation Canvas */
.cws-canvas {
  position: relative;
  overflow: auto;
  display: flex;
  flex-direction: column;
  padding: 20px 28px 34px;
  border-right: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
  background:
    radial-gradient(circle at 50% 38%, var(--ui-accent-soft, rgba(232, 176, 74, 0.12)) 0%, transparent 56%),
    linear-gradient(rgba(255, 246, 224, 0.032) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 246, 224, 0.032) 1px, transparent 1px),
    linear-gradient(rgba(255, 246, 224, 0.065) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 246, 224, 0.065) 1px, transparent 1px);
  background-size: 100% 100%, 32px 32px, 32px 32px, 128px 128px, 128px 128px;
}
.cws-canvas-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  max-width: 920px;
  width: 100%;
  margin: 0 auto 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 244, 224, 0.1);
}
.cws-cm-name {
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 15px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
  color: var(--ui-text, #f3ead8);
}
.cws-cm-desc {
  font-size: 12px; color: var(--ui-muted, #a79d8a); margin-left: 10px;
}
.cws-cm-prog {
  font-size: 11.5px; font-weight: 700; color: var(--ui-accent, #e8b04a); white-space: nowrap;
}

.cws-stage {
  position: relative;
  width: 100%;
  max-width: 920px;
  margin: auto;
  padding: 12px 0 18px;
}
.cws-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
  overflow: visible;
}
.cws-link-flow {
  stroke-dasharray: 8 8;
  animation: cwsDashFlow 1.6s linear infinite;
}

.cws-grid {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: center;
  gap: 28px;
}
.cws-grid.multi {
  display: grid;
  grid-template-columns: repeat(3, minmax(190px, 1fr));
  gap: 22px;
}
.cws-branch {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 340px;
  flex: 1;
  max-width: 520px;
  padding: 12px 16px 16px;
}
.cws-grid.multi .cws-branch {
  min-width: 0;
  max-width: none;
  padding: 12px 10px 14px;
  background: rgba(8, 10, 16, 0.36);
  border: 1px solid rgba(255, 244, 224, 0.08);
  clip-path: var(--ui-chamfer, none);
}
.cws-branch.hidden { display: none; }
.cws-bhdr {
  text-align: center;
  margin-bottom: 14px;
  padding-bottom: 8px;
  width: 100%;
  border-bottom: 1px solid rgba(255, 244, 224, 0.1);
}
.cws-grid:not(.multi) .cws-bhdr { display: none; }
.cws-bname {
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 12.5px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
}
.cws-bdesc { font-size: 10.5px; color: var(--ui-muted, #a79d8a); margin-top: 3px; }

.cws-rows {
  display: flex;
  flex-direction: column;
  gap: 44px;
  width: 100%;
  align-items: center;
}
.cws-grid.multi .cws-rows {
  gap: 36px;
}
.cws-row {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 88px;
  width: 100%;
}
.cws-grid.multi .cws-row {
  gap: 36px;
}

/* Constellation Node — Crisp Diamond/Hex Icon Frame + Rank Pips Underneath */
.cws-node {
  position: relative;
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 4px;
  background: transparent;
  border: 0;
  cursor: pointer;
  color: var(--ui-muted, #a79d8a);
  transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.18s ease;
}
.cws-node:hover { transform: scale(1.07); }
.cws-node:focus-visible { outline: none; }
.cws-node:focus-visible .cws-frame {
  outline: 2px solid var(--ui-accent, #e8b04a);
  outline-offset: 4px;
}

.cws-frame {
  position: relative;
  width: 66px;
  height: 66px;
  display: flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(50% 2%, 94% 26%, 94% 74%, 50% 98%, 6% 74%, 6% 26%);
  background: linear-gradient(155deg, rgba(24, 28, 38, 0.96), rgba(11, 13, 20, 0.98));
  border: 2px solid rgba(130, 140, 162, 0.32);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.62), inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.2s ease, color 0.18s ease;
}
.cws-node.is-keystone .cws-frame {
  width: 72px;
  height: 72px;
  clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
}
.cws-frame::after {
  content: '';
  position: absolute;
  inset: 4px;
  clip-path: inherit;
  border: 1px solid rgba(255, 246, 224, 0.08);
  pointer-events: none;
}
.cws-grid.multi .cws-frame { width: 58px; height: 58px; }
.cws-grid.multi .cws-node.is-keystone .cws-frame { width: 64px; height: 64px; }

/* Node States: Locked (Etched Dark Iron), Available (Pulsing Accent), Unlocked/Maxed (Burnished Gold/Accent) */
.cws-node.locked {
  opacity: 0.45;
}
.cws-node.locked .cws-frame {
  background: linear-gradient(160deg, rgba(20, 22, 28, 0.92), rgba(10, 11, 15, 0.96));
  border-color: rgba(100, 108, 124, 0.32);
  color: #6b7282;
}
.cws-node.ready .cws-frame {
  border-color: rgba(255, 244, 224, 0.28);
  color: var(--ui-text, #f3ead8);
}
.cws-node.avail {
  opacity: 1;
}
.cws-node.avail .cws-frame {
  background: linear-gradient(155deg, rgba(30, 32, 46, 0.96), rgba(14, 16, 24, 0.98));
  border-color: var(--ui-accent, #e8b04a);
  color: var(--ui-accent, #e8b04a);
  animation: cwsAvailPulse 2.1s ease-in-out infinite;
}
.cws-node.unlocked .cws-frame {
  background: linear-gradient(150deg, var(--ui-accent-soft, rgba(232, 176, 74, 0.34)), rgba(38, 30, 18, 0.94));
  border-color: var(--ui-accent, #e8b04a);
  color: #fff6dc;
  box-shadow: 0 0 22px var(--ui-accent-soft, rgba(232, 176, 74, 0.32)), inset 0 1px 0 rgba(255, 250, 232, 0.28);
}
.cws-node.maxed .cws-frame {
  background: linear-gradient(145deg, var(--ui-accent, #e8b04a) 0%, #c4882a 55%, #8a5a18 100%);
  border-color: #fff1c2;
  color: #120e08;
  box-shadow: 0 0 28px var(--cw-accent-glow, rgba(232, 176, 74, 0.55)), inset 0 1px 0 rgba(255, 255, 255, 0.55);
}
.cws-node.selected .cws-frame {
  filter: brightness(1.12);
  box-shadow: 0 0 0 3px rgba(10, 12, 18, 0.9), 0 0 0 5px var(--ui-accent, #e8b04a), 0 0 26px var(--cw-accent-glow, rgba(232, 176, 74, 0.45));
}

/* Rank Pips Underneath Node */
.cws-pips {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  background: rgba(6, 8, 14, 0.72);
  border: 1px solid rgba(255, 244, 224, 0.1);
}
.cws-pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1px solid rgba(232, 176, 74, 0.45);
  background: rgba(16, 18, 26, 0.9);
}
.cws-pip.on {
  background: var(--ui-accent, #e8b04a);
  border-color: #fff3cb;
  box-shadow: 0 0 7px var(--cw-accent-glow, rgba(232, 176, 74, 0.6));
}
.cws-node.locked .cws-pip {
  border-color: rgba(110, 118, 134, 0.4);
}

/* Right-Hand 28% Inspector Panel */
.cws-inspector {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  padding: 24px 22px;
  background: var(--ui-bg, rgba(9, 11, 17, 0.86));
  overflow-y: auto;
  box-shadow: inset 1px 0 0 rgba(255, 246, 224, 0.05);
}
.cws-insp-top {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cws-insp-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
}
.cws-insp-badge {
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(50% 2%, 94% 26%, 94% 74%, 50% 98%, 6% 74%, 6% 26%);
  background: linear-gradient(155deg, var(--ui-accent-soft, rgba(232, 176, 74, 0.22)), var(--ui-surface, rgba(18, 21, 31, 0.94)));
  border: 1.5px solid var(--ui-accent, #e8b04a);
  color: var(--ui-accent, #e8b04a);
  box-shadow: 0 0 20px var(--ui-accent-soft, rgba(232, 176, 74, 0.2));
}
.cws-insp-kicker {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ui-muted, #a79d8a);
}
.cws-insp-title {
  margin: 4px 0 2px;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--ui-text, #f3ead8);
  line-height: 1.18;
}
.cws-insp-rankline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ui-accent, #e8b04a);
}
.cws-insp-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--ui-muted, #b2a896);
}

.cws-insp-box {
  padding: 12px 14px;
  background: var(--ui-surface, rgba(18, 21, 31, 0.86));
  border: 1px solid rgba(255, 244, 224, 0.1);
  clip-path: var(--ui-chamfer-sm, none);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.cws-insp-box-hdr {
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ui-accent, #e8b04a);
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255, 244, 224, 0.08);
}
.cws-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.cws-stat-lbl { color: var(--ui-muted, #a79d8a); }
.cws-stat-vals { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; white-space: nowrap; }
.cws-stat-cur { color: var(--ui-text, #f3ead8); }
.cws-stat-arr { color: var(--ui-muted, #a79d8a); font-size: 11px; }
.cws-stat-nxt { color: var(--ui-accent, #e8b04a); }

.cws-req-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
}
.cws-req-item { display: flex; align-items: center; justify-content: space-between; color: var(--ui-muted, #a79d8a); }
.cws-req-item.ok { color: #98e0a8; }
.cws-req-item.miss { color: #e88e7d; }

.cws-insp-foot {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34));
}
.cws-cost-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--ui-muted, #a79d8a);
}
.cws-cost-row b {
  color: var(--ui-accent, #e8b04a);
  font-size: 13.5px;
}
.cws-unlock-btn {
  appearance: none;
  width: 100%;
  height: 44px;
  clip-path: var(--ui-chamfer-sm, none);
  border: 1px solid var(--ui-accent, #e8b04a);
  background: linear-gradient(180deg, var(--ui-accent, #e8b04a), #c4882a);
  color: #0e0c09;
  font-family: var(--ui-font-display, 'Cinzel', Georgia, serif);
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: 0 8px 24px var(--ui-accent-soft, rgba(232, 176, 74, 0.25));
  transition: transform 0.15s ease, filter 0.15s ease, opacity 0.15s ease;
}
.cws-unlock-btn:hover:not(:disabled) {
  filter: brightness(1.08);
  transform: translateY(-1px);
}
.cws-unlock-btn:disabled {
  background: var(--ui-surface, rgba(22, 25, 34, 0.9));
  border-color: rgba(255, 244, 224, 0.16);
  color: var(--ui-muted, #8e8676);
  box-shadow: none;
  cursor: not-allowed;
}
.cws-unlock-btn.is-maxed {
  background: rgba(24, 58, 38, 0.85);
  border-color: rgba(118, 214, 146, 0.55);
  color: #b7f5c8;
}

@media (max-width: 900px) {
  .cws-split {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .cws-canvas { border-right: 0; border-bottom: 1px solid var(--ui-border, rgba(232, 176, 74, 0.34)); }
  .cws-inspector { max-height: 44vh; }
  .cws-grid.multi { grid-template-columns: 1fr; }
}
`;
    document.head.appendChild(style);

    overlay = document.createElement('div');
    overlay.id = 'cw-skill-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Skill Tree');

    const hdr = document.createElement('div');
    hdr.className = 'cws-hdr';
    const hdrL = document.createElement('div');
    hdrL.className = 'cws-hdr-l';
    const title = document.createElement('div');
    title.className = 'cws-title';
    title.textContent = 'Skill Constellation';
    const tabBar = document.createElement('div');
    tabBar.className = 'cws-tabs';
    for (const t of SKILL_TREE_TABS) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'cws-tab' + (state.tab === t.id ? ' active' : '');
      tb.dataset.tab = t.id;
      tb.innerHTML = `${iconSvg(t.icon, 14)}<span>${t.label}</span>`;
      tb.addEventListener('click', () => setTab(t.id));
      tabBar.appendChild(tb);
      tabBtns[t.id] = tb;
    }
    hdrL.appendChild(title);
    hdrL.appendChild(tabBar);

    const hdrR = document.createElement('div');
    hdrR.className = 'cws-hdr-r';
    ptsEl = document.createElement('div');
    ptsEl.className = 'cws-pts';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'cws-btn warn';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', resetAll);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'cws-btn';
    closeBtn.textContent = 'Close (Esc)';
    closeBtn.addEventListener('click', () => setOpen(false));
    hdrR.appendChild(ptsEl);
    hdrR.appendChild(resetBtn);
    hdrR.appendChild(closeBtn);
    hdr.appendChild(hdrL);
    hdr.appendChild(hdrR);

    const split = document.createElement('div');
    split.className = 'cws-split';

    const canvas = document.createElement('div');
    canvas.className = 'cws-canvas';

    branchMetaEl = document.createElement('div');
    branchMetaEl.className = 'cws-canvas-meta';
    canvas.appendChild(branchMetaEl);

    stageEl = document.createElement('div');
    stageEl.className = 'cws-stage';

    svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgEl.setAttribute('class', 'cws-svg');

    gridEl = document.createElement('div');
    gridEl.className = 'cws-grid';

    for (const br of SKILL_TREE_BRANCHES) {
      const col = document.createElement('div');
      col.className = 'cws-branch' + (br.tab !== state.tab ? ' hidden' : '');
      branchEls[br.id] = { el: col, tab: br.tab };
      const bhdr = document.createElement('div');
      bhdr.className = 'cws-bhdr';
      bhdr.innerHTML = `<div class="cws-bname" style="color:${br.color}">${br.name}</div><div class="cws-bdesc">${br.desc}</div>`;
      col.appendChild(bhdr);

      const rowsWrap = document.createElement('div');
      rowsWrap.className = 'cws-rows';
      const brNodes = SKILL_TREE_NODES.filter(n => n.branch === br.id);
      for (let r = 0; r <= 4; r++) {
        const rowNodes = brNodes.filter(n => n.row === r).sort((a, b) => a.col - b.col);
        if (!rowNodes.length) continue;
        const rowEl = document.createElement('div');
        rowEl.className = 'cws-row';
        for (const node of rowNodes) {
          const isKeystone = node.row === 0 || node.row >= 3 && node.col === 0.5;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cws-node' + (isKeystone ? ' is-keystone' : '');
          btn.dataset.nodeId = node.id;
          btn.setAttribute('aria-label', node.name);
          let pipsHtml = '';
          for (let i = 0; i < node.maxRank; i++) pipsHtml += '<span class="cws-pip"></span>';
          btn.innerHTML = `
            <span class="cws-frame">${iconSvg(node.icon || br.icon || 'shield', 24)}</span>
            <span class="cws-pips" aria-hidden="true">${pipsHtml}</span>
          `;
          btn.addEventListener('pointerenter', () => {
            state.hoveredId = node.id;
            renderInspector();
          });
          btn.addEventListener('pointerleave', () => {
            if (state.hoveredId === node.id) {
              state.hoveredId = null;
              renderInspector();
            }
          });
          btn.addEventListener('click', () => {
            const wasSelected = state.selectedId === node.id;
            state.selectedId = node.id;
            if (wasSelected && canBuy(node.id)) {
              buyNode(node.id);
            } else {
              renderUI();
            }
          });
          rowEl.appendChild(btn);
          btnRefs[node.id] = btn;
        }
        rowsWrap.appendChild(rowEl);
      }
      col.appendChild(rowsWrap);
      gridEl.appendChild(col);
    }

    stageEl.appendChild(svgEl);
    stageEl.appendChild(gridEl);
    canvas.appendChild(stageEl);

    inspectorEl = document.createElement('aside');
    inspectorEl.className = 'cws-inspector';
    inspectorEl.setAttribute('aria-label', 'Skill Inspector');

    split.appendChild(canvas);
    split.appendChild(inspectorEl);

    overlay.appendChild(hdr);
    overlay.appendChild(split);
    document.body.appendChild(overlay);

    const stopBubble = e => e.stopPropagation();
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu']) {
      overlay.addEventListener(ev, stopBubble);
    }
    overlay.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        setOpen(false);
      }
      e.stopPropagation();
    });
    window.addEventListener('resize', () => { if (state.open) drawLines(); });
  }

  function drawLines() {
    if (!svgEl || !stageEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;
    svgEl.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
    svgEl.innerHTML = '';

    const accentCol = (typeof getComputedStyle === 'function' && document.documentElement)
      ? (getComputedStyle(document.documentElement).getPropertyValue('--ui-accent').trim() || '#e8b04a')
      : '#e8b04a';

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `<filter id="cwsGlow" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    svgEl.appendChild(defs);

    const tabObj = SKILL_TREE_TABS.find(t => t.id === state.tab) || SKILL_TREE_TABS[0];
    const activeBranches = new Set(tabObj.branches);

    for (const node of SKILL_TREE_NODES) {
      if (!activeBranches.has(node.branch)) continue;
      const toBtn = btnRefs[node.id];
      if (!toBtn || !node.requires || !node.requires.length) continue;
      const toFrame = toBtn.querySelector('.cws-frame') || toBtn;
      const tb = toFrame.getBoundingClientRect();
      const x2 = tb.left + tb.width / 2 - stageRect.left;
      const y2 = tb.top + tb.height / 2 - stageRect.top;

      for (const reqId of node.requires) {
        const fromBtn = btnRefs[reqId];
        if (!fromBtn) continue;
        const fromFrame = fromBtn.querySelector('.cws-frame') || fromBtn;
        const fb = fromFrame.getBoundingClientRect();
        const x1 = fb.left + fb.width / 2 - stageRect.left;
        const y1 = fb.top + fb.height / 2 - stageRect.top;

        const midY = (y1 + y2) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const parentUnlocked = getRank(reqId) > 0;
        const bothUnlocked = parentUnlocked && getRank(node.id) > 0;

        // Base curved Bezier path
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-linecap', 'round');
        if (parentUnlocked) {
          path.setAttribute('stroke', accentCol);
          path.setAttribute('stroke-width', bothUnlocked ? '2.6' : '2');
          path.setAttribute('stroke-opacity', bothUnlocked ? '0.92' : '0.58');
          path.setAttribute('filter', 'url(#cwsGlow)');
        } else {
          path.setAttribute('stroke', 'rgba(130, 140, 160, 0.28)');
          path.setAttribute('stroke-width', '1.5');
          path.setAttribute('stroke-dasharray', '4 5');
        }
        svgEl.appendChild(path);

        // Subtle animated dash flow along unlocked Bezier links
        if (parentUnlocked) {
          const flow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          flow.setAttribute('d', d);
          flow.setAttribute('fill', 'none');
          flow.setAttribute('stroke', '#fff4cf');
          flow.setAttribute('stroke-width', '1.35');
          flow.setAttribute('stroke-opacity', bothUnlocked ? '0.72' : '0.45');
          flow.setAttribute('class', 'cws-link-flow');
          svgEl.appendChild(flow);
        }
      }
    }
  }

  function renderInspector() {
    if (!inspectorEl) return;
    const activeId = state.hoveredId || state.selectedId || pickDefaultSelectionForTab(state.tab);
    const node = nodeMap[activeId] || SKILL_TREE_NODES[0];
    if (!node) return;
    const br = branchMap[node.branch] || SKILL_TREE_BRANCHES[0];
    const rank = getRank(node.id);
    const maxed = rank >= node.maxRank;
    const okReqs = reqsMet(node);
    const can = canBuy(node.id);
    const statusText = maxed ? 'MAXED' : rank > 0 ? `RANK ${rank} / ${node.maxRank}` : okReqs ? (can ? 'AVAILABLE' : 'INSUFFICIENT SP') : 'LOCKED';

    const statsRows = (node.effects || []).map(eff => {
      const meta = EFFECT_LABELS[eff.key] || [eff.key, 'flat'];
      const curStr = formatEffectVal(eff, rank);
      const nxtStr = maxed ? 'Maxed' : formatEffectVal(eff, Math.min(node.maxRank, rank + 1));
      return `<div class="cws-stat-row">
        <span class="cws-stat-lbl">${meta[0]}</span>
        <span class="cws-stat-vals">
          <span class="cws-stat-cur">${curStr}</span>
          ${maxed ? '' : `<span class="cws-stat-arr">→</span><span class="cws-stat-nxt">${nxtStr}</span>`}
        </span>
      </div>`;
    }).join('');

    const reqHtml = (node.requires && node.requires.length)
      ? `<div class="cws-insp-box">
          <div class="cws-insp-box-hdr">Prerequisites</div>
          <div class="cws-req-list">
            ${node.requires.map(rid => {
              const rn = nodeMap[rid];
              const met = getRank(rid) > 0;
              return `<div class="cws-req-item ${met ? 'ok' : 'miss'}"><span>${(rn && rn.name) || rid}</span><span>${met ? 'Met' : 'Required'}</span></div>`;
            }).join('')}
          </div>
        </div>`
      : '';

    const btnText = maxed ? 'Max Rank Reached' : !okReqs ? 'Prerequisite Locked' : state.points >= node.cost ? `Unlock (${node.cost} SP)` : `Need ${node.cost} SP`;

    inspectorEl.innerHTML = `
      <div class="cws-insp-top">
        <div class="cws-insp-head">
          <div class="cws-insp-badge">${iconSvg(node.icon || br.icon || 'shield', 28)}</div>
          <div style="min-width:0;">
            <div class="cws-insp-kicker">${br.name} · ${statusText}</div>
            <h3 class="cws-insp-title">${node.name}</h3>
            <div class="cws-insp-rankline">Rank ${rank} / ${node.maxRank}</div>
          </div>
        </div>
        <p class="cws-insp-desc">${node.desc}</p>
        <div class="cws-insp-box">
          <div class="cws-insp-box-hdr">Rank Progression</div>
          ${statsRows || '<div class="cws-stat-row"><span class="cws-stat-lbl">Effect</span><span class="cws-stat-cur">Passive</span></div>'}
        </div>
        ${reqHtml}
      </div>
      <div class="cws-insp-foot">
        <div class="cws-cost-row">
          <span>Unlock Cost</span>
          <b>${maxed ? '—' : `${node.cost} SP`}</b>
        </div>
        <button type="button" class="cws-unlock-btn cw-sheen-btn${maxed ? ' is-maxed' : ''}" data-cws-unlock="${node.id}" ${can ? '' : 'disabled'}>${btnText}</button>
      </div>
    `;
    const uBtn = inspectorEl.querySelector('[data-cws-unlock]');
    if (uBtn) {
      uBtn.addEventListener('click', () => buyNode(node.id));
    }
  }

  function renderUI() {
    if (!overlay) return;
    ptsEl.textContent = `Skill Points: ${state.points} SP`;
    const tabObj = SKILL_TREE_TABS.find(t => t.id === state.tab) || SKILL_TREE_TABS[0];
    const brSet = new Set(tabObj.branches);
    state.selectedId = pickDefaultSelectionForTab(state.tab);

    // Update branch header metadata
    if (branchMetaEl) {
      const nodesInTab = SKILL_TREE_NODES.filter(n => brSet.has(n.branch));
      const curRanks = nodesInTab.reduce((s, n) => s + getRank(n.id), 0);
      const maxRanks = nodesInTab.reduce((s, n) => s + n.maxRank, 0);
      const primaryBr = branchMap[tabObj.branches[0]];
      const subDesc = tabObj.id === 'castle' ? 'Bastion, Last Stand abilities, and Citadel Command' : (primaryBr ? primaryBr.desc : '');
      branchMetaEl.innerHTML = `
        <div><span class="cws-cm-name">${tabObj.label} Constellation</span><span class="cws-cm-desc">${subDesc}</span></div>
        <span class="cws-cm-prog">${curRanks} / ${maxRanks} Ranks</span>
      `;
    }

    for (const node of SKILL_TREE_NODES) {
      const el = btnRefs[node.id];
      if (!el) continue;
      const isKeystone = node.row === 0 || (node.row >= 3 && node.col === 0.5);
      const rank = getRank(node.id);
      const maxed = rank >= node.maxRank;
      const okReqs = reqsMet(node);
      const avail = okReqs && !maxed && state.points >= node.cost;
      const stateCls = maxed ? 'maxed' : rank > 0 ? 'unlocked' : avail ? 'avail' : okReqs ? 'ready' : 'locked';
      el.className = 'cws-node' + (isKeystone ? ' is-keystone' : '') + ' ' + stateCls + (state.selectedId === node.id ? ' selected' : '');
      const pips = el.querySelectorAll('.cws-pip');
      pips.forEach((p, idx) => p.classList.toggle('on', idx < rank));
    }

    if (gridEl) gridEl.classList.toggle('multi', tabObj.branches.length > 1);
    for (const tid of Object.keys(tabBtns)) tabBtns[tid].classList.toggle('active', tid === state.tab);
    for (const bid of Object.keys(branchEls)) branchEls[bid].el.classList.toggle('hidden', !brSet.has(bid));
    renderInspector();
    requestAnimationFrame(drawLines);
  }

  function setTab(next) {
    const alias = next === 'towers' ? 'offense' : next;
    const valid = SKILL_TREE_TABS.some(t => t.id === alias) ? alias : 'offense';
    state.tab = valid;
    state.hoveredId = null;
    state.selectedId = pickDefaultSelectionForTab(valid);
    if (overlay) renderUI();
  }

  function setOpen(next) {
    ensureDOM();
    const want = !!next;
    if (want === state.open) return;
    state.open = want;
    overlay.classList.toggle('open', want);
    if (want) {
      state.prevPaused = !!G.paused;
      G.paused = true;
      renderUI();
    } else {
      G.paused = state.prevPaused;
    }
  }

  function init() {
    load();
    ensureDOM();
  }

  function setState(ranks, points) {
    state.ranks = {};
    if (ranks && typeof ranks === 'object') {
      for (const id of Object.keys(nodeMap)) {
        const r = Math.floor(Number(ranks[id]) || 0);
        if (r > 0) state.ranks[id] = Math.min(nodeMap[id].maxRank, r);
      }
    }
    if (points !== undefined && isFinite(Number(points))) {
      state.points = Math.max(0, Math.floor(Number(points)));
    }
    rebuildModifiers();
    save();
    renderUI();
  }

  function hardClear() {
    state.ranks = {};
    state.points = 0;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    rebuildModifiers();
    renderUI();
  }

  return {
    get open() { return state.open; },
    get points() { return state.points; },
    get ranks() { return state.ranks; },
    get tab() { return state.tab; },
    get selectedId() { return state.selectedId; },
    load,
    save,
    init,
    rebuildModifiers,
    getRank,
    canBuy,
    buyNode,
    addPoints,
    resetAll,
    setState,
    hardClear,
    setTab,
    setOpen,
    toggle() { setOpen(!state.open); },
  };
})();

window.SkillTree = SkillTree;
