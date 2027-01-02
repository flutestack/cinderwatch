
// =============================================================================
// HOLDFAST — 3-Act Story Campaign, Lore Dispatches, Atmospheres & Victory Screen
// Loaded right after 62b-wave-director.js.
// =============================================================================

const StoryCampaign = (() => {
  const LORE_DISPATCHES = {
    1: {
      act: 'ACT I · THE ASHEN VALE',
      text: 'Holdfast is the last flame standing. Beyond the valley, the fallen kingdoms stir.',
    },
    4: {
      act: 'ACT I · BROKEN OATHS',
      text: 'Their rams bear the rusted crests of our old allies. Hold the outer gate.',
    },
    10: {
      act: 'ACT I CLIMAX · VAELORA',
      text: 'Vaelora rises from the ash-pits—break her posture before the swarm consumes the road.',
    },
    11: {
      act: 'ACT II · SHATTERED SKIES',
      text: 'The clouds tear open. Watch the skies—stone trenches cannot halt the winged.',
    },
    20: {
      act: 'ACT II CLIMAX · KAELEN',
      text: 'Kaelen brings the Long Winter. Turn his frost back upon his own legion.',
    },
    21: {
      act: 'ACT III · THE ASHEN ONSLAUGHT',
      text: 'The Ashen Horde marches in full force. The Warlord commits everything.',
    },
    30: {
      act: 'FINAL ACT · THE DYING STORM',
      text: 'Sovereign Malakor approaches the Beacon. Break the Ashen Horde.',
    },
  };

  // Story Act Bosses for Waves 10, 20, and 30
  const STORY_BOSSES = {
    10: 'ash_broodmother',
    20: 'frost_warden',
    30: 'tempest_sovereign',
  };

  // Atmospheric weather presets for Phase 2 transitions & Sunrise victory
  const HEAVY_SNOW_WEATHER = {
    n: [0.88, 0.12],
    velA: [-4.2, -5.8, 2.2],
    swayA: [1.45, 2.4],
    sizeA: [0.065, 0.135],
    colA: [0.92, 0.97, 1.15, 0.92],
    alA: [0.92, 0, 0.35],
    yA: [-2, 18],
    velB: [-6.8, -3.4, 3.2],
    swayB: [1.9, 1.7],
    sizeB: [0.11, 0.21],
    colB: [0.68, 0.86, 1.12, 0.85],
    alB: [0.44, 0, 0.22],
    yB: [-1, 12],
    amb: [0.34, 0.48, 0.68],
  };

  const ECLIPSE_WEATHER = {
    n: [0.68, 0.32],
    velA: [-2.2, 2.4, 1.4],
    swayA: [1.3, 1.9],
    sizeA: [0.055, 0.11],
    colA: [2.6, 0.82, 0.22, 0.15],
    alA: [0.92, 4.2, 0.28],
    yA: [-1, 15],
    velB: [-3.4, -4.2, 1.8],
    swayB: [1.1, 1.6],
    sizeB: [0.08, 0.16],
    colB: [0.65, 0.14, 0.12, 0.78],
    alB: [0.55, 0, 0.25],
    yB: [-1, 14],
    amb: [0.34, 0.14, 0.11],
  };

  const SUNRISE_WEATHER = {
    n: [0.58, 0.24],
    velA: [0.8, 1.45, 0.4],
    swayA: [1.1, 1.2],
    sizeA: [0.05, 0.105],
    colA: [2.5, 1.85, 0.78, 0.12],
    alA: [0.88, 2.8, 0.12],
    yA: [-1, 15],
    velB: [1.2, 0.7, -0.5],
    swayB: [1.5, 0.9],
    sizeB: [0.09, 0.18],
    colB: [1.45, 1.05, 0.58, 0.45],
    alB: [0.34, 0, 0.08],
    yB: [0, 12],
    amb: [0.62, 0.46, 0.28],
  };

  let loreEl = null;
  let loreTimer = null;
  let phase2El = null;
  let phase2Timer = null;
  let victoryEl = null;
  let activeAtmosphere = 'default';
  let victoryShownForRun = -1;

  function ensureRunStats() {
    if (typeof G === 'undefined' || !G) return null;
    if (!G.runStats) {
      G.runStats = {
        perfectParries: 0,
        bossStaggers: 0,
        wavesCleared: 0,
        towerDamageByKind: {},
      };
    }
    return G.runStats;
  }

  function resetRunStats() {
    if (typeof G === 'undefined' || !G) return;
    G.runStats = {
      perfectParries: 0,
      bossStaggers: 0,
      wavesCleared: 0,
      towerDamageByKind: {},
    };
    G.endlessMode = false;
    G._victoryPending = false;
    victoryShownForRun = -1;
    hideVictoryScreen();
    applyAtmosphere('restore');
  }

  function recordParry() {
    const st = ensureRunStats();
    if (st) st.perfectParries++;
  }

  function recordBossStagger(m) {
    const st = ensureRunStats();
    if (st && m && m.def && (m.def.boss || m.def.isBoss)) {
      st.bossStaggers++;
    }
  }

  function recordWaveCleared() {
    const st = ensureRunStats();
    if (st) st.wavesCleared++;
  }

  function recordTowerDamage(tower, dmg) {
    if (!tower || !(dmg > 0)) return;
    const st = ensureRunStats();
    if (!st) return;
    const k = tower.kind || 'archer';
    st.towerDamageByKind[k] = (st.towerDamageByKind[k] || 0) + dmg;
  }

  function getActForWave(waveNum) {
    const w = Number(waveNum) || 1;
    if (w <= 10) return 1;
    if (w <= 20) return 2;
    return 3;
  }

  function getStoryBossForWave(waveNum) {
    const w = Number(waveNum) || 0;
    return STORY_BOSSES[w] || null;
  }

  function getLoreForWave(waveNum) {
    return LORE_DISPATCHES[Number(waveNum) || 0] || null;
  }

  // ---------------------------------------------------------------------------
  // Atmospheric Lighting & Weather Transitions
  // ---------------------------------------------------------------------------
  function applyAtmosphere(mode, owner) {
    activeAtmosphere = mode || 'default';
    if (mode === 'restore' || mode === 'default') {
      if (typeof clearWeatherOverride === 'function') clearWeatherOverride();
      if (typeof LOOK !== 'undefined' && typeof lookOf === 'function' && typeof G !== 'undefined' && G.B && G.B.bio) {
        LOOK.to = lookOf(G.B.bio);
      }
      return;
    }

    if (mode === 'heavy_snow') {
      if (typeof setWeatherOverride === 'function') {
        setWeatherOverride(HEAVY_SNOW_WEATHER, 45, owner || null, () => {
          if (activeAtmosphere === 'heavy_snow') applyAtmosphere('restore');
        });
      }
      if (typeof LOOK !== 'undefined' && LOOK.to) {
        LOOK.to.hs = [0.42, 0.58, 0.82];
        LOOK.to.hg = [0.16, 0.24, 0.36];
        LOOK.to.hi = [0.78];
        LOOK.to.mc = [0.66, 0.88, 1.15];
        LOOK.to.mi = [1.45];
        LOOK.to.fc = [0.36, 0.58, 0.92];
        LOOK.to.fi = [0.68];
        LOOK.to.clear = [0.05, 0.08, 0.14];
        LOOK.to.sky = [0.12, 0.22, 0.38];
        LOOK.to.mAmb = [0.24, 0.38, 0.58];
        LOOK.to.wamb = HEAVY_SNOW_WEATHER.amb.slice();
      }
      return;
    }

    if (mode === 'eclipse') {
      if (typeof setWeatherOverride === 'function') {
        setWeatherOverride(ECLIPSE_WEATHER, 90, owner || null, () => {
          if (activeAtmosphere === 'eclipse') applyAtmosphere('restore');
        });
      }
      if (typeof LOOK !== 'undefined' && LOOK.to) {
        // Dramatic Blood-Gold Eclipse tones
        LOOK.to.hs = [0.58, 0.16, 0.12];
        LOOK.to.hg = [0.18, 0.06, 0.05];
        LOOK.to.hi = [0.68];
        LOOK.to.mc = [1.28, 0.56, 0.18];
        LOOK.to.mi = [1.65];
        LOOK.to.fc = [0.95, 0.22, 0.16];
        LOOK.to.fi = [0.72];
        LOOK.to.clear = [0.06, 0.015, 0.02];
        LOOK.to.sky = [0.28, 0.06, 0.05];
        LOOK.to.mAmb = [0.36, 0.10, 0.07];
        LOOK.to.lift = [0.04, 0.008, 0.004];
        LOOK.to.grade = [1.18, 1.08];
        LOOK.to.wamb = ECLIPSE_WEATHER.amb.slice();
      }
      return;
    }

    if (mode === 'sunrise') {
      if (typeof setWeatherOverride === 'function') {
        setWeatherOverride(SUNRISE_WEATHER, 180, null);
      }
      if (typeof LOOK !== 'undefined' && LOOK.to) {
        // Warm Golden Sunrise — The Eclipse is Broken
        LOOK.to.hs = [1.05, 0.78, 0.48];
        LOOK.to.hg = [0.46, 0.30, 0.18];
        LOOK.to.hi = [1.12];
        LOOK.to.mc = [1.38, 0.96, 0.52];
        LOOK.to.mi = [1.95];
        LOOK.to.fc = [0.92, 0.62, 0.36];
        LOOK.to.fi = [0.85];
        LOOK.to.clear = [0.22, 0.13, 0.07];
        LOOK.to.sky = [0.78, 0.46, 0.22];
        LOOK.to.mAmb = [0.68, 0.44, 0.24];
        LOOK.to.lift = [0.045, 0.028, 0.012];
        LOOK.to.grade = [1.22, 1.24];
        LOOK.to.wamb = SUNRISE_WEATHER.amb.slice();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // DOM Overlays: Lore Dispatch Banner, Phase 2 Transition, Victory Screen
  // ---------------------------------------------------------------------------
  function ensureDom() {
    if (typeof document === 'undefined' || !document.body) return;

    if (!loreEl) {
      loreEl = document.getElementById('cw-lore-banner');
      if (!loreEl) {
        loreEl = document.createElement('div');
        loreEl.id = 'cw-lore-banner';
        loreEl.setAttribute('role', 'status');
        loreEl.setAttribute('aria-live', 'polite');
        loreEl.title = 'Click to dismiss';
        loreEl.innerHTML = `
          <div class="cwl-eyebrow" data-cwl-act></div>
          <div class="cwl-text" data-cwl-text></div>
          <div class="cwl-hint">Click to dismiss</div>
        `;
        loreEl.addEventListener('click', e => {
          e.stopPropagation();
          hideLoreDispatch();
        });
        for (const ev of ['pointerdown', 'mousedown']) {
          loreEl.addEventListener(ev, e => e.stopPropagation());
        }
        document.body.appendChild(loreEl);
      }
    }

    if (!phase2El) {
      phase2El = document.getElementById('cw-phase2-banner');
      if (!phase2El) {
        phase2El = document.createElement('div');
        phase2El.id = 'cw-phase2-banner';
        phase2El.setAttribute('aria-live', 'polite');
        phase2El.innerHTML = `
          <div class="cwp2-rule"></div>
          <div class="cwp2-title" data-cwp2-title></div>
          <div class="cwp2-sub" data-cwp2-sub></div>
          <div class="cwp2-rule"></div>
        `;
        document.body.appendChild(phase2El);
      }
    }

    if (!victoryEl) {
      victoryEl = document.getElementById('cw-victory-overlay');
      if (!victoryEl) {
        victoryEl = document.createElement('div');
        victoryEl.id = 'cw-victory-overlay';
        victoryEl.setAttribute('role', 'dialog');
        victoryEl.setAttribute('aria-modal', 'true');
        victoryEl.setAttribute('aria-label', 'The Ashen Horde is Broken');
        victoryEl.innerHTML = `
          <div class="cwv-card cw-ui-panel">
            <div class="cwv-eyebrow">CAMPAIGN VICTORY · ACT III COMPLETE</div>
            <h2 class="cwv-title">THE ASHEN HORDE IS BROKEN</h2>
            <div class="cwv-divider"><span class="cwv-gem"></span></div>
            <p class="cwv-lead">Sovereign Malakor has fallen before the Beacon. Dawn breaks across the valley of Holdfast.</p>
            <div class="cwv-stats">
              <div class="cwv-stat">
                <div class="cwv-stat-val" data-cwv-parries>0</div>
                <div class="cwv-stat-lbl">Perfect Parries</div>
              </div>
              <div class="cwv-stat">
                <div class="cwv-stat-val" data-cwv-staggers>0</div>
                <div class="cwv-stat-lbl">Boss Staggers</div>
              </div>
              <div class="cwv-stat">
                <div class="cwv-stat-val" data-cwv-mvp>—</div>
                <div class="cwv-stat-lbl" data-cwv-mvp-sub>MVP Tower</div>
              </div>
              <div class="cwv-stat">
                <div class="cwv-stat-val" data-cwv-waves>30</div>
                <div class="cwv-stat-lbl">Waves Cleared</div>
              </div>
            </div>
            <div class="cwv-actions">
              <button type="button" class="cwv-btn primary cw-sheen-btn" data-cwv-endless="1">Continue into Endless Mode</button>
              <button type="button" class="cwv-btn" data-cwv-menu="1">Return to Main Menu</button>
            </div>
          </div>
        `;
        for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'wheel', 'touchstart', 'touchend']) {
          victoryEl.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' });
        }
        victoryEl.querySelector('[data-cwv-endless]').addEventListener('click', () => continueEndless());
        victoryEl.querySelector('[data-cwv-menu]').addEventListener('click', () => returnToMainMenu());
        document.body.appendChild(victoryEl);
      }
    }
  }

  function showLoreDispatch(waveNum, customObj) {
    const entry = customObj || getLoreForWave(waveNum);
    if (!entry) return false;
    ensureDom();
    if (!loreEl) return true;
    const actEl = loreEl.querySelector('[data-cwl-act]');
    const txtEl = loreEl.querySelector('[data-cwl-text]');
    if (actEl) actEl.textContent = entry.act || ('WAVE ' + waveNum);
    if (txtEl) txtEl.textContent = '\u201C' + entry.text + '\u201D';
    loreEl.classList.remove('open');
    void loreEl.offsetWidth;
    loreEl.classList.add('open');
    if (loreTimer) clearTimeout(loreTimer);
    loreTimer = setTimeout(() => hideLoreDispatch(), 6000);
    return true;
  }

  function hideLoreDispatch() {
    if (loreTimer) { clearTimeout(loreTimer); loreTimer = null; }
    if (loreEl) loreEl.classList.remove('open');
  }

  function showPhase2Banner(title, subtitle) {
    ensureDom();
    if (!phase2El) return;
    const tEl = phase2El.querySelector('[data-cwp2-title]');
    const sEl = phase2El.querySelector('[data-cwp2-sub]');
    if (tEl) tEl.textContent = title || 'PHASE II';
    if (sEl) sEl.textContent = subtitle || '';
    phase2El.classList.remove('active');
    void phase2El.offsetWidth;
    phase2El.classList.add('active');
    if (phase2Timer) clearTimeout(phase2Timer);
    phase2Timer = setTimeout(() => {
      if (phase2El) phase2El.classList.remove('active');
    }, 3300);
  }

  function computeMvpTower() {
    const totals = {};
    const st = ensureRunStats();
    if (st && st.towerDamageByKind) {
      for (const k in st.towerDamageByKind) totals[k] = (totals[k] || 0) + st.towerDamageByKind[k];
    }
    // Fall back to / merge with active board towers if needed
    if (typeof G !== 'undefined' && Array.isArray(G.towers)) {
      for (let i = 0; i < G.towers.length; i++) {
        const tw = G.towers[i];
        if (!tw) continue;
        const k = tw.kind || 'archer';
        if ((tw.dealt || 0) > (totals[k] || 0)) totals[k] = tw.dealt || 0;
      }
    }
    let bestKind = null;
    let bestDmg = 0;
    for (const k in totals) {
      if (totals[k] > bestDmg) {
        bestDmg = totals[k];
        bestKind = k;
      }
    }
    if (!bestKind) return { name: 'Castle Guard', dmg: 0 };
    const reg = (typeof REGISTRIES !== 'undefined' && REGISTRIES.towers) ? REGISTRIES.towers : {};
    const def = reg[bestKind];
    return {
      name: (def && def.name) ? def.name : bestKind.replace(/_/g, ' '),
      dmg: Math.round(bestDmg),
    };
  }

  function triggerVictory() {
    ensureDom();
    const st = ensureRunStats() || { perfectParries: 0, bossStaggers: 0, wavesCleared: 30 };
    const curRun = (typeof G !== 'undefined' && G) ? (G.run || 0) : 0;
    victoryShownForRun = curRun;

    // Transition 3D scene lighting to Warm Golden Sunrise
    applyAtmosphere('sunrise');

    // Play harmonic victory chord
    if (typeof window !== 'undefined' && window.__cwUISfx && window.__cwUISfx.victoryChord) {
      window.__cwUISfx.victoryChord();
    }

    if (typeof G !== 'undefined' && G) {
      G._victoryPending = false;
      G.phase = 'victory';
      G.phaseT = 0;
      if (typeof UI !== 'undefined' && UI.closeMenu) UI.closeMenu();
    }

    const mvp = computeMvpTower();
    const waves = Math.max(30, st.wavesCleared || 0, typeof waveNumber === 'function' ? waveNumber() : 30);
    if (victoryEl) {
      const pEl = victoryEl.querySelector('[data-cwv-parries]');
      const sEl = victoryEl.querySelector('[data-cwv-staggers]');
      const mEl = victoryEl.querySelector('[data-cwv-mvp]');
      const msEl = victoryEl.querySelector('[data-cwv-mvp-sub]');
      const wEl = victoryEl.querySelector('[data-cwv-waves]');
      if (pEl) pEl.textContent = String(st.perfectParries || 0);
      if (sEl) sEl.textContent = String(st.bossStaggers || 0);
      if (mEl) mEl.textContent = mvp.name;
      if (msEl) msEl.textContent = mvp.dmg > 0 ? ('MVP Tower · ' + mvp.dmg.toLocaleString() + ' dmg') : 'MVP Tower';
      if (wEl) wEl.textContent = String(waves);
      victoryEl.classList.add('open');
    }
    return {
      perfectParries: st.perfectParries || 0,
      bossStaggers: st.bossStaggers || 0,
      mvpTower: mvp,
      wavesCleared: waves,
    };
  }

  function hideVictoryScreen() {
    if (victoryEl) victoryEl.classList.remove('open');
  }

  function continueEndless() {
    hideVictoryScreen();
    if (typeof G !== 'undefined' && G) {
      G.endlessMode = true;
      G._victoryPending = false;
      G.advance = true;
      applyAtmosphere('restore');
      if (typeof setPhase === 'function') setPhase('crumble');
    }
  }

  function returnToMainMenu() {
    hideVictoryScreen();
    if (typeof G !== 'undefined' && G) {
      G._victoryPending = false;
      G.phase = 'play';
    }
    if (typeof window !== 'undefined' && window.MenuSystem && typeof window.MenuSystem.openMenu === 'function') {
      window.MenuSystem.openMenu();
    }
  }

  function onWaveStart(waveNum) {
    ensureRunStats();
    const w = Number(waveNum) || 1;
    // Restore default lighting when starting a new non-eclipse wave
    if (w !== 30 && activeAtmosphere === 'eclipse') {
      applyAtmosphere('restore');
    }
    return showLoreDispatch(w);
  }

  function onBossDefeated(m) {
    if (!m || !m.def) return false;
    const w = typeof waveNumber === 'function' ? waveNumber() : 0;
    const isFinalBoss = (m.type === 'tempest_sovereign' && (w >= 30 || m.phase2)) || w === 30;
    if (isFinalBoss && !(typeof G !== 'undefined' && G && G.endlessMode)) {
      const curRun = (typeof G !== 'undefined' && G) ? (G.run || 0) : 0;
      if (victoryShownForRun !== curRun) {
        if (typeof G !== 'undefined' && G) G._victoryPending = true;
        applyAtmosphere('sunrise');
        // Delay modal slightly so TITAN FELLED banner & sunrise bloom breathe cleanly
        if (typeof setTimeout === 'function') {
          setTimeout(() => triggerVictory(), 2200);
        } else {
          triggerVictory();
        }
        return true;
      }
    }
    // Restore atmosphere if Kaelen or Malakor dies in Endless/Dev mode
    if (activeAtmosphere === 'heavy_snow' || activeAtmosphere === 'eclipse') {
      applyAtmosphere('restore');
    }
    return false;
  }

  const api = {
    LORE_DISPATCHES,
    STORY_BOSSES,
    HEAVY_SNOW_WEATHER,
    ECLIPSE_WEATHER,
    SUNRISE_WEATHER,
    getActForWave,
    getStoryBossForWave,
    getLoreForWave,
    showLoreDispatch,
    hideLoreDispatch,
    showPhase2Banner,
    applyAtmosphere,
    getAtmosphere: () => activeAtmosphere,
    ensureRunStats,
    resetRunStats,
    recordParry,
    recordBossStagger,
    recordWaveCleared,
    recordTowerDamage,
    computeMvpTower,
    onWaveStart,
    onBossDefeated,
    triggerVictory,
    hideVictoryScreen,
    continueEndless,
    returnToMainMenu,
    isVictoryOpen: () => !!(victoryEl && victoryEl.classList.contains('open')),
  };
  return api;
})();

if (typeof window !== 'undefined') window.StoryCampaign = StoryCampaign;
