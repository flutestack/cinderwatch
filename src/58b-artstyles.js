
// Art Style / Full 3D World Transformation Engine for Holdfast (src/58b-artstyles.js)
// Registers 10 handcrafted visual themes with complete worldProfile definitions in
// window.__cwArtStyles, syncs them into REGISTRIES.biomes, tags scene meshes with
// userData.styleRole, and performs full live 3D world swaps (scenery, water, bridges,
// architecture colors/shading/outlines, beacon emissives, weather, lighting, and UI).

const ART_STYLE_STORAGE_KEY = 'cinderwatch.artStyle.v1';

const ART_STYLE_ORDER = [
  'ashen',
  'frost',
  'fen',
  'ember',
  'dunes',
  'sakura',
  'obsidian',
  'sunlit',
  'crimson',
  'verdant',
];

const ART_STYLE_OPTIONS = {
  swapScenery: true,
  reskinArchitecture: true,
  swapWaterBridges: true,
  shadingOverride: 'auto', // 'auto' | 'pbr' | 'toon' | 'flat' | 'wireframe'
  outlineOverride: 'auto', // 'auto' | 'on' | 'off'
};
window.__cwArtStyleOptions = ART_STYLE_OPTIONS;

const EXTRA_BIOME_SKINS = {
  sakura: {
    key: 'sakura', name: 'Moonlit Sakura',
    col: { stone: 0x7e768c, stoneD: 0x4d465c, stoneL: 0xb2a8c2, earth: 0x4c4054, earthD: 0x302638, grass: 0x5d4c68, grassD: 0x42344e, moss: 0x725978, road: 0x988ca6, roadD: 0x6a5e78, mud: 0x3d3246, bark: 0x3a2834, tuftA: 0x8a6486, tuftB: 0xd992b4, leaf: 0xd97ea6, leafL: 0xffb3cf },
    strata: [0x887c9a, 0x463d56, 0x6b5878, 0xa89ab8, 0x574868, 0x78688a, 0xc9b8d4, 0x4d405c],
    hemi: [0xd9a2cf, 0x261d34, 1.18], moon: [0xffd8ea, 1.48], fill: [0x7e62b5, .36], moonPos: [16, 42, -34],
    clear: [.010, .006, .016], mistAmb: [.12, .08, .15], mist: [-.25, .48, .82, .11], sky: [.035, .020, .052], lift: [.018, .012, .028], sat: 1.04, expo: .98, sprAmb: [.11, .08, .13],
    cover: [.35, .62, .45, .55], coverCol: [.78, .56, .68], coverP: [.82, .55, .2, 0],
    wat: [0, 1, 1, 0], watA: [.024, .018, .042], watB: [.42, .32, .52], fall: [0, 1, 1, 0], fallA: [.04, .03, .065], fallB: [.46, .34, .56], spray: 'water',
    relief: [1.55, .45, .95, 0], puddles: 10, ponds: 2, sway: 1.15, wind: .95, beacon: 1.05,
    weather: { n: [.36, .18], velA: [.85, -.55, .35], swayA: [.9, 1.1], sizeA: [.045, .08], colA: [1.15, .72, .88, 1], alA: [.92, 0, .08], yA: [-2, 14], velB: [.5, -.35, .25], swayB: [1.2, .9], sizeB: [.03, .055], colB: [1.3, .88, 1.05, 0], alB: [.75, 1.2, .1], yB: [-1, 10], amb: [.24, .16, .26] },
    mobs: { ghoul: 1.3, wraith: 1.8, wisp: 1.4, necro: 1.2 }, early: { wraith: 3, wisp: 3 }, boss: ['queen', 'giant'], tints: { wisp: [1.3, .7, 1.15] }, wispHex: 0xff9ec4,
    trees: [['tree', 14, 2.6, 4.6]], stumps: 5, rocks: 62, tufts: 280, webs: 2,
  },
  obsidian: {
    key: 'obsidian', name: 'Obsidian Rift',
    col: { stone: 0x3b364d, stoneD: 0x201d2e, stoneL: 0x625980, earth: 0x262133, earthD: 0x161221, grass: 0x332a46, grassD: 0x221b30, moss: 0x4b386b, road: 0x524a68, roadD: 0x342e45, mud: 0x1d1729, bark: 0x1c1526, tuftA: 0x4b366a, tuftB: 0x8b62c4, leaf: 0x3e2a5c, leafL: 0x6d4aa0 },
    strata: [0x3c3452, 0x1d182b, 0x583c7a, 0x2b243d, 0x6e4898, 0x221c33, 0x4f456b, 0x322247],
    hemi: [0x7e66cc, 0x1e132c, 1.16], moon: [0xc8b2ff, 1.45], fill: [0x9c4cff, .34], moonPos: [14, 44, -34],
    clear: [.006, .003, .014], mistAmb: [.08, .05, .16], mist: [-.28, .48, .88, .12], sky: [.024, .012, .055], lift: [.016, .010, .034], sat: 1.06, expo: 1.02, sprAmb: [.08, .05, .14],
    cover: [.55, .65, .7, .55], coverCol: [.22, .15, .34], coverP: [.88, .42, .35, 0],
    wat: [2, .6, 1.2, .4], watA: [.10, .03, .22], watB: [.28, .12, .52], fall: [2, .45, 1.1, 0], fallA: [.95, .36, 1.85], fallB: [.18, .08, .34], spray: 'lava',
    relief: [1.8, .65, 1.05, 0], puddles: 4, ponds: 2, sway: .8, wind: 1.0, bankGlow: 1, vein: 1, beacon: 1.1,
    weather: { n: [.24, .18], velA: [.2, .55, .12], swayA: [.8, .9], sizeA: [.032, .06], colA: [1.5, .75, 2.5, 0], alA: [.95, 1.9, .2], yA: [-2, 12], velB: [.35, -.3, .2], swayB: [.6, .7], sizeB: [.03, .055], colB: [.42, .34, .56, 1], alB: [.7, 0, 0], yB: [-2, 14], amb: [.22, .14, .34] },
    mobs: { wraith: 2.0, necro: 1.8, golem: 1.5, wisp: 1.8 }, early: { wraith: 2, wisp: 3 }, boss: ['colossus', 'giant'], tints: { wisp: [1.1, .6, 1.8], golem: [.9, .7, 1.5] }, wispHex: 0xb97dff,
    trees: [['charred', 10, 2.6, 4.4]], stumps: 5, rocks: 78, tufts: 90, webs: 2,
  },
  sunlit: {
    key: 'sunlit', name: 'Golden Citadel',
    col: { stone: 0xc2a882, stoneD: 0x8a7254, stoneL: 0xe6d2b0, earth: 0x9c825a, earthD: 0x6f5a3e, grass: 0x7e8a4a, grassD: 0x5c6834, moss: 0x6f8242, road: 0xc6b08a, roadD: 0x948060, mud: 0x66523a, bark: 0x523c28, tuftA: 0x829046, tuftB: 0xc8b464, leaf: 0x4c6e32, leafL: 0x7fa046 },
    strata: [0xc6a87c, 0x8a6c4c, 0xdcc296, 0x765c42, 0xb89668, 0x9c7c56, 0xebd6b0, 0x7c6248],
    hemi: [0xffe0a8, 0x4a3b28, 1.28], moon: [0xfff0c8, 1.72], fill: [0xd99044, .38], moonPos: [22, 36, -30],
    clear: [.016, .011, .007], mistAmb: [.16, .12, .07], mist: [-.35, .36, .58, .08], sky: [.055, .038, .022], lift: [.022, .016, .010], sat: 1.04, expo: .92, sprAmb: [.14, .11, .07],
    cover: [.25, .5, .3, .4], coverCol: [.65, .56, .34], coverP: [.75, .55, .15, 0],
    wat: [0, 1, 1, 0], watA: [.018, .048, .062], watB: [.34, .48, .54], fall: [0, 1, 1, 0], fallA: [.035, .072, .09], fallB: [.34, .48, .56], spray: 'water',
    relief: [1.5, .4, .95, .2], puddles: 6, ponds: 2, sway: 1.05, wind: .9, beacon: .9,
    weather: { n: [.16, .12], velA: [.42, .06, .22], swayA: [1.1, .6], sizeA: [.035, .06], colA: [1.45, 1.22, .62, 0], alA: [.85, 1.1, .05], yA: [.4, 7.5], velB: [.35, -.08, .18], swayB: [.7, .5], sizeB: [.025, .045], colB: [1.1, .95, .7, 1], alB: [.5, 0, 0], yB: [-1, 8], amb: [.24, .20, .12] },
    mobs: { knight: 1.8, brute: 1.4, golem: 1.4, gargoyle: 1.5 }, early: { knight: 3, gargoyle: 4 }, boss: ['king', 'ogre'], tints: { wisp: [1.5, 1.2, .5] }, wispHex: 0xffd86b,
    trees: [['tree', 12, 2.6, 4.4], ['palm', 3, 2.8, 4.2]], stumps: 4, rocks: 56, tufts: 260, webs: 1,
  },
  crimson: {
    key: 'crimson', name: 'Bloodmoon Keep',
    col: { stone: 0x523f44, stoneD: 0x2e2126, stoneL: 0x7a6268, earth: 0x3b262a, earthD: 0x24161a, grass: 0x4a292e, grassD: 0x30191d, moss: 0x5c2e34, road: 0x695054, roadD: 0x463236, mud: 0x2b181b, bark: 0x241517, tuftA: 0x5a282e, tuftB: 0x8f3c42, leaf: 0x6b2028, leafL: 0x9c323c },
    strata: [0x583a40, 0x2c1c20, 0x742d34, 0x3b262c, 0x8a383e, 0x2a1b1f, 0x6b4b52, 0x442228],
    hemi: [0xc45864, 0x291116, 1.15], moon: [0xff8c94, 1.58], fill: [0xb82c3a, .36], moonPos: [20, 34, -34],
    clear: [.012, .003, .005], mistAmb: [.15, .045, .06], mist: [-.26, .48, .88, .12], sky: [.045, .010, .016], lift: [.024, .008, .012], sat: 1.05, expo: .96, sprAmb: [.13, .05, .06],
    cover: [.55, .68, .6, .5], coverCol: [.24, .08, .10], coverP: [.86, .45, .3, 0],
    wat: [2, .75, 1.1, .3], watA: [.18, .02, .03], watB: [.38, .06, .08], fall: [2, .5, 1.0, 0], fallA: [1.35, .18, .22], fallB: [.26, .04, .05], spray: 'lava',
    relief: [1.75, .55, 1.05, 0], puddles: 6, ponds: 2, sway: .9, wind: 1.1, bankGlow: 1, beacon: 1.12,
    weather: { n: [.30, .14], velA: [.4, -.46, .2], swayA: [.6, .8], sizeA: [.035, .07], colA: [.42, .24, .28, 1], alA: [.85, 0, 0], yA: [-2, 14], velB: [.22, .65, .15], swayB: [.75, .9], sizeB: [.03, .055], colB: [2.4, .35, .42, 0], alB: [1, 2.0, .25], yB: [-2, 11], amb: [.34, .12, .15] },
    mobs: { bat: 2.0, ghoul: 1.8, wolf: 1.6, knight: 1.5, gargoyle: 1.8 }, early: { bat: 2, gargoyle: 4 }, boss: ['giant', 'colossus'], tints: { wisp: [1.7, .35, .45] }, wispHex: 0xff4d62,
    trees: [['charred', 8, 2.6, 4.4], ['tree', 6, 2.5, 4.2]], stumps: 6, rocks: 68, tufts: 160, webs: 5,
  },
  verdant: {
    key: 'verdant', name: 'Emerald Highlands',
    col: { stone: 0x768582, stoneD: 0x4b5856, stoneL: 0xa2b4b0, earth: 0x4c5442, earthD: 0x30382a, grass: 0x3b784e, grassD: 0x265436, moss: 0x448c58, road: 0x868a7a, roadD: 0x5c6256, mud: 0x343c2e, bark: 0x3b2f24, tuftA: 0x3f8854, tuftB: 0x78bd76, leaf: 0x286b42, leafL: 0x4aa468 },
    strata: [0x6e807a, 0x3b4a46, 0x566b5e, 0x829992, 0x465850, 0x5f786c, 0x9ab0a8, 0x3f504a],
    hemi: [0x78c8b8, 0x1e3228, 1.22], moon: [0xc6f4e4, 1.52], fill: [0x3c9e88, .34], moonPos: [14, 46, -32],
    clear: [.004, .011, .010], mistAmb: [.06, .13, .12], mist: [-.22, .46, .74, .11], sky: [.018, .048, .044], lift: [.010, .022, .020], sat: 1.02, expo: 1.0, sprAmb: [.06, .11, .10],
    cover: [.55, .65, .7, .5], coverCol: [.14, .32, .20], coverP: [.82, .45, .28, 0],
    wat: [0, 1, 1, 0], watA: [.012, .052, .058], watB: [.22, .52, .56], fall: [0, 1, 1, 0], fallA: [.024, .072, .082], fallB: [.26, .52, .58], spray: 'water',
    relief: [1.65, .45, 1.0, 0], puddles: 12, ponds: 3, sway: 1.15, wind: 1.0, beacon: .96,
    weather: { n: [.44, .12], velA: [-.45, -5.8, .25], swayA: [.12, .7], sizeA: [.02, .035], colA: [.65, .95, .90, .85], alA: [.52, 0, 1.5], yA: [-2, 15], velB: [.2, .12, .12], swayB: [1.1, .6], sizeB: [.04, .07], colB: [.75, 1.65, 1.1, 0], alB: [.75, 1.1, .05], yB: [.4, 5.5], amb: [.14, .24, .22] },
    mobs: { wolf: 1.8, toad: 1.8, slime: 1.5, brute: 1.4, wisp: 1.5 }, early: { wolf: 2, toad: 3 }, boss: ['ogre', 'queen'], tints: { wisp: [.45, 1.5, 1.15], golem: [.65, 1.15, .9] }, wispHex: 0x5ef0b4,
    trees: [['pine', 10, 2.7, 5.0], ['willow', 6, 2.8, 4.4]], stumps: 6, rocks: 54, tufts: 380, webs: 2,
  },
};

const ART_STYLE_META = {
  ashen: {
    id: 'ashen', name: 'Ashen Pass', swatch: '#e8b04a', accent: '#e8b04a', glow: 'rgba(232, 176, 74, 0.34)', desc: 'Moonlit slate & warm beacon embers',
    ui: { bg: 'rgba(9, 11, 17, 0.78)', surface: 'rgba(18, 21, 31, 0.86)', border: 'rgba(232, 176, 74, 0.34)', accent: '#e8b04a', accentSoft: 'rgba(232, 176, 74, 0.16)', text: '#f3ead8', muted: '#a79d8a' },
    worldProfile: {
      treeStyle: 'charred_pine',
      landmarkStyle: 'obsidian_spire',
      bridgeStyle: 'stone_arch',
      waterStyle: 'dark_river',
      shadingMode: 'pbr',
      outlineEdges: false,
      treeColors: { trunk: 0x2a2420, foliage: 0x3b443d, foliageAlt: 0x2b302c, accent: 0xe8943a },
      landmarkColors: { base: 0x3c3e48, body: 0x232630, trim: 0x6a6e7c, emissive: 0xe8b04a },
      architecture: { wallColor: 0x6c707a, trimColor: 0xb98a42, trimMetalness: 0.65, emissiveColor: 0xffa63d, roadColor: 0x6e6a64, cliffColor: 0x484b54 },
    },
  },
  frost: {
    id: 'frost', name: 'Frostfall', swatch: '#7ec8ff', accent: '#7ec8ff', glow: 'rgba(126, 200, 255, 0.34)', desc: 'Glacial peaks & crisp midnight snowfall',
    ui: { bg: 'rgba(8, 13, 22, 0.78)', surface: 'rgba(14, 23, 38, 0.86)', border: 'rgba(126, 200, 255, 0.34)', accent: '#7ec8ff', accentSoft: 'rgba(126, 200, 255, 0.16)', text: '#edf6ff', muted: '#95adc4' },
    worldProfile: {
      treeStyle: 'snow_pine',
      landmarkStyle: 'ice_crystal',
      bridgeStyle: 'stone_arch',
      waterStyle: 'frozen_ice',
      shadingMode: 'pbr',
      outlineEdges: false,
      treeColors: { trunk: 0x4a3d34, foliage: 0x2b4a4b, foliageAlt: 0xdceeff, accent: 0x9cd8ff },
      landmarkColors: { base: 0x7088a4, body: 0x78c4f4, trim: 0xd8f0ff, emissive: 0x7ec8ff },
      architecture: { wallColor: 0x9eb2c8, trimColor: 0x79b8e8, trimMetalness: 0.55, emissiveColor: 0x78d2ff, roadColor: 0xa4b4c6, cliffColor: 0x5c728a },
    },
  },
  fen: {
    id: 'fen', name: 'Mirefen', swatch: '#6ee68a', accent: '#6ee68a', glow: 'rgba(110, 230, 138, 0.32)', desc: 'Noir bog silhouettes & glowing streetlamps',
    ui: { bg: 'rgba(8, 15, 13, 0.78)', surface: 'rgba(14, 26, 22, 0.86)', border: 'rgba(110, 230, 138, 0.32)', accent: '#6ee68a', accentSoft: 'rgba(110, 230, 138, 0.15)', text: '#e8f5ec', muted: '#92ad9c' },
    worldProfile: {
      treeStyle: 'noir_leafless',
      landmarkStyle: 'noir_streetlamp',
      bridgeStyle: 'timber',
      waterStyle: 'dark_river',
      shadingMode: 'flat',
      outlineEdges: 0x10281d,
      treeColors: { trunk: 0x242824, foliage: 0x2b3e30, foliageAlt: 0x1f2b22, accent: 0x6ee68a },
      landmarkColors: { base: 0x222a26, body: 0x1c2220, trim: 0x42564a, emissive: 0x7fffa4 },
      architecture: { wallColor: 0x4a5950, trimColor: 0x5a9e74, trimMetalness: 0.45, emissiveColor: 0x6ee68a, roadColor: 0x4c5448, cliffColor: 0x2e3b34 },
    },
  },
  ember: {
    id: 'ember', name: 'Emberscar', swatch: '#ff6830', accent: '#ff6830', glow: 'rgba(255, 104, 48, 0.38)', desc: 'Volcanic basalt, iron foundry & rising ash',
    ui: { bg: 'rgba(15, 9, 9, 0.80)', surface: 'rgba(28, 16, 15, 0.88)', border: 'rgba(255, 104, 48, 0.38)', accent: '#ff733d', accentSoft: 'rgba(255, 104, 48, 0.18)', text: '#faece4', muted: '#b5998c' },
    worldProfile: {
      treeStyle: 'soot_pine',
      landmarkStyle: 'brass_smokestack',
      bridgeStyle: 'iron_truss',
      waterStyle: 'dark_river',
      shadingMode: 'pbr',
      outlineEdges: false,
      treeColors: { trunk: 0x241a18, foliage: 0x3a2824, foliageAlt: 0x593022, accent: 0xff6830 },
      landmarkColors: { base: 0x362a26, body: 0x4e3b30, trim: 0xc98a42, emissive: 0xff6830 },
      architecture: { wallColor: 0x463938, trimColor: 0xc97b3a, trimMetalness: 0.82, emissiveColor: 0xff5a22, roadColor: 0x4e3e3a, cliffColor: 0x322626 },
    },
  },
  dunes: {
    id: 'dunes', name: 'Duskmesa', swatch: '#e0a458', accent: '#e0a458', glow: 'rgba(224, 164, 88, 0.34)', desc: 'Twilight sandstone canyons & oasis palms',
    ui: { bg: 'rgba(15, 11, 10, 0.78)', surface: 'rgba(28, 21, 18, 0.86)', border: 'rgba(224, 164, 88, 0.35)', accent: '#e5aa5e', accentSoft: 'rgba(224, 164, 88, 0.17)', text: '#f6ebd9', muted: '#b4a18c' },
    worldProfile: {
      treeStyle: 'desert_palm',
      landmarkStyle: 'sandstone_obelisk',
      bridgeStyle: 'timber',
      waterStyle: 'oasis_turquoise',
      shadingMode: 'toon',
      outlineEdges: 0x382414,
      treeColors: { trunk: 0x7a5638, foliage: 0x4b7844, foliageAlt: 0x6c964e, accent: 0xe6a850 },
      landmarkColors: { base: 0xa88254, body: 0xd4aa74, trim: 0xe8c474, emissive: 0x3de0cc },
      architecture: { wallColor: 0xc29868, trimColor: 0xdba44a, trimMetalness: 0.42, emissiveColor: 0xffb84d, roadColor: 0xb89464, cliffColor: 0x9c6640 },
    },
  },
  sakura: {
    id: 'sakura', name: 'Moonlit Sakura', swatch: '#f497b6', accent: '#f497b6', glow: 'rgba(244, 151, 182, 0.36)', desc: 'Indigo twilight, torii gates & cherry blossoms',
    ui: { bg: 'rgba(14, 10, 20, 0.78)', surface: 'rgba(25, 18, 36, 0.86)', border: 'rgba(244, 151, 182, 0.35)', accent: '#f497b6', accentSoft: 'rgba(244, 151, 182, 0.16)', text: '#f9edf3', muted: '#b39eb0' },
    worldProfile: {
      treeStyle: 'sakura',
      landmarkStyle: 'torii_arch',
      bridgeStyle: 'timber',
      waterStyle: 'sparkling_blue',
      shadingMode: 'toon',
      outlineEdges: 0x261428,
      treeColors: { trunk: 0x3e2a34, foliage: 0xf497b6, foliageAlt: 0xffc6da, accent: 0xff85ad },
      landmarkColors: { base: 0x4a4254, body: 0xc83c48, trim: 0x221b26, emissive: 0xffb4cc },
      architecture: { wallColor: 0x988ea8, trimColor: 0xd94b5b, trimMetalness: 0.32, emissiveColor: 0xff9ec4, roadColor: 0xa496b4, cliffColor: 0x5c4f70 },
    },
  },
  obsidian: {
    id: 'obsidian', name: 'Obsidian Rift', swatch: '#b37aff', accent: '#b37aff', glow: 'rgba(179, 122, 255, 0.36)', desc: 'Synth-arcane monoliths, neon grid & rift palms',
    ui: { bg: 'rgba(10, 8, 18, 0.80)', surface: 'rgba(20, 15, 34, 0.88)', border: 'rgba(179, 122, 255, 0.36)', accent: '#b985ff', accentSoft: 'rgba(179, 122, 255, 0.17)', text: '#f2ebff', muted: '#a599bd' },
    worldProfile: {
      treeStyle: 'neon_palm',
      landmarkStyle: 'neon_monolith',
      bridgeStyle: 'neon_grid',
      waterStyle: 'neon_grid',
      shadingMode: 'pbr',
      outlineEdges: 0xb985ff,
      treeColors: { trunk: 0x241938, foliage: 0x9f52ff, foliageAlt: 0x28f0ff, accent: 0xff45c6 },
      landmarkColors: { base: 0x1a1428, body: 0x281e42, trim: 0x3ef0ff, emissive: 0xc878ff },
      architecture: { wallColor: 0x382f52, trimColor: 0x9e6aff, trimMetalness: 0.88, emissiveColor: 0xbd6eff, roadColor: 0x483d66, cliffColor: 0x241c38 },
    },
  },
  sunlit: {
    id: 'sunlit', name: 'Golden Citadel', swatch: '#ffd460', accent: '#ffd460', glow: 'rgba(255, 212, 96, 0.36)', desc: 'Warm limestone, marble pillars & cypress groves',
    ui: { bg: 'rgba(16, 13, 10, 0.76)', surface: 'rgba(29, 24, 18, 0.86)', border: 'rgba(255, 212, 96, 0.38)', accent: '#ffd460', accentSoft: 'rgba(255, 212, 96, 0.17)', text: '#fcf4e1', muted: '#baad92' },
    worldProfile: {
      treeStyle: 'baroque_cypress',
      landmarkStyle: 'marble_pillar',
      bridgeStyle: 'stone_arch',
      waterStyle: 'sparkling_blue',
      shadingMode: 'pbr',
      outlineEdges: false,
      treeColors: { trunk: 0x523b26, foliage: 0x3a6434, foliageAlt: 0x538042, accent: 0xffd460 },
      landmarkColors: { base: 0xc8baa0, body: 0xefe6d4, trim: 0xe6bc56, emissive: 0xffdf78 },
      architecture: { wallColor: 0xdccaa8, trimColor: 0xe8b948, trimMetalness: 0.74, emissiveColor: 0xffda6a, roadColor: 0xd2be98, cliffColor: 0xa68964 },
    },
  },
  crimson: {
    id: 'crimson', name: 'Bloodmoon Keep', swatch: '#ff4d5a', accent: '#ff4d5a', glow: 'rgba(255, 77, 90, 0.38)', desc: 'Scarlet eclipse, autumn oaks & iron redoubts',
    ui: { bg: 'rgba(16, 8, 11, 0.80)', surface: 'rgba(30, 14, 19, 0.88)', border: 'rgba(255, 77, 90, 0.38)', accent: '#ff5764', accentSoft: 'rgba(255, 77, 90, 0.18)', text: '#fcecef', muted: '#b5949a' },
    worldProfile: {
      treeStyle: 'autumn_oak',
      landmarkStyle: 'timber_fence',
      bridgeStyle: 'iron_truss',
      waterStyle: 'dark_river',
      shadingMode: 'flat',
      outlineEdges: 0x2e0b12,
      treeColors: { trunk: 0x342022, foliage: 0xaa3028, foliageAlt: 0xd96b27, accent: 0xff4d5a },
      landmarkColors: { base: 0x3e2824, body: 0x623b30, trim: 0x9c4044, emissive: 0xff4d5a },
      architecture: { wallColor: 0x5c4248, trimColor: 0xb83a46, trimMetalness: 0.68, emissiveColor: 0xff4252, roadColor: 0x6e5054, cliffColor: 0x3f242a },
    },
  },
  verdant: {
    id: 'verdant', name: 'Emerald Highlands', swatch: '#5cd6a0', accent: '#5cd6a0', glow: 'rgba(92, 214, 160, 0.34)', desc: 'Alpine meadows, wildflower cairns & clear streams',
    ui: { bg: 'rgba(8, 14, 15, 0.78)', surface: 'rgba(14, 25, 26, 0.86)', border: 'rgba(92, 214, 160, 0.34)', accent: '#5cd6a0', accentSoft: 'rgba(92, 214, 160, 0.16)', text: '#eaf7f2', muted: '#93b0a8' },
    worldProfile: {
      treeStyle: 'meadow_oak',
      landmarkStyle: 'wildflower_rock',
      bridgeStyle: 'timber',
      waterStyle: 'sparkling_blue',
      shadingMode: 'pbr',
      outlineEdges: false,
      treeColors: { trunk: 0x523b2a, foliage: 0x3b864f, foliageAlt: 0x67b86a, accent: 0x9ef0be },
      landmarkColors: { base: 0x687670, body: 0x86948e, trim: 0x5cd6a0, emissive: 0xffd86b },
      architecture: { wallColor: 0x82948e, trimColor: 0x54a87e, trimMetalness: 0.48, emissiveColor: 0x6af0b6, roadColor: 0x929684, cliffColor: 0x52645e },
    },
  },
};

// Register extra visual skins into REGISTRIES.biomes so applyBiome / DevPanel / LevelDesigner support all 10
if (typeof REGISTRIES !== 'undefined' && REGISTRIES.biomes) {
  for (const id of Object.keys(EXTRA_BIOME_SKINS)) {
    if (!REGISTRIES.biomes[id]) REGISTRIES.biomes[id] = EXTRA_BIOME_SKINS[id];
  }
}

const ART_STYLES = {};
for (const id of ART_STYLE_ORDER) {
  const m = ART_STYLE_META[id];
  ART_STYLES[id] = Object.assign({}, m, {
    biomeKey: id,
  });
}

window.__cwArtStyles = ART_STYLES;
window.__cwArtStyleOrder = ART_STYLE_ORDER.slice();

function getSavedArtStyleId() {
  try {
    const saved = localStorage.getItem(ART_STYLE_STORAGE_KEY);
    if (saved && ART_STYLES[saved]) return saved;
  } catch (e) {}
  return null;
}

function getActiveArtStyle() {
  const id = (typeof G !== 'undefined' && G.artStyleId && ART_STYLES[G.artStyleId])
    ? G.artStyleId
    : (getSavedArtStyleId() || (typeof G !== 'undefined' && G.B && G.B.bio && ART_STYLES[G.B.bio.key] ? G.B.bio.key : 'ashen'));
  return ART_STYLES[id] || ART_STYLES.ashen;
}

function applyArtStyleAccent(styleObj) {
  if (!styleObj || typeof document === 'undefined' || !document.documentElement) return;
  const root = document.documentElement;
  const ui = styleObj.ui || {};
  const accent = ui.accent || styleObj.accent || '#e8b04a';
  root.style.setProperty('--cw-accent', accent);
  root.style.setProperty('--cw-accent-glow', styleObj.glow || 'rgba(232, 176, 74, 0.34)');
  root.style.setProperty('--cw-accent-swatch', styleObj.swatch || accent);
  root.style.setProperty('--ui-bg', ui.bg || 'rgba(9, 11, 17, 0.78)');
  root.style.setProperty('--ui-surface', ui.surface || 'rgba(18, 21, 31, 0.86)');
  root.style.setProperty('--ui-border', ui.border || 'rgba(232, 176, 74, 0.34)');
  root.style.setProperty('--ui-accent', accent);
  root.style.setProperty('--ui-accent-soft', ui.accentSoft || 'rgba(232, 176, 74, 0.16)');
  root.style.setProperty('--ui-text', ui.text || '#f3ead8');
  root.style.setProperty('--ui-muted', ui.muted || '#a79d8a');
}

// --- Color & Material Helpers for Live 3D World Re-Skinning ---
const _styleTmpC = new THREE.Color();
const _styleTmpB = new THREE.Color();
const _outlineMats = new Map();

function _hexToLinRGB(hex, fallback) {
  if (typeof hex === 'number' && isFinite(hex)) {
    _styleTmpC.setHex(hex);
    return [_styleTmpC.r, _styleTmpC.g, _styleTmpC.b];
  }
  if (typeof hex === 'string') {
    try {
      _styleTmpC.set(hex);
      return [_styleTmpC.r, _styleTmpC.g, _styleTmpC.b];
    } catch (e) {}
  }
  return fallback ? fallback.slice() : [0.5, 0.5, 0.5];
}

function _getOutlineMaterial(hex) {
  const key = hex >>> 0;
  let mat = _outlineMats.get(key);
  if (!mat) {
    mat = new THREE.LineBasicMaterial({ color: key, transparent: true, opacity: 0.78 });
    _outlineMats.set(key, mat);
  }
  return mat;
}

function _clearOutlineFromMesh(mesh) {
  if (!mesh || !mesh.children || !mesh.children.length) return;
  for (let i = mesh.children.length - 1; i >= 0; i--) {
    const ch = mesh.children[i];
    if (ch && ch.userData && ch.userData.cwStyleOutline) {
      if (ch.geometry && typeof ch.geometry.dispose === 'function') ch.geometry.dispose();
      mesh.remove(ch);
    }
  }
}

function _setOutlineOnMesh(mesh, outlineHex) {
  if (!mesh || !mesh.isMesh || !mesh.geometry) return;
  const existing = mesh.children && mesh.children.find(c => c && c.userData && c.userData.cwStyleOutline);
  if (!outlineHex) {
    if (existing) _clearOutlineFromMesh(mesh);
    return;
  }
  const wantMat = _getOutlineMaterial(outlineHex);
  if (existing) {
    existing.material = wantMat;
    return;
  }
  if (typeof THREE.EdgesGeometry !== 'function' || typeof THREE.LineSegments !== 'function') return;
  try {
    const posAttr = mesh.geometry.attributes && mesh.geometry.attributes.position;
    if (!posAttr || posAttr.count > 26000) return;
    const eg = new THREE.EdgesGeometry(mesh.geometry, 32);
    const lines = new THREE.LineSegments(eg, wantMat);
    lines.userData.cwStyleOutline = true;
    lines.raycast = () => {};
    lines.renderOrder = 1;
    mesh.add(lines);
  } catch (e) {}
}

// Automatically tag any untagged decorative or structural meshes so style swaps never miss anything
function autoTagSceneMeshes(B) {
  if (!B || !B.group) return;
  if (Array.isArray(B.pieces)) {
    for (const p of B.pieces) {
      if (!p || !p.mesh) continue;
      if (!p.mesh.userData.styleRole) {
        if (p.kind === 'chunk') p.mesh.userData.styleRole = 'ground';
        else if (p.kind === 'keep' || p.kind === 'beaconTower') p.mesh.userData.styleRole = 'castle_wall';
        else if (p.kind === 'cave') p.mesh.userData.styleRole = 'cliff';
        else p.mesh.userData.styleRole = 'landmark';
      }
    }
  }
  if (Array.isArray(B.pathMeshes)) {
    for (const rm of B.pathMeshes) {
      if (rm && !rm.userData.styleRole) rm.userData.styleRole = 'road';
    }
  }
  if (Array.isArray(B.padMeshes)) {
    for (const pm of B.padMeshes) {
      if (pm && !pm.userData.styleRole) pm.userData.styleRole = 'tower_wall';
    }
  }
  B.group.traverse(obj => {
    if (!obj || !obj.isMesh || (obj.userData && obj.userData.styleRole)) return;
    if (obj.userData && obj.userData.cwStyleOutline) return;
    obj.userData = obj.userData || {};
    if (typeof MAT !== 'undefined' && (obj.material === MAT.water || obj.material === MAT.fall)) {
      obj.userData.styleRole = 'water';
    } else if (obj.userData.envRole === 'water') {
      obj.userData.styleRole = 'water';
    } else if (obj.userData.envRole === 'wood' || obj.userData.envRole === 'stone') {
      obj.userData.styleRole = 'bridge';
    } else if (obj.userData.envRole === 'foliage') {
      obj.userData.styleRole = 'foliage';
    } else if (obj.userData.envRole === 'trunk') {
      obj.userData.styleRole = 'trunk';
    } else if (obj.userData.envRole === 'rock') {
      obj.userData.styleRole = 'rock';
    } else if (obj.userData.envRole === 'landmark') {
      obj.userData.styleRole = 'landmark';
    } else if (obj.userData.envRole === 'emissive') {
      obj.userData.styleRole = 'emissive_light';
    } else {
      obj.userData.styleRole = 'landmark';
    }
  });
  if (typeof G !== 'undefined' && Array.isArray(G.towers)) {
    for (const tw of G.towers) {
      if (!tw || !tw.group) continue;
      tw.group.traverse(obj => {
        if (!obj || !obj.isMesh || (obj.userData && obj.userData.styleRole)) return;
        if (obj.userData && obj.userData.cwStyleOutline) return;
        obj.userData = obj.userData || {};
        if (tw.crystal && (obj === tw.core || (tw.shards && tw.shards.includes(obj)))) {
          obj.userData.styleRole = 'emissive_light';
        } else if (obj === tw.barrel || obj === tw.ringG) {
          obj.userData.styleRole = 'tower_accent';
        } else {
          obj.userData.styleRole = 'tower_wall';
        }
      });
    }
  }
}

function _applySoupArchTint(mesh, role, arch, enabled) {
  if (!mesh || !mesh.geometry || !mesh.userData || !mesh.userData.cwBaseColor) return;
  const colAttr = mesh.geometry.getAttribute('color');
  const surfAttr = mesh.geometry.getAttribute('aSurf');
  if (!colAttr || !surfAttr) return;
  const src = mesh.userData.cwBaseColor;
  const dst = colAttr.array;
  const surf = surfAttr.array;
  const nVerts = colAttr.count;

  if (!enabled || !arch) {
    for (let i = 0; i < src.length; i++) dst[i] = src[i];
    colAttr.needsUpdate = true;
    return;
  }

  const wallRGB = _hexToLinRGB(arch.wallColor, [0.5, 0.5, 0.55]);
  const trimRGB = _hexToLinRGB(arch.trimColor, [0.75, 0.58, 0.28]);
  const emisRGB = _hexToLinRGB(arch.emissiveColor, [1.0, 0.65, 0.25]);
  const roadRGB = _hexToLinRGB(arch.roadColor, [0.48, 0.45, 0.42]);
  const cliffRGB = _hexToLinRGB(arch.cliffColor, [0.35, 0.35, 0.4]);

  const mixWall = role === 'castle_wall' ? 0.58 : (role === 'tower_wall' ? 0.52 : 0.46);
  const mixTrim = (role === 'castle_trim' || role === 'tower_accent') ? 0.72 : 0.55;

  for (let i = 0; i < nVerts; i++) {
    const s4 = i * 4;
    const layer = Math.round(surf[s4]);
    const emis = surf[s4 + 3];
    const i3 = i * 3;
    const sr = src[i3], sg = src[i3 + 1], sb = src[i3 + 2];
    const lum = Math.max(0.18, sr * 0.299 + sg * 0.587 + sb * 0.114);

    if (emis > 0.05 || role === 'emissive_light') {
      const k = 0.68;
      dst[i3] = clamp(sr * (1 - k) + emisRGB[0] * 1.15 * k, 0, 2);
      dst[i3 + 1] = clamp(sg * (1 - k) + emisRGB[1] * 1.15 * k, 0, 2);
      dst[i3 + 2] = clamp(sb * (1 - k) + emisRGB[2] * 1.15 * k, 0, 2);
      continue;
    }

    if (role === 'road') {
      const k = 0.56;
      const sc = lum / 0.45;
      dst[i3] = clamp(sr * (1 - k) + roadRGB[0] * sc * k, 0, 2);
      dst[i3 + 1] = clamp(sg * (1 - k) + roadRGB[1] * sc * k, 0, 2);
      dst[i3 + 2] = clamp(sb * (1 - k) + roadRGB[2] * sc * k, 0, 2);
    } else if (role === 'cliff') {
      const k = 0.58;
      const sc = lum / 0.42;
      dst[i3] = clamp(sr * (1 - k) + cliffRGB[0] * sc * k, 0, 2);
      dst[i3 + 1] = clamp(sg * (1 - k) + cliffRGB[1] * sc * k, 0, 2);
      dst[i3 + 2] = clamp(sb * (1 - k) + cliffRGB[2] * sc * k, 0, 2);
    } else if (role === 'castle_wall' || role === 'tower_wall' || role === 'castle_trim' || role === 'tower_accent') {
      const isTrimLayer = (layer === L_METAL || layer === L_CLOTH || role === 'castle_trim' || role === 'tower_accent');
      const target = isTrimLayer ? trimRGB : wallRGB;
      const k = isTrimLayer ? mixTrim : mixWall;
      const sc = clamp(lum / 0.44, 0.35, 1.85);
      dst[i3] = clamp(sr * (1 - k) + target[0] * sc * k, 0, 2);
      dst[i3 + 1] = clamp(sg * (1 - k) + target[1] * sc * k, 0, 2);
      dst[i3 + 2] = clamp(sb * (1 - k) + target[2] * sc * k, 0, 2);
    }
  }
  colAttr.needsUpdate = true;
}

function _applyStandardMeshSkin(mesh, role, arch, shadingMode, enabled) {
  const mat = mesh.material;
  if (!mat || (typeof MAT !== 'undefined' && (mat === MAT.world || mat === MAT.water || mat === MAT.fall || mat === MAT.dark || mat === MAT.caster))) return;
  const ud = mesh.userData = mesh.userData || {};
  if (!ud._cwOrigSaved) {
    ud._cwOrigSaved = true;
    ud._cwOrigColor = mat.color ? mat.color.getHex() : null;
    ud._cwOrigEmissive = mat.emissive ? mat.emissive.getHex() : null;
    ud._cwOrigMetal = mat.metalness !== undefined ? mat.metalness : null;
    ud._cwOrigRough = mat.roughness !== undefined ? mat.roughness : null;
  }

  const wantFlat = enabled && (shadingMode === 'flat' || shadingMode === 'toon');
  const wantWire = enabled && shadingMode === 'wireframe';

  if (mat.wireframe !== undefined && mat.wireframe !== wantWire) {
    mat.wireframe = wantWire;
  }
  if (mat.flatShading !== undefined && mat.flatShading !== wantFlat) {
    mat.flatShading = wantFlat;
    mat.needsUpdate = true;
  }

  if (!enabled || !arch) {
    if (mat.color && ud._cwOrigColor !== null) mat.color.setHex(ud._cwOrigColor);
    if (mat.emissive && ud._cwOrigEmissive !== null) mat.emissive.setHex(ud._cwOrigEmissive);
    if (mat.metalness !== undefined && ud._cwOrigMetal !== null) mat.metalness = ud._cwOrigMetal;
    if (mat.roughness !== undefined && ud._cwOrigRough !== null) mat.roughness = ud._cwOrigRough;
    return;
  }

  if (role === 'castle_wall' || role === 'tower_wall') {
    if (mat.color && arch.wallColor !== undefined) {
      _styleTmpB.setHex(ud._cwOrigColor !== null ? ud._cwOrigColor : 0x888888);
      _styleTmpC.setHex(arch.wallColor);
      mat.color.copy(_styleTmpB).lerp(_styleTmpC, 0.72);
    }
    if (mat.roughness !== undefined) mat.roughness = shadingMode === 'toon' ? 0.95 : (ud._cwOrigRough !== null ? ud._cwOrigRough : 0.75);
  } else if (role === 'castle_trim' || role === 'tower_accent') {
    if (mat.color && arch.trimColor !== undefined) mat.color.setHex(arch.trimColor);
    if (mat.metalness !== undefined && arch.trimMetalness !== undefined) {
      mat.metalness = shadingMode === 'toon' ? 0.15 : arch.trimMetalness;
    }
  } else if (role === 'emissive_light') {
    if (mat.color && arch.emissiveColor !== undefined) {
      _styleTmpB.setHex(ud._cwOrigColor !== null ? ud._cwOrigColor : arch.emissiveColor);
      _styleTmpC.setHex(arch.emissiveColor);
      mat.color.copy(_styleTmpB).lerp(_styleTmpC, 0.65);
    }
    if (mat.emissive && arch.emissiveColor !== undefined) {
      mat.emissive.setHex(arch.emissiveColor);
    }
  }
}

function _effectiveShadingMode(wp) {
  if (ART_STYLE_OPTIONS.shadingOverride && ART_STYLE_OPTIONS.shadingOverride !== 'auto') {
    return ART_STYLE_OPTIONS.shadingOverride;
  }
  return (wp && wp.shadingMode) || 'pbr';
}

function _effectiveOutlineColor(wp) {
  if (ART_STYLE_OPTIONS.outlineOverride === 'off') return false;
  if (ART_STYLE_OPTIONS.outlineOverride === 'on') {
    return (wp && wp.outlineEdges) || (wp && wp.architecture && wp.architecture.trimColor) || 0x18141c;
  }
  return (wp && wp.outlineEdges) || false;
}

function applyWorldArchitectureStyle(B, styleObj, opts) {
  const enabled = opts ? opts.enabled !== false : !!ART_STYLE_OPTIONS.reskinArchitecture;
  const wp = styleObj && styleObj.worldProfile ? styleObj.worldProfile : null;
  const arch = wp && wp.architecture ? wp.architecture : null;
  const shadingMode = enabled ? _effectiveShadingMode(wp) : 'pbr';
  const outlineHex = enabled ? _effectiveOutlineColor(wp) : false;

  // 1. Update shared world shader material shading mode (flat / toon / wireframe / pbr)
  if (typeof MAT !== 'undefined' && MAT.world) {
    const wantWire = enabled && shadingMode === 'wireframe';
    const wantFlat = enabled && (shadingMode === 'flat' || shadingMode === 'toon');
    if (MAT.world.wireframe !== wantWire) MAT.world.wireframe = wantWire;
    if (MAT.world.flatShading !== wantFlat) {
      MAT.world.flatShading = wantFlat;
      MAT.world.needsUpdate = true;
    }
    if (typeof SH !== 'undefined' && SH.uBump) {
      SH.uBump.value = shadingMode === 'toon' ? 0.015 : (shadingMode === 'flat' ? 0.03 : 0.055);
    }
  }

  // 2. Collect all architectural/scene roots to re-skin
  const roots = [];
  if (B && B.group) roots.push(B.group);
  if (typeof G !== 'undefined' && Array.isArray(G.towers)) {
    for (const tw of G.towers) if (tw && tw.group) roots.push(tw.group);
  }
  if (typeof CastleSystem !== 'undefined') {
    const cr = CastleSystem.getRoot ? CastleSystem.getRoot() : CastleSystem.root;
    if (cr && !roots.includes(cr)) roots.push(cr);
  }

  const archRoles = new Set(['castle_wall', 'castle_trim', 'tower_wall', 'tower_accent', 'road', 'cliff', 'emissive_light']);
  const outlineRoles = new Set(['castle_wall', 'tower_wall', 'cliff']);

  for (const root of roots) {
    root.traverse(obj => {
      if (!obj || !obj.isMesh) return;
      if (obj.userData && obj.userData.cwStyleOutline) return;
      const role = (obj.userData && obj.userData.styleRole) || '';
      if (!archRoles.has(role)) return;

      if (obj.userData && obj.userData.cwBaseColor && obj.geometry && obj.geometry.getAttribute('aSurf')) {
        if (enabled) {
          _applySoupArchTint(obj, role, arch, true);
        } else if (role === 'tower_wall' || role === 'tower_accent' || role === 'castle_wall' || role === 'castle_trim') {
          _applySoupArchTint(obj, role, arch, false);
        }
      } else {
        _applyStandardMeshSkin(obj, role, arch, shadingMode, enabled);
      }

      if (outlineRoles.has(role) && !obj.isInstancedMesh) {
        _setOutlineOnMesh(obj, outlineHex);
      }
    });
  }
  if (!enabled && B && B.bio && typeof recolorBoardMaterials === 'function') {
    recolorBoardMaterials(B, B.bio);
  }

  // 3. Re-skin beacon & torch emissive lights
  if (typeof LT !== 'undefined' && LT.beacon) {
    if (enabled && arch && arch.emissiveColor !== undefined) {
      _styleTmpB.setHex(0xff8a3a);
      _styleTmpC.setHex(arch.emissiveColor);
      LT.beacon.color.copy(_styleTmpB).lerp(_styleTmpC, 0.72);
    } else {
      LT.beacon.color.setHex(0xff8a3a);
    }
  }
  if (B && Array.isArray(B.flames) && enabled && arch && arch.emissiveColor !== undefined) {
    const rgb = _hexToLinRGB(arch.emissiveColor, [1, 0.56, 0.24]);
    for (const fl of B.flames) {
      if (fl) fl.tint = rgb;
    }
  }
}

// Called after a new tower or castle add-on spawns so it immediately matches the active Art Style
function applyArtStyleToObject(rootObj, styleObjArg) {
  if (!rootObj || !ART_STYLE_OPTIONS.reskinArchitecture) return;
  const styleObj = styleObjArg || getActiveArtStyle();
  const wp = styleObj && styleObj.worldProfile ? styleObj.worldProfile : null;
  const arch = wp && wp.architecture ? wp.architecture : null;
  if (!arch) return;
  const shadingMode = _effectiveShadingMode(wp);
  const outlineHex = _effectiveOutlineColor(wp);
  const archRoles = new Set(['castle_wall', 'castle_trim', 'tower_wall', 'tower_accent', 'emissive_light']);
  const outlineRoles = new Set(['castle_wall', 'tower_wall']);

  rootObj.traverse(obj => {
    if (!obj || !obj.isMesh) return;
    if (obj.userData && obj.userData.cwStyleOutline) return;
    const role = (obj.userData && obj.userData.styleRole) || 'tower_wall';
    if (!archRoles.has(role)) return;
    if (obj.userData && obj.userData.cwBaseColor && obj.geometry && obj.geometry.getAttribute('aSurf')) {
      _applySoupArchTint(obj, role, arch, true);
    } else {
      _applyStandardMeshSkin(obj, role, arch, shadingMode, true);
    }
    if (outlineRoles.has(role) && !obj.isInstancedMesh) {
      _setOutlineOnMesh(obj, outlineHex);
    }
  });
}

function applyArtStyleWorld(styleObjArg, opts) {
  const styleObj = styleObjArg || getActiveArtStyle();
  const B = (opts && opts.board) || (typeof G !== 'undefined' ? G.B : null);
  if (!B || !styleObj) return false;
  const wp = styleObj.worldProfile || {};

  autoTagSceneMeshes(B);

  // Layer 1: Swap instanced trees & landmarks
  if (typeof EnvironmentSystem !== 'undefined' && typeof EnvironmentSystem.rebuildScenery === 'function') {
    if (ART_STYLE_OPTIONS.swapScenery) {
      EnvironmentSystem.rebuildScenery(B, styleObj);
    } else if (!B.sceneryGroup) {
      EnvironmentSystem.rebuildScenery(B, ART_STYLES.ashen);
    }
  }

  // Layer 2: Swap Water & Bridges
  if (typeof EnvironmentSystem !== 'undefined') {
    if (ART_STYLE_OPTIONS.swapWaterBridges) {
      if (typeof EnvironmentSystem.applyWaterStyle === 'function') {
        EnvironmentSystem.applyWaterStyle(wp.waterStyle || 'dark_river', styleObj);
      }
      if (typeof EnvironmentSystem.rebuildBridgesForStyle === 'function') {
        EnvironmentSystem.rebuildBridgesForStyle(B, styleObj);
      }
    } else if (typeof EnvironmentSystem.applyWaterStyle === 'function') {
      EnvironmentSystem.applyWaterStyle('dark_river', ART_STYLES.ashen);
    }
  }

  // Layer 3: Re-skin Castle, Towers, Road, Cliffs, Shading & Outlines
  applyWorldArchitectureStyle(B, styleObj, { enabled: !!ART_STYLE_OPTIONS.reskinArchitecture });
  return true;
}

function applyArtStyle(styleId, opts) {
  const id = String(styleId || 'ashen');
  const styleObj = ART_STYLES[id] || ART_STYLES.ashen;
  if (!styleObj) return false;

  if (typeof G !== 'undefined') G.artStyleId = styleObj.id;
  applyArtStyleAccent(styleObj);

  if (!opts || opts.persist !== false) {
    try { localStorage.setItem(ART_STYLE_STORAGE_KEY, styleObj.id); } catch (e) {}
  }

  let applied = false;
  if (typeof applyBiome === 'function') {
    const instant = !!(opts && opts.instant);
    applied = applyBiome(styleObj.biomeKey, { instant });
  }

  // Full 3D World Swap (scenery, bridges, water, castle/tower architecture, outlines, lights)
  if (!opts || opts.skipWorld !== true) {
    applyArtStyleWorld(styleObj, opts);
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('cw:artstyle', { detail: { id: styleObj.id, style: styleObj } }));
    } catch (e) {}
  }
  return applied || true;
}

window.applyArtStyle = applyArtStyle;
window.applyArtStyleWorld = applyArtStyleWorld;
window.applyArtStyleToObject = applyArtStyleToObject;
window.getActiveArtStyle = getActiveArtStyle;
window.autoTagSceneMeshes = autoTagSceneMeshes;
