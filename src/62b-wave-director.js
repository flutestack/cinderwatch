
// Adaptive Warlord Wave Director
// Loaded right after 62-game.js. Coordinates tank-escort formations and attaches
// Modular Monster Affixes to Elite spawns on Wave 12+ or Brutal Warlord mode.

const WaveDirector = (() => {
  const AFFIX_IDS = ['vampiric', 'mirror_plated', 'frostbound', 'volatile', 'juggernaut'];
  const ELITE_TYPES = new Set([
    'knight', 'brute', 'golem', 'brood',
    'ironclad_ram', 'shield_phalanx', 'mortar_beetle', 'tunnel_wyrm', 'plague_carrier',
    'aegis_weaver', 'war_drummer', 'phase_wraith', 'ash_necromancer',
    'sky_dropper', 'storm_manta', 'dread_gargoyle',
  ]);

  function getAvailableAffixes() {
    const reg = (typeof REGISTRIES !== 'undefined' && REGISTRIES.affixes) ? REGISTRIES.affixes : null;
    if (!reg) return AFFIX_IDS.slice();
    const keys = Object.keys(reg);
    return keys.length ? keys : AFFIX_IDS.slice();
  }

  function isEliteType(type) {
    if (!type) return false;
    const def = (typeof REGISTRIES !== 'undefined' && REGISTRIES.enemies) ? REGISTRIES.enemies[type] : null;
    if (!def || def.boss || def.isBoss) return false;
    if (ELITE_TYPES.has(type)) return true;
    return (def.hp || 0) >= 110;
  }

  function isAffixActive(waveNum) {
    const brutal = typeof G !== 'undefined' && G && G.difficulty === 'brutal';
    return brutal || (Number(waveNum) || 0) >= 12;
  }

  function pickEliteAffix(type, waveNum) {
    const pool = getAvailableAffixes();
    if (!pool.length) return null;
    const weights = {};
    for (let i = 0; i < pool.length; i++) weights[pool[i]] = 1.0;

    // Inspect current player defense composition to counter-pick intelligently
    let rangedCount = 0, slowCount = 0, infantryCount = 0, trapCount = 0;
    if (typeof G !== 'undefined' && G && Array.isArray(G.towers)) {
      for (let i = 0; i < G.towers.length; i++) {
        const tw = G.towers[i];
        if (!tw || !tw.alive) continue;
        const k = tw.kind;
        if (k === 'archer' || k === 'ballista_bastion' || k === 'sun_lens' || k === 'spire') rangedCount++;
        if (k === 'spire' || k === 'frost_obelisk' || k === 'war_belfry' || k === 'tar_boiler' || k === 'bramble_nursery') slowCount++;
        if (k === 'guard' || k === 'pikeman_garrison' || k === 'musketeer_outpost') infantryCount++;
        if (tw.def && tw.def.category === 'trap') trapCount++;
      }
    }

    if (weights.mirror_plated !== undefined && rangedCount >= 2) weights.mirror_plated += 0.9;
    if (weights.frostbound !== undefined && slowCount >= 1) weights.frostbound += 0.9;
    if (weights.vampiric !== undefined && infantryCount >= 1) weights.vampiric += 0.85;
    if (weights.volatile !== undefined && (infantryCount + trapCount) >= 2) weights.volatile += 0.9;
    if (weights.juggernaut !== undefined && (trapCount >= 1 || slowCount >= 2)) weights.juggernaut += 0.9;

    // Synergy nudges by monster archetype
    const def = (typeof REGISTRIES !== 'undefined' && REGISTRIES.enemies) ? REGISTRIES.enemies[type] : null;
    if (def) {
      if ((def.formationRole === 'tank' || def.cat === 'armor') && weights.juggernaut !== undefined) weights.juggernaut += 0.6;
      if ((def.fly || def.isFlying) && weights.mirror_plated !== undefined) weights.mirror_plated += 0.6;
      if (def.cat === 'support' && weights.frostbound !== undefined) weights.frostbound += 0.45;
      if (type === 'powder_runner' && weights.volatile !== undefined) weights.volatile += 0.5;
    }

    let total = 0;
    for (let i = 0; i < pool.length; i++) total += weights[pool[i]];
    const rFn = (typeof rnd === 'function') ? rnd : Math.random;
    let r = rFn() * total;
    for (let i = 0; i < pool.length; i++) {
      const id = pool[i];
      r -= weights[id];
      if (r <= 0) return id;
    }
    return pool[(waveNum || 0) % pool.length];
  }

  function arrangeFormations(q) {
    if (!Array.isArray(q) || q.length < 2) return;
    const enemies = (typeof REGISTRIES !== 'undefined' && REGISTRIES.enemies) ? REGISTRIES.enemies : {};
    const tanks = [];
    const escorts = [];
    for (let i = 0; i < q.length; i++) {
      const e = q[i];
      if (!e) continue;
      const def = enemies[e.type];
      const role = (def && def.formationRole)
        || (e.type === 'shield_phalanx' || e.type === 'ironclad_ram' ? 'tank'
          : (e.type === 'war_drummer' || e.type === 'aegis_weaver' || e.type === 'ash_necromancer' || e.type === 'powder_runner' ? 'escort' : null));
      if (role === 'tank') tanks.push(e);
      else if (role === 'escort') escorts.push(e);
    }
    if (!tanks.length || !escorts.length) return;
    // Tuck nearby escorts right behind a tank spawn (0.45s - 0.85s after tank) so formations engage immediately
    for (let i = 0; i < escorts.length; i++) {
      const esc = escorts[i];
      let bestTank = null, bestDt = 3.2;
      for (let j = 0; j < tanks.length; j++) {
        const dt = Math.abs(esc.t - tanks[j].t);
        if (dt < bestDt) { bestDt = dt; bestTank = tanks[j]; }
      }
      if (bestTank && esc.t <= bestTank.t + 0.35) {
        esc.t = bestTank.t + 0.48 + (i % 3) * 0.22;
      }
    }
    q.sort((a, b) => a.t - b.t);
  }

  function enhanceWaveQueue(q, waveNum, level) {
    if (!Array.isArray(q) || !q.length) return q;
    const wNum = Number(waveNum) || 0;
    const regEnemies = (typeof REGISTRIES !== 'undefined' && REGISTRIES.enemies) ? REGISTRIES.enemies : {};

    // 3-Act Story Campaign pacing hooks
    const storyBoss = (typeof StoryCampaign !== 'undefined' && StoryCampaign.getStoryBossForWave)
      ? StoryCampaign.getStoryBossForWave(wNum)
      : null;
    if (storyBoss && regEnemies[storyBoss]) {
      let replaced = false;
      for (let i = 0; i < q.length; i++) {
        const def = regEnemies[q[i].type];
        if (def && (def.boss || def.isBoss)) {
          q[i].type = storyBoss;
          replaced = true;
          break;
        }
      }
      if (!replaced) {
        q.unshift({ t: 2.2, type: storyBoss, hpMul: 1 + 0.4 * (Number(level) || 0) });
      }
    }
    // W4 Story Beat: rusted battering rams assault the outer gate
    if (wNum === 4 && regEnemies.ironclad_ram) {
      const hasRam = q.some(e => e && e.type === 'ironclad_ram');
      if (!hasRam) {
        const baseHp = (q[0] && q[0].hpMul) || 1.2;
        q.push({ t: 3.4, type: 'ironclad_ram', hpMul: baseHp });
        q.push({ t: 7.2, type: 'ironclad_ram', hpMul: baseHp });
      }
    }
    // W11 Story Beat (Act II Start): aerial assault tears open the skies
    if (wNum === 11) {
      const hasFlier = q.some(e => {
        const def = e && regEnemies[e.type];
        return !!(def && (def.fly || def.isFlying));
      });
      if (!hasFlier) {
        const flyType = regEnemies.cinder_wyvern ? 'cinder_wyvern' : (regEnemies.storm_manta ? 'storm_manta' : (regEnemies.bat ? 'bat' : null));
        if (flyType) {
          const baseHp = (q[0] && q[0].hpMul) || 1.6;
          q.push({ t: 2.6, type: flyType, hpMul: baseHp });
          q.push({ t: 4.8, type: flyType, hpMul: baseHp });
          q.push({ t: 7.4, type: flyType, hpMul: baseHp });
        }
      }
    }

    arrangeFormations(q);

    const active = isAffixActive(wNum);
    const brutal = typeof G !== 'undefined' && G && G.difficulty === 'brutal';
    const chance = brutal ? 0.85 : 0.62;
    const rFn = (typeof rnd === 'function') ? rnd : Math.random;
    let attached = 0;
    const eliteEntries = [];

    if (active) {
      for (let i = 0; i < q.length; i++) {
        const e = q[i];
        if (!e || !isEliteType(e.type)) continue;
        eliteEntries.push(e);
        if (e.affix || (Array.isArray(e.affixes) && e.affixes.length)) {
          attached++;
          continue;
        }
        if (rFn() < chance) {
          e.affix = pickEliteAffix(e.type, wNum);
          if (e.affix) attached++;
        }
      }
      // Guarantee at least 1 affixed elite whenever Wave 12+ or Brutal Warlord spawns elites
      if (attached === 0 && eliteEntries.length > 0) {
        const pick = eliteEntries[0];
        pick.affix = pickEliteAffix(pick.type, wNum);
        if (pick.affix) attached++;
      }
    }

    api.lastReport = {
      waveNum: wNum,
      level: Number(level) || 0,
      act: (typeof StoryCampaign !== 'undefined' && StoryCampaign.getActForWave) ? StoryCampaign.getActForWave(wNum) : 1,
      storyBoss: storyBoss || null,
      affixActive: active,
      brutal,
      elitesFound: eliteEntries.length,
      affixesAttached: attached,
    };
    return q;
  }

  const api = {
    AFFIX_IDS,
    isEliteType,
    isAffixActive,
    pickEliteAffix,
    arrangeFormations,
    enhanceWaveQueue,
    lastReport: null,
  };
  return api;
})();

if (typeof window !== 'undefined') window.WaveDirector = WaveDirector;
