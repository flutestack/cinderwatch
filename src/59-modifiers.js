
// Central ModifierSystem for Cinderwatch (Phase 3)
// Single source of truth for additive flat bonuses, multiplicative bonuses, and boolean flags.

const ModifierSystem = {
  flat: {},
  mult: {},
  flags: {},
  temp: {},

  reset() {
    this.flat = {};
    this.mult = {};
    this.flags = {};
  },

  setTemp(id, statKey, value, type = 'mult') {
    if (!id || !statKey) return;
    this.clearTemp(id);
    const v = Number(value) || 0;
    this.temp[id] = { statKey, value: v, type };
    const bag = type === 'flat' ? this.flat : this.mult;
    bag[statKey] = (bag[statKey] || 0) + v;
  },

  clearTemp(id) {
    const prev = this.temp[id];
    if (!prev) return;
    const bag = prev.type === 'flat' ? this.flat : this.mult;
    const next = (bag[prev.statKey] || 0) - prev.value;
    if (Math.abs(next) < 1e-6) delete bag[prev.statKey];
    else bag[prev.statKey] = next;
    delete this.temp[id];
  },

  clearAllTemp() {
    for (const id of Object.keys(this.temp)) this.clearTemp(id);
  },

  reapplyTemp() {
    for (const id of Object.keys(this.temp)) {
      const t = this.temp[id];
      const bag = t.type === 'flat' ? this.flat : this.mult;
      bag[t.statKey] = (bag[t.statKey] || 0) + t.value;
    }
  },

  applyEffect(eff, rank = 1) {
    if (!eff || !rank) return;
    const key = eff.key || eff.stat;
    if (!key) return;
    const r = Number(rank) || 0;
    if (eff.flat !== undefined) {
      this.flat[key] = (this.flat[key] || 0) + Number(eff.flat) * r;
    }
    if (eff.mult !== undefined) {
      this.mult[key] = (this.mult[key] || 0) + Number(eff.mult) * r;
    }
    if (eff.op === 'flat' && eff.value !== undefined) {
      this.flat[key] = (this.flat[key] || 0) + Number(eff.value) * r;
    } else if (eff.op === 'mult' && eff.value !== undefined) {
      this.mult[key] = (this.mult[key] || 0) + Number(eff.value) * r;
    } else if (eff.op === 'flag' || eff.flag !== undefined) {
      if (r > 0) this.flags[key] = eff.flag !== undefined ? eff.flag : true;
    }
  },

  get(statKey, baseValue = 0, fallbackGlobalKey) {
    const f = (this.flat[statKey] || 0) + (fallbackGlobalKey ? (this.flat[fallbackGlobalKey] || 0) : 0);
    const m = (this.mult[statKey] || 0) + (fallbackGlobalKey ? (this.mult[fallbackGlobalKey] || 0) : 0);
    return (baseValue + f) * Math.max(0.05, 1 + m);
  },

  has(flagKey) {
    return !!this.flags[flagKey];
  },
};

window.ModifierSystem = ModifierSystem;
