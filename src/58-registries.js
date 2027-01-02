
// Data-Driven Registries & Hot-Reload Hooks for Cinderwatch (Phase 1)
// Single mutable source of truth for biomes, levels, enemies, and towers.

const BIOME_ORDER = ['ashen', 'frost', 'fen', 'ember', 'dunes'];

const DEFAULT_ROSTER = {
  skel:     { cost: 4,    min: 3, max: 6, gap: .5,  unlock: 1, weight: 5 },
  rat:      { cost: 1.7,  min: 5, max: 9, gap: .2,  unlock: 2, weight: 3 },
  bat:      { cost: 4.2,  min: 3, max: 5, gap: .35, unlock: 2, weight: 1.3 },
  ghoul:    { cost: 5.5,  min: 2, max: 4, gap: .4,  unlock: 2, weight: 2 },
  slime:    { cost: 9.5,  min: 1, max: 3, gap: .9,  unlock: 3, weight: 2 },
  spider:   { cost: 3,    min: 3, max: 6, gap: .25, unlock: 3, weight: 2 },
  scarab:   { cost: 1.9,  min: 5, max: 8, gap: .18, unlock: 2, weight: 0 },
  knight:   { cost: 12.5, min: 1, max: 3, gap: .5,  unlock: 4, weight: 2 },
  wolf:     { cost: 5.5,  min: 2, max: 4, gap: .35, unlock: 4, weight: 1.6 },
  bomber:   { cost: 6,    min: 1, max: 2, gap: .8,  unlock: 4, weight: 1.2 },
  wraith:   { cost: 9,    min: 1, max: 3, gap: .7,  unlock: 5, weight: 1.4 },
  toad:     { cost: 8,    min: 1, max: 3, gap: .7,  unlock: 5, weight: .7 },
  wisp:     { cost: 2.6,  min: 4, max: 7, gap: .22, unlock: 5, weight: .8 },
  drummer:  { cost: 13,   min: 1, max: 1, gap: 1,   unlock: 6, weight: .9 },
  gargoyle: { cost: 11,   min: 1, max: 3, gap: .6,  unlock: 6, weight: .9 },
  necro:    { cost: 18,   min: 1, max: 1, gap: 1.2, unlock: 7, weight: .9 },
  mummy:    { cost: 15,   min: 1, max: 2, gap: .9,  unlock: 7, weight: .9 },
  brute:    { cost: 32,   min: 1, max: 1, gap: 2,   unlock: 8, weight: .7 },
  golem:    { cost: 40,   min: 1, max: 1, gap: 2,   unlock: 8, weight: .7 },
  brood:    { cost: 30,   min: 1, max: 1, gap: 2,   unlock: 9, weight: .6 },
};

function cloneRoster(src) {
  const out = {};
  for (const k in src) {
    const v = src[k];
    out[k] = Array.isArray(v)
      ? { cost: v[0], min: v[1], max: v[2], gap: v[3], unlock: v[4], weight: v[5] }
      : Object.assign({}, v);
  }
  return out;
}

function makeDefaultEnvironment() {
  return { hills: [], water: [], bridges: [], props: [] };
}

function ensureLevelEnv(lvl) {
  if (!lvl || typeof lvl !== 'object') return makeDefaultEnvironment();
  if (!lvl.environment || typeof lvl.environment !== 'object') {
    lvl.environment = makeDefaultEnvironment();
  }
  const e = lvl.environment;
  if (!Array.isArray(e.hills)) e.hills = [];
  if (!Array.isArray(e.water)) e.water = [];
  if (!Array.isArray(e.bridges)) e.bridges = [];
  if (!Array.isArray(e.props)) e.props = [];
  return e;
}

function makeDefaultLevel(i) {
  return {
    id: String(i),
    index: i,
    name: ['Ashen Pass', 'Frostfall', 'Mirefen', 'Emberscar', 'Duskmesa'][i % 5],
    biomeId: null, // null preserves original #biome= and random start biome rotation
    seed: null,    // null uses active G.boardSeed
    waypoints: null, // null generates original procedural layout; array of [x,z] overrides spline
    pads: null,      // null uses procedural choosePads; array of {x,z} overrides clickable build pads
    environment: makeDefaultEnvironment(),
    startGold: 300 + 80 * i,
    baseHp: 20,
    bountyMul: +(1 + .18 * i).toFixed(4),
    dmgMul: +(1.55 + .2 * i).toFixed(4),
    waves: {
      count: 5,
      budgetBase: 34,
      budgetStep: 25,
      levelBudgetStep: .25,
      bossBudgetMul: .7,
      hpBase: 1,
      hpWaveStep: .13,
      hpLevelStep: .27,
      nextDelay: 6.5,
      firstDelay: .9,
      riseDelay: 1.6,
      earlyGoldPerSec: 3,
      clearBonusBase: 24,
      clearBonusWave: 9,
      clearBonusLevel: 10,
      bossType: null,
      bossHpMul: null,
      roster: cloneRoster(DEFAULT_ROSTER),
      custom: null, // optional array of explicit waves: [[{ type, count, gap, hpMul, delay? }, ...], ...]
    },
  };
}

const REGISTRIES = {
  biomes: {
    ashen: {
      key: 'ashen', name: 'Ashen Pass', col: {},
      strata: [0x8f8474, 0x3c3f4c, 0x66564a, 0x767a86, 0x70503f, 0x4c4f5c, 0x9a8e7c, 0x55483e],
      hemi: [0x6d83bd, 0x1c1f2a, 1.15], moon: [0xa9c0f6, 1.55], fill: [0x4a5f96, .3], moonPos: [14, 44, -34],
      clear: [.0035, .005, .011], mistAmb: [.05, .08, .14], mist: [-.3, .42, .75, .1], sky: [.012, .022, .045], lift: [.010, .016, .030], sat: .92, expo: 1, sprAmb: [.05, .065, .1],
      cover: [0, .55, .3, .5], coverCol: [1, 1, 1], coverP: [.7, .6, 0, 0],
      wat: [0, 1, 1, 0], watA: [.012, .02, .03], watB: [.3, .4, .5], fall: [0, 1, 1, 0], fallA: [.022, .034, .054], fallB: [.2, .27, .38], spray: 'water',
      relief: [1.7, .5, 1, 0], puddles: 11, ponds: 1, sway: 1, wind: 1,
      weather: { n: [.05, 0], velA: [.35, -.12, .18], swayA: [.5, .5], sizeA: [.03, .055], colA: [.75, .8, .95, 1], alA: [.5, 0, 0], yA: [-1, 9], velB: [0, 0, 0], swayB: [0, 0], sizeB: [.05, .05], colB: [1, 1, 1, 1], alB: [0, 0, 0], yB: [0, 1], amb: [.1, .14, .22] },
      mobs: { ghoul: 1.6, wraith: 1.6, necro: 1.5 }, early: { wraith: 3, necro: 5 }, boss: ['giant', 'ogre'], tints: { wisp: [.75, .6, 1.3] }, wispHex: 0xb090ff,
      trees: [['tree', 13, 2.6, 4.6]], stumps: 6, rocks: 70, tufts: 320, webs: 4,
    },
    frost: {
      key: 'frost', name: 'Frostfall',
      col: { stone: 0x6f7b90, stoneD: 0x454e60, stoneL: 0x9aa7b8, earth: 0x4b4a50, earthD: 0x2f3038, grass: 0x5a6068, grassD: 0x40454e, moss: 0x55606a, road: 0x7a808c, roadD: 0x555a66, mud: 0x3a3e48, bark: 0x2e2a2a, tuftA: 0x6f7a80, tuftB: 0xa9b4bc, leaf: 0x1d382f, leafL: 0x2c4f42 },
      strata: [0x7d8aa0, 0x3a4254, 0x5d6678, 0x9fb4c8, 0x4b5468, 0x6a7890, 0xb8cadb, 0x475062],
      hemi: [0x86a8e0, 0x323c50, 1.1], moon: [0xc6dcff, 1.38], fill: [0x5f7fb4, .28], moonPos: [16, 42, -34],
      clear: [.0045, .0075, .015], mistAmb: [.1, .14, .21], mist: [-.3, .5, .7, .12], sky: [.03, .05, .085], lift: [.012, .02, .036], sat: .9, expo: .86, sprAmb: [.1, .125, .17],
      cover: [1, .5, .34, .8], coverCol: [.5, .56, .66], coverP: [.74, .85, .32, 0],
      wat: [1, 0, .3, .35], watA: [.03, .075, .12], watB: [.4, .48, .58], fall: [1, 0, .96, 0], fallA: [.1, .17, .27], fallB: [.46, .58, .72], spray: 'none',
      relief: [1.5, .4, 1.15, 0], puddles: 8, ponds: 2, sway: .8, wind: 1.25, beacon: .8,
      weather: { n: [.68, .16], velA: [.55, -1.5, .3], swayA: [.28, 1.1], sizeA: [.055, .1], colA: [1, 1.05, 1.15, 1], alA: [.95, 0, .12], yA: [-3, 15], velB: [2.6, -1.1, 1.3], swayB: [.5, 1.6], sizeB: [.035, .06], colB: [.95, 1, 1.1, 1], alB: [.6, 0, .5], yB: [-2, 9], amb: [.4, .48, .62] },
      mobs: { wolf: 2.4, golem: 1.8, wraith: 1.3, toad: 0, wisp: .5, slime: .6 }, early: { wolf: 2, golem: 6 }, boss: ['jotun'], tints: { wolf: [1.9, 2.0, 2.2], golem: [.8, 1.05, 1.5], wisp: [.5, .9, 1.5], gargoyle: [.9, 1.1, 1.4], toad: [.8, 1.1, 1.4], brute: [1.3, 1.25, 3.0] }, wispHex: 0x80c0ff,
      trees: [['pine', 17, 2.8, 5.4], ['tree', 4, 2.6, 4.2]], stumps: 4, rocks: 52, tufts: 110, webs: 0,
    },
    fen: {
      key: 'fen', name: 'Mirefen',
      col: { stone: 0x5c6858, stoneD: 0x384234, stoneL: 0x84907a, earth: 0x3b3a28, earthD: 0x24261a, grass: 0x40582c, grassD: 0x2c3e22, moss: 0x4c682e, road: 0x6c6a56, roadD: 0x48483a, mud: 0x2a281c, bark: 0x2c2820, tuftA: 0x486a30, tuftB: 0x7a8a40, leaf: 0x2a4626, leafL: 0x4c6c34 },
      strata: [0x5a5a40, 0x2c3226, 0x4a4030, 0x66705a, 0x3a3020, 0x44503a, 0x777a5c, 0x33382a],
      hemi: [0x4f9482, 0x1a2218, 1.05], moon: [0xa6e6c4, 1.3], fill: [0x2f6f66, .3], moonPos: [10, 46, -32],
      clear: [.003, .007, .006], mistAmb: [.035, .1, .075], mist: [-.1, .62, 1.1, .12], sky: [.018, .05, .036], lift: [.008, .02, .016], sat: .94, expo: 1.02, sprAmb: [.04, .08, .065],
      cover: [.85, .8, 1.1, .55], coverCol: [.075, .125, .05], coverP: [.92, .3, .4, 0],
      wat: [3, .3, .55, 0], watA: [.012, .026, .012], watB: [.1, .2, .045], fall: [0, .8, .9, 0], fallA: [.016, .034, .018], fallB: [.17, .27, .18], spray: 'water',
      relief: [1.0, .3, .7, 0], puddles: 15, ponds: 4, sway: .6, wind: .7,
      weather: { n: [.045, .09], velA: [.12, .02, .08], swayA: [1.3, .45], sizeA: [.05, .085], colA: [1.3, 1.9, .4, 0], alA: [1, 1.3, 0], yA: [.3, 3.4], velB: [.2, -.07, .12], swayB: [.6, .4], sizeB: [.03, .05], colB: [.7, .95, .7, 1], alB: [.5, 0, 0], yB: [-1, 7], amb: [.09, .2, .15] },
      mobs: { toad: 3.5, wisp: 2.4, spider: 2, brood: 2, slime: 1.6, mummy: 0, bomber: .5 }, early: { toad: 2, wisp: 3, brood: 6 }, boss: ['queen'], tints: { golem: [.75, 1.0, .6], wisp: [.5, 1.4, .7], wolf: [.7, .75, .6], gargoyle: [.8, 1, .8] }, wispHex: 0x70ffa0,
      trees: [['willow', 9, 3.0, 4.6], ['tree', 5, 2.6, 4.4]], stumps: 8, rocks: 42, tufts: 420, webs: 3,
    },
    ember: {
      key: 'ember', name: 'Emberscar',
      col: { stone: 0x403c42, stoneD: 0x242228, stoneL: 0x5e5a62, earth: 0x2e2728, earthD: 0x1c1819, grass: 0x3a2f2c, grassD: 0x261e1c, moss: 0x3a3230, road: 0x5e5652, roadD: 0x3c3634, mud: 0x1e1716, bark: 0x15110f, tuftA: 0x3a2c24, tuftB: 0x6a4a30 },
      strata: [0x3a363c, 0x1c1a20, 0x5a2a22, 0x2a262c, 0x6e3a24, 0x242026, 0x4a4650, 0x301a18],
      hemi: [0x5c5470, 0x2c140e, 1.18], moon: [0xc0b0d0, 1.32], fill: [0xd04a20, .2], moonPos: [18, 40, -32],
      clear: [.008, .004, .006], mistAmb: [.09, .05, .05], mist: [-.3, .5, .9, .1], sky: [.02, .006, .002], lift: [.02, .011, .012], sat: .96, expo: 1, sprAmb: [.09, .05, .04],
      cover: [.8, .74, 1.0, .6], coverCol: [.1, .092, .1], coverP: [.97, .4, .4, 0],
      wat: [2, 1, 1.5, .5], watA: [.22, .02, 0], watB: [.03, .026, .03], fall: [2, .45, 1.2, 0], fallA: [2.1, .56, .07], fallB: [.2, .02, .008], spray: 'lava',
      relief: [1.9, .7, 1.1, 0], puddles: 0, ponds: 2, sway: .7, wind: .9, bankGlow: 1, vein: 1,
      weather: { n: [.26, .12], velA: [.3, -.42, .16], swayA: [.5, .7], sizeA: [.035, .07], colA: [.3, .28, .3, 1], alA: [.85, 0, 0], yA: [-3, 14], velB: [.2, .85, .12], swayB: [.7, .9], sizeB: [.03, .05], colB: [2.6, .9, .14, 0], alB: [1, 2.2, .3], yB: [-2, 10], amb: [.5, .3, .26] },
      mobs: { bomber: 2.4, gargoyle: 2, golem: 1.8, toad: 0, slime: .5, wisp: 1.4 }, early: { bomber: 2, gargoyle: 4, golem: 6 }, boss: ['colossus'], tints: { golem: [1.5, .5, .26], wolf: [.75, .45, .4], wisp: [1.5, .6, .2], gargoyle: [1.2, .7, .6], toad: [1.2, .7, .5] }, wispHex: 0xff8030,
      trees: [['charred', 11, 2.6, 4.4]], stumps: 4, rocks: 80, tufts: 40, webs: 0,
    },
    dunes: {
      key: 'dunes', name: 'Duskmesa',
      col: { stone: 0xb08e6c, stoneD: 0x7a5c48, stoneL: 0xd4b48c, earth: 0xa88c66, earthD: 0x7c6448, grass: 0xbca27a, grassD: 0x927856, moss: 0x7a7444, road: 0xa89478, roadD: 0x786652, mud: 0x64503a, bark: 0x4c3a28, tuftA: 0x8a8048, tuftB: 0xc0a860, leaf: 0x38582e, leafL: 0x66863e },
      strata: [0xb8845c, 0x8e5a40, 0xd6b080, 0x744a38, 0xc89866, 0x9c6a4c, 0xe4cca0, 0x805640],
      hemi: [0x6a6fc0, 0x3c3040, 1.1], moon: [0xd6c8ff, 1.5], fill: [0x2f8f9a, .34], moonPos: [26, 24, -36],
      clear: [.006, .005, .014], mistAmb: [.07, .07, .13], mist: [-.3, .4, .5, .1], sky: [.03, .03, .06], lift: [.014, .012, .03], sat: .95, expo: .9, sprAmb: [.08, .075, .11],
      cover: [.9, .76, .9, .6], coverCol: [.42, .33, .22], coverP: [.95, .5, .25, .05],
      wat: [0, 1, 1, 0], watA: [.008, .04, .045], watB: [.3, .4, .4], fall: [0, 1, 1, 0], fallA: [.02, .06, .07], fallB: [.24, .36, .38], spray: 'water',
      relief: [1.4, .25, .8, .55], puddles: 0, ponds: 2, sway: 1.3, wind: 1.2, beacon: .62,
      weather: { n: [.1, .22], velA: [.5, -.05, .25], swayA: [.6, .5], sizeA: [.03, .05], colA: [.95, .78, .6, 1], alA: [.5, 0, 0], yA: [-1, 8], velB: [4.2, -.1, 1.9], swayB: [.25, 1.2], sizeB: [.025, .045], colB: [.9, .72, .55, 1], alB: [.42, 0, .9], yB: [-.5, 4.5], amb: [.3, .22, .3] },
      mobs: { mummy: 3, scarab: 2.4, spider: .6, bomber: 1.3, ghoul: 1.3, toad: 0, slime: .4 }, early: { mummy: 4, scarab: 2 }, boss: ['king'], tints: { golem: [1.5, 1.1, .72], wolf: [1.5, 1.2, .8], wisp: [1.4, 1.0, .4], gargoyle: [1.5, 1.2, .9], toad: [1.3, 1.1, .7] }, wispHex: 0xffc060,
      trees: [['palm', 9, 3.0, 4.6], ['tree', 2, 2.4, 3.4]], stumps: 2, rocks: 44, tufts: 150, webs: 0,
    },
  },

  levels: {
    '0': makeDefaultLevel(0),
    '1': makeDefaultLevel(1),
    '2': makeDefaultLevel(2),
    '3': makeDefaultLevel(3),
    '4': makeDefaultLevel(4),
  },

  enemies: {
    skel:     { name: 'Skeleton', hp: 34, spd: 1.35, rad: .27, mass: 1, bounty: 6, lives: 1, hitH: .75, top: 1.45, dmg: 6, atkT: .95, eye: [3.4, .9, .2], scale: 1, death: 'bones', blade: true },
    rat:      { name: 'Giant rat', tip: 'Fast and frail. Comes in packs.', hp: 13, spd: 2.65, rad: .2, mass: .45, bounty: 3, lives: 1, hitH: .2, top: .5, dmg: 3, atkT: .6, eye: [3.2, .4, .3], scale: 1, death: 'fur', cat: 'swarm' },
    slime:    { name: 'Slime', tip: 'Splits in two when it dies.', hp: 95, spd: .82, rad: .42, mass: 2.2, bounty: 9, lives: 1, hitH: .3, top: .75, dmg: 8, atkT: 1.2, eye: [1.8, 2.8, .4], scale: 1, death: 'goo', hop: [.95, 2.35], split: ['slimelet', 2] },
    slimelet: { name: 'Slimelet', hp: 30, spd: 1.2, rad: .26, mass: .9, bounty: 3, lives: 1, hitH: .2, top: .48, dmg: 4, atkT: 1.0, eye: [1.8, 2.8, .4], scale: .58, death: 'goo', hop: [1.25, 2.35], cat: 'swarm' },
    knight:   { name: 'Skeleton knight', tip: 'Its armor turns most arrows.', hp: 118, spd: 1.0, rad: .3, mass: 2.2, bounty: 15, lives: 1, hitH: .8, top: 1.6, dmg: 11, atkT: 1.05, eye: [.5, 1.7, 3.4], scale: 1.08, armor: .35, death: 'bones', blade: true, cat: 'armor', tint: [.74, .78, .9] },
    bat:      { name: 'Bat', tip: 'Flies over the road. Only archers and spires reach it.', hp: 20, spd: 2.3, rad: .22, mass: .3, bounty: 6, lives: 1, hitH: 0, top: .35, dmg: 0, atkT: 1, eye: [3.2, .5, .3], scale: 1.25, fly: true, death: 'bat', cat: 'air', alt: [2.9, 3.8], flap: 21 },
    ghoul:    { name: 'Ghoul', tip: 'Runs faster the more it is hurt.', hp: 40, spd: 1.85, rad: .27, mass: .9, bounty: 7, lives: 1, hitH: .5, top: .95, dmg: 9, atkT: .7, eye: [3.2, 2.8, .6], scale: .62, frenzy: .55, death: 'flesh', tint: [1.24, 1.03, 1.9] },
    spider:   { name: 'Cave spider', tip: 'Slips past your footmen.', hp: 20, spd: 2.25, rad: .24, mass: .4, bounty: 3, lives: 1, hitH: .18, top: .45, dmg: 4, atkT: .6, eye: [3.4, .3, .2], scale: 1, slip: true, death: 'bug', cat: 'swarm', tint: [.6, .55, .6] },
    scarab:   { name: 'Scarab', hp: 9, spd: 2.5, rad: .15, mass: .2, bounty: 1, lives: 1, hitH: .1, top: .28, dmg: 2, atkT: .6, eye: [1.2, 3.0, 2.6], scale: .5, slip: true, death: 'bug', cat: 'swarm', tint: [1.5, 1.15, .45] },
    wolf:     { name: 'Dire wolf', tip: 'Fast, and it bites hard.', hp: 38, spd: 2.7, rad: .3, mass: .9, bounty: 7, lives: 1, hitH: .4, top: .85, dmg: 12, atkT: .7, eye: [3.4, 2.6, .3], scale: 1, death: 'fur', cat: 'swarm', tint: [.8, .8, .9] },
    bomber:   { name: 'Sapper', tip: 'Its powder keg blows up friend and foe.', hp: 38, spd: 1.55, rad: .27, mass: 1, bounty: 8, lives: 2, hitH: .75, top: 1.55, dmg: 0, atkT: 1, eye: [3.6, 1.4, .2], scale: 1, explode: { r: 1.7, dmg: 46, men: 30 }, death: 'bones', tint: [.95, .85, .75] },
    wraith:   { name: 'Wraith', tip: 'Arrows and swords miss while it fades.', hp: 58, spd: 1.3, rad: .28, mass: 1, bounty: 11, lives: 1, hitH: .8, top: 1.5, dmg: 0, atkT: 1, eye: [.8, 2.4, 3.6], scale: 1, ghost: [1.7, 3.0], death: 'ghost' },
    toad:     { name: 'Bog toad', tip: 'Covers ground in long hops.', hp: 78, spd: 1.0, rad: .38, mass: 1.8, bounty: 9, lives: 1, hitH: .3, top: .75, dmg: 9, atkT: 1.0, eye: [3.0, 2.4, .3], scale: 1, hop: [1.2, 2.5], death: 'flesh' },
    wisp:     { name: 'Wisp', tip: 'A fast flyer. Easy to kill, hard to catch.', hp: 10, spd: 3.0, rad: .14, mass: .1, bounty: 2, lives: 1, hitH: 0, top: .3, dmg: 0, atkT: 1, eye: [1, 1, 1], scale: 1, fly: true, death: 'wisp', cat: 'air', alt: [1.3, 2.3], flap: 6, glow: 8 },
    drummer:  { name: 'War drummer', tip: 'Speeds up everything near it.', hp: 92, spd: 1.15, rad: .3, mass: 1.6, bounty: 14, lives: 1, hitH: .8, top: 2.35, dmg: 6, atkT: 1, eye: [3.6, .6, .2], scale: 1.05, aura: [3.4, .3], death: 'bones' },
    gargoyle: { name: 'Gargoyle', tip: 'A flyer that shrugs off arrows.', hp: 90, spd: 1.6, rad: .32, mass: 1.2, bounty: 13, lives: 1, hitH: 0, top: .6, dmg: 0, atkT: 1, eye: [3.6, 1.2, .2], scale: 1.15, fly: true, armor: .5, death: 'rock', cat: 'air', alt: [2.4, 3.1], flap: 9 },
    necro:    { name: 'Necromancer', tip: 'Raises skeletons as it walks.', hp: 105, spd: .85, rad: .3, mass: 1.6, bounty: 18, lives: 1, hitH: .8, top: 1.8, dmg: 5, atkT: 1.2, eye: [.6, 3.4, 1.0], scale: 1.08, summon: { type: 'skel', n: 2, every: 7.5, max: 3, hp: .6 }, death: 'bones', tint: [.7, .74, .7] },
    mummy:    { name: 'Mummy', tip: 'Bursts into scarabs when it falls.', hp: 135, spd: .9, rad: .3, mass: 2, bounty: 14, lives: 1, hitH: .8, top: 1.55, dmg: 12, atkT: 1.1, eye: [.6, 3.0, 2.6], scale: 1.1, split: ['scarab', 3], death: 'bones', tint: [1.08, .95, .72] },
    brute:    { name: 'Troll', tip: 'Heals unless you keep hitting it.', hp: 360, spd: .82, rad: .5, mass: 8, bounty: 30, lives: 2, hitH: 1.0, top: 1.95, dmg: 24, atkT: 1.4, eye: [3.4, 2.4, .4], scale: 1.5, regen: .035, death: 'flesh', cat: 'armor', tint: [.83, .8, 2.0] },
    golem:    { name: 'Golem', tip: 'Shrugs off arrows and is hard to slow.', hp: 470, spd: .62, rad: .5, mass: 9, bounty: 34, lives: 2, hitH: 1.1, top: 2.1, dmg: 26, atkT: 1.5, eye: [3.2, 2.6, 1.6], scale: 1.5, armor: .35, slowRes: .5, death: 'rock', cat: 'armor' },
    brood:    { name: 'Brood mother', tip: 'Bursts into spiders when it falls.', hp: 230, spd: .92, rad: .55, mass: 5, bounty: 24, lives: 2, hitH: .45, top: 1.05, dmg: 14, atkT: 1.0, eye: [3.4, .3, .2], scale: 2.3, split: ['spider', 5], death: 'bug', tint: [.7, .5, .6] },
    giant:    { name: 'Bone Giant', tip: 'Slow and enormous. Hit it with everything.', hp: 1250, spd: .88, rad: .92, mass: 40, bounty: 200, lives: 5, hitH: 2.2, top: 4.0, dmg: 46, atkT: 1.7, eye: [5, .9, .2], scale: 2.7, boss: true, death: 'bones', blade: true, cat: 'armor' },
    ogre:     { name: 'Ogre', tip: 'Smashes footmen aside.', hp: 1400, spd: .8, rad: 1.0, mass: 46, bounty: 200, lives: 5, hitH: 1.9, top: 3.4, dmg: 52, atkT: 1.8, eye: [4.5, 2.2, .3], scale: 2.6, boss: true, death: 'flesh', blade: true, cat: 'armor' },
    jotun:    { name: 'Frost Jotun', tip: 'Its stomp freezes nearby towers.', hp: 1150, spd: .8, rad: 1.0, mass: 46, bounty: 200, lives: 5, hitH: 1.9, top: 3.6, dmg: 52, atkT: 1.8, eye: [.8, 2.4, 4], scale: 2.75, boss: true, stomp: { every: 10, r: 5.2, stun: 1.8 }, death: 'flesh', blade: true, cat: 'armor', tint: [1.0, 1.25, 3.4] },
    queen:    { name: 'Brood Queen', tip: 'Keeps hatching spiders.', hp: 1150, spd: .85, rad: 1.1, mass: 40, bounty: 200, lives: 5, hitH: 1.0, top: 2.0, dmg: 40, atkT: 1.5, eye: [3.8, .3, .9], scale: 4.2, boss: true, summon: { type: 'spider', n: 2, every: 8, max: 99, hp: 1 }, death: 'bug', cat: 'armor', tint: [.85, .55, 1.0] },
    colossus: { name: 'Magma Colossus', tip: 'Speeds up when it is nearly dead.', hp: 1250, spd: .7, rad: 1.05, mass: 60, bounty: 200, lives: 5, hitH: 2.2, top: 4.3, dmg: 60, atkT: 2.0, eye: [4, 1.6, .3], scale: 3.0, boss: true, armor: .85, slowRes: .3, enrage: [.3, 1.25], death: 'rock', cat: 'armor', tint: [1.5, .5, .26] },
    king:     { name: 'The Buried King', tip: 'Summons mummies to walk with him.', hp: 1250, spd: .86, rad: .92, mass: 40, bounty: 200, lives: 5, hitH: 2.2, top: 4.2, dmg: 46, atkT: 1.7, eye: [.6, 3.0, 2.6], scale: 2.7, boss: true, summon: { type: 'mummy', n: 1, every: 9, max: 99, hp: .7 }, death: 'bones', blade: true, cat: 'armor', tint: [1.2, 1.0, .55] },
    // --- Set 1 & Set 2 Ground Monsters with Modular Traits / Abilities ---
    ironclad_ram:     { name: 'Ironclad Ram',     tip: 'Heavy armor. 3x damage to Barricades & Castle Gate.', hp: 220, spd: .92,  rad: .42, mass: 4.5, bounty: 18, lives: 2, hitH: .72, top: 1.38, dmg: 18, atkT: 1.35, eye: [3.2, 1.6, .3],  scale: 1.15, armor: .38, slowRes: .25, death: 'rock',  cat: 'armor', formationRole: 'tank',   ability: 'siegeMult',         traits: { siegeMult: 3.0 },                                                                  tint: [1.05, 1.1, 1.2] },
    powder_runner:    { name: 'Powder Runner',    tip: 'Fast sapper. Explodes on death, damaging infantry & traps.', hp: 46,  spd: 2.45, rad: .26, mass: .75, bounty: 9,  lives: 1, hitH: .62, top: 1.35, dmg: 6,  atkT: .8,   eye: [3.8, 1.2, .2],  scale: .95,  death: 'bones', cat: 'swarm', formationRole: 'escort', agile: true, ability: 'onDeathExplode',    traits: { onDeathExplode: { r: 2.35, dmg: 28, menDmg: 34, trapDmg: 68 } },                   tint: [1.3, .9, .65] },
    shield_phalanx:   { name: 'Shield Phalanx',   tip: 'Directional front shield blocks shots for allies behind.', hp: 165, spd: .96,  rad: .36, mass: 3.2, bounty: 16, lives: 1, hitH: .85, top: 1.62, dmg: 10, atkT: 1.15, eye: [.6, 2.2, 3.6],  scale: 1.12, armor: .46, death: 'bones', cat: 'armor', formationRole: 'tank',   ability: 'frontShield',       traits: { frontShield: { enabled: true, absorb: .7, range: 3.4, halfWidth: 1.35 } },         tint: [.78, .96, 1.28] },
    mortar_beetle:    { name: 'Mortar Beetle',    tip: 'Stops to lob telegraphed shells that disable towers for 2s.', hp: 170, spd: .86,  rad: .42, mass: 3.4, bounty: 20, lives: 2, hitH: .55, top: 1.22, dmg: 12, atkT: 1.3,  eye: [3.6, 2.2, .3],  scale: 1.12, armor: .55, death: 'bug',   cat: 'armor', smart: true, ability: 'mortarStun',        traits: { mortarStun: { enabled: true, range: 9.0, windup: 1.6, stunDur: 2.0, every: 7.5 } }, tint: [1.22, 1.0, .62] },
    magma_glob:       { name: 'Magma Glob',       tip: 'Splits into 3 fast Magma Minis on death.', hp: 145, spd: .88,  rad: .44, mass: 2.8, bounty: 15, lives: 1, hitH: .42, top: .98,  dmg: 11, atkT: 1.15, eye: [3.8, 2.0, .4],  scale: 1.12, death: 'goo',   cat: 'armor', ability: 'onDeathSplit',      traits: { onDeathSplit: { type: 'magma_mini', count: 3, hpMul: .36 } },                      tint: [1.55, .62, .25], hop: [.85, 2.1] },
    magma_mini:       { name: 'Magma Mini',       tip: 'Fast molten droplet split from a Magma Glob.', hp: 32,  spd: 2.05, rad: .22, mass: .5,  bounty: 3,  lives: 1, hitH: .22, top: .52,  dmg: 4,  atkT: .8,   eye: [4.0, 2.4, .5],  scale: .52,  death: 'goo',   cat: 'swarm', agile: true, ability: 'none',              traits: {},                                                                                  tint: [1.7, .85, .3], hop: [1.35, 2.3] },
    vaulting_stalker: { name: 'Vaulting Stalker', tip: 'Leaps over ground traps unless slowed or rooted.', hp: 82,  spd: 1.78, rad: .28, mass: 1.0, bounty: 13, lives: 1, hitH: .62, top: 1.18, dmg: 11, atkT: .85,  eye: [2.6, 1.0, 3.8], scale: 1.0,  death: 'fur',   cat: 'swarm', agile: true, ability: 'trapLeap',          traits: { trapLeap: { enabled: true, dur: .58, height: 1.55, cd: 2.8 } },                    tint: [1.18, .85, 1.45] },
    tunnel_wyrm:      { name: 'Tunnel Wyrm',      tip: 'Burrows underground to evade attacks (blocked on Bridges).', hp: 140, spd: 1.24, rad: .36, mass: 2.2, bounty: 17, lives: 1, hitH: .36, top: .88,  dmg: 14, atkT: 1.05, eye: [3.4, 2.0, .6],  scale: 1.08, death: 'flesh', cat: 'armor', smart: true, ability: 'burrow',            traits: { burrow: { enabled: true, dur: 2.5, every: 7.0 } },                                 tint: [1.2, .95, .68] },
    plague_carrier:   { name: 'Plague Carrier',   tip: 'Releases a toxic cloud on death harming melee infantry.', hp: 118, spd: 1.06, rad: .34, mass: 1.8, bounty: 14, lives: 1, hitH: .68, top: 1.38, dmg: 9,  atkT: 1.1,  eye: [1.1, 3.6, .6],  scale: 1.08, death: 'goo',   cat: 'armor', ability: 'onDeathToxicCloud', traits: { onDeathToxicCloud: { r: 2.55, dur: 4.5, dps: 15 } },                               tint: [.72, 1.42, .65] },
    // --- Set 3: Arcane Support ---
    aegis_weaver:     { name: 'Aegis Weaver',     tip: 'Floating caster that shields the 2 nearest allies every 4s.', hp: 135, spd: 1.05, rad: .32, mass: 1.5, bounty: 18, lives: 1, hitH: .95, top: 1.9,  dmg: 6, atkT: 1.2, eye: [.6, 2.4, 3.8], scale: 1.08, death: 'ghost', cat: 'support', formationRole: 'escort', smart: true, ability: 'aegisShield',    traits: { aegisShield: { enabled: true, count: 2, every: 4.0, amount: 65, range: 6.0 } },               tint: [.68, 1.08, 1.5] },
    war_drummer:      { name: 'War Drummer',      tip: 'Pulsing drum aura grants +35% speed to nearby allies.',        hp: 118, spd: 1.12, rad: .32, mass: 1.7, bounty: 16, lives: 1, hitH: .82, top: 2.35, dmg: 7, atkT: 1.0, eye: [3.8, .9, .2],  scale: 1.08, aura: [4.2, .35], death: 'bones', cat: 'support', formationRole: 'escort', smart: true, ability: 'speedAura',      traits: { speedAura: { enabled: true, range: 4.2, bonus: .35 } },                                         tint: [1.3, .88, .62] },
    phase_wraith:     { name: 'Phase Wraith',     tip: 'Blinks forward 2.5 units and clears slows every 30% HP lost.', hp: 130, spd: 1.38, rad: .28, mass: 1.0, bounty: 17, lives: 1, hitH: .85, top: 1.65, dmg: 9, atkT: 1.0, eye: [1.8, .9, 3.8], scale: 1.05, death: 'ghost', cat: 'support', agile: true, ability: 'phaseBlink',     traits: { phaseBlink: { enabled: true, hpStep: .30, dist: 2.5 } },                                        tint: [1.18, .68, 1.6] },
    ash_necromancer:  { name: 'Ash Necromancer',  tip: 'Resurrects 2 recently slain foes as fast, fragile Ash Husks.', hp: 145, spd: .88,  rad: .32, mass: 1.8, bounty: 22, lives: 1, hitH: .82, top: 1.9,  dmg: 7, atkT: 1.2, eye: [3.6, 1.4, .5], scale: 1.1,  death: 'bones', cat: 'support', formationRole: 'escort', smart: true, ability: 'resurrectHusks', traits: { resurrectHusks: { enabled: true, count: 2, every: 6.5, max: 6, hpMul: .6 } },                   tint: [.85, .72, .72] },
    ash_husk:         { name: 'Ash Husk',         tip: 'Fast, fragile corpse raised by an Ash Necromancer.',           hp: 24,  spd: 2.35, rad: .24, mass: .7,  bounty: 2,  lives: 1, hitH: .68, top: 1.3,  dmg: 5, atkT: .8,  eye: [3.4, 1.1, .3], scale: .88,  death: 'bones', cat: 'swarm',   agile: true, ability: 'none',           traits: {},                                                                                               tint: [.7, .62, .6] },
    // --- Set 4: Aerial Raiders (isFlying: true) ---
    cinder_wyvern:    { name: 'Cinder Wyvern',    tip: 'Fast flapping winged scout soaring above traps & guards.',     hp: 62,  spd: 2.75, rad: .28, mass: .6,  bounty: 12, lives: 1, hitH: 0, top: .65, dmg: 0, atkT: 1, eye: [4.0, 1.4, .3], scale: 1.15, fly: true, isFlying: true, death: 'bat',   cat: 'air', alt: [3.5, 3.5], flap: 15, ability: 'none',        traits: {},                                                                                           tint: [1.55, .65, .32] },
    sky_dropper:      { name: 'Sky Dropper',      tip: 'Hovering balloon that drops 4 raiders at 50% HP and on death.', hp: 210, spd: .86,  rad: .55, mass: 2.4, bounty: 24, lives: 2, hitH: 0, top: 1.5, dmg: 0, atkT: 1, eye: [3.2, 2.2, .6], scale: 1.25, fly: true, isFlying: true, death: 'rock',  cat: 'air', alt: [3.5, 3.5], flap: 3,  ability: 'dropRaiders', traits: { dropRaiders: { enabled: true, type: 'rat', count: 4, hpThreshold: .5, hpMul: 1.0 } },       tint: [1.22, .92, .62] },
    storm_manta:      { name: 'Storm Manta',      tip: 'Gliding flyer whose static pulse slows nearby towers 25% (3s).', hp: 140, spd: 1.48, rad: .42, mass: 1.2, bounty: 19, lives: 1, hitH: 0, top: .6,  dmg: 0, atkT: 1, eye: [.7, 2.8, 4.0], scale: 1.2,  fly: true, isFlying: true, death: 'ghost', cat: 'air', alt: [3.5, 3.5], flap: 6,  ability: 'staticSlow',  traits: { staticSlow: { enabled: true, range: 7.5, slow: .25, dur: 3.0, every: 4.5 } },               tint: [.65, 1.2, 1.65] },
    dread_gargoyle:   { name: 'Dread Gargoyle',   tip: 'Armored flyer that turns to stone at 40% HP to heal for 3s.',  hp: 260, spd: 1.28, rad: .38, mass: 2.0, bounty: 26, lives: 2, hitH: 0, top: .85, dmg: 0, atkT: 1, eye: [4.0, .9, .2],  scale: 1.32, fly: true, isFlying: true, armor: .45, death: 'rock', cat: 'air', alt: [3.5, 3.5], flap: 8, ability: 'stoneForm', traits: { stoneForm: { enabled: true, hpThreshold: .4, dur: 3.0, dmgReduce: .8, healPct: .12 } },     tint: [.78, .74, .88] },
  },

  towers: {
    archer:        { name: 'Archer tower',  short: 'Archers',   icon: 'archer',  category: 'tower',    color: '#e8b04a', cost: [70, 90, 140],   range: [6.2, 6.8, 7.4], dmg: [9, 11, 14],  rate: [.85, .78, .7],  n: [1, 2, 3],       air: true,  ground: true, light: [80, 105, 140], desc: ['Fast flaming arrows.', 'Can hit flyers.'] },
    bombard:       { name: 'Bombard',       short: 'Bombard',   icon: 'bombard', category: 'tower',    color: '#ff7a3c', cost: [120, 130, 190], range: [7.4, 8.0, 8.6], minRange: 2.3,    dmg: [36, 60, 98],    splash: [1.55, 1.8, 2.1], rate: [2.9, 2.7, 2.5], air: false, ground: true, light: [50, 62, 80], desc: ['Slow shells that burst.', 'Ground targets only.'] },
    spire:         { name: 'Storm spire',   short: 'Spire',     icon: 'spire',   category: 'tower',    color: '#5ea8ff', cost: [110, 120, 180], range: [5.5, 6.0, 6.5], dmg: [17, 25, 35], jumps: [3, 4, 6],   rate: [2.3, 2.1, 1.9], slow: [.36, .42, .48], slowT: [1.3, 1.5, 1.7], air: true, ground: true, light: [16, 20, 26], desc: ['Chain lightning that slows.', 'Can hit flyers.'] },
    guard:         { name: 'Guard post',    short: 'Guards',    icon: 'guard',   category: 'infantry', color: '#7fa8e8', cost: [80, 90, 150],   range: [3.4, 3.7, 4.0], n: [2, 3, 3],    hp: [62, 90, 135],   dmg: [7, 10, 15],     rate: [7, 6, 5], air: false, ground: true, light: [55, 70, 90], desc: ['Footmen who block', 'and duel on the road.'] },
    frost_obelisk:     { name: 'Frost Obelisk',     short: 'Frost',      category: 'tower',    color: '#5ce1ff', effect: 'frost', cost: [105, 125, 185], range: [5.8, 6.4, 7.0], dmg: [14, 22, 34], rate: [1.55, 1.4, 1.25], slow: [.42, .5, .58], slowT: [2.2, 2.6, 3.0], splash: [1.8, 2.1, 2.5], air: true, ground: true, light: [22, 28, 36], desc: ['Chills foes in a frosty burst.', 'Heavy slow vs ground & air.'] },
    alchemist_vat:     { name: 'Alchemist Vat',     short: 'Alchemist',  category: 'tower',    color: '#6eff62', effect: 'acid',  cost: [95, 115, 175],  range: [6.0, 6.6, 7.2], dmg: [18, 28, 42], rate: [1.9, 1.75, 1.6], splash: [2.0, 2.4, 2.8], dot: [8, 12, 18], dotT: [3.5, 4.0, 4.5], air: false, ground: true, light: [26, 32, 42], desc: ['Lobs acidic toxin pools.', 'Deals splash & damage over time.'] },
    ballista_bastion:  { name: 'Ballista Bastion',  short: 'Ballista',   category: 'tower',    color: '#d9b57e', effect: 'bolt',  cost: [125, 155, 225], range: [8.4, 9.2, 10.0], dmg: [42, 66, 98], rate: [1.75, 1.55, 1.38], air: true,  ground: true, light: [42, 52, 64], desc: ['Heavy siege bolts.', 'High single-target vs ground & air.'] },
    pyre_brazier:      { name: 'Pyre Brazier',      short: 'Pyre',       category: 'tower',    color: '#ff5e28', effect: 'fire',  cost: [130, 160, 230], range: [5.4, 6.0, 6.6],  dmg: [24, 38, 56], rate: [1.65, 1.5, 1.35], splash: [2.3, 2.7, 3.1], dot: [10, 15, 22], dotT: [3.8, 4.2, 4.6], air: false, ground: true, light: [58, 72, 92], desc: ['Scorching fire brazier.', 'AoE burn — ground targets only.'] },
    war_belfry:        { name: 'War Belfry',        short: 'Belfry',     category: 'tower',    color: '#f2cb57', effect: 'pulse', cost: [140, 175, 250], range: [6.5, 7.2, 8.0],  dmg: [20, 32, 48], rate: [2.4, 2.15, 1.9], splash: [3.2, 3.6, 4.0], slow: [.22, .28, .34], slowT: [1.6, 1.9, 2.2], air: true, ground: true, light: [46, 58, 72], desc: ['Resonating war bell.', 'Shockwave chime slows nearby foes.'] },
    sun_lens:          { name: 'Sun Lens',          short: 'Sun Lens',   category: 'tower',    color: '#ffe86b', effect: 'solar', cost: [165, 205, 290], range: [8.6, 9.5, 10.4], dmg: [56, 86, 128], rate: [1.45, 1.3, 1.15], air: true, ground: true, light: [70, 88, 112], desc: ['Focused solar beam.', 'Sears armored & flying foes alike.'] },
    pikeman_garrison:  { name: 'Pikeman Garrison',  short: 'Pikemen',    category: 'infantry', behavior: 'infantry', unitType: 'pikeman',   color: '#b8c6d8', cost: [95, 115, 175],  range: [3.8, 4.1, 4.5], n: [2, 3, 3], hp: [92, 130, 190], dmg: [11, 16, 23], armorBonus: [1.75, 2.0, 2.25], rate: [7.5, 6.5, 5.5], air: false, ground: true, light: [55, 70, 90], desc: ['Armored halberdiers.', 'Bonus dmg vs armor & bosses.'] },
    musketeer_outpost: { name: 'Musketeer Outpost', short: 'Musketeers', category: 'infantry', behavior: 'infantry', unitType: 'musketeer', color: '#d9954c', cost: [110, 135, 195], range: [6.4, 7.0, 7.6], n: [2, 3, 3], hp: [48, 68, 96],   dmg: [18, 26, 38], rate: [7.0, 6.2, 5.4], fireRate: [1.55, 1.38, 1.2], air: true, ground: true, light: [62, 78, 98], desc: ['Ranged skirmishers by the road.', 'Fire coordinated musket volleys.'] },
    sapper_workshop:   { name: 'Sapper Workshop',   short: 'Sappers',    category: 'infantry', behavior: 'infantry', unitType: 'sapper',    color: '#ff6438', cost: [120, 145, 210], range: [7.0, 8.0, 9.0], n: [1, 1, 2], hp: [36, 48, 64],   dmg: [52, 82, 125], splash: [2.2, 2.55, 2.9], rate: [5.2, 4.4, 3.6], air: false, ground: true, light: [68, 86, 110], desc: ['Sends sappers up the road.', 'Detonates in a huge AoE blast.'] },
    falconry_roost:    { name: 'Falconry Roost',    short: 'Falcons',    category: 'infantry', behavior: 'infantry', unitType: 'falcon',    color: '#5ec9ff', cost: [115, 140, 200], range: [7.2, 8.2, 9.2], n: [2, 3, 3], hp: [60, 80, 110],  dmg: [16, 24, 35], rate: [5.5, 4.8, 4.2], fireRate: [1.85, 1.55, 1.3], air: true, ground: true, light: [48, 62, 78], desc: ['Circling battle falcons.', 'Swoop onto ground & air foes.'] },
    trench_maker:        { name: 'Trench Maker',        short: 'Trench',      category: 'trap', behavior: 'trap', trapType: 'trench',      color: '#9e7c52', cost: [90, 115, 165],  range: [7.5, 8.5, 9.5],  capacity: [3, 4, 5],       dmg: [24, 38, 56], slow: [.35, .35, .35], rate: [6.0, 5.0, 4.0],   durability: [1, 1, 1],     air: false, ground: true, light: [24, 30, 38], desc: ['Cuts a sunken pit across the road.', 'Traps foes; walkers trample them.'] },
    barricade_wright:    { name: 'Barricade Wright',    short: 'Barricade',   category: 'trap', behavior: 'trap', trapType: 'barricade',   color: '#a87d48', cost: [85, 110, 160],  range: [7.5, 8.5, 9.5],  hp: [180, 290, 440],     dmg: [14, 24, 38], rate: [10.0, 8.2, 6.6], durability: [180, 290, 440], air: false, ground: true, light: [26, 32, 42], desc: ['Destructible spiked road wall.', 'Blocks foes & reflects thorns dmg.'] },
    tar_boiler:          { name: 'Tar Boiler',          short: 'Tar Patch',   category: 'trap', behavior: 'trap', trapType: 'tar',         color: '#5c4b3c', cost: [95, 120, 170],  range: [8.0, 9.0, 10.0], patchLen: [3.2, 3.8, 4.4], dmg: [28, 44, 66], slow: [.45, .45, .45], rate: [7.5, 6.2, 5.0], burnDur: [5.0, 6.0, 7.0], durability: [1, 1, 1], air: false, ground: true, light: [30, 38, 48], desc: ['Coats road in slow oily tar.', 'Fire damage ignites the patch!'] },
    springboard_foundry: { name: 'Springboard Foundry', short: 'Springboard', category: 'trap', behavior: 'trap', trapType: 'springboard', color: '#c4a45a', cost: [100, 125, 180], range: [8.0, 9.0, 10.0], knockback: [3.6, 4.6, 5.8], stun: [1.1, 1.45, 1.8], dmg: [18, 30, 46], rate: [3.2, 2.6, 2.1], durability: [1, 1, 1], air: false, ground: true, light: [24, 30, 40], desc: ['Pressure plate flings foes back.', 'Stuns enemies briefly on landing.'] },
    timber_mill:         { name: 'Timber Mill',         short: 'Timber Mill', category: 'trap', behavior: 'trap', trapType: 'timber',      color: '#8f5e35', cost: [110, 140, 195], range: [9.0, 10.5, 12.0], knockback: [2.2, 2.8, 3.4], dmg: [26, 42, 64], rate: [5.5, 4.6, 3.8], durability: [4, 6, 8], speed: [5.8, 6.4, 7.0], air: false, ground: true, light: [28, 36, 46], desc: ['Rolls a spiked log up the road.', 'Knocks back until durability breaks.'] },
    sawblade_workshop:   { name: 'Sawblade Workshop',   short: 'Sawblade',    category: 'trap', behavior: 'trap', trapType: 'sawblade',    color: '#c8d0dc', cost: [125, 155, 220], range: [8.0, 9.0, 10.0],  dmg: [34, 52, 78], shred: [.25, .35, .45], rate: [2.2, 1.9, 1.6], durability: [1, 1, 1], sweepSpd: [2.1, 2.6, 3.1], air: false, ground: true, light: [28, 36, 46], desc: ['Sweeping motorized road saw.', 'Shreds armor & deals contact DPS.'] },
    caltrop_forge:       { name: 'Caltrop Forge',       short: 'Caltrops',    category: 'trap', behavior: 'trap', trapType: 'caltrop',     color: '#9aa2b0', cost: [90, 115, 165],  range: [8.0, 9.0, 10.0],  patchLen: [3.2, 3.8, 4.4], dmg: [16, 25, 38], bleedDur: [3.8, 4.5, 5.2], rate: [6.0, 5.0, 4.0], durability: [14, 20, 28], air: false, ground: true, light: [24, 30, 38], desc: ['Scatters metal spikes on the road.', 'Bleed scales with movement speed.'] },
    powder_keg_shed:     { name: 'Powder Keg Shed',     short: 'Powder Kegs', category: 'trap', behavior: 'trap', trapType: 'powder_keg',  color: '#e85d35', cost: [130, 165, 230], range: [8.5, 9.5, 11.0],  patchLen: [4.2, 5.4, 6.4], count: [2, 4, 6], dmg: [52, 82, 122], splash: [2.1, 2.4, 2.8], stun: [.75, 1.0, 1.25], rate: [9.0, 7.5, 6.0], durability: [2, 4, 6], air: false, ground: true, light: [32, 40, 52], desc: ['Buries 2-6 proximity landmines.', 'AoE blast + stun; mines replenish.'] },
    iron_snare_camp:     { name: 'Iron Snare Camp',     short: 'Iron Snare',  category: 'trap', behavior: 'trap', trapType: 'iron_snare',  color: '#7a8799', cost: [120, 150, 215], range: [8.5, 9.5, 10.5],  dmg: [42, 68, 102], rootDur: [2.6, 3.2, 3.8], vuln: [1.30, 1.30, 1.30], rate: [6.8, 5.6, 4.5], durability: [1, 1, 1], hpThresh: [120, 120, 120], air: false, ground: true, light: [26, 34, 44], desc: ['Jaw-trap for elite/high-HP foes.', 'Roots target & +30% vulnerability.'] },
    arc_pylon_post:      { name: 'Arc Pylon Post',      short: 'Arc Pylon',   category: 'trap', behavior: 'trap', trapType: 'arc_pylon',   color: '#5ce1ff', cost: [135, 170, 240], range: [8.5, 9.5, 11.0],  dmg: [26, 42, 62], jumps: [3, 4, 5], chainR: [4.2, 4.8, 5.4], rate: [1.7, 1.4, 1.15], durability: [1, 1, 1], air: true, ground: true, light: [36, 46, 60], desc: ['Crackling electric road tripwire.', 'Shocks & chains lightning nearby.'] },
    bramble_nursery:     { name: 'Bramble Nursery',     short: 'Brambles',    category: 'trap', behavior: 'trap', trapType: 'bramble',     color: '#56b847', cost: [105, 135, 190], range: [8.0, 9.0, 10.0],  patchLen: [3.4, 4.0, 4.6], dmg: [14, 22, 34], slow: [.40, .45, .50], poisonDur: [3.2, 3.8, 4.4], rate: [8.5, 7.0, 5.6], durability: [120, 185, 270], air: false, ground: true, light: [24, 32, 42], desc: ['Slowing thorny poison vine patch.', 'Kills inside restore durability.'] },
  },

  castleAddons: {
    boiling_oil:     { id: 'boiling_oil',     name: 'Boiling Oil',     slot: 'gatehouse', cost: 140, color: '#ff6c2b', range: 5.5, cd: 2.6, dps: 16, burnT: 3.5, slow: 0.35, slowT: 2.8, desc: 'AoE burn DoT + slow on gate attackers.' },
    iron_portcullis: { id: 'iron_portcullis', name: 'Iron Portcullis', slot: 'gatehouse', cost: 130, color: '#9aa5b5', armor: 0.20, reflect: 0.35, desc: '+20% armor buffer & 35% melee reflection.' },
    sally_port:      { id: 'sally_port',      name: 'Sally Port',      slot: 'gatehouse', cost: 185, color: '#6ea8f0', count: 2, hp: 165, dmg: 22, respawn: 11, desc: 'Deploys 2 elite knights in front of the gate.' },
    rampart_archers: { id: 'rampart_archers', name: 'Rampart Archers', slot: 'rampart',   cost: 150, color: '#e8b04a', range: 13.0, cd: 1.75, dmg: 18, arrows: 3, desc: 'Multi-arrow volleys at medium range.' },
    war_horn:        { id: 'war_horn',        name: 'War Horn',        slot: 'rampart',   cost: 160, color: '#f2c84b', hpThresh: 0.5, dur: 15, cd: 45, speedBuff: 0.30, dmgBuff: 0.20, desc: 'Below 50% HP: towers +30% speed / +20% dmg (15s).' },
    treasury_vault:  { id: 'treasury_vault',  name: 'Treasury Vault',  slot: 'rampart',   cost: 175, color: '#ffd966', interest: 0.05, killBonus: 0.30, radius: 13.5, desc: '+5% gold interest/wave + bonus near-castle kills.' },
    keep_mortar:     { id: 'keep_mortar',     name: 'Keep Mortar',     slot: 'keep',      cost: 210, color: '#ff8a3c', minProg: 0.65, cd: 3.6, dmg: 78, splash: 2.5, desc: 'Long-range splash shells on final third of path.' },
    arcane_ward:     { id: 'arcane_ward',     name: 'Arcane Ward',     slot: 'keep',      cost: 195, color: '#5ce1ff', maxShield: 40, regen: 3.2, pulseR: 7.5, pulseDmg: 38, knockback: 3.2, desc: 'Regenerating shield + knockback pulse when broken.' },
    overcharge_coil: { id: 'overcharge_coil', name: 'Overcharge Coil', slot: 'keep',      cost: 220, color: '#78b8ff', range: 11.0, cd: 2.5, dmg: 30, jumps: 5, slow: 0.28, slowT: 1.2, desc: 'Chain lightning up to 5 targets in inner zone.' },
    moat_spikes:     { id: 'moat_spikes',     name: 'Moat Spikes',     slot: 'perimeter', cost: 145, color: '#c4cdd9', range: 7.2, slow: 0.50, bleedDps: 11, tick: 0.45, desc: '50% slow + bleed around castle approach.' },
  },

  affixes: {
    vampiric: {
      id: 'vampiric',
      name: 'Vampiric',
      short: 'VAMP',
      color: '#e83850',
      rgb: [2.25, 0.28, 0.42],
      desc: 'Drains 60% of melee damage dealt and siphons 10% max HP when nearby allies fall.',
      lifesteal: 0.60,
      deathSiphonPct: 0.10,
      siphonRange: 3.4,
    },
    mirror_plated: {
      id: 'mirror_plated',
      name: 'Mirror-Plated',
      short: 'MIRR',
      color: '#7ce2ff',
      rgb: [0.85, 1.95, 2.55],
      desc: 'Deflects 28% of ranged & arcane damage and jolts attacking towers (-18% fire rate, 1.8s).',
      rangedReduce: 0.28,
      reflectSlow: 0.18,
      reflectDur: 1.8,
      reflectCd: 2.5,
    },
    frostbound: {
      id: 'frostbound',
      name: 'Frostbound',
      short: 'FRST',
      color: '#5cc8ff',
      rgb: [0.55, 1.65, 2.65],
      desc: '65% slow resistance; chilling aura slows nearby towers (-15% fire rate) & footmen.',
      slowResist: 0.65,
      auraRange: 3.8,
      towerSlow: 0.15,
      auraDur: 1.4,
    },
    volatile: {
      id: 'volatile',
      name: 'Volatile',
      short: 'VOLA',
      color: '#ff7c2b',
      rgb: [2.65, 1.12, 0.22],
      desc: '+12% move speed; erupts on death in a fiery blast damaging infantry & road traps.',
      spdBonus: 0.12,
      blastR: 2.45,
      blastDmg: 32,
      menDmg: 30,
      trapDmg: 60,
    },
    juggernaut: {
      id: 'juggernaut',
      name: 'Juggernaut',
      short: 'JUGG',
      color: '#f2c44d',
      rgb: [2.35, 1.78, 0.36],
      desc: '+45% max HP, +12% size, 75% CC/knockback resist, fling immunity, +50% siege damage.',
      hpMul: 1.45,
      scaleMul: 1.12,
      ccResist: 0.75,
      siegeBonus: 1.5,
    },
  },
};

for (const _enemyId of Object.keys(REGISTRIES.enemies)) {
  if (!REGISTRIES.enemies[_enemyId].rigTemplate) {
    REGISTRIES.enemies[_enemyId].rigTemplate = _enemyId;
  }
}

window.__cwRegistries = REGISTRIES;

function regToRGB(v, fallback) {
  if (v === undefined || v === null) return fallback ? fallback.slice() : [1, 1, 1];
  if (Array.isArray(v)) return [v[0], v[1], v[2]];
  return C(v);
}

function regGetBiome(biomeId) {
  if (!biomeId) return null;
  if (REGISTRIES.biomes[biomeId]) return REGISTRIES.biomes[biomeId];
  const low = String(biomeId).toLowerCase();
  for (const k in REGISTRIES.biomes) {
    const b = REGISTRIES.biomes[k];
    if (k.toLowerCase() === low || (b.key && b.key.toLowerCase() === low) || (b.name && b.name.toLowerCase() === low)) return b;
  }
  return null;
}

function regGetBiomeWeather(b) {
  return (b && (b.weather || b.wx)) || REGISTRIES.biomes.ashen.weather;
}

function regGetLevel(levelId) {
  const key = levelId === undefined || levelId === null ? String(G.level) : String(levelId);
  let lvl = REGISTRIES.levels[key] || null;
  if (!lvl) {
    const num = Number(key);
    if (isFinite(num) && num >= 0) {
      const keys = Object.keys(REGISTRIES.levels);
      if (keys.length) lvl = REGISTRIES.levels[keys[num % keys.length]];
    }
  }
  if (lvl) ensureLevelEnv(lvl);
  return lvl;
}

function regGetTower(towerId) {
  if (!towerId || !REGISTRIES.towers) return null;
  return REGISTRIES.towers[towerId] || null;
}

function regPaletteFor(bio) {
  const p = Object.assign({}, COL0);
  if (bio && bio.col) {
    for (const k in bio.col) p[k] = regToRGB(bio.col[k], COL0[k]);
  }
  return p;
}

function _regRatio(nextC, baseC) {
  return [
    clamp((nextC[0] + 0.04) / (baseC[0] + 0.04), 0.25, 3.5),
    clamp((nextC[1] + 0.04) / (baseC[1] + 0.04), 0.25, 3.5),
    clamp((nextC[2] + 0.04) / (baseC[2] + 0.04), 0.25, 3.5),
  ];
}

function recolorBoardMaterials(B, bio) {
  if (!B || !B.group) return;
  const baseP = B.bakedCol || COL0;
  const nextP = regPaletteFor(bio);
  const layerRatios = {
    [L_DIRT]: _regRatio(mixC(nextP.earth, nextP.grass, 0.5), mixC(baseP.earth, baseP.grass, 0.5)),
    [L_COBBLE]: _regRatio(nextP.road, baseP.road),
    [L_ROCK]: _regRatio(mixC(nextP.stoneD, nextP.stone, 0.6), mixC(baseP.stoneD, baseP.stone, 0.6)),
    [L_MASON]: _regRatio(nextP.stone, baseP.stone),
    [L_THATCH]: _regRatio(nextP.leaf, baseP.leaf),
  };
  if (MAT.water) {
    const wA = bio.watA || [.012, .02, .03];
    MAT.water.color.setRGB(wA[0], wA[1], wA[2]);
  }
  B.group.traverse(obj => {
    if (!obj.isMesh || !obj.geometry || !obj.userData || !obj.userData.cwBaseColor) return;
    const colAttr = obj.geometry.getAttribute('color');
    const surfAttr = obj.geometry.getAttribute('aSurf');
    if (!colAttr || !surfAttr) return;
    const src = obj.userData.cwBaseColor;
    const dst = colAttr.array;
    const surf = surfAttr.array;
    const nVerts = colAttr.count;
    for (let i = 0; i < nVerts; i++) {
      const s4 = i * 4;
      const emis = surf[s4 + 3];
      const i3 = i * 3;
      if (emis > 0.05) {
        dst[i3] = src[i3];
        dst[i3 + 1] = src[i3 + 1];
        dst[i3 + 2] = src[i3 + 2];
        continue;
      }
      const layer = Math.round(surf[s4]);
      const r = layerRatios[layer];
      if (r) {
        dst[i3] = clamp(src[i3] * r[0], 0, 2);
        dst[i3 + 1] = clamp(src[i3 + 1] * r[1], 0, 2);
        dst[i3 + 2] = clamp(src[i3 + 2] * r[2], 0, 2);
      } else {
        dst[i3] = src[i3];
        dst[i3 + 1] = src[i3 + 1];
        dst[i3 + 2] = src[i3 + 2];
      }
    }
    colAttr.needsUpdate = true;
  });
}

// Hot-reload hook 1: Live biome update (fog, directional lights, ground/path materials, weather)
function applyBiome(biomeId, opts) {
  const bio = typeof biomeId === 'object' && biomeId ? biomeId : regGetBiome(biomeId);
  if (!bio) {
    console.warn('[Cinderwatch] Unknown biomeId:', biomeId);
    return false;
  }
  const B = G.B;
  const instant = !opts || opts.instant !== false;
  if (B) {
    B.bio = bio;
    applyBiomePalette(bio);
    recolorBoardMaterials(B, bio);
    setBiomeLook(B, instant);
    // Keep Three.js scene fog synchronized if attached or configured
    if (R.scene && R.scene.fog) {
      const fogCfg = bio.fog || {};
      const fc = fogCfg.color !== undefined ? fogCfg.color : bio.mistAmb;
      const rgb = regToRGB(fc, [.05, .08, .14]);
      R.scene.fog.color.setRGB(rgb[0], rgb[1], rgb[2]);
      if ('density' in R.scene.fog) {
        R.scene.fog.density = fogCfg.density !== undefined ? fogCfg.density : (bio.mist ? bio.mist[2] * 0.025 : 0.015);
      }
    }
    if (bio.fog) {
      const a = R.mats.atmo.uniforms;
      if (bio.fog.color !== undefined) {
        const rgb = regToRGB(bio.fog.color, bio.mistAmb);
        a.uMistAmb.value.set(rgb[0], rgb[1], rgb[2]);
        if (LOOK.cur) LOOK.cur.mAmb = rgb.slice();
        if (LOOK.to) LOOK.to.mAmb = rgb.slice();
      }
      if (bio.fog.density !== undefined) {
        a.uMist.value.z = bio.fog.density;
        if (LOOK.cur) LOOK.cur.mist[2] = bio.fog.density;
        if (LOOK.to) LOOK.to.mist[2] = bio.fog.density;
      }
    }
    const wxCfg = regGetBiomeWeather(bio);
    if (wxCfg && WX.u) setWeather(wxCfg, instant);
    LT.beaconMul = bio.beacon || 1;
    LT.shadowsAt = -1;
  } else {
    applyBiomePalette(bio);
    const wxCfg = regGetBiomeWeather(bio);
    if (wxCfg && WX.u) setWeather(wxCfg, instant);
  }
  return true;
}

// Hot-reload hook 2: Rebuild current level geometry, road spline, clickable build pads, clear active towers
function rebuildLevel(levelId, opts) {
  const key = levelId === undefined || levelId === null ? String(G.level) : String(levelId);
  const lvl = regGetLevel(key);
  if (!lvl) {
    console.warn('[Cinderwatch] Unknown levelId:', levelId);
    return null;
  }
  const oldB = G.B;
  // Clear active monsters, footmen, projectiles, stuck arrows, active towers
  for (const m of G.mons) { if (!m.dead) removeMonster(m); }
  for (const f of G.men) { f.dead = f.gone = true; f.alive = false; if (f.flame) { removeFlame(f.flame); f.flame = null; } }
  G.mons.length = 0; G.men.length = 0; G.arrows.length = 0; G.shells.length = 0; G.stuck.length = 0;
  for (const t of G.towers) t.dispose();
  G.towers.length = 0;
  for (let i = 0; i < LT.emitters.length; i++) LT.emitters[i] = null;
  if (oldB) {
    // Explicitly clear path meshes & pad meshes before disposing board
    if (oldB.pathGroup) {
      oldB.pathGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      if (oldB.pathGroup.parent) oldB.pathGroup.parent.remove(oldB.pathGroup);
    }
    if (oldB.pathMeshes) {
      for (const pm of oldB.pathMeshes) { if (pm.geometry) pm.geometry.dispose(); if (pm.parent) pm.parent.remove(pm); }
      oldB.pathMeshes.length = 0;
    }
    if (oldB.padGroup) {
      oldB.padGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      if (oldB.padGroup.parent) oldB.padGroup.parent.remove(oldB.padGroup);
    }
    if (oldB.padMeshes) {
      for (const pm of oldB.padMeshes) { if (pm.geometry) pm.geometry.dispose(); if (pm.parent) pm.parent.remove(pm); }
      oldB.padMeshes.length = 0;
    }
    if (oldB.flames) { for (const f of oldB.flames) removeFlame(f); oldB.flames.length = 0; }
    clearDebris();
    disposeBoard(oldB);
  }
  clearFX();
  const parsedIdx = Number(key);
  G.levelId = String(lvl.id !== undefined ? lvl.id : key);
  G.level = isFinite(parsedIdx) ? parsedIdx : (lvl.index || 0);
  const useSeed = lvl.seed !== null && lvl.seed !== undefined ? Number(lvl.seed) : (oldB ? oldB.seed : G.boardSeed);
  const useBoardIdx = oldB ? oldB.index : G.boardIndex;
  const B = G.B = buildBoard(useSeed, useBoardIdx, { levelDef: lvl, levelId: G.levelId });
  R.scene.add(B.group);
  activateBoard(B, true);
  UI.closeMenu();
  UI.hover = null;
  if (UI.gp) UI.gp.sel = -1;
  LT.shadowsAt = -1;
  beginBattle(true, lvl);
  if (opts && opts.banner !== false && UI.banner) {
    UI.banner(lvl.name || B.bio.name, 2.6, false);
  }
  return B;
}

// Hot-reload hook 3: Sync live enemy stats to active instances (new spawns always read REGISTRIES.enemies directly)
function syncEnemyStats(enemyId) {
  const targets = enemyId ? [String(enemyId)] : Object.keys(REGISTRIES.enemies);
  let updated = 0;
  for (const id of targets) {
    const def = REGISTRIES.enemies[id];
    if (!def) continue;
    for (const m of G.mons) {
      if (m.dead || m.type !== id) continue;
      m.def = def;
      m.rigTemplate = def.rigTemplate || id;
      if (typeof syncBossRigForMonster === 'function') syncBossRigForMonster(m);
      m.scale = def.scale * (m.scaleVar || 1);
      m.rad = def.rad * (m.radMul || 1);
      m.mass = def.mass;
      m.hitH = def.hitH;
      m.fly = !!(def.fly || def.isFlying);
      const effSpd = def.spd * (m.spdMul || 1) * (1 - (m.slowF || 0)) * (1 + (m.haste || 0));
      m.spdNow = effSpd;
      m.vf = Math.min(m.vf, effSpd);
      const bt = G.B && G.B.bio && G.B.bio.tints;
      if (m.type !== 'skel' || def.tint) m.tint = (bt && bt[id]) || def.tint || null;
      if (def.glow) { m.glowL = true; m.lI = def.glow; }
      if (typeof applyMonsterAffixes === 'function') {
        const defAff = Array.isArray(def.affixes) ? def.affixes : (def.affix && def.affix !== 'none' ? [def.affix] : []);
        applyMonsterAffixes(m, defAff, true);
      }
      updated++;
    }
  }
  return updated;
}
