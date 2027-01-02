
const G = {
  B: null, t: 0, gold: 0, lives: 20, maxLives: 20, wave: 0, slain: 0, level: 0, run: 1,
  godMode: false, artStyleId: null, rp: 2,
  towers: [], mons: [], men: [], arrows: [], shells: [], stuck: [], hbars: [], burnZones: [], phase: 'play',
};
const TOWER = REGISTRIES.towers;
const TOWER_KINDS = ['archer', 'bombard', 'spire', 'guard'];

const AIR_TARGET_TOWERS = {
  archer: true,
  spire: true,
  frost_obelisk: true,
  sun_lens: true,
  ballista_bastion: true,
  musketeer_outpost: true,
  falconry_roost: true,
  arc_pylon_post: true,
};
const GROUND_ONLY_TOWERS = {
  bombard: true,
  pyre_brazier: true,
  alchemist_vat: true,
  guard: true,
  pikeman_garrison: true,
  sapper_workshop: true,
};
function canTowerTargetAir(kind, def) {
  if (GROUND_ONLY_TOWERS[kind]) return false;
  if (AIR_TARGET_TOWERS[kind]) return true;
  return !!(def && def.air);
}
function getTowerKeys() { return Object.keys(REGISTRIES.towers || {}); }
function towerIsInfantry(def) { return !!(def && (def.category === 'infantry' || def.behavior === 'infantry')); }
function towerIsTrap(def) { return !!(def && (def.category === 'trap' || def.behavior === 'trap')); }
function towerTierVal(v, lvl, fallback) {
  if (Array.isArray(v)) {
    if (!v.length) return fallback;
    const i = clamp(Math.floor(lvl || 0), 0, v.length - 1);
    return v[i] !== undefined ? v[i] : fallback;
  }
  return v !== undefined && v !== null ? v : fallback;
}
function towerCostAt(kindOrDef, lvl) {
  const def = typeof kindOrDef === 'string' ? TOWER[kindOrDef] : kindOrDef;
  if (!def) return 100;
  const i = Math.max(0, Math.floor(lvl || 0));
  if (Array.isArray(def.cost)) {
    const base = def.cost[Math.min(i, def.cost.length - 1)];
    return i < def.cost.length ? base : Math.round(base * Math.pow(1.4, i - def.cost.length + 1));
  }
  const base = Number(def.cost) || 100;
  return i === 0 ? base : Math.round(base * Math.pow(1.35, i));
}
function towerColorRGB(def, fallback) {
  const raw = def && def.color;
  if (Array.isArray(raw) && raw.length >= 3) return [raw[0], raw[1], raw[2]];
  if (typeof raw === 'number' && isFinite(raw)) return C(raw);
  if (typeof raw === 'string') {
    const h = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(h)) return C(parseInt(h, 16));
    if (/^[0-9a-fA-F]{3}$/.test(h)) return C(parseInt(h[0] + h[0] + h[1] + h[1] + h[2] + h[2], 16));
  }
  return fallback ? fallback.slice() : [0.45, 0.8, 1.0];
}
function towerColorHex(def, fallback) {
  const raw = def && def.color;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && isFinite(raw)) return '#' + ('000000' + (raw >>> 0).toString(16)).slice(-6);
  if (Array.isArray(raw) && raw.length >= 3) {
    const h = c => ('0' + Math.round(clamp(c, 0, 1) * 255).toString(16)).slice(-2);
    return '#' + h(raw[0]) + h(raw[1]) + h(raw[2]);
  }
  return fallback || '#e8b04a';
}
function towerDescText(def) {
  if (!def) return '';
  if (Array.isArray(def.desc)) return def.desc.join(' ');
  return def.desc ? String(def.desc) : '';
}

// Live balance & DPS telemetry store (read by Dev Panel Telemetry tab)
const Telemetry = {
  windowSec: 5.0,
  towers: {},
  waveLog: [],
  curWave: null,
  _ensure(kind) {
    if (!kind) return null;
    let e = this.towers[kind];
    if (!e) {
      e = { kind, totalDamage: 0, kills: 0, totalGoldSpent: 0, hits: [] };
      this.towers[kind] = e;
    }
    return e;
  },
  recordDamage(tower, dmg) {
    if (!tower || !tower.kind || !(dmg > 0)) return;
    const e = this._ensure(tower.kind);
    e.totalDamage += dmg;
    const now = G.t || 0;
    e.hits.push(now, dmg);
    this._prune(e, now);
  },
  recordKill(tower) {
    if (!tower || !tower.kind) return;
    this._ensure(tower.kind).kills += 1;
  },
  recordGoldSpent(kind, amount) {
    if (!kind || !(amount > 0)) return;
    this._ensure(kind).totalGoldSpent += amount;
  },
  _prune(e, now) {
    const cutoff = now - this.windowSec;
    const h = e.hits;
    let drop = 0;
    while (drop < h.length && h[drop] < cutoff) drop += 2;
    if (drop > 0) h.splice(0, drop);
  },
  getRollingDPS(kind) {
    const e = this.towers[kind];
    if (!e) return 0;
    const now = G.t || 0;
    this._prune(e, now);
    let sum = 0;
    const h = e.hits;
    for (let i = 1; i < h.length; i += 2) sum += h[i];
    return sum / this.windowSec;
  },
  getRows() {
    const seen = new Set(getTowerKeys());
    for (const k of Object.keys(this.towers)) seen.add(k);
    const out = [];
    for (const kind of seen) {
      const e = this._ensure(kind);
      const dps = this.getRollingDPS(kind);
      const eff = e.totalGoldSpent > 0 ? e.totalDamage / e.totalGoldSpent : 0;
      out.push({
        kind,
        name: (TOWER[kind] && (TOWER[kind].short || TOWER[kind].name)) || kind,
        totalDamage: e.totalDamage,
        kills: e.kills,
        totalGoldSpent: e.totalGoldSpent,
        dps,
        efficiency: eff,
      });
    }
    return out;
  },
  startWave(waveNum, levelNum) {
    this.curWave = { wave: waveNum, level: levelNum, startT: G.t || 0, goldEarned: 0, leaks: {} };
  },
  addWaveGold(amount) {
    if (this.curWave && amount > 0) this.curWave.goldEarned += amount;
  },
  recordLeak(enemyType, livesLost) {
    if (!this.curWave || !enemyType) return;
    this.curWave.leaks[enemyType] = (this.curWave.leaks[enemyType] || 0) + (livesLost || 1);
  },
  finishWave() {
    if (!this.curWave) return;
    const cw = this.curWave;
    const dur = Math.max(0, (G.t || 0) - cw.startT);
    this.waveLog.unshift({
      wave: cw.wave,
      level: cw.level,
      duration: dur,
      goldEarned: Math.round(cw.goldEarned),
      leaks: Object.assign({}, cw.leaks),
    });
    if (this.waveLog.length > 40) this.waveLog.length = 40;
    this.curWave = null;
  },
  reset() {
    this.towers = {};
    for (const k of getTowerKeys()) this._ensure(k);
    this.waveLog.length = 0;
    this.curWave = null;
  },
};
for (const _tk of getTowerKeys()) Telemetry._ensure(_tk);
window.Telemetry = Telemetry;

function modGet(k, v, fk) { return typeof ModifierSystem !== 'undefined' ? ModifierSystem.get(k, v, fk) : v; }
function modHas(k) { return typeof ModifierSystem !== 'undefined' && ModifierSystem.has(k); }
function towerRange(kind, lvl) {
  const base = towerTierVal(TOWER[kind] && TOWER[kind].range, lvl, 5.5) * (lvl >= 3 ? 1.12 : 1);
  return modGet('tower.' + kind + '.range', base, 'tower.all.range');
}
function towerDmg(kind, lvl) {
  const base = towerTierVal(TOWER[kind] && TOWER[kind].dmg, lvl, 15) * (lvl >= 3 ? 1.38 : 1);
  return modGet('tower.' + kind + '.dmg', base, 'tower.all.dmg');
}
function towerRate(kind, lvl) {
  const base = towerTierVal(TOWER[kind] && TOWER[kind].rate, lvl, 1.5) * (lvl >= 3 ? 0.86 : 1);
  return Math.max(0.15, modGet('tower.' + kind + '.rate', base, 'tower.all.rate'));
}

function blueprint(kind, lvl) {
  const pieces = [], mounts = {};
  const piece = (id, order, fn) => {
    const S = new Soup(); fn(S); if (!S.verts) return; let minY = 1e9; for (let i = 1; i < S.P.length; i += 3) minY = Math.min(minY, S.P[i]);
    for (let i = 1; i < S.P.length; i += 3) S.P[i] -= minY; pieces.push({ id, order, y: minY, soup: S });
  };
  const w = COL.wood, wd = COL.woodD, wl = COL.woodL, st = COL.stone, sdk = COL.stoneD, sl = COL.stoneL, iron = COL.iron, rng = soupRng;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const brazier = (S, x, y, z, bs) => {
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .5; S.seg([x + Math.cos(a) * bs * .42, y, z + Math.sin(a) * bs * .42], [x + Math.cos(a) * bs * .2, y + bs * .5, z + Math.sin(a) * bs * .2], .028, .028, iron, { l: L_METAL, n: 4 }); }
    S.cyl(bs * .3, bs * .22, x, y + bs * .56, z, iron, { n: 8, l: L_METAL, rt: 1.5, rough: .6 });
    S.cyl(bs * .4, .04, x, y + bs * .68, z, COL.ember, { n: 8, emis: .55, jit: 0 });
  };
  if (kind === 'archer') {
    const bH = [.25, 1.0, 1.9][lvl], H = [2.0, 2.7, 3.35][lvl], W = [.75, .85, .93][lvl], bs = [.5, .62, .8][lvl];
    piece('base', 0, S => {
      if (lvl === 0) { S.box(1.6, .25, 1.6, 0, .125, 0, sdk, { l: L_MASON }); for (const [a, b] of corners) S.box(.3, .32, .3, a * .66, .16, b * .66, sl, { l: L_MASON }); }
      else {
        S.box(1.8, .3, 1.8, 0, .15, 0, sdk, { l: L_MASON });
        S.cyl(1.02, bH - .3, 0, .3 + (bH - .3) / 2, 0, st, { n: 4, l: L_MASON, rt: .9, r: [0, PI / 4, 0] });
        S.box(1.42, .14, 1.42, 0, bH - .04, 0, sl, { l: L_MASON });
        S.box(.3, .5, .06, 0, .56, .71, COL.black, { jit: 0 });
        if (lvl === 2) { for (const [a, b] of corners) for (let q = 0; q < 3; q++) S.box(.22, .2, .22, a * (.7 - q * .025), .5 + q * .5, b * (.7 - q * .025), sl, { l: L_MASON }); for (const sg of [-1, 1]) S.box(.06, .5, .12, sg * .7, 1.1, 0, COL.black, { jit: 0 }); }
      }
    });
    piece('posts', 1, S => {
      for (const [a, b] of corners) S.seg([a * .62, bH, b * .62], [a * (W - .1), H, b * (W - .1)], .085, .075, wd, { l: L_WOOD });
      const ym = (bH + H) / 2, r = lerp(.62, W - .1, .5);
      for (let k = 0; k < 4; k++) { const [a, b] = corners[k], [c, d] = corners[(k + 1) % 4]; S.seg([a * r, ym, b * r], [c * r, ym, d * r], .05, .05, w, { l: L_WOOD, n: 4 }); }
    });
    piece('brace', 2, S => {
      for (let k = 0; k < 4; k++) { const [a, b] = corners[k], [c, d] = corners[(k + 1) % 4]; S.seg([a * .62, bH + .1, b * .62], [c * (W - .12), H - .15, d * (W - .12)], .035, .035, w, { l: L_WOOD, n: 4 }); S.seg([c * .62, bH + .1, d * .62], [a * (W - .12), H - .15, b * (W - .12)], .035, .035, wl, { l: L_WOOD, n: 4 }); }
    });
    piece('deck', 3, S => {
      S.box(W * 2 + .16, .1, W * 2 + .16, 0, H + .05, 0, w, { l: L_WOOD }); for (const sg of [-1, 1]) S.box(W * 2 + .3, .09, .1, 0, H - .04, sg * (W - .1), wd, { l: L_WOOD });
      for (const sg of [-1, 1]) S.box(.1, .09, W * 2 + .3, sg * (W - .1), H - .04, 0, wd, { l: L_WOOD });
      if (lvl >= 1) for (const [a, b] of corners) S.seg([a * (W - .1), H - .55, b * (W - .1)], [a * (W + .06), H - .02, b * (W + .06)], .04, .04, wd, { l: L_WOOD, n: 4 });
    });
    piece('rail', 4, S => {
      const y0 = H + .1;
      for (let k = 0; k < 4; k++) {
        const ang = k * HPI, cs = Math.cos(ang), sn = Math.sin(ang);
        for (let j = 0; j < 5; j++) {
          if (k === 2 && (j === 1 || j === 2)) continue;
          const u = (j - 2) * W * .42, hh = (j & 1) ? .34 : .5, x = u * cs + (W + .02) * sn, z = -u * sn + (W + .02) * cs;
          S.box(W * .4, hh, .06, x, y0 + hh / 2, z, (j & 1) ? w : wl, { l: L_WOOD, r: [0, ang, 0] });
        }
      }
      for (const [a, b] of corners) S.box(.1, .66, .1, a * (W + .02), y0 + .33, b * (W + .02), wd, { l: L_WOOD });
      if (lvl >= 1) for (const u of lvl === 2 ? [-.5, 0, .5] : [-.35, .35]) { S.cyl(.2, .04, u, y0 + .22, W + .08, lvl === 2 ? COL.ironL : COL.clothB, { n: 8, r: [HPI, 0, 0], l: lvl === 2 ? L_METAL : L_WOOD }); S.sph(.05, u, y0 + .22, W + .11, COL.ironL, { l: L_METAL, w: 5, h: 3, smooth: false }); }
      if (lvl === 2) for (const sg of [-1, 1]) S.cyl(.2, .04, sg * (W + .08), y0 + .22, .1, COL.clothR, { n: 8, r: [0, 0, HPI], l: L_WOOD });
    });
    piece('ladder', 5, S => {
      for (const sg of [-1, 1]) S.seg([sg * .17, 0, -W - .5], [sg * .17, H + .15, -W - .06], .035, .035, wd, { l: L_WOOD, n: 4 });
      for (let y = .3; y < H; y += .34) { const u = y / (H + .15); S.box(.36, .04, .05, 0, y, lerp(-W - .5, -W - .06, u), wl, { l: L_WOOD }); }
    });
    const bx = -W + .34, bz = -W + .36, by = H + .1 + (lvl === 2 ? .35 : 0);
    piece('brazier', 6, S => { if (lvl === 2) S.cyl(.2, .38, bx, H + .29, bz, sdk, { n: 6, l: L_MASON }); brazier(S, bx, by, bz, bs); });
    if (lvl >= 1) piece('flag', 7, S => { S.seg([W - .08, H + .1, -W + .08], [W - .08, H + 1.75, -W + .08], .035, .025, wd, { l: L_WOOD, n: 4 }); const T = new Soup(); clothPanel(T, { x0: 0, x1: .62, yTop: 0, len: .36, z: 0, col: COL.clothR, rng, nx: 3, ny: 2, rag: 0, sway: 1.2 }); S.merge(T, { p: [W - .06, H + 1.7, -W + .08], ao: null }); });
    mounts.flame = [bx, by + bs * .7, bz]; mounts.flameSize = bs; mounts.top = H + 1.7;
    mounts.archers = [[[.12, H + .1, .28]], [[-.3, H + .1, .42], [.42, H + .1, .1]], [[-.35, H + .1, .5], [.5, H + .1, .3], [.25, H + .1, -.4]]][lvl];
  } else if (kind === 'bombard') {
    const Rr = [1.0, 1.08, 1.15][lvl], H = [1.1, 1.5, 1.9][lvl];
    piece('plinth', 0, S => { S.cyl(Rr + .22, .26, 0, .13, 0, sdk, { n: 10, l: L_MASON }); if (lvl === 2) S.cyl(Rr + .12, .2, 0, .36, 0, st, { n: 10, l: L_MASON }); });
    piece('drum', 1, S => {
      S.cyl(Rr, H, 0, H / 2, 0, st, { n: 10, l: L_MASON, rt: .93, jit: .03 });
      for (let c = 0; c < 2 + lvl; c++) S.cyl(Rr * (1 - .05 * (.5 + c) / (2 + lvl)) + .012, .16, 0, .35 + c * (H - .5) / (1.5 + lvl), 0, mixC(sdk, sl, rng()), { n: 10, l: L_MASON });
      S.box(.34, .55, .1, 0, .3, Rr * .97, COL.black, { jit: 0 });
    });
    if (lvl >= 1) piece('butt', 2, S => { for (let k = 0; k < 4; k++) { const a = k * HPI + PI / 4; S.box(.36, H * .8, .5, Math.cos(a) * (Rr + .06), H * .36, Math.sin(a) * (Rr + .06), sdk, { l: L_MASON, r: [0, -a + HPI, 0] }); S.box(.4, .12, .56, Math.cos(a) * (Rr + .06), H * .78, Math.sin(a) * (Rr + .06), sl, { l: L_MASON, r: [0, -a + HPI, 0] }); } });
    if (lvl >= 1) piece('bands', 3, S => { for (const y of lvl === 2 ? [H * .45, H * .8] : [H * .65]) S.cyl(Rr * .965 + .02, .07, 0, y, 0, iron, { n: 10, l: L_METAL, rough: .55 }); });
    piece('deck', 4, S => { S.cyl(Rr * .93 + .14, .16, 0, H + .02, 0, sl, { n: 10, l: L_MASON }); S.cyl(Rr * .8, .06, 0, H + .12, 0, w, { n: 10, l: L_WOOD }); });
    piece('rim', 5, S => { for (let k = 0; k < 10; k++) { if (k % 5 === 0) continue; const a = (k + .5) / 10 * TAU + HPI; S.box(.46, .34, .22, Math.cos(a) * Rr * .96, H + .27, Math.sin(a) * Rr * .96, lvl === 2 && (k & 1) ? iron : mixC(sdk, sl, rng()), { l: lvl === 2 && (k & 1) ? L_METAL : L_MASON, r: [0, -a + HPI, 0] }); } });
    piece('ammo', 6, S => { for (const [x, z] of [[-.42, -.5], [-.24, -.52], [-.33, -.36]]) S.sph(.09, x, H + .22, z, mulC(iron, .8), { l: L_METAL, w: 6, h: 4, smooth: false }); S.sph(.09, -.33, H + .36, -.46, mulC(iron, .8), { l: L_METAL, w: 6, h: 4, smooth: false }); PROP.barrel(S, .45, H + .13, -.5, .75, rng); });
    const lx = -Rr * .78, lz = .2, lh = H + 1.25 + lvl * .12;
    piece('lantern', 7, S => {
      for (const sg of lvl === 2 ? [-1, 1] : [1]) {
        const x = lx * sg;
        S.seg([x, H + .1, lz], [x, lh, lz], .04, .035, iron, { l: L_METAL, n: 4 }); S.seg([x, lh, lz], [x - sg * -.0, lh, lz + .32], .03, .03, iron, { l: L_METAL, n: 4 });
        S.box(.2, .05, .2, x, lh - .08, lz + .32, iron, { l: L_METAL }); S.box(.16, .2, .16, x, lh - .22, lz + .32, COL.ember, { emis: .8, jit: 0 }); S.box(.2, .04, .2, x, lh - .34, lz + .32, iron, { l: L_METAL });
        for (const [a, b] of corners) S.box(.025, .22, .025, x + a * .09, lh - .22, lz + .32 + b * .09, iron, { l: L_METAL });
      }
    });
    mounts.flame = [lx, lh - .3, lz + .32]; mounts.flameSize = .26 + lvl * .05; mounts.flame2 = lvl === 2 ? [-lx, lh - .3, lz + .32] : null; mounts.top = H + 1.6;
    mounts.gun = [0, H + .15, .05]; mounts.gunLen = [.95, 1.12, 1.25][lvl]; mounts.gunR = [.15, .18, .215][lvl];
  } else if (kind === 'spire') {
    const H = [2.7, 3.4, 4.1][lvl], bas = COL.basalt, basL = COL.basaltL, cu = C(0x8a5a3a);
    piece('plinth', 0, S => { S.box(1.55, .22, 1.55, 0, .11, 0, basL, { l: L_ROCK }); S.box(1.18, .2, 1.18, 0, .32, 0, bas, { l: L_ROCK }); if (lvl >= 1) for (const [a, b] of corners) S.cone(.16, .5, a * .62, .5, b * .62, basL, { n: 4, l: L_ROCK }); });
    piece('shaft', 1, S => {
      S.cyl(.62, H - .42, 0, .42 + (H - .42) / 2, 0, bas, { n: 4, l: L_ROCK, rt: .52, r: [0, PI / 4, 0], jit: .03 });
      for (let k = 0; k < 4; k++) { const a = k * HPI, n = 3 + lvl; for (let j = 0; j < n; j++) { const u = (j + .7) / (n + .6), y = .42 + u * (H - .42), rr2 = lerp(.62, .32, u) * .7072 + .012; S.box(.07, .2, .02, Math.sin(a) * rr2, y, Math.cos(a) * rr2, COL.crystal, { emis: .5, jit: 0, r: [-.12, a, 0], ro: 'YXZ' }); } }
    });
    if (lvl >= 1) piece('bands', 2, S => { for (const u of lvl === 2 ? [.3, .58, .82] : [.4, .75]) S.cyl(lerp(.62, .32, u) + .03, .09, 0, .42 + u * (H - .42), 0, cu, { n: 4, l: L_METAL, r: [0, PI / 4, 0], rough: .45 }); });
    piece('claws', 3, S => { for (let k = 0; k < 4; k++) { const a = k * HPI + PI / 4, cs = Math.cos(a), sn = Math.sin(a); S.seg([cs * .22, H - .12, sn * .22], [cs * .46, H + .26, sn * .46], .06, .045, basL, { l: L_ROCK, n: 4 }); S.seg([cs * .46, H + .26, sn * .46], [cs * .26, H + .74, sn * .26], .045, .012, lvl ? cu : basL, { l: lvl ? L_METAL : L_ROCK, n: 4 }); } S.cyl(.34, .12, 0, H - .02, 0, basL, { n: 4, l: L_ROCK, r: [0, PI / 4, 0] }); });
    mounts.crystal = [0, H + .42, 0]; mounts.crystalS = [.2, .24, .29][lvl]; mounts.shards = [0, 2, 4][lvl]; mounts.rings = lvl === 2; mounts.top = H + 1.2; mounts.flame = null; mounts.lightAt = [0, H + .45, 0];
  } else if (kind === 'pikeman_garrison') {
    const W = [1.65, 1.85, 2.0][lvl], D = [1.4, 1.55, 1.68][lvl], wh = [1.3, 1.55, 1.85][lvl], tc = towerColorRGB(TOWER[kind], [.72, .78, .85]);
    piece('floor', 0, S => { S.box(W + .5, .2, D + .65, 0, .1, .08, sdk, { l: L_MASON }); S.box(.82, .12, .45, 0, .06, D / 2 + .52, st, { l: L_MASON }); });
    piece('keep', 1, S => {
      S.box(W, wh, D, 0, .2 + wh / 2, 0, st, { l: L_MASON, jit: .025 });
      for (const [a, b] of corners) S.box(.32, wh + .18, .32, a * W / 2, .2 + (wh + .18) / 2, b * D / 2, sdk, { l: L_MASON });
      S.box(.62, .92, .14, 0, .66, D / 2, COL.black, { jit: 0 });
      S.box(.78, .14, .2, 0, 1.16, D / 2 + .02, iron, { l: L_METAL, rough: .42 });
      for (const sg of [-1, 1]) S.box(.12, .96, .2, sg * .36, .68, D / 2 + .02, iron, { l: L_METAL, rough: .42 });
      S.box(.14, .45, .08, W * .3, .2 + wh * .68, D / 2 + .01, COL.black, { jit: 0 });
      S.box(.14, .45, .08, -W * .3, .2 + wh * .68, D / 2 + .01, COL.black, { jit: 0 });
    });
    piece('battlements', 2, S => {
      const y0 = .2 + wh;
      S.box(W + .24, .18, D + .24, 0, y0 + .06, 0, sl, { l: L_MASON });
      for (let k = -1; k <= 1; k++) {
        S.box(.36, .34, .22, k * W * .36, y0 + .3, D / 2 + .02, k === 0 ? sl : sdk, { l: L_MASON });
        S.box(.36, .34, .22, k * W * .36, y0 + .3, -D / 2 - .02, sdk, { l: L_MASON });
      }
      for (const sg of [-1, 1]) for (let k = -1; k <= 1; k += 2) S.box(.22, .34, .34, sg * (W / 2 + .02), y0 + .3, k * D * .32, sl, { l: L_MASON });
      if (lvl >= 1) for (const [a, b] of corners) S.box(.38, .1, .38, a * W / 2, y0 + .5, b * D / 2, iron, { l: L_METAL, rough: .38 });
    });
    piece('halberds', 3, S => {
      for (const sg of [-1, 1]) {
        const x = sg * (W / 2 + .24);
        S.box(.08, .55, .8, x, .42, .05, wd, { l: L_WOOD });
        for (const z of [-.24, 0, .24]) {
          S.seg([x, .16, z + .05], [x + sg * .05, 1.95, z + .05], .025, .022, wd, { l: L_WOOD, n: 4 });
          S.cone(.04, .26, x + sg * .055, 2.08, z + .05, COL.steel, { n: 4, l: L_METAL, rough: .3 });
          S.box(.02, .22, .12, x + sg * .06, 1.88, z + .1, COL.ironL, { l: L_METAL, rough: .3 });
        }
      }
    });
    if (lvl === 2) piece('turret', 4, S => {
      const x = -W * .28, z = -D * .24, th = 1.6;
      S.box(.88, th, .88, x, .2 + wh + th / 2, z, st, { l: L_MASON });
      S.box(1.04, .16, 1.04, x, .2 + wh + th + .06, z, iron, { l: L_METAL, rough: .4 });
      for (const [a, b] of corners) S.box(.24, .28, .24, x + a * .38, .2 + wh + th + .26, z + b * .38, sl, { l: L_MASON });
    });
    const fx = W / 2 + .18, fz = D / 2 + .46, bs = [.38, .48, .58][lvl];
    piece('fire', 5, S => { brazier(S, fx, .12, fz, bs + .08); });
    piece('flag', 6, S => {
      const x = lvl === 2 ? -W * .28 : W / 2 - .14, z = lvl === 2 ? -D * .24 : -D / 2 + .14, y0 = lvl === 2 ? .2 + wh + 1.6 : .2 + wh, y1 = y0 + 1.85;
      S.seg([x, y0, z], [x, y1, z], .04, .028, iron, { l: L_METAL, n: 4 });
      const T = new Soup(); clothPanel(T, { x0: 0, x1: .72, yTop: 0, len: .48, z: 0, col: tc, col2: COL.iron, rng, nx: 4, ny: 3, rag: .15, sway: 1.1 });
      S.merge(T, { p: [x + .03, y1 - .06, z], ao: null });
    });
    mounts.flame = [fx, .12 + (bs + .08) * .72, fz]; mounts.flameSize = bs; mounts.door = [0, 0, D / 2 + .48]; mounts.top = lvl === 2 ? 3.9 : 2.6;
  } else if (kind === 'musketeer_outpost') {
    const W = [1.6, 1.8, 1.96][lvl], D = [1.35, 1.48, 1.6][lvl], wh = [1.05, 1.25, 1.48][lvl], tc = towerColorRGB(TOWER[kind], [.85, .58, .3]);
    piece('floor', 0, S => { S.box(W + .5, .18, D + .68, 0, .09, .1, sdk, { l: L_MASON }); S.box(.74, .1, .42, 0, .05, D / 2 + .52, w, { l: L_WOOD }); });
    piece('walls', 1, S => {
      S.box(W, .48, D, 0, .42, 0, st, { l: L_MASON });
      S.box(W - .06, wh - .3, D - .06, 0, .66 + (wh - .3) / 2, 0, w, { l: L_WOOD, jit: .02 });
      for (const [a, b] of corners) S.box(.14, wh + .06, .14, a * W / 2, .18 + wh / 2, b * D / 2, wd, { l: L_WOOD });
      S.box(.52, .8, .12, 0, .58, D / 2, COL.black, { jit: 0 });
      S.box(.68, .1, .16, 0, 1.02, D / 2 + .02, wd, { l: L_WOOD });
      // Firing slits on front & sides
      for (const sg of [-1, 1]) S.box(.32, .16, .08, sg * W * .3, .18 + wh * .74, D / 2 + .01, COL.black, { jit: 0 });
      S.box(.08, .16, .5, W / 2 + .01, .18 + wh * .74, 0, COL.black, { jit: 0 });
      S.box(.08, .16, .5, -W / 2 - .01, .18 + wh * .74, 0, COL.black, { jit: 0 });
    });
    piece('sandbags', 2, S => {
      const bag = C(0x9a845e);
      for (let i = -2; i <= 2; i++) if (i !== 0) S.box(.26, .15, .2, i * .32, .25, D / 2 + .34, bag, { l: L_PLAIN, jit: .02 });
      if (lvl >= 1) for (const sg of [-1, 1]) S.box(.28, .15, .2, sg * .58, .38, D / 2 + .34, bag, { l: L_PLAIN, jit: .02 });
    });
    piece('roof', 3, S => {
      const y0 = .18 + wh, rh = [.58, .68, .76][lvl], sl2 = Math.atan2(rh, D / 2 + .24), len = Math.hypot(rh, D / 2 + .24) + .12;
      for (const sg of [-1, 1]) S.box(W + .4, .09, len, 0, y0 + rh / 2, sg * (D / 4 + .1), COL.slate, { l: L_SLATE, r: [sg * sl2, 0, 0] });
      for (const sg of [-1, 1]) { const T = [[sg * W / 2, y0, -D / 2], [sg * W / 2, y0, D / 2], [sg * W / 2, y0 + rh, 0]]; if (sg > 0) S.tri(T[0], T[2], T[1], w, L_WOOD, .95); else S.tri(T[0], T[1], T[2], w, L_WOOD, .95); }
      S.box(W + .46, .1, .14, 0, y0 + rh + .03, 0, COL.bronze, { l: L_METAL, rough: .42 });
      if (lvl === 2) S.box(W * .55, .45, .5, 0, y0 + rh + .18, 0, sdk, { l: L_MASON });
    });
    piece('props', 4, S => {
      PROP.barrel(S, -W / 2 - .26, .18, .12, .8, rng);
      if (lvl >= 1) PROP.barrel(S, -W / 2 - .26, .18, -.32, .72, rng);
      S.box(.08, .55, .08, W / 2 + .22, .42, -.18, wd, { l: L_WOOD });
      for (const z of [-.34, -.02]) { S.cyl(.026, 1.15, W / 2 + .22, .78, z, iron, { n: 6, l: L_METAL, rough: .38 }); }
    });
    const fx = W / 2 + .18, fz = D / 2 + .46, bs = [.34, .44, .54][lvl];
    piece('fire', 5, S => { brazier(S, fx, .1, fz, bs + .08); });
    piece('flag', 6, S => {
      const x = -W / 2 + .12, z = -D / 2 + .12, y0 = .2 + wh, y1 = y0 + 2.0;
      S.seg([x, y0, z], [x, y1, z], .04, .028, wd, { l: L_WOOD, n: 4 });
      const T = new Soup(); clothPanel(T, { x0: 0, x1: .68, yTop: 0, len: .42, z: 0, col: tc, col2: COL.brass, rng, nx: 4, ny: 3, rag: .1, sway: 1.1 });
      S.merge(T, { p: [x + .03, y1 - .06, z], ao: null });
    });
    mounts.flame = [fx, .1 + (bs + .08) * .72, fz]; mounts.flameSize = bs; mounts.door = [0, 0, D / 2 + .46]; mounts.top = lvl === 2 ? 3.2 : 2.35;
  } else if (kind === 'sapper_workshop') {
    const W = [1.55, 1.72, 1.88][lvl], D = [1.35, 1.48, 1.6][lvl], wh = [1.0, 1.16, 1.34][lvl], tc = towerColorRGB(TOWER[kind], [1, .39, .22]);
    piece('floor', 0, S => { S.box(W + .54, .2, D + .64, 0, .1, .06, COL.basalt, { l: L_ROCK }); S.box(.78, .12, .42, 0, .06, D / 2 + .48, sdk, { l: L_MASON }); });
    piece('forge', 1, S => {
      S.box(W, wh, D, 0, .2 + wh / 2, 0, sdk, { l: L_MASON, jit: .03 });
      for (const [a, b] of corners) S.box(.22, wh + .06, .22, a * W / 2, .2 + wh / 2, b * D / 2, iron, { l: L_METAL, rough: .5 });
      S.box(W + .16, .18, D + .16, 0, .2 + wh + .06, 0, iron, { l: L_METAL, rough: .48 });
      S.box(.54, .78, .14, 0, .59, D / 2, COL.black, { jit: 0 });
      S.box(.68, .12, .18, 0, 1.0, D / 2 + .02, COL.bronze, { l: L_METAL, rough: .42 });
      S.box(.32, .28, .08, -W * .3, .45, D / 2 + .02, COL.ember, { emis: .75, jit: 0 });
    });
    piece('chimney', 2, S => {
      const cx = -W * .3, cz = -D * .26, ch = [1.3, 1.65, 2.0][lvl];
      S.cyl(.26, ch, cx, .2 + wh + ch / 2, cz, iron, { n: 8, l: L_METAL, rt: .85, rough: .52 });
      S.cyl(.32, .12, cx, .2 + wh + ch, cz, COL.basalt, { n: 8, l: L_METAL });
      S.cyl(.2, .06, cx, .2 + wh + ch + .06, cz, COL.ember, { n: 8, emis: .8, jit: 0 });
      if (lvl >= 1) S.cyl(.18, ch * .78, W * .28, .2 + wh + ch * .39, -D * .22, iron, { n: 8, l: L_METAL, rough: .5 });
    });
    piece('kegs', 3, S => {
      const positions = lvl === 0 ? [[W / 2 + .24, .18, .22], [W / 2 + .24, .18, -.22]] : [[W / 2 + .24, .18, .24], [W / 2 + .24, .18, -.22], [W / 2 + .24, .58, .02]];
      for (const [kx, ky, kz] of positions) {
        S.cyl(.19, .36, kx, ky + .18, kz, wd, { n: 8, l: L_WOOD });
        for (const dy of [.08, .28]) S.cyl(.205, .045, kx, ky + dy, kz, tc, { n: 8, emis: .28, jit: 0 });
      }
      // Wooden blast shield frame at front corner
      S.box(.48, .66, .08, -W / 2 - .12, .52, D / 2 + .18, w, { l: L_WOOD, r: [0, .35, 0] });
    });
    const fx = -W * .3, fz = -D * .26, fy = .2 + wh + [1.3, 1.65, 2.0][lvl] + .08;
    piece('flag', 4, S => {
      const x = W / 2 - .14, z = -D / 2 + .14, y0 = .2 + wh + .1, y1 = y0 + 1.55;
      S.seg([x, y0, z], [x, y1, z], .038, .026, iron, { l: L_METAL, n: 4 });
      const T = new Soup(); clothPanel(T, { x0: 0, x1: .62, yTop: 0, len: .4, z: 0, col: tc, col2: COL.black, rng, nx: 4, ny: 3, rag: .25, sway: 1.15 });
      S.merge(T, { p: [x + .03, y1 - .06, z], ao: null });
    });
    mounts.flame = [fx, fy, fz]; mounts.flameSize = .48 + lvl * .08; mounts.door = [0, 0, D / 2 + .46]; mounts.top = fy + .4;
  } else if (kind === 'falconry_roost') {
    const Rr = [.86, .96, 1.06][lvl], H = [2.6, 3.2, 3.8][lvl], tc = towerColorRGB(TOWER[kind], [.37, .79, 1]);
    piece('plinth', 0, S => {
      S.cyl(Rr + .34, .22, 0, .11, 0, sdk, { n: 8, l: L_MASON });
      S.cyl(Rr + .14, .24, 0, .34, 0, st, { n: 8, l: L_MASON });
    });
    piece('tower', 1, S => {
      S.cyl(Rr, H - .4, 0, .46 + (H - .4) / 2, 0, st, { n: 8, l: L_MASON, rt: .86, jit: .02 });
      for (const u of lvl === 2 ? [.3, .62] : [.46]) S.cyl(lerp(Rr, Rr * .86, u) + .05, .1, 0, .46 + (H - .4) * u, 0, wd, { n: 8, l: L_WOOD });
      // Aviary arched openings around upper ring
      for (let k = 0; k < 4; k++) {
        const a = k * HPI;
        S.box(.26, .42, .09, Math.sin(a) * Rr * .88, H - .35, Math.cos(a) * Rr * .88, COL.black, { jit: 0, r: [0, a, 0] });
        S.box(.42, .07, .32, Math.sin(a) * (Rr * .88 + .16), H - .58, Math.cos(a) * (Rr * .88 + .16), wl, { l: L_WOOD, r: [0, a, 0] });
      }
      S.box(.44, .7, .12, 0, .6, Rr * .96, COL.black, { jit: 0 });
    });
    piece('perches', 2, S => {
      for (let k = 0; k < 3 + lvl; k++) {
        const a = k * TAU / (3 + lvl) + .35, cs = Math.cos(a), sn = Math.sin(a);
        S.seg([cs * Rr * .75, H - .1, sn * Rr * .75], [cs * (Rr + .68), H + .15, sn * (Rr + .68)], .045, .035, w, { l: L_WOOD, n: 5 });
        S.box(.09, .09, .09, cs * (Rr + .68), H + .18, sn * (Rr + .68), tc, { emis: .4, jit: 0 });
      }
    });
    piece('roof', 3, S => {
      S.cyl(Rr * .98 + .16, .16, 0, H + .12, 0, sl, { n: 8, l: L_MASON });
      S.cone(Rr * .98 + .26, 1.25 + lvl * .15, 0, H + .82 + lvl * .075, 0, COL.slate, { n: 8, l: L_SLATE });
      S.seg([0, H + 1.4, 0], [0, H + 2.05, 0], .035, .02, iron, { l: L_METAL, n: 5 });
      S.box(.42, .06, .06, 0, H + 1.88, 0, COL.gold, { l: L_METAL, rough: .3 });
      const T = new Soup(); clothPanel(T, { x0: 0, x1: .58, yTop: 0, len: .3, z: 0, col: tc, col2: COL.gold, rng, nx: 4, ny: 2, rag: .15, sway: 1.2 });
      S.merge(T, { p: [.03, H + 1.86, 0], ao: null });
    });
    mounts.perch = [0, H + .55, 0];
    mounts.door = [0, 0, Rr + .42];
    mounts.lightAt = [0, H - .1, Rr + .38];
    mounts.customColor = tc;
    mounts.top = H + 2.1;
    mounts.flame = null;
  } else if (kind === 'guard' || towerIsInfantry(TOWER[kind])) {
    const W = [1.5, 1.7, 1.9][lvl], D = [1.3, 1.4, 1.5][lvl], wh = [1.05, 1.25, 1.5][lvl], stoneWalls = lvl === 2;
    piece('floor', 0, S => { S.box(W + .5, .16, D + .7, 0, .08, .1, sdk, { l: L_MASON }); S.box(.7, .1, .4, 0, .05, D / 2 + .55, st, { l: L_MASON }); });
    piece('walls', 1, S => {
      const wc = stoneWalls ? st : C(0x8f8468), wlay = stoneWalls ? L_MASON : L_PLAIN;
      if (lvl === 1) S.box(W + .04, .5, D + .04, 0, .41, 0, st, { l: L_MASON });
      S.box(W, wh, D, 0, .16 + wh / 2, 0, wc, { l: wlay, jit: .03 });
      if (!stoneWalls) { for (const [a, b] of corners) S.box(.12, wh + .04, .12, a * W / 2, .16 + wh / 2, b * D / 2, wd, { l: L_WOOD }); for (const sg of [-1, 1]) { S.box(W, .1, .08, 0, .16 + wh * .55, sg * D / 2, wd, { l: L_WOOD }); S.seg([sg * W * .5, .2, D / 2 + .01], [sg * W * .22, .16 + wh, D / 2 + .01], .04, .04, wd, { l: L_WOOD, n: 4 }); } S.box(.08, .1, D, W / 2, .16 + wh * .55, 0, wd, { l: L_WOOD }); S.box(.08, .1, D, -W / 2, .16 + wh * .55, 0, wd, { l: L_WOOD }); }
      S.box(.5, .82, .12, 0, .57, D / 2, COL.black, { jit: 0 }); S.box(.66, .1, .16, 0, 1.02, D / 2 + .02, wd, { l: L_WOOD }); for (const sg of [-1, 1]) S.box(.09, .86, .16, sg * .29, .59, D / 2 + .02, wd, { l: L_WOOD });
      S.box(.24, .24, .08, W * .32, .16 + wh * .62, D / 2 + .01, COL.black, { jit: 0 }); S.box(.08, .3, .3, W / 2 + .01, .16 + wh * .6, 0, COL.black, { jit: 0 });
    });
    piece('roof', 2, S => {
      const rl = lvl === 0 ? L_THATCH : L_SLATE, rc = lvl === 0 ? COL.thatch : COL.slate, y0 = .16 + wh, rh = [.75, .85, .9][lvl], sl2 = Math.atan2(rh, D / 2 + .2), len = Math.hypot(rh, D / 2 + .2) + .12;
      for (const sg of [-1, 1]) S.box(W + .36, .09, len, 0, y0 + rh / 2 - .02, sg * (D / 4 + .1), rc, { l: rl, r: [sg * sl2, 0, 0] });
      for (const sg of [-1, 1]) { const T = [[sg * W / 2, y0, -D / 2], [sg * W / 2, y0, D / 2], [sg * W / 2, y0 + rh, 0]]; const gc = stoneWalls ? st : C(0x8f8468); if (sg > 0) S.tri(T[0], T[2], T[1], gc, stoneWalls ? L_MASON : L_PLAIN, .95); else S.tri(T[0], T[1], T[2], gc, stoneWalls ? L_MASON : L_PLAIN, .95); }
      S.box(W + .44, .1, .14, 0, y0 + rh + .02, 0, wd, { l: L_WOOD });
      S.box(.26, .5, .26, -W * .3, y0 + rh * .7 + .1, -D * .2, sdk, { l: L_MASON });
    });
    piece('rack', 3, S => { const x = -W / 2 - .28; S.box(.06, .7, .06, x, .5, -.3, wd, { l: L_WOOD }); S.box(.06, .7, .06, x, .5, .3, wd, { l: L_WOOD }); S.box(.05, .05, .7, x, .78, 0, w, { l: L_WOOD }); for (const z of [-.2, 0, .2]) { S.seg([x + .06, .12, z], [x - .04, 1.5, z], .018, .018, wl, { l: L_WOOD, n: 4 }); S.cone(.035, .14, x - .045, 1.56, z, COL.steel, { n: 4, l: L_METAL }); } if (lvl >= 1) { S.cyl(.2, .04, W / 2 + .03, .75, -.25, COL.clothB, { n: 8, r: [0, 0, HPI], l: L_WOOD }); } });
    if (lvl === 2) piece('turret', 4, S => { const x = W / 2 - .2, z = -D / 2 + .2, th = 2.7; S.box(.8, th, .8, x, th / 2 + .16, z, st, { l: L_MASON }); S.box(.94, .16, .94, x, th + .2, z, sl, { l: L_MASON }); for (const [a, b] of corners) S.box(.24, .26, .24, x + a * .35, th + .4, z + b * .35, mixC(sdk, sl, rng()), { l: L_MASON }); S.box(.1, .4, .06, x, th * .7, z + .41, COL.black, { jit: 0 }); });
    const fx = W / 2 + .12, fz = D / 2 + .5, bs = [.34, .46, .6][lvl];
    piece('fire', 5, S => { if (lvl === 0) { S.seg([fx, 0, fz], [fx, 1.05, fz], .04, .035, wd, { l: L_WOOD, n: 4 }); S.cyl(.07, .12, fx, 1.1, fz, iron, { n: 6, l: L_METAL, rt: 1.4 }); } else brazier(S, fx, .08, fz, bs + .1); });
    piece('flag', 6, S => { const x = lvl === 2 ? W / 2 - .2 : -W / 2 + .1, z = lvl === 2 ? -D / 2 + .2 : -D / 2 + .1, y0 = lvl === 2 ? 3.1 : .2, y1 = lvl === 2 ? 4.5 : 2.9; S.seg([x, y0, z], [x, y1, z], .04, .028, wd, { l: L_WOOD, n: 4 }); const T = new Soup(); clothPanel(T, { x0: 0, x1: .7, yTop: 0, len: .46, z: 0, col: towerColorRGB(TOWER[kind], COL.clothB), col2: mulC(COL.gold, .6), rng, nx: 4, ny: 3, rag: .2, sway: 1.1 }); S.merge(T, { p: [x + .03, y1 - .06, z], ao: null }); });
    mounts.flame = lvl === 0 ? [fx, 1.2, fz] : [fx, .08 + (bs + .1) * .72, fz]; mounts.flameSize = bs; mounts.door = [0, 0, D / 2 + .45]; mounts.top = lvl === 2 ? 3.4 : 2.2;
  } else {
    // Procedural fallback tower for any custom entry in REGISTRIES.towers
    const def = TOWER[kind] || {}, tc = towerColorRGB(def, [0.45, 0.8, 1.0]), tcD = mulC(tc, .55), eff = def.effect || 'orb';
    if (eff === 'acid') {
      const Rr = [.95, 1.04, 1.14][lvl], H = [1.15, 1.38, 1.62][lvl];
      piece('plinth', 0, S => {
        S.cyl(Rr + .26, .24, 0, .12, 0, sdk, { n: 8, l: L_MASON });
        S.cyl(Rr + .08, .22, 0, .35, 0, st, { n: 8, l: L_MASON });
      });
      piece('vat', 1, S => {
        S.cyl(Rr, H, 0, .38 + H / 2, 0, iron, { n: 10, l: L_METAL, rt: 1.06, rough: .5 });
        for (const u of lvl === 2 ? [.25, .58, .88] : [.35, .82]) S.cyl(Rr * (1 + .06 * u) + .04, .09, 0, .38 + H * u, 0, COL.bronze, { n: 10, l: L_METAL, rough: .42 });
        S.cyl(Rr * 1.08 + .1, .16, 0, .38 + H, 0, sdk, { n: 10, l: L_MASON });
      });
      piece('pipes', 2, S => {
        for (let k = 0; k < 2 + lvl; k++) {
          const a = k * TAU / (2 + lvl) + .4, cs = Math.cos(a), sn = Math.sin(a);
          S.seg([cs * Rr * .95, .6, sn * Rr * .95], [cs * (Rr + .32), .9, sn * (Rr + .32)], .06, .055, COL.bronze, { l: L_METAL, n: 6 });
          S.seg([cs * (Rr + .32), .9, sn * (Rr + .32)], [cs * (Rr + .2), .38 + H + .2, sn * (Rr + .2)], .055, .048, iron, { l: L_METAL, n: 6 });
          S.box(.14, .22, .05, cs * (Rr + .02), .38 + H * .5, sn * (Rr + .02), tc, { emis: .55, jit: 0, r: [0, -a + HPI, 0] });
        }
      });
      piece('rim', 3, S => {
        S.cyl(Rr * .88, .08, 0, .38 + H + .06, 0, tc, { n: 10, emis: .7, jit: 0 });
      });
      mounts.custom = [0, .38 + H + .26, 0];
      mounts.customR = Rr * .78;
      mounts.customStyle = 'acid';
      mounts.customColor = tc;
      mounts.lightAt = [0, .38 + H + .5, 0];
      mounts.top = .38 + H + 1.05;
      mounts.flame = null;
    } else if (eff === 'frost') {
      const H = [2.45, 3.05, 3.65][lvl];
      piece('plinth', 0, S => {
        S.cyl(1.18, .22, 0, .11, 0, sdk, { n: 6, l: L_MASON });
        S.cyl(.86, .24, 0, .34, 0, sl, { n: 6, l: L_MASON });
        for (let k = 0; k < 4 + lvl; k++) {
          const a = k * TAU / (4 + lvl);
          S.cone(.13, .45 + lvl * .08, Math.cos(a) * .78, .44, Math.sin(a) * .78, tc, { n: 4, emis: .32, jit: 0 });
        }
      });
      piece('obelisk', 1, S => {
        S.cyl(.52, H - .45, 0, .44 + (H - .45) / 2, 0, mixC(COL.basaltL, tcD, .45), { n: 4, l: L_ROCK, rt: .46, r: [0, PI / 4, 0], jit: .02 });
        for (let k = 0; k < 4; k++) {
          const a = k * HPI, rr2 = .38;
          S.box(.08, H * .62, .05, Math.sin(a) * rr2, .46 + H * .4, Math.cos(a) * rr2, tc, { emis: .55, jit: 0, r: [-.09, a, 0], ro: 'YXZ' });
        }
      });
      piece('collar', 2, S => {
        for (const u of lvl === 2 ? [.32, .62, .88] : [.4, .84]) {
          S.cyl(lerp(.58, .3, u) + .06, .1, 0, .44 + u * (H - .45), 0, iron, { n: 6, l: L_METAL, rough: .42 });
        }
        for (const [a, b] of corners) {
          S.seg([a * .42, H - .25, b * .42], [a * .28, H + .38, b * .28], .055, .016, tc, { n: 4, emis: .45, jit: 0 });
        }
      });
      mounts.custom = [0, H + .46, 0];
      mounts.customR = [.22, .26, .3][lvl];
      mounts.customStyle = 'frost';
      mounts.customColor = tc;
      mounts.shards = 3 + lvl;
      mounts.lightAt = [0, H + .5, 0];
      mounts.top = H + 1.25;
      mounts.flame = null;
    } else {
      const H = [1.85, 2.35, 2.85][lvl], Rr = [.86, .95, 1.04][lvl];
      piece('base', 0, S => {
        S.box(Rr * 2 + .22, .24, Rr * 2 + .22, 0, .12, 0, sdk, { l: L_MASON });
        S.cyl(Rr, .28, 0, .38, 0, st, { n: 8, l: L_MASON, rt: .92 });
      });
      piece('body', 1, S => {
        S.cyl(Rr * .76, H - .4, 0, .5 + (H - .4) / 2, 0, st, { n: 8, l: L_MASON, rt: .86 });
        S.cyl(Rr * .82, .12, 0, .5 + (H - .4) * .55, 0, tc, { n: 8, emis: .45, jit: 0 });
        S.cyl(Rr * .88, .16, 0, H + .08, 0, sl, { n: 8, l: L_MASON });
      });
      piece('struts', 2, S => {
        for (const [a, b] of corners) {
          S.seg([a * Rr * .65, .45, b * Rr * .65], [a * Rr * .58, H + .62, b * Rr * .58], .06, .045, iron, { l: L_METAL, n: 4 });
          S.box(.14, .18, .14, a * Rr * .58, H + .65, b * Rr * .58, tcD, { l: L_METAL });
        }
      });
      mounts.custom = [0, H + .58, 0];
      mounts.customR = [.24, .28, .32][lvl];
      mounts.customStyle = 'orb';
      mounts.customColor = tc;
      mounts.shards = 2 + lvl;
      mounts.lightAt = [0, H + .62, 0];
      mounts.top = H + 1.25;
      mounts.flame = null;
    }
  }
  pieces.sort((a, b) => a.order - b.order);
  return { pieces, mounts };
}

function scaffoldGeo(w, h) {
  const S = new Soup(), c = mulC(COL.woodL, .9), c2 = COL.wood;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.seg([a * w, 0, b * w], [a * w, h, b * w], .04, .035, c, { l: L_WOOD, n: 4 });
  for (let y = .9; y < h; y += 1.05) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = q[k], [cc, d] = q[(k + 1) % 4]; S.seg([a * w, y, b * w], [cc * w, y, d * w], .03, .03, c2, { l: L_WOOD, n: 4 }); if (k & 1) S.seg([a * w, y - .9, b * w], [cc * w, y, d * w], .022, .022, c, { l: L_WOOD, n: 3 }); }
  S.box(w * 1.2, .05, .34, 0, Math.min(h - .2, 1.95), w + .12, c2, { l: L_WOOD }); S.box(.34, .05, w * 1.2, -w - .12, Math.min(h - .25, .95), 0, c, { l: L_WOOD });
  return S.build();
}

let TOWER_STUN = false;
function findTarget(x, z, range, air, ground, minRange = 0) {
  if (G.phase !== 'play' || TOWER_STUN) return null;
  let best = null, bp = -1; const r2 = range * range, m2 = minRange * minRange;
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || !m.vis || m.burrowed) continue; if (m.fly ? !air : !ground) continue;
    const d = dist2(x, z, m.x, m.z); if (d > r2 || d < m2) continue;
    const sc = m.prog + (m.fly ? 2 : 0) + (m.def.boss ? -.0 : 0); if (sc > bp) { bp = sc; best = m; }
  }
  return best;
}
function aimPoint(m, dt, out) {
  if (m.fly) { out.x = m.x + m.vx * dt; out.y = m.y; out.z = m.z + m.vz * dt; return out; }
  const B = G.B, adv = m.blocked ? 0 : m.spdNow * dt, s2 = Math.min(B.L - .1, m.s + adv);
  pathAt(B, s2, out); out.x += -out.tz * m.lat; out.z += out.tx * m.lat; out.y += m.hitH; return out;
}

const _tv = new THREE.Vector3(), _tq = new THREE.Quaternion(), _tm = new THREE.Matrix4(), _tz = new THREE.Vector3(0, 0, 1), _ts = new THREE.Vector3(1, 1, 1), _ap = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

class Tower {
  constructor(pad, kind, idx) {
    this.pad = pad; this.kind = kind; this.idx = idx; this.lvl = 0; this.def = TOWER[kind];
    this.x = pad.x; this.y = pad.y; this.z = pad.z; this.yaw = pad.face; this.cs = Math.cos(this.yaw); this.sn = Math.sin(this.yaw);
    this.spent = towerCostAt(this.def, 0); this.state = 'build'; this.bt = 0; this.cool = rr(.2, .8); this.kills = 0; this.dealt = 0; this.alive = true; this.recent = 0;
    this.group = new THREE.Group(); this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.yaw; R.scene.add(this.group);
    this.pieces = []; this.staticMesh = null; this.scaf = null; this.flame = null; this.flame2 = null; this.archers = []; this.men = []; this.respawn = 0;
    this.em = { x: this.x, y: this.y + 3, z: this.z, r: 1, g: .56, b: .26, I: 0, range: 13, on: 0, alive: true, seed: rnd() * 50, spot: kind !== 'spire' && !this.def.effect, dx: this.sn, dz: this.cs, fl: 1, _spot: 0 };
    LT.emitters[idx] = this.em; pad.tower = this;
    this.gunYaw = 0; this.recoil = 0; this.charge = 0; this.spin = rnd() * 6; this.hover = 0; this.appear = 0; this.stun = 0; this.disabledUntil = 0; this.fireSlowUntil = 0; this.fireSlowMul = 0;
    this.begin();
  }
  get range() { return towerRange(this.kind, this.lvl); }
  w(l, out) { out.x = this.x + l[0] * this.cs + l[2] * this.sn; out.y = this.y + l[1]; out.z = this.z - l[0] * this.sn + l[2] * this.cs; return out; }
  begin() {
    const bp = blueprint(this.kind, this.lvl); this.bp = bp; this.mounts = bp.mounts; this.bt = 0; this.state = this.lvl ? 'upgrade' : 'build';
    this.clearModel(true);
    const n = bp.pieces.length, gap = Math.min(.2, 1.45 / n);
    bp.pieces.forEach((p, i) => {
      const mesh = new THREE.Mesh(p.soup.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; mesh.position.y = p.y + 2.4;
      this.group.add(mesh); this.pieces.push({ mesh, y: p.y, t0: .32 + i * gap, landed: false, soup: p.soup });
    });
    this.tEnd = .32 + n * gap + .3;
    this.scaf = new THREE.Mesh(scaffoldGeo(1.25, Math.min(4.4, bp.mounts.top + .3)), MAT.world); this.scaf.castShadow = true; this.scaf.scale.set(1, .01, 1); this.group.add(this.scaf);
    fxDust(this.x, this.y + .1, this.z, 7, 1.0, { speed: 1.6 });
    sfx('hammer', this.x, this.z, .8, .3);
  }
  clearModel(keepLights) {
    for (const p of this.pieces) { this.group.remove(p.mesh); p.mesh.geometry.dispose(); } this.pieces.length = 0;
    for (const k of ['staticMesh', 'scaf', 'carriage', 'crystal']) if (this[k]) { this.group.remove(this[k]); this[k].traverse(o => { if (o.geometry) o.geometry.dispose(); }); this[k] = null; }
    this.barrel = null; this.shards = null; this.ringG = null;
    removeFlame(this.flame); removeFlame(this.flame2); this.flame = this.flame2 = null; this.em.on = keepLights ? this.em.on * .4 : 0;
    this.archers.length = 0;
  }
  finish() {
    const M = new Soup(); for (const p of this.pieces) M.merge(p.soup, { p: [0, p.y, 0], ao: [0, 1.0, .72] });
    for (const p of this.pieces) { this.group.remove(p.mesh); p.mesh.geometry.dispose(); } this.pieces.length = 0;
    const geoM = M.build();
    this.staticMesh = new THREE.Mesh(geoM, MAT.world); this.staticMesh.castShadow = this.staticMesh.receiveShadow = true;
    this.staticMesh.userData.styleRole = 'tower_wall';
    if (geoM.attributes && geoM.attributes.color) this.staticMesh.userData.cwBaseColor = geoM.attributes.color.array.slice();
    this.group.add(this.staticMesh);
    if (this.scaf) { this.group.remove(this.scaf); this.scaf.geometry.dispose(); this.scaf = null; }
    const mt = this.mounts, lvl = this.lvl, d = this.def;
    if (mt.flame) { const p = this.w(mt.flame, {}); this.flame = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0, layers: mt.flameSize > .7 ? 2 : 1, glow: 1 }); this.em.x = p.x; this.em.y = p.y + .25; this.em.z = p.z; this.em.r = 1; this.em.g = .56; this.em.b = .26; }
    if (mt.flame2) { const p = this.w(mt.flame2, {}); this.flame2 = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0 }); }
    if (mt.lightAt) { const p = this.w(mt.lightAt, {}), lc = mt.customColor || [.45, .72, 1]; this.em.x = p.x; this.em.y = p.y; this.em.z = p.z; this.em.r = lc[0]; this.em.g = lc[1]; this.em.b = lc[2]; }
    this.em.I = towerTierVal(d.light, lvl, 24); this.em.range = this.kind === 'archer' ? 12 : 10.5;
    if (this.kind === 'archer') mt.archers.forEach((a, i) => this.archers.push({ l: a, yaw: this.yaw, draw: 0, cool: .4 + i * .3, e: { scale: .82, ph: 0, mv: 0, atk: -1, bow: true, draw: 0, pitch: 0, tint: [1, .9, .7], x: 0, y: 0, z: 0, yaw: 0, flash: 0 } }));
    else if (this.kind === 'bombard') this.makeGun();
    else if (this.kind === 'spire') this.makeCrystal();
    else if (this.kind === 'guard' || towerIsInfantry(d)) { this.respawn = .2; }
    else if (towerIsTrap(d)) { if (typeof TrapSystem !== 'undefined') TrapSystem.attachToTower(this); }
    else this.makeCustomCore();
    if (typeof applyArtStyleToObject === 'function') applyArtStyleToObject(this.group);
    this.state = 'active'; this.appear = 0;
    fxDust(this.x, this.y + .2, this.z, 10, 1.3, { speed: 2.2 });
    sfx('buildDone', this.x, this.z, 1);
    if (this.flame) fxEmbers(this.flame.x, this.flame.y, this.flame.z, 10, .2);
  }
  makeGun() {
    const mt = this.mounts, L = mt.gunLen, r = mt.gunR, S = new Soup(), br = this.lvl === 2 ? COL.iron : COL.bronze;
    S.cyl(.42, .12, 0, .06, 0, COL.woodD, { n: 8, l: L_WOOD }); for (const sg of [-1, 1]) { S.box(.09, .34, .62, sg * (r + .07), .26, 0, COL.wood, { l: L_WOOD }); S.cyl(.17, .07, sg * (r + .16), .17, -.12, COL.woodD, { n: 8, r: [0, 0, HPI], l: L_WOOD }); }
    const gC = S.build();
    this.carriage = new THREE.Mesh(gC, MAT.world); this.carriage.castShadow = this.carriage.receiveShadow = true; this.carriage.position.set(mt.gun[0], mt.gun[1], mt.gun[2]);
    this.carriage.userData.styleRole = 'tower_wall';
    if (gC.attributes && gC.attributes.color) this.carriage.userData.cwBaseColor = gC.attributes.color.array.slice();
    this.group.add(this.carriage);
    const Bq = new Soup(), o = () => ({ n: 8, l: L_METAL, r: [HPI, 0, 0], rough: .42 });
    Bq.cyl(r, L, 0, 0, L / 2 - .28, br, Object.assign(o(), { rt: .8 })); Bq.cyl(r * 1.16, .12, 0, 0, L - .3, br, o()); Bq.cyl(r * .62, .03, 0, 0, L - .235, COL.black, Object.assign(o(), { jit: 0 }));
    for (const z of [-.2, L * .25, L * .55]) Bq.cyl(r * 1.1 - z * .03, .07, 0, 0, z, mulC(br, .8), o());
    Bq.sph(r * .9, 0, 0, -.3, br, { l: L_METAL, w: 6, h: 4, smooth: false, rough: .42 }); Bq.sph(r * .32, 0, 0, -.3 - r * .9, mulC(br, .8), { l: L_METAL, w: 5, h: 3, smooth: false });
    const gB = Bq.build();
    this.barrel = new THREE.Mesh(gB, MAT.world); this.barrel.castShadow = this.barrel.receiveShadow = true; this.barrel.position.set(0, .4, 0); this.barrel.rotation.x = -.42;
    this.barrel.userData.styleRole = 'tower_accent';
    if (gB.attributes && gB.attributes.color) this.barrel.userData.cwBaseColor = gB.attributes.color.array.slice();
    this.carriage.add(this.barrel);
    this.gunYaw = this.yaw;
  }
  makeCrystal() {
    const mt = this.mounts, mk = (sx, sy) => { const S = new Soup(); S.add(gOct(), { s: [sx, sy, sx], c: [1, 1, 1], jit: 0, cf: v => .55 + .45 * smooth(-sy, sy, v.y) + (v.x > 0 ? .12 : 0) }); return S.build(); };
    this.cmat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(.3, .6, 1) });
    this.crystal = new THREE.Group(); this.crystal.position.set(mt.crystal[0], mt.crystal[1], mt.crystal[2]);
    const c = new THREE.Mesh(mk(mt.crystalS, mt.crystalS * 1.9), this.cmat); c.castShadow = true; c.userData.styleRole = 'emissive_light'; this.crystal.add(c); this.core = c;
    this.shards = [];
    for (let i = 0; i < mt.shards; i++) { const s = new THREE.Mesh(mk(.07, .16), this.cmat); s.userData.styleRole = 'emissive_light'; this.crystal.add(s); this.shards.push(s); }
    if (mt.rings) { const S = new Soup(); for (let k = 0; k < 7; k++) { if (k === 3) continue; const a = k / 7 * TAU; S.box(.5, .16, .2, Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0, COL.basaltL, { l: L_ROCK, r: [0, -a + HPI, 0] }); } const gR = S.build(); this.ringG = new THREE.Mesh(gR, MAT.world); this.ringG.castShadow = true; this.ringG.position.y = -1.25; this.ringG.userData.styleRole = 'tower_accent'; if (gR.attributes && gR.attributes.color) this.ringG.userData.cwBaseColor = gR.attributes.color.array.slice(); this.crystal.add(this.ringG); }
    this.group.add(this.crystal);
  }
  makeCustomCore() {
    const mt = this.mounts, tc = mt.customColor || towerColorRGB(this.def, [0.45, 0.8, 1.0]), r = mt.customR || .24, style = mt.customStyle || 'orb';
    const pos = mt.custom || [0, (mt.top || 2.2) - .5, 0];
    const mkOct = (sx, sy) => { const S = new Soup(); S.add(gOct(), { s: [sx, sy, sx], c: [1, 1, 1], jit: 0, cf: v => .62 + .38 * smooth(-sy, sy, v.y) }); return S.build(); };
    this.cmat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(tc[0], tc[1], tc[2]) });
    this.crystal = new THREE.Group();
    this.crystal.position.set(pos[0], pos[1], pos[2]);
    const c = new THREE.Mesh(style === 'acid' ? new THREE.SphereGeometry(r * .38, 10, 8) : mkOct(r, r * (style === 'frost' ? 1.95 : 1.25)), this.cmat);
    c.castShadow = true;
    c.userData.styleRole = 'emissive_light';
    this.crystal.add(c);
    this.core = c;
    this.shards = [];
    const nSh = mt.shards || (style === 'acid' ? 3 : 2);
    for (let i = 0; i < nSh; i++) {
      const geo = style === 'acid' ? new THREE.SphereGeometry(.09 + (i % 2) * .04, 8, 6) : mkOct(.068, .15);
      const s = new THREE.Mesh(geo, this.cmat);
      s.userData.styleRole = 'emissive_light';
      this.crystal.add(s);
      this.shards.push(s);
    }
    this.group.add(this.crystal);
  }
  upgrade() { const maxLvl = modHas('tower.maxLevel') ? 3 : 2; if (this.lvl >= maxLvl || this.state !== 'active') return false; this.lvl++; this.spent += towerCostAt(this.def, this.lvl); for (const m of this.men) m.lvlUp = true; if (towerIsTrap(this.def) && typeof TrapSystem !== 'undefined') TrapSystem.onUpgrade(this); this.begin(); return true; }
  sell() {
    this.alive = false; this.em.alive = false; this.em.on = 0; LT.emitters[this.idx] = null; this.pad.tower = null;
    if (towerIsTrap(this.def) && typeof TrapSystem !== 'undefined') TrapSystem.removeForTower(this);
    for (let i = 0; i < 14; i++) { _tm.compose(_tv.set(this.x + rr(-.7, .7), this.y + rr(.3, 2.4), this.z + rr(-.7, .7)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(1, 1, 1)); addDebris(this.kind === 'archer' || this.kind === 'guard' || this.kind === 'musketeer_outpost' ? KIT.plank : KIT.rubble, _tm, null, rr(-2, 2), rr(1, 4), rr(-2, 2), rr(3, 9), rr(2, 3.5)); }
    fxDust(this.x, this.y + .4, this.z, 16, 1.6, { speed: 2.6 }); sfx('sell', this.x, this.z, 1);
    for (const m of this.men) m.leave = true;
    this.clearModel(false); R.scene.remove(this.group);
  }
  update(dt) {
    const d = this.def, lvl = this.lvl; this.recent = Math.max(0, this.recent - dt * .25);
    if (this.state !== 'active') {
      this.bt += dt; const bt = this.bt;
      if (this.scaf) this.scaf.scale.y = bt < this.tEnd - .25 ? easeOutBack(bt / .3) : Math.max(.01, 1 - (bt - (this.tEnd - .25)) / .25);
      for (const p of this.pieces) {
        const u = (bt - p.t0) / .24;
        if (u < 0) continue; p.mesh.visible = true;
        if (u < 1) p.mesh.position.y = p.y + (1 - u * u) * 2.2;
        else { p.mesh.position.y = p.y; const sq = clamp((u - 1) / .5, 0, 1); p.mesh.scale.y = 1 - .1 * Math.sin(sq * PI) * (1 - sq);
          if (!p.landed) { p.landed = true; fxDust(this.x + rr(-.5, .5), this.y + p.y + .1, this.z + rr(-.5, .5), 3, .55, { speed: 1.2, a: .4 }); sfx('hammer', this.x, this.z, .7, rnd()); } }
      }
      this.em.on = damp(this.em.on, 0, 4, dt);
      if (bt >= this.tEnd) this.finish();
      return;
    }
    this.appear = Math.min(1, this.appear + dt * 2.2);
    const cryoRem = Math.max(0, (this.disabledUntil || 0) - G.t);
    if (this.disabledUntil && cryoRem <= 0) this.disabledUntil = 0;
    TOWER_STUN = this.stun > 0 || cryoRem > 0;
    if (this.stun > 0) { this.stun -= dt; const k = Math.min(1, this.stun * 2); FX.add.push(this.x, this.y + 1.7, this.z, 4.2, 5.6, 0, 0, .2, .5, 1.2, .3 * k, 2, 0, 0, 0); if (rnd() < dt * 5) { const a = rnd() * TAU, h = rr(.6, 3); fxBolt([this.x + Math.cos(a) * .8, this.y + h, this.z + Math.sin(a) * .8], [this.x + Math.cos(a + 1.2) * .8, this.y + h + rr(-.5, .5), this.z + Math.sin(a + 1.2) * .8], .12, [.5, .85, 1.5], .03); } if (rnd() < dt * 18) fxPart(this.x + rr(-.7, .7), this.y + rr(.4, 3.2), this.z + rr(-.7, .7), 0, rr(-.5, .1), 0, rr(.4, .9), rr(.05, .08), .6, 1.1, 2.0, { drag: .5 }); }
    if (cryoRem > 0) {
      const k = Math.min(1, cryoRem * 1.4);
      FX.add.push(this.x, this.y + 1.85, this.z, 4.6, 5.8, 0, 0, .25, 1.4, 2.4, .34 * k, 2, 0, 0, 0);
      if (rnd() < dt * 20) fxPart(this.x + rr(-.85, .85), this.y + rr(.35, 3.4), this.z + rr(-.85, .85), rr(-.15, .15), rr(-.65, .05), rr(-.15, .15), rr(.45, .95), rr(.055, .1), .42, 1.75, 2.8, { drag: .7 });
      if (rnd() < dt * 3.5) { const a = rnd() * TAU, h = rr(.7, 2.8); fxBolt([this.x + Math.cos(a) * .85, this.y + h, this.z + Math.sin(a) * .85], [this.x + Math.cos(a + 1.0) * .85, this.y + h + rr(-.4, .4), this.z + Math.sin(a + 1.0) * .85], .14, [.42, 1.6, 2.6], .03); }
    }
    const staticRem = Math.max(0, (this.fireSlowUntil || 0) - G.t);
    if (this.fireSlowUntil && staticRem <= 0) { this.fireSlowUntil = 0; this.fireSlowMul = 0; }
    this._rateSlowMul = staticRem > 0 ? (1 / Math.max(0.25, 1 - (this.fireSlowMul || 0.25))) : 1;
    if (staticRem > 0 && rnd() < dt * 8) {
      const a = rnd() * TAU;
      fxBolt([this.x + Math.cos(a) * .7, this.y + rr(.9, 2.5), this.z + Math.sin(a) * .7], [this.x + Math.cos(a + .9) * .75, this.y + rr(.9, 2.5), this.z + Math.sin(a + .9) * .75], .09, [.5, 1.5, 2.2], .028);
    }
    this.em.on = damp(this.em.on, TOWER_STUN ? .12 : 1, TOWER_STUN ? 8 : 3, dt);
    if (this.flame) this.flame.on = this.em.on; if (this.flame2) this.flame2.on = this.em.on;
    this.cool -= dt;
    if (this.kind === 'archer') this.updArcher(dt, d, lvl);
    else if (this.kind === 'bombard') this.updBombard(dt, d, lvl);
    else if (this.kind === 'spire') this.updSpire(dt, d, lvl);
    else if (this.kind === 'guard' || towerIsInfantry(d)) this.updGuard(dt, d, lvl);
    else if (towerIsTrap(d)) { if (typeof TrapSystem !== 'undefined') TrapSystem.updateTower(this, dt); }
    else this.updCustom(dt, d, lvl);
    TOWER_STUN = false;
  }
  updArcher(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, towerRange('archer', lvl), true, true);
    const dmg = towerDmg('archer', lvl), rate = towerRate('archer', lvl) * (this._rateSlowMul || 1);
    for (const a of this.archers) {
      const p = this.w(a.l, _ap), e = a.e; e.x = p.x; e.y = p.y - (1 - easeOut(this.appear)) * .5; e.z = p.z; e.scale = .82 * (.3 + .7 * this.appear);
      a.cool -= dt;
      if (tgt) {
        const T = clamp(Math.hypot(tgt.x - p.x, tgt.z - p.z) / 14, .22, .62), q = aimPoint(tgt, T, _ap2);
        a.yaw = angDamp(a.yaw, Math.atan2(q.x - p.x, q.z - p.z), 12, dt);
        e.pitch = clamp(Math.atan2(q.y - (p.y + 1), Math.hypot(q.x - p.x, q.z - p.z)) * .7 + .2, -.5, .6);
        a.draw = a.cool < .34 ? Math.min(1, a.draw + dt * 3.6) : Math.max(0, a.draw - dt * 6);
        if (a.cool <= 0 && a.draw > .95) {
          a.cool = rate * rr(.9, 1.12); a.draw = 0;
          const crit = modHas('tower.archer.crit') && rnd() < 0.22;
          shootArrow(p.x + Math.sin(a.yaw) * .3, p.y + 1.0, p.z + Math.cos(a.yaw) * .3, tgt, crit ? dmg * 2 : dmg, this, crit);
          sfx('bow', p.x, p.z, .6, rnd());
        }
      } else { a.draw = Math.max(0, a.draw - dt * 3); a.yaw = angDamp(a.yaw, this.yaw + Math.sin(G.t * .5 + a.l[0] * 3) * .5, 2, dt); e.pitch = damp(e.pitch, 0, 4, dt); if (a.cool < .3) a.cool = .3; }
      e.yaw = a.yaw; e.draw = a.draw;
      rigHuman(KIT.foot, SPEC.foot, e);
    }
  }
  updBombard(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, towerRange('bombard', lvl), false, true, d.minRange);
    const dmg = towerDmg('bombard', lvl), rate = towerRate('bombard', lvl) * (this._rateSlowMul || 1), splash = modGet('tower.bombard.splash', d.splash[lvl], 'tower.all.splash');
    this.recoil = Math.max(0, this.recoil - dt * 1.6);
    let aligned = false;
    if (tgt) {
      const dist = Math.hypot(tgt.x - this.x, tgt.z - this.z), T = clamp(dist / 7.2, .75, 1.45), q = aimPoint(tgt, T, _ap2);
      const want = Math.atan2(q.x - this.x, q.z - this.z); this.gunYaw = angDamp(this.gunYaw, want, 5, dt); aligned = Math.abs(angDiff(this.gunYaw, want)) < .12;
      if (aligned && this.cool <= 0) {
        this.cool = rate * rr(.95, 1.08); this.recoil = 1;
        this.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, this.mounts.gunLen - .2).applyMatrix4(this.barrel.matrixWorld);
        const gy = G.B.heightAt(q.x, q.z);
        G.shells.push({ x0: mz.x, y0: mz.y, z0: mz.z, tx: q.x, ty: Math.max(gy, q.y - tgt.hitH) + .05, tz: q.z, t: 0, T, dmg, splash, tower: this, x: mz.x, y: mz.y, z: mz.z, sm: 0, arc: 1.5 + dist * .2 });
        const dx = Math.sin(this.gunYaw), dz = Math.cos(this.gunYaw);
        lightFlash(mz.x, mz.y + .2, mz.z, 0xffc880, 420, .16, 15);
        fxTimed(5, mz.x + dx * .2, mz.y + .1, mz.z + dz * .2, 1.9, 1.9, 4, 3, 1.6, 1, .1); fxTimed(3, mz.x + dx * .3, mz.y + .12, mz.z + dz * .3, .9, .9, 4, 3.2, 2.2, 1, .2, { grow: .8 });
        for (let i = 0; i < 6; i++) fxSmoke(mz.x + dx * .3, mz.y + .1, mz.z + dz * .3, dx * rr(1, 3.4) + rr(-.5, .5), rr(.3, 1.2), dz * rr(1, 3.4) + rr(-.5, .5), rr(1.2, 2.4), rr(.35, .6), .9, .3, .29, .28, .5, { drag: 2.2, rise: .2 });
        fxSparks(mz.x + dx * .2, mz.y, mz.z + dz * .2, 8, 5, 3, 1.8, .6, { lo: 0, hi: .6 });
        sfx('cannon', this.x, this.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .12);
      }
    } else this.gunYaw = angDamp(this.gunYaw, this.yaw + Math.sin(G.t * .3 + this.idx) * .7, 1.2, dt);
    this.carriage.rotation.y = this.gunYaw - this.yaw;
    const k = this.recoil; this.barrel.position.z = -.3 * k * k; this.barrel.rotation.x = -.42 - .1 * k * k;
    if (this.cool > 0 && this.cool < 1.2 && rnd() < dt * 5) { this.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, this.mounts.gunLen - .2).applyMatrix4(this.barrel.matrixWorld); fxSmoke(mz.x, mz.y, mz.z, rr(-.1, .1), rr(.3, .6), rr(-.1, .1), 1.2, .18, .35, .3, .3, .3, .22, { drag: 1 }); }
  }
  updSpire(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, towerRange('spire', lvl), true, true);
    const rate = towerRate('spire', lvl) * (this._rateSlowMul || 1);
    const was = this.charge;
    this.charge = tgt ? Math.min(1, this.charge + dt / rate) : Math.max(0, this.charge - dt * .25);
    if (was < .68 && this.charge >= .68 && tgt) sfx('charge', this.x, this.z, .5);
    const c = this.charge, pulse = .85 + .15 * Math.sin(G.t * (6 + c * 20));
    this.spin += dt * (.8 + c * 5); this.core.rotation.y = this.spin; this.core.position.y = Math.sin(G.t * 1.6 + this.idx) * .05;
    this.shards.forEach((s, i) => { const a = this.spin * .7 + i * TAU / this.shards.length; s.position.set(Math.cos(a) * .58, Math.sin(a * 1.3) * .14 - .05, Math.sin(a) * .58); s.rotation.y = -a * 2; });
    if (this.ringG) this.ringG.rotation.y = -this.spin * .25;
    const k = (.9 + 4.5 * c * c) * pulse * this.appear; this.cmat.color.setRGB(.28 * k, .62 * k, 1.15 * k);
    this.em.I = (d.light[lvl] + 70 * c * c) * pulse;
    const cp = this.w(this.mounts.crystal, _ap);
    FX.add.push(cp.x, cp.y, cp.z, 1.5 + c, 1.5 + c, 0, 0, .25, .55, 1.0, (.1 + .22 * c) * pulse, 2, 0, 0, 0);
    if (c > .5 && rnd() < dt * 14 * c) { const a = rnd() * TAU; fxBolt([cp.x, cp.y, cp.z], [cp.x + Math.cos(a) * .7, cp.y + rr(-.5, .5), cp.z + Math.sin(a) * .7], .1, [.45, .7, 1.4], .035); }
    if (c >= 1 && tgt) {
      this.charge = 0; let from = [cp.x, cp.y, cp.z], cur = tgt, dmg = towerDmg('spire', lvl); const hit = [];
      const jumps = Math.max(1, Math.round(modGet('tower.spire.jumps', d.jumps[lvl])));
      const slowF = clamp(modGet('tower.spire.slow', d.slow[lvl]), 0, 0.85);
      const slowT = modGet('tower.spire.slowT', d.slowT[lvl]);
      let lastHit = tgt;
      for (let j = 0; j < jumps && cur; j++) {
        hit.push(cur); lastHit = cur; const to = [cur.x, cur.y + cur.hitH, cur.z];
        fxBolt(from, to, .26 - j * .015, [.5, .78, 1.6], .1 - j * .008);
        fxSparks(to[0], to[1], to[2], 5, 3.5, 1.2, 2, 4, { grav: 3, size: .06 }); fxTimed(2, to[0], to[1], to[2], 1.6, 1.6, .5, .9, 2, .7, .16);
        const cx = cur.x, cz = cur.z; slowMonster(cur, slowF, slowT); hitMonster(cur, dmg, 'bolt', 0, 0, this);
        dmg *= .86; from = to; let nb = null, nd = 3.0 * 3.0;
        for (const m of G.mons) { if (m.dead || m.hp <= 0 || !m.vis || m.burrowed || hit.includes(m)) continue; const dd = dist2(cx, cz, m.x, m.z); if (dd < nd) { nd = dd; nb = m; } }
        cur = nb;
      }
      if (modHas('tower.spire.shockNova') && lastHit) {
        const sx = lastHit.x, sy = lastHit.y + 0.12, sz = lastHit.z, sr = 2.4;
        fxTimed(4, sx, sy, sz, sr * 2, sr * 2, .5, 1.1, 2.2, .75, .38, { ground: true });
        for (const m of G.mons) if (!m.dead && m.hp > 0 && m.vis && dist2(sx, sz, m.x, m.z) < sr * sr) { slowMonster(m, slowF * 0.7, slowT * 0.7); hitMonster(m, towerDmg('spire', lvl) * 0.45, 'bolt', 0, 0, this); }
      }
      lightFlash(tgt.x, tgt.y + 1.2, tgt.z, 0x9fd0ff, 520, .22, 16); lightFlash(cp.x, cp.y, cp.z, 0x9fd0ff, 300, .18, 12);
      sfx('zap', this.x, this.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .08);
    }
  }
  updGuard(dt, d, lvl) {
    for (let i = this.men.length - 1; i >= 0; i--) if (this.men[i].gone) this.men.splice(i, 1);
    if (TOWER_STUN) return;
    const cap = towerTierVal(d.n, lvl, 2);
    if (this.men.length < cap) { this.respawn -= dt; if (this.respawn <= 0) { const baseResp = this.men.length === 0 && G.t < 4 ? .5 : towerRate(this.kind, lvl); this.respawn = Math.max(0.5, modGet('tower.infantry.respawn', baseResp)); spawnFootman(this); } }
  }
  updCustom(dt, d, lvl) {
    const tc = (this.mounts && this.mounts.customColor) || towerColorRGB(d, [0.45, 0.8, 1.0]);
    const style = (this.mounts && this.mounts.customStyle) || d.effect || 'orb';
    const range = towerRange(this.kind, lvl), dmg = towerDmg(this.kind, lvl), rate = towerRate(this.kind, lvl) * (this._rateSlowMul || 1);
    const air = canTowerTargetAir(this.kind, d), ground = d.ground !== false, minR = d.minRange || 0;
    const tgt = findTarget(this.x, this.z, range, air, ground, minR);
    this.charge = tgt ? Math.min(1, this.charge + dt / rate) : Math.max(0, this.charge - dt * .35);
    const c = this.charge, pulse = .85 + .15 * Math.sin(G.t * (5 + c * 14));
    this.spin += dt * (.9 + c * 4.2);
    if (this.core) {
      if (style === 'acid') {
        const sc = (.82 + .38 * Math.abs(Math.sin(G.t * 3.2 + this.idx))) * this.appear;
        this.core.scale.set(sc, sc * .85, sc);
        this.core.position.y = Math.sin(G.t * 2.5 + this.idx) * .08;
      } else {
        this.core.rotation.y = this.spin;
        this.core.position.y = Math.sin(G.t * 1.9 + this.idx) * .06;
      }
    }
    if (this.shards) {
      this.shards.forEach((s, i) => {
        const a = this.spin * (style === 'acid' ? .45 : .75) + i * TAU / this.shards.length;
        if (style === 'acid') {
          const ph = (G.t * .9 + i / this.shards.length) % 1;
          s.position.set(Math.cos(a) * .36, -.12 + ph * .55, Math.sin(a) * .36);
          const bs = (1 - ph * .55) * (.7 + c * .5);
          s.scale.set(bs, bs, bs);
        } else {
          s.position.set(Math.cos(a) * .54, Math.sin(a * 1.4 + this.idx) * .13, Math.sin(a) * .54);
          s.rotation.y = -a * 2;
        }
      });
    }
    if (this.cmat) {
      const k = (.95 + 2.4 * c * c) * pulse * Math.max(.2, this.appear);
      this.cmat.color.setRGB(tc[0] * k, tc[1] * k, tc[2] * k);
    }
    this.em.I = (towerTierVal(d.light, lvl, 24) + 38 * c * c) * pulse;
    const cp = this.w(this.mounts.custom || [0, (this.mounts.top || 2.2) - .4, 0], _ap);
    if (style === 'acid' && rnd() < dt * (3 + 6 * c)) {
      fxPart(cp.x + rr(-.45, .45), cp.y - .15, cp.z + rr(-.45, .45), rr(-.12, .12), rr(.5, 1.3), rr(-.12, .12), rr(.4, .85), rr(.055, .1), tc[0] * 1.3, tc[1] * 1.8, tc[2] * 1.1, { drag: .9, rise: .45 });
    } else if (style === 'frost' && rnd() < dt * (3 + 6 * c)) {
      fxPart(cp.x + rr(-.35, .35), cp.y + rr(-.25, .25), cp.z + rr(-.35, .35), rr(-.18, .18), rr(-.25, .25), rr(-.18, .18), rr(.35, .75), rr(.05, .09), tc[0] * 1.4, tc[1] * 1.6, tc[2] * 2.0, { drag: .8 });
    }
    if (c >= 1 && tgt) {
      this.charge = 0;
      const from = [cp.x, cp.y, cp.z], to = [tgt.x, tgt.y + (tgt.hitH || .6), tgt.z];
      const splash = d.splash ? towerTierVal(d.splash, lvl, 0) : 0;
      const slowF = d.slow ? clamp(towerTierVal(d.slow, lvl, 0), 0, .85) : 0;
      const slowT = d.slowT ? towerTierVal(d.slowT, lvl, 1.6) : 0;
      const dotD = d.dot ? towerTierVal(d.dot, lvl, 0) : 0;
      const dotT = d.dotT ? towerTierVal(d.dotT, lvl, 3.0) : 0;
      const glowCol = [tc[0] * 1.7, tc[1] * 1.7, tc[2] * 1.7];
      fxBolt(from, to, style === 'acid' ? .2 : .24, glowCol, style === 'acid' ? .06 : .085);
      if (splash > 0) {
        fxTimed(4, tgt.x, tgt.y + .14, tgt.z, splash * 2, splash * 2, glowCol[0], glowCol[1], glowCol[2], .72, .45, { ground: true });
        for (let i = 0; i < (style === 'acid' ? 10 : 8); i++) {
          const a = rnd() * TAU, rr2 = rnd() * splash * .85;
          fxPart(tgt.x + Math.cos(a) * rr2, tgt.y + .18, tgt.z + Math.sin(a) * rr2, Math.cos(a) * rr(.4, 1.4), rr(.4, 1.8), Math.sin(a) * rr(.4, 1.4), rr(.35, .85), rr(.06, .11), glowCol[0], glowCol[1], glowCol[2], { drag: 1.4, grav: style === 'acid' ? 2.5 : 0.4 });
        }
        const sr2 = splash * splash;
        for (const m of G.mons) {
          if (m.dead || m.hp <= 0 || !m.vis) continue;
          if (m.fly ? !air : !ground) continue;
          const d2 = dist2(tgt.x, tgt.z, m.x, m.z);
          if (d2 > (splash + (m.rad || .3)) * (splash + (m.rad || .3))) continue;
          const falloff = lerp(1, .6, sat(Math.sqrt(d2) / Math.max(.2, splash)));
          if (slowF > 0) slowMonster(m, slowF, slowT);
          if (dotD > 0) { m.burnT = Math.max(m.burnT || 0, dotT); m.burnDmg = Math.max(m.burnDmg || 0, dotD); m.burnTower = this; }
          hitMonster(m, dmg * falloff, style === 'acid' ? 'fire' : 'bolt', 0, 0, this);
        }
      } else {
        fxTimed(2, to[0], to[1], to[2], 1.4, 1.4, glowCol[0], glowCol[1], glowCol[2], .75, .2);
        if (slowF > 0) slowMonster(tgt, slowF, slowT);
        if (dotD > 0) { tgt.burnT = Math.max(tgt.burnT || 0, dotT); tgt.burnDmg = Math.max(tgt.burnDmg || 0, dotD); tgt.burnTower = this; }
        hitMonster(tgt, dmg, style === 'acid' ? 'fire' : 'bolt', 0, 0, this);
      }
      const hexFlash = Math.round(clamp(tc[0], 0, 1) * 255) * 65536 + Math.round(clamp(tc[1], 0, 1) * 255) * 256 + Math.round(clamp(tc[2], 0, 1) * 255);
      lightFlash(tgt.x, tgt.y + 1.0, tgt.z, hexFlash, 380, .2, 13);
      sfx(style === 'frost' ? 'zap' : style === 'acid' ? 'explode' : 'zap', this.x, this.z, style === 'acid' ? .42 : .65, lvl / 2);
    }
  }
  dispose() { if (towerIsTrap(this.def) && typeof TrapSystem !== 'undefined') TrapSystem.removeForTower(this); this.alive = false; this.em.alive = false; LT.emitters[this.idx] = null; this.clearModel(false); R.scene.remove(this.group); this.pad.tower = null; }
}
const _ap2 = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

function shootArrow(x, y, z, m, dmg, tower, crit) {
  const dist = Math.hypot(m.x - x, m.z - z), T = clamp(dist / 14, .22, .62), q = aimPoint(m, T, _ap2);
  G.arrows.push({ x0: x, y0: y, z0: z, tx: q.x, ty: q.y, tz: q.z, t: 0, T, m, dmg, tower, crit: !!crit, x, y, z, dx: 0, dy: 0, dz: 1, arc: .25 + dist * .07, alive: true, lI: 22, lCol: crit ? 0xffe060 : 0xff9040, lx: x, ly: y, lz: z, lseed: rnd() * 9, ember: 0 });
}
function arrowMatrix(x, y, z, dx, dy, dz) { _tq.setFromUnitVectors(_tz, _tv.set(dx, dy, dz).normalize()); return _tm.compose(_tv.set(x, y, z), _tq, _ts.set(1, 1, 1)); }
function updateProjectiles(dt) {
  const A = G.arrows, B = G.B;
  for (let i = A.length - 1; i >= 0; i--) {
    const a = A[i]; a.t += dt; const u = Math.min(1, a.t / a.T), m = a.m;
    if (m && !m.dead && m.hp > 0) { const q = aimPoint(m, Math.max(0, a.T - a.t), _ap2), k = Math.min(1, dt * 9); a.tx = lerp(a.tx, q.x, k); a.ty = lerp(a.ty, q.y, k); a.tz = lerp(a.tz, q.z, k); }
    const px = a.x, py = a.y, pz = a.z;
    a.x = lerp(a.x0, a.tx, u); a.z = lerp(a.z0, a.tz, u); a.y = lerp(a.y0, a.ty, u) + a.arc * 4 * u * (1 - u);
    const dx = a.x - px, dy = a.y - py, dz = a.z - pz, l = Math.hypot(dx, dy, dz) || 1; a.dx = dx / l; a.dy = dy / l; a.dz = dz / l;
    a.lx = a.x; a.ly = a.y; a.lz = a.z;
    KIT.arrow.put(arrowMatrix(a.x, a.y, a.z, a.dx, a.dy, a.dz), 0, null);
    const hx = a.x + a.dx * .25, hy = a.y + a.dy * .25, hz = a.z + a.dz * .25;
    FX.segs.push(hx, hy, hz, .055, hx - a.dx * .95, hy - a.dy * .95, hz - a.dz * .95, .0, 2.6, a.crit ? 1.8 : 1.05, .25, .85);
    FX.add.push(hx, hy, hz, .3, .3, 0, 0, 3.6, a.crit ? 2.6 : 1.9, .5, 1, 0, 0, 0, 0); FX.add.push(hx, hy, hz, 1.0, 1.0, 0, 0, 1, .45, .12, .22, 2, 0, 0, 0);
    a.ember += dt * 26; while (a.ember > 1) { a.ember -= 1; fxPart(hx, hy, hz, rr(-.4, .4), rr(-.1, .6), rr(-.4, .4), rr(.25, .6), .05, 2.6, 1.1, .2, { drag: 1.5, rise: .6 }); }
    if (u >= 1) {
      a.alive = false; swapRemove(A, i);
      if (m && !m.dead && m.hp > 0 && !m.burrowed && dist2(a.tx, a.tz, m.x, m.z) < 1.0) {
        const blocker = (typeof findShieldBlocker === 'function') ? findShieldBlocker(m) : null;
        const hitTgt = blocker || m;
        const hitDmg = blocker ? a.dmg * (1 - (blocker._shieldAbsorb || 0.7)) : a.dmg;
        if (blocker) {
          fxSparks(blocker.x, blocker.y + blocker.hitH, blocker.z, 6, 3.2, 0.8, 1.8, 3.2, { size: 0.06, grav: 5 });
          sfx('clash', blocker.x, blocker.z, 0.6, 1.15);
        } else {
          fxSparks(a.x, a.y, a.z, a.crit ? 9 : 5, 3, 3, a.crit ? 2.2 : 1.5, .4, { size: a.crit ? .07 : .055, grav: 6 });
          fxTimed(2, a.x, a.y, a.z, a.crit ? 1.3 : .9, a.crit ? 1.3 : .9, 1.6, .8, .25, .8, .12);
          sfx('arrowHit', a.x, a.z, .55, rnd());
        }
        hitMonster(hitTgt, hitDmg, 'arrow', a.dx, a.dz, a.tower);
        if (!blocker && modHas('tower.fire.burnSpread') && !m.dead) {
          m.burnT = Math.max(m.burnT || 0, 3.5);
          m.burnDmg = Math.max(m.burnDmg || 0, a.dmg * 0.28);
          m.burnTower = a.tower;
        }
      } else if (!m || !m.fly) {
        const gy = B.heightAt(a.x, a.z);
        G.stuck.push({ x: a.x, y: gy + .12, z: a.z, dx: a.dx, dy: Math.min(-.5, a.dy), dz: a.dz, life: 3.2 });
        fxSparks(a.x, gy + .1, a.z, 3, 2, 3, 1.5, .4, { size: .05 });
      }
    }
  }
  const St = G.stuck;
  for (let i = St.length - 1; i >= 0; i--) {
    const s = St[i]; s.life -= dt; if (s.life <= 0) { swapRemove(St, i); continue; }
    KIT.arrow.put(arrowMatrix(s.x, s.y - Math.max(0, .5 - s.life) * .5, s.z, s.dx, s.dy, s.dz), 0, null);
    if (s.life > 1.4) { FX.add.push(s.x - s.dx * .25, s.y - s.dy * .25 + .04, s.z - s.dz * .25, .2, .2, 0, 0, 3, 1.4, .3, Math.min(1, (s.life - 1.4)), 0, 0, 0, 0); if (rnd() < dt * 5) fxPart(s.x, s.y + .1, s.z, rr(-.1, .1), rr(.4, .9), rr(-.1, .1), .6, .045, 2.4, 1, .2, { drag: .5, wob: 1 }); }
  }
  const Sh = G.shells;
  for (let i = Sh.length - 1; i >= 0; i--) {
    const s = Sh[i]; s.t += dt; const u = Math.min(1, s.t / s.T);
    s.x = lerp(s.x0, s.tx, u); s.z = lerp(s.z0, s.tz, u); s.y = lerp(s.y0, s.ty, u) + s.arc * 4 * u * (1 - u);
    _tm.compose(_tv.set(s.x, s.y, s.z), _tq.setFromAxisAngle(_tz, s.t * 9), _ts.set(1, 1, 1)); KIT.shell.put(_tm, 0, null);
    FX.add.push(s.x, s.y + .1, s.z, .3, .3, 0, 0, 3.2, 1.5, .3, 1, 0, 0, 0, 0);
    s.sm += dt * 30; while (s.sm > 1) { s.sm -= 1; fxSmoke(s.x, s.y, s.z, rr(-.1, .1), rr(0, .2), rr(-.1, .1), rr(.5, .9), .16, .3, .26, .25, .25, .32, { drag: 1 }); if (rnd() < .5) fxPart(s.x, s.y, s.z, rr(-.5, .5), rr(-.2, .5), rr(-.5, .5), .4, .05, 2.5, 1.1, .2, { grav: 2 }); }
    if (u >= 1) { swapRemove(Sh, i); explodeAt(s.tx, s.ty, s.tz, s.dmg, s.splash, s.tower); }
  }
  // Burning ground zones (from tower.cannon.burnGround skill flag)
  const BZ = G.burnZones;
  if (BZ && BZ.length) {
    for (let i = BZ.length - 1; i >= 0; i--) {
      const bz = BZ[i]; bz.t -= dt; bz.tick -= dt;
      if (bz.t <= 0) { swapRemove(BZ, i); continue; }
      if (rnd() < dt * 16) fxPart(bz.x + rr(-bz.r * .7, bz.r * .7), bz.y + .08, bz.z + rr(-bz.r * .7, bz.r * .7), rr(-.2, .2), rr(.5, 1.4), rr(-.2, .2), rr(.3, .6), rr(.05, .09), 2.8, 1.1, .2, { drag: .8, rise: .4 });
      if (rnd() < dt * 5) FX.add.push(bz.x, bz.y + .08, bz.z, bz.r * 2.2, bz.r * 2.2, 0, 0, 2.2, .85, .18, .32 * sat(bz.t), 4, 0, .5, 1);
      if (bz.tick <= 0) {
        bz.tick = 0.4;
        for (const m of G.mons) {
          if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
          if (dist2(bz.x, bz.z, m.x, m.z) < (bz.r + m.rad) * (bz.r + m.rad)) {
            m.burnT = Math.max(m.burnT || 0, 1.5);
            m.burnDmg = Math.max(m.burnDmg || 0, bz.dps * 0.4);
            hitMonster(m, bz.dps * 0.4, 'fire', 0, 0, bz.tower);
          }
        }
      }
    }
  }
}
function explodeAt(x, y, z, dmg, splash, tower) {
  const sc = splash / 1.7;
  fxExplosion(x, y, z, sc);
  FX.decals.add(G.B.heightAt, x, z, splash * 1.2, .016, .013, .011, .85, 45);
  sfx('explode', x, z, 1, clamp(sc - .6, 0, 1));
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
    const d = Math.hypot(m.x - x, m.z - z); if (d > splash + m.rad) continue;
    const k = lerp(1, .45, sat(d / splash)), l = d || 1;
    hitMonster(m, dmg * k, 'blast', (m.x - x) / l, (m.z - z) / l, tower);
  }
  if (modHas('tower.cannon.burnGround') && G.burnZones.length < 18) {
    G.burnZones.push({ x, y: G.B.heightAt(x, z), z, r: splash * 0.9, t: 4.5, tick: 0.25, dps: dmg * 0.26, tower });
  }
  for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(x + rr(-.3, .3), y + .2, z + rr(-.3, .3)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(.6, .6, .6)); addDebris(KIT.rubble, _tm, [.5, .45, .4], rr(-3, 3), rr(3, 6), rr(-3, 3), rr(4, 10), rr(1.6, 2.6)); }
}
