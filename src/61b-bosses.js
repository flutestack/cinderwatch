
// Phase 4: Expanded Boss Roster, Dedicated THREE.Group Procedural Rigs & 4-State AI Machine
// Loaded right after 61-monsters.js so RIGS, EYES, REGISTRIES, FX, WX, and ModifierSystem are available.

const BOSS_STATES = {
  MARCHING: 'MARCHING',
  TELEGRAPHING: 'TELEGRAPHING',
  CASTING: 'CASTING',
  RECOVERING: 'RECOVERING',
  STAGGERED: 'STAGGERED',
};

const BOSS_EPITHETS = {
  frost_warden: 'The Frost Warden',
  ash_broodmother: 'The Ash Broodmother',
  tempest_sovereign: 'Lord of the Dying Storm',
  giant: 'Colossus of the Barrow',
  ogre: 'Breaker of Gates',
  jotun: 'Herald of Rime',
  queen: 'Weaver of the Chasm',
  colossus: 'Heart of the Caldera',
  king: 'Sovereign of Ash',
};

function getBossDisplayMeta(m) {
  const def = m && m.def ? m.def : {};
  const title = (def.name || (m && m.type) || 'Titan').toUpperCase();
  let epithet = (def.epithet || BOSS_EPITHETS[m && m.type] || 'Harbinger of the Ashen Horde').toUpperCase();
  if (m && m.phase2) {
    epithet += m.type === 'tempest_sovereign' ? ' · WRATH OF THE HORDE' : ' · PHASE II';
  }
  return { title, epithet };
}

const BOSS_IDS = ['frost_warden', 'ash_broodmother', 'tempest_sovereign'];
let _bossUidSeq = 1;

// Register cinder_mite swarmling + the 3 new boss archetypes into window.__cwRegistries.enemies
REGISTRIES.enemies.cinder_mite = {
  name: 'Cinder Mite',
  tip: 'Fast glowing swarmling hatched by the Ash Broodmother.',
  hp: 22, spd: 3.15, rad: 0.17, mass: 0.25, bounty: 2, lives: 1,
  hitH: 0.16, top: 0.38, dmg: 4, atkT: 0.55,
  eye: [4.2, 1.3, 0.2], scale: 0.62, slip: true, death: 'bug', cat: 'swarm',
  tint: [2.2, 0.72, 0.24],
  rigTemplate: 'cinder_mite',
};
REGISTRIES.enemies.frost_warden = {
  name: 'Kaelen',
  epithet: 'The Frost Warden',
  tip: 'Crystalline obelisk. Its Cryo Pulse freezes nearby towers; Phase II brings heavy snow and twin pulses.',
  hp: 1650, spd: 0.72, rad: 0.95, mass: 50, bounty: 240, lives: 5,
  hitH: 2.35, top: 4.85, dmg: 38, atkT: 1.8,
  eye: [0.6, 2.8, 4.2], scale: 1.0, armor: 0.55, slowRes: 0.85,
  boss: true, isBoss: true, death: 'rock', cat: 'armor',
  tint: [0.65, 1.18, 1.68],
  bossArchetype: 'frost_warden',
  rigTemplate: 'frost_warden',
  ability: {
    id: 'cryo_pulse',
    name: 'Cryo Pulse',
    cooldown: 8.5,
    initialCd: 3.2,
    windup: 2.0,
    castDur: 0.45,
    recover: 1.35,
    radius: 7.0,
    disableDur: 4.0,
    color: 0x38e8ff,
  },
};
REGISTRIES.enemies.ash_broodmother = {
  name: 'Vaelora',
  epithet: 'The Ash Broodmother',
  tip: 'Volcanic matriarch. Hatches cinder mites and unleashes Rupture Slam in Phase II.',
  hp: 1850, spd: 0.66, rad: 1.15, mass: 56, bounty: 250, lives: 5,
  hitH: 1.25, top: 2.85, dmg: 44, atkT: 1.7,
  eye: [4.2, 1.2, 0.25], scale: 1.0, slowRes: 0.3,
  boss: true, isBoss: true, death: 'bug', cat: 'armor',
  tint: [1.35, 0.54, 0.3],
  bossArchetype: 'ash_broodmother',
  rigTemplate: 'ash_broodmother',
  ability: {
    id: 'spawn_swarmlings',
    name: 'Ash Brood',
    cooldown: 7.5,
    initialCd: 2.8,
    windup: 1.5,
    castDur: 0.5,
    recover: 1.25,
    radius: 4.8,
    count: 6,
    spawnType: 'cinder_mite',
    color: 0xff6e28,
  },
};
REGISTRIES.enemies.tempest_sovereign = {
  name: 'Sovereign Malakor',
  epithet: 'Lord of the Dying Storm',
  tip: 'Storm core warlord. Summons a range-cutting squall and unleashes the 3-Hit Titan Combo in Phase II.',
  hp: 1750, spd: 0.78, rad: 0.95, mass: 48, bounty: 260, lives: 5,
  hitH: 2.4, top: 5.0, dmg: 42, atkT: 1.75,
  eye: [1.8, 2.2, 4.2], scale: 1.0, armor: 0.6, slowRes: 0.6,
  boss: true, isBoss: true, death: 'rock', cat: 'armor',
  tint: [0.58, 0.72, 1.25],
  bossArchetype: 'tempest_sovereign',
  rigTemplate: 'tempest_sovereign',
  ability: {
    id: 'squall_shift',
    name: 'Squall Shift',
    cooldown: 14.0,
    initialCd: 3.4,
    windup: 1.8,
    castDur: 0.55,
    recover: 1.45,
    radius: 5.6,
    stormDur: 10.0,
    rangeDebuff: -0.20,
    color: 0x7b96ff,
  },
};

// Map cinder_mite onto spider rig so swarmlings use the existing instanced enemy path
RIGS.cinder_mite = rigSpider;
EYES.cinder_mite = BUG_EYE;

if (typeof RIG_TEMPLATES !== 'undefined') {
  RIG_TEMPLATES.cinder_mite = { id: 'cinder_mite', label: 'Cinder Mite', group: 'Siege / Swarm' };
  RIG_TEMPLATES.ash_broodmother = { id: 'ash_broodmother', label: 'Ash Broodmother (Vaelora)', group: 'Bosses', isBoss: true, isBossRig: true };
  RIG_TEMPLATES.frost_warden = { id: 'frost_warden', label: 'Frost Warden (Kaelen)', group: 'Bosses', isBoss: true, isBossRig: true };
  RIG_TEMPLATES.tempest_sovereign = { id: 'tempest_sovereign', label: 'Tempest Sovereign (Malakor)', group: 'Bosses', isBoss: true, isBossRig: true };
}
if (typeof window !== 'undefined') {
  if (!window.__cwDefaultEnemies) {
    const _snap = {};
    for (const _k of Object.keys(REGISTRIES.enemies)) {
      _snap[_k] = JSON.parse(JSON.stringify(REGISTRIES.enemies[_k]));
    }
    window.__cwDefaultEnemies = _snap;
  }
  if (!window.__cwDefaultRigs && typeof RIGS !== 'undefined') {
    window.__cwDefaultRigs = Object.assign({}, RIGS);
  }
  if (!window.__cwDefaultEyes && typeof EYES !== 'undefined') {
    window.__cwDefaultEyes = Object.assign({}, EYES);
  }
}

// Shared radial contact shadow texture (generated procedurally via Canvas, zero external assets)
let _bossShadowTex = null;
function getBossShadowTex() {
  if (_bossShadowTex) return _bossShadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _bossShadowTex = new THREE.CanvasTexture(c);
  _bossShadowTex.colorSpace = THREE.SRGBColorSpace;
  return _bossShadowTex;
}

// Reusable scratch color to avoid per-frame allocations
const _bCol = new THREE.Color();

const CUSTOM_BOSS_RIG_IDS = {
  frost_warden: true,
  ash_broodmother: true,
  tempest_sovereign: true,
};

function isBossRigTemplate(rigKey) {
  const rk = (typeof resolveRigKey === 'function') ? resolveRigKey(rigKey) : rigKey;
  return !!CUSTOM_BOSS_RIG_IDS[rk];
}

function getBossRigArchetype(def, type) {
  const raw = (def && def.rigTemplate) ? def.rigTemplate : ((def && def.bossArchetype) || type);
  const rk = (typeof resolveRigKey === 'function') ? resolveRigKey(raw) : raw;
  return CUSTOM_BOSS_RIG_IDS[rk] ? rk : null;
}

function isCustomBossDef(def) {
  return !!(def && ((def.isBoss && def.bossArchetype) || getBossRigArchetype(def)));
}

function makeContactShadow(radius) {
  const mat = new THREE.MeshBasicMaterial({
    map: getBossShadowTex(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.5, radius * 2.5), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  mesh.renderOrder = 1;
  return mesh;
}

function makeTelegraphRing(radius, hexColor) {
  const tg = new THREE.Group();
  tg.position.y = 0.08;
  tg.visible = false;

  const borderW = Math.max(0.14, radius * 0.025);
  const outerGeo = new THREE.RingGeometry(Math.max(0.1, radius - borderW), radius, 64);
  const outerMat = new THREE.MeshBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.renderOrder = 2;
  tg.add(outer);

  const fillGeo = new THREE.RingGeometry(0.05, Math.max(0.2, radius - borderW), 64);
  const fillMat = new THREE.MeshBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -3,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.scale.set(0.02, 0.02, 1);
  fill.renderOrder = 2;
  tg.add(fill);

  return { group: tg, outer, fill, outerMat, fillMat, radius };
}

function addCastShadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// --- Rig 1: The Frost Warden (tall crystalline obelisk + 3 orbiting ice shards) ---
function buildFrostWardenRig() {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  group.add(makeContactShadow(1.35));

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.86, metalness: 0.14 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b5c72, roughness: 0.30, metalness: 0.88 });
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x8ae8ff, roughness: 0.14, metalness: 0.18,
    emissive: 0x1aa4cf, emissiveIntensity: 0.65,
    transparent: true, opacity: 0.9,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xd8faff, roughness: 0.08, metalness: 0.1,
    emissive: 0x3ce8ff, emissiveIntensity: 1.55,
  });
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x9ef0ff, roughness: 0.12, metalness: 0.24,
    emissive: 0x22c8e8, emissiveIntensity: 0.95,
    transparent: true, opacity: 0.88,
  });

  // Grounded stepped hexagonal plinth
  const plinth1 = addCastShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 0.34, 6), stoneMat));
  plinth1.position.y = 0.17;
  model.add(plinth1);

  const plinth2 = addCastShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.06, 0.28, 6), stoneMat));
  plinth2.position.y = 0.48;
  model.add(plinth2);

  // Obelisk lower + upper crystalline shaft
  const obelisk = new THREE.Group();
  obelisk.position.y = 0.62;
  model.add(obelisk);

  const shaft = addCastShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.72, 2.75, 6), iceMat));
  shaft.position.y = 1.38;
  obelisk.add(shaft);

  const crown = addCastShadow(new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.12, 6), iceMat));
  crown.position.y = 3.31;
  obelisk.add(crown);

  // Metallic rune collar brackets (varied roughness/metalness contrast)
  const collar1 = addCastShadow(new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.065, 8, 6), ironMat));
  collar1.rotation.x = Math.PI / 2;
  collar1.position.y = 0.45;
  obelisk.add(collar1);

  const collar2 = addCastShadow(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 6), ironMat));
  collar2.rotation.x = Math.PI / 2;
  collar2.position.y = 1.9;
  obelisk.add(collar2);

  // Exposed pulsing frost heart floating above the shoulder bracket
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
  heart.position.y = 2.68;
  obelisk.add(heart);

  // 3 articulated orbiting ice shards
  const shardOrbit = new THREE.Group();
  shardOrbit.position.y = 2.15;
  model.add(shardOrbit);

  const shards = [];
  const shardGeoTop = new THREE.ConeGeometry(0.24, 0.78, 5);
  const shardGeoBot = new THREE.ConeGeometry(0.24, 0.48, 5);
  for (let i = 0; i < 3; i++) {
    const pivot = new THREE.Group();
    const top = addCastShadow(new THREE.Mesh(shardGeoTop, shardMat));
    top.position.y = 0.39;
    const bot = addCastShadow(new THREE.Mesh(shardGeoBot, shardMat));
    bot.rotation.x = Math.PI;
    bot.position.y = -0.24;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 5), ironMat);
    band.rotation.x = Math.PI / 2;
    pivot.add(top, bot, band);
    shardOrbit.add(pivot);
    shards.push({ pivot, angleOffset: (i * Math.PI * 2) / 3, yOffset: (i - 1) * 0.48 });
  }

  return {
    group, model,
    flashMats: [
      { mat: iceMat, baseE: 0.65, baseHex: 0x1aa4cf },
      { mat: coreMat, baseE: 1.55, baseHex: 0x3ce8ff },
      { mat: shardMat, baseE: 0.95, baseHex: 0x22c8e8 },
    ],
    parts: { obelisk, heart, collar2, shardOrbit, shards },
  };
}

// --- Rig 2: Ash Broodmother (wide carapace + pulsing emissive pods + 6 spider legs) ---
function buildAshBroodmotherRig() {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  group.add(makeContactShadow(1.8));

  const chitinMat = new THREE.MeshStandardMaterial({ color: 0x2a1f1d, roughness: 0.76, metalness: 0.2 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x4f352d, roughness: 0.48, metalness: 0.36 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3c2c28, roughness: 0.32, metalness: 0.78 });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0xff9a45, roughness: 0.24, metalness: 0.08,
    emissive: 0xff4a12, emissiveIntensity: 1.1,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const body = new THREE.Group();
  body.position.y = 0.85;
  model.add(body);

  // Wide flattened volcanic carapace dome
  const hull = addCastShadow(new THREE.Mesh(new THREE.SphereGeometry(1.38, 14, 10), chitinMat));
  hull.scale.set(1.22, 0.72, 1.38);
  hull.position.set(0, 0.16, -0.25);
  body.add(hull);

  // Beveled dorsal armor ridge plates
  for (let i = 0; i < 3; i++) {
    const plate = addCastShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.05 - i * 0.18, 1.18 - i * 0.18, 0.18, 8), ridgeMat));
    plate.scale.set(1.12, 1, 0.65);
    plate.position.set(0, 0.72 - i * 0.08, -0.75 + i * 0.56);
    plate.rotation.x = 0.12 * (i - 1);
    body.add(plate);
  }

  // Head / mandible prow facing +Z
  const head = addCastShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), chitinMat));
  head.scale.set(1.15, 0.78, 1.0);
  head.position.set(0, -0.02, 1.18);
  body.add(head);

  for (const sg of [-1, 1]) {
    const fang = addCastShadow(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 5), metalMat));
    fang.position.set(sg * 0.36, -0.18, 1.62);
    fang.rotation.set(Math.PI * 0.45, sg * -0.25, 0);
    body.add(fang);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), eyeMat);
    eye.position.set(sg * 0.25, 0.12, 1.64);
    body.add(eye);
  }

  // 6 pulsing emissive magma egg-pods arranged across carapace
  const pods = [];
  const podCoords = [
    [-0.78, 0.78, -0.68, 0.34],
    [0.78, 0.78, -0.68, 0.34],
    [-0.95, 0.68, 0.02, 0.30],
    [0.95, 0.68, 0.02, 0.30],
    [-0.52, 0.92, -1.16, 0.29],
    [0.52, 0.92, -1.16, 0.29],
  ];
  const podGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < podCoords.length; i++) {
    const [px, py, pz, pr] = podCoords[i];
    const pm = new THREE.Mesh(podGeo, podMat);
    pm.position.set(px, py, pz);
    pm.scale.set(pr, pr * 0.85, pr);
    body.add(pm);
    pods.push({ mesh: pm, baseS: pr, phase: i * 1.1 });
  }

  // 6 articulated spider legs grounded to y = 0
  const legs = [];
  const segUpperGeo = new THREE.BoxGeometry(0.95, 0.18, 0.22);
  const segLowerGeo = new THREE.ConeGeometry(0.12, 1.28, 5);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const zOff = 0.45 - j * 0.72;
      const yaw = side * (j - 1) * 0.42;
      const hip = new THREE.Group();
      hip.position.set(side * 1.18, -0.1, zOff);
      hip.rotation.y = -yaw;

      const upper = addCastShadow(new THREE.Mesh(segUpperGeo, ridgeMat));
      upper.position.set(side * 0.44, 0.22, 0);
      upper.rotation.z = side * 0.42;
      hip.add(upper);

      const lower = addCastShadow(new THREE.Mesh(segLowerGeo, chitinMat));
      lower.position.set(side * 0.98, -0.34, 0);
      lower.rotation.z = side * (Math.PI - 0.34);
      hip.add(lower);

      body.add(hip);
      legs.push({ hip, side, idx: j, baseYaw: -yaw });
    }
  }

  return {
    group, model,
    flashMats: [
      { mat: podMat, baseE: 1.1, baseHex: 0xff4a12 },
      { mat: ridgeMat, baseE: 0, baseHex: 0x000000 },
    ],
    parts: { body, pods, legs, podMat },
  };
}

// --- Rig 3: Tempest Sovereign (floating storm core + counter-rotating dark rings) ---
function buildTempestSovereignRig() {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  group.add(makeContactShadow(1.45));

  const darkRingMat = new THREE.MeshStandardMaterial({ color: 0x1a1f2e, roughness: 0.28, metalness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b486b, roughness: 0.24, metalness: 0.92 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xbdd0ff, roughness: 0.1, metalness: 0.2,
    emissive: 0x5c84ff, emissiveIntensity: 1.65,
  });
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x587aff, roughness: 0.08, metalness: 0.1,
    emissive: 0x3c5ce6, emissiveIntensity: 0.75,
    transparent: true, opacity: 0.38, wireframe: true,
  });
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x2c3650, roughness: 0.35, metalness: 0.82,
    emissive: 0x4b74ff, emissiveIntensity: 0.35,
  });

  // Ground anchor ring hovering softly beneath the floating Sovereign
  const baseAnchor = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 20), darkRingMat);
  baseAnchor.rotation.x = Math.PI / 2;
  baseAnchor.position.y = 0.18;
  model.add(baseAnchor);

  const floatRoot = new THREE.Group();
  floatRoot.position.y = 2.45;
  model.add(floatRoot);

  // High-energy floating storm core + wireframe plasma shell
  const core = addCastShadow(new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), coreMat));
  floatRoot.add(core);

  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 1), shellMat);
  floatRoot.add(shell);

  // Outer counter-rotating dark gyroscopic ring 1 (with 4 arc fins)
  const ring1 = new THREE.Group();
  const torus1 = addCastShadow(new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.12, 10, 32), darkRingMat));
  ring1.add(torus1);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const fin = addCastShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.38), trimMat));
    fin.position.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0);
    fin.rotation.z = a;
    ring1.add(fin);
  }
  ring1.rotation.x = 0.52;
  floatRoot.add(ring1);

  // Inner counter-rotating dark gyroscopic ring 2
  const ring2 = new THREE.Group();
  const torus2 = addCastShadow(new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.095, 10, 28), darkRingMat));
  ring2.add(torus2);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), trimMat);
    stud.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
    ring2.add(stud);
  }
  ring2.rotation.y = 0.65;
  floatRoot.add(ring2);

  // 4 orbiting storm pylons
  const pylonOrbit = new THREE.Group();
  floatRoot.add(pylonOrbit);
  const pylons = [];
  const pGeo = new THREE.ConeGeometry(0.14, 0.68, 4);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const p = addCastShadow(new THREE.Mesh(pGeo, pylonMat));
    p.position.set(Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85);
    p.rotation.z = Math.PI;
    pylonOrbit.add(p);
    pylons.push({ mesh: p, angle: a });
  }

  return {
    group, model,
    flashMats: [
      { mat: coreMat, baseE: 1.65, baseHex: 0x5c84ff },
      { mat: shellMat, baseE: 0.75, baseHex: 0x3c5ce6 },
      { mat: pylonMat, baseE: 0.35, baseHex: 0x4b74ff },
    ],
    parts: { floatRoot, core, shell, ring1, ring2, pylonOrbit, pylons, baseAnchor },
  };
}

function createBossRig(archetype, ability) {
  const built = archetype === 'frost_warden'
    ? buildFrostWardenRig()
    : archetype === 'ash_broodmother'
      ? buildAshBroodmotherRig()
      : buildTempestSovereignRig();
  const tele = makeTelegraphRing((ability && ability.radius) || 6.0, (ability && ability.color) || 0x38e8ff);
  built.group.add(tele.group);
  built.tele = tele;
  return built;
}

function attachBossRigVisuals(m, rigArch) {
  if (!m || !rigArch) return;
  const ab = (m.def && m.def.ability && typeof m.def.ability === 'object') ? m.def.ability : {};
  const rig = createBossRig(rigArch, ab);
  m.hasCustomRig = true;
  m.bossRigArch = rigArch;
  m.bossGroup = rig.group;
  m.bossRig = rig;
  m.telegraphGroup = rig.tele.group;
  m.telegraphOuter = rig.tele.outer;
  m.telegraphFill = rig.tele.fill;

  m.bossGroup.position.set(m.x, m.y, m.z);
  m.bossGroup.rotation.y = m.yaw || 0;
  if (typeof R !== 'undefined' && R && R.scene) R.scene.add(m.bossGroup);

  m.updateVisuals = function (dt, time) {
    if (!m.bossGroup || !m.bossRig) return;
    const t = time !== undefined ? time : G.t;
    const arch = m.bossRigArch || (m.def && m.def.bossArchetype);
    const p = m.bossRig.parts;
    const abCfg = (m.def && m.def.ability && typeof m.def.ability === 'object') ? m.def.ability : {};
    const windup = abCfg.windup || 1.5;
    const st = m.bossState;
    const isStagger = st === BOSS_STATES.STAGGERED || (m.staggerT || 0) > 0;
    const isTele = !isStagger && st === BOSS_STATES.TELEGRAPHING;
    const isCast = !isStagger && st === BOSS_STATES.CASTING;
    const isRec = !isStagger && st === BOSS_STATES.RECOVERING;
    const tc = isTele ? m.titanCombo : null;
    const teleU = tc
      ? clamp(tc.timer / tc.interval, 0, 1)
      : (isTele ? clamp(m.bossStateT / windup, 0, 1) : (isCast ? 1 : 0));
    const inGoldenParry = tc
      ? ((tc.interval - tc.timer) <= PARRY_WINDOW_SEC && tc.timer < tc.interval)
      : (isTele && (windup - m.bossStateT) <= PARRY_WINDOW_SEC && m.bossStateT < windup);

    // Sync world transform + pop/die scale + Soulsborne Stagger collapse pose
    const s = (m.scale || 1) * (m.dying > 0 ? clamp(m.dying / 1.9, 0.25, 1) : 1);
    m.bossGroup.position.set(m.x, m.y, m.z);
    m.bossGroup.rotation.y = m.yaw;
    m.bossRig.model.scale.setScalar(s);
    const tgtY = isStagger ? -0.62 : 0;
    const tgtRx = isStagger ? 0.42 : 0;
    const tgtRz = isStagger ? 0.16 : 0;
    m.bossRig.model.position.y = damp(m.bossRig.model.position.y, tgtY, isStagger ? 10 : 6, dt);
    m.bossRig.model.rotation.x = damp(m.bossRig.model.rotation.x, tgtRx, isStagger ? 9 : 6, dt);
    m.bossRig.model.rotation.z = damp(m.bossRig.model.rotation.z, tgtRz, isStagger ? 9 : 6, dt);

    // Hit flash / Parry Glint / Stagger gold glow feedback on primary emissive materials
    const fl = m.flash || 0;
    for (const fm of m.bossRig.flashMats) {
      if (fl > 0.05) {
        fm.mat.emissive.setHex(0xffffff);
        fm.mat.emissiveIntensity = fm.baseE + fl * 1.4;
      } else if (inGoldenParry) {
        fm.mat.emissive.setHex(0xffc94d);
        fm.mat.emissiveIntensity = fm.baseE + 2.4 + 0.8 * Math.sin(t * 36);
      } else if (isStagger) {
        fm.mat.emissive.setHex(0xffd66e);
        fm.mat.emissiveIntensity = fm.baseE + 0.85 + 0.35 * Math.sin(t * 14);
      } else {
        fm.mat.emissive.setHex(fm.baseHex);
        fm.mat.emissiveIntensity = fm.baseE + teleU * 1.25 + (isCast ? 1.8 : 0);
      }
    }

    // Telegraph ring animation at feet (shifts to gold-crimson glint in final 0.35s)
    const tele = m.bossRig.tele;
    if (isTele) {
      tele.group.visible = true;
      const pulse = 0.72 + 0.28 * Math.sin(t * (inGoldenParry ? 32 : (10 + teleU * 18)));
      if (inGoldenParry) {
        tele.outerMat.color.setHex(0xffcf54);
        tele.fillMat.color.setHex(0xe83b3b);
        tele.outerMat.opacity = 0.96 * pulse;
        tele.fillMat.opacity = 0.42 + 0.22 * pulse;
      } else {
        tele.outerMat.color.setHex(abCfg.color || 0x38e8ff);
        tele.fillMat.color.setHex(abCfg.color || 0x38e8ff);
        tele.outerMat.opacity = (0.45 + 0.45 * teleU) * pulse;
        tele.fillMat.opacity = 0.14 + 0.34 * teleU;
      }
      const sc = Math.max(0.02, teleU);
      tele.fill.scale.set(sc, sc, 1);
    } else if (isCast) {
      tele.group.visible = true;
      tele.outerMat.color.setHex(abCfg.color || 0x38e8ff);
      tele.fillMat.color.setHex(abCfg.color || 0x38e8ff);
      tele.outerMat.opacity = 0.95;
      tele.fillMat.opacity = 0.55 * Math.max(0, 1 - m.bossStateT / (abCfg.castDur || 0.45));
      tele.fill.scale.set(1, 1, 1);
    } else if (isRec) {
      const fade = Math.max(0, 1 - m.bossStateT / 0.55);
      tele.group.visible = fade > 0.02;
      tele.outerMat.opacity = 0.45 * fade;
      tele.fillMat.opacity = 0;
    } else {
      tele.group.visible = false;
    }

    // Archetype-specific articulated animations
    if (arch === 'frost_warden') {
      p.obelisk.position.y = 0.62 + Math.sin(t * 2.1 + m.lseed) * 0.05;
      p.heart.rotation.y = t * (isTele ? 5.5 : 1.6);
      p.heart.rotation.x = Math.sin(t * 2.4) * 0.35;
      p.heart.scale.setScalar(1 + Math.sin(t * 4.5) * 0.1 + teleU * 0.38);
      p.collar2.rotation.z = t * 0.6;
      const orbitSpeed = isTele ? 3.8 : (isCast ? 7.5 : 1.35);
      p.shardOrbit.rotation.y += orbitSpeed * dt;
      const rad = 1.48 + teleU * 0.52 + (isCast ? 0.65 : 0);
      for (let i = 0; i < p.shards.length; i++) {
        const sh = p.shards[i];
        const a = sh.angleOffset;
        sh.pivot.position.set(Math.cos(a) * rad, sh.yOffset + Math.sin(t * 3.1 + i * 2.1) * 0.22, Math.sin(a) * rad);
        sh.pivot.rotation.y = -a + t * 2.2;
        sh.pivot.rotation.x = Math.sin(t * 2.0 + i) * 0.18 + teleU * 0.35;
      }
    } else if (arch === 'ash_broodmother') {
      const gait = m.ph || t * 2;
      p.body.position.y = 0.85 + Math.abs(Math.sin(gait)) * 0.08;
      p.body.rotation.x = Math.sin(gait * 2) * 0.04;
      for (let i = 0; i < p.legs.length; i++) {
        const lg = p.legs[i];
        const swing = Math.sin(gait * 1.8 + lg.idx * 1.9 + (lg.side > 0 ? 0 : Math.PI)) * 0.26;
        lg.hip.rotation.y = lg.baseYaw + swing * lg.side;
        lg.hip.rotation.z = Math.max(0, Math.cos(gait * 1.8 + lg.idx * 1.9 + (lg.side > 0 ? 0 : Math.PI))) * 0.18 * lg.side;
      }
      const podBoost = isTele ? (1 + teleU * 0.55) : (isCast ? 0.72 : 1.0);
      for (let i = 0; i < p.pods.length; i++) {
        const pd = p.pods[i];
        const pulse = 1 + 0.14 * Math.sin(t * (isTele ? 12 : 4.2) + pd.phase);
        const k = pd.baseS * pulse * podBoost;
        pd.mesh.scale.set(k, k * 0.88, k);
      }
    } else if (arch === 'tempest_sovereign') {
      p.floatRoot.position.y = 2.45 + Math.sin(t * 2.0 + m.lseed) * 0.24;
      p.core.rotation.y = t * (isTele ? 4.8 : 1.5);
      p.core.rotation.x = t * 0.9;
      p.shell.rotation.y = -t * 1.2;
      p.shell.rotation.z = t * 0.8;
      p.core.scale.setScalar(1 + Math.sin(t * 6.0) * 0.08 + teleU * 0.28);
      const rSpd = isTele ? 3.2 : (isCast ? 5.6 : 1.15);
      p.ring1.rotation.y += rSpd * dt;
      p.ring1.rotation.z += rSpd * 0.55 * dt;
      p.ring2.rotation.y -= rSpd * 1.35 * dt;
      p.ring2.rotation.x -= rSpd * 0.75 * dt;
      p.pylonOrbit.rotation.y -= rSpd * 0.9 * dt;
      const pRad = 1.85 + teleU * 0.45;
      for (let i = 0; i < p.pylons.length; i++) {
        const py = p.pylons[i];
        py.mesh.position.set(Math.cos(py.angle) * pRad, Math.sin(t * 3.2 + i * 1.57) * 0.2, Math.sin(py.angle) * pRad);
      }
      p.baseAnchor.rotation.z = t * 0.8;
    }

    // Subtle visual aura spark during normal marching
    if (m.vis && m.bossState === BOSS_STATES.MARCHING && rnd() < dt * 4) {
      if (arch === 'frost_warden') fxPart(m.x + rr(-1, 1), m.y + rr(0.6, 3.8), m.z + rr(-1, 1), rr(-0.2, 0.2), rr(0.2, 0.7), rr(-0.2, 0.2), rr(0.4, 0.7), 0.06, 0.5, 1.8, 2.8, { drag: 1.2 });
      else if (arch === 'ash_broodmother') fxPart(m.x + rr(-1.1, 1.1), m.y + rr(0.7, 1.8), m.z + rr(-1.1, 1.1), rr(-0.2, 0.2), rr(0.4, 1.2), rr(-0.2, 0.2), rr(0.3, 0.6), 0.06, 2.6, 0.9, 0.2, { drag: 0.9, rise: 0.3 });
      else if (arch === 'tempest_sovereign') { const a = rnd() * TAU; fxBolt([m.x, m.y + 2.4, m.z], [m.x + Math.cos(a) * 1.6, m.y + rr(1.2, 3.4), m.z + Math.sin(a) * 1.6], 0.11, [0.55, 0.78, 1.9], 0.032); }
    }
  };
}

function syncBossRigForMonster(m) {
  if (!m || !m.def) return;
  const nextArch = getBossRigArchetype(m.def, m.type);
  if (nextArch === (m.bossRigArch || null)) return;
  if (m.bossGroup) cleanupBossMonster(m);
  m.hasCustomRig = false;
  m.bossRigArch = null;
  m.updateVisuals = null;
  if (nextArch) {
    attachBossRigVisuals(m, nextArch);
  }
}

function initBossMonster(m) {
  if (!m || !m.def) return;
  const hasBossAI = !!(m.def.isBoss && m.def.bossArchetype);
  const rigArch = getBossRigArchetype(m.def, m.type);
  if (!hasBossAI && !rigArch) return;
  const ab = (m.def.ability && typeof m.def.ability === 'object') ? m.def.ability : {};
  m.uid = _bossUidSeq++;
  m.bossState = BOSS_STATES.MARCHING;
  m.bossStateT = 0;
  m.bossCd = ab.initialCd !== undefined ? ab.initialCd : 3.0;
  m.bossCastDone = false;
  m.pathT = m.prog || 0;
  m.bossDebuffKey = 'boss_squall_' + m.uid;
  m.phase2 = false;
  m.phase2T = 0;
  m.twinPulseT = 0;
  m.nextAbilityAlt = false;
  m.titanCombo = null;
  m.activeAbilityId = (ab && ab.id) || null;
  if (rigArch) {
    attachBossRigVisuals(m, rigArch);
  } else {
    m.hasCustomRig = false;
    m.bossRigArch = null;
  }
}

// --- Phase-2 Transitions & Signature Abilities ---
function checkBossPhase2(m) {
  if (!m || m.phase2 || m.dead || m.hp <= 0 || m.dying > 0 || !m.def || !m.def.isBoss || !m.def.bossArchetype) return false;
  const arch = m.def.bossArchetype;
  const threshold = arch === 'tempest_sovereign' ? 0.40 : 0.50;
  if (m.hp / Math.max(1, m.maxHp) > threshold) return false;

  m.phase2 = true;
  m.phase2T = 0;
  if (typeof G !== 'undefined') G.slowmo = Math.max(G.slowmo || 0, 1.2);
  if (typeof FX !== 'undefined') FX.shake = Math.min(1.2, (FX.shake || 0) + 0.85);
  if (typeof window !== 'undefined' && window.__cwUISfx && window.__cwUISfx.phase2) {
    window.__cwUISfx.phase2();
  }
  if (typeof sfx === 'function') sfx('roar', m.x, m.z, 1.15, 0.72);

  // Shift rig emissives & trigger boss-specific Phase-2 transformations
  if (arch === 'ash_broodmother') {
    if (m.bossRig && Array.isArray(m.bossRig.flashMats)) {
      for (const fm of m.bossRig.flashMats) {
        fm.baseHex = 0xff3610;
        fm.baseE = Math.max(fm.baseE, 0.55) + 0.75;
      }
    }
    if (typeof fxExplosion === 'function') fxExplosion(m.x, m.y + 1.0, m.z, 1.05);
    if (typeof fxTimed === 'function') fxTimed(4, m.x, m.y + 0.14, m.z, 11.5, 11.5, 3.0, 0.85, 0.18, 0.95, 0.75, { ground: true });
    if (typeof fxEmbers === 'function') fxEmbers(m.x, m.y + 1.1, m.z, 54, 1.5, 1.0, 0.36, 0.1);
    if (typeof lightFlash === 'function') lightFlash(m.x, m.y + 1.8, m.z, 0xff4c18, 1200, 0.65, 28);
    castSpawnSwarmlings(m, { count: 4, spawnType: 'cinder_mite' });
    m.nextAbilityAlt = true;
    m.bossCd = Math.min(m.bossCd || 2.0, 1.4);
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.showPhase2Banner) {
      StoryCampaign.showPhase2Banner('PHASE II · BROODMOTHER\u2019S WRATH', 'Vaelora ignites \u2014 parry her Rupture Slam to shatter armor & clear the swarm');
    }
  } else if (arch === 'frost_warden') {
    if (m.bossRig && Array.isArray(m.bossRig.flashMats)) {
      for (const fm of m.bossRig.flashMats) {
        fm.baseHex = 0x9cf8ff;
        fm.baseE = Math.max(fm.baseE, 0.6) + 0.75;
      }
    }
    if (typeof fxTimed === 'function') fxTimed(4, m.x, m.y + 0.14, m.z, 13.0, 13.0, 0.55, 2.0, 3.0, 0.95, 0.8, { ground: true });
    if (typeof lightFlash === 'function') lightFlash(m.x, m.y + 2.2, m.z, 0x8ef5ff, 1250, 0.65, 32);
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.applyAtmosphere) {
      StoryCampaign.applyAtmosphere('heavy_snow', m);
    }
    m.bossCd = Math.min(m.bossCd || 2.0, 1.5);
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.showPhase2Banner) {
      StoryCampaign.showPhase2Banner('PHASE II · THE LONG WINTER', 'Kaelen calls the blizzard & Twin Cryo Pulses \u2014 parry to reflect the freeze');
    }
  } else if (arch === 'tempest_sovereign') {
    if (m.bossRig && Array.isArray(m.bossRig.flashMats)) {
      for (let i = 0; i < m.bossRig.flashMats.length; i++) {
        const fm = m.bossRig.flashMats[i];
        fm.baseHex = i === 0 ? 0xff6b1a : 0xd93626;
        fm.baseE = Math.max(fm.baseE, 0.65) + 0.85;
      }
    }
    if (typeof fxTimed === 'function') fxTimed(4, m.x, m.y + 0.16, m.z, 15.0, 15.0, 2.8, 0.72, 0.22, 0.96, 0.88, { ground: true });
    if (typeof lightFlash === 'function') lightFlash(m.x, m.y + 2.6, m.z, 0xff7a28, 1500, 0.72, 38);
    if (typeof fxBolt === 'function') {
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        fxBolt([m.x, m.y + 2.5, m.z], [m.x + Math.cos(a) * 7.5, m.y + 0.2, m.z + Math.sin(a) * 7.5], 0.36, [2.6, 0.82, 0.24], 0.085);
      }
    }
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.applyAtmosphere) {
      StoryCampaign.applyAtmosphere('eclipse', m);
    }
    m.bossCd = Math.min(m.bossCd || 2.0, 1.4);
    if (typeof StoryCampaign !== 'undefined' && StoryCampaign.showPhase2Banner) {
      StoryCampaign.showPhase2Banner('PHASE II · WRATH OF THE HORDE', 'Sovereign Malakor awakens the 3-Hit Titan Combo \u2014 parry all 3 for a Riposte');
    }
  }
  return true;
}

function castCryoPulse(m, ab, isSecondPulse) {
  const baseR = (ab && ab.radius) || 7.0;
  const r = isSecondPulse ? baseR * 1.15 : baseR;
  const disableDur = (ab && ab.disableDur) || 4.0;
  const until = G.t + disableDur;
  FX.shake = Math.min(1.2, FX.shake + (isSecondPulse ? 0.55 : 0.75));
  sfx('bossStep', m.x, m.z, 1.2, isSecondPulse ? 1.15 : 0.9);
  sfx('zap', m.x, m.z, 0.9, isSecondPulse ? 0.5 : 0.2);
  lightFlash(m.x, m.y + 2.0, m.z, isSecondPulse ? 0x9cf8ff : 0x38e8ff, 780, 0.55, 24);
  fxTimed(4, m.x, m.y + 0.12, m.z, r * 2.1, r * 2.1, 0.45, 1.9, 2.8, 0.95, 0.75, { ground: true });
  fxDust(m.x, m.y + 0.18, m.z, 22, 2.2, { speed: 4.5, life: 1.0, c: [0.55, 0.85, 1.0] });
  for (let i = 0; i < 36; i++) {
    const a = rnd() * TAU, sp = rr(2.2, r * 1.15);
    fxPart(m.x, m.y + 1.4, m.z, Math.cos(a) * sp, rr(0.6, 2.6), Math.sin(a) * sp, rr(0.45, 0.95), rr(0.06, 0.12), 0.45, 1.9, 2.9, { drag: 1.6, grav: 2.0 });
  }
  const r2 = r * r;
  for (const tw of G.towers) {
    if (!tw.alive || tw.state !== 'active') continue;
    if (dist2(tw.x, tw.z, m.x, m.z) <= r2) {
      tw.disabledUntil = Math.max(tw.disabledUntil || 0, until);
      fxTimed(5, tw.x, tw.y + 2.0, tw.z, 3.2, 3.2, 0.4, 1.8, 2.8, 0.95, 0.42);
      for (let k = 0; k < 10; k++) {
        fxPart(tw.x + rr(-0.8, 0.8), tw.y + rr(0.5, 2.6), tw.z + rr(-0.8, 0.8), rr(-0.9, 0.9), rr(0.3, 1.5), rr(-0.9, 0.9), rr(0.4, 0.8), 0.08, 0.5, 1.8, 2.8, { drag: 1.4 });
      }
    }
  }
  // Phase II: Kaelen fires Twin Cryo Pulses (second delayed ripple 0.65s later)
  if (m.phase2 && !isSecondPulse) {
    m.twinPulseT = 0.65;
  }
}

function castRuptureSlam(m) {
  const r = 6.2;
  FX.shake = Math.min(1.2, FX.shake + 0.9);
  sfx('explode', m.x, m.z, 1.15, 0.55);
  sfx('bossStep', m.x, m.z, 1.2, 0.65);
  lightFlash(m.x, m.y + 1.4, m.z, 0xff4a18, 1080, 0.55, 24);
  fxTimed(4, m.x, m.y + 0.14, m.z, r * 2.1, r * 2.1, 3.0, 0.85, 0.18, 0.95, 0.72, { ground: true });
  fxEmbers(m.x, m.y + 0.9, m.z, 44, 1.35, 1.0, 0.36, 0.12);
  fxDust(m.x, m.y + 0.18, m.z, 20, 2.1, { speed: 4.2, life: 1.1, c: [0.45, 0.2, 0.14] });
  const r2 = r * r;
  for (const f of G.men) {
    if (f.dead) continue;
    const d2 = dist2(f.x, f.z, m.x, m.z);
    if (d2 <= r2) {
      const d = Math.sqrt(d2) || 1;
      f.hp -= 32 * (G.dmgMul || 1);
      f.flash = 1; f.flinch = 1;
      if (f.hp <= 0 && typeof killFootman === 'function') killFootman(f, (f.x - m.x) / d, (f.z - m.z) / d);
    }
  }
  const towR2 = 4.8 * 4.8;
  for (const tw of G.towers) {
    if (!tw.alive || tw.state !== 'active') continue;
    if (dist2(tw.x, tw.z, m.x, m.z) <= towR2) {
      tw.disabledUntil = Math.max(tw.disabledUntil || 0, G.t + 2.2);
    }
  }
  if (typeof TrapSystem !== 'undefined' && TrapSystem.damageTrapArea) {
    TrapSystem.damageTrapArea(m.x, m.z, 5.4, 75);
  }
}

function castSpawnSwarmlings(m, ab) {
  const baseCount = (ab && ab.count) || 6;
  const count = m.phase2 ? baseCount + 3 : baseCount;
  const spawnType = (ab && ab.spawnType) || 'cinder_mite';
  const baseS = Math.max(0.35, m.s);
  m.pathT = m.prog;
  FX.shake = Math.min(1.0, FX.shake + 0.45);
  sfx('ignite', m.x, m.z, 1.0, 0.6);
  sfx('squelch', m.x, m.z, 0.85, 0.4);
  lightFlash(m.x, m.y + 1.2, m.z, 0xff6e28, 540, 0.4, 16);
  fxTimed(4, m.x, m.y + 0.12, m.z, 5.2, 5.2, 2.8, 1.0, 0.25, 0.85, 0.55, { ground: true });
  fxEmbers(m.x, m.y + 0.8, m.z, 26, 1.0, 1.0, 0.42, 0.12);
  for (let i = 0; i < count; i++) {
    if (G.mons.length >= 120) break;
    const u = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const q = spawnMonster(spawnType, {
      s: Math.max(0.35, baseS + rr(-0.35, 0.25)),
      lat: clamp(m.lat + u * 0.72, -0.95, 0.95),
      hpMul: 1,
      pop: 1,
      vis: true,
    });
    if (q) {
      q.kl = u * 1.8;
      q.ks = rr(0.4, 1.4);
      fxDust(q.x, q.y + 0.1, q.z, 3, 0.45, { a: 0.45, c: [0.35, 0.18, 0.14] });
    }
  }
}

function castEclipseStrike(m, hitIdx) {
  const r = 6.5 + hitIdx * 0.6;
  FX.shake = Math.min(1.2, FX.shake + 0.72);
  sfx('zap', m.x, m.z, 1.15, 0.2 + hitIdx * 0.15);
  sfx('explode', m.x, m.z, 0.95, 0.5);
  lightFlash(m.x, m.y + 2.6, m.z, 0xff6e26, 1150, 0.48, 32);
  fxTimed(4, m.x, m.y + 0.15, m.z, r * 2.0, r * 2.0, 2.8, 0.68, 0.22, 0.94, 0.65, { ground: true });
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + hitIdx * 0.5;
    fxBolt([m.x, m.y + 2.5, m.z], [m.x + Math.cos(a) * r, m.y + 0.2, m.z + Math.sin(a) * r], 0.3, [2.7, 0.75, 0.22], 0.075);
  }
  const r2 = r * r;
  for (const tw of G.towers) {
    if (!tw.alive || tw.state !== 'active') continue;
    if (dist2(tw.x, tw.z, m.x, m.z) <= r2) {
      tw.disabledUntil = Math.max(tw.disabledUntil || 0, G.t + 2.0);
    }
  }
  for (const f of G.men) {
    if (f.dead) continue;
    const d2 = dist2(f.x, f.z, m.x, m.z);
    if (d2 <= r2) {
      const d = Math.sqrt(d2) || 1;
      f.hp -= 28 * (G.dmgMul || 1);
      f.flash = 1; f.flinch = 1;
      if (f.hp <= 0 && typeof killFootman === 'function') killFootman(f, (f.x - m.x) / d, (f.z - m.z) / d);
    }
  }
}

function castSquallShift(m, ab) {
  const dur = ab.stormDur || 10.0;
  const debuff = ab.rangeDebuff !== undefined ? ab.rangeDebuff : -0.20;
  const key = m.bossDebuffKey || ('boss_squall_' + (m.uid || 0));
  FX.shake = Math.min(1.2, FX.shake + 0.85);
  sfx('roar', m.x, m.z, 1.0, 0.5);
  sfx('zap', m.x, m.z, 1.15, 0.1);
  lightFlash(m.x, m.y + 2.8, m.z, 0x9cb4ff, 1200, 0.65, 38);
  fxTimed(4, m.x, m.y + 0.14, m.z, 12, 12, 0.6, 0.9, 2.4, 0.9, 0.85, { ground: true });
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + rnd() * 0.4;
    fxBolt([m.x, m.y + 2.5, m.z], [m.x + Math.cos(a) * 6.5, m.y + 0.2, m.z + Math.sin(a) * 6.5], 0.35, [0.55, 0.8, 2.0], 0.08);
  }
  if (typeof ModifierSystem !== 'undefined' && ModifierSystem.setTemp) {
    ModifierSystem.setTemp(key, 'tower.all.range', debuff, 'mult');
  }
  if (!m.phase2 && typeof setWeatherOverride === 'function') {
    setWeatherOverride(STORM_WEATHER, dur, m, () => {
      if (typeof ModifierSystem !== 'undefined' && ModifierSystem.clearTemp) {
        ModifierSystem.clearTemp(key);
      }
    });
  }
  if (typeof UI !== 'undefined' && UI.banner) {
    UI.banner('Squall Shift · -20% Tower Range', 2.8, true);
  }
}

function executeBossAbility(m) {
  const ab = m.def && m.def.ability;
  if (!ab) return;
  if (m.activeAbilityId === 'rupture_slam') {
    castRuptureSlam(m);
    return;
  }
  if (ab.id === 'cryo_pulse') castCryoPulse(m, ab, false);
  else if (ab.id === 'spawn_swarmlings') castSpawnSwarmlings(m, ab);
  else if (ab.id === 'squall_shift') castSquallShift(m, ab);
}

// Dev Kit: immediately trigger an active boss's signature ability, bypassing cooldown
function forceBossAbility(targetBoss) {
  const boss = targetBoss || (typeof G !== 'undefined' && Array.isArray(G.mons)
    ? G.mons.find(m => m && !m.dead && m.dying <= 0 && m.def && m.def.isBoss && m.def.ability && typeof m.def.ability === 'object')
    : null);
  if (!boss) return null;
  const ab = boss.def.ability;
  boss.bossCd = ab.cooldown || 9.0;
  boss.bossState = BOSS_STATES.CASTING;
  boss.bossStateT = 0;
  boss.bossCastDone = true;
  executeBossAbility(boss);
  return { bossId: boss.type, bossName: boss.def.name || boss.type, abilityId: ab.id, abilityName: ab.name || ab.id };
}

// 5-state AI machine ticked from updateUnits(dt): MARCHING -> TELEGRAPHING -> CASTING -> RECOVERING (+ STAGGERED)
function tickBossAI(m, dt) {
  if (m.dead || m.dying > 0) return 1;
  if (!m.def || !m.def.isBoss || !m.def.bossArchetype) return 1;
  const ab = m.def.ability;
  if (!ab || typeof ab !== 'object' || !ab.id) return 1;
  m.pathT = m.prog;
  checkBossPhase2(m);
  if (m.phase2) m.phase2T = (m.phase2T || 0) + dt;

  // Phase II Kaelen Twin Cryo Pulse delayed second wave
  if (m.twinPulseT > 0 && !(m.staggerT > 0)) {
    m.twinPulseT -= dt;
    if (m.twinPulseT <= 0) {
      m.twinPulseT = 0;
      castCryoPulse(m, ab, true);
    }
  }

  if (m.staggerT > 0) {
    m.bossState = BOSS_STATES.STAGGERED;
    return 0;
  }
  if (m.bossState === BOSS_STATES.STAGGERED) {
    m.bossState = BOSS_STATES.MARCHING;
    m.bossStateT = 0;
  }
  m.bossStateT += dt;

  if (m.bossState === BOSS_STATES.MARCHING) {
    m.bossCd -= dt;
    if (m.vis && m.bossCd <= 0) {
      m.bossState = BOSS_STATES.TELEGRAPHING;
      m.bossStateT = 0;
      m.bossCastDone = false;
      m.titanCombo = null;
      m.activeAbilityId = ab.id;
      if (m.def.bossArchetype === 'ash_broodmother' && m.phase2) {
        m.activeAbilityId = m.nextAbilityAlt ? 'rupture_slam' : 'spawn_swarmlings';
        m.nextAbilityAlt = !m.nextAbilityAlt;
      } else if (m.def.bossArchetype === 'tempest_sovereign' && m.phase2) {
        m.activeAbilityId = 'titan_combo';
        m.titanCombo = { hit: 0, total: 3, parried: 0, timer: 0, interval: 1.1 };
      }
      sfx('charge', m.x, m.z, 0.75, 0.4);
    }
    return 1;
  }

  if (m.bossState === BOSS_STATES.TELEGRAPHING) {
    // Sovereign Malakor Phase II: 3-Hit Titan Combo (3 sequential 0.35s parry glints spaced 1.1s apart)
    if (m.titanCombo) {
      const tc = m.titanCombo;
      tc.timer += dt;
      const u = clamp(tc.timer / tc.interval, 0, 1);
      if (rnd() < dt * (14 + u * 20)) {
        const a = rnd() * TAU;
        fxBolt([m.x, m.y + 2.5, m.z], [m.x + Math.cos(a) * (2.0 + u * 2.6), m.y + rr(0.3, 3.8), m.z + Math.sin(a) * (2.0 + u * 2.6)], 0.14, [2.8, 0.9, 0.25], 0.05);
      }
      if (tc.timer >= tc.interval) {
        castEclipseStrike(m, tc.hit);
        tc.parried = 0;
        tc.hit++;
        tc.timer = 0;
        if (tc.hit >= tc.total) {
          m.titanCombo = null;
          m.bossState = BOSS_STATES.RECOVERING;
          m.bossStateT = 0;
        }
      }
      return 0.16;
    }

    const u = clamp(m.bossStateT / (ab.windup || 1.5), 0, 1);
    if (m.def.bossArchetype === 'frost_warden' && rnd() < dt * (10 + u * 20)) {
      const a = rnd() * TAU, rr0 = rr(0.5, ab.radius * (1 - u * 0.4));
      fxPart(m.x + Math.cos(a) * rr0, m.y + rr(0.2, 0.8), m.z + Math.sin(a) * rr0, -Math.cos(a) * 1.4, rr(0.8, 2.0), -Math.sin(a) * 1.4, 0.45, 0.07, 0.4, 1.8, 2.8, { drag: 0.6 });
    } else if (m.def.bossArchetype === 'ash_broodmother' && rnd() < dt * (12 + u * 18)) {
      fxPart(m.x + rr(-1.2, 1.2), m.y + rr(0.9, 1.9), m.z + rr(-1.2, 1.2), rr(-0.6, 0.6), rr(1.0, 2.4), rr(-0.6, 0.6), 0.38, 0.08, 2.8, 1.0, 0.2, { drag: 0.8, rise: 0.4 });
    } else if (m.def.bossArchetype === 'tempest_sovereign' && rnd() < dt * (8 + u * 16)) {
      const a = rnd() * TAU;
      fxBolt([m.x, m.y + 2.5, m.z], [m.x + Math.cos(a) * (1.8 + u * 2.2), m.y + rr(0.3, 3.6), m.z + Math.sin(a) * (1.8 + u * 2.2)], 0.14, [0.55, 0.82, 2.1], 0.045);
    }
    if (m.bossStateT >= (ab.windup || 1.5)) {
      m.bossState = BOSS_STATES.CASTING;
      m.bossStateT = 0;
      m.bossCastDone = false;
    }
    return 0.22;
  }

  if (m.bossState === BOSS_STATES.CASTING) {
    if (!m.bossCastDone) {
      m.bossCastDone = true;
      executeBossAbility(m);
    }
    if (m.bossStateT >= (ab.castDur || 0.45)) {
      m.bossState = BOSS_STATES.RECOVERING;
      m.bossStateT = 0;
    }
    return 0.08;
  }

  if (m.bossState === BOSS_STATES.RECOVERING) {
    if (m.bossStateT >= (ab.recover || 1.2)) {
      m.bossState = BOSS_STATES.MARCHING;
      m.bossStateT = 0;
      const baseCd = ab.cooldown || 9.0;
      m.bossCd = m.phase2 ? baseCd * (m.def.bossArchetype === 'ash_broodmother' ? 0.65 : 0.78) : baseCd;
    }
    return 0.5;
  }

  return 1;
}

function bossDeathBurst(m) {
  const arch = m.bossRigArch || (m.def && m.def.bossArchetype);
  if (arch === 'frost_warden') {
    for (let i = 0; i < 42; i++) {
      const a = rnd() * TAU, sp = rr(1.5, 6.5);
      fxPart(m.x, m.y + rr(0.5, 3.5), m.z, Math.cos(a) * sp, rr(1.5, 5.5), Math.sin(a) * sp, rr(0.5, 1.3), rr(0.08, 0.16), 0.45, 1.9, 2.9, { grav: 7, drag: 0.5, bounce: 0.35 });
    }
    fxTimed(4, m.x, m.y + 0.15, m.z, 10, 10, 0.4, 1.8, 2.8, 0.9, 0.65, { ground: true });
  } else if (arch === 'ash_broodmother') {
    fxEmbers(m.x, m.y + 1.0, m.z, 48, 1.5, 1.0, 0.4, 0.12);
    fxTimed(4, m.x, m.y + 0.15, m.z, 9, 9, 2.8, 0.9, 0.25, 0.9, 0.6, { ground: true });
  } else {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      fxBolt([m.x, m.y + 2.4, m.z], [m.x + Math.cos(a) * 5.2, m.y + rr(0.3, 4.2), m.z + Math.sin(a) * 5.2], 0.32, [0.55, 0.8, 2.1], 0.075);
    }
    fxTimed(4, m.x, m.y + 0.15, m.z, 10, 10, 0.6, 0.85, 2.4, 0.9, 0.65, { ground: true });
  }
}

function cleanupBossMonster(m) {
  if (!m || (!m.hasCustomRig && !m.bossGroup)) return;
  if (m.bossDebuffKey && typeof ModifierSystem !== 'undefined' && ModifierSystem.clearTemp) {
    ModifierSystem.clearTemp(m.bossDebuffKey);
  }
  if (typeof clearWeatherOverride === 'function') {
    clearWeatherOverride(m);
  }
  if (m.bossGroup) {
    if (m.bossGroup.parent) m.bossGroup.parent.remove(m.bossGroup);
    const seenGeo = new Set(), seenMat = new Set();
    m.bossGroup.traverse(o => {
      if (o.geometry && !seenGeo.has(o.geometry)) { seenGeo.add(o.geometry); o.geometry.dispose(); }
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mt of mats) {
          if (mt && !seenMat.has(mt)) { seenMat.add(mt); mt.dispose(); }
        }
      }
    });
    m.bossGroup = null;
    m.bossRig = null;
    m.telegraphGroup = null;
    m.telegraphOuter = null;
    m.telegraphFill = null;
  }
  m.hasCustomRig = false;
  m.bossRigArch = null;
  m.updateVisuals = null;
}

// =============================================================================
// HOLDFAST — Soulsborne Posture, Stagger & Aegis Parry System
// =============================================================================
const PARRY_WINDOW_SEC = 0.35;
const PARRY_POSTURE_PCT = 0.40;
const PARRY_HITSTOP_SEC = 0.12;
const PARRY_MISS_CD_SEC = 6.0;
const STAGGER_DURATION_SEC = 4.5;
const STAGGER_CRIT_MUL = 2.5;

function isPostureEligible(m) {
  if (!m || !m.def) return false;
  if (m.def.boss || m.def.isBoss) return true;
  if (Array.isArray(m.affixes) && m.affixes.length > 0) return true;
  return false;
}

function initPosture(m) {
  if (!m || !m.def) return;
  if (isPostureEligible(m)) {
    const isBoss = !!(m.def.boss || m.def.isBoss);
    if (!m.maxPosture || (isBoss && m.maxPosture < 100)) {
      m.maxPosture = isBoss ? 100 : 60;
    }
    if (m.posture === undefined) m.posture = 0;
    if (m.staggerT === undefined) m.staggerT = 0;
    if (m._lastPostureHit === undefined) m._lastPostureHit = -9;
  } else {
    m.maxPosture = m.maxPosture || 0;
    m.posture = m.posture || 0;
    m.staggerT = m.staggerT || 0;
  }
}

function isInParryWindow(m) {
  if (!m || m.dead || m.hp <= 0 || m.dying > 0 || m.staggerT > 0 || !m.vis) return false;
  if (!(m.maxPosture > 0)) return false;
  // 1. Custom 3D Rig Boss: final 0.35s of TELEGRAPHING windup (or each 1.1s beat of Malakor's 3-Hit Titan Combo)
  if (m.hasCustomRig && m.bossState === BOSS_STATES.TELEGRAPHING) {
    if (m.titanCombo) {
      const rem = m.titanCombo.interval - m.titanCombo.timer;
      if (rem > 0 && rem <= PARRY_WINDOW_SEC) return true;
      return false;
    }
    const windup = (m.def && m.def.ability && m.def.ability.windup) || 1.5;
    const rem = windup - (m.bossStateT || 0);
    if (rem > 0 && rem <= PARRY_WINDOW_SEC) return true;
  }
  // 2. Classic boss ground stomp final 0.35s
  if (m.def && m.def.stomp && m.stT > 0 && m.stT <= PARRY_WINDOW_SEC) return true;
  // 3. Heavy melee strike windup (boss or Overcharged Elite) within 0.35s of impact (atk = 0.5)
  if (m.atk >= 0 && !m.struck && m.atk < 0.5) {
    const atkT = (m.def && m.def.atkT) || 1.2;
    const rem = (0.5 - m.atk) * atkT / 1.7;
    if (rem > 0 && rem <= PARRY_WINDOW_SEC) return true;
  }
  // 4. Overcharged Mortar Beetle telegraphed cast final 0.35s
  if (m.mortarCast && m.mortarCast.t > 0 && m.mortarCast.t <= PARRY_WINDOW_SEC) return true;
  return false;
}

function getParryableTarget() {
  if (typeof G === 'undefined' || !Array.isArray(G.mons)) return null;
  let best = null;
  for (let i = 0; i < G.mons.length; i++) {
    const m = G.mons[i];
    if (!isInParryWindow(m)) continue;
    const isBoss = !!(m.def && (m.def.boss || m.def.isBoss));
    if (!best || (isBoss && !(best.def && (best.def.boss || best.def.isBoss)))) {
      best = m;
    }
  }
  return best;
}

function enterStagger(m) {
  if (!m || m.dead || m.dying > 0) return;
  m.posture = m.maxPosture || 100;
  m.staggerT = STAGGER_DURATION_SEC;
  m.atk = -1;
  m.struck = false;
  m.mortarCast = null;
  m.titanCombo = null;
  m.twinPulseT = 0;
  if (m.hasCustomRig) {
    m.bossState = BOSS_STATES.STAGGERED;
    m.bossStateT = 0;
  }
  if (typeof StoryCampaign !== 'undefined' && StoryCampaign.recordBossStagger) {
    StoryCampaign.recordBossStagger(m);
  }
  if (typeof window !== 'undefined' && window.__cwUISfx && window.__cwUISfx.stagger) {
    window.__cwUISfx.stagger();
  }
  if (typeof FX !== 'undefined') FX.shake = Math.min(1.2, (FX.shake || 0) + 0.72);
  if (typeof fxTimed === 'function') {
    fxTimed(4, m.x, m.y + 0.16, m.z, 7.6, 7.6, 2.9, 1.9, 0.45, 0.95, 0.62, { ground: true });
  }
  if (typeof fxDust === 'function') {
    fxDust(m.x, m.y + 0.18, m.z, 18, 1.6, { speed: 3.4, life: 1.0, c: [0.95, 0.78, 0.35] });
  }
  if (typeof lightFlash === 'function') {
    lightFlash(m.x, m.y + 1.6, m.z, 0xffcc52, 740, 0.45, 18);
  }
}

function addMonsterPosture(m, amount, opts) {
  if (!m || m.dead || m.hp <= 0 || m.dying > 0) return false;
  if (!(m.maxPosture > 0) || (m.staggerT || 0) > 0) return false;
  m.posture = Math.min(m.maxPosture, (m.posture || 0) + Math.max(0, amount));
  m._lastPostureHit = typeof G !== 'undefined' ? (G.t || 0) : 0;
  if (m.posture >= m.maxPosture) {
    enterStagger(m);
    if (!(opts && opts.silentCallout) && typeof UI !== 'undefined' && UI.showParryCallout) {
      UI.showParryCallout('POSTURE BROKEN', 'STAGGERED · 2.5× CRITICAL DAMAGE');
    }
    return true;
  }
  return false;
}

function triggerAegisParry() {
  if (typeof G === 'undefined') return { ok: false, reason: 'no_state' };
  if (G.phase !== 'play' || G.paused) return { ok: false, reason: 'inactive' };
  if (typeof MenuSystem !== 'undefined' && MenuSystem.isActive && MenuSystem.isActive()) {
    return { ok: false, reason: 'menu' };
  }
  if ((G.parryCd || 0) > 0) {
    return { ok: false, reason: 'cooldown', cd: G.parryCd };
  }
  const target = getParryableTarget();
  if (!target) {
    G.parryCd = PARRY_MISS_CD_SEC;
    if (typeof window !== 'undefined' && window.__cwUISfx && window.__cwUISfx.parryMiss) {
      window.__cwUISfx.parryMiss();
    }
    if (typeof UI !== 'undefined' && UI.onParryMiss) UI.onParryMiss();
    return { ok: false, perfect: false, reason: 'missed', cd: PARRY_MISS_CD_SEC };
  }

  // PERFECT PARRY!
  G.hitstop = PARRY_HITSTOP_SEC;
  G.camPunch = 1.0;
  if (typeof StoryCampaign !== 'undefined' && StoryCampaign.recordParry) {
    StoryCampaign.recordParry();
  }
  if (typeof FX !== 'undefined') FX.shake = Math.min(1.2, (FX.shake || 0) + 0.58);
  if (typeof window !== 'undefined' && window.__cwUISfx && window.__cwUISfx.parry) {
    window.__cwUISfx.parry();
  }
  // Golden shockwave ring + burst of sparks
  if (typeof fxTimed === 'function') {
    fxTimed(4, target.x, target.y + 0.18, target.z, 9.2, 9.2, 3.0, 2.25, 0.55, 0.98, 0.58, { ground: true });
    fxTimed(5, target.x, target.y + (target.hitH || 1.4), target.z, 4.4, 4.4, 3.0, 2.35, 0.72, 0.95, 0.34);
  }
  if (typeof fxSparks === 'function') {
    fxSparks(target.x, target.y + (target.hitH || 1.2), target.z, 26, 6.2, 3.0, 2.3, 0.6, { size: 0.085, grav: 5.5 });
  }
  if (typeof lightFlash === 'function') {
    lightFlash(target.x, target.y + 1.8, target.z, 0xffd76a, 920, 0.42, 22);
  }

  // --- Final Boss Climax: Sovereign Malakor 3-Hit Titan Combo ---
  if (target.titanCombo) {
    const tc = target.titanCombo;
    tc.parried++;
    tc.hit++;
    tc.timer = 0;
    G.parryCd = 0;
    if (tc.parried >= tc.total) {
      // Parried all 3 hits -> Instant Posture Break + Massive Golden Riposte Shockwave!
      target.titanCombo = null;
      enterStagger(target);
      if (typeof FX !== 'undefined') FX.shake = 1.2;
      if (typeof fxTimed === 'function') {
        fxTimed(4, target.x, target.y + 0.2, target.z, 19.0, 19.0, 3.2, 2.45, 0.65, 1.0, 0.9, { ground: true });
        fxTimed(5, target.x, target.y + 2.4, target.z, 9.5, 9.5, 3.2, 2.6, 0.85, 0.98, 0.55);
      }
      if (typeof lightFlash === 'function') {
        lightFlash(target.x, target.y + 2.5, target.z, 0xffe07d, 1700, 0.7, 40);
      }
      const riposteDmg = Math.round((target.maxHp || 1750) * 0.18);
      target.hp = Math.max(0, target.hp - riposteDmg);
      target.flash = 1;
      if (target.hp <= 0 && typeof killMonster === 'function') {
        killMonster(target, 'blast', 0, 0, target.lastTower || null);
      }
      // Blast nearby non-boss enemies in massive golden Riposte Shockwave
      const shockR2 = 10.5 * 10.5;
      for (const o of G.mons) {
        if (o === target || o.dead || o.hp <= 0) continue;
        const d2 = dist2(o.x, o.z, target.x, target.z);
        if (d2 <= shockR2) {
          const d = Math.sqrt(d2) || 1;
          if (typeof hitMonster === 'function') {
            hitMonster(o, 240, 'blast', (o.x - target.x) / d, (o.z - target.z) / d, null);
          }
        }
      }
      if (typeof UI !== 'undefined' && UI.showParryCallout) {
        UI.showParryCallout('TRIPLE PARRY · TITAN RIPOSTE!', 'INSTANT POSTURE BREAK · GOLDEN SHOCKWAVE');
      }
      return { ok: true, perfect: true, target, staggered: true, riposte: true, comboCount: tc.total };
    }
    if (tc.hit < tc.total) {
      target.bossState = BOSS_STATES.TELEGRAPHING;
      target.bossStateT = 0;
      const stg = addMonsterPosture(target, (target.maxPosture || 100) * 0.20, { silentCallout: true });
      if (typeof UI !== 'undefined' && UI.showParryCallout) {
        UI.showParryCallout('PERFECT PARRY · ' + tc.parried + ' / ' + tc.total, stg ? 'POSTURE BROKEN!' : 'HOLD STEADY · NEXT STRIKE INCOMING');
      }
      return { ok: true, perfect: true, target, staggered: stg, comboCount: tc.parried };
    }
    target.titanCombo = null;
  }

  // Cancel the boss / elite attack cleanly
  let specialSub = null;
  if (target.hasCustomRig && target.bossState === BOSS_STATES.TELEGRAPHING) {
    const ab = (target.def && target.def.ability) || {};
    target.bossState = BOSS_STATES.RECOVERING;
    target.bossStateT = 0;
    target.bossCastDone = false;
    target.twinPulseT = 0;
    target.bossCd = (ab.cooldown || 9.0) * 0.75;
  }
  if (target.atk >= 0) {
    target.atk = -1;
    target.struck = false;
    target.cd = Math.max(target.cd || 0, 1.8);
  }
  if (target.def && target.def.stomp && target.stT <= PARRY_WINDOW_SEC) {
    target.stT = target.def.stomp.every || 8.0;
  }
  if (target.mortarCast) {
    target.mortarCast = null;
    target.mortarCd = 4.5;
  }

  // --- Act I Boss Parry Counter: Vaelora armor break & nearby mite clear ---
  if (target.type === 'ash_broodmother') {
    target.armorShredT = Math.max(target.armorShredT || 0, 8.0);
    target.armorShredAmt = Math.max(target.armorShredAmt || 0, 0.85);
    target.vulnT = Math.max(target.vulnT || 0, 6.0);
    target.vulnMul = Math.max(target.vulnMul || 1.35, 1.35);
    let cleared = 0;
    const clearR2 = 9.0 * 9.0;
    for (const o of G.mons) {
      if (o === target || o.dead || o.hp <= 0) continue;
      if (o.type === 'cinder_mite' || o.type === 'spider' || o.type === 'brood') {
        if (dist2(o.x, o.z, target.x, target.z) <= clearR2) {
          cleared++;
          if (typeof hitMonster === 'function') hitMonster(o, 9999, 'blast', 0, 0, null);
        }
      }
    }
    specialSub = cleared > 0 ? ('ARMOR SHATTERED · ' + cleared + ' MITES CLEARED') : 'ARMOR SHATTERED · +35% VULNERABLE';
  }

  // --- Act II Boss Parry Counter: Kaelen frost reflected upon his legion ---
  if (target.type === 'frost_warden') {
    target.twinPulseT = 0;
    let frozen = 0;
    const refR2 = 9.5 * 9.5;
    if (typeof fxTimed === 'function') {
      fxTimed(4, target.x, target.y + 0.16, target.z, 19.0, 19.0, 0.55, 2.1, 3.1, 0.95, 0.72, { ground: true });
    }
    for (const o of G.mons) {
      if (o === target || o.dead || o.hp <= 0) continue;
      const d2 = dist2(o.x, o.z, target.x, target.z);
      if (d2 <= refR2) {
        frozen++;
        o.stunT = Math.max(o.stunT || 0, 2.8);
        if (typeof slowMonster === 'function') slowMonster(o, 0.65, 5.0);
        const d = Math.sqrt(d2) || 1;
        if (typeof hitMonster === 'function') {
          hitMonster(o, 95, 'bolt', (o.x - target.x) / d, (o.z - target.z) / d, null);
        }
        if (typeof fxBolt === 'function') {
          fxBolt([target.x, target.y + 1.8, target.z], [o.x, o.y + (o.hitH || 0.6), o.z], 0.18, [0.55, 2.0, 3.0], 0.045);
        }
      }
    }
    specialSub = frozen > 0 ? ('FROST REFLECTED · ' + frozen + ' FOES FROZEN') : 'CRYO PULSE REFLECTED';
  }

  // Deal 40% max Posture damage
  const staggered = addMonsterPosture(target, (target.maxPosture || 100) * PARRY_POSTURE_PCT, { silentCallout: true });
  if (typeof UI !== 'undefined' && UI.showParryCallout) {
    if (staggered) {
      UI.showParryCallout('PERFECT PARRY', specialSub ? (specialSub + ' · POSTURE BROKEN') : 'POSTURE BROKEN · 2.5× CRITICAL DAMAGE');
    } else {
      UI.showParryCallout('PERFECT PARRY', specialSub || '+40% POSTURE DAMAGE · ATTACK CANCELLED');
    }
  }
  return { ok: true, perfect: true, target, staggered, specialSub };
}

const AegisParry = {
  PARRY_WINDOW_SEC,
  PARRY_POSTURE_PCT,
  PARRY_HITSTOP_SEC,
  PARRY_MISS_CD_SEC,
  STAGGER_DURATION_SEC,
  STAGGER_CRIT_MUL,
  BOSS_EPITHETS,
  getBossDisplayMeta,
  checkBossPhase2,
  initPosture,
  isPostureEligible,
  isInParryWindow,
  getParryableTarget,
  addMonsterPosture,
  enterStagger,
  trigger: triggerAegisParry,
};
if (typeof window !== 'undefined') {
  window.AegisParry = AegisParry;
}

