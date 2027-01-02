
const MON = REGISTRIES.enemies;

// --- Kill-Heatmap Hotspot Tracker (top 2 densest death zones for enemy AI awareness) ---
const _killHeatPoints = [];
const _KILL_HEAT_MAX = 600;
let _hotspotCache = [];
let _hotspotDirty = true;
let _hotspotAt = -99;

function recordKillHeatPoint(x, z, isBoss) {
  if (!isFinite(x) || !isFinite(z)) return;
  _killHeatPoints.push({ x, z, w: isBoss ? 3 : 1 });
  if (_killHeatPoints.length > _KILL_HEAT_MAX) _killHeatPoints.shift();
  _hotspotDirty = true;
}

function clearKillHeatPoints() {
  _killHeatPoints.length = 0;
  _hotspotCache = [];
  _hotspotDirty = true;
  _hotspotAt = -99;
}

function getKillHotspots(maxCount = 2) {
  const now = (typeof G !== 'undefined' && G) ? (G.t || 0) : 0;
  if (!_hotspotDirty && Math.abs(now - _hotspotAt) < 0.35 && _hotspotCache.length <= maxCount) {
    return _hotspotCache;
  }
  _hotspotDirty = false;
  _hotspotAt = now;
  if (!_killHeatPoints.length) {
    _hotspotCache = [];
    return _hotspotCache;
  }
  const cellSize = 3.0;
  const cells = new Map();
  for (let i = 0; i < _killHeatPoints.length; i++) {
    const pt = _killHeatPoints[i];
    const gx = Math.floor(pt.x / cellSize);
    const gz = Math.floor(pt.z / cellSize);
    const key = gx + ',' + gz;
    let c = cells.get(key);
    if (!c) {
      c = { sumX: 0, sumZ: 0, w: 0, count: 0 };
      cells.set(key, c);
    }
    c.sumX += pt.x * pt.w;
    c.sumZ += pt.z * pt.w;
    c.w += pt.w;
    c.count += 1;
  }
  const ranked = [];
  cells.forEach(c => {
    ranked.push({
      x: c.sumX / c.w,
      z: c.sumZ / c.w,
      weight: c.w,
      count: c.count,
      radius: cellSize,
    });
  });
  ranked.sort((a, b) => b.weight - a.weight || b.count - a.count);
  const picked = [];
  const minSep2 = 4.2 * 4.2;
  for (let i = 0; i < ranked.length && picked.length < maxCount; i++) {
    const cand = ranked[i];
    let overlap = false;
    for (let j = 0; j < picked.length; j++) {
      const dx = cand.x - picked[j].x, dz = cand.z - picked[j].z;
      if (dx * dx + dz * dz < minSep2) { overlap = true; break; }
    }
    if (!overlap) picked.push(cand);
  }
  _hotspotCache = picked;
  return _hotspotCache;
}

if (typeof window !== 'undefined') {
  window.recordKillHeatPoint = recordKillHeatPoint;
  window.clearKillHeatPoints = clearKillHeatPoints;
  window.getKillHotspots = getKillHotspots;
  if (typeof window.recordKillHeat !== 'function') {
    window.recordKillHeat = (x, y, z, isBoss) => recordKillHeatPoint(x, z, isBoss);
  }
}

// --- Modular Affix Helpers ---
function normalizeAffixList(raw) {
  const reg = (typeof REGISTRIES !== 'undefined' && REGISTRIES.affixes) ? REGISTRIES.affixes : {};
  const list = Array.isArray(raw) ? raw : (typeof raw === 'string' && raw && raw !== 'none' ? [raw] : []);
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (id && id !== 'none' && reg[id] && out.indexOf(id) < 0) out.push(id);
  }
  return out;
}

function hasMonsterAffix(m, id) {
  return !!(m && m.affixes && m.affixes.length && m.affixes.indexOf(id) >= 0);
}

function getMonsterAffixes(m) {
  return (m && Array.isArray(m.affixes)) ? m.affixes : [];
}

function applyMonsterAffixes(m, rawList, fromSync) {
  if (!m) return;
  const reg = (typeof REGISTRIES !== 'undefined' && REGISTRIES.affixes) ? REGISTRIES.affixes : {};
  const next = normalizeAffixList(rawList);
  const prevHpMul = m._affHpMul || 1;
  const prevScaleMul = m._affScaleMul || 1;
  const prevSpdMul = m._affSpdMul || 1;
  const hpRatio = m.maxHp > 0 ? sat(m.hp / m.maxHp) : 1;

  // Undo prior affix multipliers cleanly
  if (prevHpMul !== 1) m.maxHp = m.maxHp / prevHpMul;
  if (prevScaleMul !== 1) m.scale = m.scale / prevScaleMul;
  if (prevSpdMul !== 1) m.spdMul = m.spdMul / prevSpdMul;

  let hpMul = 1, scaleMul = 1, spdMul = 1;
  for (let i = 0; i < next.length; i++) {
    const def = reg[next[i]];
    if (!def) continue;
    if (def.hpMul) hpMul *= def.hpMul;
    if (def.scaleMul) scaleMul *= def.scaleMul;
    if (def.spdBonus) spdMul *= (1 + def.spdBonus);
  }

  m.affixes = next;
  m._affHpMul = hpMul;
  m._affScaleMul = scaleMul;
  m._affSpdMul = spdMul;
  m.maxHp = Math.max(1, m.maxHp * hpMul);
  m.hp = fromSync ? Math.max(1, m.maxHp * hpRatio) : m.maxHp;
  m.scale = m.scale * scaleMul;
  m.spdMul = m.spdMul * spdMul;
  if (typeof initPosture === 'function') initPosture(m);
}

function tickMonsterAffixes(m, dt) {
  if (!m || m.dead || !m.vis || !m.affixes || !m.affixes.length) return;
  const reg = REGISTRIES.affixes || {};
  if (hasMonsterAffix(m, 'frostbound')) {
    const cfg = reg.frostbound || {};
    m._frostCd = (m._frostCd || 0) - dt;
    if (m._frostCd <= 0) {
      m._frostCd = 0.45;
      const ar = cfg.auraRange || 3.8;
      const ar2 = ar * ar;
      const slow = cfg.towerSlow || 0.15;
      const dur = cfg.auraDur || 1.4;
      for (const tw of G.towers) {
        if (!tw.alive || tw.state !== 'active') continue;
        if (dist2(tw.x, tw.z, m.x, m.z) <= ar2) {
          tw.fireSlowUntil = Math.max(tw.fireSlowUntil || 0, G.t + dur);
          tw.fireSlowMul = Math.max(tw.fireSlowMul || 0, slow);
        }
      }
      for (const f of G.men) {
        if (f.dead || f.fly) continue;
        if (dist2(f.x, f.z, m.x, m.z) <= ar2) {
          f.flinch = Math.max(f.flinch || 0, 0.3);
          if (rnd() < 0.35) fxPart(f.x, f.y + 0.6, f.z, rr(-0.2, 0.2), rr(0.2, 0.6), rr(-0.2, 0.2), 0.32, 0.045, 0.55, 1.55, 2.5, { drag: 1.5 });
        }
      }
    }
  }
}

// --- Smart Squad Formation & Priority Tower Targeting Helpers ---
const FORMATION_ROLE_DEFAULTS = {
  war_drummer: 'escort',
  aegis_weaver: 'escort',
  ash_necromancer: 'escort',
  powder_runner: 'escort',
  shield_phalanx: 'tank',
  ironclad_ram: 'tank',
};

function getFormationRole(m) {
  if (!m || !m.def) return null;
  return m.def.formationRole || FORMATION_ROLE_DEFAULTS[m.type] || null;
}

function isSmartTrapDodger(m) {
  if (!m || m.fly || !m.def || m.def.boss) return false;
  return !!(m.def.agile || m.def.smart || m.def.spd >= 1.25 || m.def.cat === 'support' || getFormationRole(m) === 'escort');
}

function pickPriorityTower(x, z, range) {
  if (!G || !G.towers || !G.towers.length) return null;
  const r2 = range * range;
  let best = null;
  let bestScore = -1e9;
  for (let i = 0; i < G.towers.length; i++) {
    const tw = G.towers[i];
    if (!tw || !tw.alive || tw.state !== 'active') continue;
    const d2 = dist2(tw.x, tw.z, x, z);
    if (d2 > r2) continue;
    const rollingDps = (typeof Telemetry !== 'undefined' && Telemetry.getRollingDPS) ? (Telemetry.getRollingDPS(tw.kind) || 0) : 0;
    const score = (tw.kind === 'war_belfry' ? 400 : 0)
      + rollingDps * 1.4
      + (tw.recent || 0) * 0.45
      + (tw.dealt || 0) * 0.015
      - Math.sqrt(d2) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = tw;
    }
  }
  return best;
}

const MONSTER_TRAIT_DEFAULTS = {
  siegeMult: 3.0,
  onDeathSplit: { type: 'magma_mini', count: 3, hpMul: 0.36 },
  onDeathExplode: { r: 2.35, dmg: 28, menDmg: 34, trapDmg: 68 },
  onDeathToxicCloud: { r: 2.55, dur: 4.5, dps: 15 },
  frontShield: { enabled: true, absorb: 0.7, range: 3.4, halfWidth: 1.35 },
  trapLeap: { enabled: true, dur: 0.58, height: 1.55, cd: 2.8 },
  burrow: { enabled: true, dur: 2.5, every: 7.0 },
  mortarStun: { enabled: true, range: 9.0, windup: 1.6, stunDur: 2.0, every: 7.5 },
  aegisShield: { enabled: true, count: 2, every: 4.0, amount: 65, range: 6.0 },
  speedAura: { enabled: true, range: 4.2, bonus: 0.35 },
  phaseBlink: { enabled: true, hpStep: 0.30, dist: 2.5 },
  resurrectHusks: { enabled: true, count: 2, every: 6.5, max: 6, hpMul: 0.6 },
  dropRaiders: { enabled: true, type: 'rat', count: 4, hpThreshold: 0.5, hpMul: 1.0 },
  staticSlow: { enabled: true, range: 7.5, slow: 0.25, dur: 3.0, every: 4.5 },
  stoneForm: { enabled: true, hpThreshold: 0.4, dur: 3.0, dmgReduce: 0.8, healPct: 0.12 },
};

function isEnemyFlyingDef(def) {
  return !!(def && (def.fly || def.isFlying));
}
function terrainHeightSafe(x, z) {
  if (typeof __cw !== 'undefined' && __cw && typeof __cw.getTerrainHeight === 'function') {
    return __cw.getTerrainHeight(x, z);
  }
  return G.B && G.B.heightAt ? G.B.heightAt(x, z) : 0;
}
function recordRecentDead(m) {
  if (!m || !m.def || m.def.boss || m.fly || m.type === 'ash_husk') return;
  if (!G.recentDead) G.recentDead = [];
  G.recentDead.push({ type: m.type, s: m.s, lat: m.lat, t: G.t });
  if (G.recentDead.length > 16) G.recentDead.shift();
}
function dropSkyRaiders(m, cfg) {
  if (!m || !cfg || !G.B) return;
  const ty = (cfg.type && REGISTRIES.enemies[cfg.type]) ? cfg.type : 'rat';
  const cnt = Math.max(1, Math.min(8, Math.round(Number(cfg.count) || 4)));
  const hpMul = Number(cfg.hpMul) || 1.0;
  for (let i = 0; i < cnt; i++) {
    const u = cnt > 1 ? i / (cnt - 1) * 2 - 1 : 0;
    const child = spawnMonster(ty, {
      s: Math.max(0.5, m.s - 0.15 + u * 0.22),
      lat: clamp(u * 0.65, -0.9, 0.9),
      hpMul,
      pop: 1,
      vis: true,
    });
    if (child) {
      child.y = terrainHeightSafe(child.x, child.z) + 0.05;
      fxDust(child.x, child.y + 0.1, child.z, 3, 0.45, { speed: 1.5 });
    }
  }
  fxDust(m.x, terrainHeightSafe(m.x, m.z) + 0.2, m.z, 8, 1.0, { speed: 2.2 });
  sfx('boneRattle', m.x, m.z, 0.75, 0.8);
}

function getMonsterTrait(mOrDef, key) {
  const def = mOrDef && mOrDef.def ? mOrDef.def : mOrDef;
  if (!def) return null;
  if (def.traits && def.traits[key] !== undefined && def.traits[key] !== null) {
    const val = def.traits[key];
    if (val === false) return null;
    if (typeof val === 'object' && val.enabled === false) return null;
    return val;
  }
  if (def.ability === key && MONSTER_TRAIT_DEFAULTS[key] !== undefined) {
    return MONSTER_TRAIT_DEFAULTS[key];
  }
  return null;
}

function isMonsterOnBridge(m) {
  const B = G.B;
  if (!B || !m) return false;
  // Built-in stream bridge
  if (B.ci0 !== undefined) {
    const step = typeof PATH_STEP !== 'undefined' ? PATH_STEP : 0.3;
    if (Math.abs(m.s - B.ci0 * step) < 3.4) return true;
  }
  // EnvironmentSystem bridges (timber, stone_arch, iron_truss)
  if (typeof EnvironmentSystem !== 'undefined' && EnvironmentSystem.getCurrentEnv) {
    const env = EnvironmentSystem.getCurrentEnv();
    if (env && Array.isArray(env.bridges)) {
      for (const b of env.bridges) {
        if (!b) continue;
        const halfLen = (Number(b.length) || 5.0) * 0.5 + 0.65;
        const halfW = (Number(b.width) || 3.1) * 0.5 + 0.6;
        const dx = m.x - b.x, dz = m.z - b.z;
        const cy = Math.cos(-(b.yaw || 0)), sy = Math.sin(-(b.yaw || 0));
        const lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
        if (Math.abs(lx) <= halfW && Math.abs(lz) <= halfLen) return true;
      }
    }
  }
  return false;
}

function findShieldBlocker(target) {
  if (!target || target.fly || target.dead || target.burrowed) return null;
  // Don't block if target itself has frontShield
  if (getMonsterTrait(target, 'frontShield')) return null;
  for (const o of G.mons) {
    if (o === target || o.dead || o.hp <= 0 || o.fly || o.burrowed || o.dying) continue;
    const sh = getMonsterTrait(o, 'frontShield');
    if (!sh) continue;
    const range = Number(sh.range) || 3.4;
    const halfW = Number(sh.halfWidth) || 1.35;
    const ds = o.s - target.s;
    if (ds > 0.15 && ds <= range && Math.abs(o.lat - target.lat) <= halfW) {
      o._shieldAbsorb = clamp(Number(sh.absorb) || 0.7, 0.1, 0.95);
      return o;
    }
  }
  return null;
}

function spawnToxicCloud(x, y, z, cfg) {
  if (!G.toxicClouds) G.toxicClouds = [];
  G.toxicClouds.push({
    x, y, z,
    r: Number(cfg.r) || 2.55,
    t: 0,
    dur: Number(cfg.dur) || 4.5,
    dps: Number(cfg.dps) || 15,
    tickT: 0.1,
  });
  fxTimed(4, x, y + 0.1, z, (Number(cfg.r) || 2.55) * 2, (Number(cfg.r) || 2.55) * 2, 0.35, 1.5, 0.25, 0.58, 0.55, { ground: true });
}

function updateMonsterHazards(dt) {
  // Lingering toxic clouds from Plague Carrier
  if (G.toxicClouds && G.toxicClouds.length) {
    for (let i = G.toxicClouds.length - 1; i >= 0; i--) {
      const c = G.toxicClouds[i];
      c.t += dt;
      c.tickT -= dt;
      if (rnd() < dt * 14) {
        const a = rnd() * TAU, rr2 = Math.sqrt(rnd()) * c.r * 0.9;
        fxSmoke(c.x + Math.cos(a) * rr2, c.y + 0.22, c.z + Math.sin(a) * rr2, rr(-0.15, 0.15), rr(0.35, 0.85), rr(-0.15, 0.15), rr(0.5, 0.9), rr(0.28, 0.52), 0.55, 0.2, 0.72, 0.16, 0.35, { drag: 1.8, rise: 0.25 });
      }
      if (c.tickT <= 0) {
        c.tickT = 0.35;
        const r2 = c.r * c.r;
        for (const f of G.men) {
          if (f.dead || f.fly) continue;
          if (dist2(f.x, f.z, c.x, c.z) <= r2) {
            f.hp -= c.dps * 0.35;
            f.flash = 0.8;
            if (f.hp <= 0) killFootman(f, 0, 0);
          }
        }
      }
      if (c.t >= c.dur) swapRemove(G.toxicClouds, i);
    }
  }
  // In-flight telegraphed mortar shells from Mortar Beetle
  if (G.enemyMortars && G.enemyMortars.length) {
    for (let i = G.enemyMortars.length - 1; i >= 0; i--) {
      const s = G.enemyMortars[i];
      s.t += dt;
      const u = Math.min(1, s.t / s.T);
      const sx = lerp(s.x0, s.tx, u), sz = lerp(s.z0, s.tz, u);
      const sy = lerp(s.y0, s.ty, u) + s.arc * 4 * u * (1 - u);
      if (rnd() < dt * 24) fxPart(sx, sy, sz, rr(-0.1, 0.1), rr(0.1, 0.3), rr(-0.1, 0.1), 0.35, 0.06, 2.4, 1.4, 0.25, { drag: 1.2 });
      if (u >= 1) {
        swapRemove(G.enemyMortars, i);
        if (s.tower && s.tower.alive) {
          s.tower.disabledUntil = Math.max(s.tower.disabledUntil || 0, G.t + s.stunDur);
          fxTimed(5, s.tx, s.ty + 1.4, s.tz, 3.0, 3.0, 2.8, 1.6, 0.3, 0.9, 0.32);
          fxSparks(s.tx, s.ty + 1.2, s.tz, 12, 3.8, 2.8, 1.8, 0.4, { size: 0.06, grav: 5 });
          sfx('cannon', s.tx, s.tz, 0.6, 1.3);
        }
      }
    }
  }
}

function spawnMonster(type, o = {}) {
  const B = G.B, def = REGISTRIES.enemies[type];
  if (!def) { console.warn('[Cinderwatch] Unknown enemyId:', type); return null; }
  const hpMul = o.hpMul || 1, bt = B.bio.tints, scaleVar = rr(.95, 1.05), radMul = o.radMul || 1;
  const brCfg = getMonsterTrait(def, 'burrow');
  const mtCfg = getMonsterTrait(def, 'mortarStun');
  const aeCfg = getMonsterTrait(def, 'aegisShield');
  const rsCfg = getMonsterTrait(def, 'resurrectHusks');
  const smCfg = getMonsterTrait(def, 'staticSlow');
  const isFly = isEnemyFlyingDef(def);
  const rigTpl = (typeof resolveRigKey === 'function') ? resolveRigKey(def.rigTemplate || type) : (def.rigTemplate || type);
  const m = {
    type, def, rigTemplate: rigTpl, hp: def.hp * hpMul, maxHp: def.hp * hpMul, s: o.s === undefined ? .7 + rnd() * .5 : o.s, lat: o.lat === undefined ? rr(-.85, .85) : o.lat,
    x: 0, y: 0, z: 0, yaw: 0, ph: rnd() * 6, mv: 1, vf: def.spd, spdNow: def.spd, spdMul: rr(.93, 1.07) * (o.spdMul || 1), slowT: 0, slowF: 0,
    flash: 0, flinch: 0, atk: -1, cd: rr(.1, .5), foe: null, prog: 0, vis: false, dead: false, dying: 0, ks: 0, kl: 0, hop: rnd(), rad: def.rad * radMul, radMul, mass: def.mass,
    hitH: def.hitH, scale: def.scale * scaleVar, scaleVar, fly: isFly, isFlying: isFly, torch: false, flame: null, tint: (bt && bt[type]) || def.tint || null, men: 0, struck: false, step: 0, alive: true, lI: 0, lx: 0, ly: 0, lz: 0, lseed: rnd() * 9, vx: 0, vz: 0, pop: o.pop || 0,
    haste: 0, hitAt: -9, beat: rnd() * 6, eth: false, gT: rnd() * 4, cast: 0, sumN: 0, sumT: def.summon ? def.summon.every * rr(.45, .7) : 0, stT: def.stomp ? def.stomp.every * .6 : 0, rage: false,
    burrowed: false, burrowT: 0, burrowCd: brCfg ? (Number(brCfg.every) || 7.0) * rr(0.35, 0.7) : 0,
    leap: null, leapCd: 0,
    mortarCd: mtCfg ? (Number(mtCfg.every) || 7.5) * rr(0.35, 0.65) : 0, mortarCast: null,
    aegisShield: 0, aegisMax: 0, aegisCd: aeCfg ? (Number(aeCfg.every) || 4.0) * rr(0.25, 0.6) : 0,
    blinkCount: 0,
    resurrectCd: rsCfg ? (Number(rsCfg.every) || 6.5) * rr(0.3, 0.6) : 0, resurrectN: 0,
    dropHalfDone: false,
    staticCd: smCfg ? (Number(smCfg.every) || 4.5) * rr(0.25, 0.55) : 0,
    stoneDone: false, stoneT: 0,
    laneOffset: 0,
    affixes: [],
    _affHpMul: 1, _affScaleMul: 1, _affSpdMul: 1,
    _hsCd: 0, _frostCd: rr(0.1, 0.45), _mirrorCd: -9, _dodgeT: 0, drumSurgeT: 0,
  };
  m.home = m.lane = m.lat;
  m.laneOffset = m.lat;
  applyMonsterAffixes(m, o.affixes || o.affix || def.affixes || def.affix, false);
  if (rigTpl === 'skel' && rnd() < .26) { m.torch = true; m.flame = addFlame({ x: 0, y: -50, z: 0, size: .36, embers: .45, glow: .8 }); m.lI = 30; }
  if (rigTpl === 'bomber') { m.torch = true; m.flame = addFlame({ x: 0, y: -50, z: 0, size: .3, embers: .7, glow: .7 }); m.lI = 26; }
  if (type === 'skel' && !def.tint) m.tint = rnd() < .3 ? [.9, .86, .74] : null;
  if (def.glow) { m.glowL = true; m.lI = def.glow; m.lCol = B.bio.wispHex || 0xb0a0ff; }
  if (m.fly) {
    const c = B.cave;
    m.x = o.atPos ? o.atPos[0] + rr(-.4, .4) : c.x + rr(-.5, .5);
    m.z = o.atPos ? o.atPos[1] + rr(-.4, .4) : c.z + rr(-1, 1);
    const altRange = def.alt || [3.5, 3.5];
    m.alt = def.isFlying ? 3.5 : rr(altRange[0], altRange[1]);
    m.y = terrainHeightSafe(m.x, m.z) + m.alt;
    m.s = o.s !== undefined ? o.s : c.s + rr(0, .6);
    m.side = rr(-1.1, 1.1) * (def.glow ? 1.4 : 1); m.vis = true;
  } else {
    const p = pathAt(B, m.s, _ap); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat; m.y = p.y;
    if (o.vis) m.vis = true;
  }
  if (m.vis) UI.sawMonster(type);
  m.pathT = m.prog;
  if (typeof initBossMonster === 'function' && (def.isBoss || (typeof isBossRigTemplate === 'function' && isBossRigTemplate(rigTpl)))) initBossMonster(m);
  if (typeof initPosture === 'function') initPosture(m);
  G.mons.push(m); return m;
}
function removeMonster(m) {
  if (typeof cleanupBossMonster === 'function' && (m.hasCustomRig || m.bossGroup)) cleanupBossMonster(m);
  m.dead = true; m.alive = false; if (m.flame) { removeFlame(m.flame); m.flame = null; } if (m.foe) { m.foe = null; }
}

function slowMonster(m, f, t) {
  if (m.def.boss) { f *= .4; t *= .6; }
  if (m.def.slowRes) f *= 1 - m.def.slowRes;
  if (hasMonsterAffix(m, 'frostbound')) {
    const res = (REGISTRIES.affixes && REGISTRIES.affixes.frostbound && REGISTRIES.affixes.frostbound.slowResist) || 0.65;
    f *= (1 - res);
  }
  if (hasMonsterAffix(m, 'juggernaut')) {
    const res = (REGISTRIES.affixes && REGISTRIES.affixes.juggernaut && REGISTRIES.affixes.juggernaut.ccResist) || 0.75;
    f *= (1 - res);
    t *= (1 - res);
  }
  m.slowF = Math.max(m.slowF, f); m.slowT = Math.max(m.slowT, t);
}
function hitMonster(m, dmg, kind, dx, dz, tower) {
  if (m.dead || m.hp <= 0 || m.burrowed) return false;
  if (m.eth) { if (kind === 'arrow' || kind === 'sword') { if (rnd() < .5) fxTimed(0, m.x + rr(-.2, .2), m.y + m.hitH + rr(-.2, .3), m.z + rr(-.2, .2), .5, .5, .5, .9, 1.8, .7, .18); return false; } dmg *= .5; }
  if (kind === 'arrow' && m.def.armor) {
    let am = m.def.armor;
    if (m.armorShredT > 0) am = Math.min(1, am + (1 - am) * Math.min(1, m.armorShredAmt || 0.45));
    dmg *= am;
    if (rnd() < .6) { fxSparks(m.x, m.y + m.hitH, m.z, 3, 3, 2.4, 2.2, 1.6, { size: .05 }); }
  }
  if (kind !== 'sword' && hasMonsterAffix(m, 'mirror_plated')) {
    const mp = (REGISTRIES.affixes && REGISTRIES.affixes.mirror_plated) || {};
    dmg *= (1 - (mp.rangedReduce || 0.28));
    if (rnd() < 0.65) fxSparks(m.x, m.y + (m.hitH || 0.6), m.z, 3, 2.8, 0.85, 2.0, 2.6, { size: 0.048 });
    if (tower && tower.alive && G.t >= (m._mirrorCd || -9)) {
      m._mirrorCd = G.t + (mp.reflectCd || 2.5);
      tower.fireSlowUntil = Math.max(tower.fireSlowUntil || 0, G.t + (mp.reflectDur || 1.8));
      tower.fireSlowMul = Math.max(tower.fireSlowMul || 0, mp.reflectSlow || 0.18);
      fxBolt([m.x, m.y + (m.hitH || 0.6), m.z], [tower.x, tower.y + 1.6, tower.z], 0.14, [0.85, 1.95, 2.55], 0.036);
    }
  }
  if (m.armorShredT > 0 && kind !== 'arrow') dmg *= 1 + (m.armorShredAmt || 0.25) * 0.4;
  if (m.vulnT > 0) dmg *= (m.vulnMul || 1.3);
  if (m.stoneT > 0) {
    const sf = getMonsterTrait(m, 'stoneForm');
    dmg *= (1 - clamp(sf ? (Number(sf.dmgReduce) || 0.8) : 0.8, 0.1, 0.95));
  }
  if (m.aegisShield > 0 && dmg > 0) {
    const abs = Math.min(m.aegisShield, dmg);
    m.aegisShield -= abs;
    dmg -= abs;
    if (rnd() < 0.7) fxSparks(m.x, m.y + (m.hitH || 0.5), m.z, 3, 2.5, 0.4, 1.6, 2.8, { size: 0.05 });
  }
  if (modHas('tower.spire.arcExecute') && ((m.slowT || 0) > 0 || (m.burnT || 0) > 0)) dmg *= 1.4;
  if (m.oiled && (kind === 'fire' || kind === 'arrow') && typeof TrapSystem !== 'undefined' && TrapSystem.igniteTarForMonster) {
    TrapSystem.igniteTarForMonster(m, tower);
  }
  if (m.staggerT > 0) {
    dmg *= 2.5;
    if (rnd() < 0.72) fxSparks(m.x, m.y + (m.hitH || 0.8), m.z, 4, 3.6, 3.0, 2.35, 0.55, { size: 0.068, grav: 5 });
  }
  m.hp -= dmg; m.flash = 1; m.flinch = m.def.boss ? Math.max(m.flinch, .25) : 1; m.hitAt = G.t;
  if (!(m.staggerT > 0) && m.maxPosture > 0 && dmg > 0 && typeof addMonsterPosture === 'function') {
    const postureRatio = (kind === 'blast' || kind === 'sword') ? 0.36 : 0.18;
    addMonsterPosture(m, (dmg / Math.max(1, m.maxHp)) * m.maxPosture * postureRatio);
  }
  let kb = (kind === 'blast' ? 2.6 : kind === 'sword' ? 1.3 : kind === 'arrow' ? .7 : .2) / Math.sqrt(m.mass);
  if (hasMonsterAffix(m, 'juggernaut')) kb *= (1 - ((REGISTRIES.affixes && REGISTRIES.affixes.juggernaut && REGISTRIES.affixes.juggernaut.ccResist) || 0.75));
  if (!m.fly && (dx || dz)) { const p = pathAt(G.B, m.s, _ap); m.ks += (dx * p.tx + dz * p.tz) * kb; m.kl += (-dx * p.tz + dz * p.tx) * kb; }
  if (tower) {
    tower.dealt += dmg; tower.recent += dmg; m.lastTower = tower;
    if (typeof Telemetry !== 'undefined') Telemetry.recordDamage(tower, dmg);
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.recordTowerDamage) StoryCampaign.recordTowerDamage(tower, dmg);
  }
  if (m.hp > 0) {
    if (m.hasCustomRig && typeof checkBossPhase2 === 'function') checkBossPhase2(m);
    const blinkCfg = getMonsterTrait(m, 'phaseBlink');
    if (blinkCfg && G.B) {
      const step = Math.max(0.1, Number(blinkCfg.hpStep) || 0.3);
      const nextThresh = 1 - ((m.blinkCount || 0) + 1) * step;
      if (nextThresh > 0 && m.hp / m.maxHp <= nextThresh) {
        m.blinkCount = (m.blinkCount || 0) + 1;
        m.slowT = 0; m.slowF = 0; m.rootT = 0; m.stunT = 0;
        fxTimed(5, m.x, m.y + 0.8, m.z, 1.9, 1.9, 1.2, 0.5, 2.6, 0.85, 0.25);
        m.s = Math.min(G.B.L - 0.8, m.s + (Number(blinkCfg.dist) || 2.5));
        m.prog = m.s / G.B.L; m.pathT = m.prog;
        const bp = pathAt(G.B, m.s, _ap);
        m.x = bp.x - bp.tz * m.lat; m.z = bp.z + bp.tx * m.lat; m.y = bp.y;
        fxTimed(5, m.x, m.y + 0.8, m.z, 2.2, 2.2, 1.6, 0.7, 3.0, 0.9, 0.3);
        sfx('zap', m.x, m.z, 0.55, 1.45);
      }
    }
    const dropCfg = getMonsterTrait(m, 'dropRaiders');
    if (dropCfg && !m.dropHalfDone && m.hp / m.maxHp <= (Number(dropCfg.hpThreshold) || 0.5)) {
      m.dropHalfDone = true;
      dropSkyRaiders(m, dropCfg);
    }
    const stoneCfg = getMonsterTrait(m, 'stoneForm');
    if (stoneCfg && !m.stoneDone && m.hp / m.maxHp <= (Number(stoneCfg.hpThreshold) || 0.4)) {
      m.stoneDone = true;
      m.stoneT = Number(stoneCfg.dur) || 3.0;
      m.slowT = 0; m.slowF = 0;
      fxDust(m.x, terrainHeightSafe(m.x, m.z) + 0.3, m.z, 10, 1.1, { speed: 2.0, c: [0.55, 0.55, 0.6] });
      sfx('hammer', m.x, m.z, 0.9, 0.5);
    }
  }
  if (m.hp <= 0) { killMonster(m, kind, dx, dz, tower); return true; }
  return false;
}
function dropCoins(x, y, z, bounty, n) {
  G.gold += bounty; if (typeof Telemetry !== 'undefined') Telemetry.addWaveGold(bounty); const each = bounty / n;
  for (let i = 0; i < n; i++) {
    _tm.compose(_tv.set(x + rr(-.15, .15), y + .3, z + rr(-.15, .15)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(1, 1, 1));
    const d = addDebris(KIT.coin, _tm, null, rr(-1.6, 1.6), rr(3.6, 6.2), rr(-1.6, 1.6), rr(8, 16), 3, { coin: rr(.5, .8), bounce: .5 });
    if (d) d.value = each; else UI.goldShown += each;
  }
}
function blastAround(m, ex) {
  fxExplosion(m.x, m.y + .3, m.z, .62); sfx('explode', m.x, m.z, .8, rnd());
  for (const o of G.mons) { if (o === m || o.dead || o.fly || o.hp <= 0) continue; const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < ex.r + o.rad) hitMonster(o, ex.dmg * (1 - .5 * d / (ex.r + o.rad)), 'blast', (o.x - m.x) / (d || 1), (o.z - m.z) / (d || 1), null); }
  for (const f of G.men) { if (f.dead) continue; const d = Math.hypot(f.x - m.x, f.z - m.z); if (d < ex.r) { f.hp -= ex.men * G.dmgMul * .6; f.flash = 1; f.flinch = 1; if (f.hp <= 0) killFootman(f, (f.x - m.x) / (d || 1), (f.z - m.z) / (d || 1)); } }
}
function killMonster(m, kind, dx, dz, tower) {
  const B = G.B, def = m.def, t = m.type, dth = def.death; if (tower) { tower.kills++; if (!def.boss && typeof Telemetry !== 'undefined') Telemetry.recordKill(tower); }
  if (def.boss) {
    m.dying = 1.9; m.hp = 0; m.foe = null; if (tower) m.lastTower = tower;
    G.slowmo = 0.8;
    sfx('roar', m.x, m.z, 1, 1);
    if (!m._titanBannerShown && typeof UI !== 'undefined' && UI.showTitanFelled) {
      m._titanBannerShown = true;
      UI.showTitanFelled(m);
    }
    return;
  }
  G.slain++; G.waveKills++;
  const ix = (dx || 0) * 2.2, iz = (dz || 0) * 2.2, up = kind === 'blast' ? 1.7 : 1, sc = m.scale;
  if (dth === 'bones') { shatter(e => rigMonster(e), m, [ix, 1.2 * up, iz], { spread: kind === 'blast' ? 2.6 : 1.5, up }); sfx('boneRattle', m.x, m.z, .8, rnd()); fxDust(m.x, m.y + .1, m.z, 3, .6, { a: .35 }); }
  else if (dth === 'fur') { shatter(e => rigMonster(e), m, [ix, 2.2 * up, iz], { spread: 1.2, life: .6 }); sfx('ratSqueal', m.x, m.z, .55, rnd()); fxDust(m.x, m.y + .1, m.z, 2, .4, { a: .3 }); }
  else if (dth === 'bat') { shatter(e => rigMonster(e), m, [ix + m.vx * .5, .5, iz + m.vz * .5], { spread: 1.0, life: .7 }); sfx('batScreech', m.x, m.z, .6, rnd()); }
  else if (dth === 'flesh') { shatter(e => rigMonster(e), m, [ix, 1.6 * up, iz], { spread: 1.5, life: .7, up }); sfx('squelch', m.x, m.z, .7, .5); fxDust(m.x, m.y + .1, m.z, 3 + Math.round(sc * 2), .5 * sc + .3, { a: .35 }); FX.decals.add(B.heightAt, m.x, m.z, .5 * sc + .3, .03, .012, .012, .6, 16); }
  else if (dth === 'bug') { shatter(e => rigMonster(e), m, [ix, 1.8 * up, iz], { spread: 1.6, life: .55 }); sfx('squelch', m.x, m.z, .5, .9); FX.decals.add(B.heightAt, m.x, m.z, .35 * sc + .15, .02, .03, .012, .6, 14); for (let i = 0; i < 3; i++) fxSmoke(m.x, m.y + .15, m.z, rr(-1, 1), rr(.4, 1), rr(-1, 1), rr(.3, .6), .25 * sc, .4, .14, .22, .1, .45, { drag: 3 }); }
  else if (dth === 'rock') {
    shatter(e => rigMonster(e), m, [ix + m.vx * .4, 1.4 * up, iz + m.vz * .4], { spread: 1.8, life: .9 }); sfx('hammer', m.x, m.z, 1, rnd()); fxDust(m.x, m.y + .2, m.z, 6 + Math.round(sc * 3), .7 * sc, { speed: 2.4 });
    for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(m.x + rr(-.3, .3) * sc, m.y + rr(.2, 1) * sc, m.z + rr(-.3, .3) * sc), _tq.identity(), _ts.setScalar(rr(.6, 1.2))); addDebris(KIT.rubble, _tm, m.tint, rr(-2.5, 2.5) + ix, rr(2, 4.5), rr(-2.5, 2.5) + iz, rr(3, 9), rr(2.5, 4)); }
  }
  else if (dth === 'ghost') { shatter(e => rigMonster(e), m, [ix * .4, 2.2, iz * .4], { spread: .8, life: .45 }); sfx('batScreech', m.x, m.z, .45, .1); fxTimed(5, m.x, m.y + .8, m.z, 2.4, 2.4, .5, 1.1, 2.2, .9, .3); for (let i = 0; i < 6; i++) fxSmoke(m.x + rr(-.2, .2), m.y + rr(.2, 1.2), m.z + rr(-.2, .2), rr(-.5, .5), rr(.6, 1.6), rr(-.5, .5), rr(.6, 1.1), .4, .7, .3, .42, .6, .4, { drag: 1.5, rise: .3 }); }
  else if (dth === 'wisp') { const c = m.tint || [1, 1, 1]; fxTimed(5, m.x, m.y, m.z, 1.5, 1.5, c[0] * 2, c[1] * 2, c[2] * 2, .9, .22); fxSparks(m.x, m.y, m.z, 7, 3.2, c[0] * 2.4, c[1] * 2.4, c[2] * 2.4, { size: .05, grav: 2 }); sfx('ignite', m.x, m.z, .35, rnd()); }
  else {
    const big = t === 'slime', n = big ? 14 : 7;
    for (let i = 0; i < n; i++) { _tm.compose(_tv.set(m.x + rr(-.2, .2) * sc, m.y + rr(.1, .5) * sc, m.z + rr(-.2, .2) * sc), _tq.identity(), _ts.setScalar(rr(.8, 1.8) * sc)); addDebris(KIT.goo, _tm, null, rr(-3, 3) + ix, rr(2, 5.5), rr(-3, 3) + iz, 0, 2, { goo: 1 }); }
    FX.decals.add(B.heightAt, m.x, m.z, .95 * sc + .2, .012, .034, .014, .75, 22);
    fxTimed(4, m.x, m.y + .08, m.z, 2.6 * sc, 2.6 * sc, .25, .8, .2, .6, .3, { ground: true });
    for (let i = 0; i < 5; i++) fxSmoke(m.x, m.y + .3, m.z, rr(-1, 1), rr(.5, 1.5), rr(-1, 1), rr(.4, .8), .35 * sc, .5, .12, .3, .12, .5, { drag: 3 });
    sfx('squelch', m.x, m.z, .8, big ? .8 : .2);
  }
  if (m.burnT > 0 && modHas('tower.fire.burnSpread')) {
    for (const o of G.mons) {
      if (o === m || o.dead || o.hp <= 0) continue;
      if (dist2(m.x, m.z, o.x, o.z) < 2.2 * 2.2) { o.burnT = Math.max(o.burnT || 0, 2.8); o.burnDmg = Math.max(o.burnDmg || 0, m.burnDmg || 3); }
    }
  }
  if (def.split && G.mons.length < 90) { const [ty, n] = def.split; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; spawnMonster(ty, { s: Math.max(.5, m.s - .15 - .1 * Math.abs(u)), lat: clamp(m.lat + u * .34, -.95, .95), hpMul: m.maxHp / def.hp, pop: 1 }).kl = u * 2.2; } }
  const splitTrait = getMonsterTrait(m, 'onDeathSplit');
  if (splitTrait && G.mons.length < 110) {
    const ty = splitTrait.type || 'magma_mini';
    const cnt = Math.max(1, Math.min(8, Math.round(Number(splitTrait.count) || 3)));
    const hpM = Number(splitTrait.hpMul) || 0.36;
    if (REGISTRIES.enemies[ty]) {
      for (let i = 0; i < cnt; i++) {
        const u = cnt > 1 ? i / (cnt - 1) * 2 - 1 : 0;
        const child = spawnMonster(ty, { s: Math.max(.5, m.s - .18 - .08 * Math.abs(u)), lat: clamp(m.lat + u * .38, -.95, .95), hpMul: Math.max(0.2, (m.maxHp / def.hp) * hpM), pop: 1, vis: true });
        if (child) child.kl = u * 2.0;
      }
    }
  }
  if (m.torch && m.flame) fxEmbers(m.flame.x, m.flame.y, m.flame.z, 8, .15);
  if (typeof TrapSystem !== 'undefined' && TrapSystem.onMonsterKilled) TrapSystem.onMonsterKilled(m);
  if (typeof window.recordKillHeat === 'function') window.recordKillHeat(m.x, B.heightAt(m.x, m.z), m.z, false);
  const baseKillGold = Math.round(modGet('economy.killGold', def.bounty * G.bountyMul));
  const killBonus = typeof CastleSystem !== 'undefined' && CastleSystem.getKillBonus ? CastleSystem.getKillBonus(m, baseKillGold) : 0;
  dropCoins(m.x, m.y + m.hitH * .6, m.z, baseKillGold + killBonus, clamp(Math.round(def.bounty / 3), 1, 6));
  const explodeTrait = getMonsterTrait(m, 'onDeathExplode');
  const cloudTrait = getMonsterTrait(m, 'onDeathToxicCloud');
  const dropTrait = getMonsterTrait(m, 'dropRaiders');
  const isVolatile = hasMonsterAffix(m, 'volatile');
  // Nearby vampiric allies siphon health from fallen comrades
  const vampCfg = (REGISTRIES.affixes && REGISTRIES.affixes.vampiric) || {};
  const vampR2 = Math.pow(vampCfg.siphonRange || 3.4, 2);
  const vampPct = vampCfg.deathSiphonPct || 0.10;
  for (const o of G.mons) {
    if (o === m || o.dead || o.hp <= 0 || !hasMonsterAffix(o, 'vampiric')) continue;
    if (dist2(o.x, o.z, m.x, m.z) <= vampR2) {
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * vampPct);
      fxBolt([m.x, m.y + 0.5, m.z], [o.x, o.y + (o.hitH || 0.6), o.z], 0.14, [2.25, 0.25, 0.42], 0.036);
    }
  }
  recordRecentDead(m);
  removeMonster(m);
  if (def.explode) blastAround(m, def.explode);
  if (explodeTrait) {
    const r = Number(explodeTrait.r) || 2.35;
    blastAround(m, { r, dmg: Number(explodeTrait.dmg) || 28, men: Number(explodeTrait.menDmg) || 34 });
    if (typeof TrapSystem !== 'undefined' && TrapSystem.damageTrapArea) {
      TrapSystem.damageTrapArea(m.x, m.z, r + 0.35, Number(explodeTrait.trapDmg) || 68);
    }
  }
  if (isVolatile) {
    const vc = (REGISTRIES.affixes && REGISTRIES.affixes.volatile) || {};
    const vr = vc.blastR || 2.45;
    blastAround(m, { r: vr, dmg: vc.blastDmg || 32, men: vc.menDmg || 30 });
    if (typeof TrapSystem !== 'undefined' && TrapSystem.damageTrapArea) {
      TrapSystem.damageTrapArea(m.x, m.z, vr + 0.3, vc.trapDmg || 60);
    }
  }
  if (cloudTrait) spawnToxicCloud(m.x, m.y, m.z, cloudTrait);
  if (dropTrait) dropSkyRaiders(m, dropTrait);
}
function finishBoss(m) {
  G.slain++; G.waveKills++; if (m.lastTower && typeof Telemetry !== 'undefined') Telemetry.recordKill(m.lastTower);
  if (m.hasCustomRig && typeof bossDeathBurst === 'function') bossDeathBurst(m);
  else shatter(e => rigMonster(e), m, [0, 2.5, 0], { spread: 3.4, up: 1.5, life: 1.5, hold: .25 });
  fxDust(m.x, m.y + .2, m.z, 26, 2.4, { speed: 4.5, life: 1.6 }); fxExplosion(m.x, m.y + 1, m.z, .9); FX.shake = 1.2;
  FX.decals.add(G.B.heightAt, m.x, m.z, 2.6, .02, .017, .015, .8, 60);
  sfx('bossDie', m.x, m.z, 1.2, 1);
  if (typeof window.recordKillHeat === 'function') window.recordKillHeat(m.x, G.B.heightAt(m.x, m.z), m.z, true);
  const baseBossGold = Math.round(modGet('economy.killGold', m.def.bounty * G.bountyMul));
  const bossBonus = typeof CastleSystem !== 'undefined' && CastleSystem.getKillBonus ? CastleSystem.getKillBonus(m, baseBossGold) : 0;
  dropCoins(m.x, m.y + 1.4, m.z, baseBossGold + bossBonus, 26);
  if (typeof CastleResearch !== 'undefined' && CastleResearch.addRP) CastleResearch.addRP(5);
  if (!m._titanBannerShown && typeof UI !== 'undefined' && UI.showTitanFelled) {
    m._titanBannerShown = true;
    UI.showTitanFelled(m);
  }
  G.bossDown = true;
  if (typeof StoryCampaign !== 'undefined' && StoryCampaign.onBossDefeated) StoryCampaign.onBossDefeated(m);
  removeMonster(m);
}

const _CUSTOM_KITS = {};
function ensureCustomMonsterKits() {
  if (_CUSTOM_KITS.ready || typeof PartBatch === 'undefined') return;
  _CUSTOM_KITS.ready = true;
  // Ironclad Ram: heavy iron-banded battering ram carriage
  _CUSTOM_KITS.ram = new PartBatch(S => {
    S.box(0.56, 0.34, 0.92, 0, 0.38, 0, COL.woodD, { l: L_WOOD });
    S.box(0.62, 0.14, 0.16, 0, 0.56, 0.32, COL.iron, { l: L_METAL });
    S.box(0.62, 0.14, 0.16, 0, 0.56, -0.3, COL.iron, { l: L_METAL });
    // Reinforced prow / iron ram head
    S.cyl(0.18, 0.85, 0, 0.58, 0.22, COL.steel, { n: 8, l: L_METAL, r: [HPI, 0, 0] });
    S.cone(0.24, 0.34, 0, 0.58, 0.72, COL.ironL, { n: 6, l: L_METAL, r: [HPI, 0, 0] });
    // Side iron plates & wheels
    for (const s of [-1, 1]) {
      S.box(0.08, 0.36, 0.86, s * 0.32, 0.42, 0, COL.iron, { l: L_METAL });
      S.cyl(0.16, 0.08, s * 0.34, 0.16, 0.28, COL.woodD, { n: 8, l: L_WOOD, r: [0, 0, HPI] });
      S.cyl(0.16, 0.08, s * 0.34, 0.16, -0.28, COL.woodD, { n: 8, l: L_WOOD, r: [0, 0, HPI] });
    }
  }, 40, { rad: 0.48 });

  // Shield Phalanx: armored tower-shield bearer with glowing trim
  _CUSTOM_KITS.shield = new PartBatch(S => {
    S.box(0.46, 0.88, 0.08, 0, 0.46, 0.34, COL.steel, { l: L_METAL });
    S.box(0.52, 0.1, 0.1, 0, 0.86, 0.35, COL.brass, { l: L_METAL });
    S.box(0.52, 0.1, 0.1, 0, 0.1, 0.35, COL.brass, { l: L_METAL });
    S.box(0.08, 0.84, 0.1, 0, 0.46, 0.37, [0.35, 0.72, 1.0], { emis: 0.35, jit: 0 });
  }, 48, { rad: 0.34, shadow: false });

  // Mortar Beetle: domed brass carapace + dorsal mortar cannon
  _CUSTOM_KITS.beetle = new PartBatch(S => {
    S.ico(0.38, 0, 0.28, -0.04, C(0x5b4628), { sc: [1.0, 0.65, 1.28], d: 1 });
    S.box(0.52, 0.08, 0.68, 0, 0.42, -0.04, COL.brass, { l: L_METAL });
    S.cyl(0.14, 0.42, 0, 0.62, -0.1, COL.iron, { n: 8, l: L_METAL, r: [-0.55, 0, 0] });
    S.cyl(0.17, 0.06, 0, 0.78, 0.02, COL.ember, { n: 8, emis: 0.35, r: [-0.55, 0, 0] });
    for (const s of [-1, 1]) {
      for (const z of [-0.26, 0, 0.26]) {
        S.seg([s * 0.28, 0.22, z], [s * 0.48, 0.02, z + 0.06], 0.045, 0.028, COL.iron, { n: 4 });
      }
      S.cone(0.05, 0.24, s * 0.16, 0.2, 0.48, COL.brass, { n: 4, r: [1.1, 0, 0] });
    }
  }, 40, { rad: 0.46 });

  // Tunnel Wyrm: segmented burrowing worm carapace
  _CUSTOM_KITS.wyrm = new PartBatch(S => {
    S.ico(0.28, 0, 0.26, 0.34, C(0x8e643c), { sc: [0.95, 0.85, 1.1], d: 1 });
    S.ico(0.25, 0, 0.22, 0.0, C(0x6e4a2a), { sc: [0.95, 0.82, 1.1], d: 1 });
    S.ico(0.21, 0, 0.18, -0.34, C(0x8e643c), { sc: [0.9, 0.78, 1.05], d: 1 });
    S.ico(0.14, 0, 0.12, -0.62, C(0x52361c), { sc: [0.85, 0.75, 1.1], d: 1 });
    // Mandibles
    for (const s of [-1, 1]) {
      S.cone(0.055, 0.22, s * 0.13, 0.22, 0.56, COL.bone, { n: 4, r: [HPI, 0, -s * 0.35] });
    }
  }, 40, { rad: 0.42 });

  // Plague Carrier: bloated pustule sack backpack
  _CUSTOM_KITS.pustule = new PartBatch(S => {
    S.ico(0.24, 0, 0.42, -0.22, C(0x4ea844), { sc: [1.05, 0.92, 1.05], d: 1, emis: 0.18 });
    S.ico(0.1, 0.14, 0.56, -0.22, C(0x95ff66), { d: 0, emis: 0.45 });
    S.ico(0.09, -0.14, 0.46, -0.3, C(0x95ff66), { d: 0, emis: 0.45 });
  }, 48, { rad: 0.32, shadow: false });

  // Aegis Weaver: floating halo + orbiting arcane shield plates
  _CUSTOM_KITS.aegis = new PartBatch(S => {
    for (let i = 0; i < 4; i++) {
      const a = i * HPI;
      S.box(0.22, 0.34, 0.06, Math.cos(a) * 0.48, 0.92, Math.sin(a) * 0.48, [0.35, 0.85, 1.2], { emis: 0.45, r: [0, -a + HPI, 0], jit: 0 });
    }
    S.cyl(0.42, 0.04, 0, 1.48, 0, [0.5, 1.0, 1.4], { n: 10, emis: 0.4 });
  }, 40, { rad: 0.45, shadow: false });

  // Sky Dropper: quilted hot-air balloon canopy + rigging + basket
  _CUSTOM_KITS.balloon = new PartBatch(S => {
    S.ico(0.68, 0, 0.92, 0, C(0x9c623a), { sc: [1.0, 1.22, 1.0], d: 1 });
    S.ico(0.71, 0, 0.92, 0, C(0xd99e4c), { sc: [0.38, 1.24, 1.02], d: 1 });
    S.ico(0.71, 0, 0.92, 0, C(0xd99e4c), { sc: [1.02, 1.24, 0.38], d: 1 });
    // Gondola basket
    S.box(0.44, 0.24, 0.44, 0, -0.32, 0, COL.woodD, { l: L_WOOD });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.seg([sx * 0.2, -0.2, sz * 0.2], [sx * 0.42, 0.48, sz * 0.42], 0.02, 0.02, COL.wood, { n: 4 });
    }
    // Burner glow
    S.sph(0.11, 0, 0.14, 0, [2.6, 1.2, 0.25], { w: 5, h: 4, emis: 0.9, jit: 0 });
  }, 32, { rad: 0.72 });

  // Storm Manta: sleek wide electric ray body & sweeping wings
  _CUSTOM_KITS.manta = new PartBatch(S => {
    S.ico(0.32, 0, 0, 0.04, C(0x285478), { sc: [1.1, 0.36, 1.65], d: 1 });
    for (const s of [-1, 1]) {
      S.box(0.66, 0.07, 0.48, s * 0.46, 0.02, -0.02, C(0x3a7ca5), { r: [0, -s * 0.38, -s * 0.08] });
      S.box(0.38, 0.05, 0.24, s * 0.86, 0.04, -0.22, [0.4, 1.1, 1.5], { emis: 0.35, r: [0, -s * 0.62, -s * 0.12] });
    }
    S.seg([0, 0, -0.45], [0, -0.06, -1.2], 0.06, 0.018, [0.5, 1.3, 1.8], { n: 4, emis: 0.3 });
    S.sph(0.12, 0, 0.08, 0.18, [0.7, 1.6, 2.2], { w: 5, h: 4, emis: 0.8, jit: 0 });
  }, 36, { rad: 0.65 });
}

function putCustomPart(batch, m, ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0, sc = 1) {
  if (!batch) return;
  void rx; void rz;
  _tq.setFromAxisAngle(_upv, m.yaw + ry);
  _tm.compose(_tv.set(m.x + ox, m.y + oy, m.z + oz), _tq, _ts.setScalar(m.scale * sc));
  batch.put(_tm, m.flash > 0 ? 1 : 0, m.tint);
}

const SKEL_EYE = [.058, .185, .152, .07], OGRE_EYE = [.055, .125, .15, .06], BUG_EYE = [.05, .055, .19, .035];
const RIGS = {
  skel(m) { m.weapon = KIT.item.sword; m.shamble = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  knight(m) { m.weapon = KIT.item.sword; m.wScale = 1.2; m.shield = KIT.item.shieldR; m.helm = true; m.plate = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  giant(m) { m.weapon = KIT.item.greatsword; m.wScale = 1.1; m.heavy = true; return rigHuman(KIT.giant, SPEC.skel, m); },
  ogre(m) { m.weapon = KIT.item.club; m.wScale = 1.2; m.heavy = true; return rigHuman(KIT.ogre, SPEC.ogre, m); },
  rat: rigRat, bat: m => rigBat(m), slime: rigSlime, slimelet: rigSlime,
  ghoul(m) { m.claw = true; return rigHuman(KIT.ogre, SPEC.ogre, m); },
  brute(m) { m.weapon = KIT.item.club; m.wScale = 1.1; m.heavy = true; return rigHuman(KIT.ogre, SPEC.ogre, m); },
  jotun(m) { m.weapon = KIT.item.iceclub; m.wScale = 1.3; m.heavy = true; return rigHuman(KIT.ogre, SPEC.ogre, m); },
  golem(m) { m.heavy = true; return rigHuman(KIT.golem, SPEC.golem, m); },
  colossus(m) { m.heavy = true; return rigHuman(KIT.golem, SPEC.golem, m); },
  necro(m) { m.weapon = KIT.item.staff; m.staff = true; m.hood = true; m.robe = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  drummer(m) { m.weapon = KIT.item.stick; m.drum = true; m.standard = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  bomber(m) { m.keg = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  mummy(m) { m.shamble = true; m.wraps = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  king(m) { m.weapon = KIT.item.khopesh; m.wScale = 1.25; m.heavy = true; m.crown = true; m.wraps = true; return rigHuman(KIT.giant, SPEC.skel, m); },
  spider: rigSpider, scarab: rigSpider, brood: rigSpider, queen: rigSpider, wolf: rigWolf, wraith: rigWraith, toad: rigToad, wisp: rigWisp,
  gargoyle: m => rigBat(m, KIT.garg, .1, .06),
  // --- Set 1 & Set 2 Procedural Rigs ---
  ironclad_ram(m) {
    ensureCustomMonsterKits();
    if (_CUSTOM_KITS.ram) { putCustomPart(_CUSTOM_KITS.ram, m, 0, Math.abs(Math.sin(m.ph * 2)) * 0.04, 0); return _tm.clone(); }
    return rigHuman(KIT.golem, SPEC.golem, m);
  },
  powder_runner(m) {
    m.keg = true; m.shamble = false;
    return rigHuman(KIT.skel, SPEC.skel, m);
  },
  shield_phalanx(m) {
    ensureCustomMonsterKits();
    m.helm = true; m.plate = true;
    const M = rigHuman(KIT.skel, SPEC.skel, m);
    if (_CUSTOM_KITS.shield) putCustomPart(_CUSTOM_KITS.shield, m, 0, 0.02, 0);
    return M;
  },
  mortar_beetle(m) {
    ensureCustomMonsterKits();
    if (_CUSTOM_KITS.beetle) { putCustomPart(_CUSTOM_KITS.beetle, m, 0, m.mortarCast ? Math.sin(G.t * 28) * 0.03 : 0, 0); return _tm.clone(); }
    return rigSpider(m);
  },
  magma_glob: rigSlime,
  magma_mini: rigSlime,
  vaulting_stalker: rigWolf,
  tunnel_wyrm(m) {
    ensureCustomMonsterKits();
    if (_CUSTOM_KITS.wyrm) {
      const sink = m.burrowed ? -0.45 : Math.sin(m.ph * 2) * 0.03;
      putCustomPart(_CUSTOM_KITS.wyrm, m, 0, sink, 0, 0, 0, 0, m.burrowed ? 0.55 : 1.0);
      return _tm.clone();
    }
    return rigSpider(m);
  },
  plague_carrier(m) {
    ensureCustomMonsterKits();
    m.shamble = true;
    const M = rigHuman(KIT.ogre, SPEC.ogre, m);
    if (_CUSTOM_KITS.pustule) putCustomPart(_CUSTOM_KITS.pustule, m, 0, 0.05 * Math.sin(m.ph), 0);
    return M;
  },
  // --- Set 3: Arcane Support Rigs ---
  aegis_weaver(m) {
    ensureCustomMonsterKits();
    m.weapon = KIT.item.staff; m.staff = true; m.hood = true; m.robe = true;
    const bob = Math.sin(G.t * 3.2 + m.lseed) * 0.14 + 0.18;
    const oldY = m.y; m.y += bob;
    const M = rigHuman(KIT.skel, SPEC.skel, m);
    m.y = oldY;
    if (_CUSTOM_KITS.aegis) putCustomPart(_CUSTOM_KITS.aegis, m, 0, bob, 0, 0, G.t * 1.4, 0);
    return M;
  },
  war_drummer(m) { m.weapon = KIT.item.stick; m.drum = true; m.standard = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  phase_wraith: rigWraith,
  ash_necromancer(m) { m.weapon = KIT.item.staff; m.staff = true; m.hood = true; m.robe = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  ash_husk(m) { m.shamble = true; return rigHuman(KIT.skel, SPEC.skel, m); },
  // --- Set 4: Aerial Raiders Rigs ---
  cinder_wyvern: m => rigBat(m, KIT.garg, 0.12, 0.08),
  sky_dropper(m) {
    ensureCustomMonsterKits();
    if (_CUSTOM_KITS.balloon) {
      putCustomPart(_CUSTOM_KITS.balloon, m, 0, Math.sin(G.t * 2.2 + m.lseed) * 0.14, 0);
      return _tm.clone();
    }
    return rigBat(m);
  },
  storm_manta(m) {
    ensureCustomMonsterKits();
    if (_CUSTOM_KITS.manta) {
      putCustomPart(_CUSTOM_KITS.manta, m, 0, Math.sin(G.t * 3.6 + m.lseed) * 0.12, 0);
      return _tm.clone();
    }
    return rigBat(m);
  },
  dread_gargoyle(m) {
    const prevTint = m.tint;
    if (m.stoneT > 0) m.tint = [0.62, 0.62, 0.66];
    const M = rigBat(m, KIT.garg, 0.12, 0.08);
    m.tint = prevTint;
    return M;
  },
};
const RIG_KEY_ALIASES = { skeleton: 'skel', bone_giant: 'giant' };
function resolveRigKey(raw) {
  if (!raw) return 'skel';
  const k = String(raw);
  return RIG_KEY_ALIASES[k] || k;
}
function getMonsterRigKey(m) {
  const raw = (m && (m.rigTemplate || (m.def && m.def.rigTemplate) || m.type)) || 'skel';
  return resolveRigKey(raw);
}
function rigMonster(m) {
  const rk = getMonsterRigKey(m);
  const fn = RIGS[rk] || RIGS[m && m.type] || RIGS.skel;
  return fn(m);
}
const EYES = {
  skel: SKEL_EYE, knight: SKEL_EYE, giant: [.058, .185, .152, .075], ogre: OGRE_EYE, rat: [.05, .03, .42, .05], bat: [.04, .03, .16, .05], slime: [.13, .2, .44, .08], slimelet: [.13, .2, .44, .08],
  ghoul: OGRE_EYE, brute: OGRE_EYE, jotun: OGRE_EYE, golem: [.04, .1, .17, .05], colossus: [.04, .1, .17, .05], necro: SKEL_EYE, drummer: SKEL_EYE, bomber: SKEL_EYE, mummy: SKEL_EYE, king: [.058, .185, .152, .075],
  spider: BUG_EYE, scarab: BUG_EYE, brood: [.05, .055, .19, .022], queen: [.05, .055, .19, .016], wolf: [.05, .27, .63, .04], wraith: [.045, 1.04, .17, .055], toad: [.125, .345, .285, .035], gargoyle: [.045, .15, .28, .045], wisp: null,
  ironclad_ram: null, powder_runner: SKEL_EYE, shield_phalanx: SKEL_EYE, mortar_beetle: null, magma_glob: [.13, .2, .44, .08], magma_mini: [.13, .2, .44, .08], vaulting_stalker: [.05, .27, .63, .04], tunnel_wyrm: null, plague_carrier: OGRE_EYE,
  aegis_weaver: SKEL_EYE, war_drummer: SKEL_EYE, phase_wraith: [.045, 1.04, .17, .055], ash_necromancer: SKEL_EYE, ash_husk: SKEL_EYE,
  cinder_wyvern: [.045, .15, .28, .045], sky_dropper: null, storm_manta: null, dread_gargoyle: [.045, .15, .28, .045],
};
RIGS.skeleton = RIGS.skel;
EYES.skeleton = EYES.skel;
RIGS.bone_giant = RIGS.giant;
EYES.bone_giant = EYES.giant;

// Centralized Rig Template Registry (extended by 61b-bosses.js for boss rigs & cinder_mite)
const RIG_TEMPLATE_GROUPS = ['Base', 'Siege / Swarm', 'Arcane / Flying', 'Bosses'];
const RIG_TEMPLATES = {
  // Base
  skel:             { id: 'skel',             label: 'Skeleton',               group: 'Base' },
  knight:           { id: 'knight',           label: 'Skeleton Knight',        group: 'Base' },
  ghoul:            { id: 'ghoul',            label: 'Ghoul',                  group: 'Base' },
  brute:            { id: 'brute',            label: 'Troll',                  group: 'Base' },
  golem:            { id: 'golem',            label: 'Golem',                  group: 'Base' },
  mummy:            { id: 'mummy',            label: 'Mummy',                  group: 'Base' },
  toad:             { id: 'toad',             label: 'Bog Toad',               group: 'Base' },
  slime:            { id: 'slime',            label: 'Slime',                  group: 'Base' },
  slimelet:         { id: 'slimelet',         label: 'Slimelet',               group: 'Base' },
  bomber:           { id: 'bomber',           label: 'Sapper',                 group: 'Base' },
  wolf:             { id: 'wolf',             label: 'Dire Wolf',              group: 'Base' },
  drummer:          { id: 'drummer',          label: 'War Drummer (Classic)',  group: 'Base' },
  // Siege / Swarm
  rat:              { id: 'rat',              label: 'Giant Rat',              group: 'Siege / Swarm' },
  spider:           { id: 'spider',           label: 'Cave Spider',            group: 'Siege / Swarm' },
  scarab:           { id: 'scarab',           label: 'Scarab',                 group: 'Siege / Swarm' },
  brood:            { id: 'brood',            label: 'Brood Mother',           group: 'Siege / Swarm' },
  ironclad_ram:     { id: 'ironclad_ram',     label: 'Ironclad Ram',           group: 'Siege / Swarm' },
  shield_phalanx:   { id: 'shield_phalanx',   label: 'Shield Phalanx',         group: 'Siege / Swarm' },
  mortar_beetle:    { id: 'mortar_beetle',    label: 'Mortar Beetle',          group: 'Siege / Swarm' },
  magma_glob:       { id: 'magma_glob',       label: 'Magma Glob',             group: 'Siege / Swarm' },
  magma_mini:       { id: 'magma_mini',       label: 'Magma Mini',             group: 'Siege / Swarm' },
  vaulting_stalker: { id: 'vaulting_stalker', label: 'Vaulting Stalker',       group: 'Siege / Swarm' },
  tunnel_wyrm:      { id: 'tunnel_wyrm',      label: 'Tunnel Wyrm',            group: 'Siege / Swarm' },
  plague_carrier:   { id: 'plague_carrier',   label: 'Plague Carrier',         group: 'Siege / Swarm' },
  powder_runner:    { id: 'powder_runner',    label: 'Powder Runner',          group: 'Siege / Swarm' },
  ash_husk:         { id: 'ash_husk',         label: 'Ash Husk',               group: 'Siege / Swarm' },
  // Arcane / Flying
  necro:            { id: 'necro',            label: 'Necromancer',            group: 'Arcane / Flying' },
  wraith:           { id: 'wraith',           label: 'Wraith',                 group: 'Arcane / Flying' },
  bat:              { id: 'bat',              label: 'Bat',                    group: 'Arcane / Flying', isFlying: true },
  wisp:             { id: 'wisp',             label: 'Wisp',                   group: 'Arcane / Flying', isFlying: true },
  gargoyle:         { id: 'gargoyle',         label: 'Gargoyle',               group: 'Arcane / Flying', isFlying: true },
  aegis_weaver:     { id: 'aegis_weaver',     label: 'Aegis Weaver',           group: 'Arcane / Flying' },
  war_drummer:      { id: 'war_drummer',      label: 'War Drummer',            group: 'Arcane / Flying' },
  phase_wraith:     { id: 'phase_wraith',     label: 'Phase Wraith',           group: 'Arcane / Flying' },
  ash_necromancer:  { id: 'ash_necromancer',  label: 'Ash Necromancer',        group: 'Arcane / Flying' },
  cinder_wyvern:    { id: 'cinder_wyvern',    label: 'Cinder Wyvern',          group: 'Arcane / Flying', isFlying: true },
  sky_dropper:      { id: 'sky_dropper',      label: 'Sky Dropper',            group: 'Arcane / Flying', isFlying: true },
  storm_manta:      { id: 'storm_manta',      label: 'Storm Manta',            group: 'Arcane / Flying', isFlying: true },
  dread_gargoyle:   { id: 'dread_gargoyle',   label: 'Dread Gargoyle',         group: 'Arcane / Flying', isFlying: true },
  // Bosses (classic bosses; Phase-4 3D boss rigs registered in 61b-bosses.js)
  giant:            { id: 'giant',            label: 'Bone Giant',             group: 'Bosses', isBoss: true },
  ogre:             { id: 'ogre',             label: 'Ogre',                   group: 'Bosses', isBoss: true },
  jotun:            { id: 'jotun',            label: 'Frost Jotun',            group: 'Bosses', isBoss: true },
  queen:            { id: 'queen',            label: 'Brood Queen',            group: 'Bosses', isBoss: true },
  colossus:         { id: 'colossus',         label: 'Magma Colossus',         group: 'Bosses', isBoss: true },
  king:             { id: 'king',             label: 'The Buried King',        group: 'Bosses', isBoss: true },
};
if (typeof window !== 'undefined') {
  window.__cwRigTemplates = RIG_TEMPLATES;
  window.__cwRigTemplateGroups = RIG_TEMPLATE_GROUPS;
  window.__cwRigAliases = RIG_KEY_ALIASES;
}

function drawMonster(m, t) {
  const parryGlint = typeof isInParryWindow === 'function' && isInParryWindow(m);
  if (parryGlint) {
    const gp = 0.55 + 0.45 * Math.sin(t * 34);
    const sz = (m.def && m.def.boss) ? (4.4 + gp * 1.1) : (2.35 + gp * 0.55);
    FX.add.push(m.x, m.y + 0.16, m.z, sz, sz, 0, 0, 3.0, 1.95, 0.38, 0.92, 4, 0, 0.48, 1);
    FX.add.push(m.x, m.y + (m.hitH || 1.1), m.z, sz * 0.72, sz * 0.72, 0, 0, 2.9, 0.42, 0.32, 0.68, 2, 0, 0, 0);
    if (rnd() < 0.55) fxPart(m.x + rr(-0.6, 0.6), m.y + (m.hitH || 1.0) + rr(-0.3, 0.6), m.z + rr(-0.6, 0.6), rr(-0.9, 0.9), rr(0.6, 1.8), rr(-0.9, 0.9), 0.24, 0.065, 3.0, 2.2, 0.45, { drag: 1.5 });
  }
  if (m.hasCustomRig) {
    if (m.vis || m.fly) G.hbars.push({ x: m.x, y: m.y + m.def.top * m.scale / (m.def.scale || 1) + .22, z: m.z, f: sat(m.hp / m.maxHp), boss: !!(m.def && m.def.boss), man: false, name: m.def.name, posture: m.maxPosture > 0 ? sat(m.posture / m.maxPosture) : -1, staggered: m.staggerT > 0 });
    return;
  }
  const rk = getMonsterRigKey(m);
  const M = rigMonster(m), ey = (EYES[rk] !== undefined ? EYES[rk] : EYES[m.type]), c = m.def.eye || [3.2, 1.4, 0.4], sc = m.scale, tw = .8 + .2 * Math.sin(t * 9 + m.lseed * 7), ty = rk;
  if (ey) {
    for (const sg of [-1, 1]) { _tv.set(sg * ey[0], ey[1], ey[2]).applyMatrix4(M); FX.add.push(_tv.x, _tv.y, _tv.z, ey[3] * sc * 1.5, ey[3] * sc * 1.5, 0, 0, c[0], c[1], c[2], tw, 0, 0, 0, 0); }
    _tv.set(0, ey[1], ey[2]).applyMatrix4(M); FX.add.push(_tv.x, _tv.y, _tv.z, ey[3] * sc * 9, ey[3] * sc * 9, 0, 0, c[0] * .3, c[1] * .3, c[2] * .3, .5 * tw, 2, 0, 0, 0);
  }
  if (ty === 'wisp') { const k = m.tint || [1, 1, 1]; FX.add.push(m.x, m.y, m.z, .26, .26, 0, 0, k[0] * 2.2, k[1] * 2.2, k[2] * 2.2, tw, 0, 0, 0, 0); FX.add.push(m.x, m.y, m.z, 1.5, 1.5, 0, 0, k[0] * .5, k[1] * .5, k[2] * .5, .5 * tw, 2, 0, 0, 0); m.lx = m.x; m.ly = m.y; m.lz = m.z; if (rnd() < .3) fxPart(m.x + rr(-.05, .05), m.y + rr(-.05, .05), m.z + rr(-.05, .05), -m.vx * .2, rr(-.2, .2), -m.vz * .2, rr(.3, .6), .05, k[0] * 1.6, k[1] * 1.6, k[2] * 1.6, { drag: 1 }); }
  else if (ty === 'wraith' || ty === 'phase_wraith') { const a = (m.eth || ty === 'phase_wraith') ? .42 + .18 * Math.sin(t * 20) : .16; const col = ty === 'phase_wraith' ? [.85, .35, 1.5] : [.25, .55, 1.2]; FX.add.push(m.x, m.y + .75 * sc, m.z, 2.3 * sc, 2.6 * sc, 0, 0, col[0], col[1], col[2], a, 2, 0, 0, 0); if ((m.eth || ty === 'phase_wraith') && rnd() < .3) fxPart(m.x + rr(-.25, .25), m.y + rr(.1, 1.3), m.z + rr(-.25, .25), 0, rr(.3, .9), 0, rr(.3, .6), .05, col[0] * 1.2, col[1] * 1.2, col[2] * 1.2, { drag: .5 }); }
  else if (ty === 'necro' || ty === 'ash_necromancer' || ty === 'queen' || ty === 'king') { if (m.cast > 0) { const g = ty === 'ash_necromancer' ? [1.8, .7, .35] : ty === 'necro' ? [.4, 1.6, .6] : ty === 'queen' ? [1.2, .5, 1.6] : [.4, 1.5, 1.3]; FX.add.push(m.x, m.y + m.hitH * 1.6, m.z, 3.2 * m.cast * sc, 3.2 * m.cast * sc, 0, 0, g[0], g[1], g[2], .28 * m.cast, 2, 0, 0, 0); } }
  else if (ty === 'colossus' && rnd() < (m.rage ? .5 : .12)) fxPart(m.x + rr(-.7, .7), m.y + rr(.6, 3), m.z + rr(-.7, .7), rr(-.3, .3), rr(.6, 1.8), rr(-.3, .3), rr(.6, 1.2), rr(.05, .08), 2.6, .9, .15, { drag: .3, wob: 1, rise: .3 });
  else if (ty === 'magma_glob' || ty === 'magma_mini') { if (rnd() < .25) fxPart(m.x + rr(-.2, .2), m.y + .25, m.z + rr(-.2, .2), rr(-.2, .2), rr(.4, 1.1), rr(-.2, .2), .45, .055, 2.8, .9, .18, { drag: .8, rise: .25 }); }
  else if (ty === 'powder_runner' && rnd() < .35) { fxPart(m.x, m.y + .9, m.z, rr(-.3, .3), rr(.4, 1.1), rr(-.3, .3), .28, .045, 3.0, 1.4, .25, { drag: .8 }); }
  else if (ty === 'cinder_wyvern' && rnd() < .32) { fxPart(m.x + rr(-.2, .2), m.y, m.z + rr(-.2, .2), -m.vx * .25, rr(-.2, .3), -m.vz * .25, .38, .055, 2.8, 1.0, .2, { drag: 1 }); }
  else if (ty === 'storm_manta' && rnd() < .3) { fxPart(m.x + rr(-.35, .35), m.y, m.z + rr(-.35, .35), rr(-.2, .2), rr(-.2, .2), rr(-.2, .2), .3, .05, .5, 1.6, 2.4, { drag: 1.2 }); }
  else if (m.burrowed && rnd() < .45) { fxDust(m.x, m.y + 0.08, m.z, 1, 0.45, { speed: 0.9, c: [0.46, 0.36, 0.24] }); }
  if (m.aegisShield > 0) {
    FX.add.push(m.x, m.y + (m.hitH || 0.5) + 0.15, m.z, 1.75 * sc, 1.75 * sc, 0, 0, 0.35, 1.35, 2.4, 0.26, 2, 0, 0, 0);
  }
  if (m.affixes && m.affixes.length && !m.burrowed) {
    const regAff = REGISTRIES.affixes || {};
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.6 + m.lseed * 2.3);
    for (let ai = 0; ai < m.affixes.length; ai++) {
      const ad = regAff[m.affixes[ai]];
      if (!ad || !ad.rgb) continue;
      const rCol = ad.rgb;
      const ringSz = (1.15 + m.rad * 1.9 + ai * 0.24) * (0.94 + pulse * 0.12);
      const gy = m.fly ? (m.y - 0.12) : (m.y + 0.08 + ai * 0.03);
      FX.add.push(m.x, gy, m.z, ringSz, ringSz, 0, 0, rCol[0], rCol[1], rCol[2], 0.34 + pulse * 0.18, 4, 0, 0.45, 1);
      if (rnd() < 0.12) {
        fxPart(m.x + rr(-m.rad, m.rad), m.y + rr(0.15, (m.hitH || 0.6) + 0.3), m.z + rr(-m.rad, m.rad), rr(-0.12, 0.12), rr(0.25, 0.65), rr(-0.12, 0.12), 0.38, 0.045, rCol[0], rCol[1], rCol[2], { drag: 1.4 });
      }
    }
  }
  if (m.stoneT > 0 && rnd() < 0.35) {
    fxPart(m.x + rr(-.3, .3), m.y + rr(.1, .8), m.z + rr(-.3, .3), rr(-.15, .15), rr(.3, .9), rr(-.15, .15), 0.45, 0.06, 0.65, 2.0, 0.9, { drag: 1.2 });
  }
  if (m.mortarCast && m.mortarCast.tower) {
    const tw = m.mortarCast.tower;
    const p = 0.5 + 0.5 * Math.sin(t * 16);
    FX.add.push(tw.x, tw.y + 0.2, tw.z, 2.6 + p * 0.4, 2.6 + p * 0.4, 0, 0, 2.8, 1.4, 0.2, 0.52, 4, 0, 0.45, 1);
  }
  if (m.torch && m.flame) { const p = RIGOUT.torch; m.flame.x = p.x; m.flame.y = p.y; m.flame.z = p.z; m.lx = p.x; m.ly = p.y + .2; m.lz = p.z; }
  if (m.slowT > 0 && rnd() < .2) { const a = rnd() * TAU; fxBolt([m.x, m.y + m.hitH, m.z], [m.x + Math.cos(a) * m.rad * 1.4, m.y + m.hitH + rr(-.3, .4), m.z + Math.sin(a) * m.rad * 1.4], .08, [.4, .65, 1.3], .028); }
  if (!m.burrowed && (m.vis || m.fly)) G.hbars.push({ x: m.x, y: m.y + m.def.top * sc / m.def.scale + .22, z: m.z, f: sat(m.hp / m.maxHp), boss: !!m.def.boss, man: false, name: m.def.boss ? m.def.name : null, posture: m.maxPosture > 0 ? sat(m.posture / m.maxPosture) : -1, staggered: m.staggerT > 0, isElite: !m.def.boss && m.maxPosture > 0 });
}

function rallyAnchor(tw, out) {
  const B = G.B;
  if (tw.rally && isFinite(tw.rally.x) && isFinite(tw.rally.z)) {
    const q = pathNear(B, tw.rally.x, tw.rally.z, tw.pad.s, 40);
    pathAt(B, q.s, out);
    out.x = tw.rally.x; out.z = tw.rally.z; out.s = q.s; out.y = B.heightAt(out.x, out.z);
    return out;
  }
  pathAt(B, tw.pad.s, out);
  out.s = tw.pad.s;
  return out;
}
function spawnFootman(tower) {
  const d = tower.def, lvl = tower.lvl;
  const uType = d.unitType || 'guard';
  const spawnLocal = (uType === 'falcon' && tower.mounts.perch) ? tower.mounts.perch : (tower.mounts.door || [0, 0, 1.2]);
  const door = tower.w(spawnLocal, {});
  const used = tower.men.map(f => f.slot); let slot = 0; while (used.includes(slot)) slot++;
  const maxHp = modGet('tower.' + tower.kind + '.hp', modGet('tower.guard.hp', towerTierVal(d.hp, lvl, 60)));
  const dmg = modGet('tower.' + tower.kind + '.dmg', towerTierVal(d.dmg, lvl, 10), 'tower.all.dmg');
  const isFalcon = uType === 'falcon';
  const isSapper = uType === 'sapper';
  const isMusketeer = uType === 'musketeer';
  const isPikeman = uType === 'pikeman';
  const f = {
    isMan: true, unitType: uType, fly: isFalcon, blocksMelee: !isMusketeer && !isFalcon && !isSapper,
    tower, slot, x: door.x, y: isFalcon ? door.y + .4 : door.y, z: door.z, yaw: tower.yaw,
    ph: rnd() * TAU, mv: 0, atk: -1, flinch: 0, flash: 0, hp: maxHp, maxHp, dmg,
    rad: isFalcon ? .22 : (isPikeman ? .28 : .26), mass: isFalcon ? .1 : (isPikeman ? 9 : 7),
    s: tower.pad.s, lat: 0, onRoad: false, state: 'march', target: null, cd: rr(.15, .5),
    torch: uType === 'guard' && slot === 0, keg: isSapper,
    gone: false, dead: false, vf: 0, scale: isFalcon ? (1.05 + lvl * .06) : (isPikeman ? .96 + lvl * .05 : .9 + lvl * .05),
    struck: false, alive: true, lI: (uType === 'guard' && slot === 0) || isSapper ? 32 : 0,
    lx: 0, ly: 0, lz: 0, lseed: rnd() * 9, flame: null, leave: false, lvlUp: false,
    weapon: null, shield: null, age: 0, foes: 0,
    musketAim: false, recoil: 0, pitch: 0,
    detonated: false, splash: isSapper ? towerTierVal(d.splash, lvl, 2.2) : 0,
    armorBonus: isPikeman ? towerTierVal(d.armorBonus, lvl, 1.75) : 1,
    fireRate: towerTierVal(d.fireRate, lvl, isFalcon ? 1.8 : 1.5),
    orbitAng: slot * TAU / Math.max(1, towerTierVal(d.n, lvl, 2)), orbitR: 2.3 + (slot % 2) * .65,
    diveState: 'orbit', diveT: 0, diveX: door.x, diveY: door.y, diveZ: door.z, divePitch: 0, bank: 0, diving: false,
  };
  if (f.torch) f.flame = addFlame({ x: door.x, y: -50, z: door.z, size: .34, embers: .45, glow: .8 });
  else if (isSapper) f.flame = addFlame({ x: door.x, y: -50, z: door.z, size: .24, embers: .8, glow: .9 });
  tower.men.push(f); G.men.push(f); return f;
}
function detonateSapper(f) {
  if (!f || f.detonated) return;
  f.detonated = true; f.dead = true; f.alive = false; f.gone = true;
  if (f.flame) { fxEmbers(f.flame.x, f.flame.y, f.flame.z, 12, .25); removeFlame(f.flame); f.flame = null; }
  const r = f.splash || 2.3, dmg = f.dmg || 52, gy = G.B.heightAt(f.x, f.z);
  fxExplosion(f.x, gy + .12, f.z, r / 1.65);
  FX.decals.add(G.B.heightAt, f.x, f.z, r * 1.15, .016, .013, .011, .85, 45);
  sfx('explode', f.x, f.z, 1.0, .6);
  FX.shake = Math.min(1.1, FX.shake + .35);
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
    const d = Math.hypot(m.x - f.x, m.z - f.z);
    if (d > r + m.rad) continue;
    const k = lerp(1, .5, sat(d / Math.max(.2, r))), l = d || 1;
    hitMonster(m, dmg * k, 'blast', (m.x - f.x) / l, (m.z - f.z) / l, f.tower);
    if (f.tower) f.tower.recent += dmg * k * .4;
  }
  for (let i = 0; i < 6; i++) { _tm.compose(_tv.set(f.x + rr(-.3, .3), gy + .25, f.z + rr(-.3, .3)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(.6, .6, .6)); addDebris(KIT.rubble, _tm, [.5, .45, .4], rr(-3, 3), rr(3, 6), rr(-3, 3), rr(4, 10), rr(1.5, 2.4)); }
}
function killFootman(f, dx, dz) {
  if (f.unitType === 'sapper' && !f.detonated) { detonateSapper(f); return; }
  f.dead = true; f.alive = false; f.gone = true; if (f.flame) { fxEmbers(f.flame.x, f.flame.y, f.flame.z, 6, .1); removeFlame(f.flame); f.flame = null; }
  if (f.unitType === 'falcon') {
    shatter(e => rigFalcon(e), f, [(dx || 0) * 1.4, 1.2, (dz || 0) * 1.4], { spread: .9, life: .65 });
    fxPart(f.x, f.y, f.z, 0, .5, 0, .45, .14, .4, .8, 1.2, { drag: 1.5 });
    sfx('footmanDie', f.x, f.z, .6);
    return;
  }
  if (f.unitType === 'pikeman') { f.weapon = KIT.item.halberd; f.helm = true; f.plate = true; f.shield = KIT.item.shieldH; }
  else if (f.unitType === 'musketeer') { f.weapon = KIT.item.musket; f.shield = null; }
  else { f.weapon = KIT.item.blade; if (!f.torch) f.shield = KIT.item.shieldH; }
  shatter(e => rigHuman(KIT.foot, SPEC.foot, e), f, [(dx || 0) * 1.6, .8, (dz || 0) * 1.6], { spread: .9, life: .8 });
  fxDust(f.x, f.y + .1, f.z, 3, .5, { a: .35 }); sfx('footmanDie', f.x, f.z, .8);
}
function slotPos(f, out) {
  if (f.isCastleUnit) {
    if (G.B && typeof pathAt === 'function') pathAt(G.B, f.homeS || Math.max(0.5, G.B.L - 2.1), out);
    else { out.tx = 1; out.tz = 0; out.y = f.y || 0; }
    out.x = f.homeX; out.z = f.homeZ; out.s = f.homeS || (G.B ? Math.max(0.5, G.B.L - 2.1) : 0);
    return out;
  }
  const tw = f.tower, n = Math.max(1, towerTierVal(tw.def.n, tw.lvl, 2));
  const anc = rallyAnchor(tw, out);
  const spread = f.unitType === 'musketeer' ? (n === 2 ? [-.75, .75] : [-1.05, 0, 1.05]) : (n === 2 ? [-.48, .48] : [-.66, 0, .66]);
  const lat = spread[f.slot % n] || 0;
  const back = f.unitType === 'musketeer' ? 1.15 : 0;
  out.x = anc.x - anc.tz * lat + anc.tx * back;
  out.z = anc.z + anc.tx * lat + anc.tz * back;
  return out;
}
const _fp = { x: 0, y: 0, z: 0, tx: 0, tz: 0, s: 0 };
function falconThink(f, dt) {
  const B = G.B, tw = f.tower, d = tw.def, lvl = tw.lvl;
  const anc = rallyAnchor(tw, _fp);
  const baseY = B.heightAt(anc.x, anc.z) + 3.45 + (f.slot % 2) * .45;
  const range = towerRange(tw.kind, lvl);
  f.ph += dt * (f.diving ? 10 : 14);
  f.cd -= dt;
  if (f.leave) { f.gone = true; f.alive = false; fxDust(f.x, f.y, f.z, 3, .4); return; }
  f.orbitAng += dt * 1.15;
  const ox = anc.x + Math.cos(f.orbitAng) * f.orbitR;
  const oz = anc.z + Math.sin(f.orbitAng) * f.orbitR;
  const oy = baseY + Math.sin(f.orbitAng * 2 + f.lseed) * .28;
  if (f.diveState === 'orbit') {
    f.diving = false;
    const dx = ox - f.x, dy = oy - f.y, dz = oz - f.z;
    const sp = 5.4;
    f.x += dx * Math.min(1, dt * 3.8); f.y += dy * Math.min(1, dt * 3.2); f.z += dz * Math.min(1, dt * 3.8);
    const txYaw = Math.atan2(-Math.sin(f.orbitAng), Math.cos(f.orbitAng));
    const moveLen = Math.hypot(dx, dz);
    f.yaw = angDamp(f.yaw, moveLen > .9 ? Math.atan2(dx, dz) : txYaw, 7, dt);
    f.divePitch = damp(f.divePitch, clamp(-dy * .35, -.35, .35), 8, dt);
    f.bank = damp(f.bank, -.45, 5, dt);
    if (f.cd <= 0 && !TOWER_STUN) {
      const tgt = findTarget(anc.x, anc.z, range, true, true);
      if (tgt) {
        f.target = tgt; f.diveState = 'dive'; f.diveT = 0; f.diving = true;
        f.diveX = f.x; f.diveY = f.y; f.diveZ = f.z;
        sfx('bow', f.x, f.z, .32, .8 + rnd() * .4);
      }
    }
  } else if (f.diveState === 'dive') {
    const m = f.target;
    if (!m || m.dead || m.hp <= 0) { f.target = null; f.diveState = 'orbit'; return; }
    const tx = m.x, ty = m.y + (m.hitH || .55), tz = m.z;
    const dx = tx - f.x, dy = ty - f.y, dz = tz - f.z, dist = Math.hypot(dx, dy, dz) || .01;
    const spd = 12.5;
    const st = Math.min(dist, spd * dt);
    f.x += dx / dist * st; f.y += dy / dist * st; f.z += dz / dist * st;
    f.yaw = angDamp(f.yaw, Math.atan2(dx, dz), 16, dt);
    f.divePitch = damp(f.divePitch, clamp(Math.atan2(-dy, Math.hypot(dx, dz)), -1.0, 1.0), 14, dt);
    f.bank = damp(f.bank, 0, 10, dt);
    if (rnd() < dt * 16) fxPart(f.x, f.y, f.z, 0, .1, 0, .28, .06, .6, 1.35, 2.0, { drag: 1.5 });
    if (dist < (m.rad || .3) + .45) {
      hitMonster(m, f.dmg, 'sword', dx / dist, dz / dist, tw);
      if (tw) tw.recent += f.dmg * .5;
      fxTimed(7, tx, ty + .1, tz, 1.45, 1.45, 1.4, 2.0, 2.6, .88, .18, { rot: rnd() * PI });
      fxSparks(tx, ty, tz, 5, 3.0, 2.2, 2.4, .9, { size: .05, grav: 5 });
      sfx('slash', tx, tz, .6, .9 + rnd() * .3);
      f.target = null; f.diveState = 'climb'; f.diving = false;
      f.cd = f.fireRate * rr(.85, 1.15);
    }
  } else {
    const dx = ox - f.x, dy = oy - f.y, dz = oz - f.z, dist = Math.hypot(dx, dy, dz) || .01;
    const st = Math.min(dist, 8.2 * dt);
    f.x += dx / dist * st; f.y += dy / dist * st; f.z += dz / dist * st;
    f.yaw = angDamp(f.yaw, Math.atan2(dx, dz), 10, dt);
    f.divePitch = damp(f.divePitch, -.38, 8, dt);
    f.bank = damp(f.bank, -.25, 6, dt);
    if (dist < .9) f.diveState = 'orbit';
  }
  f.flash = Math.max(0, f.flash - dt * 7);
}
function sapperThink(f, dt) {
  const B = G.B, tw = f.tower;
  if (f.leave) { f.gone = true; f.alive = false; if (f.flame) { removeFlame(f.flame); f.flame = null; } fxDust(f.x, f.y + .3, f.z, 4, .6); return; }
  const anc = rallyAnchor(tw, _fp), rs = anc.s;
  const searchR = towerRange(tw.kind, tw.lvl);
  // Look for closest ground enemy within range or up the road
  let m = f.target;
  if (m && (m.dead || m.hp <= 0 || m.dying || !m.vis || m.fly)) m = f.target = null;
  if (!m) {
    let best = null, bd = 1e9;
    for (const q of G.mons) {
      if (q.dead || q.fly || q.hp <= 0 || !q.vis || q.dying || q.def.ghost) continue;
      if (q.s > rs + 2.8 || Math.abs(q.s - rs) > searchR + 2.5) continue;
      const d = Math.abs(q.s - f.s);
      if (d < bd) { bd = d; best = q; }
    }
    if (best) m = f.target = best;
  }
  let gx = anc.x, gz = anc.z, spd = 2.95 + tw.lvl * .22, face = null;
  if (m) {
    gx = m.x; gz = m.z;
    const d = Math.hypot(m.x - f.x, m.z - f.z);
    if (d < m.rad + f.rad + .55) { detonateSapper(f); return; }
    spd = 3.35 + tw.lvl * .25;
  } else {
    // Advance slightly up the road from rally point toward the cave to intercept incoming waves
    const waitS = Math.max(.8, rs - 1.2);
    const p = pathAt(B, waitS, _ap);
    gx = p.x; gz = p.z;
    if (Math.hypot(gx - f.x, gz - f.z) < .25) f.state = 'ready';
  }
  const dx = gx - f.x, dz = gz - f.z, dl = Math.hypot(dx, dz);
  if (dl > .08) {
    const st = Math.min(dl, spd * dt);
    f.x += dx / dl * st; f.z += dz / dl * st;
    f.ph += st * 7.8; f.mv = damp(f.mv, 1, 14, dt);
    face = Math.atan2(dx, dz);
  } else {
    f.mv = damp(f.mv, 0, 10, dt);
    const p = pathAt(B, rs, _ap); face = Math.atan2(-p.tx, -p.tz);
  }
  if (face !== null) f.yaw = angDamp(f.yaw, face, 14, dt);
  if (f.flame) { f.flame.x = f.x; f.flame.y = f.y + 1.08 * f.scale; f.flame.z = f.z; f.lx = f.flame.x; f.ly = f.flame.y + .15; f.lz = f.flame.z; }
  if (rnd() < dt * 10) fxPart(f.x, f.y + 1.08 * f.scale, f.z, rr(-.3, .3), rr(.5, 1.1), rr(-.3, .3), .26, .045, 2.8, 1.3, .25, { drag: 1 });
  f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4.5);
  const q = pathNear(B, f.x, f.z, f.s, 20); f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
  f.y = f.onRoad ? B.py[q.i] + .03 : B.heightAt(f.x, f.z);
}
function musketeerThink(f, dt) {
  const B = G.B, tw = f.tower, lvl = tw.lvl;
  if (f.leave) { f.gone = true; f.alive = false; fxDust(f.x, f.y + .3, f.z, 4, .6); return; }
  const rally = slotPos(f, _fp), rs = rally.s;
  const range = towerRange(tw.kind, lvl);
  let gx = rally.x, gz = rally.z, speed = 2.15, face = null;
  const tgt = findTarget(f.x, f.z, range, true, true);
  f.recoil = Math.max(0, f.recoil - dt * 3.8);
  f.cd -= dt;
  // Slightly step back from enemies rushing directly into melee
  if (tgt && !tgt.fly && Math.hypot(tgt.x - f.x, tgt.z - f.z) < 1.5) {
    const awayX = f.x - tgt.x, awayZ = f.z - tgt.z, al = Math.hypot(awayX, awayZ) || 1;
    gx = rally.x + awayX / al * 1.1; gz = rally.z + awayZ / al * 1.1;
  }
  const dx = gx - f.x, dz = gz - f.z, dl = Math.hypot(dx, dz);
  if (dl > .08) {
    const st = Math.min(dl, speed * dt);
    f.x += dx / dl * st; f.z += dz / dl * st; f.ph += st * 6.0; f.mv = damp(f.mv, 1, 12, dt);
    if (!tgt) face = Math.atan2(dx, dz);
  } else {
    f.mv = damp(f.mv, 0, 10, dt);
    if (!tgt) { const p = pathAt(B, rs, _ap); face = Math.atan2(-p.tx, -p.tz); }
  }
  if (tgt) {
    f.musketAim = true;
    const tdx = tgt.x - f.x, tdz = tgt.z - f.z, tdy = (tgt.y + (tgt.hitH || .6)) - (f.y + .95);
    face = Math.atan2(tdx, tdz);
    f.pitch = clamp(Math.atan2(tdy, Math.hypot(tdx, tdz)) * .8, -.55, .65);
    if (f.cd <= 0 && !TOWER_STUN && Math.abs(angDiff(f.yaw, face)) < .35) {
      f.cd = f.fireRate * rr(.88, 1.14);
      f.recoil = 1;
      const fx = f.x + Math.sin(f.yaw) * .72, fy = f.y + .98, fz = f.z + Math.cos(f.yaw) * .72;
      const tx = tgt.x, ty = tgt.y + (tgt.hitH || .6), tz = tgt.z;
      FX.segs.push(fx, fy, fz, .048, tx, ty, tz, .022, 2.8, 2.2, 1.1, .9);
      fxTimed(3, fx, fy, fz, .75, .75, 3.2, 2.4, 1.1, .95, .14, { grow: .4 });
      fxSmoke(fx, fy, fz, Math.sin(f.yaw) * 1.1 + rr(-.2, .2), rr(.2, .6), Math.cos(f.yaw) * 1.1 + rr(-.2, .2), .9, .24, .55, .52, .48, .44, .4, { drag: 2.2, rise: .25 });
      fxSparks(tx, ty, tz, 5, 2.8, 2.2, 2.0, .6, { size: .05, grav: 5 });
      sfx('cannon', fx, fz, .26, 1.3 + rnd() * .3);
      const l = Math.hypot(tdx, tdz) || 1;
      hitMonster(tgt, f.dmg, 'arrow', tdx / l, tdz / l, tw);
      tw.recent += f.dmg * .5;
    }
  } else {
    f.musketAim = false;
    f.pitch = damp(f.pitch, 0, 5, dt);
  }
  if (face !== null) f.yaw = angDamp(f.yaw, face, 12, dt);
  f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4.5);
  const q = pathNear(B, f.x, f.z, f.s, 20); f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
  f.y = f.onRoad ? B.py[q.i] + .03 : B.heightAt(f.x, f.z);
}
function footmanThink(f, dt) {
  const B = G.B, tw = f.tower; f.age += dt;
  if (f.lvlUp) {
    f.lvlUp = false;
    const d = tw.def, r = f.hp / f.maxHp;
    f.maxHp = modGet('tower.' + tw.kind + '.hp', modGet('tower.guard.hp', towerTierVal(d.hp, tw.lvl, 60)));
    f.hp = f.maxHp * Math.max(r, .6);
    f.dmg = modGet('tower.' + tw.kind + '.dmg', modGet('tower.guard.dmg', towerTierVal(d.dmg, tw.lvl, 10), 'tower.all.dmg'));
    f.scale = f.unitType === 'falcon' ? (1.05 + tw.lvl * .06) : (f.unitType === 'pikeman' ? .96 + tw.lvl * .05 : .9 + tw.lvl * .05);
    if (f.unitType === 'sapper') f.splash = towerTierVal(d.splash, tw.lvl, 2.2);
    if (f.unitType === 'pikeman') f.armorBonus = towerTierVal(d.armorBonus, tw.lvl, 1.75);
    if (f.unitType === 'musketeer' || f.unitType === 'falcon') f.fireRate = towerTierVal(d.fireRate, tw.lvl, f.fireRate);
  }
  if (modHas('tower.guard.rallyHeal') && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.04 * dt);
  if (!tw.alive) f.leave = true;
  if (f.unitType === 'falcon') { falconThink(f, dt); return; }
  if (f.unitType === 'sapper') { sapperThink(f, dt); return; }
  if (f.unitType === 'musketeer') { musketeerThink(f, dt); return; }
  let gx, gz, face = null, speed = f.unitType === 'pikeman' ? 1.95 : 2.1, fighting = false;
  const rally = slotPos(f, _fp), rs = rally.s;
  const extraReach = f.unitType === 'pikeman' ? .55 : 0;
  if (f.leave) { f.gone = true; f.alive = false; if (f.flame) { removeFlame(f.flame); f.flame = null; } fxDust(f.x, f.y + .3, f.z, 4, .6); return; }
  let m = f.target;
  if (m && (m.dead || m.hp <= 0 || Math.abs(m.s - rs) > 3.2 + extraReach || m.dying)) { if (m.foe === f) m.foe = null; m.men = Math.max(0, m.men - 1); m = f.target = null; }
  if (!m && f.state !== 'march') {
    let best = null, bd = 1e9;
    for (const q of G.mons) { if (q.dead || q.fly || q.hp <= 0 || !q.vis || q.dying || q.burrowed || q.def.ghost) continue; if (Math.abs(q.s - rs) > 2.6 + extraReach) continue; const d = dist2(f.x, f.z, q.x, q.z) + q.men * 6; if (d < bd) { bd = d; best = q; } }
    if (best) { m = f.target = best; best.men++; }
  }
  if (m) {
    const p = pathAt(B, m.s, _ap), reach = m.rad + f.rad + .14 + extraReach;
    gx = m.x + p.tx * reach; gz = m.z + p.tz * reach;
    const d = Math.hypot(m.x - f.x, m.z - f.z);
    face = Math.atan2(m.x - f.x, m.z - f.z);
    if (d < reach + .3) { fighting = true; if (!m.foe && !m.def.slip && f.blocksMelee) m.foe = f; if (d < reach + .12) { gx = f.x; gz = f.z; } }
  } else { gx = rally.x; gz = rally.z; if (f.state === 'march' && Math.hypot(gx - f.x, gz - f.z) < .2) f.state = 'ready'; }
  const dx = gx - f.x, dz = gz - f.z, dl = Math.hypot(dx, dz);
  if (dl > .06) { const st = Math.min(dl, speed * dt); f.x += dx / dl * st; f.z += dz / dl * st; f.ph += st * 6.2; f.mv = damp(f.mv, 1, 12, dt); if (!fighting) face = Math.atan2(dx, dz); }
  else { f.mv = damp(f.mv, 0, 10, dt); if (!m) { const p = pathAt(B, rs, _ap); face = Math.atan2(-p.tx, -p.tz); } }
  if (face !== null) f.yaw = angDamp(f.yaw, face, 12, dt);
  f.cd -= dt;
  if (f.atk >= 0) {
    f.atk += dt / .58;
    if (f.atk >= .5 && !f.struck) {
      f.struck = true;
      if (m && !m.dead && Math.hypot(m.x - f.x, m.z - f.z) < m.rad + f.rad + .75 + extraReach) {
        const isArmoredOrBoss = !!(m.def.armor || m.def.boss || m.def.cat === 'armor');
        const hitDmg = (f.unitType === 'pikeman' && isArmoredOrBoss) ? f.dmg * (f.armorBonus || 1.75) : f.dmg;
        strike(f, m, hitDmg, true, f.unitType === 'pikeman' && isArmoredOrBoss);
      }
    }
    if (f.atk >= 1) { f.atk = -1; f.cd = rr(.3, .5); }
  } else if (fighting && f.cd <= 0) { f.atk = 0; f.struck = false; }
  f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4.5);
  const q = pathNear(B, f.x, f.z, f.s, 20); f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
  f.y = f.onRoad ? B.py[q.i] + .03 : B.heightAt(f.x, f.z);
}
function strike(a, b, dmg, byMan, armorCrit) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, big = !!(a.def && a.def.boss);
  const my = a.y + (byMan ? .85 : (a.hitH || .7) * (big ? .6 : 1)) + .1;
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), se = Math.sin(CAM.elev), ux = -se * Math.sin(CAM.yaw), uz = -se * Math.cos(CAM.yaw);
  const rot = Math.atan2(dx * ux + dz * uz, dx * rx + dz * rz);
  const blade = byMan || (a.def && a.def.blade) || big;
  if (blade) fxTimed(7, mx, my, mz, big ? 4.2 : (armorCrit ? 1.9 : 1.55), big ? 4.2 : (armorCrit ? 1.9 : 1.55), byMan ? (armorCrit ? 2.8 : 2.2) : 2.0, byMan ? (armorCrit ? 2.5 : 2.2) : 1.7, byMan ? (armorCrit ? 1.4 : 2.4) : 1.3, .9, .2, { rot });
  if (byMan) {
    if (modHas('tower.infantry.nearTowerDmg') && G.towers) {
      for (const tw of G.towers) {
        if (tw.alive && tw.state === 'active' && !towerIsInfantry(tw.def) && !towerIsTrap(tw.def) && dist2(tw.x, tw.z, a.x, a.z) <= 56.25) {
          dmg *= 1.25;
          break;
        }
      }
    }
    const metal = !!b.def.armor || (b.def.death === 'bones' && rnd() < .4); fxSparks(b.x - dx / l * b.rad, my, b.z - dz / l * b.rad, armorCrit ? 11 : (metal ? 7 : 3), armorCrit ? 4.4 : 3.6, armorCrit ? 3.6 : 3, 2.3, 1.2, { size: armorCrit ? .065 : .055, grav: 7 }); sfx(metal ? 'clash' : 'slash', mx, mz, .7, rnd()); hitMonster(b, dmg, 'sword', dx / l, dz / l, a.tower); a.tower.recent += dmg * .5;
  }
  else {
    if (big) { fxDust(b.x, b.y + .1, b.z, 10, 1.4, { speed: 3 }); FX.shake = Math.min(1.2, FX.shake + .5); sfx('bossStep', b.x, b.z, 1, 1); fxTimed(4, b.x, b.y + .08, b.z, 4.5, 4.5, 1.2, .9, .6, .5, .35, { ground: true }); }
    const hitList = big ? G.men.filter(f => !f.dead && !f.fly && Math.hypot(f.x - b.x, f.z - b.z) < 1.5) : [b];
    let dealtTotal = 0;
    for (const f of hitList) {
      f.hp -= dmg; dealtTotal += dmg; f.flash = 1; f.flinch = 1;
      if (!f.torch && rnd() < .65) { fxSparks(f.x - dx / l * .2, my, f.z - dz / l * .2, 5, 3.2, 3, 2.3, 1.3, { size: .055, grav: 7 }); if (f === b) sfx('clash', mx, mz, .6, rnd()); } else if (f === b) sfx('slash', mx, mz, .55, rnd());
      if (f.hp <= 0) killFootman(f, dx / l, dz / l);
    }
    if (dealtTotal > 0 && a && !a.dead && a.hp > 0 && hasMonsterAffix(a, 'vampiric')) {
      const ls = (REGISTRIES.affixes && REGISTRIES.affixes.vampiric && REGISTRIES.affixes.vampiric.lifesteal) || 0.60;
      a.hp = Math.min(a.maxHp, a.hp + dealtTotal * ls);
      fxSparks(a.x, a.y + (a.hitH || 0.6), a.z, 4, 2.2, 2.25, 0.28, 0.42, { size: 0.05 });
    }
  }
}
function drawFootman(f) {
  if (f.unitType === 'falcon') {
    rigFalcon(f);
    return;
  }
  if (f.unitType === 'pikeman') {
    f.weapon = KIT.item.halberd; f.shield = KIT.item.shieldH; f.wScale = 1.05; f.helm = true; f.plate = true; f.tint = [.92, .97, 1.1];
  } else if (f.unitType === 'musketeer') {
    f.weapon = KIT.item.musket; f.shield = null; f.wScale = 1.0; f.helm = false; f.plate = false; f.tint = [1.14, .98, .78];
  } else if (f.unitType === 'sapper') {
    f.weapon = null; f.shield = null; f.keg = true; f.helm = false; f.plate = false; f.tint = [1.26, .84, .68];
  } else {
    f.weapon = KIT.item.blade; f.shield = f.torch ? null : KIT.item.shieldH; f.wScale = 1; f.helm = false; f.plate = false; f.tint = null;
  }
  rigHuman(KIT.foot, SPEC.foot, f);
  if (f.torch && f.flame) { const p = RIGOUT.torch; f.flame.x = p.x; f.flame.y = p.y; f.flame.z = p.z; f.lx = p.x; f.ly = p.y + .2; f.lz = p.z; }
  if (f.hp < f.maxHp) G.hbars.push({ x: f.x, y: f.y + 1.55 * f.scale, z: f.z, f: sat(f.hp / f.maxHp), boss: false, man: true });
}

const _units = [];
function updateUnits(dt) {
  const B = G.B, mons = G.mons, men = G.men, L = B.L, maxLatBase = ROAD_HALF + .04;
  for (let i = men.length - 1; i >= 0; i--) { const f = men[i]; if (f.gone) { swapRemove(men, i); continue; } footmanThink(f, dt); if (f.gone) swapRemove(men, i); }
  _units.length = 0;
  for (const m of mons) { m.haste = 0; if (!m.dead && !m.fly && !m.def.ghost) _units.push(m); }
  const hotspots = getKillHotspots(2);
  for (const d of mons) {
    if (d.dead || !d.vis || d.dying) continue;
    if (d.drumSurgeT > 0) d.drumSurgeT = Math.max(0, d.drumSurgeT - dt);
    const sa = getMonsterTrait(d, 'speedAura');
    const surge = d.drumSurgeT > 0;
    const aR = (sa ? (Number(sa.range) || 4.2) : (d.def.aura ? d.def.aura[0] : 0)) + (surge ? 1.0 : 0);
    const aB = (sa ? (Number(sa.bonus) || 0.35) : (d.def.aura ? d.def.aura[1] : 0)) + (surge ? 0.15 : 0);
    if (aR > 0 && aB > 0) {
      for (const m of mons) {
        if (m !== d && !m.dead && !m.def.boss && dist2(m.x, m.z, d.x, d.z) <= aR * aR) {
          m.haste = Math.max(m.haste, aB);
        }
      }
    }
  }
  for (const f of men) if (!f.dead && !f.fly && f.onRoad) _units.push(f);
  const U = _units, nu = U.length;
  for (const m of mons) {
    if (m.dead) continue;
    m.flash = Math.max(0, m.flash - dt * 7); m.flinch = Math.max(0, m.flinch - dt * 4.2);
    if (m.slowT > 0) { m.slowT -= dt; if (m.slowT <= 0) m.slowF = 0; }
    if (m.oiledT > 0) {
      m.oiledT -= dt;
      if (rnd() < dt * 5) fxPart(m.x + rr(-.18, .18), m.y + 0.15, m.z + rr(-.18, .18), 0, rr(.05, .25), 0, 0.35, 0.045, 0.08, 0.06, 0.07, { drag: 1.5 });
      if (m.oiledT <= 0) { m.oiled = false; m.oiledBy = null; }
    }
    if (m.armorShredT > 0) { m.armorShredT -= dt; if (m.armorShredT <= 0) m.armorShredAmt = 0; }
    if (m.vulnT > 0) { m.vulnT -= dt; if (m.vulnT <= 0) m.vulnMul = 1; }
    if (m.burnT > 0) {
      m.burnT -= dt;
      if (rnd() < dt * 8) fxPart(m.x + rr(-.2, .2), m.y + m.hitH * rr(.4, 1.1), m.z + rr(-.2, .2), rr(-.2, .2), rr(.5, 1.2), rr(-.2, .2), rr(.25, .45), .05, 2.8, 1.2, .2, { drag: .8, rise: .4 });
      hitMonster(m, (m.burnDmg || 3) * dt, 'fire', 0, 0, m.burnTower || null);
      if (m.dead) continue;
    }
    if (m.poisonT > 0) {
      m.poisonT -= dt;
      if (rnd() < dt * 6) fxPart(m.x + rr(-.2, .2), m.y + m.hitH * rr(.25, .95), m.z + rr(-.2, .2), rr(-.15, .15), rr(.35, .9), rr(-.15, .15), 0.4, 0.05, 0.35, 1.5, 0.25, { drag: 1.1, rise: .3 });
      hitMonster(m, (m.poisonDps || 6) * dt, 'acid', 0, 0, m.poisonTower || null);
      if (m.dead) continue;
    }
    tickMonsterAffixes(m, dt);
    if (m.fly) { updateBat(m, dt); continue; }
    const def = m.def, maxLat = Math.max(0.35, Math.min(1.1, Math.max(maxLatBase - m.rad * .5, 1.1 - Math.max(0, m.rad - 0.32) * 0.6)));
    if (m.dying > 0) {
      m.dying -= dt; m.flinch = .5 + .5 * Math.sin(m.dying * 22); m.mv = 0; m.atk = -1; m.y -= dt * .12;
      if (rnd() < dt * 14) fxDust(m.x + rr(-.8, .8), m.y + rr(.4, 2.6), m.z + rr(-.8, .8), 1, .7, { a: .4 });
      if (m.dying <= 0) finishBoss(m); continue;
    }
    // Posture Break STAGGERED state (4.5s collapse, 2.5x Critical Damage)
    if (m.staggerT > 0) {
      m.staggerT -= dt;
      m.mv = 0; m.vf = 0; m.atk = -1; m.struck = false;
      if (rnd() < dt * 10) {
        fxPart(m.x + rr(-0.45, 0.45), m.y + (m.hitH || 0.8) + rr(-0.2, 0.4), m.z + rr(-0.45, 0.45), rr(-0.35, 0.35), rr(0.35, 0.9), rr(-0.35, 0.35), 0.35, 0.06, 2.9, 2.15, 0.45, { drag: 1.2 });
      }
      if (m.staggerT <= 0) {
        m.staggerT = 0;
        m.posture = 0;
        if (m.hasCustomRig && typeof BOSS_STATES !== 'undefined' && m.bossState === BOSS_STATES.STAGGERED) {
          m.bossState = BOSS_STATES.MARCHING;
          m.bossStateT = 0;
        }
      }
      continue;
    } else if (m.maxPosture > 0 && m.posture > 0 && G.t - (m._lastPostureHit || -9) > 5.0) {
      m.posture = Math.max(0, m.posture - m.maxPosture * 0.08 * dt);
    }
    // Springboard airborne fling arc backward along pathT / m.s
    if (m.fling) {
      const fl = m.fling; fl.t += dt;
      const u = Math.min(1, fl.t / fl.T);
      m.s = lerp(fl.s0, fl.s1, u);
      m.prog = m.s / L; m.pathT = m.prog;
      m.mv = 0; m.vf = 0; m.atk = -1;
      if (u >= 1) {
        m.fling = null;
        const ccMul = hasMonsterAffix(m, 'juggernaut') ? 0.25 : 1;
        m.stunT = Math.max(m.stunT || 0, fl.stun * (def.boss ? 0.4 : 1) * ccMul);
        fxDust(m.x, m.y + 0.1, m.z, 6, 0.7, { speed: 1.8 });
        hitMonster(m, fl.dmg, 'blast', 0, 0, fl.tower);
      }
      continue;
    }
    // Trapped inside Trench Maker pit
    if (m.trappedBy) {
      const st = m.trappedBy;
      if (!st.tower || !st.tower.alive || st.resetT > 0) { m.trappedBy = null; m.trappedT = 0; }
      else { m.s = st.target.s + clamp(m.s - st.target.s, -0.45, 0.45); m.mv = 0; m.vf = 0; m.atk = -1; continue; }
    }
    // Stunned after landing from Springboard / Powder Keg
    if (m.stunT > 0) {
      const ccDecay = hasMonsterAffix(m, 'juggernaut') ? 2.5 : 1;
      m.stunT -= dt * ccDecay; m.mv = 0; m.vf = 0; m.atk = -1;
      if (rnd() < dt * 8) fxPart(m.x + rr(-.25, .25), m.y + m.hitH + 0.4, m.z + rr(-.25, .25), rr(-.3, .3), rr(.3, .7), rr(-.3, .3), 0.3, 0.05, 1.8, 1.5, 0.5, { drag: 1.0 });
      continue;
    }
    // Rooted by Iron Snare Camp (remains vulnerable and upright)
    if (m.rootT > 0) {
      const ccDecay = hasMonsterAffix(m, 'juggernaut') ? 2.5 : 1;
      m.rootT -= dt * ccDecay; m.mv = 0; m.vf = 0; m.ks = 0; m.kl = 0;
      if (m.rootT <= 0) m.rootedBy = null;
      continue;
    }
    // Clear broken/removed barricade ref
    if (m.barricade && (m.barricade.broken || !m.barricade.tower || !m.barricade.tower.alive)) m.barricade = null;
    if (m.foe && (m.foe.dead || m.foe.gone)) m.foe = null;
    if (def.explode && m.foe) { m.hp = 0; killMonster(m, 'blast', 0, 0, null); continue; }
    if (def.regen && m.hp < m.maxHp && G.t - m.hitAt > 2.2) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * def.regen * dt);
    if (def.ghost) { m.gT = (m.gT + dt) % (def.ghost[0] + def.ghost[1]); m.eth = m.gT < def.ghost[0]; }
    if (def.aura) { const b0 = m.beat; m.beat += dt * 7.5; if (m.vis && Math.floor(m.beat / TAU) !== Math.floor(b0 / TAU)) fxTimed(4, m.x, m.y + .08, m.z, def.aura[0] * 1.5, def.aura[0] * 1.5, 1.4, .5, .2, .22, .5, { ground: true }); }
    if (m.cast > 0) m.cast = Math.max(0, m.cast - dt * 1.1);
    if (def.summon && m.vis) {
      m.sumT -= dt;
      if (m.sumT <= 0 && m.sumN < def.summon.max && mons.length < 78) {
        const sm = def.summon; m.sumT = sm.every; m.sumN++; m.cast = 1; sfx('ignite', m.x, m.z, .7, .3);
        for (let i = 0; i < sm.n; i++) { const q = spawnMonster(sm.type, { s: Math.max(.5, m.s - .6 - .3 * i - (def.boss ? 1.2 : 0)), lat: clamp(m.lat + (i - (sm.n - 1) / 2) * .8 + rr(-.1, .1), -.9, .9), hpMul: (m.maxHp / def.hp) * sm.hp, pop: 1 }); fxTimed(4, q.x, q.y + .08, q.z, 1.8, 1.8, .4, 1.6, .7, .6, .5, { ground: true }); fxDust(q.x, q.y + .1, q.z, 4, .6, { a: .4, c: [.2, .34, .24] }); }
      }
    }
    if (def.stomp && m.vis) {
      m.stT -= dt;
      if (m.stT <= 0) {
        const sp = def.stomp; m.stT = sp.every; FX.shake = Math.min(1.2, FX.shake + .8); sfx('bossStep', m.x, m.z, 1.2, 1); sfx('roar', m.x, m.z, .6, .4);
        fxTimed(4, m.x, m.y + .08, m.z, sp.r * 2, sp.r * 2, .6, 1.2, 2.2, .8, .7, { ground: true }); fxDust(m.x, m.y + .1, m.z, 16, 1.8, { speed: 4, c: [.6, .7, .85] }); lightFlash(m.x, m.y + 1.5, m.z, 0x8fc8ff, 300, .5, 16);
        for (const tw of G.towers) if (tw.alive && tw.state === 'active' && dist2(tw.x, tw.z, m.x, m.z) < sp.r * sp.r) { tw.stun = sp.stun; fxTimed(5, tw.x, tw.y + 2, tw.z, 3, 3, .6, 1.2, 2.4, .9, .3); }
      }
    }
    // --- Modular Monster Trait Updates (burrow, trapLeap, mortarStun) ---
    if (m.leapCd > 0) m.leapCd -= dt;
    if (m.leap) {
      m.leap.t += dt;
      if (m.leap.t >= m.leap.T) {
        m.leap = null;
        fxDust(m.x, m.y + 0.08, m.z, 4, 0.55, { speed: 1.4 });
      }
    } else {
      const leapCfg = getMonsterTrait(m, 'trapLeap');
      if (leapCfg && m.vis && m.leapCd <= 0 && (m.slowF || 0) <= 0.05 && !(m.rootT > 0) && !m.burrowed) {
        if (typeof TrapSystem !== 'undefined' && TrapSystem.hasGroundTrapNearS && TrapSystem.hasGroundTrapNearS(m.s, 1.8)) {
          m.leap = { t: 0, T: Number(leapCfg.dur) || 0.58, h: Number(leapCfg.height) || 1.55 };
          m.leapCd = Number(leapCfg.cd) || 2.8;
          m.foe = null;
          fxDust(m.x, m.y + 0.08, m.z, 4, 0.5, { speed: 1.5 });
        }
      }
    }

    // --- Kill-Heatmap Hotspot Awareness (3.0u trigger for aegis_weaver, war_drummer, tunnel_wyrm) ---
    if (m._hsCd > 0) m._hsCd -= dt;
    if (hotspots.length && m.vis && (m._hsCd || 0) <= 0) {
      const isHotspotResponder = m.type === 'aegis_weaver' || m.type === 'war_drummer' || m.type === 'tunnel_wyrm'
        || !!getMonsterTrait(m, 'aegisShield') || !!getMonsterTrait(m, 'speedAura') || !!getMonsterTrait(m, 'burrow');
      if (isHotspotResponder) {
        let inHotspot = false;
        for (let hi = 0; hi < hotspots.length; hi++) {
          const hs = hotspots[hi];
          if (dist2(m.x, m.z, hs.x, hs.z) <= 9.0) { inHotspot = true; break; }
        }
        if (inHotspot) {
          if (getMonsterTrait(m, 'aegisShield') && !m.burrowed) {
            m.aegisCd = 0;
            m._hsCd = 6.5;
          }
          if (getMonsterTrait(m, 'speedAura') && !m.burrowed) {
            m.drumSurgeT = 3.2;
            m._hsCd = 6.5;
            fxTimed(4, m.x, m.y + 0.1, m.z, 9.0, 9.0, 2.2, 0.85, 0.25, 0.42, 0.55, { ground: true });
          }
          if (getMonsterTrait(m, 'burrow') && !m.burrowed && !isMonsterOnBridge(m)) {
            m.burrowCd = 0;
            m._hsCd = 6.5;
          }
        }
      }
    }

    const brCfg = getMonsterTrait(m, 'burrow');
    if (brCfg) {
      const onBridge = isMonsterOnBridge(m);
      if (m.burrowed) {
        m.burrowT -= dt;
        // Forced surface if crossing a bridge or timer ends
        if (m.burrowT <= 0 || onBridge) {
          m.burrowed = false;
          m.burrowCd = Number(brCfg.every) || 7.0;
          fxDust(m.x, m.y + 0.1, m.z, 8, 0.8, { speed: 2.0, c: [0.5, 0.38, 0.24] });
        }
      } else if (m.vis && !onBridge && !m.foe && !m.barricade) {
        m.burrowCd -= dt;
        if (m.burrowCd <= 0) {
          m.burrowed = true;
          m.burrowT = Number(brCfg.dur) || 2.5;
          m.foe = null; m.barricade = null;
          fxDust(m.x, m.y + 0.1, m.z, 8, 0.8, { speed: 1.8, c: [0.46, 0.34, 0.22] });
        }
      }
    }

    let mortarStop = false;
    const mtCfg = getMonsterTrait(m, 'mortarStun');
    if (mtCfg && m.vis && !m.burrowed) {
      if (m.mortarCast) {
        mortarStop = true;
        m.mortarCast.t -= dt;
        if (!m.mortarCast.tower || !m.mortarCast.tower.alive) {
          m.mortarCast = null;
          m.mortarCd = 2.0;
        } else if (m.mortarCast.t <= 0) {
          const tw = m.mortarCast.tower;
          const dist = Math.hypot(tw.x - m.x, tw.z - m.z);
          if (!G.enemyMortars) G.enemyMortars = [];
          G.enemyMortars.push({
            x0: m.x, y0: m.y + 0.85, z0: m.z,
            tx: tw.x, ty: tw.y + 0.4, tz: tw.z,
            t: 0, T: clamp(dist / 10, 0.55, 1.15), arc: 2.2 + dist * 0.16,
            tower: tw, stunDur: Number(mtCfg.stunDur) || 2.0,
          });
          sfx('cannon', m.x, m.z, 0.5, 1.4);
          m.mortarCast = null;
          m.mortarCd = Number(mtCfg.every) || 7.5;
        }
      } else {
        m.mortarCd -= dt;
        if (m.mortarCd <= 0 && !m.foe && !m.barricade) {
          const range = Number(mtCfg.range) || 9.0;
          const tgtTw = pickPriorityTower(m.x, m.z, range);
          if (tgtTw) {
            m.mortarCast = { tower: tgtTw, t: Number(mtCfg.windup) || 1.6 };
            mortarStop = true;
          } else {
            m.mortarCd = 1.0;
          }
        }
      }
    }

    // --- Set 3 Support Traits: aegisShield & resurrectHusks ---
    const aeCfg = getMonsterTrait(m, 'aegisShield');
    if (aeCfg && m.vis && !m.burrowed) {
      m.aegisCd -= dt;
      if (m.aegisCd <= 0) {
        m.aegisCd = Number(aeCfg.every) || 4.0;
        const cnt = Math.max(1, Math.round(Number(aeCfg.count) || 2));
        const amt = Number(aeCfg.amount) || 65;
        const r2 = Math.pow(Number(aeCfg.range) || 6.0, 2);
        const allies = mons.filter(o => o !== m && !o.dead && o.hp > 0 && o.vis && !o.burrowed && dist2(o.x, o.z, m.x, m.z) <= r2)
          .sort((a, b) => dist2(a.x, a.z, m.x, m.z) - dist2(b.x, b.z, m.x, m.z));
        let applied = 0;
        for (let ai = 0; ai < allies.length && applied < cnt; ai++) {
          const al = allies[ai];
          al.aegisShield = amt;
          al.aegisMax = amt;
          fxBolt([m.x, m.y + 1.1, m.z], [al.x, al.y + (al.hitH || 0.5), al.z], 0.14, [0.4, 1.5, 2.6], 0.045);
          fxTimed(5, al.x, al.y + (al.hitH || 0.5), al.z, 1.6, 1.6, 0.4, 1.4, 2.5, 0.75, 0.25);
          applied++;
        }
        if (applied > 0) { m.cast = 1; sfx('charge', m.x, m.z, 0.45); }
      }
    }
    const rsCfg = getMonsterTrait(m, 'resurrectHusks');
    if (rsCfg && m.vis && !m.burrowed) {
      m.resurrectCd -= dt;
      if (m.resurrectCd <= 0 && (m.resurrectN || 0) < (Number(rsCfg.max) || 6) && mons.length < 95) {
        m.resurrectCd = Number(rsCfg.every) || 6.5;
        const cnt = Math.max(1, Math.round(Number(rsCfg.count) || 2));
        const pool = (G.recentDead || []).filter(r => G.t - r.t < 20);
        let spawned = 0;
        for (let ri = 0; ri < cnt; ri++) {
          const rec = pool.length ? pool[pool.length - 1 - ri] : null;
          const spS = rec ? clamp(rec.s + rr(-0.4, 0.4), 0.6, L - 1.2) : Math.max(0.6, m.s - 0.8 - ri * 0.4);
          const spLat = rec ? clamp(rec.lat + rr(-0.25, 0.25), -0.9, 0.9) : clamp(m.lat + (ri === 0 ? -0.4 : 0.4), -0.9, 0.9);
          const husk = spawnMonster('ash_husk', { s: spS, lat: spLat, hpMul: Number(rsCfg.hpMul) || 1.0, pop: 1, vis: true });
          if (husk) {
            fxTimed(4, husk.x, husk.y + 0.08, husk.z, 1.6, 1.6, 1.9, 0.7, 0.3, 0.7, 0.45, { ground: true });
            fxDust(husk.x, husk.y + 0.1, husk.z, 4, 0.55, { a: 0.45, c: [0.35, 0.28, 0.25] });
            spawned++;
          }
        }
        if (spawned > 0) {
          m.resurrectN = (m.resurrectN || 0) + spawned;
          m.cast = 1;
          sfx('ignite', m.x, m.z, 0.65, 0.4);
        }
      }
    }

    const bossSpdMul = (m.def && m.def.isBoss && m.def.bossArchetype && typeof tickBossAI === 'function') ? tickBossAI(m, dt) : 1;
    let want = def.spd * m.spdMul * (1 - m.slowF) * (1 + m.haste) * bossSpdMul, hopMul = 1;
    if (m.burrowed) want *= 1.12;
    if (m.leap) want *= 1.45;
    if (def.frenzy) want *= 1 + def.frenzy * (1 - m.hp / m.maxHp);
    if (def.enrage && m.hp < m.maxHp * def.enrage[0]) { want *= def.enrage[1]; if (!m.rage) { m.rage = true; sfx('roar', m.x, m.z, 1, .9); fxEmbers(m.x, m.y + 2, m.z, 40, 1.2); FX.shake = Math.min(1.2, FX.shake + .6); } }
    if (def.hop) { if (!m.foe) m.hop = (m.hop + dt * def.hop[0] * (1 - m.slowF * .6)) % 1; hopMul = (m.hop > .22 && m.hop < .62) ? def.hop[1] : .1; }
    let v = want * hopMul, obstacle = null, og = 9;
    if (mortarStop) v = 0;
    else if (def.boss) {
      if (!m.foe) for (const f of men) if (!f.dead && f.onRoad && f.s > m.s - .3 && f.s - m.s < 1.9 && Math.abs(f.lat - m.lat) < 1.4) { m.foe = f; break; }
      if (m.foe) v *= .55;
    } else if (m.foe || m.barricade) v = 0;
    else if (!def.ghost && !m.burrowed && !m.leap) for (let j = 0; j < nu; j++) {
      const o = U[j]; if (o === m || (def.slip && o.isMan) || o.trappedBy || o.fling) continue; const ds = o.s - m.s; if (ds <= 0 || ds > 1.7 + m.rad + o.rad) continue;
      if (Math.abs(o.lat - m.lat) > (m.rad + o.rad) * .92) continue;
      const gap = ds - (m.rad + o.rad), lim = Math.max(0, (o.vf || 0) + gap * 2.6);
      if (lim < v) { v = lim; obstacle = o; og = gap; }
    }
    if (!m.foe && obstacle && obstacle.isMan && og < .3 && obstacle.foes < 2) m.foe = obstacle;

    // --- Escort & Formation Speed Clamping (stay slightly behind tank within 4.0u until tank dies) ---
    let escortTank = null;
    if (getFormationRole(m) === 'escort' && !mortarStop && !m.foe && !m.barricade && !m.burrowed) {
      let bestDs = 4.01;
      for (let j = 0; j < mons.length; j++) {
        const o = mons[j];
        if (o === m || o.dead || o.hp <= 0 || o.dying || o.fly || o.burrowed) continue;
        if (getFormationRole(o) !== 'tank') continue;
        const ds = o.s - m.s;
        if (ds > 0.1 && ds <= 4.0 && ds < bestDs) {
          bestDs = ds;
          escortTank = o;
        }
      }
      if (escortTank) {
        const trailGap = 1.05 + m.rad + escortTank.rad;
        const tankSpd = escortTank.vf !== undefined ? escortTank.vf : (escortTank.spdNow || 0);
        const lim = bestDs <= trailGap
          ? Math.max(0, tankSpd * 0.92)
          : Math.max(0, tankSpd + (bestDs - trailGap) * 1.15);
        if (v > lim) v = lim;
      }
    }
    m._escortTank = escortTank;

    // --- Lateral Lane Offset & Proactive Trap Dodging (2.5u look-ahead on pathT / m.s) ---
    if (m._dodgeT > 0) m._dodgeT = Math.max(0, m._dodgeT - dt);
    let dodgingHazard = false;
    if (isSmartTrapDodger(m) && !m.foe && !m.barricade && !m.burrowed && !m.leap && typeof TrapSystem !== 'undefined' && TrapSystem.scanHazardAhead) {
      const hz = TrapSystem.scanHazardAhead(m.s, m.lat, 2.5);
      if (hz) {
        m.lane = clamp(hz.avoidLat, -maxLat, maxLat);
        m._dodgeT = 0.45;
        dodgingHazard = true;
      }
    }

    if (!dodgingHazard && m._dodgeT <= 0) {
      if (escortTank) {
        m.lane = damp(m.lane, clamp(escortTank.lat, -maxLat, maxLat), 1.8, dt);
      } else if (obstacle && v < want * .55 && !m.foe && !m.barricade) {
        if (m.laneT === undefined || m.laneT <= 0) {
          m.laneT = .35; const first = rnd() < .5 ? 1 : -1;
          for (const d of [first * .5, -first * .5, first * 1.0, -first * 1.0]) {
            const cand = clamp(m.lat + d, -maxLat, maxLat); if (Math.abs(cand - m.lat) < .2) continue; let free = true;
            for (let j = 0; j < nu && free; j++) { const o = U[j]; if (o === m) continue; const ds = o.s - m.s; if (ds < -.5 - o.rad || ds > 1.3 + o.rad) continue; if (Math.abs(o.lat - cand) < (m.rad + o.rad) * .97) free = false; }
            if (free) { m.lane = cand; break; }
          }
        } else m.laneT -= dt;
      } else if (!obstacle) m.lane = damp(m.lane, m.home, .25, dt);
    }

    m.vf = v; m.spdNow = damp(m.spdNow, want * (m.foe ? (def.boss ? .55 : 0) : m.barricade ? 0 : 1), 3, dt);
    const kd = Math.exp(-7 * dt); m.s += (v - m.ks * 0) * dt + m.ks * dt; m.lat += m.kl * dt; m.ks *= kd; m.kl *= kd;
    const latStep = (dodgingHazard || m._dodgeT > 0) ? 2.6 * dt : 1.3 * dt;
    m.lat += clamp(m.lane - m.lat, -latStep, latStep); m.lat = clamp(m.lat, -maxLat, maxLat); m.laneOffset = m.lat; m.s = Math.max(.3, m.s);
    const moved = v * dt;
    if (m.bleedT > 0) {
      m.bleedT -= dt;
      const bScale = Math.max(dt * 0.25, moved * 0.95);
      if (rnd() < dt * 7) fxPart(m.x + rr(-.18, .18), m.y + 0.25, m.z + rr(-.18, .18), rr(-.25, .25), rr(.25, .6), rr(-.25, .25), 0.32, 0.045, 1.8, 0.12, 0.1, { drag: 1.4, grav: 4 });
      hitMonster(m, (m.bleedDps || 8) * bScale, 'sword', 0, 0, m.bleedTower || null);
      if (m.dead) continue;
    }
    if (def.death === 'fur' || def.death === 'bug') m.ph += moved * (def.boss ? 2.4 : def.death === 'bug' ? 9 / Math.sqrt(m.scale) : 7.5 / m.scale); else if (def.boss) m.ph += moved * 6.0 / m.scale * 1.15; else m.ph += moved * 5.6 / (m.scale || 1);
    m.mv = damp(m.mv, sat(v / (want * .5 + .01)), 10, dt);
    m.cd -= dt;
    if (m.atk >= 0) {
      m.atk += dt / def.atkT * 1.7;
      if (m.atk >= .5 && !m.struck) {
        m.struck = true;
        const f = m.foe;
        if (f && !f.dead && Math.hypot(f.x - m.x, f.z - m.z) < m.rad + f.rad + (def.boss ? 1.4 : .8)) strike(m, f, def.dmg * G.dmgMul, false);
        else if (m.barricade && !m.barricade.broken && typeof TrapSystem !== 'undefined') {
          let siege = Number(getMonsterTrait(m, 'siegeMult')) || 1;
          if (hasMonsterAffix(m, 'juggernaut')) siege *= ((REGISTRIES.affixes && REGISTRIES.affixes.juggernaut && REGISTRIES.affixes.juggernaut.siegeBonus) || 1.5);
          TrapSystem.damageBarricade(m.barricade, def.dmg * G.dmgMul * siege, m);
        }
      }
      if (m.atk >= 1) { m.atk = -1; m.cd = def.atkT * rr(.35, .5); }
    } else if ((m.foe || m.barricade) && m.cd <= 0) { m.atk = 0; m.struck = false; if (def.boss) sfx('roar', m.x, m.z, .5, .7); }
    if (def.boss && v > .05) { const st = Math.floor(m.ph / PI); if (st !== m.step) { m.step = st; const p = pathAt(B, m.s, _ap), sd = (st & 1) ? 1 : -1; const fxp = m.x - p.tz * sd * .5, fzp = m.z + p.tx * sd * .5; fxDust(fxp, m.y + .05, fzp, 7, 1.0, { speed: 2.2 }); FX.shake = Math.min(1.1, FX.shake + .4); sfx('bossStep', m.x, m.z, 1, .6); FX.decals.add(B.heightAt, fxp, fzp, .55, .02, .017, .015, .5, 9); } }
    if (m.s >= L - .35) { leak(m); continue; }
  }
  updateMonsterHazards(dt);
  for (const u of U) if (u.isMan) u.foes = 0;
  for (const m of mons) if (!m.dead && m.foe) m.foe.foes++;
  for (const m of mons) {
    if (m.dead || m.fly) continue;
    const p = pathAt(B, m.s, _ap); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat;
    if (m.trappedBy) m.y = p.y - 0.6;
    else if (m.fling) { const u = sat(m.fling.t / m.fling.T); m.y = p.y + 0.02 + Math.sin(u * PI) * m.fling.h; }
    else if (m.leap) { const u = sat(m.leap.t / m.leap.T); m.y = p.y + 0.02 + Math.sin(u * PI) * m.leap.h; }
    else if (m.burrowed) m.y = p.y - 0.55;
    else if (!m.hasCustomRig && m.staggerT > 0) m.y = p.y - 0.24;
    else m.y = p.y + .02 - (m.dying > 0 ? (1.9 - m.dying) * .15 : 0);
    m._tx = p.tx; m._tz = p.tz; m._x0 = m.x; m._z0 = m.z;
  }
  for (let i = 0; i < nu; i++) {
    const a = U[i]; if (a.dead || a.trappedBy || a.fling) continue;
    for (let j = i + 1; j < nu; j++) {
      const b = U[j]; if (b.dead || b.trappedBy || b.fling) continue; const dx = b.x - a.x, dz = b.z - a.z, rs = a.rad + b.rad, d2 = dx * dx + dz * dz;
      if (d2 >= rs * rs || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), ov = (rs - d) * .6, ma = a.isMan ? (a.target ? 9 : 4) : a.mass, mb = b.isMan ? (b.target ? 9 : 4) : b.mass, wa = mb / (ma + mb), wb = ma / (ma + mb);
      a.x -= dx / d * ov * wa; a.z -= dz / d * ov * wa; b.x += dx / d * ov * wb; b.z += dz / d * ov * wb;
    }
  }
  for (const m of mons) {
    if (m.dead || m.fly) continue;
    const dx = m.x - m._x0, dz = m.z - m._z0, maxLat = Math.max(0.35, Math.min(1.1, Math.max(maxLatBase - m.rad * .5, 1.1 - Math.max(0, m.rad - 0.32) * 0.6)));
    if (dx || dz) { m.s = Math.max(.3, m.s + clamp(dx * m._tx + dz * m._tz, -.12, .12)); m.lat = clamp(m.lat + (-dx * m._tz + dz * m._tx), -maxLat, maxLat); m.laneOffset = m.lat; }
    const p = pathAt(B, m.s, _ap); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat;
    let yaw = Math.atan2(p.tx, p.tz); if (m.foe) yaw = Math.atan2(m.foe.x - m.x, m.foe.z - m.z);
    m.yaw = angDamp(m.yaw, yaw, m.def.boss ? 4 : 9, dt);
    m.prog = m.s / L; m.pathT = m.prog; if (!m.vis && m.s > B.cave.s + 1.7) { m.vis = true; UI.sawMonster(m.type); }
    if (m.pop > 0) m.pop = Math.max(0, m.pop - dt * 3);
  }
}
function updateBat(m, dt) {
  const B = G.B, b = B.beacon, def = m.def;
  const smCfg = getMonsterTrait(m, 'staticSlow');
  if (smCfg && m.vis && !(m.stoneT > 0)) {
    m.staticCd -= dt;
    if (m.staticCd <= 0) {
      m.staticCd = Number(smCfg.every) || 4.5;
      const r = Number(smCfg.range) || 7.5;
      const dur = Number(smCfg.dur) || 3.0;
      const slow = clamp(Number(smCfg.slow) || 0.25, 0.05, 0.75);
      const r2 = r * r;
      const priorityTw = pickPriorityTower(m.x, m.z, r);
      let hitAny = false;
      for (const tw of G.towers) {
        if (!tw.alive || tw.state !== 'active') continue;
        if (dist2(tw.x, tw.z, m.x, m.z) <= r2) {
          const isPri = tw === priorityTw;
          tw.fireSlowUntil = Math.max(tw.fireSlowUntil || 0, G.t + dur * (isPri ? 1.25 : 1));
          tw.fireSlowMul = Math.max(tw.fireSlowMul || 0, clamp(slow * (isPri ? 1.4 : 1), 0.05, 0.75));
          if (isPri) {
            tw.disabledUntil = Math.max(tw.disabledUntil || 0, G.t + 1.15);
            fxTimed(5, tw.x, tw.y + 1.8, tw.z, 2.4, 2.4, 0.7, 1.8, 2.8, 0.85, 0.28);
          }
          fxBolt([m.x, m.y, m.z], [tw.x, tw.y + 1.8, tw.z], isPri ? 0.22 : 0.16, isPri ? [0.75, 2.0, 2.9] : [0.45, 1.5, 2.5], isPri ? 0.062 : 0.045);
          hitAny = true;
        }
      }
      if (hitAny) {
        fxTimed(4, m.x, terrainHeightSafe(m.x, m.z) + 0.15, m.z, r * 1.4, r * 1.4, 0.45, 1.4, 2.4, 0.45, 0.42, { ground: true });
        sfx('zap', m.x, m.z, 0.5, 1.25);
      }
    }
  }
  const ground = terrainHeightSafe(m.x, m.z);
  if (m.stoneT > 0) {
    m.stoneT -= dt;
    const sf = getMonsterTrait(m, 'stoneForm');
    const healPct = sf ? (Number(sf.healPct) || 0.12) : 0.12;
    m.hp = Math.min(m.maxHp, m.hp + m.maxHp * healPct * dt);
    m.vx = 0; m.vz = 0;
    m.y = damp(m.y, ground + 0.18, 9, dt);
    m.prog = m.s / B.L * 0.98;
    m.pathT = m.prog;
    if (m.stoneT <= 0) {
      fxDust(m.x, ground + 0.25, m.z, 8, 0.9, { speed: 2.0, c: [0.55, 0.55, 0.62] });
      sfx('batScreech', m.x, m.z, 0.6, 0.85);
    }
    return;
  }
  const v = def.spd * m.spdMul * (1 - m.slowF) * (1 + (m.haste || 0));
  m.s = Math.min(B.L, m.s + v * dt);
  const f = clamp(m.s / PATH_STEP, 0, B.n - 1.001), i = Math.floor(f), u = f - i, dxp = B.ax[i + 1] - B.ax[i], dzp = B.az[i + 1] - B.az[i], dl = Math.hypot(dxp, dzp) || 1;
  const lat = m.side + Math.sin(G.t * (def.glow ? 2.6 : 1.7) + m.lseed * 3) * (def.glow ? .7 : .45), e = sat((m.s - (B.L - 6)) / 6), e2 = e * e * (3 - 2 * e);
  const tx = lerp(lerp(B.ax[i], B.ax[i + 1], u) - dzp / dl * lat, b.x, e2), tz = lerp(lerp(B.az[i], B.az[i + 1], u) + dxp / dl * lat, b.z, e2);
  let vx = (tx - m.x) * 4, vz = (tz - m.z) * 4; const sp = Math.hypot(vx, vz), cap = v * 2.2 + .5; if (sp > cap) { vx *= cap / sp; vz *= cap / sp; }
  m.vx = damp(m.vx, vx, 8, dt); m.vz = damp(m.vz, vz, 8, dt); m.x += m.vx * dt; m.z += m.vz * dt;
  const k = sat((m.s - B.cave.s - 1.5) / 2.5);
  let top = Math.max(B.topAt(m.x, m.z), B.topAt(m.x + m.vx * .45, m.z + m.vz * .45));
  for (const t of G.towers) if (t.alive && dist2(t.x, t.z, m.x + m.vx * .3, m.z + m.vz * .3) < 3.2) top = Math.max(top, t.y + (t.mounts ? t.mounts.top : 2.5) + .4);
  const targetAlt = def.isFlying ? 3.5 : (m.alt || 3.5);
  const curGround = terrainHeightSafe(m.x, m.z);
  let wantY = def.isFlying
    ? (curGround + 3.5)
    : (Math.max(curGround + targetAlt, lerp(curGround + targetAlt, top + (def.glow ? .45 : .7), k)) + (def.glow ? Math.sin(G.t * 2.3 + m.lseed * 5) * .3 : 0));
  wantY = lerp(wantY, b.y - .2, e2 * e2);
  m.y = damp(m.y, wantY, wantY > m.y ? 5 : 2.2, dt); if (sp > .05) m.yaw = angDamp(m.yaw, Math.atan2(m.vx, m.vz), 8, dt); m.ph += dt * (def.flap || 10);
  m.prog = m.s / B.L * .98;
  m.pathT = m.prog;
  if (e >= 1 && (dist2(b.x, b.z, m.x, m.z) < .8 || (m.endT = (m.endT || 0) + dt) > 3)) leak(m);
}
function leak(m) {
  const B = G.B, rawN = m.def.lives;
  const n = (typeof CastleSystem !== 'undefined' && CastleSystem.onLeak) ? CastleSystem.onLeak(m, rawN) : rawN;
  if (!G.godMode && n > 0) G.lives = Math.max(0, G.lives - n);
  G.leaks++; G.waveLeaks++; G.leakTypes[m.type] = (G.leakTypes[m.type] || 0) + n;
  if (typeof Telemetry !== 'undefined') Telemetry.recordLeak(m.type, n);
  LT.beaconGutter = 1; UI.hurt = (G.godMode || n <= 0) ? 0 : 1;
  if (modHas('beacon.emberShield')) {
    fxTimed(4, B.gate.x, B.gate.y + .1, B.gate.z, 7, 7, 2.4, 1.3, .4, .75, .45, { ground: true });
    for (const o of G.mons) if (o !== m && !o.dead && o.hp > 0 && dist2(o.x, o.z, B.gate.x, B.gate.z) < 4.5 * 4.5) hitMonster(o, 28, 'blast', 0, 0, null);
  }
  if (m.fly) { fxSparks(m.x, m.y, m.z, 14, 5, 3, 1.4, .4); fxSmoke(m.x, m.y, m.z, 0, 1, 0, 1.2, .5, .8, .2, .2, .2, .6); }
  else { for (let i = 0; i < 6; i++) fxSmoke(m.x + rr(-.3, .3), m.y + rr(.2, 1), m.z + rr(-.3, .3), rr(-.4, .4), rr(.2, .8), rr(-.4, .4), rr(.6, 1.2), .5, .7, .05, .05, .07, .7, { drag: 2 }); }
  fxEmbers(B.beacon.x, B.beacon.y, B.beacon.z, 26, .5);
  sfx('leak', B.gate.x, B.gate.z, 1);
  removeMonster(m);
}
