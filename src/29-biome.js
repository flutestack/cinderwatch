
const COL0 = Object.assign({}, COL);
const BIOME = { start: 0 };

function biomeList() {
  const reg = (typeof REGISTRIES !== 'undefined' && REGISTRIES.biomes) ? REGISTRIES.biomes : null;
  if (!reg) return [];
  const order = typeof BIOME_ORDER !== 'undefined' ? BIOME_ORDER : [];
  const seen = new Set(), out = [];
  for (const k of order) if (reg[k]) { out.push(reg[k]); seen.add(k); }
  for (const k in reg) if (!seen.has(k) && reg[k]) out.push(reg[k]);
  return out;
}
function biomeFor(index) {
  const list = biomeList();
  return list[((BIOME.start + index) % list.length + list.length) % list.length];
}
function applyBiomePalette(b) {
  Object.assign(COL, COL0);
  if (!b || !b.col) return;
  for (const k in b.col) {
    const v = b.col[k];
    COL[k] = Array.isArray(v) ? [v[0], v[1], v[2]] : C(v);
  }
}

const LOOK = { cur: null, to: null, bio: null };
function lookOf(b) {
  const wx = b.weather || b.wx;
  const cc = v => Array.isArray(v) ? [v[0], v[1], v[2]] : C(v);
  return {
    hs: cc(b.hemi[0]), hg: cc(b.hemi[1]), hi: [b.hemi[2]],
    mc: cc(b.moon[0]), mi: [b.moon[1]],
    fc: cc(b.fill[0]), fi: [b.fill[1]],
    clear: b.clear.slice(), mAmb: b.mistAmb.slice(), mist: b.mist.slice(),
    sky: b.sky.slice(), lift: b.lift.slice(), grade: [b.sat, b.expo],
    amb: b.sprAmb.slice(), wamb: wx.amb.slice(),
  };
}
const _lc = new THREE.Color();
function applyLook(L) {
  LT.hemi.color.setRGB(L.hs[0], L.hs[1], L.hs[2]); LT.hemi.groundColor.setRGB(L.hg[0], L.hg[1], L.hg[2]); LT.hemi.intensity = L.hi[0];
  LT.moon.color.setRGB(L.mc[0], L.mc[1], L.mc[2]); LT.moon.intensity = L.mi[0]; LT.fill.color.setRGB(L.fc[0], L.fc[1], L.fc[2]); LT.fill.intensity = L.fi[0];
  R.renderer.setClearColor(_lc.setRGB(L.clear[0], L.clear[1], L.clear[2]), 1);
  const a = R.mats.atmo.uniforms, c = R.mats.comp.uniforms;
  a.uMistAmb.value.set(L.mAmb[0], L.mAmb[1], L.mAmb[2]); a.uMist.value.set(L.mist[0], L.mist[1], L.mist[2], L.mist[3]);
  SH.uSky.value.setRGB(L.sky[0], L.sky[1], L.sky[2]); c.uLift.value.set(L.lift[0], L.lift[1], L.lift[2]); c.uGrade.value.y = L.grade[0]; R.exposure = L.grade[1];
  FX.alpha.mesh.material.uniforms.uAmb.value.set(L.amb[0], L.amb[1], L.amb[2]); WX.u.uAmb.value.set(L.wamb[0], L.wamb[1], L.wamb[2]);
}
function setBiomeLook(B, instant) {
  const b = B.bio; LOOK.bio = b; LOOK.to = lookOf(b);
  if (instant || !LOOK.cur) LOOK.cur = lookOf(b);
  SH.uCover.value.fromArray(b.cover); SH.uCoverCol.value.fromArray(b.coverCol); SH.uCoverP.value.fromArray(b.coverP);
  SH.uWat.value.fromArray(b.wat); SH.uWatA.value.fromArray(b.watA); SH.uWatB.value.fromArray(b.watB); SH.uWind.value = b.sway;
  const f = MAT.fall.uniforms; f.uFP.value.fromArray(b.fall); f.uFA.value.fromArray(b.fallA); f.uFB.value.fromArray(b.fallB);
  setWeather(b.weather || b.wx, instant);
  const m = B.mirrored, p = b.moonPos; LT.moon.position.set(m ? p[2] : p[0], p[1], m ? p[0] : p[2]); LT.moon.target.position.set(0, 0, 0);
  applyLook(LOOK.cur);
}
function updateBiomeLook(dt) {
  if (!LOOK.cur) return;
  const k = 1 - Math.exp(-dt * 1.6), a = LOOK.cur, b = LOOK.to;
  for (const key in a) { const x = a[key], y = b[key]; for (let i = 0; i < x.length; i++) x[i] += (y[i] - x[i]) * k; }
  applyLook(a); WX.fade = Math.min(1, WX.fade + dt * .5); WX.u.uFade.value = WX.fade;
}
