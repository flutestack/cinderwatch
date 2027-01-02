
// Terrain Heightmap, Water (Rivers & Ponds), Procedural Bridges, and Art-Style Instanced Scenery
// Loaded after 58-registries.js and 58b-artstyles.js.

const EnvironmentSystem = (() => {
  const STORAGE_KEY = 'cinderwatch.levelEnv.v1';
  const BRIDGE_STYLES = ['timber', 'stone_arch', 'iron_truss', 'neon_grid'];
  const WATER_STYLES = ['dark_river', 'oasis_turquoise', 'frozen_ice', 'sparkling_blue', 'neon_grid'];
  const TREE_STYLES = [
    'charred_pine', 'autumn_oak', 'baroque_cypress', 'soot_pine', 'sakura',
    'desert_palm', 'snow_pine', 'meadow_oak', 'noir_leafless', 'neon_palm',
  ];
  const LANDMARK_STYLES = [
    'obsidian_spire', 'timber_fence', 'marble_pillar', 'brass_smokestack', 'torii_arch',
    'sandstone_obelisk', 'ice_crystal', 'wildflower_rock', 'noir_streetlamp', 'neon_monolith',
  ];
  const WATER_CLEARANCE = 0.58;
  const RAMP_DIST = 2.8;

  let _idSeq = 1;
  const _waterTexCache = {};
  let _activeWaterStyle = 'dark_river';
  let _waterFlowMul = 1.0;
  let _waterBaseOpacity = 0.78;
  let _waterBaseEmissive = 0.36;

  let _waterMat = null;
  let _woodMat = null;
  let _woodDarkMat = null;
  let _stoneMat = null;
  let _stoneDarkMat = null;
  let _ironMat = null;
  let _ironDarkMat = null;
  let _neonDeckMat = null;
  let _neonGlowMat = null;
  let _time = 0;

  const _treeGeoCache = {};
  const _landmarkGeoCache = {};
  let _rockGeoCache = null;

  const _dummy = new THREE.Object3D();
  const _tmpCol = new THREE.Color();
  const _tmpMat4 = new THREE.Matrix4();
  const _tmpPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();
  const _tmpEuler = new THREE.Euler();
  const _tmpScale = new THREE.Vector3();

  function nextId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${(_idSeq++).toString(36)}`;
  }

  function ensureEnv(lvl) {
    if (typeof ensureLevelEnv === 'function') return ensureLevelEnv(lvl);
    if (!lvl || typeof lvl !== 'object') return { hills: [], water: [], bridges: [], props: [] };
    if (!lvl.environment || typeof lvl.environment !== 'object') {
      lvl.environment = { hills: [], water: [], bridges: [], props: [] };
    }
    const e = lvl.environment;
    if (!Array.isArray(e.hills)) e.hills = [];
    if (!Array.isArray(e.water)) e.water = [];
    if (!Array.isArray(e.bridges)) e.bridges = [];
    if (!Array.isArray(e.props)) e.props = [];
    return e;
  }

  function getActiveLevelDef() {
    if (typeof regGetLevel !== 'function') return null;
    const key = typeof G !== 'undefined' ? (G.levelId !== undefined ? G.levelId : G.level) : '0';
    return regGetLevel(key);
  }

  function getCurrentEnv() {
    return ensureEnv(getActiveLevelDef());
  }

  function getActiveStyleObj() {
    if (typeof getActiveArtStyle === 'function') return getActiveArtStyle();
    if (window.__cwArtStyles) {
      const id = (typeof G !== 'undefined' && G.artStyleId) || 'ashen';
      return window.__cwArtStyles[id] || window.__cwArtStyles.ashen;
    }
    return null;
  }

  // --- Persistence (localStorage) ---
  function saveToStorage() {
    try {
      if (typeof localStorage === 'undefined' || !window.__cwRegistries) return false;
      const levels = window.__cwRegistries.levels || {};
      const payload = {};
      for (const id of Object.keys(levels)) {
        const e = ensureEnv(levels[id]);
        payload[id] = {
          hills: e.hills,
          water: e.water,
          bridges: e.bridges,
          props: e.props,
        };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      return false;
    }
  }

  function loadFromStorage() {
    try {
      if (typeof localStorage === 'undefined' || !window.__cwRegistries) return false;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return false;
      const levels = window.__cwRegistries.levels || {};
      for (const id of Object.keys(data)) {
        if (!levels[id]) continue;
        const src = data[id];
        if (!src || typeof src !== 'object') continue;
        levels[id].environment = {
          hills: Array.isArray(src.hills) ? src.hills : [],
          water: Array.isArray(src.water) ? src.water : [],
          bridges: Array.isArray(src.bridges) ? src.bridges : [],
          props: Array.isArray(src.props) ? src.props : [],
        };
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  loadFromStorage();

  // --- Geometry / Distance Helpers ---
  function distToSegment(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    if (len2 < 1e-6) return Math.hypot(px - ax, pz - az);
    let t = ((px - ax) * dx + (pz - az) * dz) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  }

  function pondNormDist(w, x, z) {
    const rx = Math.max(0.25, Number(w.rx !== undefined ? w.rx : w.radius) || 2.2);
    const rz = Math.max(0.25, Number(w.rz !== undefined ? w.rz : w.radius) || rx);
    const dx = (x - w.x) / rx;
    const dz = (z - w.z) / rz;
    return Math.hypot(dx, dz);
  }

  function sampleRiverPoints(points, subdivisions = 4) {
    if (!Array.isArray(points) || points.length < 2) return [];
    const pts = points.map(p => [Number(p[0]) || 0, Number(p[1]) || 0]);
    if (pts.length === 2 || typeof THREE === 'undefined' || !THREE.CatmullRomCurve3) {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        for (let k = 0; k < subdivisions; k++) {
          const t = k / subdivisions;
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      out.push(pts[pts.length - 1].slice());
      return out;
    }
    const v3 = pts.map(p => new THREE.Vector3(p[0], 0, p[1]));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'catmullrom', 0.45);
    const total = Math.max(6, (pts.length - 1) * subdivisions);
    const sampled = curve.getPoints(total);
    return sampled.map(v => [v.x, v.z]);
  }

  function distToRiver(w, x, z) {
    const pts = w._sampled && w._sampled.length >= 2 ? w._sampled : sampleRiverPoints(w.points, 3);
    if (pts.length < 2) return 1e9;
    let best = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < best) best = d;
    }
    return best;
  }

  function refreshWaterCaches(env) {
    if (!env || !Array.isArray(env.water)) return;
    for (const w of env.water) {
      if (w && w.type === 'river') {
        w._sampled = sampleRiverPoints(w.points, 4);
      }
    }
  }

  function getHillOffset(x, z, env) {
    if (!env || !Array.isArray(env.hills) || !env.hills.length) return 0;
    let sum = 0;
    for (let i = 0; i < env.hills.length; i++) {
      const h = env.hills[i];
      if (!h) continue;
      const r = Math.max(0.4, Number(h.radius) || 3.0);
      const amp = Number(h.height) || 0;
      if (Math.abs(amp) < 1e-4) continue;
      const dx = x - h.x, dz = z - h.z;
      const d2 = dx * dx + dz * dz;
      const r2 = r * r;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2);
      const cosFalloff = 0.5 * (1 + Math.cos(Math.PI * (d / r)));
      const gauss = Math.exp(-3.2 * (d2 / r2));
      sum += amp * (0.65 * cosFalloff + 0.35 * gauss);
    }
    return sum;
  }

  function getWaterDepression(x, z, env) {
    if (!env || !Array.isArray(env.water) || !env.water.length) return 0;
    let minOff = 0;
    for (let i = 0; i < env.water.length; i++) {
      const w = env.water[i];
      if (!w) continue;
      const depth = Math.max(0.18, Number(w.depth) || 0.65);
      if (w.type === 'pond') {
        const nd = pondNormDist(w, x, z);
        if (nd < 1.35) {
          const t = Math.max(0, Math.min(1, (1.35 - nd) / 0.9));
          const s = t * t * (3 - 2 * t);
          minOff = Math.min(minOff, -depth * s);
        }
      } else if (w.type === 'river') {
        const halfW = Math.max(0.4, (Number(w.width) || 2.2) * 0.5);
        const d = distToRiver(w, x, z);
        const outer = halfW + 1.1;
        if (d < outer) {
          const t = Math.max(0, Math.min(1, (outer - d) / (outer - halfW * 0.45)));
          const s = t * t * (3 - 2 * t);
          minOff = Math.min(minOff, -depth * s);
        }
      }
    }
    return minOff;
  }

  function getCustomOffset(x, z, env) {
    const e = env || getCurrentEnv();
    return getHillOffset(x, z, e) + getWaterDepression(x, z, e);
  }

  function getTerrainHeight(x, z) {
    if (typeof G !== 'undefined' && G.B && typeof G.B.heightAt === 'function') {
      return G.B.heightAt(x, z);
    }
    return getCustomOffset(x, z, getCurrentEnv());
  }

  function waterSurfaceAt(x, z, env, margin = 0.55) {
    const e = env || getCurrentEnv();
    if (!e || !Array.isArray(e.water) || !e.water.length) return null;
    let found = null;
    for (let i = 0; i < e.water.length; i++) {
      const w = e.water[i];
      if (!w) continue;
      const wy = Number(w.waterY !== undefined ? w.waterY : -0.15);
      if (w.type === 'pond') {
        const rx = Math.max(0.25, Number(w.rx !== undefined ? w.rx : w.radius) || 2.2);
        const rz = Math.max(0.25, Number(w.rz !== undefined ? w.rz : w.radius) || rx);
        const nd = Math.hypot((x - w.x) / (rx + margin), (z - w.z) / (rz + margin));
        if (nd <= 1.0) {
          found = found === null ? wy : Math.max(found, wy);
        }
      } else if (w.type === 'river') {
        const halfW = Math.max(0.4, (Number(w.width) || 2.2) * 0.5);
        if (distToRiver(w, x, z) <= halfW + margin) {
          found = found === null ? wy : Math.max(found, wy);
        }
      }
    }
    return found;
  }

  // --- Procedural Water Textures (5 Art Style Water Modes) ---
  function createWaterTextureForStyle(waterStyle) {
    const key = WATER_STYLES.includes(waterStyle) ? waterStyle : 'dark_river';
    if (_waterTexCache[key]) return _waterTexCache[key];
    if (typeof document === 'undefined' || !document.createElement) return null;
    try {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const ctx = c.getContext && c.getContext('2d');
      if (!ctx) return null;

      if (key === 'neon_grid') {
        ctx.fillStyle = '#0e0a24';
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = 'rgba(186, 118, 255, 0.85)';
        ctx.lineWidth = 2;
        const step = 16;
        for (let p = 0; p <= size; p += step) {
          ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(54, 240, 255, 0.65)';
        ctx.lineWidth = 1;
        for (let p = 8; p < size; p += step * 2) {
          ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
        }
      } else if (key === 'frozen_ice') {
        ctx.fillStyle = '#a8d8f0';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 28; i++) {
          const x = (i * 41) % size, y = (i * 57) % size;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 248, 255, 0.36)' : 'rgba(110, 175, 215, 0.25)';
          ctx.beginPath(); ctx.ellipse(x, y, 14 + (i % 5) * 5, 8 + (i % 3) * 4, 0.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(240, 252, 255, 0.72)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 14; i++) {
          let x = (i * 29) % size, y = (i * 47) % size;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let s = 0; s < 4; s++) { x += ((i + s * 7) % 3 - 1) * 16; y += 12 + (s % 2) * 8; ctx.lineTo(x, y); }
          ctx.stroke();
        }
      } else {
        const pal = key === 'oasis_turquoise'
          ? { bg: '#169c9c', a: 'rgba(155, 255, 245, 0.42)', b: 'rgba(42, 210, 198, 0.32)' }
          : key === 'sparkling_blue'
            ? { bg: '#2178b8', a: 'rgba(215, 246, 255, 0.48)', b: 'rgba(85, 185, 242, 0.34)' }
            : { bg: '#163042', a: 'rgba(105, 150, 180, 0.26)', b: 'rgba(38, 78, 102, 0.28)' };
        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 42; i++) {
          const x = (i * 37) % size;
          const y = (i * 61) % size;
          const rx = 10 + (i % 5) * 6;
          const ry = 4 + (i % 3) * 3;
          ctx.fillStyle = i % 3 === 0 ? pal.a : pal.b;
          ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x - size, y, rx, ry, 0.25, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x, y - size, rx, ry, 0.25, 0, Math.PI * 2); ctx.fill();
        }
        if (key === 'sparkling_blue' || key === 'oasis_turquoise') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          for (let i = 0; i < 24; i++) {
            ctx.fillRect((i * 53 + 11) % size, (i * 31 + 7) % size, 2, 2);
          }
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(key === 'neon_grid' ? 3 : 2, key === 'neon_grid' ? 3 : 2);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      _waterTexCache[key] = tex;
      return tex;
    } catch (e) {
      return null;
    }
  }

  function ensureMaterials() {
    if (_waterMat) return;
    const tex = createWaterTextureForStyle('dark_river');
    _waterMat = new THREE.MeshStandardMaterial({
      color: 0x3596c4,
      map: tex || null,
      emissive: 0x0c344d,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    _woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5b32, roughness: 0.84, metalness: 0.05 });
    _woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x52341c, roughness: 0.9, metalness: 0.04 });
    _stoneMat = new THREE.MeshStandardMaterial({ color: 0x8c8e94, roughness: 0.86, metalness: 0.06 });
    _stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x5b5e66, roughness: 0.92, metalness: 0.05 });
    _ironMat = new THREE.MeshStandardMaterial({ color: 0x5f6875, roughness: 0.46, metalness: 0.68 });
    _ironDarkMat = new THREE.MeshStandardMaterial({ color: 0x373e48, roughness: 0.56, metalness: 0.6 });
    _neonDeckMat = new THREE.MeshStandardMaterial({ color: 0x1a142e, roughness: 0.36, metalness: 0.72, emissive: 0x25144a, emissiveIntensity: 0.55 });
    _neonGlowMat = new THREE.MeshStandardMaterial({ color: 0x4af4ff, roughness: 0.2, metalness: 0.4, emissive: 0xb97dff, emissiveIntensity: 1.45 });
  }

  function applyWaterStyle(waterStyle, styleObj) {
    ensureMaterials();
    const key = WATER_STYLES.includes(waterStyle) ? waterStyle : 'dark_river';
    _activeWaterStyle = key;
    const tex = createWaterTextureForStyle(key);
    if (_waterMat) {
      _waterMat.map = tex || null;
      if (key === 'oasis_turquoise') {
        _waterMat.color.setHex(0x28d6cc);
        _waterMat.emissive.setHex(0x0b585c);
        _waterBaseEmissive = 0.46;
        _waterMat.roughness = 0.12;
        _waterMat.metalness = 0.16;
        _waterBaseOpacity = 0.84;
        _waterFlowMul = 0.85;
      } else if (key === 'frozen_ice') {
        _waterMat.color.setHex(0xbbe6ff);
        _waterMat.emissive.setHex(0x2a5c88);
        _waterBaseEmissive = 0.38;
        _waterMat.roughness = 0.22;
        _waterMat.metalness = 0.14;
        _waterBaseOpacity = 0.93;
        _waterFlowMul = 0.0;
      } else if (key === 'sparkling_blue') {
        _waterMat.color.setHex(0x3ba6ee);
        _waterMat.emissive.setHex(0x0e4278);
        _waterBaseEmissive = 0.44;
        _waterMat.roughness = 0.09;
        _waterMat.metalness = 0.24;
        _waterBaseOpacity = 0.80;
        _waterFlowMul = 1.25;
      } else if (key === 'neon_grid') {
        _waterMat.color.setHex(0x38206c);
        _waterMat.emissive.setHex(0x9a48ff);
        _waterBaseEmissive = 0.92;
        _waterMat.roughness = 0.14;
        _waterMat.metalness = 0.55;
        _waterBaseOpacity = 0.92;
        _waterFlowMul = 1.45;
      } else {
        // dark_river
        _waterMat.color.setHex(0x234f6e);
        _waterMat.emissive.setHex(0x0a1e2e);
        _waterBaseEmissive = 0.28;
        _waterMat.roughness = 0.18;
        _waterMat.metalness = 0.2;
        _waterBaseOpacity = 0.80;
        _waterFlowMul = 0.9;
      }
      _waterMat.opacity = _waterBaseOpacity;
      _waterMat.emissiveIntensity = _waterBaseEmissive;
      _waterMat.needsUpdate = true;
    }

    // Also sync base board MAT.water / SH uniforms so stream + ponds match the style
    if (typeof SH !== 'undefined' && SH.uWat && SH.uWatA && SH.uWatB) {
      if (key === 'frozen_ice') {
        SH.uWat.value.set(1, 0.25, 0.45, 0.25);
        SH.uWatA.value.set(0.18, 0.34, 0.48);
        SH.uWatB.value.set(0.76, 0.88, 0.98);
      } else if (key === 'oasis_turquoise') {
        SH.uWat.value.set(0, 1.0, 0.95, 0);
        SH.uWatA.value.set(0.02, 0.16, 0.18);
        SH.uWatB.value.set(0.18, 0.65, 0.62);
      } else if (key === 'sparkling_blue') {
        SH.uWat.value.set(0, 1.15, 1.05, 0);
        SH.uWatA.value.set(0.015, 0.08, 0.16);
        SH.uWatB.value.set(0.28, 0.56, 0.82);
      } else if (key === 'neon_grid') {
        SH.uWat.value.set(2, 0.7, 1.15, 0.35);
        SH.uWatA.value.set(0.12, 0.04, 0.28);
        SH.uWatB.value.set(0.32, 0.14, 0.64);
      } else if (styleObj && styleObj.biomeKey && typeof REGISTRIES !== 'undefined' && REGISTRIES.biomes && REGISTRIES.biomes[styleObj.biomeKey]) {
        const b = REGISTRIES.biomes[styleObj.biomeKey];
        if (b.wat) SH.uWat.value.set(b.wat[0], b.wat[1], b.wat[2], b.wat[3]);
        if (b.watA) SH.uWatA.value.set(b.watA[0], b.watA[1], b.watA[2]);
        if (b.watB) SH.uWatB.value.set(b.watB[0], b.watB[1], b.watB[2]);
      }
    }
    return key;
  }

  function tagMesh(mesh, role, styleRole) {
    if (!mesh) return mesh;
    mesh.userData = mesh.userData || {};
    mesh.userData.envRole = role;
    mesh.userData.styleRole = styleRole || (role === 'water' ? 'water' : (role === 'emissive' ? 'emissive_light' : 'bridge'));
    return mesh;
  }

  function addBox(parent, w, h, d, x, y, z, mat, role, rx = 0, ry = 0, rz = 0, styleRole) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    tagMesh(m, role, styleRole);
    parent.add(m);
    return m;
  }

  function addCyl(parent, rt, rb, h, seg, x, y, z, mat, role, styleRole) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    tagMesh(m, role, styleRole);
    parent.add(m);
    return m;
  }

  // --- Lightweight Multi-Part Geometry Merger (for rich miniature InstancedMesh assets) ---
  function mergePartGeos(parts) {
    const nonIdx = [];
    let totalVerts = 0;
    for (const part of parts) {
      if (!part || !part.geo) continue;
      const src = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
      _tmpPos.set(part.x || 0, part.y || 0, part.z || 0);
      _tmpEuler.set(part.rx || 0, part.ry || 0, part.rz || 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(part.sx !== undefined ? part.sx : 1, part.sy !== undefined ? part.sy : 1, part.sz !== undefined ? part.sz : 1);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      src.applyMatrix4(_tmpMat4);
      if (!src.attributes.normal) src.computeVertexNormals();
      const posAttr = src.attributes.position;
      if (!posAttr || !posAttr.count) {
        src.dispose();
        if (part.geo !== src) part.geo.dispose();
        continue;
      }
      nonIdx.push(src);
      totalVerts += posAttr.count;
      if (part.geo !== src && typeof part.geo.dispose === 'function') part.geo.dispose();
    }
    const pos = new Float32Array(totalVerts * 3);
    const nrm = new Float32Array(totalVerts * 3);
    let off = 0;
    for (const g of nonIdx) {
      const p = g.attributes.position.array;
      const n = g.attributes.normal ? g.attributes.normal.array : null;
      pos.set(p, off);
      if (n) {
        nrm.set(n, off);
      } else {
        for (let k = 0; k < p.length; k += 3) { nrm[off + k] = 0; nrm[off + k + 1] = 1; nrm[off + k + 2] = 0; }
      }
      off += p.length;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    merged.computeBoundingSphere();
    return merged;
  }

  // --- Procedural Builders for ALL 10 Tree Styles (multi-part miniature silhouettes) ---
  function getTreeStyleGeos(treeStyle) {
    const key = TREE_STYLES.includes(treeStyle) ? treeStyle : 'charred_pine';
    if (_treeGeoCache[key]) return _treeGeoCache[key];

    const trunkParts = [];
    const foliageParts = [];
    const accentParts = [];

    if (key === 'charred_pine') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.11, 0.24, 1.35, 7), y: 0.675 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.3;
        trunkParts.push({ geo: new THREE.CylinderGeometry(0.04, 0.11, 0.52, 5), x: Math.cos(a) * 0.2, y: 0.18, z: Math.sin(a) * 0.2, rx: Math.sin(a) * 0.7, rz: -Math.cos(a) * 0.7 });
      }
      foliageParts.push({ geo: new THREE.ConeGeometry(0.95, 1.15, 7), y: 1.48, rz: 0.05 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.74, 1.05, 7), y: 2.15, ry: 0.45, rx: -0.05 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.46, 0.92, 6), y: 2.78, ry: 0.9, rz: -0.06 });
      accentParts.push({ geo: new THREE.OctahedronGeometry(0.14, 0), y: 3.18 });
      accentParts.push({ geo: new THREE.OctahedronGeometry(0.1, 0), x: 0.48, y: 1.35, z: 0.2 });
    } else if (key === 'snow_pine') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.13, 0.22, 1.1, 7), y: 0.55 });
      foliageParts.push({ geo: new THREE.ConeGeometry(1.05, 1.1, 8), y: 1.32 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.84, 1.02, 8), y: 1.98, ry: 0.4 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.6, 0.9, 7), y: 2.58, ry: 0.8 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.36, 0.72, 6), y: 3.12 });
      // Crisp snow mantle caps atop every bough tier
      accentParts.push({ geo: new THREE.ConeGeometry(0.92, 0.42, 8), y: 1.66 });
      accentParts.push({ geo: new THREE.ConeGeometry(0.74, 0.38, 8), y: 2.30, ry: 0.4 });
      accentParts.push({ geo: new THREE.ConeGeometry(0.52, 0.34, 7), y: 2.86, ry: 0.8 });
      accentParts.push({ geo: new THREE.ConeGeometry(0.34, 0.38, 6), y: 3.30 });
    } else if (key === 'soot_pine') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.12, 0.25, 1.5, 6), y: 0.75, rz: 0.08 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.05, 0.1, 0.8, 5), x: 0.34, y: 1.35, rz: -0.78 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.82, 0.95, 6), x: 0.06, y: 1.68, rz: 0.1 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.62, 0.88, 6), x: 0.12, y: 2.28, ry: 0.6, rz: 0.12 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.38, 0.78, 5), x: 0.18, y: 2.82, rz: 0.16 });
      accentParts.push({ geo: new THREE.IcosahedronGeometry(0.16, 0), x: 0.48, y: 1.56 });
      accentParts.push({ geo: new THREE.IcosahedronGeometry(0.13, 0), x: -0.22, y: 2.15, z: 0.25 });
    } else if (key === 'autumn_oak') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.3, 1.35, 7), y: 0.675 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.14, 0.85, 6), x: 0.28, y: 1.48, rz: -0.58 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.14, 0.85, 6), x: -0.26, y: 1.45, z: 0.18, rx: 0.32, rz: 0.54 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.76, 1), y: 2.22, sy: 0.82 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.58, 1), x: 0.56, y: 1.92, z: 0.15, sy: 0.78 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.56, 1), x: -0.52, y: 1.96, z: -0.2, sy: 0.82 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.48, 1), x: 0.08, y: 2.66, z: -0.22, sy: 0.75 });
      accentParts.push({ geo: new THREE.IcosahedronGeometry(0.44, 0), x: -0.24, y: 2.52, z: 0.36, sy: 0.7 });
      accentParts.push({ geo: new THREE.IcosahedronGeometry(0.38, 0), x: 0.44, y: 2.38, z: -0.32, sy: 0.72 });
    } else if (key === 'meadow_oak') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.18, 0.32, 1.38, 8), y: 0.69 });
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5 + 0.4;
        trunkParts.push({ geo: new THREE.CylinderGeometry(0.06, 0.13, 0.45, 5), x: Math.cos(a) * 0.24, y: 0.16, z: Math.sin(a) * 0.24, rx: Math.sin(a) * 0.8, rz: -Math.cos(a) * 0.8 });
      }
      foliageParts.push({ geo: new THREE.DodecahedronGeometry(0.84, 1), y: 2.15, sy: 0.85 });
      foliageParts.push({ geo: new THREE.DodecahedronGeometry(0.62, 1), x: 0.6, y: 1.88, z: 0.22, sy: 0.8 });
      foliageParts.push({ geo: new THREE.DodecahedronGeometry(0.6, 1), x: -0.58, y: 1.92, z: -0.18, sy: 0.82 });
      foliageParts.push({ geo: new THREE.DodecahedronGeometry(0.54, 1), x: -0.1, y: 1.88, z: 0.55, sy: 0.78 });
      accentParts.push({ geo: new THREE.DodecahedronGeometry(0.5, 1), x: 0.12, y: 2.7, z: -0.1, sy: 0.74 });
    } else if (key === 'baroque_cypress') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.32, 0.36, 0.32, 8), y: 0.16 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.11, 0.15, 0.9, 7), y: 0.62 });
      foliageParts.push({ geo: new THREE.CylinderGeometry(0.42, 0.28, 0.9, 8), y: 1.25 });
      foliageParts.push({ geo: new THREE.CylinderGeometry(0.38, 0.44, 0.95, 8), y: 2.08 });
      foliageParts.push({ geo: new THREE.ConeGeometry(0.38, 1.35, 8), y: 3.16 });
      accentParts.push({ geo: new THREE.OctahedronGeometry(0.13, 0), y: 3.88 });
      accentParts.push({ geo: new THREE.TorusGeometry(0.35, 0.04, 5, 10), y: 0.34, rx: Math.PI / 2 });
    } else if (key === 'sakura') {
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.28, 1.15, 7), y: 0.56, rz: 0.14 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.1, 0.16, 1.1, 6), x: -0.25, y: 1.48, rz: 0.52 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.09, 0.15, 1.05, 6), x: 0.32, y: 1.44, z: 0.14, rx: 0.22, rz: -0.56 });
      // Wide layered sakura blossom clouds
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.82, 1), x: -0.45, y: 2.1, z: 0.05, sy: 0.56 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.78, 1), x: 0.52, y: 2.02, z: 0.24, sy: 0.54 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.72, 1), x: 0.08, y: 2.52, z: -0.24, sy: 0.58 });
      foliageParts.push({ geo: new THREE.IcosahedronGeometry(0.55, 1), x: -0.15, y: 2.25, z: 0.52, sy: 0.52 });
      accentParts.push({ geo: new THREE.IcosahedronGeometry(0.52, 1), x: 0.18, y: 2.74, z: 0.08, sy: 0.5 });
      accentParts.push({ geo: new THREE.IcosahedronGeometry(0.42, 1), x: -0.68, y: 2.34, z: -0.2, sy: 0.48 });
    } else if (key === 'desert_palm') {
      // Segmented gently curving palm trunk
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.24, 0.72, 7), x: 0.0, y: 0.36, rz: -0.06 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.14, 0.18, 0.72, 7), x: 0.06, y: 1.02, rz: -0.12 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.12, 0.16, 0.72, 7), x: 0.15, y: 1.68, rz: -0.14 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.10, 0.14, 0.72, 7), x: 0.24, y: 2.32, rz: -0.08 });
      // 6 arching palm fronds
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const fx = 0.28 + Math.cos(a) * 0.56;
        const fz = Math.sin(a) * 0.56;
        foliageParts.push({
          geo: new THREE.BoxGeometry(0.32, 0.06, 1.15),
          x: fx, y: 2.66, z: fz,
          rx: Math.sin(a) * 0.48, ry: -a + Math.PI / 2, rz: 0,
        });
        const tx = 0.28 + Math.cos(a) * 1.08;
        const tz = Math.sin(a) * 1.08;
        foliageParts.push({
          geo: new THREE.ConeGeometry(0.17, 0.75, 4),
          x: tx, y: 2.28, z: tz,
          rx: Math.PI * 0.68, ry: -a + Math.PI / 2,
        });
      }
      accentParts.push({ geo: new THREE.SphereGeometry(0.12, 6, 5), x: 0.18, y: 2.52, z: 0.12 });
      accentParts.push({ geo: new THREE.SphereGeometry(0.11, 6, 5), x: 0.36, y: 2.50, z: -0.1 });
    } else if (key === 'noir_leafless') {
      // Dramatic gnarled skeletal gothic tree
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.14, 0.28, 1.45, 6), y: 0.72, rz: 0.08 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.15, 1.2, 5), x: -0.34, y: 1.82, rz: 0.58 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.14, 1.15, 5), x: 0.32, y: 1.78, z: 0.2, rx: 0.28, rz: -0.52 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.05, 0.1, 1.05, 5), x: 0.02, y: 2.15, z: -0.32, rx: -0.58 });
      // Crooked skeletal upper forks into foliage layer so slight tint contrast reads cleanly
      foliageParts.push({ geo: new THREE.CylinderGeometry(0.02, 0.065, 0.95, 4), x: -0.78, y: 2.54, rz: 0.88 });
      foliageParts.push({ geo: new THREE.CylinderGeometry(0.02, 0.06, 0.9, 4), x: 0.74, y: 2.48, z: 0.42, rx: 0.36, rz: -0.82 });
      foliageParts.push({ geo: new THREE.CylinderGeometry(0.02, 0.055, 0.85, 4), x: -0.25, y: 2.75, z: 0.32, rx: 0.5, rz: 0.35 });
      foliageParts.push({ geo: new THREE.CylinderGeometry(0.02, 0.05, 0.82, 4), x: 0.24, y: 2.84, z: -0.58, rx: -0.64, rz: -0.24 });
      accentParts.push({ geo: new THREE.OctahedronGeometry(0.09, 0), x: -0.96, y: 2.78 });
      accentParts.push({ geo: new THREE.OctahedronGeometry(0.08, 0), x: 0.88, y: 2.72, z: 0.52 });
    } else {
      // neon_palm
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.24, 0.95, 6), y: 0.475, rz: -0.05 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.13, 0.16, 0.95, 6), x: 0.06, y: 1.38, rz: -0.1 });
      trunkParts.push({ geo: new THREE.CylinderGeometry(0.11, 0.13, 0.85, 6), x: 0.16, y: 2.22, rz: -0.06 });
      // Neon collar rings + synth fronds
      accentParts.push({ geo: new THREE.TorusGeometry(0.21, 0.035, 5, 8), y: 0.92, rx: Math.PI / 2 });
      accentParts.push({ geo: new THREE.TorusGeometry(0.17, 0.035, 5, 8), x: 0.1, y: 1.82, rx: Math.PI / 2 });
      accentParts.push({ geo: new THREE.OctahedronGeometry(0.18, 0), x: 0.2, y: 2.72 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        foliageParts.push({
          geo: new THREE.ConeGeometry(0.22, 1.35, 4),
          x: 0.2 + Math.cos(a) * 0.65, y: 2.62, z: Math.sin(a) * 0.65,
          rx: Math.sin(a) * 1.15, ry: 0, rz: -Math.cos(a) * 1.15,
        });
      }
    }

    const res = {
      trunkGeo: mergePartGeos(trunkParts),
      foliageGeo: mergePartGeos(foliageParts),
      accentGeo: accentParts.length ? mergePartGeos(accentParts) : null,
      emissiveAccent: key === 'charred_pine' || key === 'soot_pine' || key === 'noir_leafless' || key === 'neon_palm',
    };
    _treeGeoCache[key] = res;
    return res;
  }

  // --- Procedural Builders for ALL 10 Landmark Styles ---
  function getLandmarkStyleGeos(landmarkStyle) {
    const key = LANDMARK_STYLES.includes(landmarkStyle) ? landmarkStyle : 'obsidian_spire';
    if (_landmarkGeoCache[key]) return _landmarkGeoCache[key];

    const bodyParts = [];
    const trimParts = [];
    const emisParts = [];

    if (key === 'obsidian_spire') {
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.62, 0.78, 0.34, 6), y: 0.17 });
      bodyParts.push({ geo: new THREE.ConeGeometry(0.42, 2.55, 5), y: 1.56 });
      bodyParts.push({ geo: new THREE.ConeGeometry(0.22, 1.25, 5), x: 0.42, y: 0.78, z: 0.15, rz: -0.24 });
      bodyParts.push({ geo: new THREE.ConeGeometry(0.2, 1.05, 5), x: -0.38, y: 0.66, z: -0.22, rx: -0.2, rz: 0.22 });
      trimParts.push({ geo: new THREE.TorusGeometry(0.54, 0.045, 5, 10), y: 0.38, rx: Math.PI / 2 });
      emisParts.push({ geo: new THREE.TorusGeometry(0.46, 0.04, 5, 12), y: 1.85, rx: Math.PI / 2 + 0.25, rz: 0.18 });
      emisParts.push({ geo: new THREE.OctahedronGeometry(0.16, 0), y: 2.98 });
    } else if (key === 'ice_crystal') {
      trimParts.push({ geo: new THREE.CylinderGeometry(0.65, 0.82, 0.26, 7), y: 0.13 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.32, 2.15, 6), y: 1.18, rz: 0.06 });
      bodyParts.push({ geo: new THREE.ConeGeometry(0.16, 0.48, 6), x: -0.06, y: 2.48, rz: 0.06 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.11, 0.22, 1.45, 6), x: 0.38, y: 0.84, z: 0.18, rx: 0.18, rz: -0.36 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.1, 0.2, 1.28, 6), x: -0.36, y: 0.76, z: -0.2, rx: -0.22, rz: 0.34 });
      emisParts.push({ geo: new THREE.OctahedronGeometry(0.22, 0), y: 1.28 });
    } else if (key === 'noir_streetlamp') {
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.24, 0.34, 0.42, 6), y: 0.21 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.065, 0.11, 2.45, 7), y: 1.6 });
      trimParts.push({ geo: new THREE.TorusGeometry(0.2, 0.04, 5, 8), y: 0.46, rx: Math.PI / 2 });
      trimParts.push({ geo: new THREE.BoxGeometry(0.74, 0.08, 0.08), x: 0.3, y: 2.78 });
      trimParts.push({ geo: new THREE.ConeGeometry(0.24, 0.22, 6), x: 0.62, y: 2.68 });
      trimParts.push({ geo: new THREE.CylinderGeometry(0.15, 0.11, 0.06, 6), x: 0.62, y: 2.24 });
      emisParts.push({ geo: new THREE.CylinderGeometry(0.15, 0.11, 0.32, 6), x: 0.62, y: 2.44 });
    } else if (key === 'brass_smokestack') {
      bodyParts.push({ geo: new THREE.BoxGeometry(0.95, 0.85, 0.95), y: 0.425 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.24, 0.36, 2.2, 8), y: 1.88 });
      trimParts.push({ geo: new THREE.TorusGeometry(0.32, 0.055, 6, 10), y: 1.32, rx: Math.PI / 2 });
      trimParts.push({ geo: new THREE.TorusGeometry(0.28, 0.055, 6, 10), y: 2.15, rx: Math.PI / 2 });
      trimParts.push({ geo: new THREE.CylinderGeometry(0.34, 0.25, 0.22, 8), y: 2.98 });
      emisParts.push({ geo: new THREE.BoxGeometry(0.42, 0.32, 0.08), y: 0.38, z: 0.47 });
      emisParts.push({ geo: new THREE.CylinderGeometry(0.21, 0.18, 0.1, 8), y: 3.12 });
    } else if (key === 'sandstone_obelisk') {
      trimParts.push({ geo: new THREE.BoxGeometry(1.12, 0.24, 1.12), y: 0.12 });
      trimParts.push({ geo: new THREE.BoxGeometry(0.84, 0.24, 0.84), y: 0.36 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.24, 0.42, 2.2, 4), y: 1.56, ry: Math.PI / 4 });
      trimParts.push({ geo: new THREE.ConeGeometry(0.25, 0.48, 4), y: 2.9, ry: Math.PI / 4 });
      emisParts.push({ geo: new THREE.BoxGeometry(0.14, 0.65, 0.46), y: 1.48 });
      emisParts.push({ geo: new THREE.OctahedronGeometry(0.14, 0), y: 3.24 });
    } else if (key === 'torii_arch') {
      // Classic vermilion Torii shrine gate
      trimParts.push({ geo: new THREE.CylinderGeometry(0.18, 0.22, 0.36, 7), x: -0.78, y: 0.18 });
      trimParts.push({ geo: new THREE.CylinderGeometry(0.18, 0.22, 0.36, 7), x: 0.78, y: 0.18 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.11, 0.13, 2.28, 8), x: -0.78, y: 1.44 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.11, 0.13, 2.28, 8), x: 0.78, y: 1.44 });
      bodyParts.push({ geo: new THREE.BoxGeometry(2.1, 0.14, 0.16), y: 2.02 });
      bodyParts.push({ geo: new THREE.BoxGeometry(2.45, 0.18, 0.26), y: 2.52 });
      trimParts.push({ geo: new THREE.BoxGeometry(2.68, 0.12, 0.32), y: 2.66 });
      trimParts.push({ geo: new THREE.BoxGeometry(0.28, 0.36, 0.14), y: 2.28 });
      emisParts.push({ geo: new THREE.BoxGeometry(0.14, 0.22, 0.17), y: 2.28 });
    } else if (key === 'neon_monolith') {
      trimParts.push({ geo: new THREE.CylinderGeometry(0.56, 0.72, 0.28, 6), y: 0.14 });
      bodyParts.push({ geo: new THREE.BoxGeometry(0.28, 2.35, 0.56), x: -0.22, y: 1.42 });
      bodyParts.push({ geo: new THREE.BoxGeometry(0.28, 2.1, 0.56), x: 0.22, y: 1.3 });
      trimParts.push({ geo: new THREE.BoxGeometry(0.82, 0.12, 0.64), y: 0.85 });
      emisParts.push({ geo: new THREE.BoxGeometry(0.1, 2.45, 0.14), y: 1.48 });
      emisParts.push({ geo: new THREE.OctahedronGeometry(0.24, 0), y: 3.05 });
    } else if (key === 'marble_pillar') {
      trimParts.push({ geo: new THREE.BoxGeometry(0.92, 0.22, 0.92), y: 0.11 });
      trimParts.push({ geo: new THREE.CylinderGeometry(0.38, 0.42, 0.18, 10), y: 0.31 });
      bodyParts.push({ geo: new THREE.CylinderGeometry(0.26, 0.31, 2.15, 10), y: 1.46 });
      trimParts.push({ geo: new THREE.CylinderGeometry(0.42, 0.28, 0.22, 10), y: 2.62 });
      trimParts.push({ geo: new THREE.BoxGeometry(0.82, 0.14, 0.82), y: 2.78 });
      emisParts.push({ geo: new THREE.SphereGeometry(0.18, 8, 6), y: 2.98 });
    } else if (key === 'timber_fence') {
      // Fortified timber redoubt fence + brazier stake
      for (const px of [-0.88, -0.3, 0.3, 0.88]) {
        bodyParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), x: px, y: 0.675 });
        trimParts.push({ geo: new THREE.ConeGeometry(0.09, 0.28, 5), x: px, y: 1.46 });
      }
      bodyParts.push({ geo: new THREE.BoxGeometry(2.0, 0.14, 0.1), y: 0.52 });
      bodyParts.push({ geo: new THREE.BoxGeometry(2.0, 0.14, 0.1), y: 1.02 });
      trimParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.12, 0.18, 6), x: 0.88, y: 1.62 });
      emisParts.push({ geo: new THREE.OctahedronGeometry(0.13, 0), x: 0.88, y: 1.8 });
    } else {
      // wildflower_rock
      bodyParts.push({ geo: new THREE.DodecahedronGeometry(0.68, 0), y: 0.42, sx: 1.2, sy: 0.72, sz: 0.95 });
      bodyParts.push({ geo: new THREE.DodecahedronGeometry(0.44, 0), x: 0.34, y: 0.76, z: -0.1, sy: 0.78 });
      bodyParts.push({ geo: new THREE.DodecahedronGeometry(0.3, 0), x: -0.44, y: 0.26, z: 0.32, sy: 0.66 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 0.58 + (i % 2) * 0.18;
        trimParts.push({ geo: new THREE.CylinderGeometry(0.02, 0.03, 0.42, 4), x: Math.cos(a) * r, y: 0.21, z: Math.sin(a) * r });
        emisParts.push({ geo: new THREE.OctahedronGeometry(0.09, 0), x: Math.cos(a) * r, y: 0.46, z: Math.sin(a) * r });
      }
    }

    const res = {
      bodyGeo: mergePartGeos(bodyParts),
      trimGeo: trimParts.length ? mergePartGeos(trimParts) : null,
      emisGeo: emisParts.length ? mergePartGeos(emisParts) : null,
    };
    _landmarkGeoCache[key] = res;
    return res;
  }

  function getRockGeo() {
    if (_rockGeoCache) return _rockGeoCache;
    _rockGeoCache = mergePartGeos([
      { geo: new THREE.DodecahedronGeometry(0.55, 0), y: 0.32, sx: 1.18, sy: 0.72, sz: 0.94 },
      { geo: new THREE.DodecahedronGeometry(0.32, 0), x: 0.34, y: 0.2, z: 0.18, sx: 1.0, sy: 0.64, sz: 0.85, ry: 0.8 },
    ]);
    return _rockGeoCache;
  }

  // --- Water Mesh Builders ---
  function buildPondMesh(w) {
    ensureMaterials();
    const rx = Math.max(0.4, Number(w.rx !== undefined ? w.rx : w.radius) || 2.2);
    const rz = Math.max(0.4, Number(w.rz !== undefined ? w.rz : w.radius) || rx);
    const wy = Number(w.waterY !== undefined ? w.waterY : -0.15);

    const geo = new THREE.CircleGeometry(1, 28);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, _waterMat);
    mesh.position.set(w.x, wy, w.z);
    mesh.scale.set(rx, 1, rz);
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    tagMesh(mesh, 'water', 'water');
    mesh.userData.waterId = w.id;
    mesh.userData.waterType = 'pond';
    return mesh;
  }

  function buildRiverMesh(w) {
    ensureMaterials();
    const pts = w._sampled && w._sampled.length >= 2 ? w._sampled : sampleRiverPoints(w.points, 4);
    if (pts.length < 2) return null;
    const halfW = Math.max(0.4, (Number(w.width) || 2.2) * 0.5);
    const wy = Number(w.waterY !== undefined ? w.waterY : -0.15);

    const pos = [];
    const nrm = [];
    const uv = [];
    const idx = [];
    let arc = 0;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      if (i > 0) arc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const tx = next[0] - prev[0];
      const tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const bankFade = (i === 0 || i === pts.length - 1) ? 0.72 : 1.0;
      const hw = halfW * bankFade;

      pos.push(p[0] - nx * hw, wy, p[1] - nz * hw);
      pos.push(p[0] + nx * hw, wy, p[1] + nz * hw);
      nrm.push(0, 1, 0, 0, 1, 0);
      uv.push(0, arc * 0.25, 1, arc * 0.25);

      if (i < pts.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, _waterMat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    tagMesh(mesh, 'water', 'water');
    mesh.userData.waterId = w.id;
    mesh.userData.waterType = 'river';
    return mesh;
  }

  // --- Procedural Bridge Builders (timber, stone_arch, iron_truss, neon_grid) ---
  function buildBridgeMesh(b, styleOverride) {
    ensureMaterials();
    const rawStyle = styleOverride || b.style || 'timber';
    const style = BRIDGE_STYLES.includes(rawStyle) ? rawStyle : 'timber';
    const len = Math.max(3.2, Number(b.length) || 5.4);
    const width = Math.max(2.2, Number(b.width) || 3.1);
    const hw = width * 0.5;
    const hl = len * 0.5;
    const deckH = 0.22;
    const pillarDepth = 2.8;

    const grp = new THREE.Group();
    grp.position.set(b.x, b.y || 0, b.z);
    grp.rotation.y = Number(b.yaw) || 0;
    grp.userData.bridgeId = b.id || 'stream_bridge';
    grp.userData.bridgeStyle = style;
    grp.userData.envRole = style === 'timber' ? 'wood' : 'stone';
    grp.userData.styleRole = 'bridge';

    if (style === 'timber') {
      addBox(grp, 0.24, 0.28, len + 0.4, -hw + 0.34, -0.22, 0, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');
      addBox(grp, 0.24, 0.28, len + 0.4, hw - 0.34, -0.22, 0, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');
      addBox(grp, 0.22, 0.24, len + 0.3, 0, -0.24, 0, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');

      const plankStep = 0.42;
      const nPlanks = Math.max(6, Math.round(len / plankStep));
      for (let i = 0; i < nPlanks; i++) {
        const z = -hl + ((i + 0.5) / nPlanks) * len;
        const mat = (i % 3 === 0) ? _woodDarkMat : _woodMat;
        addBox(grp, width + 0.14, deckH * 0.65, plankStep * 0.84, 0, -0.02 + (i % 2) * 0.015, z, mat, 'wood', 0, 0, 0, 'bridge');
      }

      addBox(grp, 0.18, 0.18, len + 0.1, -hw - 0.02, 0.09, 0, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');
      addBox(grp, 0.18, 0.18, len + 0.1, hw + 0.02, 0.09, 0, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');

      const nPosts = Math.max(3, Math.round(len / 1.8) + 1);
      for (let i = 0; i < nPosts; i++) {
        const z = -hl + (i / (nPosts - 1)) * len;
        for (const side of [-1, 1]) {
          const sx = side * (hw + 0.02);
          addBox(grp, 0.18, 1.05, 0.18, sx, 0.52, z, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');
          addCyl(grp, 0.16, 0.18, pillarDepth, 8, sx * 0.9, -pillarDepth * 0.5 - 0.1, z, _woodDarkMat, 'wood', 'bridge');
        }
        addBox(grp, width + 0.15, 0.2, 0.2, 0, -0.58, z, _woodDarkMat, 'wood', 0, 0, 0, 'bridge');
      }
      for (const side of [-1, 1]) {
        const sx = side * (hw + 0.02);
        addBox(grp, 0.14, 0.14, len + 0.25, sx, 0.96, 0, _woodMat, 'wood', 0, 0, 0, 'bridge');
        addBox(grp, 0.1, 0.1, len + 0.15, sx, 0.52, 0, _woodMat, 'wood', 0, 0, 0, 'bridge');
      }
    } else if (style === 'stone_arch') {
      const segs = 7;
      const segLen = len / segs;
      for (let i = 0; i < segs; i++) {
        const u = (i + 0.5) / segs - 0.5;
        const z = u * len;
        const crown = Math.cos(u * Math.PI) * 0.22;
        const pitch = Math.sin(u * Math.PI) * 0.1;
        addBox(grp, width + 0.2, deckH + 0.14, segLen + 0.08, 0, crown - 0.12, z, _stoneMat, 'stone', pitch, 0, 0, 'bridge');
        for (const side of [-1, 1]) {
          addBox(grp, 0.34, 0.68, segLen + 0.08, side * (hw + 0.1), crown + 0.30, z, _stoneMat, 'stone', pitch, 0, 0, 'bridge');
          if (i % 2 === 0) {
            addBox(grp, 0.44, 0.18, segLen * 0.62, side * (hw + 0.1), crown + 0.70, z, _stoneDarkMat, 'stone', 0, 0, 0, 'bridge');
          }
        }
        const archY = crown - 0.75 + Math.cos(u * Math.PI) * 0.52;
        addBox(grp, width + 0.04, 0.42, segLen * 0.92, 0, archY, z, _stoneDarkMat, 'stone', pitch * 1.5, 0, 0, 'bridge');
      }
      for (const end of [-1, 1]) {
        const ez = end * (hl - 0.28);
        addBox(grp, width + 0.78, pillarDepth, 0.92, 0, -pillarDepth * 0.5 + 0.05, ez, _stoneDarkMat, 'stone', 0, 0, 0, 'bridge');
        for (const side of [-1, 1]) {
          addBox(grp, 0.54, 1.12, 0.54, side * (hw + 0.16), 0.54, end * hl, _stoneDarkMat, 'stone', 0, 0, 0, 'bridge');
          addBox(grp, 0.62, 0.18, 0.62, side * (hw + 0.16), 1.16, end * hl, _stoneMat, 'stone', 0, 0, 0, 'bridge');
        }
      }
    } else if (style === 'neon_grid') {
      // Cyber-synth glowing grid truss bridge
      addBox(grp, width + 0.16, deckH * 0.75, len + 0.2, 0, -0.08, 0, _neonDeckMat, 'stone', 0, 0, 0, 'bridge');
      const nRibs = Math.max(5, Math.round(len / 0.85));
      for (let i = 0; i <= nRibs; i++) {
        const z = -hl + (i / nRibs) * len;
        addBox(grp, width + 0.22, 0.04, 0.08, 0, 0.02, z, _neonGlowMat, 'emissive', 0, 0, 0, 'emissive_light');
      }
      for (const side of [-1, 1]) {
        const sx = side * (hw + 0.14);
        addBox(grp, 0.14, 0.22, len + 0.3, sx, 0.08, 0, _neonDeckMat, 'stone', 0, 0, 0, 'bridge');
        addBox(grp, 0.08, 0.08, len + 0.35, sx, 0.96, 0, _neonGlowMat, 'emissive', 0, 0, 0, 'emissive_light');
        addBox(grp, 0.06, 0.06, len + 0.3, sx, 0.52, 0, _neonGlowMat, 'emissive', 0, 0, 0, 'emissive_light');
      }
      const nGates = Math.max(3, Math.round(len / 1.8));
      for (let i = 0; i <= nGates; i++) {
        const z = -hl + (i / nGates) * len;
        for (const side of [-1, 1]) {
          const sx = side * (hw + 0.14);
          addBox(grp, 0.16, 1.35, 0.16, sx, 0.68, z, _neonDeckMat, 'stone', 0, 0, 0, 'bridge');
          addBox(grp, 0.28, pillarDepth, 0.28, sx * 0.9, -pillarDepth * 0.5 - 0.1, z, _neonDeckMat, 'stone', 0, 0, 0, 'bridge');
          addBox(grp, 0.06, pillarDepth * 0.7, 0.06, sx * 0.9, -pillarDepth * 0.4, z, _neonGlowMat, 'emissive', 0, 0, 0, 'emissive_light');
        }
        if (i === 0 || i === nGates || i % 2 === 0) {
          addBox(grp, width + 0.38, 0.1, 0.1, 0, 1.38, z, _neonGlowMat, 'emissive', 0, 0, 0, 'emissive_light');
        }
      }
    } else {
      // iron_truss
      addBox(grp, width + 0.12, deckH, len + 0.2, 0, -0.06, 0, _stoneMat, 'stone', 0, 0, 0, 'bridge');
      for (const side of [-1, 1]) {
        addBox(grp, 0.2, 0.26, len + 0.3, side * (hw + 0.08), 0.04, 0, _ironDarkMat, 'stone', 0, 0, 0, 'bridge');
      }
      const nBays = Math.max(3, Math.round(len / 1.55));
      const bayLen = len / nBays;
      const trussH = 1.45;
      for (let i = 0; i <= nBays; i++) {
        const z = -hl + i * bayLen;
        for (const side of [-1, 1]) {
          const sx = side * (hw + 0.12);
          addBox(grp, 0.15, trussH, 0.15, sx, trussH * 0.5, z, _ironMat, 'stone', 0, 0, 0, 'bridge');
        }
        if (i === 0 || i === nBays || i % 2 === 0) {
          addBox(grp, width + 0.38, 0.14, 0.14, 0, trussH, z, _ironDarkMat, 'stone', 0, 0, 0, 'bridge');
        }
      }
      for (const side of [-1, 1]) {
        const sx = side * (hw + 0.12);
        addBox(grp, 0.18, 0.18, len + 0.3, sx, trussH, 0, _ironDarkMat, 'stone', 0, 0, 0, 'bridge');
        addBox(grp, 0.16, 0.16, len + 0.3, sx, -0.2, 0, _ironDarkMat, 'stone', 0, 0, 0, 'bridge');
        const diagLen = Math.hypot(bayLen, trussH);
        const tilt = Math.atan2(bayLen, trussH);
        for (let i = 0; i < nBays; i++) {
          const cz = -hl + (i + 0.5) * bayLen;
          const dir = (i % 2 === 0) ? 1 : -1;
          addBox(grp, 0.09, diagLen, 0.1, sx, trussH * 0.5, cz, _ironMat, 'stone', dir * tilt, 0, 0, 'bridge');
        }
      }
      for (const end of [-1, 1]) {
        const ez = end * (hl - 0.3);
        for (const side of [-1, 1]) {
          addBox(grp, 0.5, pillarDepth, 0.56, side * (hw - 0.1), -pillarDepth * 0.5 - 0.12, ez, _ironDarkMat, 'stone', 0, 0, 0, 'bridge');
        }
        addBox(grp, width + 0.3, 0.36, 0.64, 0, -0.45, ez, _ironDarkMat, 'stone', 0, 0, 0, 'bridge');
      }
    }

    return grp;
  }

  function _tintBridgeMaterials(styleObj) {
    ensureMaterials();
    const wp = styleObj && styleObj.worldProfile ? styleObj.worldProfile : null;
    const arch = wp && wp.architecture ? wp.architecture : null;
    const opts = window.__cwArtStyleOptions || {};
    const mode = opts.shadingOverride && opts.shadingOverride !== 'auto' ? opts.shadingOverride : ((wp && wp.shadingMode) || 'pbr');
    const flat = mode === 'flat' || mode === 'toon';
    const wire = mode === 'wireframe';

    const mats = [_woodMat, _woodDarkMat, _stoneMat, _stoneDarkMat, _ironMat, _ironDarkMat, _neonDeckMat, _neonGlowMat];
    for (const m of mats) {
      if (!m) continue;
      if (m.wireframe !== wire) m.wireframe = wire;
      if (m.flatShading !== flat) { m.flatShading = flat; m.needsUpdate = true; }
    }
    if (arch) {
      _stoneMat.color.setHex(arch.wallColor || 0x8c8e94);
      _stoneDarkMat.color.setHex(arch.cliffColor || 0x5b5e66);
      _ironMat.color.setHex(arch.trimColor || 0x5f6875);
      _neonGlowMat.emissive.setHex(arch.emissiveColor || 0xb97dff);
    }
  }

  // --- Rebuild Instanced Scenery (Trees, Landmarks, Rocks) for Active Art Style ---
  function rebuildScenery(B, styleObjArg) {
    if (!B || !B.group) return null;
    const styleObj = styleObjArg || getActiveStyleObj();
    const wp = (styleObj && styleObj.worldProfile) || {};
    const treeStyle = wp.treeStyle || 'charred_pine';
    const landmarkStyle = wp.landmarkStyle || 'obsidian_spire';
    const tc = wp.treeColors || { trunk: 0x3a2c22, foliage: 0x3b583e, foliageAlt: 0x527a4d, accent: 0xe8b04a };
    const lc = wp.landmarkColors || { base: 0x484b54, body: 0x343844, trim: 0x9296a4, emissive: 0xe8b04a };
    const arch = wp.architecture || { cliffColor: 0x525660, wallColor: 0x747882 };
    const opts = window.__cwArtStyleOptions || {};
    const mode = opts.shadingOverride && opts.shadingOverride !== 'auto' ? opts.shadingOverride : (wp.shadingMode || 'pbr');
    const flat = mode === 'flat' || mode === 'toon';
    const wire = mode === 'wireframe';

    // Dispose old scenery group cleanly
    if (B.sceneryGroup) {
      B.sceneryGroup.traverse(o => {
        if (o.material && typeof o.material.dispose === 'function') o.material.dispose();
        if (o.dispose && typeof o.dispose === 'function') o.dispose();
      });
      if (B.sceneryGroup.parent) B.sceneryGroup.parent.remove(B.sceneryGroup);
      B.sceneryGroup = null;
    }

    const lvl = B.levelDef || getActiveLevelDef();
    const env = ensureEnv(lvl);
    const legacy = B.legacyProps || { trees: [], landmarks: [], rocks: [] };

    const trees = [];
    const landmarks = [];
    const rocks = [];

    for (const t of (legacy.trees || [])) trees.push(t);
    for (const l of (legacy.landmarks || [])) landmarks.push(l);
    for (const r of (legacy.rocks || [])) rocks.push(r);

    for (const p of (env.props || [])) {
      if (!p) continue;
      if (p.kind === 'landmark') landmarks.push(p);
      else if (p.kind === 'rock') rocks.push(p);
      else trees.push(p);
    }

    const grp = new THREE.Group();
    grp.name = 'cw-scenery';
    grp.userData.treeStyle = treeStyle;
    grp.userData.landmarkStyle = landmarkStyle;

    const mkMat = (hex, rough, metal, emisHex, emisInt) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: mode === 'toon' ? 0.92 : rough,
        metalness: mode === 'toon' ? 0.08 : metal,
        flatShading: flat,
        wireframe: wire,
      });
      if (emisHex !== undefined && emisInt > 0) {
        m.emissive = new THREE.Color(emisHex);
        m.emissiveIntensity = emisInt;
      }
      return m;
    };

    const sampleY = (p) => {
      if (typeof B.heightAt === 'function') return B.heightAt(p.x, p.z);
      return p.y || 0;
    };

    const buildInstancedLayer = (geo, mat, items, envRole, styleRole, colorBaseHex, colorAltHex) => {
      if (!geo || !items.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      im.castShadow = styleRole !== 'emissive_light';
      im.receiveShadow = true;
      im.frustumCulled = false;
      tagMesh(im, envRole, styleRole);
      const baseC = new THREE.Color(colorBaseHex !== undefined ? colorBaseHex : 0xffffff);
      const altC = new THREE.Color(colorAltHex !== undefined ? colorAltHex : (colorBaseHex !== undefined ? colorBaseHex : 0xffffff));

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const s = Number(it.scale) || 1.0;
        const y = sampleY(it) - 0.06;
        _dummy.position.set(it.x, y, it.z);
        _dummy.rotation.set(it.rx || 0, it.ry || ((i * 2.39996) % (Math.PI * 2)), it.rz || 0);
        _dummy.scale.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || 1));
        _dummy.updateMatrix();
        im.setMatrixAt(i, _dummy.matrix);

        if (im.setColorAt) {
          const hash = Math.abs(Math.sin(it.x * 12.9898 + it.z * 78.233 + i * 3.17)) % 1;
          _tmpCol.copy(baseC).lerp(altC, hash * 0.65);
          const shade = 0.86 + hash * 0.28;
          _tmpCol.multiplyScalar(shade);
          im.setColorAt(i, _tmpCol);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      if (typeof im.computeBoundingSphere === 'function') im.computeBoundingSphere();
      grp.add(im);
      return im;
    };

    // 1. Instanced Trees (trunk + foliage + optional accent/snow/ember layer)
    if (trees.length) {
      const tGeo = getTreeStyleGeos(treeStyle);
      buildInstancedLayer(tGeo.trunkGeo, mkMat(0xffffff, 0.9, 0.04), trees, 'trunk', 'trunk', tc.trunk, tc.trunk);
      const isNeonFoliage = treeStyle === 'neon_palm';
      buildInstancedLayer(
        tGeo.foliageGeo,
        mkMat(0xffffff, isNeonFoliage ? 0.35 : 0.82, isNeonFoliage ? 0.3 : 0.04, isNeonFoliage ? tc.foliage : undefined, isNeonFoliage ? 0.6 : 0),
        trees,
        'foliage',
        'foliage',
        tc.foliage,
        tc.foliageAlt
      );
      if (tGeo.accentGeo) {
        const emInt = tGeo.emissiveAccent ? 1.1 : 0;
        buildInstancedLayer(
          tGeo.accentGeo,
          mkMat(0xffffff, tGeo.emissiveAccent ? 0.3 : 0.72, tGeo.emissiveAccent ? 0.2 : 0.05, tGeo.emissiveAccent ? tc.accent : undefined, emInt),
          trees,
          tGeo.emissiveAccent ? 'emissive' : 'foliage',
          tGeo.emissiveAccent ? 'emissive_light' : 'foliage',
          tGeo.emissiveAccent ? tc.accent : tc.foliageAlt,
          tc.accent
        );
      }
    }

    // 2. Instanced Landmarks (body + trim + emissive beacon/rune layer)
    if (landmarks.length) {
      const lGeo = getLandmarkStyleGeos(landmarkStyle);
      const metalTrim = arch.trimMetalness !== undefined ? arch.trimMetalness : 0.45;
      buildInstancedLayer(lGeo.bodyGeo, mkMat(0xffffff, 0.76, landmarkStyle === 'neon_monolith' ? 0.5 : 0.14), landmarks, 'landmark', 'landmark', lc.body, lc.base);
      if (lGeo.trimGeo) {
        buildInstancedLayer(lGeo.trimGeo, mkMat(0xffffff, 0.55, metalTrim), landmarks, 'landmark', 'landmark', lc.trim, lc.base);
      }
      if (lGeo.emisGeo) {
        buildInstancedLayer(lGeo.emisGeo, mkMat(0xffffff, 0.25, 0.2, lc.emissive, 1.35), landmarks, 'emissive', 'emissive_light', lc.emissive, lc.emissive);
      }
    }

    // 3. Instanced Rocks
    if (rocks.length) {
      const rGeo = getRockGeo();
      buildInstancedLayer(rGeo, mkMat(0xffffff, 0.92, 0.06), rocks, 'rock', 'rock', arch.cliffColor || 0x565a62, arch.wallColor || 0x767a84);
    }

    B.sceneryGroup = grp;
    B.group.add(grp);
    return grp;
  }

  // --- Rebuild / Sync Water & Bridges Group on Board ---
  function rebuildEnvMeshes(B, lvl, styleObjArg) {
    if (!B || !B.group) return null;
    const env = ensureEnv(lvl || getActiveLevelDef());
    refreshWaterCaches(env);
    const styleObj = styleObjArg || getActiveStyleObj();
    const wp = styleObj && styleObj.worldProfile ? styleObj.worldProfile : null;
    const opts = window.__cwArtStyleOptions || { swapWaterBridges: true };
    const bridgeOverride = (opts.swapWaterBridges !== false && wp && wp.bridgeStyle) ? wp.bridgeStyle : null;

    if (opts.swapWaterBridges !== false && wp && wp.waterStyle) {
      applyWaterStyle(wp.waterStyle, styleObj);
    }
    _tintBridgeMaterials(styleObj);

    if (B.envGroup) {
      B.envGroup.traverse(o => {
        if (o.geometry && typeof o.geometry.dispose === 'function') o.geometry.dispose();
      });
      if (B.envGroup.parent) B.envGroup.parent.remove(B.envGroup);
    }

    const grp = new THREE.Group();
    grp.name = 'cw-environment';

    for (const w of env.water) {
      if (!w) continue;
      if (w.type === 'pond') {
        grp.add(buildPondMesh(w));
      } else if (w.type === 'river') {
        const rm = buildRiverMesh(w);
        if (rm) grp.add(rm);
      }
    }

    // Build base stream crossing bridge (swaps cleanly with Art Style!)
    if (B.streamBridge) {
      grp.add(buildBridgeMesh(B.streamBridge, bridgeOverride || B.streamBridge.style || 'stone_arch'));
    }

    for (const b of env.bridges) {
      if (!b) continue;
      grp.add(buildBridgeMesh(b, bridgeOverride || b.style));
    }

    B.envGroup = grp;
    B.group.add(grp);
    return grp;
  }

  function rebuildBridgesForStyle(B, styleObjArg) {
    if (!B) return null;
    return rebuildEnvMeshes(B, B.levelDef || getActiveLevelDef(), styleObjArg);
  }

  // --- Scatter Era-Matched Trees & Landmarks along Sparse Map Edges ---
  function scatterThemeScenery(opts = {}) {
    const B = (opts && opts.board) || (typeof G !== 'undefined' ? G.B : null);
    const lvl = (B && B.levelDef) || getActiveLevelDef();
    if (!B || !lvl) return { treesAdded: 0, landmarksAdded: 0, totalProps: 0 };
    const env = ensureEnv(lvl);
    const bh = typeof BH !== 'undefined' ? BH : 18;
    const roadHalf = typeof ROAD_HALF !== 'undefined' ? ROAD_HALF : 1.35;
    const wantTrees = Math.max(4, Number(opts.trees) || 18);
    const wantLandmarks = Math.max(2, Number(opts.landmarks) || 8);

    const occupied = [];
    const legacy = B.legacyProps || { trees: [], landmarks: [], rocks: [] };
    for (const p of (legacy.trees || [])) occupied.push([p.x, p.z, 1.55]);
    for (const p of (legacy.landmarks || [])) occupied.push([p.x, p.z, 1.85]);
    for (const p of (env.props || [])) occupied.push([p.x, p.z, p.kind === 'landmark' ? 1.85 : 1.55]);

    const isSpotClear = (x, z, r) => {
      if (Math.abs(x) > bh - 1.1 || Math.abs(z) > bh - 1.1) return false;
      if (B.dRoadAt && B.dRoadAt(x, z) < roadHalf + 1.1 + r) return false;
      if (B.dStrAt && B.dStrAt(x, z) < 1.9 + r) return false;
      if (waterSurfaceAt(x, z, env, 0.9 + r) !== null) return false;
      if (B.ponds) {
        for (const q of B.ponds) {
          if (Math.hypot(x - q.x, z - q.z) < (q.r || 2) + 1.2 + r) return false;
        }
      }
      if (B.pads) {
        for (const p of B.pads) {
          if (Math.hypot(x - p.x, z - p.z) < 2.4 + r) return false;
        }
      }
      // Avoid castle keep & cave mouth
      if (B.gate && Math.hypot(x - B.gate.x, z - B.gate.z) < 6.2 + r) return false;
      if (B.cave && Math.hypot(x - B.cave.x, z - B.cave.z) < 4.5 + r) return false;
      for (const o of occupied) {
        if (Math.hypot(x - o[0], z - o[1]) < o[2] + r) return false;
      }
      return true;
    };

    // Deterministic-friendly pseudo-random seeded by current prop count so repeated clicks keep adding variety
    let seed = (env.props.length * 7919 + 1337 + Date.now()) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    let treesAdded = 0;
    let landmarksAdded = 0;

    // Prefer perimeter/edge bands first so edges feel lush and framed
    const pickEdgePoint = () => {
      const band = rand();
      let x, z;
      if (band < 0.72) {
        // Outer perimeter ring
        const side = Math.floor(rand() * 4);
        const edge = bh - 1.3 - rand() * 4.8;
        const along = (rand() * 2 - 1) * (bh - 1.5);
        if (side === 0) { x = -edge; z = along; }
        else if (side === 1) { x = edge; z = along; }
        else if (side === 2) { x = along; z = edge; }
        else { x = along; z = -edge; }
      } else {
        x = (rand() * 2 - 1) * (bh - 1.6);
        z = (rand() * 2 - 1) * (bh - 1.6);
      }
      return [x, z];
    };

    for (let attempt = 0; attempt < 360 && treesAdded < wantTrees; attempt++) {
      const [x, z] = pickEdgePoint();
      if (!isSpotClear(x, z, 1.1)) continue;
      const entry = {
        id: nextId('prop'),
        kind: 'tree',
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        scale: +(0.88 + rand() * 0.56).toFixed(2),
        ry: +(rand() * Math.PI * 2).toFixed(3),
      };
      env.props.push(entry);
      occupied.push([x, z, 1.55]);
      treesAdded++;
    }

    for (let attempt = 0; attempt < 260 && landmarksAdded < wantLandmarks; attempt++) {
      const [x, z] = pickEdgePoint();
      if (!isSpotClear(x, z, 1.45)) continue;
      const entry = {
        id: nextId('prop'),
        kind: 'landmark',
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        scale: +(0.85 + rand() * 0.42).toFixed(2),
        ry: +(rand() * Math.PI * 2).toFixed(3),
      };
      env.props.push(entry);
      occupied.push([x, z, 1.85]);
      landmarksAdded++;
    }

    rebuildScenery(B, getActiveStyleObj());
    saveToStorage();
    return { treesAdded, landmarksAdded, totalProps: env.props.length };
  }

  // --- Road Water-Crossing Detection & Elevation Clamp ---
  function computeBridgeCrossings(B, env, style) {
    if (!B || !B.n || !env || !Array.isArray(env.water) || !env.water.length) return [];
    refreshWaterCaches(env);
    const step = typeof PATH_STEP !== 'undefined' ? PATH_STEP : 0.3;
    const crossings = [];
    let active = null;

    for (let i = 0; i < B.n; i++) {
      const wy = waterSurfaceAt(B.px[i], B.pz[i], env, 0.55);
      if (wy !== null) {
        if (!active) {
          active = { start: i, end: i, waterY: wy };
        } else {
          active.end = i;
          if (wy > active.waterY) active.waterY = wy;
        }
      } else if (active) {
        crossings.push(active);
        active = null;
      }
    }
    if (active) crossings.push(active);

    const out = [];
    for (const c of crossings) {
      const mid = Math.round((c.start + c.end) * 0.5);
      const length = Math.max(4.0, (c.end - c.start) * step + 2.8);
      const tx = B.tx[mid] || 0;
      const tz = B.tz[mid] || 1;
      const yaw = Math.atan2(tx, tz);
      const baseY = B.basePy ? B.basePy[mid] : B.py[mid];
      const deckY = Math.max(c.waterY + WATER_CLEARANCE, baseY);
      out.push({
        id: nextId('bridge'),
        style: BRIDGE_STYLES.includes(style) ? style : 'timber',
        x: +B.px[mid].toFixed(3),
        z: +B.pz[mid].toFixed(3),
        y: +deckY.toFixed(3),
        length: +length.toFixed(2),
        width: 3.1,
        yaw: +yaw.toFixed(4),
        auto: true,
        s: +(mid * step).toFixed(3),
        waterY: +c.waterY.toFixed(3),
        iStart: c.start,
        iEnd: c.end,
      });
    }
    return out;
  }

  function applyRoadClamps(B, env) {
    if (!B || !B.basePy || !B.py) return;
    const step = typeof PATH_STEP !== 'undefined' ? PATH_STEP : 0.3;
    const n = B.n;
    for (let i = 0; i < n; i++) {
      B.py[i] = B.basePy[i] + getHillOffset(B.px[i], B.pz[i], env);
    }
    const ramps = [];
    if (Array.isArray(env.water) && env.water.length) {
      for (const c of computeBridgeCrossings(B, env, 'timber')) {
        ramps.push({ iStart: c.iStart, iEnd: c.iEnd, deckY: c.y });
      }
    }
    if (Array.isArray(env.bridges)) {
      for (const b of env.bridges) {
        if (!b || b.auto) continue;
        const mid = clamp(Math.round((b.s !== undefined ? b.s : 0) / step), 0, n - 1);
        const halfIdx = Math.max(2, Math.round((b.length || 4.8) * 0.5 / step));
        ramps.push({ iStart: Math.max(0, mid - halfIdx), iEnd: Math.min(n - 1, mid + halfIdx), deckY: Number(b.y) || 0 });
      }
    }
    for (const r of ramps) {
      const s0 = r.iStart * step;
      const s1 = r.iEnd * step;
      for (let i = 0; i < n; i++) {
        const s = i * step;
        let w = 0;
        if (s >= s0 && s <= s1) w = 1;
        else if (s < s0 && s0 - s < RAMP_DIST) {
          const t = 1 - (s0 - s) / RAMP_DIST;
          w = t * t * (3 - 2 * t);
        } else if (s > s1 && s - s1 < RAMP_DIST) {
          const t = 1 - (s - s1) / RAMP_DIST;
          w = t * t * (3 - 2 * t);
        }
        if (w > 0 && B.py[i] < r.deckY) {
          B.py[i] = B.py[i] + (r.deckY - B.py[i]) * w;
        }
      }
    }
  }

  // --- Fast Live Terrain Vertex Displacement (60 FPS Sculpting) ---
  function applyTerrainLive(B, lvl) {
    const board = B || (typeof G !== 'undefined' ? G.B : null);
    const levelDef = lvl || getActiveLevelDef();
    if (!board || !levelDef) return false;
    const env = ensureEnv(levelDef);
    refreshWaterCaches(env);

    if (board.baseHG && board.HG) {
      const NV = board.NV || Math.round(Math.sqrt(board.HG.length));
      const bh = typeof BH !== 'undefined' ? BH : 18;
      const cell = typeof CELL !== 'undefined' ? CELL : 0.5;
      const mir = !!board.mirrored;
      for (let j = 0; j < NV; j++) {
        for (let i = 0; i < NV; i++) {
          const o = j * NV + i;
          const lx = -bh + i * cell;
          const lz = -bh + j * cell;
          const wx = mir ? lz : lx;
          const wz = mir ? lx : lz;
          board.HG[o] = board.baseHG[o] + getCustomOffset(wx, wz, env);
        }
      }
    }

    if (board.pieces) {
      for (const pc of board.pieces) {
        if (pc.kind !== 'chunk' || !pc.mesh || !pc.mesh.geometry) continue;
        const ud = pc.mesh.userData || {};
        const count = ud.cwTerrainVertCount || 0;
        const basePos = ud.cwBaseTerrainPos;
        const attr = pc.mesh.geometry.attributes && pc.mesh.geometry.attributes.position;
        if (!count || !basePos || !attr) continue;
        const arr = attr.array;
        for (let v = 0; v < count; v++) {
          const o = v * 3;
          const wx = basePos[o] + pc.cx;
          const wz = basePos[o + 2] + pc.cz;
          arr[o + 1] = basePos[o + 1] + getCustomOffset(wx, wz, env);
        }
        attr.needsUpdate = true;
        if (typeof pc.mesh.geometry.computeVertexNormals === 'function') {
          pc.mesh.geometry.computeVertexNormals();
        }
      }
    }

    applyRoadClamps(board, env);
    syncRoadMeshVertices(board);

    if (board.pads) {
      for (let i = 0; i < board.pads.length; i++) {
        const p = board.pads[i];
        const newY0 = board.heightAt ? board.heightAt(p.x, p.z) : (p.y0 || 0);
        const oldY0 = p.y0 || 0;
        p.y0 = newY0;
        p.y = newY0 + 0.29;
        if (board.padMeshes && board.padMeshes[i]) {
          board.padMeshes[i].position.y += (newY0 - oldY0);
        }
        if (p.tower) {
          const tw = p.tower;
          tw.y = p.y;
          if (tw.group) tw.group.position.y = p.y;
          if (tw.em) tw.em.y = p.y + 3;
        }
      }
    }

    if (typeof TrapSystem !== 'undefined' && typeof TrapSystem.syncHeights === 'function') {
      TrapSystem.syncHeights();
    }

    rebuildEnvMeshes(board, levelDef);
    rebuildScenery(board, getActiveStyleObj());
    saveToStorage();
    return true;
  }

  function syncRoadMeshVertices(board) {
    if (!board || !board.pathMeshes || !board.pathMeshes.length) return;
    for (const rm of board.pathMeshes) {
      const attr = rm.geometry && rm.geometry.attributes && rm.geometry.attributes.position;
      const ud = rm.userData || {};
      const baseY = ud.cwBaseRoadY;
      const roadIdx = ud.cwRoadIdx;
      if (!attr || !baseY || !roadIdx) continue;
      const arr = attr.array;
      for (let v = 0; v < roadIdx.length; v++) {
        const ri = roadIdx[v];
        const basePy = board.basePy ? board.basePy[ri] : 0;
        const dy = board.py[ri] - basePy;
        arr[v * 3 + 1] = baseY[v] + dy;
      }
      attr.needsUpdate = true;
      if (typeof rm.geometry.computeVertexNormals === 'function') {
        rm.geometry.computeVertexNormals();
      }
    }
  }

  // --- Called inside finalizeBoard() ---
  function applyEnvironment(B, lvl) {
    const levelDef = lvl || getActiveLevelDef();
    if (!B) return;
    if (levelDef) {
      const env = ensureEnv(levelDef);
      refreshWaterCaches(env);
      applyRoadClamps(B, env);
      syncRoadMeshVertices(B);
    }
    const styleObj = getActiveStyleObj();
    rebuildEnvMeshes(B, levelDef, styleObj);
    rebuildScenery(B, styleObj);
    if (typeof applyArtStyleWorld === 'function' && styleObj) {
      applyArtStyleWorld(styleObj, { board: B });
    }
  }

  // --- Public Authoring / Level Designer Actions ---
  function sculptHill(x, z, radius = 3.2, strength = 0.65) {
    const lvl = getActiveLevelDef();
    if (!lvl) return null;
    const env = ensureEnv(lvl);
    let merged = null;
    for (let i = env.hills.length - 1; i >= 0; i--) {
      const h = env.hills[i];
      if (Math.hypot(h.x - x, h.z - z) < Math.max(0.8, radius * 0.28) && Math.abs(h.radius - radius) < 1.2) {
        h.height = Math.max(-4.5, Math.min(6.5, +(h.height + strength).toFixed(3)));
        merged = h;
        break;
      }
    }
    if (!merged) {
      merged = {
        id: nextId('hill'),
        x: +Number(x).toFixed(3),
        z: +Number(z).toFixed(3),
        radius: +Math.max(0.8, Math.min(14, Number(radius) || 3.2)).toFixed(2),
        height: +Math.max(-4.5, Math.min(6.5, Number(strength) || 0.65)).toFixed(3),
      };
      env.hills.push(merged);
    }
    applyTerrainLive(G.B, lvl);
    return merged;
  }

  function flattenTerrain() {
    const lvl = getActiveLevelDef();
    if (!lvl) return false;
    const env = ensureEnv(lvl);
    env.hills.length = 0;
    applyTerrainLive(G.B, lvl);
    return true;
  }

  function addPond(x, z, opts = {}) {
    const lvl = getActiveLevelDef();
    if (!lvl) return null;
    const env = ensureEnv(lvl);
    const rx = Math.max(0.8, Number(opts.rx !== undefined ? opts.rx : opts.radius) || 2.6);
    const rz = Math.max(0.8, Number(opts.rz !== undefined ? opts.rz : rx * 0.85));
    const groundY = (G.B && G.B.baseHG) ? getTerrainHeight(x, z) : 0;
    const pond = {
      id: nextId('pond'),
      type: 'pond',
      x: +Number(x).toFixed(3),
      z: +Number(z).toFixed(3),
      rx: +rx.toFixed(2),
      rz: +rz.toFixed(2),
      radius: +Math.max(rx, rz).toFixed(2),
      waterY: +(opts.waterY !== undefined ? Number(opts.waterY) : groundY - 0.14).toFixed(3),
      depth: +Math.max(0.25, Number(opts.depth) || 0.68).toFixed(2),
    };
    env.water.push(pond);
    applyTerrainLive(G.B, lvl);
    return pond;
  }

  function addRiver(points, opts = {}) {
    if (!Array.isArray(points) || points.length < 2) return null;
    const lvl = getActiveLevelDef();
    if (!lvl) return null;
    const env = ensureEnv(lvl);
    const cleanPts = points.map(p => [+Number(p[0]).toFixed(3), +Number(p[1]).toFixed(3)]);
    let avgY = 0;
    if (G.B && typeof G.B.heightAt === 'function') {
      for (const p of cleanPts) avgY += G.B.heightAt(p[0], p[1]);
      avgY /= cleanPts.length;
    }
    const river = {
      id: nextId('river'),
      type: 'river',
      points: cleanPts,
      width: +Math.max(1.0, Number(opts.width) || 2.4).toFixed(2),
      waterY: +(opts.waterY !== undefined ? Number(opts.waterY) : avgY - 0.16).toFixed(3),
      depth: +Math.max(0.25, Number(opts.depth) || 0.72).toFixed(2),
    };
    env.water.push(river);
    applyTerrainLive(G.B, lvl);
    return river;
  }

  function clearWater() {
    const lvl = getActiveLevelDef();
    if (!lvl) return false;
    const env = ensureEnv(lvl);
    env.water.length = 0;
    env.bridges = env.bridges.filter(b => !b.auto);
    applyTerrainLive(G.B, lvl);
    return true;
  }

  function autoPlaceBridges(lvlArg, BArg, style = 'timber') {
    const lvl = lvlArg || getActiveLevelDef();
    const B = BArg || (typeof G !== 'undefined' ? G.B : null);
    if (!lvl || !B) return [];
    const env = ensureEnv(lvl);
    const useStyle = BRIDGE_STYLES.includes(style) ? style : 'timber';
    const found = computeBridgeCrossings(B, env, useStyle);
    env.bridges = env.bridges.filter(b => !b.auto).concat(found);
    applyTerrainLive(B, lvl);
    return found;
  }

  function addManualBridge(x, z, style = 'timber', opts = {}) {
    const lvl = getActiveLevelDef();
    const B = typeof G !== 'undefined' ? G.B : null;
    if (!lvl) return null;
    const env = ensureEnv(lvl);
    const useStyle = BRIDGE_STYLES.includes(style) ? style : 'timber';
    const step = typeof PATH_STEP !== 'undefined' ? PATH_STEP : 0.3;
    let bx = Number(x), bz = Number(z), yaw = Number(opts.yaw) || 0, s = 0;
    let by = Number(opts.y !== undefined ? opts.y : getTerrainHeight(bx, bz) + 0.2);

    if (B && B.n) {
      let bestI = 0, bestD2 = 1e18;
      for (let i = 0; i < B.n; i++) {
        const d2 = (B.px[i] - bx) * (B.px[i] - bx) + (B.pz[i] - bz) * (B.pz[i] - bz);
        if (d2 < bestD2) { bestD2 = d2; bestI = i; }
      }
      if (bestD2 < 16) {
        bx = B.px[bestI];
        bz = B.pz[bestI];
        s = bestI * step;
        yaw = Math.atan2(B.tx[bestI] || 0, B.tz[bestI] || 1);
        const wy = waterSurfaceAt(bx, bz, env, 0.8);
        by = Math.max(B.py[bestI] || 0, wy !== null ? wy + WATER_CLEARANCE : -99);
      }
    }

    const bridge = {
      id: nextId('bridge'),
      style: useStyle,
      x: +bx.toFixed(3),
      z: +bz.toFixed(3),
      y: +by.toFixed(3),
      length: +Math.max(3.4, Number(opts.length) || 5.2).toFixed(2),
      width: +Math.max(2.4, Number(opts.width) || 3.1).toFixed(2),
      yaw: +yaw.toFixed(4),
      auto: false,
      s: +s.toFixed(3),
    };
    env.bridges.push(bridge);
    applyTerrainLive(B, lvl);
    return bridge;
  }

  function clearBridges() {
    const lvl = getActiveLevelDef();
    if (!lvl) return false;
    const env = ensureEnv(lvl);
    env.bridges.length = 0;
    applyTerrainLive(G.B, lvl);
    return true;
  }

  function exportEnvironmentJSON(lvlArg) {
    const lvl = lvlArg || getActiveLevelDef();
    if (!lvl) return '{}';
    ensureEnv(lvl);
    return JSON.stringify(lvl, null, 2);
  }

  function importEnvironmentJSON(jsonOrObj) {
    const data = typeof jsonOrObj === 'string' ? JSON.parse(jsonOrObj) : jsonOrObj;
    if (!data || typeof data !== 'object') throw new Error('Invalid level JSON');
    const lvl = getActiveLevelDef();
    if (!lvl) return null;
    if (data.environment && typeof data.environment === 'object') {
      lvl.environment = {
        hills: Array.isArray(data.environment.hills) ? data.environment.hills : [],
        water: Array.isArray(data.environment.water) ? data.environment.water : [],
        bridges: Array.isArray(data.environment.bridges) ? data.environment.bridges : [],
        props: Array.isArray(data.environment.props) ? data.environment.props : [],
      };
    } else if (data.levels && lvl.id && data.levels[lvl.id] && data.levels[lvl.id].environment) {
      lvl.environment = data.levels[lvl.id].environment;
      ensureEnv(lvl);
    }
    applyTerrainLive(G.B, lvl);
    return lvl.environment;
  }

  // --- Per-Frame Animation Update ---
  function update(dt) {
    _time += dt;
    const activeTex = _waterTexCache[_activeWaterStyle];
    if (activeTex && _waterFlowMul > 0) {
      activeTex.offset.x = (_time * 0.045 * _waterFlowMul) % 1;
      activeTex.offset.y = (_time * 0.11 * _waterFlowMul) % 1;
    }
    if (_waterMat) {
      const pulse = _activeWaterStyle === 'frozen_ice' ? 0.01 : 0.04;
      _waterMat.opacity = Math.min(0.98, _waterBaseOpacity + Math.sin(_time * 1.9) * pulse);
      _waterMat.emissiveIntensity = _waterBaseEmissive + Math.sin(_time * 1.4 + 0.7) * 0.08;
    }
    if (_neonGlowMat) {
      _neonGlowMat.emissiveIntensity = 1.25 + Math.sin(_time * 2.6) * 0.25;
    }
  }

  return {
    BRIDGE_STYLES,
    WATER_STYLES,
    TREE_STYLES,
    LANDMARK_STYLES,
    ensureEnv,
    getCurrentEnv,
    getHillOffset,
    getWaterDepression,
    getCustomOffset,
    getTerrainHeight,
    waterSurfaceAt,
    applyWaterStyle,
    getTreeStyleGeos,
    getLandmarkStyleGeos,
    rebuildScenery,
    rebuildBridgesForStyle,
    scatterThemeScenery,
    applyEnvironment,
    applyTerrainLive,
    rebuildEnvMeshes,
    sculptHill,
    flattenTerrain,
    addPond,
    addRiver,
    clearWater,
    autoPlaceBridges,
    addManualBridge,
    clearBridges,
    saveToStorage,
    loadFromStorage,
    exportEnvironmentJSON,
    importEnvironmentJSON,
    update,
  };
})();

window.EnvironmentSystem = EnvironmentSystem;
function getTerrainHeight(x, z) {
  return EnvironmentSystem.getTerrainHeight(x, z);
}
window.getTerrainHeight = getTerrainHeight;
