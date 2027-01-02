
// Interactive Castle / Beacon Final Defense Platform (src/60b-castle.js)
// Loads after 60-towers.js and before 61-monsters.js, 62-game.js, 63-skilltree.js, 72-ui.js.
// Adds: modular 3D hardpoint add-ons inheriting the active Art Style / Biome palette,
// Raycaster-clickable Castle Stronghold popover, 10 castle add-on combat/economy systems,
// and 4 Last Stand active abilities with bottom-HUD cooldown buttons.

const CASTLE_SLOTS = [
  { id: 'gatehouse', name: 'Gatehouse', desc: 'Defends the main gate approach.' },
  { id: 'rampart',   name: 'Corner Ramparts', desc: 'Flanking battlements & command posts.' },
  { id: 'keep',      name: 'Central Keep', desc: 'Heavy artillery & arcane core.' },
  { id: 'perimeter', name: 'Perimeter', desc: 'Outer moat & approach hazards.' },
];

const CASTLE_ABILITIES = [
  { id: 'repulse_nova',      flag: 'castle.ability.repulseNova',      key: 'Q', name: 'Repulse Nova',      cd: 18, color: '#5ce1ff', desc: 'Shockwave pushes enemies back along the path.' },
  { id: 'arrow_rain',        flag: 'castle.ability.arrowRain',        key: 'W', name: 'Arrow Rain',        cd: 22, color: '#e8b04a', desc: 'Flaming barrage hits enemies near the castle.' },
  { id: 'emergency_militia', flag: 'castle.ability.emergencyMilitia', key: 'E', name: 'Emergency Militia', cd: 30, color: '#7fa8f0', desc: 'Deploys 4 elite knights at the gate.' },
  { id: 'scorched_earth',    flag: 'castle.ability.scorchedEarth',    key: 'R', name: 'Scorched Earth',    cd: 28, color: '#ff6c2b', desc: 'Ignites burning ground along the approach.' },
];

const CastleSystem = (() => {
  const _ray = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();
  const _p1 = { x: 0, y: 0, z: 0, tx: 1, tz: 0, s: 0 };
  const _p2 = { x: 0, y: 0, z: 0, tx: 1, tz: 0, s: 0 };
  const _v3 = new THREE.Vector3();

  // Virtual tower object so Telemetry tracks Castle kills/damage cleanly without polluting map tower lists
  const castleTowerProxy = {
    kind: 'castle',
    name: 'Castle',
    lvl: 0,
    x: 0, y: 0, z: 0,
    pad: { x: 0, z: 0, s: 0 },
    alive: true,
    dealt: 0, recent: 0, kills: 0,
    def: { name: 'Castle Stronghold', cost: [0, 0, 0], n: [2, 2, 2], hp: [165, 165, 165], dmg: [22, 22, 22], armorBonus: [1.5, 1.5, 1.5] },
  };

  const S = {
    addons: {},
    shield: 0,
    maxShield: 0,
    shieldRegenT: 0,
    armor: 0,
    warHornActive: false,
    warHornTimer: 0,
    warHornCd: 0,
    oilT: 0.8,
    archerT: 0.6,
    mortarT: 1.4,
    coilT: 1.0,
    moatT: 0.35,
    sallyT: 2.0,
    abilityCd: { repulse_nova: 0, arrow_rain: 0, emergency_militia: 0, scorched_earth: 0 },
    root: null,
    hardpointGroup: null,
    proxyGroup: null,
    addonMeshes: {},
    hitMeshes: [],
    animRefs: {},
    shieldMesh: null,
    warHornRing: null,
    anchorYaw: 0,
    anchorPos: { x: 0, y: 0, z: -11.4 },
    boardRef: null,
    popoverOpen: false,
    selectedSlot: 'all',
    initialized: false,
    pointerDown: null,
    // DOM refs
    popoverEl: null,
    hudEl: null,
    hudBtnRefs: {},
    hpBarFill: null,
    shBarFill: null,
    uiTickT: 0,
    lastAbilityHash: '',
    hovered: false,
  };

  function getAddonRegistry() {
    return (window.__cwRegistries && window.__cwRegistries.castleAddons) || {};
  }

  function hasAddon(id) {
    return !!S.addons[id];
  }

  function addonCost(def) {
    if (!def) return 0;
    const base = Number(def.cost) || 150;
    return Math.max(25, Math.round(typeof modGet === 'function' ? modGet('castle.addonCost', base) : base));
  }

  function getMaxShield() {
    const base = hasAddon('arcane_ward') ? ((getAddonRegistry().arcane_ward && getAddonRegistry().arcane_ward.maxShield) || 40) : 0;
    if (base <= 0 && (typeof modGet !== 'function' || modGet('castle.maxShield', 0) <= 0)) return 0;
    return Math.max(0, Math.round(typeof modGet === 'function' ? modGet('castle.maxShield', base) : base));
  }

  function getShieldRegen() {
    const def = getAddonRegistry().arcane_ward;
    const base = hasAddon('arcane_ward') ? ((def && def.regen) || 3.2) : 0;
    if (base <= 0 && (typeof modGet !== 'function' || modGet('castle.shieldRegen', 0) <= 0)) return 0;
    return Math.max(0, typeof modGet === 'function' ? modGet('castle.shieldRegen', base) : base);
  }

  function getArmor() {
    const def = getAddonRegistry().iron_portcullis;
    const base = hasAddon('iron_portcullis') ? ((def && def.armor) || 0.20) : 0;
    const val = typeof modGet === 'function' ? modGet('castle.armor', base) : base;
    return clamp(val, 0, 0.72);
  }

  function syncStats() {
    const prevMax = S.maxShield;
    S.maxShield = getMaxShield();
    S.armor = getArmor();
    if (S.maxShield > prevMax) {
      S.shield = Math.min(S.maxShield, S.shield + (S.maxShield - prevMax));
    } else if (S.shield > S.maxShield) {
      S.shield = S.maxShield;
    }
    if (S.shieldMesh) {
      S.shieldMesh.visible = S.maxShield > 0 && S.shield > 0.1;
    }
  }

  // Convert Soup -> Mesh inheriting MAT.world shader + cwBaseColor for live biome recoloring
  function soupMesh(S_geo, castShadow = true, role = 'castle_wall') {
    const geo = S_geo.build();
    const m = new THREE.Mesh(geo, MAT.world);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.userData.styleRole = role;
    if (geo.attributes && geo.attributes.color) {
      m.userData.cwBaseColor = geo.attributes.color.array.slice();
    }
    return m;
  }

  function disposeGroup(grp) {
    if (!grp) return;
    grp.traverse(o => {
      if (o.geometry && typeof o.geometry.dispose === 'function') o.geometry.dispose();
      if (o.material && o.material !== MAT.world && o.material !== MAT.water && o.material !== MAT.dark && o.material !== MAT.caster) {
        if (typeof o.material.dispose === 'function') o.material.dispose();
      }
    });
    if (grp.parent) grp.parent.remove(grp);
  }

  function addSoupRing(S1, r, tube, cx, cy, cz, col, o = {}) {
    const segs = o.n || 10;
    const axis = o.axis || 'y'; // 'y' = horizontal XZ ring, 'z' = vertical XY ring
    const sides = o.m || 5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
      const p0 = axis === 'z'
        ? [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cz]
        : [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r];
      const p1 = axis === 'z'
        ? [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cz]
        : [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r];
      S1.seg(p0, p1, tube, tube, col, { n: sides, l: o.l === undefined ? L_METAL : o.l, rough: o.rough });
    }
  }

  function buildAddonGeometry(id) {
    const grp = new THREE.Group();
    grp.name = 'castle_addon_' + id;
    const st = COL.stone, sdk = COL.stoneD, sl = COL.stoneL;
    const wd = COL.woodD, wl = COL.wood, iron = COL.iron, brass = COL.brass, gold = COL.gold, ember = COL.ember;
    const S1 = new Soup();
    const anim = {};

    if (id === 'boiling_oil') {
      // Gatehouse twin suspended iron cauldrons with spouts & timber brackets
      for (const side of [-0.95, 0.95]) {
        S1.box(0.18, 0.18, 0.85, side, 3.85, 0.12, wd, { l: L_WOOD });
        S1.seg([side, 3.25, -0.18], [side, 3.85, 0.42], 0.06, 0.05, wd, { l: L_WOOD, n: 4 });
        S1.cyl(0.36, 0.42, side, 3.58, 0.56, iron, { n: 8, l: L_METAL, rough: 0.55, rt: 1.15 });
        S1.cyl(0.31, 0.08, side, 3.8, 0.56, ember, { n: 8, emis: 0.85, jit: 0 });
        S1.box(0.16, 0.12, 0.34, side, 3.45, 0.88, iron, { l: L_METAL, rough: 0.5 });
      }
      S1.box(2.35, 0.14, 0.16, 0, 3.92, 0.25, iron, { l: L_METAL, rough: 0.5 });
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0xff7020, transparent: true, opacity: 0.75 }));
      glow.position.set(0, 3.82, 0.56);
      anim.oilGlow = glow;
      grp.add(soupMesh(S1));
      const pLight = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.24), new THREE.MeshBasicMaterial({ color: 0xff5a18, transparent: true, opacity: 0.65 }));
      pLight.position.set(0, 3.35, 0.86);
      anim.oilLip = pLight;
      grp.add(pLight);
    } else if (id === 'iron_portcullis') {
      // Reinforced double-beamed iron portcullis & armored gate buttresses
      for (const s of [-1.25, 1.25]) {
        S1.box(0.38, 3.4, 0.42, s, 1.7, 0.28, iron, { l: L_METAL, rough: 0.42 });
        S1.cone(0.22, 0.4, s, 3.6, 0.28, brass, { n: 4, l: L_METAL });
      }
      for (const bx of [-0.9, -0.45, 0, 0.45, 0.9]) {
        S1.box(0.09, 2.75, 0.09, bx, 1.48, 0.28, iron, { l: L_METAL, rough: 0.35 });
        S1.cone(0.08, 0.28, bx, 0.14, 0.28, brass, { n: 4, l: L_METAL, r: [PI, 0, 0] });
      }
      for (const by of [0.55, 1.15, 1.75, 2.35, 2.95]) {
        S1.box(2.3, 0.09, 0.11, 0, by, 0.28, iron, { l: L_METAL, rough: 0.38 });
      }
      S1.box(2.7, 0.28, 0.36, 0, 3.12, 0.32, sdk, { l: L_MASON });
      S1.box(0.95, 0.55, 0.08, 0, 2.2, 0.36, brass, { l: L_METAL, rough: 0.28 });
      grp.add(soupMesh(S1));
    } else if (id === 'sally_port') {
      // Flanking sally guardhouses with blue-gold banner pennants & lance racks
      for (const s of [-1, 1]) {
        const px = s * 1.9;
        S1.box(0.9, 1.95, 1.05, px, 0.98, 0.55, st, { l: L_MASON });
        S1.box(1.06, 0.2, 1.18, px, 1.98, 0.55, sl, { l: L_MASON });
        S1.box(0.52, 1.15, 0.14, px, 0.58, 1.06, wd, { l: L_WOOD });
        S1.box(0.18, 0.18, 0.1, px + s * 0.12, 0.62, 1.14, brass, { l: L_METAL });
        S1.cone(0.75, 0.85, px, 2.5, 0.55, C(0x2d4e7c), { n: 4, l: L_CLOTH, r: [0, PI / 4, 0] });
        S1.box(0.05, 1.5, 0.05, px, 3.2, 0.55, iron, { l: L_METAL });
        clothPanel(S1, { x0: px, x1: px + s * 0.65, yTop: 3.9, len: 0.48, z: 0.55, col: C(0x3a6fc4), col2: gold, rng: makeRng(77 + (s > 0 ? 1 : 0)), nx: 3, ny: 2, sway: 0.9 });
      }
      grp.add(soupMesh(S1));
    } else if (id === 'rampart_archers') {
      // Elevated wooden archer galleries with crenellated shields & arrow quivers on both ramparts
      for (const s of [-1, 1]) {
        const px = s * 2.7;
        S1.box(2.1, 0.28, 1.75, px, 4.15, -0.45, wl, { l: L_WOOD });
        for (const ox of [-0.75, 0, 0.75]) {
          S1.box(0.52, 0.92, 0.16, px + ox, 4.68, 0.35, wd, { l: L_WOOD });
          S1.box(0.56, 0.1, 0.2, px + ox, 5.14, 0.35, iron, { l: L_METAL, rough: 0.45 });
        }
        for (const cx of [-0.85, 0.85]) {
          S1.box(0.14, 1.55, 0.14, px + cx, 5.0, -1.15, wd, { l: L_WOOD });
          S1.box(0.14, 1.55, 0.14, px + cx, 5.0, 0.25, wd, { l: L_WOOD });
        }
        S1.box(2.25, 0.18, 1.95, px, 5.8, -0.45, C(0x6b4528), { l: L_WOOD });
        S1.cone(1.5, 0.65, px, 6.22, -0.45, C(0x4b3522), { n: 4, l: L_THATCH, r: [0, PI / 4, 0] });
        S1.cyl(0.14, 0.36, px + s * 0.6, 4.45, 0.1, C(0x8a5b2d), { n: 6, l: L_WOOD });
      }
      grp.add(soupMesh(S1));
    } else if (id === 'war_horn') {
      // Grand curved brass war horn mounted on stone dais atop left rampart
      const px = -2.4, py = 4.25, pz = -0.5;
      S1.cyl(0.85, 0.38, px, py, pz, sdk, { n: 8, l: L_MASON });
      S1.box(0.14, 0.72, 0.14, px - 0.35, py + 0.5, pz, iron, { l: L_METAL });
      S1.box(0.14, 0.72, 0.14, px + 0.35, py + 0.5, pz, iron, { l: L_METAL });
      S1.cyl(0.14, 0.85, px - 0.1, py + 0.92, pz + 0.18, brass, { n: 8, l: L_METAL, rough: 0.25, rt: 2.35, r: [HPI, 0, 0] });
      S1.cyl(0.32, 0.14, px - 0.1, py + 0.92, pz + 0.66, gold, { n: 8, l: L_METAL, rough: 0.2, rt: 1.25, r: [HPI, 0, 0] });
      addSoupRing(S1, 0.38, 0.055, px - 0.1, py + 0.92, pz + 0.72, gold, { n: 10, m: 5, l: L_METAL, axis: 'z' });
      clothPanel(S1, { x0: px - 0.6, x1: px + 0.6, yTop: 4.15, len: 1.5, z: 0.45, col: gold, col2: C(0x8c2222), rng: makeRng(33), nx: 4, ny: 3, sway: 0.75 });
      grp.add(soupMesh(S1));
      const hRing = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.62, 24),
        new THREE.MeshBasicMaterial({ color: 0xffcf54, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
      );
      hRing.rotation.x = -HPI;
      hRing.position.set(0, 0.18, 0.4);
      anim.hornRing = hRing;
      grp.add(hRing);
      S.warHornRing = hRing;
    } else if (id === 'treasury_vault') {
      // Gilded vaulted treasury room with coin domes & golden banner on right rampart
      const px = 2.4, py = 4.25, pz = -0.5;
      S1.box(1.7, 0.3, 1.5, px, py, pz, sdk, { l: L_MASON });
      S1.box(1.5, 0.95, 1.3, px, py + 0.62, pz, st, { l: L_MASON });
      S1.cyl(0.65, 0.36, px, py + 1.28, pz, gold, { n: 8, l: L_METAL, rough: 0.22, rt: 0.45 });
      S1.box(0.55, 0.62, 0.12, px, py + 0.46, pz + 0.66, iron, { l: L_METAL, rough: 0.35 });
      addSoupRing(S1, 0.18, 0.04, px, py + 0.48, pz + 0.72, gold, { n: 8, m: 5, l: L_METAL, axis: 'z' });
      for (const ox of [-0.55, 0.55]) {
        S1.box(0.28, 0.22, 0.22, px + ox, py + 0.22, pz + 0.62, gold, { l: L_METAL, rough: 0.2 });
      }
      clothPanel(S1, { x0: px - 0.5, x1: px + 0.5, yTop: 4.15, len: 1.45, z: 0.45, col: C(0x286b42), col2: gold, rng: makeRng(91), nx: 3, ny: 3, sway: 0.65 });
      grp.add(soupMesh(S1));
    } else if (id === 'keep_mortar') {
      // Heavy siege mortar turret mounted on the Central Keep platform
      const kz = -2.4, ky = 4.0;
      S1.cyl(1.45, 0.65, 0, ky + 0.3, kz, sdk, { n: 8, l: L_MASON });
      S1.cyl(1.22, 0.24, 0, ky + 0.74, kz, st, { n: 8, l: L_MASON });
      for (const sx of [-0.58, 0.58]) {
        S1.box(0.22, 0.9, 1.05, sx, ky + 1.25, kz, wd, { l: L_WOOD });
        S1.cyl(0.22, 0.14, sx, ky + 1.12, kz + 0.25, iron, { n: 8, l: L_METAL, r: [0, 0, HPI] });
      }
      grp.add(soupMesh(S1));
      // Articulated barrel group so it recoils/swivels toward target
      const barrel = new THREE.Group();
      barrel.position.set(0, ky + 1.42, kz);
      const bMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.38, metalness: 0.78 });
      const bTrim = new THREE.MeshStandardMaterial({ color: 0xd4a448, roughness: 0.28, metalness: 0.85 });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 1.55, 10), bMat);
      tube.rotation.x = 0.68;
      tube.position.set(0, 0.42, 0.32);
      tube.castShadow = true;
      tube.userData.styleRole = 'castle_wall';
      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 6, 12), bTrim);
      band1.rotation.x = 0.68 + HPI;
      band1.position.set(0, 0.88, 0.68);
      band1.userData.styleRole = 'castle_trim';
      const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 6, 12), bTrim);
      band2.rotation.x = 0.68 + HPI;
      band2.position.set(0, 0.12, 0.1);
      band2.userData.styleRole = 'castle_trim';
      barrel.add(tube, band1, band2);
      grp.add(barrel);
      anim.mortarBarrel = barrel;
    } else if (id === 'arcane_ward') {
      // Crystalline rune pedestal on Keep + translucent pulsing ward dome covering castle
      const kz = -2.4, ky = 4.0;
      S1.cyl(0.9, 0.65, 0, ky + 0.32, kz, sdk, { n: 6, l: L_MASON });
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU + 0.4;
        S1.cone(0.16, 1.1, Math.cos(a) * 0.7, ky + 0.95, kz + Math.sin(a) * 0.7, C(0x5ce1ff), { n: 5, emis: 0.45 });
      }
      grp.add(soupMesh(S1));
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.5, 20, 14, 0, TAU, 0, HPI),
        new THREE.MeshBasicMaterial({ color: 0x52d8ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      dome.position.set(0, 0.05, -0.9);
      dome.renderOrder = 3;
      const domeWire = new THREE.Mesh(
        new THREE.SphereGeometry(4.53, 14, 8, 0, TAU, 0, HPI),
        new THREE.MeshBasicMaterial({ color: 0x9cf0ff, wireframe: true, transparent: true, opacity: 0.18, depthWrite: false })
      );
      domeWire.position.copy(dome.position);
      dome.add(domeWire);
      grp.add(dome);
      S.shieldMesh = dome;
      anim.wardDome = dome;
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshBasicMaterial({ color: 0x7ef2ff })
      );
      crystal.position.set(0, ky + 1.85, kz);
      grp.add(crystal);
      anim.wardCrystal = crystal;
    } else if (id === 'overcharge_coil') {
      // Towering Tesla-inspired lightning spire with counter-rotating brass/cyan rings
      const kz = -2.4, ky = 4.0, cx = 1.35;
      S1.cyl(0.65, 0.55, cx, ky + 0.25, kz, sdk, { n: 6, l: L_MASON });
      S1.cyl(0.28, 3.1, cx, ky + 1.85, kz, iron, { n: 8, l: L_METAL, rough: 0.35, rt: 0.58 });
      for (let i = 0; i < 4; i++) {
        addSoupRing(S1, 0.42 - i * 0.04, 0.06, cx, ky + 1.2 + i * 0.62, kz, brass, { n: 10, m: 5, l: L_METAL, axis: 'y' });
      }
      grp.add(soupMesh(S1));
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x80caff })
      );
      orb.position.set(cx, ky + 3.65, kz);
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.055, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0x62b8ff, transparent: true, opacity: 0.85 })
      );
      r1.position.copy(orb.position);
      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.045, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0xc2e6ff, transparent: true, opacity: 0.78 })
      );
      r2.position.copy(orb.position);
      grp.add(orb, r1, r2);
      anim.coilOrb = orb;
      anim.coilR1 = r1;
      anim.coilR2 = r2;
    } else if (id === 'moat_spikes') {
      // Semicircular perimeter trench rim + bristling iron stakes around the gate approach
      for (let i = 0; i < 18; i++) {
        const u = i / 17;
        const a = lerp(-1.35, 1.35, u);
        const rad = 3.15 + (i % 2) * 0.55;
        const sx = Math.sin(a) * rad;
        const sz = 0.55 + Math.cos(a) * rad;
        S1.cone(0.11, 0.88 + (i % 3) * 0.14, sx, 0.32, sz, iron, { n: 4, l: L_METAL, rough: 0.42, r: [Math.cos(a) * 0.38, 0, -Math.sin(a) * 0.38] });
        S1.box(0.28, 0.1, 0.28, sx, 0.05, sz, sdk, { l: L_MASON });
      }
      grp.add(soupMesh(S1, false));
      const moat = new THREE.Mesh(
        new THREE.RingGeometry(2.85, 4.15, 22, 1, -1.45 + HPI, 2.9),
        new THREE.MeshBasicMaterial({ color: 0x3b4858, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
      );
      moat.rotation.x = -HPI;
      moat.position.set(0, 0.06, 0.45);
      grp.add(moat);
    }

    grp.traverse(o => {
      if (o && o.isMesh && !o.userData.styleRole) {
        o.userData.styleRole = (o.material && o.material.isMeshBasicMaterial) ? 'emissive_light' : 'castle_trim';
      }
    });
    if (typeof applyArtStyleToObject === 'function') applyArtStyleToObject(grp);
    S.animRefs[id] = anim;
    return grp;
  }

  function rebuildHardpointMeshes() {
    if (!S.hardpointGroup) return;
    while (S.hardpointGroup.children.length) {
      const ch = S.hardpointGroup.children[0];
      disposeGroup(ch);
    }
    S.addonMeshes = {};
    S.animRefs = {};
    S.shieldMesh = null;
    S.warHornRing = null;
    for (const id of Object.keys(S.addons)) {
      if (!S.addons[id]) continue;
      const g = buildAddonGeometry(id);
      S.hardpointGroup.add(g);
      S.addonMeshes[id] = g;
    }
    syncStats();
  }

  function attachAddonMesh(id) {
    if (!S.hardpointGroup || S.addonMeshes[id]) return;
    const g = buildAddonGeometry(id);
    S.hardpointGroup.add(g);
    S.addonMeshes[id] = g;
    syncStats();
    // Spawn construction burst FX on the castle
    const bx = S.anchorPos.x, by = S.anchorPos.y + 2.4, bz = S.anchorPos.z;
    if (typeof fxDust === 'function') fxDust(bx, by, bz, 12, 2.2, { speed: 2.5 });
    if (typeof fxSparks === 'function') fxSparks(bx, by + 0.5, bz, 10, 4, 2.8, 2.2, 0.8, { size: 0.07 });
    if (typeof sfx === 'function') sfx('hammer', bx, bz, 1.0, 0.2);
  }

  function onBoardReady(B) {
    if (!B || !B.gate) return;
    S.boardRef = B;
    if (S.root) {
      disposeGroup(S.root);
      S.root = null;
    }
    S.root = new THREE.Group();
    S.root.name = 'castle_platform';
    S.hardpointGroup = new THREE.Group();
    S.hardpointGroup.name = 'castle_hardpoints';
    S.proxyGroup = new THREE.Group();
    S.proxyGroup.name = 'castle_hit_proxies';
    S.root.add(S.hardpointGroup);
    S.root.add(S.proxyGroup);

    // Orient Castle.root so local +Z faces down the road toward incoming enemies (handles mirrored boards!)
    const gx = B.gate.x, gy = B.gate.y, gz = B.gate.z;
    let yaw = 0;
    if (typeof pathAt === 'function' && B.L > 2) {
      const p = pathAt(B, Math.max(0, B.L - 2.2), _p1);
      const dx = p.x - gx, dz = p.z - gz;
      if (Math.hypot(dx, dz) > 0.2) yaw = Math.atan2(dx, dz);
    }
    S.anchorPos = { x: gx, y: gy, z: gz };
    S.anchorYaw = yaw;
    S.root.position.set(gx, gy, gz);
    S.root.rotation.y = yaw;
    castleTowerProxy.x = gx; castleTowerProxy.y = gy + 3.2; castleTowerProxy.z = gz;
    castleTowerProxy.pad = { x: gx, z: gz, s: Math.max(0.5, (B.L || 20) - 2.1) };

    // Invisible simplified hit proxies for fast Raycaster picking (Keep + Gatehouse + Beacon Tower)
    const pMat = new THREE.MeshBasicMaterial({ visible: false });
    const makeProxy = (w, h, d, x, y, z, slot) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pMat);
      m.position.set(x, y, z);
      m.userData.isCastle = true;
      m.userData.castleSlot = slot;
      S.proxyGroup.add(m);
      return m;
    };
    S.hitMeshes = [
      makeProxy(10.8, 5.2, 6.2, 0, 2.5, -1.8, 'keep'),
      makeProxy(4.0, 4.4, 2.4, 0, 2.2, 0.3, 'gatehouse'),
      makeProxy(3.6, 8.2, 3.6, -2.5, 4.0, -1.6, 'rampart'),
    ];
    // Also add subtle clickable ring around castle gate approach
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 5.05, 32),
      new THREE.MeshBasicMaterial({ color: 0xe8b04a, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -HPI;
    ring.position.set(0, 0.14, -1.2);
    S.hoverRing = ring;
    S.root.add(ring);

    B.group.add(S.root);
    rebuildHardpointMeshes();
    renderPopover();
  }

  function reset(keepAddons = false) {
    if (!keepAddons) S.addons = {};
    S.warHornActive = false;
    S.warHornTimer = 0;
    S.warHornCd = 0;
    if (typeof ModifierSystem !== 'undefined' && ModifierSystem.clearTemp) {
      ModifierSystem.clearTemp('castle.warHorn.dmg');
      ModifierSystem.clearTemp('castle.warHorn.rate');
    }
    S.oilT = 0.8; S.archerT = 0.6; S.mortarT = 1.4; S.coilT = 1.0; S.moatT = 0.35; S.sallyT = 1.5;
    S.abilityCd = { repulse_nova: 0, arrow_rain: 0, emergency_militia: 0, scorched_earth: 0 };
    syncStats();
    S.shield = S.maxShield;
    rebuildHardpointMeshes();
    renderPopover();
    updateHUD();
  }

  function buyAddon(id) {
    const reg = getAddonRegistry();
    const def = reg[id];
    if (!def || S.addons[id]) return false;
    const cost = addonCost(def);
    if ((G.gold || 0) < cost) {
      if (typeof sfx === 'function') sfx('uiDeny', CAM.x, CAM.z, 0.6);
      return false;
    }
    G.gold -= cost;
    if (typeof UI !== 'undefined' && UI.goldShown > G.gold) UI.goldShown = G.gold;
    S.addons[id] = true;
    S.lastBuiltId = id;
    S.lastBuiltAt = Date.now();
    attachAddonMesh(id);
    if (id === 'arcane_ward') S.shield = S.maxShield;
    if (id === 'sally_port') S.sallyT = 0.25;
    if (window.__cwUISfx && typeof window.__cwUISfx.unlock === 'function') window.__cwUISfx.unlock();
    if (typeof UI !== 'undefined' && UI.banner) UI.banner(def.name + ' Built', 1.8, false);
    renderPopover();
    return true;
  }

  function maxAllAddons() {
    const reg = getAddonRegistry();
    let count = 0;
    for (const id of Object.keys(reg)) {
      if (!S.addons[id]) {
        S.addons[id] = true;
        attachAddonMesh(id);
        count++;
      }
    }
    syncStats();
    S.shield = S.maxShield;
    S.sallyT = 0.2;
    S.oilT = 0.2; S.archerT = 0.2; S.mortarT = 0.2; S.coilT = 0.2;
    renderPopover();
    updateHUD();
    return count;
  }

  function testBreach(n = 10) {
    const B = G.B;
    if (!B || typeof spawnMonster !== 'function') return 0;
    if (G.phase !== 'play') G.phase = 'play';
    const pool = ['orc', 'knight', 'skel', 'golem', 'rat', 'brute'];
    let spawned = 0;
    for (let i = 0; i < n; i++) {
      let ty = pool[i % pool.length];
      if (!MON[ty]) ty = Object.keys(MON)[0] || 'skel';
      const sPos = clamp(B.L - rr(2.2, 6.2) - i * 0.25, 1.0, Math.max(1.0, B.L - 1.5));
      const m = spawnMonster(ty, { s: sPos, lat: rr(-0.85, 0.85), hpMul: 1 + 0.18 * (G.level || 0), pop: 1 });
      if (m) { m.vis = true; spawned++; }
    }
    if (typeof UI !== 'undefined' && UI.banner) UI.banner('Castle Breach!', 2.2, true);
    if (typeof sfx === 'function') sfx('hornBoss', B.gate.x, B.gate.z, 1.1);
    return spawned;
  }

  function triggerWarHorn() {
    const def = getAddonRegistry().war_horn || {};
    const dur = (def.dur || 15) + (typeof modGet === 'function' ? modGet('castle.warHornDur', 0) : 0);
    const dmgBuff = (def.dmgBuff || 0.20) + (typeof modGet === 'function' ? modGet('castle.warHornDmg', 0) : 0);
    const spdBuff = (def.speedBuff || 0.30) + (typeof modGet === 'function' ? modGet('castle.warHornSpeed', 0) : 0);
    S.warHornActive = true;
    S.warHornTimer = dur;
    S.warHornCd = Math.max(20, (def.cd || 45) * (typeof modGet === 'function' ? modGet('castle.warHornCdMul', 1) : 1));
    if (typeof ModifierSystem !== 'undefined' && ModifierSystem.setTemp) {
      ModifierSystem.setTemp('castle.warHorn.dmg', 'tower.all.dmg', dmgBuff, 'mult');
      ModifierSystem.setTemp('castle.warHorn.rate', 'tower.all.rate', -clamp(spdBuff, 0.05, 0.65), 'mult');
    }
    if (G.B) {
      const gx = G.B.gate.x, gy = G.B.gate.y, gz = G.B.gate.z;
      fxTimed(4, gx, gy + 0.2, gz, 18, 18, 2.8, 2.1, 0.5, 0.85, 0.9, { ground: true });
      lightFlash(gx, gy + 3, gz, 0xffd050, 2200, 0.8, 45);
      sfx('horn', gx, gz, 1.35, 0.85);
    }
    if (typeof UI !== 'undefined' && UI.banner) UI.banner('War Horn! Towers Empowered', 2.4, false);
  }

  function spawnCastleKnight(slot, isMilitia = false) {
    const B = G.B;
    if (!B || !B.gate) return null;
    const def = getAddonRegistry().sally_port || {};
    const maxHp = Math.round(typeof modGet === 'function' ? modGet('castle.knightHp', def.hp || 165) : (def.hp || 165));
    const dmg = Math.round(typeof modGet === 'function' ? modGet('castle.knightDmg', def.dmg || 22) : (def.dmg || 22));
    const sp = Math.max(0.5, B.L - (isMilitia ? 2.4 + (slot % 2) * 0.7 : 2.1));
    const lat = isMilitia ? ((slot - 1.5) * 0.55) : (slot === 0 ? -0.58 : 0.58);
    const p = pathAt(B, sp, _p1);
    const kx = p.x - p.tz * lat, kz = p.z + p.tx * lat, ky = B.heightAt(kx, kz);
    const f = {
      isMan: true, isCastleUnit: true, isMilitia: !!isMilitia, unitType: 'pikeman', fly: false, blocksMelee: true,
      tower: castleTowerProxy, slot, x: kx, y: ky, z: kz, yaw: Math.atan2(-p.tx, -p.tz),
      ph: rnd() * TAU, mv: 0, atk: -1, flinch: 0, flash: 0, hp: maxHp, maxHp, dmg,
      rad: 0.3, mass: 12, s: sp, lat, onRoad: true, state: 'ready', target: null, cd: rr(0.1, 0.35),
      torch: false, keg: false, gone: false, dead: false, vf: 0, scale: isMilitia ? 1.0 : 1.06,
      struck: false, alive: true, lI: 0, lx: 0, ly: 0, lz: 0, lseed: rnd() * 9, flame: null, leave: false, lvlUp: false,
      weapon: KIT.item ? KIT.item.halberd : null, shield: KIT.item ? KIT.item.shieldH : null,
      helm: true, plate: true, age: 0, foes: 0, armorBonus: 1.5, maxAge: isMilitia ? 25 : 0,
      homeX: kx, homeZ: kz, homeS: sp,
    };
    G.men.push(f);
    if (typeof fxDust === 'function') fxDust(kx, ky + 0.1, kz, 6, 0.7, { speed: 1.8 });
    return f;
  }

  function triggerArcanePulse() {
    const B = G.B;
    if (!B) return;
    const def = getAddonRegistry().arcane_ward || {};
    const gx = B.gate.x, gy = B.gate.y, gz = B.gate.z;
    const r = (def.pulseR || 7.5) + (typeof modGet === 'function' ? modGet('castle.pulseR', 0) : 0);
    const dmg = (def.pulseDmg || 38) * (typeof modGet === 'function' ? modGet('castle.dmgMul', 1) : 1);
    const kb = def.knockback || 3.2;
    fxTimed(4, gx, gy + 0.25, gz, r * 2.1, r * 2.1, 0.5, 2.2, 3.2, 0.9, 0.65, { ground: true });
    fxSparks(gx, gy + 1.4, gz, 24, 6.5, 0.6, 2.4, 3.2, { size: 0.08, grav: 2 });
    lightFlash(gx, gy + 1.5, gz, 0x52e2ff, 2000, 0.6, 36);
    sfx('explode', gx, gz, 0.95, 1.1);
    FX.shake = Math.min(1.1, FX.shake + 0.4);
    for (const m of G.mons) {
      if (m.dead || m.hp <= 0 || !m.vis) continue;
      const d = Math.hypot(m.x - gx, m.z - gz);
      if (d > r + m.rad) continue;
      const dx = (m.x - gx) / (d || 1), dz = (m.z - gz) / (d || 1);
      if (!m.fly) m.s = Math.max(0.5, m.s - kb * (m.def.boss ? 0.35 : 1));
      hitMonster(m, dmg, 'blast', dx, dz, castleTowerProxy);
    }
    if (typeof UI !== 'undefined' && UI.banner) UI.banner('Arcane Ward Shattered!', 1.8, false);
  }

  // Called from leak(m) in src/61-monsters.js
  function onLeak(m, baseLives) {
    let incoming = Math.max(1, Number(baseLives) || 1);
    const siege = (m && typeof getMonsterTrait === 'function') ? Number(getMonsterTrait(m, 'siegeMult')) : 0;
    if (siege > 1) incoming = Math.round(incoming * siege);
    const B = G.B;
    // Iron Portcullis melee damage reflection
    if (hasAddon('iron_portcullis') && m && !m.dead && !m.fly && B) {
      const refPct = (getAddonRegistry().iron_portcullis && getAddonRegistry().iron_portcullis.reflect) || 0.35;
      const reflectDmg = Math.max(12, (m.maxHp || m.hp || 40) * refPct);
      fxSparks(B.gate.x, B.gate.y + 1.4, B.gate.z, 12, 4.2, 2.8, 2.4, 1.1, { size: 0.065 });
      for (const o of G.mons) {
        if (o.dead || o.hp <= 0 || o.fly) continue;
        if (dist2(o.x, o.z, B.gate.x, B.gate.z) < 4.5 * 4.5) {
          hitMonster(o, reflectDmg * (o === m ? 1 : 0.45), 'sword', 0, 0, castleTowerProxy);
        }
      }
    }
    if (G.godMode) return 0;
    // Armor buffer mitigation
    const armor = getArmor();
    if (armor > 0) {
      incoming = Math.max(1, Math.round(incoming * (1 - armor)));
    }
    // Arcane Ward shield absorbs damage first (scaled 1 HP = 8 shield pts for meaningful buffer)
    if (S.maxShield > 0 && S.shield > 0) {
      const shCost = incoming * 8;
      if (S.shield >= shCost) {
        S.shield -= shCost;
        incoming = 0;
        if (B) fxTimed(4, B.gate.x, B.gate.y + 0.8, B.gate.z, 5, 5, 0.5, 2.0, 3.0, 0.65, 0.3, { ground: true });
      } else {
        const absorbedLives = Math.floor(S.shield / 8);
        S.shield = 0;
        incoming = Math.max(0, incoming - absorbedLives);
        triggerArcanePulse();
      }
      S.shieldRegenT = 4.0;
    }
    // Check War Horn trigger after projected HP loss
    const nextHp = Math.max(0, G.lives - incoming);
    if (hasAddon('war_horn') && !S.warHornActive && S.warHornCd <= 0 && G.maxLives > 0 && nextHp > 0 && nextHp / G.maxLives <= 0.5) {
      triggerWarHorn();
    }
    return incoming;
  }

  // Called from killMonster in src/61-monsters.js
  function getKillBonus(m, baseGold) {
    if (!hasAddon('treasury_vault') || !G.B || !m) return 0;
    const def = getAddonRegistry().treasury_vault || {};
    const r = def.radius || 13.5;
    if (dist2(m.x, m.z, G.B.gate.x, G.B.gate.z) <= r * r) {
      const pct = (def.killBonus || 0.30) + (typeof modGet === 'function' ? modGet('castle.killBonus', 0) : 0);
      return Math.round(baseGold * pct);
    }
    return 0;
  }

  // Called from endWave in src/62-game.js
  function onWaveEnd() {
    if (!hasAddon('treasury_vault') || (G.gold || 0) <= 0) return 0;
    const def = getAddonRegistry().treasury_vault || {};
    const pct = (def.interest || 0.05) + (typeof modGet === 'function' ? modGet('castle.interest', 0) : 0);
    const interest = Math.min(500, Math.round(G.gold * pct));
    if (interest > 0) {
      G.gold += interest;
      if (typeof Telemetry !== 'undefined' && Telemetry.addWaveGold) Telemetry.addWaveGold(interest);
      if (typeof UI !== 'undefined' && UI.banner) UI.banner('Vault Interest +' + interest + 'g', 1.8, false);
    }
    return interest;
  }

  function updateAddons(dt) {
    const B = G.B;
    if (!B || !B.gate || G.phase !== 'play') return;
    const gx = B.gate.x, gy = B.gate.y, gz = B.gate.z;
    const reg = getAddonRegistry();
    const dmgMul = typeof modGet === 'function' ? modGet('castle.dmgMul', 1) : 1;
    const rateMul = Math.max(0.4, typeof modGet === 'function' ? modGet('castle.rateMul', 1) : 1);

    // Sync castle-owned unit positions & temporary militia lifespan
    for (const f of G.men) {
      if (!f.isCastleUnit || f.dead) continue;
      if (f.isMilitia && f.maxAge > 0 && f.age >= f.maxAge) {
        f.leave = true;
      }
    }

    // 1. War Horn cooldown & duration
    if (S.warHornCd > 0) S.warHornCd = Math.max(0, S.warHornCd - dt);
    if (S.warHornActive) {
      S.warHornTimer -= dt;
      if (S.warHornRing) {
        const pulse = 0.5 + 0.5 * Math.sin(G.t * 5);
        S.warHornRing.scale.setScalar(1.2 + pulse * 0.65);
        S.warHornRing.material.opacity = 0.35 + pulse * 0.25;
      }
      if (S.warHornTimer <= 0) {
        S.warHornActive = false;
        if (S.warHornRing) S.warHornRing.material.opacity = 0;
        if (typeof ModifierSystem !== 'undefined' && ModifierSystem.clearTemp) {
          ModifierSystem.clearTemp('castle.warHorn.dmg');
          ModifierSystem.clearTemp('castle.warHorn.rate');
        }
      }
    } else if (hasAddon('war_horn') && S.warHornCd <= 0 && G.maxLives > 0 && G.lives / G.maxLives <= 0.5) {
      triggerWarHorn();
    }

    // 2. Arcane Ward regenerating shield
    if (S.maxShield > 0) {
      if (S.shieldRegenT > 0) S.shieldRegenT -= dt;
      else if (S.shield < S.maxShield) {
        S.shield = Math.min(S.maxShield, S.shield + getShieldRegen() * dt);
      }
      if (S.shieldMesh) {
        S.shieldMesh.visible = S.shield > 0.1;
        const pct = sat(S.shield / Math.max(1, S.maxShield));
        S.shieldMesh.material.opacity = 0.08 + pct * 0.14 + Math.sin(G.t * 3.0) * 0.025;
      }
    }

    // 3. Boiling Oil (Gatehouse: AoE burn DoT + slow on gate attackers)
    if (hasAddon('boiling_oil')) {
      const def = reg.boiling_oil || {};
      S.oilT -= dt;
      if (S.oilT <= 0) {
        const r = def.range || 5.5;
        const hits = G.mons.filter(m => !m.dead && m.hp > 0 && !m.fly && m.vis && dist2(m.x, m.z, gx, gz) <= r * r);
        if (hits.length) {
          S.oilT = (def.cd || 2.6) * rateMul;
          fxTimed(4, gx, gy + 0.12, gz + 0.4, r * 1.9, r * 1.9, 2.8, 1.0, 0.2, 0.8, 0.7, { ground: true });
          fxEmbers(gx, gy + 2.8, gz, 24, 0.8);
          sfx('ignite', gx, gz, 0.9, 0.5);
          for (const m of hits) {
            m.burnT = Math.max(m.burnT || 0, def.burnT || 3.5);
            m.burnDmg = Math.max(m.burnDmg || 0, (def.dps || 16) * dmgMul);
            m.burnTower = castleTowerProxy;
            slowMonster(m, def.slow || 0.35, def.slowT || 2.8);
            hitMonster(m, (def.dps || 16) * 0.7 * dmgMul, 'fire', 0, 0, castleTowerProxy);
          }
        } else {
          S.oilT = 0.4;
        }
      }
    }

    // 4. Rampart Archers (Rampart: multi-arrow volleys at medium range)
    if (hasAddon('rampart_archers')) {
      const def = reg.rampart_archers || {};
      S.archerT -= dt;
      if (S.archerT <= 0) {
        const r = def.range || 13.0;
        const cands = G.mons.filter(m => !m.dead && m.hp > 0 && m.vis && !m.burrowed && dist2(m.x, m.z, gx, gz) <= r * r)
          .sort((a, b) => (b.prog || 0) - (a.prog || 0));
        if (cands.length) {
          S.archerT = (def.cd || 1.75) * rateMul;
          const count = Math.round((def.arrows || 3) + (typeof modGet === 'function' ? modGet('castle.extraArrows', 0) : 0));
          const dmg = (def.dmg || 18) * dmgMul;
          for (let i = 0; i < count; i++) {
            const tgt = cands[i % cands.length];
            const ox = (i % 2 === 0 ? -2.7 : 2.7);
            const sx = gx + Math.cos(S.anchorYaw) * ox, sy = gy + 4.9, sz = gz - Math.sin(S.anchorYaw) * ox;
            shootArrow(sx, sy, sz, tgt, dmg, castleTowerProxy, false);
          }
          sfx('bow', gx, gz, 0.7, 0.9);
        } else {
          S.archerT = 0.35;
        }
      }
    }

    // 5. Keep Mortar (Keep: long-range splash shells on final third of path)
    if (hasAddon('keep_mortar')) {
      const def = reg.keep_mortar || {};
      S.mortarT -= dt;
      if (S.mortarT <= 0) {
        const minProg = def.minProg || 0.65;
        const cands = G.mons.filter(m => !m.dead && m.hp > 0 && !m.fly && m.vis && (m.prog || 0) >= minProg)
          .sort((a, b) => (b.prog || 0) - (a.prog || 0));
        if (cands.length) {
          const tgt = cands[0];
          S.mortarT = (def.cd || 3.6) * rateMul;
          const dmg = (def.dmg || 78) * dmgMul;
          const splash = def.splash || 2.5;
          const sx = gx - Math.sin(S.anchorYaw) * 2.4, sy = gy + 5.8, sz = gz - Math.cos(S.anchorYaw) * 2.4;
          const T = clamp(Math.hypot(tgt.x - sx, tgt.z - sz) / 16, 0.55, 1.05);
          const q = aimPoint(tgt, T, _p2);
          G.shells.push({ x0: sx, y0: sy, z0: sz, tx: q.x, ty: B.heightAt(q.x, q.z), tz: q.z, t: 0, T, dmg, splash, tower: castleTowerProxy, x: sx, y: sy, z: sz, arc: 4.5, sm: 0 });
          const bar = S.animRefs.keep_mortar && S.animRefs.keep_mortar.mortarBarrel;
          if (bar) bar.rotation.y = Math.atan2(q.x - sx, q.z - sz) - S.anchorYaw;
          sfx('cannon', sx, sz, 0.95, 0.7);
        } else {
          S.mortarT = 0.45;
        }
      }
    }

    // 6. Overcharge Coil (Keep: chain lightning up to 5 targets in inner zone)
    if (hasAddon('overcharge_coil')) {
      const def = reg.overcharge_coil || {};
      S.coilT -= dt;
      if (S.coilT <= 0) {
        const r = def.range || 11.0;
        const first = G.mons.filter(m => !m.dead && m.hp > 0 && m.vis && dist2(m.x, m.z, gx, gz) <= r * r)
          .sort((a, b) => (b.prog || 0) - (a.prog || 0))[0];
        if (first) {
          S.coilT = (def.cd || 2.5) * rateMul;
          const maxJumps = Math.round((def.jumps || 5) + (typeof modGet === 'function' ? modGet('castle.coilJumps', 0) : 0));
          const dmg = (def.dmg || 30) * dmgMul;
          const hitSet = new Set();
          let cur = first;
          let ox = gx + Math.cos(S.anchorYaw) * 1.35 - Math.sin(S.anchorYaw) * 2.4;
          let oy = gy + 7.65;
          let oz = gz - Math.sin(S.anchorYaw) * 1.35 - Math.cos(S.anchorYaw) * 2.4;
          for (let j = 0; j < maxJumps && cur; j++) {
            hitSet.add(cur);
            const tx = cur.x, ty = cur.y + (cur.hitH || 0.6), tz = cur.z;
            fxBolt([ox, oy, oz], [tx, ty, tz], 0.24, [0.55, 1.8, 3.2], 0.055);
            fxSparks(tx, ty, tz, 6, 3.0, 0.7, 1.8, 3.0, { size: 0.055 });
            slowMonster(cur, def.slow || 0.28, def.slowT || 1.2);
            hitMonster(cur, dmg * Math.pow(0.9, j), 'shock', 0, 0, castleTowerProxy);
            ox = tx; oy = ty; oz = tz;
            let next = null, bd = 6.5 * 6.5;
            for (const o of G.mons) {
              if (o.dead || o.hp <= 0 || !o.vis || hitSet.has(o)) continue;
              const d2 = dist2(ox, oz, o.x, o.z);
              if (d2 < bd) { bd = d2; next = o; }
            }
            cur = next;
          }
          sfx('zap', gx, gz, 0.8, 1.1);
        } else {
          S.coilT = 0.35;
        }
      }
    }

    // 7. Moat Spikes (Perimeter: 50% slow + bleed around castle approach)
    if (hasAddon('moat_spikes')) {
      const def = reg.moat_spikes || {};
      S.moatT -= dt;
      if (S.moatT <= 0) {
        const tick = def.tick || 0.45;
        S.moatT = tick;
        const r = def.range || 7.2;
        const dps = (def.bleedDps || 11) + (typeof modGet === 'function' ? modGet('castle.spikeBleed', 0) : 0);
        for (const m of G.mons) {
          if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
          if (dist2(m.x, m.z, gx, gz) <= r * r) {
            slowMonster(m, def.slow || 0.50, 0.85);
            hitMonster(m, dps * tick * dmgMul, 'sword', 0, 0, castleTowerProxy);
          }
        }
      }
    }

    // 8. Sally Port (Gatehouse: keeps 2 elite knights in front of the gate)
    if (hasAddon('sally_port')) {
      const def = reg.sally_port || {};
      const want = Math.round((def.count || 2) + (typeof modGet === 'function' ? modGet('castle.extraKnights', 0) : 0));
      const aliveKnights = G.men.filter(f => f.isCastleUnit && !f.isMilitia && !f.dead && !f.gone);
      if (aliveKnights.length < want) {
        S.sallyT -= dt;
        if (S.sallyT <= 0) {
          spawnCastleKnight(aliveKnights.length, false);
          S.sallyT = (def.respawn || 11) * rateMul;
        }
      }
    }
  }

  function updateVisuals(dt) {
    const t = G.t || 0;
    const oc = S.animRefs.overcharge_coil;
    if (oc) {
      if (oc.coilR1) { oc.coilR1.rotation.x = t * 1.6; oc.coilR1.rotation.y = t * 1.1; }
      if (oc.coilR2) { oc.coilR2.rotation.x = -t * 2.1; oc.coilR2.rotation.z = t * 1.4; }
    }
    const aw = S.animRefs.arcane_ward;
    if (aw && aw.wardCrystal) {
      aw.wardCrystal.rotation.y = t * 1.8;
      aw.wardCrystal.position.y = 5.85 + Math.sin(t * 2.5) * 0.16;
    }
    if (S.hoverRing) {
      const targetOp = S.popoverOpen ? 0.55 : (S.hovered ? 0.4 : 0.0);
      S.hoverRing.material.opacity = damp(S.hoverRing.material.opacity, targetOp, 10, dt);
    }
  }

  function triggerAbility(id) {
    const ab = CASTLE_ABILITIES.find(a => a.id === id);
    if (!ab) return false;
    if (typeof modHas !== 'function' || !modHas(ab.flag)) return false;
    if ((S.abilityCd[id] || 0) > 0) {
      if (typeof sfx === 'function') sfx('uiDeny', CAM.x, CAM.z, 0.6);
      return false;
    }
    const B = G.B;
    if (!B || !B.gate || G.phase !== 'play') return false;
    const cdMul = clamp(typeof modGet === 'function' ? modGet('castle.abilityCdMul', 1) : 1, 0.35, 1.5);
    const powMul = typeof modGet === 'function' ? modGet('castle.abilityPower', 1) : 1;
    S.abilityCd[id] = ab.cd * cdMul;
    const gx = B.gate.x, gy = B.gate.y, gz = B.gate.z;

    if (id === 'repulse_nova') {
      const r = 11.5, dmg = 55 * powMul;
      fxTimed(4, gx, gy + 0.25, gz, r * 2, r * 2, 0.7, 2.5, 3.2, 0.95, 0.75, { ground: true });
      lightFlash(gx, gy + 2, gz, 0x62e8ff, 2400, 0.6, 42);
      FX.shake = Math.min(1.2, FX.shake + 0.55);
      sfx('explode', gx, gz, 1.1, 0.6);
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || !m.vis) continue;
        if (dist2(m.x, m.z, gx, gz) <= r * r) {
          if (!m.fly) m.s = Math.max(0.8, m.s - 6.0 * (m.def.boss ? 0.35 : 1));
          hitMonster(m, dmg, 'blast', 0, 0, castleTowerProxy);
        }
      }
      UI.banner('Repulse Nova!', 1.8, false);
    } else if (id === 'arrow_rain') {
      const targets = G.mons.filter(m => !m.dead && m.hp > 0 && m.vis)
        .sort((a, b) => (b.prog || 0) - (a.prog || 0));
      const dmg = 34 * powMul;
      const n = 18;
      for (let i = 0; i < n; i++) {
        const tgt = targets.length ? targets[i % targets.length] : null;
        if (tgt) {
          const sx = tgt.x + rr(-4.5, 4.5), sy = gy + 12 + rr(0, 4), sz = tgt.z + rr(-4.5, 4.5);
          shootArrow(sx, sy, sz, tgt, dmg, castleTowerProxy, i % 3 === 0);
        } else {
          const p = pathAt(B, clamp(B.L - rr(1.5, 10), 0.5, B.L), _p1);
          G.stuck.push({ x: p.x + rr(-1, 1), y: p.y + 0.12, z: p.z + rr(-1, 1), dx: 0.2, dy: -0.9, dz: 0.2, life: 3.0 });
        }
      }
      sfx('bow', gx, gz, 1.1, 0.75);
      UI.banner('Arrow Rain!', 1.8, false);
    } else if (id === 'emergency_militia') {
      for (let i = 0; i < 4; i++) spawnCastleKnight(i, true);
      sfx('horn', gx, gz, 1.15, 1.0);
      UI.banner('Emergency Militia Deployed!', 2.0, false);
    } else if (id === 'scorched_earth') {
      for (let i = 0; i < 5; i++) {
        const sp = clamp(B.L - 2.0 - i * 2.2, 1.0, B.L - 0.5);
        const p = pathAt(B, sp, _p1);
        if (G.burnZones && G.burnZones.length < 24) {
          G.burnZones.push({ x: p.x, y: B.heightAt(p.x, p.z), z: p.z, r: 2.5, t: 8.0, tick: 0.2, dps: 30 * powMul, tower: castleTowerProxy });
        }
        fxExplosion(p.x, p.y + 0.2, p.z, 0.9);
      }
      FX.shake = Math.min(1.1, FX.shake + 0.45);
      sfx('ignite', gx, gz, 1.2, 0.4);
      UI.banner('Scorched Earth!', 2.0, true);
    }
    updateHUD();
    return true;
  }

  function update(dt) {
    if (!S.initialized) return;
    for (const ab of CASTLE_ABILITIES) {
      if ((S.abilityCd[ab.id] || 0) > 0) S.abilityCd[ab.id] = Math.max(0, S.abilityCd[ab.id] - dt);
    }
    updateAddons(dt);
    updateVisuals(dt);
    S.uiTickT += dt;
    if (S.uiTickT >= 0.12) {
      S.uiTickT = 0;
      updateHUD();
      if (S.popoverOpen) refreshPopoverStats();
    }
  }

  function raycastCastle(clientX, clientY) {
    if (!S.root || !R.cam || !R.canvas) return false;
    const rect = R.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _ray.setFromCamera(_ndc, R.cam);
    const targets = S.hitMeshes.slice();
    if (S.boardRef && S.boardRef.pieces) {
      for (const p of S.boardRef.pieces) {
        if (p.kind === 'keep' || p.kind === 'beaconTower') targets.push(p.mesh);
      }
    }
    const hits = _ray.intersectObjects(targets, false);
    return hits.length > 0;
  }

  function bindCanvasEvents() {
    const cv = R.canvas;
    if (!cv) return;
    cv.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      S.pointerDown = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    cv.addEventListener('pointermove', e => {
      if (window.SkillTree && window.SkillTree.open) return;
      if (S.pointerDown) return;
      if (G.phase === 'play' && raycastCastle(e.clientX, e.clientY)) S.hovered = true;
      else S.hovered = false;
    });
    cv.addEventListener('pointerup', e => {
      if (!S.pointerDown || e.button !== 0) return;
      const d = Math.hypot(e.clientX - S.pointerDown.x, e.clientY - S.pointerDown.y);
      S.pointerDown = null;
      if (d > 6) return;
      if (window.SkillTree && window.SkillTree.open) return;
      if (G.phase !== 'play') return;
      // Do not intercept if clicking on UI overlays or Dev Panel edit mode
      const dp = document.getElementById('cw-dev-panel');
      if (dp && dp.dataset.editMode === '1') return;
      if (S.popoverEl && S.popoverEl.contains(e.target)) return;
      if (S.hudEl && S.hudEl.contains(e.target)) return;
      if (raycastCastle(e.clientX, e.clientY)) {
        // Let tower build pads win if the cursor is directly over one
        const rect = cv.getBoundingClientRect();
        if (G.B && G.B.pads && R.cam) {
          for (const pad of G.B.pads) {
            _v3.set(pad.x, pad.y + 0.5, pad.z).project(R.cam);
            const sx = rect.left + (_v3.x * 0.5 + 0.5) * rect.width;
            const sy = rect.top + (-_v3.y * 0.5 + 0.5) * rect.height;
            if (Math.hypot(e.clientX - sx, e.clientY - sy) < 34) return;
          }
        }
        if (typeof UI !== 'undefined' && UI.menu) UI.closeMenu();
        setOpen(!S.popoverOpen);
        if (typeof sfx === 'function') sfx('uiClick', S.anchorPos.x, S.anchorPos.z, 0.85);
      }
    });
    window.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape' && S.popoverOpen) { setOpen(false); return; }
      if (G.phase !== 'play' || G.paused) return;
      const k = e.key.toUpperCase();
      for (const ab of CASTLE_ABILITIES) {
        if (ab.key === k && typeof modHas === 'function' && modHas(ab.flag)) {
          triggerAbility(ab.id);
          return;
        }
      }
    });
  }

  function ensureDOM() {
    if (S.popoverEl) return;
    const style = document.createElement('style');
    style.textContent = `
#cw-castle-pop, #cw-castle-pop *, #cw-castle-hud, #cw-castle-hud * {
  box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
#cw-castle-pop {
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: min(560px, 94vw); max-height: 82vh; z-index: 9400;
  display: none; flex-direction: column;
  background: rgba(14, 17, 26, 0.96); color: #efe4cd;
  border: 1.5px solid rgba(232, 176, 74, 0.55); border-radius: 8px;
  box-shadow: 0 18px 48px rgba(0,0,0,0.65); overflow: hidden;
  pointer-events: auto;
}
#cw-castle-pop.open { display: flex; }
.cwc-hdr {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 16px; border-bottom: 1px solid rgba(232, 176, 74, 0.25);
  background: rgba(20, 24, 36, 0.98);
}
.cwc-title { font-size: 14px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #e8b04a; }
.cwc-close {
  appearance: none; background: rgba(34, 40, 56, 0.95); color: #efe4cd;
  border: 1px solid rgba(232, 176, 74, 0.35); border-radius: 4px; padding: 4px 10px;
  cursor: pointer; font-size: 11px; font-weight: 700;
}
.cwc-close:hover { border-color: #e8b04a; }
.cwc-stats {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
  padding: 10px 16px; background: rgba(10, 12, 19, 0.85);
  border-bottom: 1px solid rgba(167, 158, 138, 0.18);
}
.cwc-stat { font-size: 11px; color: #b7afa0; }
.cwc-stat b { display: block; font-size: 13px; color: #ffe2a0; margin-top: 2px; }
.cwc-bar { height: 5px; background: rgba(255,255,255,0.1); border-radius: 3px; overflow: hidden; margin-top: 4px; }
.cwc-bar > i { display: block; height: 100%; background: #e8b04a; }
.cwc-bar.sh > i { background: #5ce1ff; }
.cwc-tabs {
  display: flex; gap: 6px; padding: 8px 16px; flex-wrap: wrap;
  border-bottom: 1px solid rgba(167, 158, 138, 0.16);
}
.cwc-tab {
  appearance: none; background: rgba(24, 29, 42, 0.9); color: #a79e8a;
  border: 1px solid rgba(167, 158, 138, 0.25); border-radius: 4px;
  padding: 4px 9px; font-size: 10.5px; font-weight: 700; cursor: pointer;
}
.cwc-tab.active { color: #ffe2a0; border-color: #e8b04a; background: rgba(48, 40, 22, 0.95); }
.cwc-list {
  flex: 1; overflow-y: auto; padding: 12px 16px;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(235px, 1fr)); gap: 9px;
}
.cwc-card {
  display: flex; flex-direction: column; justify-content: space-between;
  padding: 9px 10px; border-radius: 6px;
  background: rgba(22, 26, 38, 0.95); border: 1px solid rgba(167, 158, 138, 0.24);
}
.cwc-card.built { border-color: #e8b04a; background: rgba(40, 34, 20, 0.92); }
.cwc-ctop { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.cwc-cname { font-size: 11.5px; font-weight: 700; color: #efe4cd; }
.cwc-slot {
  font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em;
  padding: 1px 5px; border-radius: 3px; color: #c7b999; background: rgba(10, 12, 19, 0.8);
}
.cwc-cdesc { font-size: 10px; color: #a79e8a; line-height: 1.3; margin: 5px 0 8px; }
.cwc-buy {
  appearance: none; width: 100%; padding: 5px 8px; border-radius: 4px; cursor: pointer;
  font-size: 10.5px; font-weight: 700; border: 1px solid rgba(232, 176, 74, 0.5);
  background: rgba(44, 38, 22, 0.95); color: #ffe2a0;
}
.cwc-buy:hover:not(:disabled) { background: rgba(74, 58, 26, 0.98); border-color: #ffd966; }
.cwc-buy:disabled { opacity: 0.55; cursor: not-allowed; }
.cwc-buy.built { background: rgba(26, 48, 30, 0.9); border-color: #7cc47f; color: #b5f0b8; }

#cw-castle-hud {
  position: fixed;
  left: max(12px, env(safe-area-inset-left, 0px));
  top: calc(var(--cw-hud-top, 68px) + 8px);
  bottom: auto;
  transform: none;
  display: flex; align-items: center; flex-wrap: wrap; gap: 7px;
  max-width: calc(100vw - 24px);
  z-index: 8800; pointer-events: auto;
  transition: top 0.24s ease;
}
@media (max-width: 1650px) {
  body.cw-boss-active #cw-castle-hud {
    top: calc(var(--cw-hud-top, 68px) + 68px);
  }
}
.cwa-btn {
  appearance: none; display: flex; flex-direction: column; align-items: center;
  min-width: 0; padding: 5px 10px; border-radius: 5px; cursor: pointer;
  background: rgba(14, 17, 26, 0.94); color: #efe4cd;
  border: 1.5px solid rgba(232, 176, 74, 0.55); font-size: 10.5px; font-weight: 700;
}
.cwa-btn:hover:not(:disabled) { background: rgba(34, 40, 56, 0.96); }
.cwa-btn:disabled { opacity: 0.6; cursor: not-allowed; border-color: #485063; }
.cwa-btn small { font-size: 9px; color: #a79e8a; margin-top: 1px; }
.cwa-btn.castle-open { min-width: 68px; border-color: rgba(232, 176, 74, 0.4); }
body.cw-menu-active #cw-castle-hud,
body.cw-clean-capture #cw-castle-hud {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
`;
    document.head.appendChild(style);

    S.popoverEl = document.createElement('div');
    S.popoverEl.id = 'cw-castle-pop';
    S.popoverEl.setAttribute('role', 'dialog');
    S.popoverEl.setAttribute('aria-label', 'Castle Stronghold');
    document.body.appendChild(S.popoverEl);

    S.hudEl = document.createElement('div');
    S.hudEl.id = 'cw-castle-hud';
    document.body.appendChild(S.hudEl);

    const stop = e => e.stopPropagation();
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'touchstart', 'touchend']) {
      S.popoverEl.addEventListener(ev, stop);
      S.hudEl.addEventListener(ev, stop);
    }
  }

  function refreshPopoverStats() {
    if (!S.popoverEl || !S.popoverOpen) return;
    const hpVal = S.popoverEl.querySelector('[data-cwc="hp"]');
    const shVal = S.popoverEl.querySelector('[data-cwc="sh"]');
    const arVal = S.popoverEl.querySelector('[data-cwc="ar"]');
    const hp = Math.max(0, Math.round(G.lives || 0)), mhp = Math.max(1, Math.round(G.maxLives || 20));
    if (hpVal) hpVal.textContent = `${hp} / ${mhp}`;
    if (S.hpBarFill) S.hpBarFill.style.width = `${sat(hp / mhp) * 100}%`;
    if (shVal) shVal.textContent = S.maxShield > 0 ? `${Math.round(S.shield)} / ${S.maxShield}` : '0 / 0';
    if (S.shBarFill) S.shBarFill.style.width = `${S.maxShield > 0 ? sat(S.shield / S.maxShield) * 100 : 0}%`;
    if (arVal) arVal.textContent = `${Math.round(S.armor * 100)}%` + (S.warHornActive ? ' · HORN!' : '');
    const resTab = S.popoverEl.querySelector('[data-cwc-tab="research"]');
    if (resTab && window.CastleResearch) resTab.textContent = `Research Codex (${window.CastleResearch.rp || 0} RP)`;
  }

  const ADDON_ICONS = {
    boiling_oil: 'oil',
    iron_portcullis: 'portcullis',
    rampart_archers: 'bow',
    keep_mortar: 'cannon',
    arcane_ward: 'ward',
    moat_spikes: 'spikes',
    sally_port: 'knight',
    overcharge_coil: 'coil',
    war_horn: 'horn',
    treasury_vault: 'vault',
  };

  function addonIconSvg(id) {
    const key = ADDON_ICONS[id] || 'castle';
    if (typeof window !== 'undefined' && window.__cwIcons && typeof window.__cwIcons.get === 'function') {
      return window.__cwIcons.get(key, 20);
    }
    return '';
  }

  function renderPopover() {
    ensureDOM();
    if (!S.popoverEl) return;
    const reg = getAddonRegistry();
    const hp = Math.max(0, Math.round(G.lives || 0)), mhp = Math.max(1, Math.round(G.maxLives || 20));
    const tabs = [{ id: 'all', name: 'All (10)' }].concat(CASTLE_SLOTS.map(sl => {
      const cnt = Object.values(reg).filter(a => a.slot === sl.id).length;
      return { id: sl.id, name: `${sl.name} (${cnt})` };
    }));
    const rpVal = window.CastleResearch ? (window.CastleResearch.rp || 0) : 0;
    tabs.push({ id: 'research', name: `Research Codex (${rpVal} RP)` });
    const isResearch = S.selectedSlot === 'research';
    S.popoverEl.classList.toggle('codex-wide', isResearch);
    const list = isResearch ? [] : Object.values(reg).filter(a => S.selectedSlot === 'all' || a.slot === S.selectedSlot);
    const flashId = (S.lastBuiltId && Date.now() - (S.lastBuiltAt || 0) < 900) ? S.lastBuiltId : null;

    S.popoverEl.innerHTML = `
      <div class="cwc-hdr">
        <div class="cwc-title-wrap">
          <span class="cwc-title-ico">${addonIconSvg('iron_portcullis')}</span>
          <div class="cwc-title">${isResearch ? 'Research Codex' : 'Castle Stronghold'}</div>
        </div>
        <button type="button" class="cwc-close" data-cwc-close="1">Close</button>
      </div>
      <div class="cwc-stats">
        <div class="cwc-stat">Health<b data-cwc="hp">${hp} / ${mhp}</b><div class="cwc-bar"><i data-cwc-hpbar="1" style="width:${sat(hp / mhp) * 100}%"></i></div></div>
        <div class="cwc-stat">Shield<b data-cwc="sh">${Math.round(S.shield)} / ${S.maxShield}</b><div class="cwc-bar sh"><i data-cwc-shbar="1" style="width:${S.maxShield > 0 ? sat(S.shield / S.maxShield) * 100 : 0}%"></i></div></div>
        <div class="cwc-stat">Armor / Treasury<b data-cwc="ar">${Math.round(S.armor * 100)}%${S.warHornActive ? ' · HORN!' : ''}</b><div class="cwc-gold-val">${Math.round(G.gold || 0)}g</div></div>
      </div>
      <div class="cwc-tabs">
        ${tabs.map(t => `<button type="button" class="cwc-tab${S.selectedSlot === t.id ? ' active' : ''}" data-cwc-tab="${t.id}">${t.name}</button>`).join('')}
      </div>
      ${isResearch
        ? `<div class="cwc-list cwc-codex-host" data-cwc-research="1"></div>`
        : `<div class="cwc-list">
        ${list.map(a => {
          const built = !!S.addons[a.id];
          const cost = addonCost(a);
          const can = !built && (G.gold || 0) >= cost;
          const flashCls = flashId === a.id ? ' cw-gold-flash' : '';
          return `<div class="cwc-card${built ? ' built' : can ? ' can' : ''}${flashCls}" data-cwc-card="${a.id}">
            <div class="cwc-card-top">
              <span class="cwc-card-ico" style="color:${built ? '#b7f5c8' : (a.color || 'var(--ui-accent)')}">${addonIconSvg(a.id)}</span>
              <div class="cwc-card-meta">
                <div class="cwc-ctop">
                  <span class="cwc-slot">${String(a.slot || 'keep').toUpperCase()}</span>
                  <span class="cwc-cost-badge${built ? ' built' : can ? ' can' : ' bad'}">${built ? 'BUILT' : `${cost}g`}</span>
                </div>
                <div class="cwc-cname" style="color:${built ? '#d4ffe1' : (a.color || 'var(--ui-text)')}">${a.name}</div>
              </div>
            </div>
            <div class="cwc-cdesc">${a.desc}</div>
            <button type="button" class="cwc-buy cw-sheen-btn${built ? ' built' : ''}" data-cwc-buy="${a.id}" ${built || !can ? 'disabled' : ''}>${built ? 'Constructed' : `Build · ${cost}g`}</button>
          </div>`;
        }).join('')}
      </div>`}
    `;
    S.hpBarFill = S.popoverEl.querySelector('[data-cwc-hpbar]');
    S.shBarFill = S.popoverEl.querySelector('[data-cwc-shbar]');
    const closeBtn = S.popoverEl.querySelector('[data-cwc-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
    for (const tb of S.popoverEl.querySelectorAll('[data-cwc-tab]')) {
      tb.addEventListener('click', () => { S.selectedSlot = tb.dataset.cwcTab; renderPopover(); });
    }
    if (isResearch) {
      const rHost = S.popoverEl.querySelector('[data-cwc-research]');
      if (rHost && window.CastleResearch && typeof window.CastleResearch.renderInto === 'function') {
        window.CastleResearch.renderInto(rHost);
      } else if (rHost) {
        rHost.textContent = 'Research system unavailable.';
      }
    } else {
      for (const bb of S.popoverEl.querySelectorAll('[data-cwc-buy]')) {
        bb.addEventListener('click', () => buyAddon(bb.dataset.cwcBuy));
      }
    }
  }

  function updateHUD() {
    if (!S.hudEl) return;
    const unlocked = CASTLE_ABILITIES.filter(a => typeof modHas === 'function' && modHas(a.flag));
    const hash = unlocked.map(a => a.id).join(',') + '|' + (G.phase === 'play' ? '1' : '0');
    if (hash !== S.lastAbilityHash) {
      S.lastAbilityHash = hash;
      S.hudEl.innerHTML = '';
      S.hudBtnRefs = {};
      if (G.phase === 'play') {
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'cwa-btn castle-open';
        cBtn.innerHTML = `Castle<small>${Object.keys(S.addons).length}/10 built</small>`;
        cBtn.addEventListener('click', () => setOpen(!S.popoverOpen));
        S.hudEl.appendChild(cBtn);
        S.hudBtnRefs._castle = cBtn;
        for (const ab of unlocked) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cwa-btn';
          btn.style.borderColor = ab.color;
          btn.title = ab.desc;
          btn.innerHTML = `<span>[${ab.key}] ${ab.name}</span><small data-cd="${ab.id}">Ready</small>`;
          btn.addEventListener('click', () => triggerAbility(ab.id));
          S.hudEl.appendChild(btn);
          S.hudBtnRefs[ab.id] = btn;
        }
      }
    }
    if (S.hudBtnRefs._castle) {
      const sm = S.hudBtnRefs._castle.querySelector('small');
      if (sm) sm.textContent = `${Object.keys(S.addons).length}/10 built`;
    }
    for (const ab of unlocked) {
      const btn = S.hudBtnRefs[ab.id];
      if (!btn) continue;
      const cd = S.abilityCd[ab.id] || 0;
      btn.disabled = cd > 0;
      const sm = btn.querySelector('small');
      if (sm) sm.textContent = cd > 0 ? `${cd.toFixed(1)}s` : 'Ready';
    }
  }

  function setOpen(next) {
    ensureDOM();
    S.popoverOpen = !!next;
    S.popoverEl.classList.toggle('open', S.popoverOpen);
    if (S.popoverOpen) renderPopover();
  }

  function openResearch() {
    S.selectedSlot = 'research';
    setOpen(true);
  }

  function init() {
    if (S.initialized) return;
    S.initialized = true;
    ensureDOM();
    bindCanvasEvents();
    if (G.B) onBoardReady(G.B);
    updateHUD();
  }

  function getState() {
    return {
      addons: Object.assign({}, S.addons),
      shield: S.shield,
      warHornCd: S.warHornCd,
    };
  }

  function setState(st) {
    S.addons = (st && st.addons && typeof st.addons === 'object') ? Object.assign({}, st.addons) : {};
    rebuildHardpointMeshes();
    if (st && isFinite(Number(st.shield))) S.shield = Math.min(S.maxShield, Math.max(0, Number(st.shield)));
    S.warHornCd = (st && isFinite(Number(st.warHornCd))) ? Math.max(0, Number(st.warHornCd)) : 0;
    renderPopover();
    updateHUD();
  }

  return {
    SLOTS: CASTLE_SLOTS,
    ABILITIES: CASTLE_ABILITIES,
    get addons() { return S.addons; },
    get shield() { return S.shield; },
    get maxShield() { return S.maxShield; },
    get armor() { return S.armor; },
    get warHornActive() { return S.warHornActive; },
    get popoverOpen() { return S.popoverOpen; },
    get root() { return S.root; },
    getRoot: () => S.root,
    get addonMeshes() { return S.addonMeshes; },
    get hitMeshes() { return S.hitMeshes; },
    hasAddon,
    addonCost,
    buyAddon,
    maxAllAddons,
    testBreach,
    triggerAbility,
    triggerWarHorn,
    onBoardReady,
    onLeak,
    onWaveEnd,
    getKillBonus,
    syncStats,
    reset,
    update,
    init,
    setOpen,
    openResearch,
    renderPopover,
    updateHUD,
    raycastCastle,
    getState,
    setState,
  };
})();

window.CastleSystem = CastleSystem;
window.CASTLE_ADDONS_SLOTS = CASTLE_SLOTS;
window.CASTLE_ABILITIES = CASTLE_ABILITIES;
