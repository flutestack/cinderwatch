
// Path-Weapon & Obstacle Deployer System (src/60c-traps.js)
// Loaded after 60-towers.js and 60b-castle.js, before 61-monsters.js, 62-game.js, 72-ui.js.
// Implements road-snap deployer architecture and 5 trap types (3 upgrade tiers each):
//   1. trench_maker        - Sunken pit traps 3-5 non-boss enemies; walkers slow 35% & trample them
//   2. barricade_wright    - Destructible spiked wall; enemies stop to attack & take thorns dmg
//   3. tar_boiler          - Coats road in oily tar (45% slow + oiled); fire ignites whole patch
//   4. springboard_foundry - Pressure plate flings enemies back along pathT & stuns on landing
//   5. timber_mill         - Rolls a spiked log backward up the road spline until durability depletes

const TrapSystem = (() => {
  const _p = { x: 0, y: 0, z: 0, tx: 1, tz: 0, s: 0 };
  const _traps = new Map(); // tower -> trap state
  const _logs = [];         // active rolling timber logs
  const _arcs = [];         // transient chain-lightning bolt lines
  let _previewMesh = null;

  function spawnArcBolt(x0, y0, z0, x1, y1, z1, dur = 0.22, col = 0x6eeeff) {
    const segs = 6;
    const pts = new Float32Array((segs + 1) * 3);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const jit = (i === 0 || i === segs) ? 0 : 0.32 * Math.sin(u * PI);
      pts[i * 3] = lerp(x0, x1, u) + rr(-jit, jit);
      pts[i * 3 + 1] = lerp(y0, y1, u) + rr(-jit * 0.7, jit * 0.9);
      pts[i * 3 + 2] = lerp(z0, z1, u) + rr(-jit, jit);
    }
    if (typeof THREE.Line !== 'function' || typeof THREE.LineBasicMaterial !== 'function') return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(g, mat);
    line.frustumCulled = false;
    R.scene.add(line);
    _arcs.push({ line, t: 0, T: dur });
  }

  function updateArcs(dt) {
    for (let i = _arcs.length - 1; i >= 0; i--) {
      const a = _arcs[i];
      a.t += dt;
      if (a.t >= a.T) {
        disposeObj(a.line);
        _arcs.splice(i, 1);
      } else if (a.line && a.line.material) {
        a.line.material.opacity = Math.max(0, 1 - a.t / a.T);
      }
    }
  }

  function trapDmg(kind, lvl) {
    const d = TOWER[kind] || {};
    const base = towerTierVal(d.dmg, lvl, 20);
    const val = typeof modGet === 'function' ? modGet('trap.' + kind + '.dmg', base, 'trap.all.dmg') : base;
    const syn = (typeof modGet === 'function' && (kind === 'tar_boiler' || kind === 'powder_keg_shed' || kind === 'trench_maker' || kind === 'arc_pylon_post')) ? modGet('trap.synergyDmg', 1) : 1;
    return Math.max(1, val * syn);
  }
  function trapCd(kind, lvl) {
    const d = TOWER[kind] || {};
    const base = towerTierVal(d.rate, lvl, 5.0);
    const val = typeof modGet === 'function' ? modGet('trap.' + kind + '.cd', base, 'trap.all.cd') : base;
    return Math.max(0.6, val);
  }
  function trapDurability(kind, lvl, fallback) {
    const d = TOWER[kind] || {};
    const base = towerTierVal(d.durability !== undefined ? d.durability : d.hp, lvl, fallback || 100);
    const val = typeof modGet === 'function' ? modGet('trap.' + kind + '.durability', base, 'trap.all.durability') : base;
    return Math.max(1, Math.round(val));
  }

  function soupMesh(S_geo, castShadow = true, role = 'tower_accent') {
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

  function disposeObj(obj) {
    if (!obj) return;
    obj.traverse(o => {
      if (o.geometry && typeof o.geometry.dispose === 'function') o.geometry.dispose();
      if (o.material && o.material !== MAT.world && o.material !== MAT.water && o.material !== MAT.dark && o.material !== MAT.caster) {
        if (typeof o.material.dispose === 'function') o.material.dispose();
      }
    });
    if (obj.parent) obj.parent.remove(obj);
  }

  // Nearest road spline sample within tower.range (or unconstrained if none in range)
  function findRoadTarget(tw, worldX, worldZ) {
    const B = G.B;
    if (!B || !B.n || typeof pathAt !== 'function') return { s: 4, x: tw.x, y: tw.y, z: tw.z, tx: 0, tz: 1, yaw: 0 };
    const r = Math.max(2.5, tw.range || 8.0);
    const r2 = r * r;
    let bestI = 0, bestD2 = 1e18;
    const tx0 = worldX !== undefined ? worldX : tw.x;
    const tz0 = worldZ !== undefined ? worldZ : tw.z;

    for (let i = 2; i < B.n - 3; i++) {
      const px = B.px[i], pz = B.pz[i];
      const dt2 = (px - tw.x) * (px - tw.x) + (pz - tw.z) * (pz - tw.z);
      if (worldX !== undefined && dt2 > r2 * 1.15) continue;
      const d2 = (px - tx0) * (px - tx0) + (pz - tz0) * (pz - tz0);
      if (d2 < bestD2) { bestD2 = d2; bestI = i; }
    }
    // Fallback to nearest point to tower if requested point had no spline point in range
    if (bestD2 > 1e17) {
      for (let i = 2; i < B.n - 3; i++) {
        const d2 = (B.px[i] - tw.x) * (B.px[i] - tw.x) + (B.pz[i] - tw.z) * (B.pz[i] - tw.z);
        if (d2 < bestD2) { bestD2 = d2; bestI = i; }
      }
    }
    const s = clamp(bestI * (typeof PATH_STEP !== 'undefined' ? PATH_STEP : 0.25), 1.5, Math.max(2.0, B.L - 2.0));
    const p = pathAt(B, s, _p);
    const ty = typeof getTerrainHeight === 'function' ? Math.max(p.y, getTerrainHeight(p.x, p.z)) : p.y;
    return {
      s,
      x: p.x,
      y: ty,
      z: p.z,
      tx: p.tx,
      tz: p.tz,
      yaw: Math.atan2(p.tx, p.tz),
    };
  }

  function alignToRoad(grp, target) {
    if (!grp || !target) return;
    grp.position.set(target.x, target.y, target.z);
    grp.rotation.y = target.yaw;
  }

  // Procedural multi-piece road hazard geometries inheriting MAT.world shader & cwBaseColor
  function buildHazardMesh(st) {
    const grp = new THREE.Group();
    const lvl = st.tower.lvl || 0;
    const S1 = new Soup();
    const rw = (typeof ROAD_HALF !== 'undefined' ? ROAD_HALF : 1.35) * 2.0;
    const wd = COL.wood, wdd = COL.woodD, iron = COL.iron, stn = COL.stone, sdk = COL.stoneD, brs = COL.brass;
    const refs = {};

    if (st.type === 'trench') {
      const pitLen = 1.65 + lvl * 0.25;
      // Timber bracing frame around pit edges
      for (const sz of [-pitLen * 0.5, pitLen * 0.5]) {
        S1.box(rw + 0.5, 0.16, 0.24, 0, 0.08, sz, wdd, { l: L_WOOD });
        for (let k = -1; k <= 1; k++) {
          S1.box(0.18, 0.36, 0.18, k * (rw * 0.38), 0.1, sz * 1.05, iron, { l: L_METAL });
        }
      }
      for (const sx of [-rw * 0.52, rw * 0.52]) {
        S1.box(0.24, 0.14, pitLen + 0.28, sx, 0.07, 0, wd, { l: L_WOOD });
        S1.box(0.16, 0.12, pitLen + 0.1, sx * 0.9, -0.05, 0, sdk, { l: L_MASON });
      }
      // Recessed timber floor ribs & corner spikes
      for (let i = -2; i <= 2; i++) {
        S1.box(rw * 0.96, 0.08, 0.16, 0, -0.58, i * (pitLen * 0.19), wdd, { l: L_WOOD });
      }
      for (let i = 0; i < 6 + lvl * 2; i++) {
        const sx = rr(-rw * 0.4, rw * 0.4), sz = rr(-pitLen * 0.35, pitLen * 0.35);
        S1.cone(0.06, 0.26, sx, -0.45, sz, iron, { n: 4, l: L_METAL });
      }
      grp.add(soupMesh(S1, true));
      // Dark pit interior floor so road reads unmistakably sunken
      const pit = new THREE.Mesh(
        new THREE.PlaneGeometry(rw * 0.96, pitLen * 0.92),
        new THREE.MeshBasicMaterial({ color: 0x100c08, side: THREE.DoubleSide })
      );
      pit.rotation.x = -HPI;
      pit.position.set(0, 0.04, 0);
      grp.add(pit);
      refs.pit = pit;
    } else if (st.type === 'barricade') {
      const intact = new THREE.Group();
      const hw = rw * 0.52;
      // Heavy timber cross-beams + diagonal cheval-de-frise stakes
      S1.box(rw + 0.4, 0.22, 0.28, 0, 0.26, 0, wdd, { l: L_WOOD });
      S1.box(rw + 0.35, 0.22, 0.26, 0, 0.72 + lvl * 0.08, 0, wd, { l: L_WOOD });
      if (lvl >= 1) S1.box(rw + 0.3, 0.2, 0.24, 0, 1.12 + lvl * 0.06, 0, iron, { l: L_METAL });
      for (let i = -3; i <= 3; i++) {
        const x = i * (hw / 3.1);
        S1.box(0.18, 0.95 + lvl * 0.16, 0.18, x, 0.48 + lvl * 0.08, 0, i % 2 === 0 ? wdd : wd, { l: L_WOOD });
        // Forward-angled thorns/pikes facing incoming enemies (-Z)
        S1.seg([x, 0.35, 0.08], [x, 0.86 + lvl * 0.12, -0.62], 0.055, 0.015, iron, { l: L_METAL, n: 4 });
        S1.cone(0.065, 0.28, x, 0.9 + lvl * 0.12, -0.66, COL.steel || iron, { n: 4, l: L_METAL, r: [-HPI * 0.78, 0, 0] });
      }
      for (const sx of [-hw * 0.92, hw * 0.92]) {
        S1.box(0.36, 0.55, 0.52, sx, 0.28, 0, sdk, { l: L_MASON });
        S1.box(0.28, 0.14, 0.38, sx, 0.58, 0, lvl >= 2 ? brs : iron, { l: L_METAL });
      }
      intact.add(soupMesh(S1, true));
      grp.add(intact);
      refs.intact = intact;
      // Rubble silhouette shown while rebuilding
      const S2 = new Soup();
      for (let i = -2; i <= 2; i++) {
        S2.box(0.45, 0.12, 0.24, i * 0.55, 0.06, (i % 2) * 0.15, wdd, { l: L_WOOD, r: [0, i * 0.4, 0.08] });
      }
      const rubble = soupMesh(S2, false);
      rubble.visible = false;
      grp.add(rubble);
      refs.rubble = rubble;
    } else if (st.type === 'tar') {
      const len = towerTierVal((TOWER.tar_boiler || {}).patchLen, lvl, 3.2);
      // Side drip troughs bordering road
      for (const sx of [-rw * 0.54, rw * 0.54]) {
        S1.box(0.2, 0.18, len * 0.85, sx, 0.09, 0, iron, { l: L_METAL });
        S1.cyl(0.18, 0.28, sx, 0.2, -len * 0.28, iron, { n: 7, l: L_METAL });
      }
      grp.add(soupMesh(S1, true));
      const patchMat = new THREE.MeshBasicMaterial({ color: 0x161214, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false });
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(rw * 1.02, len), patchMat);
      patch.rotation.x = -HPI;
      patch.position.set(0, 0.055, 0);
      grp.add(patch);
      const fireMat = new THREE.MeshBasicMaterial({ color: 0xff6a18, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
      const fireOverlay = new THREE.Mesh(new THREE.PlaneGeometry(rw * 0.96, len * 0.94), fireMat);
      fireOverlay.rotation.x = -HPI;
      fireOverlay.position.set(0, 0.08, 0);
      grp.add(fireOverlay);
      refs.patch = patch;
      refs.fireOverlay = fireOverlay;
    } else if (st.type === 'springboard') {
      // Anchored stone/iron housing + articulated spring plate
      S1.box(rw * 0.95, 0.1, 1.35, 0, 0.05, 0, sdk, { l: L_MASON });
      for (const sx of [-rw * 0.44, rw * 0.44]) {
        S1.box(0.22, 0.26, 1.4, sx, 0.14, 0, iron, { l: L_METAL });
      }
      grp.add(soupMesh(S1, true));
      const plateGrp = new THREE.Group();
      plateGrp.position.set(0, 0.14, 0.48); // hinged at castle-side edge so it flips backward (-Z)
      const S2 = new Soup();
      S2.box(rw * 0.82, 0.1, 1.08, 0, 0.05, -0.54, wd, { l: L_WOOD });
      for (let i = -1; i <= 1; i++) {
        S2.box(0.14, 0.12, 1.06, i * (rw * 0.28), 0.06, -0.54, lvl >= 1 ? brs : iron, { l: L_METAL });
      }
      S2.box(rw * 0.82, 0.06, 0.18, 0, 0.11, -0.98, brs, { l: L_METAL });
      plateGrp.add(soupMesh(S2, true));
      grp.add(plateGrp);
      refs.plate = plateGrp;
      refs.flip = 0;
    } else if (st.type === 'timber') {
      // Release ramp frame straddling the road edge
      for (const sx of [-rw * 0.56, rw * 0.56]) {
        S1.box(0.22, 0.9, 0.24, sx, 0.45, 0.25, wdd, { l: L_WOOD });
        S1.box(0.2, 0.42, 0.2, sx, 0.21, -0.25, wd, { l: L_WOOD });
        S1.seg([sx, 0.72, 0.25], [sx, 0.34, -0.25], 0.07, 0.06, wd, { l: L_WOOD, n: 4 });
      }
      S1.box(rw * 1.18, 0.14, 0.18, 0, 0.88, 0.25, iron, { l: L_METAL });
      grp.add(soupMesh(S1, true));
      // Preview log resting at gate ready to roll
      const Slog = new Soup();
      Slog.cyl(0.32 + lvl * 0.04, rw * 0.92, 0, 0, 0, wd, { n: 8, l: L_WOOD, r: [0, 0, HPI] });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        for (const ox of [-rw * 0.3, 0, rw * 0.3]) {
          Slog.cone(0.06, 0.24, ox, Math.sin(a) * 0.38, Math.cos(a) * 0.38, iron, { n: 4, l: L_METAL, r: [a + HPI, 0, 0] });
        }
      }
      const readyLog = soupMesh(Slog, true);
      readyLog.position.set(0, 0.52, 0.22);
      grp.add(readyLog);
      refs.readyLog = readyLog;
    } else if (st.type === 'sawblade') {
      // Heavy roadside iron rail tracks spanning across road width
      const railW = rw + 0.7;
      S1.box(railW, 0.1, 0.12, 0, 0.05, -0.18, iron, { l: L_METAL });
      S1.box(railW, 0.1, 0.12, 0, 0.05, 0.18, iron, { l: L_METAL });
      for (let i = -3; i <= 3; i++) {
        S1.box(0.14, 0.06, 0.58, i * (railW / 6.8), 0.03, 0, wdd, { l: L_WOOD });
      }
      // End-stop bumper housings
      for (const sx of [-railW * 0.5, railW * 0.5]) {
        S1.box(0.32, 0.58, 0.62, sx, 0.29, 0, sdk, { l: L_MASON });
        S1.box(0.24, 0.16, 0.44, sx, 0.62, 0, lvl >= 1 ? brs : iron, { l: L_METAL });
      }
      grp.add(soupMesh(S1, true));
      // Motorized sweeping carriage + vertical toothed steel sawblade
      const carriage = new THREE.Group();
      carriage.position.set(0, 0.14, 0);
      const Scar = new Soup();
      Scar.box(0.46, 0.22, 0.52, 0, 0.11, 0, iron, { l: L_METAL });
      Scar.cyl(0.14, 0.36, 0, 0.36, 0.14, brs, { n: 8, l: L_METAL, r: [HPI, 0, 0] });
      carriage.add(soupMesh(Scar, true));
      const blade = new THREE.Group();
      blade.position.set(0, 0.48, 0);
      const Sbl = new Soup();
      const br = 0.58 + lvl * 0.08;
      const stl = COL.steel || iron;
      Sbl.cyl(br, 0.07, 0, 0, 0, stl, { n: 16, l: L_METAL, r: [0, 0, HPI] });
      Sbl.cyl(0.16, 0.12, 0, 0, 0, brs, { n: 8, l: L_METAL, r: [0, 0, HPI] });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        Sbl.cone(0.085, 0.22, 0, Math.sin(a) * (br + 0.06), Math.cos(a) * (br + 0.06), stl, { n: 4, l: L_METAL, r: [a + HPI, 0, 0] });
      }
      blade.add(soupMesh(Sbl, true));
      carriage.add(blade);
      grp.add(carriage);
      refs.carriage = carriage;
      refs.blade = blade;
      refs.railHalf = rw * 0.46;
    } else if (st.type === 'caltrop') {
      const len = towerTierVal((TOWER.caltrop_forge || {}).patchLen, lvl, 3.2);
      const rng = makeRng(3107 + Math.round(st.target.s * 17) + lvl * 53);
      // Border marker pegs so player spots the caltrop zone cleanly
      for (const sx of [-rw * 0.5, rw * 0.5]) {
        for (const sz of [-len * 0.44, len * 0.44]) {
          S1.box(0.12, 0.26, 0.12, sx, 0.13, sz, iron, { l: L_METAL });
        }
      }
      grp.add(soupMesh(S1, true));
      const spikeGrp = new THREE.Group();
      const stl = COL.steel || iron;
      const nSpikes = 14 + lvl * 5;
      const Ss = new Soup();
      for (let i = 0; i < nSpikes; i++) {
        const cx = (rng() * 2 - 1) * (rw * 0.43);
        const cz = (rng() * 2 - 1) * (len * 0.44);
        const yaw = rng() * TAU;
        // 4-pointed steel caltrop tetrahedron
        Ss.cone(0.06, 0.22, cx, 0.11, cz, stl, { n: 4, l: L_METAL });
        for (let k = 0; k < 3; k++) {
          const a = yaw + (k * TAU) / 3;
          Ss.seg([cx, 0.04, cz], [cx + Math.cos(a) * 0.14, 0.015, cz + Math.sin(a) * 0.14], 0.032, 0.008, iron, { n: 4, l: L_METAL });
        }
      }
      spikeGrp.add(soupMesh(Ss, true));
      grp.add(spikeGrp);
      refs.spikes = spikeGrp;
    } else if (st.type === 'powder_keg') {
      const len = towerTierVal((TOWER.powder_keg_shed || {}).patchLen, lvl, 4.2);
      const count = Math.round(towerTierVal((TOWER.powder_keg_shed || {}).count, lvl, 2));
      const rng = makeRng(4411 + Math.round(st.target.s * 13) + lvl * 71);
      // Small warning perimeter stakes
      for (const sx of [-rw * 0.52, rw * 0.52]) {
        S1.box(0.14, 0.34, 0.14, sx, 0.17, 0, wdd, { l: L_WOOD });
        S1.box(0.16, 0.1, 0.16, sx, 0.36, 0, COL.ember || 0xff6a18, { l: L_METAL });
      }
      grp.add(soupMesh(S1, true));
      const mineMeshes = [];
      for (let i = 0; i < count; i++) {
        const u = count > 1 ? i / (count - 1) : 0.5;
        const localZ = (u - 0.5) * len * 0.82;
        const localX = (rng() * 2 - 1) * (rw * 0.34);
        const Sm = new Soup();
        // Partially buried keg collar + domed iron pressure cap
        Sm.cyl(0.32, 0.14, 0, 0.05, 0, wdd, { n: 8, l: L_WOOD });
        Sm.cyl(0.24, 0.18, 0, 0.11, 0, iron, { n: 8, l: L_METAL });
        Sm.cyl(0.11, 0.08, 0, 0.21, 0, brs, { n: 6, l: L_METAL });
        const mg = new THREE.Group();
        mg.position.set(localX, 0, localZ);
        mg.add(soupMesh(Sm, true));
        // Red/amber glowing proximity fuse cap
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 7, 6),
          new THREE.MeshBasicMaterial({ color: 0xff4c24 })
        );
        cap.position.set(0, 0.25, 0);
        mg.add(cap);
        grp.add(mg);
        mineMeshes.push({ mesh: mg, cap, localX, localZ });
      }
      refs.mines = mineMeshes;
    } else if (st.type === 'iron_snare') {
      const stl = COL.steel || iron;
      // Roadside anchor stakes & chains
      for (const sx of [-rw * 0.54, rw * 0.54]) {
        S1.box(0.22, 0.42, 0.22, sx, 0.21, 0, iron, { l: L_METAL });
        S1.seg([sx, 0.2, 0], [sx * 0.52, 0.08, 0], 0.045, 0.045, iron, { n: 5, l: L_METAL });
      }
      // Heavy circular base frame + toothed trigger pressure pan
      S1.cyl(0.76, 0.09, 0, 0.045, 0, iron, { n: 10, l: L_METAL });
      S1.cyl(0.32, 0.12, 0, 0.08, 0, brs, { n: 8, l: L_METAL });
      grp.add(soupMesh(S1, true));
      // Two hinged oversized steel jaw-halves
      const jaws = [];
      for (const side of [-1, 1]) {
        const jg = new THREE.Group();
        jg.position.set(side * 0.58, 0.12, 0);
        const Sj = new Soup();
        Sj.box(0.18, 0.14, 1.18, 0, 0.08, 0, stl, { l: L_METAL });
        for (let k = -2; k <= 2; k++) {
          Sj.cone(0.065, 0.34, -side * 0.04, 0.28, k * 0.24, stl, { n: 4, l: L_METAL });
        }
        Sj.box(0.24, 0.12, 0.16, 0, 0.14, -0.58, iron, { l: L_METAL });
        Sj.box(0.24, 0.12, 0.16, 0, 0.14, 0.58, iron, { l: L_METAL });
        jg.add(soupMesh(Sj, true));
        jg.rotation.z = side * -0.45; // open wide across road
        grp.add(jg);
        jaws.push({ grp: jg, side });
      }
      refs.jaws = jaws;
    } else if (st.type === 'arc_pylon') {
      const pxOff = rw * 0.56;
      const postH = 2.05 + lvl * 0.22;
      for (const sx of [-pxOff, pxOff]) {
        S1.box(0.46, 0.34, 0.46, sx, 0.17, 0, sdk, { l: L_MASON });
        S1.cyl(0.16, postH, sx, postH * 0.5 + 0.22, 0, iron, { n: 8, l: L_METAL });
        for (let k = 0; k < 3 + lvl; k++) {
          S1.cyl(0.27 - k * 0.02, 0.09, sx, 0.9 + k * 0.34, 0, brs, { n: 8, l: L_METAL });
        }
      }
      grp.add(soupMesh(S1, true));
      const orbs = [];
      for (const sx of [-pxOff, pxOff]) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 8, 7),
          new THREE.MeshBasicMaterial({ color: 0x5ce1ff })
        );
        orb.position.set(sx, postH + 0.32, 0);
        grp.add(orb);
        orbs.push(orb);
      }
      // Crackling electric tripwire spanning between the two pylons
      const wirePts = new Float32Array(9 * 3);
      for (let i = 0; i <= 8; i++) {
        wirePts[i * 3] = lerp(-pxOff, pxOff, i / 8);
        wirePts[i * 3 + 1] = 0.72;
        wirePts[i * 3 + 2] = 0;
      }
      let wire = null;
      if (typeof THREE.Line === 'function' && typeof THREE.LineBasicMaterial === 'function') {
        const wg = new THREE.BufferGeometry();
        wg.setAttribute('position', new THREE.BufferAttribute(wirePts, 3));
        wire = new THREE.Line(wg, new THREE.LineBasicMaterial({ color: 0x6ef2ff, transparent: true, opacity: 0.85 }));
        grp.add(wire);
      }
      refs.orbs = orbs;
      refs.wire = wire;
      refs.wireHalf = pxOff;
      refs.wireArr = wirePts;
    } else if (st.type === 'bramble') {
      const len = towerTierVal((TOWER.bramble_nursery || {}).patchLen, lvl, 3.4);
      const rng = makeRng(6217 + Math.round(st.target.s * 19) + lvl * 41);
      const vineGrp = new THREE.Group();
      const lf = COL.leaf || 0x33492c;
      const lfl = COL.leafL || 0x58703a;
      const brk = COL.woodD || 0x4e3a26;
      const thn = COL.bone || 0xd8d0b8;
      // Tangled thorny vine runners crisscrossing the road segment
      for (let i = 0; i < 10 + lvl * 3; i++) {
        const x0 = (rng() * 2 - 1) * (rw * 0.46);
        const z0 = (rng() * 2 - 1) * (len * 0.44);
        const x1 = clamp(x0 + (rng() * 2 - 1) * 1.4, -rw * 0.48, rw * 0.48);
        const z1 = clamp(z0 + (rng() * 2 - 1) * 1.4, -len * 0.46, len * 0.46);
        S1.seg([x0, 0.08, z0], [x1, 0.16 + rng() * 0.12, z1], 0.07, 0.045, i % 2 === 0 ? lf : brk, { n: 5, l: L_WOOD });
        // Sharp pale thorns along vine
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        S1.cone(0.04, 0.22, mx, 0.2, mz, thn, { n: 4, l: L_WOOD, r: [rng() * 0.6 - 0.3, 0, rng() * 0.6 - 0.3] });
        if (i % 2 === 0) S1.ico(0.14 + rng() * 0.06, mx + (rng() - 0.5) * 0.25, 0.12, mz + (rng() - 0.5) * 0.25, lfl, { d: 0, l: L_WOOD });
      }
      vineGrp.add(soupMesh(S1, true));
      // Glowing toxic green spore buds
      const buds = [];
      for (let i = 0; i < 5 + lvl * 2; i++) {
        const bud = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 6, 5),
          new THREE.MeshBasicMaterial({ color: 0x72f052 })
        );
        bud.position.set((rng() * 2 - 1) * (rw * 0.4), 0.22 + rng() * 0.1, (rng() * 2 - 1) * (len * 0.4));
        vineGrp.add(bud);
        buds.push(bud);
      }
      grp.add(vineGrp);
      refs.vines = vineGrp;
      refs.buds = buds;
      // Subtle withered ground decal when regrowing
      const bed = new THREE.Mesh(
        new THREE.PlaneGeometry(rw * 0.96, len * 0.92),
        new THREE.MeshBasicMaterial({ color: 0x1d2d18, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
      );
      bed.rotation.x = -HPI;
      bed.position.set(0, 0.045, 0);
      grp.add(bed);
      refs.bed = bed;
    }

    st.refs = refs;
    return grp;
  }

  function buildLogMesh(lvl) {
    const rw = (typeof ROAD_HALF !== 'undefined' ? ROAD_HALF : 1.35) * 2.0;
    const Slog = new Soup();
    const r = 0.34 + lvl * 0.05;
    Slog.cyl(r, rw * 0.94, 0, 0, 0, COL.wood, { n: 8, l: L_WOOD, r: [0, 0, HPI] });
    for (const band of [-rw * 0.38, 0, rw * 0.38]) {
      Slog.cyl(r + 0.03, 0.08, band, 0, 0, COL.iron, { n: 8, l: L_METAL, r: [0, 0, HPI] });
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      for (const ox of [-rw * 0.32, -rw * 0.1, rw * 0.1, rw * 0.32]) {
        Slog.cone(0.065, 0.28, ox, Math.sin(a) * (r + 0.1), Math.cos(a) * (r + 0.1), COL.iron, { n: 4, l: L_METAL, r: [a + HPI, 0, 0] });
      }
    }
    const grp = new THREE.Group();
    grp.add(soupMesh(Slog, true));
    return grp;
  }

  function rebuildHazard(st) {
    if (st.mesh) disposeObj(st.mesh);
    st.mesh = buildHazardMesh(st);
    alignToRoad(st.mesh, st.target);
    R.scene.add(st.mesh);
  }

  function attachToTower(tw) {
    if (!tw || !tw.def) return;
    const d = tw.def;
    const tType = d.trapType || (
      tw.kind === 'trench_maker' ? 'trench' :
      tw.kind === 'barricade_wright' ? 'barricade' :
      tw.kind === 'tar_boiler' ? 'tar' :
      tw.kind === 'springboard_foundry' ? 'springboard' :
      tw.kind === 'sawblade_workshop' ? 'sawblade' :
      tw.kind === 'caltrop_forge' ? 'caltrop' :
      tw.kind === 'powder_keg_shed' ? 'powder_keg' :
      tw.kind === 'iron_snare_camp' ? 'iron_snare' :
      tw.kind === 'arc_pylon_post' ? 'arc_pylon' :
      tw.kind === 'bramble_nursery' ? 'bramble' : 'timber'
    );
    const target = findRoadTarget(tw);
    const lvl = tw.lvl || 0;
    const maxHp = (tType === 'barricade' || tType === 'bramble') ? trapDurability(tw.kind, lvl, tType === 'bramble' ? 120 : 180) : 0;
    const maxCharges = tType === 'caltrop' ? trapDurability(tw.kind, lvl, 14) : 0;
    const mineCount = tType === 'powder_keg' ? Math.max(1, Math.round(towerTierVal(d.count, lvl, 2))) : 0;
    const mines = [];
    for (let i = 0; i < mineCount; i++) mines.push({ armed: true, refillT: 0, localX: 0, localZ: 0 });
    const st = {
      tower: tw,
      kind: tw.kind,
      type: tType,
      target,
      mesh: null,
      refs: {},
      // Trench state
      trapped: [],
      resetT: 0,
      trampleT: 0.3,
      // Barricade & Bramble durability state
      hp: maxHp,
      maxHp,
      broken: false,
      rebuildT: 0,
      regenFlash: 0,
      // Tar state
      oiledPatchActive: true,
      recoatT: 0,
      ignitedT: 0,
      burnTickT: 0.25,
      // Springboard / Timber / Iron Snare / Arc Pylon state
      cool: 0.35,
      // Sawblade state
      sweepPhase: 0,
      bladeSpin: 0,
      bladeLat: 0,
      sawTickT: 0.12,
      // Caltrop state
      charges: maxCharges,
      maxCharges,
      // Powder Keg mines
      mines,
      // Iron Snare jaw state
      snapped: false,
      jawClose: 0,
      snareTarget: null,
      // Arc Pylon jitter timer
      arcAnimT: 0,
    };
    tw.trapState = st;
    _traps.set(tw, st);
    rebuildHazard(st);
    // Sync mine local coords from built mesh refs
    if (st.type === 'powder_keg' && st.refs.mines) {
      for (let i = 0; i < st.mines.length && i < st.refs.mines.length; i++) {
        st.mines[i].localX = st.refs.mines[i].localX;
        st.mines[i].localZ = st.refs.mines[i].localZ;
      }
    }
    fxDust(target.x, target.y + 0.15, target.z, 8, 1.1, { speed: 2.0 });
    if (typeof sfx === 'function') sfx('hammer', target.x, target.z, 0.85, 0.4);
    return st;
  }

  function onUpgrade(tw) {
    const st = _traps.get(tw);
    if (!st) return;
    const lvl = tw.lvl || 0;
    if (st.type === 'barricade' || st.type === 'bramble') {
      st.maxHp = trapDurability(tw.kind, lvl, st.type === 'bramble' ? 120 : 180);
      st.hp = st.maxHp;
      st.broken = false;
      st.rebuildT = 0;
    } else if (st.type === 'caltrop') {
      st.maxCharges = trapDurability(tw.kind, lvl, 14);
      st.charges = st.maxCharges;
      st.rebuildT = 0;
    } else if (st.type === 'powder_keg') {
      const n = Math.max(1, Math.round(towerTierVal((tw.def || {}).count, lvl, 2)));
      st.mines = [];
      for (let i = 0; i < n; i++) st.mines.push({ armed: true, refillT: 0, localX: 0, localZ: 0 });
    }
    rebuildHazard(st);
    if (st.type === 'powder_keg' && st.refs.mines) {
      for (let i = 0; i < st.mines.length && i < st.refs.mines.length; i++) {
        st.mines[i].localX = st.refs.mines[i].localX;
        st.mines[i].localZ = st.refs.mines[i].localZ;
      }
    }
  }

  function setTarget(tw, worldX, worldZ) {
    const st = _traps.get(tw);
    if (!st) return false;
    // Release any currently trapped enemies if relocating trench
    if (st.type === 'trench' && st.trapped.length) {
      for (const m of st.trapped) { if (m && m.trappedBy === st) { m.trappedBy = null; m.trappedT = 0; } }
      st.trapped.length = 0;
    }
    // Clear barricade references when moving
    if (st.type === 'barricade') {
      for (const m of G.mons) { if (m.barricade === st) m.barricade = null; }
    }
    st.target = findRoadTarget(tw, worldX, worldZ);
    alignToRoad(st.mesh, st.target);
    fxDust(st.target.x, st.target.y + 0.15, st.target.z, 7, 0.9, { speed: 1.8 });
    if (typeof sfx === 'function') sfx('buildDone', st.target.x, st.target.z, 0.75);
    return true;
  }

  function removeForTower(tw) {
    const st = _traps.get(tw);
    if (!st) return;
    if (st.type === 'trench') {
      for (const m of st.trapped) { if (m && m.trappedBy === st) { m.trappedBy = null; m.trappedT = 0; } }
      st.trapped.length = 0;
    }
    if (st.type === 'barricade') {
      for (const m of G.mons) { if (m.barricade === st) m.barricade = null; }
    }
    for (let i = _logs.length - 1; i >= 0; i--) {
      if (_logs[i].tower === tw) {
        disposeObj(_logs[i].mesh);
        _logs.splice(i, 1);
      }
    }
    if (st.mesh) disposeObj(st.mesh);
    tw.trapState = null;
    _traps.delete(tw);
  }

  function clearAll() {
    for (const tw of Array.from(_traps.keys())) removeForTower(tw);
    for (const lg of _logs) disposeObj(lg.mesh);
    _logs.length = 0;
    for (const a of _arcs) disposeObj(a.line);
    _arcs.length = 0;
    if (_previewMesh) _previewMesh.visible = false;
  }

  // Triggered from killMonster in src/61-monsters.js so Bramble Nursery regens durability on kills inside it
  function onMonsterKilled(m) {
    if (!m) return;
    for (const st of _traps.values()) {
      if (st.type !== 'bramble' || st.broken) continue;
      const len = towerTierVal((TOWER.bramble_nursery || {}).patchLen, st.tower.lvl, 3.4);
      if (Math.abs((m.s || 0) - st.target.s) <= len * 0.65 || m.inBramble === st) {
        const heal = st.maxHp * 0.25;
        st.hp = Math.min(st.maxHp, st.hp + heal);
        st.regenFlash = 1.0;
        fxPart(st.target.x + rr(-0.8, 0.8), st.target.y + 0.25, st.target.z + rr(-0.8, 0.8), 0, rr(0.7, 1.4), 0, 0.55, 0.08, 0.4, 2.2, 0.35, { drag: 0.9, rise: 0.4 });
      }
    }
  }

  // Triggered from hitMonster in src/61-monsters.js when an oiled enemy takes fire damage
  function igniteTarForMonster(m, fireTower) {
    if (!m || !m.oiled) return false;
    let ignited = false;
    for (const st of _traps.values()) {
      if (st.type !== 'tar' || !st.oiledPatchActive || st.ignitedT > 0) continue;
      const d = Math.abs((m.s || 0) - st.target.s);
      const len = towerTierVal((TOWER.tar_boiler || {}).patchLen, st.tower.lvl, 3.2);
      if (d <= len * 0.9 || m.oiledBy === st) {
        igniteTarPatch(st, fireTower || st.tower);
        ignited = true;
      }
    }
    return ignited;
  }

  function igniteTarPatch(st, creditTower) {
    if (!st || st.ignitedT > 0) return;
    const d = TOWER.tar_boiler || {};
    const lvl = st.tower.lvl || 0;
    st.ignitedT = towerTierVal(d.burnDur, lvl, 5.0);
    st.oiledPatchActive = false;
    st.burnTickT = 0.05;
    st.burnCredit = creditTower || st.tower;
    const p = st.target;
    fxExplosion(p.x, p.y + 0.2, p.z, 1.05);
    fxEmbers(p.x, p.y + 0.3, p.z, 26, 1.2);
    lightFlash(p.x, p.y + 1.2, p.z, 0xff7020, 1400, 0.5, 22);
    sfx('ignite', p.x, p.z, 1.15, 0.5);
    if (st.refs.fireOverlay) st.refs.fireOverlay.material.opacity = 0.62;
    if (st.refs.patch) st.refs.patch.material.color.setHex(0x3a140c);
    // Also ignite every oiled enemy near this patch immediately
    const len = towerTierVal(d.patchLen, lvl, 3.2);
    const dps = trapDmg(st.kind, lvl);
    for (const o of G.mons) {
      if (o.dead || o.hp <= 0 || o.fly) continue;
      if (o.oiledBy === st || Math.abs((o.s || 0) - p.s) <= len * 0.72) {
        o.oiled = false;
        o.oiledT = 0;
        o.burnT = Math.max(o.burnT || 0, 3.5);
        o.burnDmg = Math.max(o.burnDmg || 0, dps * 0.55);
        o.burnTower = st.burnCredit;
        hitMonster(o, dps * 0.6, 'fire', 0, 0, st.burnCredit);
      }
    }
  }

  // Called by monster AI in src/61-monsters.js when an enemy strikes a barricade wall
  function damageBarricade(st, dmg, attacker) {
    if (!st || st.broken || st.type !== 'barricade') return;
    const thorns = trapDmg(st.kind, st.tower.lvl);
    st.hp -= dmg;
    fxSparks(st.target.x, st.target.y + 0.7, st.target.z, 4, 2.2, 1.8, 1.4, 0.8, { size: 0.05 });
    // Reflect thorns damage to the attacker
    if (attacker && !attacker.dead && attacker.hp > 0) {
      hitMonster(attacker, thorns, 'sword', 0, 0, st.tower);
    }
    if (st.hp <= 0) {
      st.hp = 0;
      st.broken = true;
      st.rebuildT = trapCd(st.kind, st.tower.lvl);
      if (st.refs.intact) st.refs.intact.visible = false;
      if (st.refs.rubble) st.refs.rubble.visible = true;
      fxDust(st.target.x, st.target.y + 0.4, st.target.z, 12, 1.3, { speed: 2.6 });
      sfx('crumble', st.target.x, st.target.z, 0.65);
      for (const m of G.mons) { if (m.barricade === st) m.barricade = null; }
    }
  }

  function updateTower(tw, dt) {
    const st = _traps.get(tw);
    if (!st || !G.B || G.phase !== 'play') return;
    if (TOWER_STUN) return;
    const lvl = tw.lvl || 0;
    const d = tw.def || {};
    const p = st.target;
    const B = G.B;

    if (st.type === 'trench') {
      const cap = Math.round(towerTierVal(d.capacity, lvl, 3));
      const trampleDmg = trapDmg(tw.kind, lvl);
      const slowAmt = towerTierVal(d.slow, lvl, 0.35);
      // Clean dead trapped enemies
      for (let i = st.trapped.length - 1; i >= 0; i--) {
        const tm = st.trapped[i];
        if (!tm || tm.dead || tm.hp <= 0 || tm.trappedBy !== st) st.trapped.splice(i, 1);
      }
      // If trench filled and all trapped units died, reset after cooldown
      if (st.hadFill && st.trapped.length === 0) {
        st.hadFill = false;
        st.resetT = trapCd(tw.kind, lvl) * 0.6;
        return;
      }
      if (st.resetT > 0) {
        st.resetT -= dt;
        return;
      }
      st.trampleT -= dt;
      let walkers = 0;
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying || m.burrowed || m.leap) continue;
        if (Math.abs(m.s - p.s) > 0.95) continue;
        if (m.trappedBy === st) continue;
        // First 3-5 non-boss enemies fall in and become immobilized (agile units hugging the far curb >=1.04 skirt the pit)
        if (!m.def.boss && !m.trappedBy && st.trapped.length < cap && Math.abs(m.lat || 0) < 1.04) {
          m.trappedBy = st;
          m.trappedT = 1;
          m.foe = null;
          m.y = p.y - 0.6;
          st.trapped.push(m);
          fxDust(m.x, p.y + 0.1, m.z, 5, 0.6, { speed: 1.5 });
          sfx('squelch', m.x, m.z, 0.5, 0.6);
        } else if (st.trapped.length > 0 && Math.abs(m.lat || 0) < 1.04) {
          // Subsequent walkers are slowed 35% and trample trapped enemies underneath
          slowMonster(m, slowAmt, 0.4);
          walkers++;
        }
      }
      if (walkers > 0 && st.trapped.length > 0 && st.trampleT <= 0) {
        st.trampleT = 0.55;
        for (const tm of st.trapped.slice()) {
          if (tm && !tm.dead && tm.hp > 0) {
            hitMonster(tm, trampleDmg * Math.min(3, walkers) * 0.55, 'blast', 0, 0, tw);
          }
        }
        fxDust(p.x, p.y + 0.12, p.z, 3, 0.5, { a: 0.4 });
      }
      if (st.trapped.length >= cap) {
        st.hadFill = true;
      }
    } else if (st.type === 'barricade') {
      if (st.broken) {
        st.rebuildT -= dt;
        if (st.rebuildT <= 0) {
          st.maxHp = trapDurability(tw.kind, lvl, 180);
          st.hp = st.maxHp;
          st.broken = false;
          if (st.refs.intact) st.refs.intact.visible = true;
          if (st.refs.rubble) st.refs.rubble.visible = false;
          fxDust(p.x, p.y + 0.2, p.z, 10, 1.1, { speed: 2.0 });
          sfx('buildDone', p.x, p.z, 0.8);
        }
        return;
      }
      // Assign ground monsters reaching the barricade to stop and attack it
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying || m.def.ghost || m.burrowed) continue;
        const ds = p.s - m.s;
        if (ds >= -0.35 && ds <= 0.95 + m.rad) {
          if (!m.barricade) m.barricade = st;
        }
      }
    } else if (st.type === 'tar') {
      const len = towerTierVal(d.patchLen, lvl, 3.2);
      const slowAmt = towerTierVal(d.slow, lvl, 0.45);
      const dps = trapDmg(tw.kind, lvl);
      if (st.ignitedT > 0) {
        st.ignitedT -= dt;
        st.burnTickT -= dt;
        if (rnd() < dt * 22) {
          fxPart(p.x + rr(-1.3, 1.3), p.y + 0.1, p.z + rr(-len * 0.45, len * 0.45), rr(-0.2, 0.2), rr(0.8, 1.8), rr(-0.2, 0.2), rr(0.3, 0.6), rr(0.06, 0.1), 2.8, 1.1, 0.18, { drag: 0.7, rise: 0.5 });
        }
        if (st.refs.fireOverlay) st.refs.fireOverlay.material.opacity = 0.45 + 0.18 * Math.sin(G.t * 14);
        if (st.burnTickT <= 0) {
          st.burnTickT = 0.35;
          for (const m of G.mons) {
            if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
            if (Math.abs(m.s - p.s) <= len * 0.58) {
              m.burnT = Math.max(m.burnT || 0, 2.0);
              m.burnDmg = Math.max(m.burnDmg || 0, dps * 0.45);
              m.burnTower = st.burnCredit || tw;
              hitMonster(m, dps * 0.35, 'fire', 0, 0, st.burnCredit || tw);
            }
          }
        }
        if (st.ignitedT <= 0) {
          st.recoatT = trapCd(tw.kind, lvl);
          if (st.refs.fireOverlay) st.refs.fireOverlay.material.opacity = 0;
          if (st.refs.patch) st.refs.patch.material.opacity = 0.12;
        }
      } else if (!st.oiledPatchActive) {
        st.recoatT -= dt;
        if (st.recoatT <= 0) {
          st.oiledPatchActive = true;
          if (st.refs.patch) { st.refs.patch.material.opacity = 0.86; st.refs.patch.material.color.setHex(0x161214); }
          fxDust(p.x, p.y + 0.12, p.z, 6, 0.8, { a: 0.4 });
        }
      } else {
        // Coat walking enemies in oily tar (45% slow + oiled status)
        for (const m of G.mons) {
          if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.burrowed || m.leap) continue;
          if (Math.abs(m.s - p.s) <= len * 0.55) {
            slowMonster(m, slowAmt, 0.55);
            m.oiled = true;
            m.oiledT = 4.5;
            m.oiledBy = st;
          }
        }
      }
    } else if (st.type === 'springboard') {
      if (st.refs.flip > 0) {
        st.refs.flip = Math.max(0, st.refs.flip - dt * 3.2);
        if (st.refs.plate) st.refs.plate.rotation.x = Math.sin(st.refs.flip * PI) * 1.15;
      }
      st.cool -= dt;
      if (st.cool <= 0) {
        const hit = G.mons.filter(m => !m.dead && m.hp > 0 && !m.fly && m.vis && !m.fling && Math.abs(m.s - p.s) <= 0.85);
        if (hit.length) {
          st.cool = trapCd(tw.kind, lvl);
          st.refs.flip = 1.0;
          const kb = towerTierVal(d.knockback, lvl, 3.6);
          const stun = towerTierVal(d.stun, lvl, 1.1);
          const dmg = trapDmg(tw.kind, lvl);
          sfx('cannon', p.x, p.z, 0.55, 1.4);
          fxDust(p.x, p.y + 0.15, p.z, 8, 0.9, { speed: 2.5 });
          for (const m of hit) {
            const isJugg = typeof hasMonsterAffix === 'function' && hasMonsterAffix(m, 'juggernaut');
            if (isJugg) {
              hitMonster(m, dmg * 0.65, 'blast', 0, 0, tw);
              continue;
            }
            const dist = kb * (m.def.boss ? 0.35 : 1.0);
            m.foe = null;
            m.barricade = null;
            m.fling = { t: 0, T: 0.55, s0: m.s, s1: Math.max(0.5, m.s - dist), h: m.def.boss ? 1.0 : 2.3, stun, dmg, tower: tw };
          }
        } else {
          st.cool = 0.18;
        }
      }
    } else if (st.type === 'timber') {
      st.cool -= dt;
      if (st.refs.readyLog) st.refs.readyLog.visible = st.cool < 1.1;
      if (st.cool <= 0) {
        st.cool = trapCd(tw.kind, lvl);
        const logMesh = buildLogMesh(lvl);
        const q = pathAt(B, p.s, _p);
        logMesh.position.set(q.x, q.y + 0.38, q.z);
        logMesh.rotation.y = Math.atan2(q.tx, q.tz);
        R.scene.add(logMesh);
        _logs.push({
          tower: tw,
          mesh: logMesh,
          s: p.s,
          speed: towerTierVal(d.speed, lvl, 5.8),
          dmg: trapDmg(tw.kind, lvl),
          kb: towerTierVal(d.knockback, lvl, 2.2),
          dur: trapDurability(tw.kind, lvl, 4),
          hitIds: new Set(),
          spin: 0,
          alive: true,
        });
        fxDust(q.x, q.y + 0.2, q.z, 7, 1.0, { speed: 2.2 });
        sfx('bossStep', q.x, q.z, 0.65, 1.1);
      }
    } else if (st.type === 'sawblade') {
      const sweepSpd = towerTierVal(d.sweepSpd, lvl, 2.1);
      const railHalf = (st.refs && st.refs.railHalf) || 1.2;
      st.sweepPhase += dt * sweepSpd;
      st.bladeSpin += dt * 22;
      st.bladeLat = Math.sin(st.sweepPhase) * railHalf;
      if (st.refs.carriage) st.refs.carriage.position.x = st.bladeLat;
      if (st.refs.blade) st.refs.blade.rotation.x = st.bladeSpin;
      // Convert blade local X (-railHalf..railHalf) to world coordinates
      const bx = p.x - p.tz * st.bladeLat;
      const bz = p.z + p.tx * st.bladeLat;
      st.sawTickT -= dt;
      if (st.sawTickT <= 0) {
        st.sawTickT = 0.2;
        const dps = trapDmg(tw.kind, lvl);
        const shred = towerTierVal(d.shred, lvl, 0.25);
        const hitR = 0.72;
        let hitAny = false;
        for (const m of G.mons) {
          if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying) continue;
          const ds = Math.abs(m.s - p.s);
          if (ds > hitR + m.rad) continue;
          const dl = Math.abs((m.x - bx) * (-p.tz) + (m.z - bz) * p.tx);
          if (dl > 0.68 + m.rad) continue;
          hitAny = true;
          m.armorShredT = 4.5;
          m.armorShredAmt = Math.max(m.armorShredAmt || 0, shred);
          hitMonster(m, dps * 0.2, 'sword', -p.tx, -p.tz, tw);
          fxSparks(m.x, m.y + 0.35, m.z, 3, 2.8, 2.6, 1.9, 0.8, { size: 0.05 });
        }
        if (hitAny) sfx('clash', bx, bz, 0.38, 1.25);
      }
    } else if (st.type === 'caltrop') {
      const len = towerTierVal(d.patchLen, lvl, 3.2);
      const bleedDps = trapDmg(tw.kind, lvl);
      const bleedDur = towerTierVal(d.bleedDur, lvl, 3.8);
      if (st.charges <= 0) {
        if (st.refs.spikes) st.refs.spikes.visible = false;
        st.rebuildT -= dt;
        if (st.rebuildT <= 0) {
          st.maxCharges = trapDurability(tw.kind, lvl, 14);
          st.charges = st.maxCharges;
          if (st.refs.spikes) { st.refs.spikes.visible = true; st.refs.spikes.scale.set(1, 1, 1); }
          fxSparks(p.x, p.y + 0.15, p.z, 10, 2.4, 1.9, 1.9, 2.2, { size: 0.05 });
          sfx('buildDone', p.x, p.z, 0.72, 1.2);
        }
        return;
      }
      if (st.refs.spikes) {
        st.refs.spikes.visible = true;
        const frac = clamp(st.charges / Math.max(1, st.maxCharges), 0.3, 1);
        st.refs.spikes.scale.set(1, frac, 1);
      }
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying || m.burrowed || m.leap) continue;
        if (Math.abs(m.s - p.s) > len * 0.52) continue;
        if (m.caltropCd > G.t) continue;
        m.caltropCd = G.t + 0.65;
        m.bleedT = Math.max(m.bleedT || 0, bleedDur);
        m.bleedDps = Math.max(m.bleedDps || 0, bleedDps);
        m.bleedTower = tw;
        st.charges = Math.max(0, st.charges - 1);
        fxSparks(m.x, m.y + 0.1, m.z, 3, 1.8, 2.2, 0.4, 0.3, { size: 0.045 });
        hitMonster(m, bleedDps * 0.25, 'sword', 0, 0, tw);
        if (st.charges <= 0) {
          st.rebuildT = trapCd(tw.kind, lvl);
          if (st.refs.spikes) st.refs.spikes.visible = false;
          sfx('boneRattle', p.x, p.z, 0.6, 1.2);
          break;
        }
      }
    } else if (st.type === 'powder_keg') {
      const dmg = trapDmg(tw.kind, lvl);
      const splash = towerTierVal(d.splash, lvl, 2.1);
      const stun = towerTierVal(d.stun, lvl, 0.75);
      const cd = trapCd(tw.kind, lvl);
      const cosY = Math.cos(p.yaw), sinY = Math.sin(p.yaw);
      for (let i = 0; i < st.mines.length; i++) {
        const mn = st.mines[i];
        const mr = st.refs.mines && st.refs.mines[i];
        if (!mn.armed) {
          if (mr && mr.mesh) mr.mesh.visible = false;
          mn.refillT -= dt;
          if (mn.refillT <= 0) {
            mn.armed = true;
            if (mr && mr.mesh) mr.mesh.visible = true;
            const wx = p.x + mn.localX * cosY + mn.localZ * sinY;
            const wz = p.z - mn.localX * sinY + mn.localZ * cosY;
            fxDust(wx, p.y + 0.12, wz, 5, 0.6, { speed: 1.4 });
          }
          continue;
        }
        if (mr && mr.cap) mr.cap.scale.setScalar(0.88 + 0.22 * Math.sin(G.t * 8 + i * 1.3));
        const wx = p.x + mn.localX * cosY + mn.localZ * sinY;
        const wz = p.z - mn.localX * sinY + mn.localZ * cosY;
        // Proximity trigger check
        let triggered = false;
        for (const m of G.mons) {
          if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying) continue;
          if (dist2(m.x, m.z, wx, wz) <= (0.88 + m.rad) * (0.88 + m.rad)) { triggered = true; break; }
        }
        if (triggered) {
          mn.armed = false;
          mn.refillT = cd;
          if (mr && mr.mesh) mr.mesh.visible = false;
          fxExplosion(wx, p.y + 0.25, wz, 0.85 + lvl * 0.1);
          fxEmbers(wx, p.y + 0.35, wz, 18, 1.1);
          lightFlash(wx, p.y + 1.1, wz, 0xff7020, 1200, 0.4, 18);
          sfx('explode', wx, wz, 0.95, 0.9 + rnd() * 0.2);
          for (const o of G.mons) {
            if (o.dead || o.hp <= 0 || o.fly) continue;
            const dd = Math.hypot(o.x - wx, o.z - wz);
            if (dd <= splash + o.rad) {
              const fall = 1 - 0.4 * (dd / (splash + o.rad));
              const isJugg = typeof hasMonsterAffix === 'function' && hasMonsterAffix(o, 'juggernaut');
              const ccMul = isJugg ? 0.25 : (o.def.boss ? 0.45 : 1);
              o.stunT = Math.max(o.stunT || 0, stun * ccMul);
              hitMonster(o, dmg * fall, 'blast', (o.x - wx) / (dd || 1), (o.z - wz) / (dd || 1), tw);
            }
          }
        }
      }
    } else if (st.type === 'iron_snare') {
      const targetClose = st.snapped ? 1 : 0;
      st.jawClose += (targetClose - st.jawClose) * Math.min(1, dt * 12);
      if (st.refs.jaws) {
        for (const j of st.refs.jaws) {
          j.grp.rotation.z = j.side * lerp(-0.45, 0.42, st.jawClose);
        }
      }
      if (st.snapped) {
        st.cool -= dt;
        if (st.cool <= 0) {
          st.snapped = false;
          st.snareTarget = null;
        }
        return;
      }
      const hpThresh = towerTierVal(d.hpThresh, lvl, 120);
      const dmg = trapDmg(tw.kind, lvl);
      const rootDur = towerTierVal(d.rootDur, lvl, 2.6);
      const vulnMul = towerTierVal(d.vuln, lvl, 1.30);
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying) continue;
        if (Math.abs(m.s - p.s) > 0.92 + m.rad) continue;
        // Triggers ONLY on high-HP / elite / boss enemies
        const eligible = !!(m.def.boss || m.def.cat === 'armor' || m.def.armor || m.maxHp >= hpThresh);
        if (!eligible) continue;
        st.snapped = true;
        st.snareTarget = m;
        st.cool = trapCd(tw.kind, lvl);
        const effRoot = rootDur * (m.def.boss ? 0.65 : 1);
        m.rootT = Math.max(m.rootT || 0, effRoot);
        m.rootedBy = st;
        m.vulnT = Math.max(m.vulnT || 0, effRoot + 1.5);
        m.vulnMul = Math.max(m.vulnMul || 1, vulnMul);
        fxSparks(m.x, m.y + 0.35, m.z, 12, 3.6, 2.2, 2.2, 2.5, { size: 0.06 });
        fxDust(p.x, p.y + 0.15, p.z, 7, 0.8, { speed: 2.0 });
        sfx('clash', m.x, m.z, 1.0, 0.55);
        hitMonster(m, dmg, 'sword', 0, 0, tw);
        break;
      }
    } else if (st.type === 'arc_pylon') {
      st.cool -= dt;
      st.arcAnimT -= dt;
      const armed = st.cool <= 0;
      if (st.refs.wire && st.refs.wireArr && st.arcAnimT <= 0) {
        st.arcAnimT = 0.08;
        const arr = st.refs.wireArr;
        const wh = st.refs.wireHalf || 1.5;
        for (let i = 0; i <= 8; i++) {
          arr[i * 3] = lerp(-wh, wh, i / 8);
          arr[i * 3 + 1] = 0.72 + ((i === 0 || i === 8) ? 0 : rr(-0.14, 0.14) * (armed ? 1.0 : 0.3));
          arr[i * 3 + 2] = (i === 0 || i === 8) ? 0 : rr(-0.12, 0.12);
        }
        if (st.refs.wire.geometry && st.refs.wire.geometry.attributes && st.refs.wire.geometry.attributes.position) {
          st.refs.wire.geometry.attributes.position.needsUpdate = true;
        }
      }
      if (st.refs.wire && st.refs.wire.material) {
        st.refs.wire.material.opacity = armed ? (0.68 + 0.28 * Math.sin(G.t * 24)) : 0.18;
      }
      if (st.refs.orbs) {
        for (const o of st.refs.orbs) o.scale.setScalar(armed ? (0.95 + 0.15 * Math.sin(G.t * 16)) : 0.65);
      }
      if (!armed) return;
      // Trigger on crossing enemy
      let trigger = null;
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || !m.vis || m.dying) continue;
        if (Math.abs((m.s || 0) - p.s) <= 0.62 + m.rad) { trigger = m; break; }
      }
      if (!trigger) return;
      st.cool = trapCd(tw.kind, lvl);
      const dmg = trapDmg(tw.kind, lvl);
      const jumps = Math.round(towerTierVal(d.jumps, lvl, 3));
      const chainR = towerTierVal(d.chainR, lvl, 4.2);
      const hitSet = new Set([trigger]);
      let cur = trigger;
      // Primary shock from pylon tip
      const pyX = p.x - p.tz * (st.refs.wireHalf || 1.5), pyZ = p.z + p.tx * (st.refs.wireHalf || 1.5);
      spawnArcBolt(pyX, p.y + 1.8, pyZ, trigger.x, trigger.y + (trigger.hitH || 0.7), trigger.z, 0.26, 0x7ef2ff);
      hitMonster(trigger, dmg, 'zap', 0, 0, tw);
      slowMonster(trigger, 0.28, 0.75);
      fxSparks(trigger.x, trigger.y + 0.6, trigger.z, 6, 3.0, 0.8, 2.2, 3.0, { size: 0.055 });
      lightFlash(trigger.x, trigger.y + 1.1, trigger.z, 0x5ce1ff, 650, 0.25, 12);
      sfx('zap', trigger.x, trigger.z, 0.85, 1.05);
      // Chain lightning to nearby foes
      for (let j = 1; j < jumps; j++) {
        let best = null, bestD2 = chainR * chainR;
        for (const o of G.mons) {
          if (o.dead || o.hp <= 0 || !o.vis || hitSet.has(o)) continue;
          const d2 = dist2(cur.x, cur.z, o.x, o.z);
          if (d2 < bestD2) { bestD2 = d2; best = o; }
        }
        if (!best) break;
        hitSet.add(best);
        spawnArcBolt(cur.x, cur.y + (cur.hitH || 0.7), cur.z, best.x, best.y + (best.hitH || 0.7), best.z, 0.24, 0x5ce1ff);
        hitMonster(best, dmg * Math.pow(0.84, j), 'zap', 0, 0, tw);
        slowMonster(best, 0.22, 0.55);
        fxSparks(best.x, best.y + 0.6, best.z, 4, 2.4, 0.8, 2.2, 3.0, { size: 0.05 });
        cur = best;
      }
    } else if (st.type === 'bramble') {
      const len = towerTierVal(d.patchLen, lvl, 3.4);
      const slowAmt = towerTierVal(d.slow, lvl, 0.40);
      const poisonDps = trapDmg(tw.kind, lvl);
      const poisonDur = towerTierVal(d.poisonDur, lvl, 3.2);
      if (st.regenFlash > 0) st.regenFlash = Math.max(0, st.regenFlash - dt * 2.2);
      if (st.broken) {
        if (st.refs.vines) st.refs.vines.visible = false;
        st.rebuildT -= dt;
        if (st.rebuildT <= 0) {
          st.maxHp = trapDurability(tw.kind, lvl, 120);
          st.hp = st.maxHp;
          st.broken = false;
          if (st.refs.vines) { st.refs.vines.visible = true; st.refs.vines.scale.set(1, 1, 1); }
          fxDust(p.x, p.y + 0.15, p.z, 8, 0.9, { speed: 1.6, c: [0.3, 0.7, 0.25] });
          sfx('buildDone', p.x, p.z, 0.7, 0.8);
        }
        return;
      }
      if (st.refs.vines) {
        st.refs.vines.visible = true;
        const hpFrac = clamp(st.hp / Math.max(1, st.maxHp), 0.42, 1.0);
        st.refs.vines.scale.set(1, hpFrac, 1);
      }
      if (st.refs.buds) {
        for (let i = 0; i < st.refs.buds.length; i++) {
          st.refs.buds[i].scale.setScalar(0.85 + 0.22 * Math.sin(G.t * 4.5 + i) + st.regenFlash * 0.65);
        }
      }
      let inside = 0;
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.dying) continue;
        if (Math.abs(m.s - p.s) <= len * 0.54) {
          inside++;
          m.inBramble = st;
          slowMonster(m, slowAmt, 0.55);
          m.poisonT = Math.max(m.poisonT || 0, poisonDur);
          m.poisonDps = Math.max(m.poisonDps || 0, poisonDps);
          m.poisonTower = tw;
        } else if (m.inBramble === st) {
          m.inBramble = null;
        }
      }
      // Thrashing enemies slowly wear down the bramble patch durability
      if (inside > 0) {
        st.hp -= inside * 3.8 * dt;
        if (st.hp <= 0) {
          st.hp = 0;
          st.broken = true;
          st.rebuildT = trapCd(tw.kind, lvl);
          if (st.refs.vines) st.refs.vines.visible = false;
          fxDust(p.x, p.y + 0.2, p.z, 9, 1.0, { speed: 2.0, c: [0.35, 0.48, 0.2] });
          sfx('crumble', p.x, p.z, 0.55);
        }
      }
    }
  }

  function updateLogs(dt) {
    const B = G.B;
    if (!B) return;
    for (let i = _logs.length - 1; i >= 0; i--) {
      const lg = _logs[i];
      lg.s -= lg.speed * dt;
      lg.spin -= lg.speed * dt * 2.4;
      if (lg.s <= 0.6 || lg.dur <= 0 || !lg.alive) {
        const p = pathAt(B, Math.max(0.5, lg.s), _p);
        fxDust(p.x, p.y + 0.25, p.z, 10, 1.1, { speed: 2.4 });
        if (lg.dur <= 0) sfx('hammer', p.x, p.z, 0.7, 0.1);
        disposeObj(lg.mesh);
        _logs.splice(i, 1);
        continue;
      }
      const p = pathAt(B, lg.s, _p);
      lg.mesh.position.set(p.x, p.y + 0.38, p.z);
      lg.mesh.rotation.set(0, Math.atan2(p.tx, p.tz), 0);
      if (lg.mesh.children[0]) lg.mesh.children[0].rotation.x = lg.spin;
      // Hit & knock back enemies rolling backward up the spline
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || m.fly || !m.vis || lg.hitIds.has(m)) continue;
        if (Math.abs(m.s - lg.s) <= 0.72 + m.rad) {
          lg.hitIds.add(m);
          lg.dur -= m.def.boss ? 2 : 1;
          m.s = Math.max(0.5, m.s - lg.kb * (m.def.boss ? 0.3 : 1));
          m.ks -= lg.kb * 1.4;
          hitMonster(m, lg.dmg, 'blast', -p.tx, -p.tz, lg.tower);
          fxSparks(m.x, m.y + 0.5, m.z, 6, 3.0, 2.0, 1.4, 0.7, { size: 0.055 });
          sfx('clash', m.x, m.z, 0.55, 0.9);
          if (lg.dur <= 0) break;
        }
      }
    }
  }

  function update(dt) {
    if (G.phase !== 'play') return;
    updateLogs(dt);
    updateArcs(dt);
  }

  function setPreview(tw, worldX, worldZ) {
    if (!tw || !G.B) { if (_previewMesh) _previewMesh.visible = false; return null; }
    if (!_previewMesh) {
      _previewMesh = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.42, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      _previewMesh.rotation.x = -HPI;
      R.scene.add(_previewMesh);
    }
    const target = findRoadTarget(tw, worldX, worldZ);
    _previewMesh.position.set(target.x, target.y + 0.14, target.z);
    _previewMesh.visible = true;
    return target;
  }

  function syncHeights() {
    if (!G.B || typeof pathAt !== 'function') return;
    for (const st of _traps) {
      if (!st || !st.target) continue;
      const p = pathAt(G.B, st.target.s, _p);
      st.target.y = typeof getTerrainHeight === 'function' ? Math.max(p.y, getTerrainHeight(p.x, p.z)) : p.y;
      if (st.mesh) st.mesh.position.y = st.target.y;
    }
  }

  function damageTrapArea(x, z, r, dmg) {
    const r2 = r * r;
    let hit = 0;
    for (const st of _traps) {
      if (!st || !st.target || !st.tower || !st.tower.alive) continue;
      const dx = st.target.x - x, dz = st.target.z - z;
      if (dx * dx + dz * dz > r2) continue;
      if (st.type === 'barricade' && !st.broken) {
        damageBarricade(st, dmg, null);
        hit++;
      } else if (st.type === 'caltrop' && st.charges > 0) {
        st.charges = Math.max(0, st.charges - Math.max(1, Math.round(dmg / 15)));
        if (st.charges <= 0) {
          st.rebuildT = trapCd(st.kind, st.tower.lvl || 0);
          if (st.refs && st.refs.spikes) st.refs.spikes.visible = false;
        }
        hit++;
      } else if (st.type === 'bramble' && st.dur > 0) {
        st.dur = Math.max(0, st.dur - dmg);
        hit++;
      }
    }
    return hit;
  }

  function hasGroundTrapNearS(s, aheadDist = 1.8) {
    for (const st of _traps) {
      if (!st || !st.target || !st.tower || !st.tower.alive) continue;
      if (st.type !== 'trench' && st.type !== 'tar' && st.type !== 'caltrop') continue;
      if (st.type === 'caltrop' && st.charges <= 0) continue;
      if (st.type === 'tar' && !st.oiledPatchActive && !(st.ignitedT > 0)) continue;
      const ds = st.target.s - s;
      if (ds >= -0.2 && ds <= aheadDist) return st;
    }
    return null;
  }

  function scanHazardAhead(s, lat, lookAhead = 2.5) {
    let best = null;
    for (const st of _traps) {
      if (!st || !st.target || !st.tower || !st.tower.alive) continue;
      if (st.type === 'powder_keg' && Array.isArray(st.mines)) {
        for (let i = 0; i < st.mines.length; i++) {
          const mn = st.mines[i];
          if (!mn || !mn.armed) continue;
          const mineS = st.target.s + (mn.localZ || 0);
          const ds = mineS - s;
          if (ds < -0.15 || ds > lookAhead) continue;
          const mineLat = -(mn.localX || 0);
          if (Math.abs(mineLat - lat) <= 1.05) {
            if (!best || ds < best.dist) {
              best = { type: 'powder_keg', hazardLat: mineLat, dist: ds, trap: st };
            }
          }
        }
      } else if (st.type === 'trench' && st.resetT <= 0) {
        const ds = st.target.s - s;
        if (ds >= -0.15 && ds <= lookAhead && Math.abs(lat) < 1.04) {
          if (!best || ds < best.dist) {
            // Bias slightly toward center so agile units skirt to the opposite road edge
            best = { type: 'trench', hazardLat: lat >= 0 ? -0.05 : 0.05, dist: ds, trap: st };
          }
        }
      }
    }
    return best;
  }

  return {
    get traps() { return _traps; },
    get logs() { return _logs; },
    get arcs() { return _arcs; },
    trapDmg,
    trapCd,
    trapDurability,
    findRoadTarget,
    attachToTower,
    onUpgrade,
    setTarget,
    removeForTower,
    clearAll,
    igniteTarForMonster,
    igniteTarPatch,
    damageBarricade,
    damageTrapArea,
    hasGroundTrapNearS,
    scanHazardAhead,
    onMonsterKilled,
    updateTower,
    update,
    setPreview,
    syncHeights,
  };
})();

window.TrapSystem = TrapSystem;
