/* ============================================================
   MG — The Town of Nowhere shared mini-game engine (v202)
   ------------------------------------------------------------
   Powers 14 storybook mini-games across Nowhere with four
   core round types:
     - choice   : pick the right option (optional timer, shoo
                  pet shutter, ferret wrong-answer removal)
     - sequence : watch a musical/visual pattern and copy it
                  (optional frozen tiles)
     - timing   : 60fps marker glide; stop inside the target zone
     - hunt     : catch the moving odd cell on a live grid

   Every game automatically receives:
     - Bespoke 60fps Canvas 2D themed scene + reactive particles
     - Live character portraits via App.portrait / App.miniPortrait
       (plus real pet portraits from PETS where applicable)
     - WebAudio synthesized SFX with persistent mute toggle
     - Clear HUD (round progress, score, streak, purse/reward)
     - Keyboard + pointer + touch controls & How-to-Play overlay
     - Mid-run save/resume (App.gameLoad / gameSave / gameOver)
     - 5-plays-per-day App.trackPlay hook & exact payout/meters
     - Responsive layout down to 390px phones, ARIA labels, and
       prefers-reduced-motion support.
   ============================================================ */
window.MG = (() => {
  /* ---------------- helpers ---------------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const rnd = (n) => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const charOf = (id) => (id && typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID[id]) || null;
  const nameOf = (id) => (charOf(id) && charOf(id).name) || id || '';
  const safeApp = () => (typeof App !== 'undefined' ? App : (window.App || {}));
  const getWallet = () => (typeof Orion !== 'undefined' && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);
  const addWallet = (n) => (typeof Orion !== 'undefined' && typeof Orion.addWallet === 'function' ? Orion.addWallet(n) : getWallet());
  const getMeter = (id, key) => (safeApp().getMeter ? safeApp().getMeter(id, key) : 0);
  const setMeter = (id, key, v) => { if (safeApp().setMeter) safeApp().setMeter(id, key, v); };
  const fmtSigned = (n) => (n > 0 ? `+${n}` : `${n}`);
  const arrowIcon = () => (safeApp().ICON && safeApp().ICON.arrow ? safeApp().ICON.arrow('ico-arrow') : '→');

  /* Find resident or pet referenced by a label (e.g., tile or option name) */
  function findResidentOrPet(label) {
    const raw = String(label || '').trim().toLowerCase();
    if (!raw) return null;
    if (typeof CHARACTERS !== 'undefined' && Array.isArray(CHARACTERS)) {
      const c = CHARACTERS.find(x => x.name.toLowerCase() === raw || x.id.toLowerCase() === raw);
      if (c) return { kind: 'char', data: c };
    }
    if (typeof PETS !== 'undefined' && Array.isArray(PETS)) {
      const p = PETS.find(x => {
        const pn = x.name.toLowerCase();
        return pn === raw || x.id.toLowerCase() === raw || raw.startsWith(pn + ' ');
      });
      if (p) return { kind: 'pet', data: p };
    }
    return null;
  }

  function findPet(nameOrId) {
    if (!nameOrId || typeof PETS === 'undefined' || !Array.isArray(PETS)) return null;
    const low = String(nameOrId).trim().toLowerCase();
    return PETS.find(p => p.name.toLowerCase() === low || p.id.toLowerCase() === low) || null;
  }

  /* Portraits: ALWAYS use App.portrait(c) or App.miniPortrait(c) for residents */
  function portraitHTML(c, variant = 'calm') {
    if (!c) return '';
    if (safeApp().portrait) return safeApp().portrait(c, { variant });
    return '';
  }
  function miniPortraitHTML(c, cls = '') {
    if (!c) return '';
    if (safeApp().miniPortrait) return safeApp().miniPortrait(c, cls);
    return '';
  }
  function petFaceHTML(pet, cls = '') {
    if (!pet || !pet.face) return '';
    return `<span class="mg-pet-badge ${cls}"><img src="${esc(pet.face)}" alt="${esc(pet.name)}" decoding="async"></span>`;
  }

  /* ---------------- reduced motion ---------------- */
  const rmQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  let reducedMotion = !!rmQuery.matches;
  if (rmQuery && typeof rmQuery.addEventListener === 'function') {
    rmQuery.addEventListener('change', (ev) => { reducedMotion = !!ev.matches; });
  }

  /* ---------------- WebAudio synthesized sound effects ---------------- */
  const MUTE_KEY = 'town-of-nowhere-mg-mute-v1';
  const SFX = (() => {
    let ctx = null;
    let noiseBuf = null;
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }

    function ensure() {
      if (muted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (!noiseBuf && ctx) {
          const len = Math.floor(ctx.sampleRate * 0.35);
          noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        }
        return ctx;
      } catch (e) { return null; }
    }

    function tone(freq, dur, opts = {}) {
      const ac = ensure();
      if (!ac) return;
      try {
        const t0 = ac.currentTime + (opts.delay || 0);
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = opts.type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.1;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.016, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      } catch (e) {}
    }

    function noise(dur, opts = {}) {
      const ac = ensure();
      if (!ac || !noiseBuf) return;
      try {
        const t0 = ac.currentTime + (opts.delay || 0);
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const filt = ac.createBiquadFilter();
        filt.type = opts.filterType || 'bandpass';
        filt.frequency.setValueAtTime(opts.freq || 1200, t0);
        if (opts.endFreq) filt.frequency.exponentialRampToValueAtTime(Math.max(90, opts.endFreq), t0 + dur);
        filt.Q.value = opts.q || 1.2;
        const g = ac.createGain();
        const vol = opts.vol != null ? opts.vol : 0.06;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filt);
        filt.connect(g);
        g.connect(ac.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } catch (e) {}
    }

    /* Warm guitar chord voicings for Open Mic (Am, D, G, C) */
    const GUITAR_CHORDS = [
      [220.0, 261.63, 329.63, 440.0],   /* Am */
      [146.83, 220.0, 293.66, 369.99],  /* D  */
      [196.0, 246.94, 293.66, 392.0],   /* G  */
      [130.81, 196.0, 261.63, 329.63],  /* C  */
    ];
    /* Pentatonic scale for sequence games */
    const SCALE = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
        if (!muted) tone(587.33, 0.1, { type: 'triangle', vol: 0.09, endFreq: 783.99 });
        return muted;
      },
      click() {
        tone(460, 0.055, { type: 'triangle', vol: 0.06, endFreq: 560 });
      },
      start() {
        tone(392, 0.1, { type: 'triangle', vol: 0.09 });
        tone(493.88, 0.11, { type: 'triangle', vol: 0.09, delay: 0.06 });
        tone(587.33, 0.16, { type: 'sine', vol: 0.1, delay: 0.12 });
      },
      seqNote(idx, theme) {
        if (theme === 'openmic') {
          const chord = GUITAR_CHORDS[idx % GUITAR_CHORDS.length];
          chord.forEach((f, n) => {
            tone(f, 0.36, { type: 'triangle', vol: 0.055, delay: n * 0.022 });
          });
          return;
        }
        if (theme === 'gulls') {
          const base = [523.25, 659.25, 783.99][idx % 3];
          tone(base, 0.16, { type: 'sine', vol: 0.08, endFreq: base * 1.12 });
          tone(base * 1.08, 0.14, { type: 'triangle', vol: 0.05, delay: 0.08, endFreq: base * 0.94 });
          return;
        }
        const f = SCALE[idx % SCALE.length];
        tone(f, 0.22, { type: theme === 'detective' ? 'sine' : 'triangle', vol: 0.095 });
        tone(f * 2, 0.12, { type: 'sine', vol: 0.035, delay: 0.015 });
      },
      shoo() {
        noise(0.12, { freq: 1400, endFreq: 550, vol: 0.06 });
        tone(520, 0.12, { type: 'sine', vol: 0.08, endFreq: 840 });
        tone(760, 0.09, { type: 'triangle', vol: 0.06, delay: 0.07, endFreq: 620 });
      },
      ice() {
        tone(1320, 0.08, { type: 'sine', vol: 0.05, endFreq: 1760 });
        tone(988, 0.1, { type: 'sine', vol: 0.04, delay: 0.03 });
      },
      tick(urgent) {
        tone(urgent ? 880 : 660, 0.04, { type: 'triangle', vol: urgent ? 0.055 : 0.03 });
      },
      hit(streak = 1) {
        const boost = Math.pow(1.045, Math.min(streak - 1, 7));
        tone(523.25 * boost, 0.12, { type: 'triangle', vol: 0.1 });
        tone(659.25 * boost, 0.14, { type: 'triangle', vol: 0.1, delay: 0.065 });
        tone(783.99 * boost, 0.2, { type: 'sine', vol: 0.09, delay: 0.13 });
      },
      miss() {
        tone(250, 0.14, { type: 'triangle', vol: 0.09, endFreq: 185 });
        tone(185, 0.18, { type: 'sine', vol: 0.08, delay: 0.09, endFreq: 135 });
      },
      huntCatch() {
        tone(620, 0.09, { type: 'triangle', vol: 0.09, endFreq: 980 });
        tone(980, 0.13, { type: 'sine', vol: 0.08, delay: 0.05 });
      },
      huntShift() {
        tone(340, 0.04, { type: 'sine', vol: 0.025, endFreq: 420 });
      },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, 0.22, { type: 'triangle', vol: 0.1, delay: i * 0.085 });
        });
      },
      coin() {
        tone(1174.66, 0.12, { type: 'sine', vol: 0.09 });
        tone(1567.98, 0.24, { type: 'sine', vol: 0.1, delay: 0.085 });
      },
    };
  })();

  /* ---------------- Scoped indie CSS (injected once) ---------------- */
  function injectStyles() {
    if (document.getElementById('mg-engine-styles')) return;
    const style = document.createElement('style');
    style.id = 'mg-engine-styles';
    style.textContent = `
/* ============================================================
   MG SHARED ENGINE — scoped storybook indie-game polish
   ============================================================ */
.mg-page .game-card {
  padding: 18px 20px 22px;
  overflow: visible;
}
.mg-shell {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.mg-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ---------- top utility bar ---------- */
.mg-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 10px;
  flex-wrap: wrap;
}
.mg-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 13px;
  border-radius: 999px;
  background: var(--paper);
  border: 2px solid var(--line);
  font-size: .74rem;
  font-weight: 800;
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--ink);
  box-shadow: 0 2px 0 rgba(40, 22, 12, .28);
}
.mg-status-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--gold);
  border: 1.5px solid var(--line);
  flex: none;
}
.mg-status-pill.is-live .mg-status-dot { background: #9FD99A; }
.mg-status-pill.is-alert .mg-status-dot { background: #F07B8B; }
.mg-status-pill.is-perfect .mg-status-dot { background: #F5CE62; }

.mg-tools {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.mg-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 2px solid var(--line);
  background: var(--pblue, #CFE6F7);
  color: var(--pastel-ink, #3A2418);
  font-family: var(--font-display);
  font-weight: 800;
  font-size: .78rem;
  cursor: pointer;
  box-shadow: 0 3px 0 var(--line);
  touch-action: manipulation;
  transition: transform .12s ease, background .15s ease, box-shadow .12s ease;
}
.mg-tool-btn:hover { background: var(--pblue-d, #AED3EC); transform: translateY(-1px); }
.mg-tool-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--line); }
.mg-tool-btn[aria-pressed="true"] { background: var(--pvio, #E3D7F7); }
.mg-tool-btn:focus-visible,
.mg-opt:focus-visible,
.mg-tile:focus-visible,
.mg-cell:focus-visible,
.mg-track:focus-visible,
.mg-close-btn:focus-visible,
.mg-page .btn:focus-visible {
  outline: 3px solid var(--gold);
  outline-offset: 3px;
}

/* ---------- 4-tile HUD ---------- */
.mg-hud {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.mg-hud-tile {
  background: var(--paper);
  border: 2px solid rgba(40, 22, 12, .62);
  border-radius: 14px;
  padding: 8px 11px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  box-shadow: inset 0 2px 0 rgba(255, 232, 200, .07);
  transition: transform .18s ease, border-color .2s ease, background .2s ease;
}
.mg-hud-tile.is-pop {
  transform: scale(1.04);
  border-color: var(--gold);
}
.mg-hud-tile.is-hot {
  background: linear-gradient(180deg, #744626, #5E361E);
  border-color: var(--gold);
}
.mg-hud-tile.is-warn {
  background: linear-gradient(180deg, #6E3930, #592C25);
  border-color: #E896A4;
}
.mg-hud-label {
  font-size: .62rem;
  font-weight: 800;
  letter-spacing: .07em;
  text-transform: uppercase;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mg-hud-val {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-display);
  font-weight: 900;
  font-size: 1.04rem;
  line-height: 1.15;
  color: var(--ink);
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mg-hud-sub {
  font-size: .66rem;
  font-weight: 700;
  color: var(--gold);
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mg-pips {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.mg-pip {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1.5px solid var(--line);
  background: rgba(255, 240, 214, .2);
  transition: transform .18s ease, background .18s ease;
}
.mg-pip.is-ok { background: #9FD99A; }
.mg-pip.is-bad { background: #EE8FA1; }
.mg-pip.is-now { background: var(--gold); transform: scale(1.2); box-shadow: 0 0 0 2px rgba(223, 174, 95, .38); }

/* ---------- live 60fps canvas scene viewport ---------- */
.mg-viewport {
  position: relative;
  width: 100%;
  height: 210px;
  border: 2.5px solid var(--line);
  border-radius: 18px;
  overflow: hidden;
  background: #3A2316;
  box-shadow: inset 0 2px 0 rgba(255, 240, 215, .18), 0 4px 0 rgba(40, 22, 12, .25);
  user-select: none;
  -webkit-user-select: none;
}
.mg-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.mg-scene-chip {
  position: absolute;
  left: 10px;
  top: 10px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 11px;
  border-radius: 999px;
  background: rgba(42, 21, 12, .8);
  color: #FFF6E6;
  border: 1.5px solid rgba(255, 232, 200, .35);
  font-size: .72rem;
  font-weight: 800;
  letter-spacing: .03em;
  pointer-events: none;
}
.mg-streak-float {
  position: absolute;
  right: 10px;
  top: 10px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 999px;
  background: #FFF6E0;
  color: #4B2A23;
  border: 2px solid var(--line);
  font-family: var(--font-display);
  font-weight: 900;
  font-size: .76rem;
  box-shadow: 0 3px 0 rgba(40, 22, 12, .3);
  pointer-events: none;
}
.mg-streak-float[hidden] { display: none; }

/* ---------- cream storybook parchment panel ---------- */
.mg-parchment {
  background: linear-gradient(180deg, #FFF9EE 0%, #F7E8D0 100%);
  color: #3A2418;
  border: 2.5px solid var(--line);
  border-radius: 18px;
  padding: 18px 20px;
  box-shadow: 0 5px 0 rgba(40, 22, 12, .24);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mg-parchment.is-shake {
  animation: mgShake .32s ease;
}
@keyframes mgShake {
  0%, 100% { transform: translateX(0); }
  22% { transform: translateX(-6px); }
  50% { transform: translateX(5px); }
  78% { transform: translateX(-3px); }
}
.mg-parchment h2,
.mg-parchment h3 {
  color: #3A2418;
}
.mg-parchment .about {
  color: #4B2A23;
  font-size: .96rem;
  margin: 0;
  line-height: 1.52;
}
.mg-parchment .hand {
  color: #8E3A26;
  margin: 0;
}
.mg-parchment .bq-meta {
  color: #6B4A38;
  margin: 0;
}

/* ---------- intro layout ---------- */
.mg-intro-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(210px, .82fr);
  gap: 18px;
  align-items: center;
}
.mg-intro-copy {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mg-hero-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  background: linear-gradient(180deg, #FDE8EE 0%, #F5D5DF 100%);
  border: 2.5px solid var(--line);
  border-radius: 18px;
  padding: 14px 12px 13px;
  text-align: center;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, .6);
}
.mg-hero-frame {
  width: 116px;
  height: 126px;
  border-radius: 16px;
  overflow: hidden;
  border: 2.5px solid var(--line);
  background: #FFF9EE;
  box-shadow: 0 4px 0 rgba(40, 22, 12, .22);
}
.mg-hero-frame img,
.mg-hero-frame svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 18%;
  display: block;
}
.mg-hero-name {
  font-family: var(--font-display);
  font-weight: 900;
  font-size: 1rem;
  color: #3A2418;
  line-height: 1.1;
}
.mg-hero-quote {
  font-family: var(--font-hand);
  font-style: italic;
  font-size: 1rem;
  line-height: 1.3;
  color: #6B2A3E;
  margin: 0;
}
.mg-cast-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: 2px;
}
.mg-cast-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px 3px 3px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  background: #FFFDF8;
  color: #3A2418;
  font-size: .72rem;
  font-weight: 800;
}
.mg-cast-chip .mini-portrait {
  width: 26px;
  height: 26px;
  border-width: 1.5px;
  box-shadow: none;
}
.mg-rule-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.mg-rule-card {
  background: #FFFDF8;
  border: 2px solid rgba(42, 21, 12, .38);
  border-radius: 14px;
  padding: 8px 10px;
  font-size: .78rem;
  line-height: 1.32;
  color: #4B2A23;
}
.mg-rule-card b {
  display: block;
  font-size: .82rem;
  color: #3A2418;
  margin-bottom: 2px;
}
.mg-meta-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.mg-meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  background: #FFFDF8;
  color: #3A2418;
  font-size: .74rem;
  font-weight: 800;
}
.mg-meta-pill.is-gold { background: #FBE6A2; }
.mg-meta-pill.is-friend { background: var(--pblue, #CFE6F7); }
.mg-meta-pill.is-violet { background: var(--pvio, #E3D7F7); }

/* ---------- resident reaction bar during play ---------- */
.mg-react-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #FFFDF8;
  border: 2px solid rgba(42, 21, 12, .32);
  border-radius: 16px;
  padding: 9px 12px;
}
.mg-react-face {
  width: 60px;
  height: 66px;
  flex: none;
  border-radius: 12px;
  overflow: hidden;
  border: 2px solid var(--line);
  background: #F7E8D0;
  box-shadow: 0 2px 0 rgba(40, 22, 12, .18);
  transition: transform .18s ease;
}
.mg-react-face.is-bounce {
  transform: translateY(-3px) scale(1.04);
}
.mg-react-face img,
.mg-react-face svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 18%;
  display: block;
}
.mg-react-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.mg-react-who {
  font-size: .7rem;
  font-weight: 900;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: #8E3A26;
}
.mg-parchment .mg-feedback {
  font-size: .98rem;
  line-height: 1.32;
  min-height: 1.3em;
  color: #3A2418;
  margin: 0;
  font-weight: 700;
}
.mg-parchment .mg-feedback.is-ok { color: #246234; }
.mg-parchment .mg-feedback.is-bad { color: #9B2626; }

/* ---------- round header & storybook clue/item card ---------- */
.mg-round-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.mg-round-title {
  font-size: clamp(1.18rem, 2.2vw, 1.48rem);
  color: #3A2418;
  margin: 0;
}
.mg-round-note {
  font-size: .95rem;
  color: #7D442B;
  margin: 0;
}
.mg-page .mg-card {
  max-width: none;
  background: #FFFDF8;
  border: 2px dashed rgba(42, 21, 12, .45);
  border-radius: 14px;
  padding: 12px 16px;
  box-shadow: 0 3px 0 rgba(40, 22, 12, .12);
}
.mg-page .mg-card-head {
  color: #8E3A26;
  font-size: .66rem;
}
.mg-page .mg-card-text {
  color: #2A150C;
  font-size: 1.08rem;
}
.mg-page .mg-clues {
  margin: 0;
  padding: 10px 14px 10px 30px;
  background: #FFFDF8;
  border: 2px dashed rgba(42, 21, 12, .38);
  border-radius: 14px;
  color: #3A2418;
  font-weight: 600;
  max-width: none;
}
.mg-page .mg-clues li + li { margin-top: 4px; }

/* ---------- choice options (overriding legacy brown style cleanly) ---------- */
.mg-page .mg-options {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 10px;
  max-width: none;
}
.mg-page .mg-opt {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 11px;
  width: 100%;
  min-height: 58px;
  padding: 11px 36px 11px 14px;
  border: 2.5px solid var(--line);
  border-radius: 16px;
  background: #FFFDF8;
  color: #3A2418;
  box-shadow: 0 4px 0 rgba(42, 21, 12, .22);
  touch-action: manipulation;
  transition: transform .12s ease, background .14s ease, box-shadow .12s ease, border-color .14s ease;
}
.mg-page .mg-opt:hover:not(:disabled) {
  transform: translateY(-2px);
  background: #FDF0F3;
  box-shadow: 0 6px 0 rgba(42, 21, 12, .24);
}
.mg-page .mg-opt:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 rgba(42, 21, 12, .24);
}
.mg-page .mg-opt.is-on {
  background: #DDF2DD;
  border-color: #2B7239;
  color: #1A4423;
  box-shadow: 0 0 0 3px rgba(78, 154, 90, .28), 0 4px 0 #2B7239;
}
.mg-page .mg-opt.is-wrong {
  background: #FCDCE0;
  border-color: #B43232;
  color: #6B1717;
  box-shadow: 0 0 0 3px rgba(180, 50, 50, .24), 0 4px 0 #B43232;
}
.mg-page .mg-opt.is-reveal {
  background: #EBF7EB;
  border-color: #4E9A5A;
}
.mg-page .mg-opt.is-gone {
  background: #EFE4D2;
  color: #7D6452;
  border-style: dashed;
  opacity: .72;
  box-shadow: none;
}
.mg-opt-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.mg-opt-label {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: .96rem;
  line-height: 1.2;
}
.mg-page .mg-opt-sub {
  font-size: .78rem;
  font-weight: 600;
  color: #735442;
  line-height: 1.25;
}
.mg-opt-face .mini-portrait {
  width: 42px;
  height: 42px;
  border-width: 2px;
  box-shadow: none;
}
.mg-pet-badge {
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid var(--line);
  background: #FFF9EE;
  display: block;
}
.mg-pet-badge img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.mg-kbd {
  position: absolute;
  top: 7px;
  right: 8px;
  font-family: var(--font-body);
  font-size: .64rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 6px;
  border: 1.5px solid rgba(42, 21, 12, .32);
  background: #F7E8D0;
  color: #5E3B22;
  line-height: 1.3;
  pointer-events: none;
}

/* ---------- shoo pet shutter ---------- */
.mg-page .mg-shutter {
  position: absolute;
  inset: -4px;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(253, 241, 224, .95);
  border: 2.5px dashed var(--line);
  border-radius: 18px;
  padding: 14px;
  text-align: center;
  box-shadow: 0 6px 18px rgba(42, 21, 12, .18);
}
.mg-shutter-pet {
  display: flex;
  align-items: center;
  gap: 10px;
}
.mg-shutter-pet .mg-pet-badge {
  width: 58px;
  height: 58px;
  box-shadow: 0 3px 0 rgba(42, 21, 12, .22);
}
.mg-shutter-text {
  font-family: var(--font-hand);
  font-size: 1.05rem;
  color: #6B2A3E;
  font-weight: 700;
  margin: 0;
}

/* ---------- countdown timer bar ---------- */
.mg-timer-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}
.mg-timer-track {
  flex: 1;
  height: 14px;
  border: 2px solid var(--line);
  border-radius: 999px;
  background: #E8D5BC;
  overflow: hidden;
}
.mg-timer-fill-js {
  height: 100%;
  width: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #6EA86B, #DFAE5F);
  transition: background .2s ease;
}
.mg-timer-fill-js.is-urgent {
  background: linear-gradient(90deg, #D95B5B, #EE8FA1);
}
.mg-timer-sec {
  font-family: var(--font-display);
  font-weight: 900;
  font-size: .86rem;
  color: #4B2A23;
  min-width: 38px;
  text-align: right;
}
.mg-timer-sec.is-urgent { color: #B43232; }

/* ---------- sequence tiles ---------- */
.mg-seq-steps {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.mg-seq-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: #EFE0C8;
  transition: transform .15s ease, background .15s ease;
}
.mg-seq-dot.is-done { background: #6EA86B; }
.mg-seq-dot.is-flash { background: var(--gold); transform: scale(1.25); }
.mg-seq-label {
  font-size: .74rem;
  font-weight: 800;
  color: #6B4A38;
  margin-left: 4px;
}

.mg-page .mg-tiles {
  display: grid;
  gap: 10px;
  max-width: none;
}
.mg-page .mg-tile {
  position: relative;
  min-height: 82px;
  height: auto;
  padding: 10px 8px;
  border-radius: 16px;
  border: 2.5px solid var(--line);
  background: var(--tile, #E8D9C3);
  color: #2A150C;
  font-family: var(--font-display);
  font-weight: 900;
  font-size: 1.05rem;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  box-shadow: 0 4px 0 rgba(42, 21, 12, .28), inset 0 2px 0 rgba(255, 255, 255, .45);
  touch-action: manipulation;
  transition: transform .12s ease, filter .14s ease, box-shadow .14s ease;
}
.mg-page .mg-tile:hover:not(:disabled) {
  transform: translateY(-2px);
}
.mg-page .mg-tile.is-on {
  filter: brightness(1.16) saturate(1.25);
  transform: translateY(-5px) scale(1.03);
  box-shadow: 0 0 0 4px var(--gold), 0 8px 18px rgba(223, 174, 95, .45);
}
.mg-page .mg-tile.is-tap {
  transform: scale(.94);
  box-shadow: 0 1px 0 rgba(42, 21, 12, .28);
}
.mg-page .mg-tile.is-wrong {
  box-shadow: 0 0 0 4px #C0392B;
  animation: mgShake .28s ease;
}
.mg-page .mg-tile.is-ice {
  background: linear-gradient(160deg, #CFE6F7, #A8CBE4);
  color: #264861;
  border-color: #4D7B9B;
  cursor: not-allowed;
  opacity: .88;
}
.mg-page .mg-tile.is-ice::after {
  content: '❄ frozen';
  font-size: .68rem;
  font-weight: 800;
  letter-spacing: .04em;
}
.mg-tile-face .mini-portrait {
  width: 44px;
  height: 44px;
  border-width: 2px;
  box-shadow: none;
}
.mg-tile-face .mg-pet-badge {
  width: 44px;
  height: 44px;
}

/* ---------- timing track ---------- */
.mg-timing-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mg-page .mg-track {
  position: relative;
  height: 52px;
  max-width: none;
  border-radius: 999px;
  background: linear-gradient(180deg, #6E4529, #52321C);
  border: 2.5px solid var(--line);
  overflow: hidden;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow: inset 0 3px 6px rgba(0, 0, 0, .28), 0 4px 0 rgba(42, 21, 12, .2);
}
.mg-page .mg-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  background: linear-gradient(180deg, #8FD488, #5FA85B);
  border-left: 2.5px solid #2A150C;
  border-right: 2.5px solid #2A150C;
  box-shadow: inset 0 0 12px rgba(255, 250, 215, .45);
}
.mg-zone-mid {
  position: absolute;
  left: 50%;
  top: 6px;
  bottom: 6px;
  width: 2px;
  transform: translateX(-1px);
  background: rgba(255, 253, 240, .75);
  border-radius: 2px;
}
.mg-page .mg-marker {
  position: absolute;
  top: 3px;
  bottom: 3px;
  width: 12px;
  margin-left: -6px;
  background: linear-gradient(180deg, #FFFDF8, #F5CE62);
  border: 2.5px solid #2A150C;
  border-radius: 999px;
  box-shadow: 0 0 12px rgba(255, 232, 160, .85);
  pointer-events: none;
  will-change: left;
}
.mg-track-ends {
  display: flex;
  justify-content: space-between;
  font-size: .68rem;
  font-weight: 800;
  letter-spacing: .05em;
  text-transform: uppercase;
  color: #7D5A45;
}

/* ---------- hunt grid ---------- */
.mg-hunt-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.mg-hunt-pips {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.mg-hunt-pip {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: #EFE0C8;
}
.mg-hunt-pip.is-on {
  background: #6EA86B;
  box-shadow: 0 0 0 2px rgba(110, 168, 107, .35);
}
.mg-page .mg-grid {
  display: grid;
  gap: 8px;
  max-width: 460px;
  width: 100%;
  margin: 0 auto;
}
.mg-page .mg-cell {
  height: 64px;
  border-radius: 14px;
  border: 2.5px solid var(--line);
  background: #2C1D16;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 900;
  font-size: 1.18rem;
  color: #D8C5A8;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow: 0 3px 0 rgba(20, 10, 6, .35);
  transition: transform .1s ease, background .12s ease, border-color .12s ease;
}
.mg-page .mg-cell:hover {
  background: #3F2A1F;
  transform: translateY(-1px);
}
.mg-page .mg-cell.is-bugnow {
  background: #47281F;
  color: #FFD166;
  border-color: #DFAE5F;
}
.mg-page .mg-cell.is-on {
  background: #2F6A3B;
  color: #FFFDF8;
  border-color: #9FD99A;
  transform: scale(1.06);
}
.mg-page .mg-cell.is-wrong {
  background: #7D2626;
  border-color: #EE8FA1;
  color: #FFFDF8;
  animation: mgShake .24s ease;
}

/* ---------- summary & payout screens ---------- */
.mg-result-grid {
  display: grid;
  grid-template-columns: 128px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.mg-result-face {
  width: 124px;
  height: 136px;
  border-radius: 16px;
  overflow: hidden;
  border: 2.5px solid var(--line);
  background: #FFF9EE;
  box-shadow: 0 4px 0 rgba(42, 21, 12, .22);
}
.mg-result-face img,
.mg-result-face svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 18%;
  display: block;
}
.mg-result-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.mg-scorecard {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.mg-stat-box {
  background: #FFFDF8;
  border: 2px solid rgba(42, 21, 12, .35);
  border-radius: 14px;
  padding: 8px 6px;
  text-align: center;
}
.mg-stat-box b {
  display: block;
  font-family: var(--font-display);
  font-weight: 900;
  font-size: 1.24rem;
  color: #3A2418;
  line-height: 1.1;
}
.mg-stat-box span {
  font-size: .64rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: .06em;
  color: #7D5A45;
}
.mg-friend-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.mg-friend-card {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 6px;
  border-radius: 999px;
  border: 2px solid var(--line);
  background: #E4F2FB;
  color: #24384B;
  font-size: .82rem;
  font-weight: 800;
}
.mg-friend-card .mini-portrait {
  width: 34px;
  height: 34px;
  border-width: 2px;
  box-shadow: none;
}

/* ---------- how-to-play modal ---------- */
.mg-modal {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 16px;
}
.mg-modal[hidden] { display: none; }
.mg-modal-bg {
  position: fixed;
  inset: 0;
  background: rgba(30, 16, 10, .62);
  backdrop-filter: blur(3px);
}
.mg-modal-card {
  position: relative;
  z-index: 1;
  width: min(520px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  background: linear-gradient(180deg, #FFF9EE, #F7E8D0);
  color: #3A2418;
  border: 2.5px solid var(--line);
  border-radius: 22px;
  padding: 20px 22px 18px;
  box-shadow: 0 8px 0 rgba(20, 10, 6, .34), 0 22px 40px rgba(20, 10, 6, .4);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mg-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.mg-modal-head h3 {
  font-size: 1.3rem;
  color: #3A2418;
}
.mg-close-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: var(--pvio, #E3D7F7);
  color: #3A2418;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 2px 0 var(--line);
}
.mg-close-btn:hover { background: var(--pvio-d, #C6B0EA); }
.mg-how-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: .9rem;
  color: #4B2A23;
}
.mg-key-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 10px;
  background: #FFFDF8;
  border: 2px dashed rgba(42, 21, 12, .35);
  border-radius: 14px;
  padding: 10px 12px;
  font-size: .78rem;
  color: #4B2A23;
}
.mg-key-grid kbd {
  display: inline-block;
  font-family: var(--font-body);
  font-weight: 800;
  font-size: .7rem;
  padding: 1px 6px;
  border-radius: 6px;
  border: 1.5px solid var(--line);
  background: #F7E8D0;
  color: #3A2418;
  margin-right: 4px;
}

/* ---------- responsive down to 390px phones ---------- */
@media (max-width: 760px) {
  .mg-page .game-card { padding: 14px 14px 18px; }
  .mg-hud { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .mg-intro-grid { grid-template-columns: 1fr; }
  .mg-hero-card { order: -1; flex-direction: row; text-align: left; align-items: center; gap: 12px; padding: 12px; }
  .mg-hero-frame { width: 84px; height: 92px; flex: none; }
  .mg-hero-meta { display: flex; flex-direction: column; gap: 5px; min-width: 0; flex: 1; }
  .mg-cast-strip { justify-content: flex-start; }
  .mg-rule-cards { grid-template-columns: 1fr; }
  .mg-result-grid { grid-template-columns: 1fr; }
  .mg-result-face { width: 96px; height: 106px; margin: 0 auto; }
  .mg-scorecard { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mg-viewport { height: 174px; }
}
@media (max-width: 480px) {
  .mg-parchment { padding: 14px 13px; }
  .mg-hud-tile { padding: 7px 9px; }
  .mg-hud-val { font-size: .95rem; }
  .mg-viewport { height: 152px; }
  .mg-kbd { display: none; }
  .mg-page .mg-opt { padding: 10px 12px; min-height: 52px; }
  .mg-page .mg-tile { min-height: 68px; font-size: .92rem; padding: 8px 6px; }
  .mg-page .mg-cell { height: 54px; font-size: 1.04rem; }
  .mg-react-face { width: 50px; height: 56px; }
  .mg-tool-btn { padding: 6px 10px; font-size: .74rem; }
  .mg-key-grid { grid-template-columns: 1fr; }
}

@media (prefers-reduced-motion: reduce) {
  .mg-parchment.is-shake,
  .mg-page .mg-tile.is-wrong,
  .mg-page .mg-cell.is-wrong { animation: none !important; }
}
`;
    document.head.appendChild(style);
  }

  /* ---------------- 14 Bespoke 60fps Canvas Scene Renderer ---------------- */
  const THEME_LABELS = {
    antique:   'Antique Shop Counter',
    cubs:      'Ancient Ruins',
    detective: 'Rewind · Flower Shop Door',
    gulls:     'Shoreline · Listening to Gulls',
    hallpass:  'Classroom · Passing the Note',
    nyx:       'Moonlit Forest Trail',
    openmic:   'Flynn’s Tavern Stage',
    possie:    'Miss Possie’s Kitchen',
    quiz:      'Magical Science Classroom',
    recess:    'School Corridor Doorway',
    roots:     'Mermaid Lake · Singing Roots',
    talia:     'The Library Stacks',
    tulips:    'Nina’s Soul-Colour Garden',
    vanessa:   'Vanessa’s Workbench',
  };

  function detectTheme(config) {
    if (config && config.theme) return config.theme;
    const file = (location.pathname.split('/').pop() || '').replace(/\.html$/i, '').toLowerCase();
    if (THEME_LABELS[file]) return file;
    const place = String((config && config.place) || '').toLowerCase();
    if (place.includes('antique')) return 'antique';
    if (place.includes('ruins')) return 'cubs';
    if (place.includes('police')) return 'detective';
    if (place.includes('beach')) return 'gulls';
    if (place.includes('forest')) return 'nyx';
    if (place.includes('tavern')) return 'openmic';
    if (place.includes('lake')) return 'roots';
    if (place.includes('library')) return 'talia';
    if (place.includes('nina')) return 'tulips';
    return 'antique';
  }

  const Scene = (() => {
    let canvas = null, ctx = null, rafId = 0, lastTs = 0, t = 0;
    let theme = 'antique';
    let state = {
      activeTile: -1,
      tileFlash: 0,
      tileColors: [],
      timingPos: 50,
      timingZone: [40, 60],
      shooName: '',
      pulse: 0,
      pulseKind: 'ok',
      streak: 0,
      mode: 'intro',
      particles: [],
      popups: [],
    };

    function mount(el, themeName) {
      unmount();
      canvas = el;
      theme = themeName || 'antique';
      if (!canvas || !canvas.getContext) return;
      ctx = canvas.getContext('2d');
      resize();
      lastTs = performance.now();
      if (reducedMotion) {
        draw();
      } else {
        rafId = requestAnimationFrame(loop);
      }
    }

    window.addEventListener('resize', () => {
      if (canvas) {
        resize();
        if (reducedMotion) draw();
      }
    });

    function unmount() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      canvas = null;
      ctx = null;
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width || 600));
      const h = Math.max(140, Math.round(rect.height || 200));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnBurst(kind, label) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || 600;
      const h = rect.height || 200;
      const cx = w * (0.32 + Math.random() * 0.36);
      const cy = h * 0.48;
      state.pulse = 1;
      state.pulseKind = kind;
      const palette = kind === 'ok'
        ? ['#F5CE62', '#9FD99A', '#F9D3DD', '#CFE6F7', '#FFF8E8']
        : (kind === 'bad' ? ['#EE8FA1', '#D96B52', '#F7C6A3'] : ['#CFE6F7', '#E3D7F7', '#F5CE62']);
      const count = reducedMotion ? 0 : (kind === 'win' ? 38 : (kind === 'ok' ? 18 : 10));
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.4;
        const spd = 45 + Math.random() * 115;
        state.particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 3 + Math.random() * 4.5,
          color: palette[i % palette.length],
          life: 1,
          decay: 0.9 + Math.random() * 0.7,
          shape: (theme === 'openmic' && kind === 'ok') ? 'note' : (i % 3 === 0 ? 'star' : 'dot'),
        });
      }
      if (label) {
        state.popups.push({
          x: w * 0.5,
          y: h * 0.54,
          text: label,
          color: kind === 'bad' ? '#FFD5DA' : '#FFF7DF',
          life: 1,
        });
      }
      if (reducedMotion) draw();
    }

    function setTile(idx, colors) {
      state.activeTile = idx;
      state.tileFlash = idx >= 0 ? 1 : 0;
      if (colors) state.tileColors = colors;
      if (reducedMotion) draw();
    }

    function setTiming(pos, zone) {
      state.timingPos = pos;
      if (zone) state.timingZone = zone;
      if (reducedMotion) draw();
    }

    function setMeta(patch) {
      Object.assign(state, patch);
      if (reducedMotion) draw();
    }

    function loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      t += dt;
      if (state.pulse > 0) state.pulse = Math.max(0, state.pulse - dt * 2.2);
      if (state.tileFlash > 0) state.tileFlash = Math.max(0, state.tileFlash - dt * 2.4);
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y -= 28 * dt;
        pop.life -= 0.85 * dt;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }
      resize();
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function drawStar(c, x, y, r) {
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        c.lineTo(x + Math.cos(a + Math.PI / 4) * (r * 0.35), y + Math.sin(a + Math.PI / 4) * (r * 0.35));
      }
      c.closePath();
      c.fill();
    }

    function draw() {
      if (!ctx || !canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.clearRect(0, 0, w, h);

      /* Dispatch to bespoke theme art */
      if (theme === 'antique') drawAntique(ctx, w, h);
      else if (theme === 'cubs') drawCubs(ctx, w, h);
      else if (theme === 'detective') drawDetective(ctx, w, h);
      else if (theme === 'gulls') drawGulls(ctx, w, h);
      else if (theme === 'hallpass') drawHallpass(ctx, w, h);
      else if (theme === 'nyx') drawNyx(ctx, w, h);
      else if (theme === 'openmic') drawOpenMic(ctx, w, h);
      else if (theme === 'possie') drawPossie(ctx, w, h);
      else if (theme === 'quiz') drawQuiz(ctx, w, h);
      else if (theme === 'recess') drawRecess(ctx, w, h);
      else if (theme === 'roots') drawRoots(ctx, w, h);
      else if (theme === 'talia') drawTalia(ctx, w, h);
      else if (theme === 'tulips') drawTulips(ctx, w, h);
      else if (theme === 'vanessa') drawVanessa(ctx, w, h);
      else drawAntique(ctx, w, h);

      /* Hit/miss soft rim glow */
      if (state.pulse > 0.01) {
        ctx.save();
        ctx.globalAlpha = state.pulse * 0.28;
        ctx.fillStyle = state.pulseKind === 'bad' ? '#E86A7A' : '#F5CE62';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      /* Reactive particles */
      for (const p of state.particles) {
        ctx.save();
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          drawStar(ctx, p.x, p.y, p.size * 1.4);
        } else if (p.shape === 'note') {
          ctx.font = `700 ${Math.round(p.size * 3)}px Georgia, serif`;
          ctx.fillText('♪', p.x, p.y);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      /* Floating praise / feedback popups */
      for (const pop of state.popups) {
        ctx.save();
        ctx.globalAlpha = clamp(pop.life, 0, 1);
        ctx.font = '900 18px Fraunces, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(42, 21, 12, 0.85)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }

    /* ---- 1. Antique Shop ---- */
    function drawAntique(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2B1926');
      bg.addColorStop(0.65, '#4A2B24');
      bg.addColorStop(1, '#331D15');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Velvet curtains */
      c.fillStyle = '#5D293A';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(22 + i * 26, h * 0.35, 22, h * 0.55, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.ellipse(w - 22 - i * 26, h * 0.35, 22, h * 0.55, 0, 0, Math.PI * 2);
        c.fill();
      }
      /* Warm brass lamp glow */
      const flicker = 0.92 + Math.sin(t * 4.5) * 0.08;
      const glow = c.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, w * 0.36 * flicker);
      glow.addColorStop(0, 'rgba(255, 224, 150, 0.42)');
      glow.addColorStop(1, 'rgba(255, 224, 150, 0)');
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);

      /* Antique shelf & wood counter */
      c.fillStyle = '#6A3F24';
      c.fillRect(0, h * 0.74, w, h * 0.26);
      c.strokeStyle = '#2A150C';
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, h * 0.74); c.lineTo(w, h * 0.74); c.stroke();

      /* Silhouettes of curios on counter (candle, mirror, key) */
      c.fillStyle = '#DFAE5F';
      c.fillRect(w * 0.28, h * 0.55, 12, h * 0.19);
      c.beginPath();
      c.ellipse(w * 0.28 + 6, h * 0.51, 5, 9 * flicker, 0, 0, Math.PI * 2);
      c.fillStyle = '#FFE8A3';
      c.fill();

      /* Ornate oval mirror */
      c.strokeStyle = '#DFAE5F';
      c.lineWidth = 4;
      c.fillStyle = 'rgba(207, 230, 247, 0.22)';
      c.beginPath(); c.ellipse(w * 0.5, h * 0.49, 28, 36, 0, 0, Math.PI * 2); c.fill(); c.stroke();

      /* Little bat Spooky hanging top-right */
      const wing = Math.sin(t * (state.pulse > 0 ? 14 : 2.6)) * 6;
      const bx = w * 0.76, by = h * 0.24 + Math.sin(t * 1.8) * 3;
      c.fillStyle = '#1E1420';
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(bx - 18, by - 10 + wing, bx - 26, by + 6 + wing);
      c.quadraticCurveTo(bx - 12, by + 10, bx, by + 6);
      c.quadraticCurveTo(bx + 12, by + 10, bx + 26, by + 6 + wing);
      c.quadraticCurveTo(bx + 18, by - 10 + wing, bx, by);
      c.fill();
      c.fillStyle = '#F5CE62';
      c.fillRect(bx - 4, by + 1, 2.5, 2.5);
      c.fillRect(bx + 2, by + 1, 2.5, 2.5);

      /* Floating golden dust motes */
      for (let i = 0; i < 16; i++) {
        const mx = ((i * 79 + t * 14) % (w + 20)) - 10;
        const my = h * 0.16 + ((i * 41) % (h * 0.56)) + Math.sin(t * 1.6 + i) * 7;
        c.fillStyle = i % 2 ? 'rgba(245, 206, 98, 0.55)' : 'rgba(227, 215, 247, 0.45)';
        drawStar(c, mx, my, 3 + (i % 3));
      }
    }

    /* ---- 2. Ancient Ruins (Cubs) ---- */
    function drawCubs(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#22223B');
      bg.addColorStop(0.65, '#3E3654');
      bg.addColorStop(1, '#3D342E');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Moon */
      c.fillStyle = '#FFF5D6';
      c.beginPath(); c.arc(w * 0.82, h * 0.24, 24, 0, Math.PI * 2); c.fill();

      /* Stone arches */
      c.fillStyle = '#574E5E';
      c.fillRect(w * 0.1, h * 0.28, 28, h * 0.52);
      c.fillRect(w * 0.34, h * 0.34, 24, h * 0.46);
      c.fillRect(w * 0.62, h * 0.3, 26, h * 0.5);
      c.fillRect(w * 0.08, h * 0.24, w * 0.3, 14);

      /* Mossy ruin floor */
      c.fillStyle = '#4B5741';
      c.fillRect(0, h * 0.76, w, h * 0.24);

      /* Glowing crystal clusters */
      const crystals = [[0.22, '#CFE6F7'], [0.5, '#E3D7F7'], [0.76, '#F9D3DD']];
      crystals.forEach(([px, col], idx) => {
        const pulse = 0.65 + 0.35 * Math.sin(t * 2.4 + idx * 1.9);
        const cx = w * px, cy = h * 0.78;
        const g = c.createRadialGradient(cx, cy - 18, 4, cx, cy - 18, 44 * pulse);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(227,215,247,0)');
        c.save(); c.globalAlpha = 0.45; c.fillStyle = g; c.fillRect(cx - 50, cy - 68, 100, 80); c.restore();
        c.fillStyle = col;
        c.beginPath(); c.moveTo(cx - 12, cy); c.lineTo(cx - 4, cy - 36); c.lineTo(cx + 6, cy); c.fill();
        c.beginPath(); c.moveTo(cx + 2, cy); c.lineTo(cx + 12, cy - 26); c.lineTo(cx + 20, cy); c.fill();
      });

      /* Fireflies */
      for (let i = 0; i < 14; i++) {
        const fx = (w * (0.08 + (i * 0.068))) + Math.sin(t * 1.3 + i) * 14;
        const fy = h * 0.25 + Math.cos(t * 1.1 + i * 2) * 28 + (i % 3) * 16;
        c.fillStyle = 'rgba(255, 236, 165, 0.78)';
        c.beginPath(); c.arc(fx, fy, 2.4, 0, Math.PI * 2); c.fill();
      }
    }

    /* ---- 3. Detective (Time Rewind) ---- */
    function drawDetective(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#23283A');
      bg.addColorStop(1, '#4B352D');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Giant pocket watch clockwork spinning backwards! */
      const cx = w * 0.5, cy = h * 0.52, r = Math.min(w, h) * 0.38;
      c.save();
      c.strokeStyle = 'rgba(223, 174, 95, 0.45)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, r * 0.82, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
        c.lineTo(cx + Math.cos(a) * r * 0.96, cy + Math.sin(a) * r * 0.96);
        c.stroke();
      }
      /* Rewinding hands */
      const spd = state.tileFlash > 0 ? -5.5 : -1.2;
      c.strokeStyle = '#F5CE62';
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(t * spd) * r * 0.66, cy + Math.sin(t * spd) * r * 0.66); c.stroke();
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(t * spd * 0.3) * r * 0.44, cy + Math.sin(t * spd * 0.3) * r * 0.44); c.stroke();
      c.restore();

      /* Drifting rose petals */
      for (let i = 0; i < 12; i++) {
        const px = ((i * 63 - t * 22) % (w + 30) + w + 30) % (w + 30) - 15;
        const py = h * 0.2 + ((i * 29) % (h * 0.6)) + Math.sin(t * 2 + i) * 10;
        c.save();
        c.translate(px, py);
        c.rotate(t + i);
        c.fillStyle = 'rgba(240, 130, 152, 0.72)';
        c.beginPath(); c.ellipse(0, 0, 6, 3.2, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    }

    /* ---- 4. Beach / Gulls ---- */
    function drawGulls(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#F5C99C');
      bg.addColorStop(0.5, '#A9C8D9');
      bg.addColorStop(0.55, '#4A7D96');
      bg.addColorStop(1, '#2D556B');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Sun over horizon */
      c.fillStyle = 'rgba(255, 245, 210, 0.85)';
      c.beginPath(); c.arc(w * 0.78, h * 0.44, 24, 0, Math.PI * 2); c.fill();

      /* Layered rolling waves */
      for (let layer = 0; layer < 3; layer++) {
        c.beginPath();
        const baseY = h * (0.58 + layer * 0.13);
        c.moveTo(0, h);
        for (let x = 0; x <= w; x += 18) {
          const y = baseY + Math.sin(x * 0.02 + t * (1.8 + layer * 0.6) + layer) * (5 + layer * 2);
          c.lineTo(x, y);
        }
        c.lineTo(w, h);
        c.closePath();
        c.fillStyle = ['#4E849E', '#3A6A82', '#2B5368'][layer];
        c.fill();
      }

      /* Three gulls matching the 3 words (storm, west, fish) */
      const words = ['storm', 'west', 'fish'];
      for (let i = 0; i < 3; i++) {
        const active = state.activeTile === i && state.tileFlash > 0.1;
        const gx = w * (0.22 + i * 0.28) + Math.sin(t * 1.2 + i * 2) * 14;
        const gy = h * (0.28 + (i % 2) * 0.08) + Math.cos(t * 1.9 + i) * 6 - (active ? 10 : 0);
        const flap = Math.sin(t * (active ? 12 : 4.2) + i) * 7;
        c.save();
        c.strokeStyle = active ? '#FFF9D6' : '#2A150C';
        c.lineWidth = active ? 3.5 : 2.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(gx - 18, gy + flap);
        c.quadraticCurveTo(gx - 8, gy - 10, gx, gy);
        c.quadraticCurveTo(gx + 8, gy - 10, gx + 18, gy + flap);
        c.stroke();
        if (active) {
          c.font = '800 13px Fraunces, Georgia, serif';
          c.textAlign = 'center';
          c.fillStyle = '#FFF9E8';
          c.fillText(words[i] + '!', gx, gy - 14);
        }
        c.restore();
      }
    }

    /* ---- 5. Hall Pass (Classroom) ---- */
    function drawHallpass(c, w, h) {
      c.fillStyle = '#533622';
      c.fillRect(0, 0, w, h);
      /* Chalkboard */
      c.fillStyle = '#2F4A3C';
      c.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.56);
      c.strokeStyle = '#8C5B36';
      c.lineWidth = 6;
      c.strokeRect(w * 0.08, h * 0.1, w * 0.84, h * 0.56);

      /* Portal coffee mug on teacher desk */
      const mx = w * 0.18, my = h * 0.66;
      c.fillStyle = '#F7E8D0';
      c.fillRect(mx - 12, my - 22, 24, 26);
      c.strokeStyle = '#2A150C'; c.lineWidth = 2; c.strokeRect(mx - 12, my - 22, 24, 26);
      /* Swirling purple portal steam */
      c.strokeStyle = '#E3D7F7';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(mx, my - 30 + Math.sin(t * 2) * 3, 7, 0, Math.PI * 1.6);
      c.stroke();

      /* Flying origami paper note synchronized with timingPos */
      const p = clamp(state.timingPos / 100, 0, 1);
      const nx = w * (0.14 + p * 0.72);
      const ny = h * 0.42 - Math.sin(p * Math.PI) * 36;
      const inZone = state.timingPos >= state.timingZone[0] && state.timingPos <= state.timingZone[1];
      c.save();
      c.translate(nx, ny);
      c.rotate(Math.sin(t * 4) * 0.08);
      c.fillStyle = inZone ? '#FFF7C2' : '#FFFDF8';
      c.strokeStyle = '#2A150C';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-16, 4); c.lineTo(18, -4); c.lineTo(-10, 12); c.closePath();
      c.fill(); c.stroke();
      c.restore();

      /* Target zone chalk bracket on board */
      const zx1 = w * (0.14 + (state.timingZone[0] / 100) * 0.72);
      const zx2 = w * (0.14 + (state.timingZone[1] / 100) * 0.72);
      c.fillStyle = 'rgba(159, 217, 154, 0.22)';
      c.fillRect(zx1, h * 0.14, Math.max(8, zx2 - zx1), h * 0.48);
    }

    /* ---- 6. Nyx (Forest Tracking + Archery) ---- */
    function drawNyx(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#1B2735');
      bg.addColorStop(0.7, '#2A3F3B');
      bg.addColorStop(1, '#263022');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Moon */
      c.fillStyle = '#E8EEF5';
      c.beginPath(); c.arc(w * 0.16, h * 0.24, 20, 0, Math.PI * 2); c.fill();

      /* Pine tree silhouettes */
      c.fillStyle = '#1D2C26';
      for (let i = 0; i < 9; i++) {
        const tx = w * (0.04 + i * 0.12);
        const th = 56 + (i % 3) * 20;
        c.beginPath();
        c.moveTo(tx, h * 0.8 - th);
        c.lineTo(tx - 24, h * 0.8);
        c.lineTo(tx + 24, h * 0.8);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#2A3826';
      c.fillRect(0, h * 0.78, w, h * 0.22);

      if (state.mode === 'timing') {
        /* Straw archery target */
        const cx = w * 0.5, cy = h * 0.52;
        [36, 26, 16, 7].forEach((rad, i) => {
          c.fillStyle = ['#E4C78F', '#FFFDF8', '#5B8FD0', '#D95B5B'][i];
          c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.fill();
        });
        /* Moving aiming reticle */
        const rx = w * (0.2 + (state.timingPos / 100) * 0.6);
        c.strokeStyle = '#F5CE62';
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(rx, cy, 11, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(rx - 15, cy); c.lineTo(rx + 15, cy); c.moveTo(rx, cy - 15); c.lineTo(rx, cy + 15); c.stroke();
      } else {
        /* Glowing forest footprints for sequence */
        const dirs = ['↑', '→', '↓', '←'];
        dirs.forEach((d, i) => {
          const active = state.activeTile === i && state.tileFlash > 0.1;
          const fx = w * (0.2 + i * 0.2);
          const fy = h * 0.56 + Math.sin(t * 2 + i) * 4;
          c.fillStyle = active ? '#F5CE62' : 'rgba(207, 230, 247, 0.35)';
          c.beginPath(); c.arc(fx, fy, active ? 20 : 14, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#1B2735';
          c.font = '900 16px Fraunces, Georgia, serif';
          c.textAlign = 'center';
          c.fillText(d, fx, fy + 6);
        });
      }
    }

    /* ---- 7. Open Mic (Flynn's Tavern) ---- */
    function drawOpenMic(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2B1810');
      bg.addColorStop(0.7, '#54301B');
      bg.addColorStop(1, '#3D2112');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Warm Edison string lights */
      c.strokeStyle = '#2A150C';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 22); c.quadraticCurveTo(w * 0.5, 44, w, 22); c.stroke();
      for (let i = 1; i <= 7; i++) {
        const lx = (w / 8) * i;
        const ly = 22 + Math.sin((i / 8) * Math.PI) * 16;
        const glow = c.createRadialGradient(lx, ly + 4, 2, lx, ly + 4, 24);
        glow.addColorStop(0, 'rgba(255, 224, 140, 0.85)');
        glow.addColorStop(1, 'rgba(255, 224, 140, 0)');
        c.fillStyle = glow;
        c.fillRect(lx - 24, ly - 20, 48, 48);
        c.fillStyle = '#FFF5CC';
        c.beginPath(); c.arc(lx, ly + 4, 4.5, 0, Math.PI * 2); c.fill();
      }

      /* Guitar soundhole + 4 vibrating strings (Am, D, G, C) */
      c.fillStyle = '#22120B';
      c.beginPath(); c.arc(w * 0.5, h * 0.58, 34, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#DFAE5F'; c.lineWidth = 3;
      c.beginPath(); c.arc(w * 0.5, h * 0.58, 40, 0, Math.PI * 2); c.stroke();

      const cols = ['#E6D7F0', '#F7E2C0', '#DCE6C8', '#CFE4EF'];
      for (let i = 0; i < 4; i++) {
        const sy = h * (0.45 + i * 0.09);
        const active = state.activeTile === i && state.tileFlash > 0.05;
        const amp = active ? 8 * state.tileFlash * Math.sin(t * 48) : 0;
        c.strokeStyle = active ? cols[i] : 'rgba(249, 237, 219, 0.5)';
        c.lineWidth = active ? 3.5 : 1.8;
        c.beginPath();
        c.moveTo(w * 0.06, sy);
        c.quadraticCurveTo(w * 0.5, sy + amp, w * 0.94, sy);
        c.stroke();
      }
    }

    /* ---- 8. Miss Possie's Kitchen ---- */
    function drawPossie(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#5A3222');
      bg.addColorStop(0.65, '#7E4D31');
      bg.addColorStop(1, '#4C2D1B');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Warm glowing oven window */
      const glow = 0.88 + Math.sin(t * 3.8) * 0.12;
      c.fillStyle = '#331D14';
      c.fillRect(w * 0.12, h * 0.24, 90, 74);
      c.fillStyle = `rgba(242, 165, 65, ${0.65 * glow})`;
      c.fillRect(w * 0.12 + 8, h * 0.24 + 8, 74, 52);

      /* Countertop & mixing bowl */
      c.fillStyle = '#E8D3B5';
      c.fillRect(0, h * 0.72, w, h * 0.28);
      const bx = w * 0.54, by = h * 0.72;
      c.fillStyle = '#F9D3DD';
      c.strokeStyle = '#2A150C'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(bx, by - 10, 34, 0, Math.PI); c.closePath(); c.fill(); c.stroke();

      /* Rising warm steam curls */
      c.strokeStyle = 'rgba(255, 249, 238, 0.55)';
      c.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const sx = bx - 16 + i * 16;
        const phase = (t * 0.8 + i * 0.35) % 1;
        c.beginPath();
        c.moveTo(sx, by - 22 - phase * 26);
        c.quadraticCurveTo(sx + Math.sin(t * 3 + i) * 7, by - 36 - phase * 26, sx, by - 50 - phase * 26);
        c.stroke();
      }

      /* Playful cat silhouette peeking when Mittens is on the counter */
      if (state.shooName) {
        const cx = w * 0.78, cy = h * 0.64 + Math.sin(t * 5) * 3;
        c.fillStyle = '#FFF7EB';
        c.strokeStyle = '#2A150C'; c.lineWidth = 2;
        c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(cx - 14, cy - 10); c.lineTo(cx - 16, cy - 26); c.lineTo(cx - 4, cy - 16); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(cx + 14, cy - 10); c.lineTo(cx + 16, cy - 26); c.lineTo(cx + 4, cy - 16); c.fill(); c.stroke();
      }
    }

    /* ---- 9. Magical Science Quiz ---- */
    function drawQuiz(c, w, h) {
      c.fillStyle = '#263B32';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#6B4226';
      c.lineWidth = 10;
      c.strokeRect(5, 5, w - 10, h - 10);

      /* Chalk arcane rings & stars */
      c.save();
      c.translate(w * 0.5, h * 0.5);
      c.rotate(t * 0.25);
      c.strokeStyle = 'rgba(255, 245, 214, 0.32)';
      c.lineWidth = 2;
      c.setLineDash([6, 6]);
      c.beginPath(); c.arc(0, 0, 56, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.stroke();
      c.restore();

      /* Floating chalk symbols */
      const syms = ['✦', '✧', '☽', '☆', '◈'];
      for (let i = 0; i < 10; i++) {
        const sx = w * (0.1 + i * 0.088);
        const sy = h * 0.24 + Math.sin(t * 1.4 + i) * 14 + (i % 2) * 44;
        c.fillStyle = 'rgba(249, 237, 219, 0.48)';
        c.font = '700 15px Georgia, serif';
        c.fillText(syms[i % syms.length], sx, sy);
      }

      /* Brush Buddy ferret paw prints scurrying along the bottom ledge */
      for (let i = 0; i < 6; i++) {
        const px = ((i * 90 + t * 32) % (w + 40)) - 20;
        const py = h * 0.82 + (i % 2 ? -4 : 4);
        c.fillStyle = 'rgba(255, 249, 238, 0.45)';
        c.beginPath(); c.arc(px, py, 4, 0, Math.PI * 2); c.fill();
      }
    }

    /* ---- 10. Recess (Bucket Drop) ---- */
    function drawRecess(c, w, h) {
      c.fillStyle = '#5C3A24';
      c.fillRect(0, 0, w, h);
      /* Hallway doorway arch */
      c.fillStyle = '#382217';
      c.fillRect(w * 0.34, h * 0.26, w * 0.32, h * 0.74);
      c.strokeStyle = '#DFAE5F'; c.lineWidth = 3;
      c.strokeRect(w * 0.34, h * 0.26, w * 0.32, h * 0.74);

      /* Rope & swinging bucket synchronized with timingPos */
      const bx = w * (0.14 + (state.timingPos / 100) * 0.72);
      const by = h * 0.3;
      c.strokeStyle = '#E5C9A4'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx, by); c.stroke();
      c.fillStyle = '#CFE6F7';
      c.strokeStyle = '#2A150C'; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(bx - 16, by); c.lineTo(bx + 16, by); c.lineTo(bx + 12, by + 26); c.lineTo(bx - 12, by + 26);
      c.closePath(); c.fill(); c.stroke();

      /* Jin's floating hum waves */
      c.strokeStyle = 'rgba(227, 215, 247, 0.5)';
      c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const y = h * (0.45 + i * 0.14);
        c.beginPath();
        for (let x = 16; x < w * 0.28; x += 8) {
          const wy = y + Math.sin(x * 0.12 - t * 5 + i) * 4;
          if (x === 16) c.moveTo(x, wy); else c.lineTo(x, wy);
        }
        c.stroke();
      }
    }

    /* ---- 11. Roots & Songs (Mermaid Lake) ---- */
    function drawRoots(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#223648');
      bg.addColorStop(0.55, '#2E5466');
      bg.addColorStop(1, '#1D3A46');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* Rippling lake rings */
      c.strokeStyle = 'rgba(207, 230, 247, 0.26)';
      c.lineWidth = 1.8;
      for (let i = 0; i < 4; i++) {
        const r = ((t * 28 + i * 32) % 120) + 12;
        c.beginPath();
        c.ellipse(w * 0.5, h * 0.68, r * 1.4, r * 0.34, 0, 0, Math.PI * 2);
        c.stroke();
      }

      /* 6 glowing root/nature nodes matching tiles */
      const cols = ['#C9B4A0', '#BFDCC4', '#D9D6D0', '#F3D6DC', '#DCE6C8', '#F5D69C'];
      for (let i = 0; i < 6; i++) {
        const active = state.activeTile === i && state.tileFlash > 0.08;
        const nx = w * (0.14 + i * 0.144);
        const ny = h * 0.52 + Math.sin(t * 2 + i) * 6;
        c.fillStyle = active ? '#FFF9D6' : cols[i];
        c.beginPath(); c.arc(nx, ny, active ? 16 : 9, 0, Math.PI * 2); c.fill();
      }
    }

    /* ---- 12. Talia's Library ---- */
    function drawTalia(c, w, h) {
      c.fillStyle = '#2B1B18';
      c.fillRect(0, 0, w, h);

      /* Bookshelf rows */
      const bookColors = ['#8C3B3B', '#3B5C6E', '#5E4B78', '#7D5C34', '#4B6B4F'];
      for (let row = 0; row < 3; row++) {
        const y = 14 + row * 56;
        c.fillStyle = '#4A2E1E';
        c.fillRect(0, y + 40, w, 8);
        for (let x = 10; x < w - 10; x += 18) {
          c.fillStyle = bookColors[(x + row * 7) % bookColors.length];
          const bh = 28 + ((x * 3 + row) % 10);
          c.fillRect(x, y + 40 - bh, 14, bh);
        }
      }

      /* Wrought-iron Forbidden Gate bars on right half */
      c.strokeStyle = 'rgba(20, 12, 10, 0.72)';
      c.lineWidth = 4;
      for (let x = w * 0.56; x < w; x += 24) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      }
      /* Arcane purple glow behind the gate */
      const g = c.createRadialGradient(w * 0.78, h * 0.5, 10, w * 0.78, h * 0.5, 90);
      g.addColorStop(0, `rgba(227, 215, 247, ${0.3 + Math.sin(t * 2.5) * 0.1})`);
      g.addColorStop(1, 'rgba(227, 215, 247, 0)');
      c.fillStyle = g;
      c.fillRect(w * 0.5, 0, w * 0.5, h);
    }

    /* ---- 13. Nina's Tulip Rows ---- */
    function drawTulips(c, w, h) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#3C2F4C');
      bg.addColorStop(0.66, '#5D486B');
      bg.addColorStop(0.68, '#4A3122');
      bg.addColorStop(1, '#321E14');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      /* 6 soul-colour tulips matching the 6 tile colours */
      const cols = ['#C9B4E6', '#A7E3DC', '#B9C9D9', '#E4E6EA', '#BFDCC4', '#F5D69C'];
      for (let i = 0; i < 6; i++) {
        const active = state.activeTile === i && state.tileFlash > 0.08;
        const tx = w * (0.13 + i * 0.148);
        const sway = Math.sin(t * 2 + i * 0.9) * 5;
        const topY = h * (active ? 0.34 : 0.44);
        /* Stem */
        c.strokeStyle = '#8FB989';
        c.lineWidth = 3.5;
        c.beginPath(); c.moveTo(tx, h * 0.74); c.quadraticCurveTo(tx + sway, h * 0.58, tx + sway * 1.4, topY); c.stroke();
        /* Glow */
        if (active) {
          const gl = c.createRadialGradient(tx + sway * 1.4, topY, 3, tx + sway * 1.4, topY, 32);
          gl.addColorStop(0, cols[i]); gl.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gl; c.fillRect(tx - 34, topY - 34, 68, 68);
        }
        /* Tulip cup */
        c.fillStyle = cols[i];
        c.strokeStyle = '#2A150C'; c.lineWidth = 2;
        c.beginPath();
        c.arc(tx + sway * 1.4, topY, active ? 15 : 11, 0, Math.PI);
        c.lineTo(tx + sway * 1.4 - (active ? 15 : 11), topY - 8);
        c.lineTo(tx + sway * 1.4, topY - 2);
        c.lineTo(tx + sway * 1.4 + (active ? 15 : 11), topY - 8);
        c.closePath(); c.fill(); c.stroke();
      }
    }

    /* ---- 14. Vanessa's Bug Hunt ---- */
    function drawVanessa(c, w, h) {
      c.fillStyle = '#1E1A24';
      c.fillRect(0, 0, w, h);

      /* Glowing circuit grid lines */
      c.strokeStyle = 'rgba(207, 230, 247, 0.14)';
      c.lineWidth = 1.5;
      for (let x = 20; x < w; x += 36) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      }
      for (let y = 20; y < h; y += 28) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      }

      /* Scrolling retro bracket code stream */
      c.font = '700 13px ui-monospace, monospace';
      for (let row = 0; row < 5; row++) {
        const x = ((t * (28 + row * 9) + row * 90) % (w + 120)) - 60;
        const y = 32 + row * 32;
        c.fillStyle = row === 2 ? 'rgba(245, 206, 98, 0.5)' : 'rgba(159, 217, 154, 0.32)';
        c.fillText('{ }  { }  }{  { }', x, y);
      }

      /* Daedalus robot visor pulsing on right */
      const rx = w * 0.82, ry = h * 0.52 + Math.sin(t * 3) * 4;
      c.fillStyle = '#5B4B6B';
      c.strokeStyle = '#CFE6F7'; c.lineWidth = 2.5;
      c.fillRect(rx - 26, ry - 18, 52, 34);
      c.strokeRect(rx - 26, ry - 18, 52, 34);
      const blink = Math.sin(t * 4) > -0.85;
      c.fillStyle = state.pulse > 0 ? '#9FD99A' : '#F5CE62';
      if (blink) {
        c.beginPath(); c.arc(rx - 10, ry - 1, 5, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(rx + 10, ry - 1, 5, 0, Math.PI * 2); c.fill();
      }
    }

    return { mount, unmount, spawnBurst, setTile, setTiming, setMeta };
  })();

  /* ---------------- Core Engine State ---------------- */
  let root, cfg, S;
  let keyBound = false;

  function MG_KEY() {
    return (cfg && cfg.saveKey) || ('mg:' + (location.pathname.split('/').pop() || 'game'));
  }
  function addTimer(t) { S.timers.push(t); return t; }
  function addRaf(id) { S.rafs.push(id); return id; }
  function clearTimers() {
    if (!S) return;
    S.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    S.timers = [];
    S.rafs.forEach(id => cancelAnimationFrame(id));
    S.rafs = [];
  }

  function getLeadChar() {
    const r = (cfg && cfg.reward) || {};
    return charOf(r.lead || (cfg && cfg.lead)) || (r.friends && r.friends[0] && charOf(r.friends[0][0])) || null;
  }

  function getCastChars() {
    const seen = new Set();
    const out = [];
    const add = (id) => {
      const c = charOf(id);
      if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); }
    };
    const lead = getLeadChar();
    if (lead) add(lead.id);
    if (cfg && Array.isArray(cfg.cast)) cfg.cast.forEach(add);
    if (cfg && cfg.reward && Array.isArray(cfg.reward.friends)) {
      cfg.reward.friends.forEach(([id]) => add(id));
    }
    return out;
  }

  function saveRun() {
    if (!S || !S.rounds || !S.rounds.length) return;
    if (safeApp().gameSave) {
      safeApp().gameSave(MG_KEY(), {
        rounds: S.rounds,
        idx: S.idx,
        right: S.right,
        wrong: S.wrong,
        score: S.score,
        streak: S.streak,
        bestStreak: S.bestStreak,
        results: S.results,
      });
    }
  }

  /* ---------------- Shared Shell (Topbar + HUD + Viewport + Modal) ---------------- */
  function roundPipsHTML() {
    const total = S.rounds.length || (cfg.build ? cfg.build.length : 0);
    let html = '<span class="mg-pips" aria-hidden="true">';
    for (let i = 0; i < total; i++) {
      let cls = '';
      if (S.results[i] === 'ok') cls = 'is-ok';
      else if (S.results[i] === 'bad') cls = 'is-bad';
      else if (S.phase === 'play' && i === S.idx) cls = 'is-now';
      html += `<span class="mg-pip ${cls}"></span>`;
    }
    html += '</span>';
    return html;
  }

  function shellTopHTML(statusText, statusClass = '') {
    const muted = SFX.isMuted();
    const showRestart = S.phase === 'play';
    return `
      <div class="mg-topbar">
        <span class="mg-status-pill ${statusClass}" id="mg-status-pill">
          <span class="mg-status-dot" aria-hidden="true"></span>
          <span id="mg-status-text">${esc(statusText)}</span>
        </span>
        <div class="mg-tools">
          <button class="mg-tool-btn" type="button" id="mg-how-btn" aria-haspopup="dialog">? How to play</button>
          <button class="mg-tool-btn" type="button" id="mg-mute-btn" aria-pressed="${muted ? 'true' : 'false'}" aria-label="${muted ? 'Unmute sound effects' : 'Mute sound effects'}">${muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
          ${showRestart ? `<button class="mg-tool-btn" type="button" id="mg-restart-btn" title="Start this run over">↺ Restart</button>` : ''}
        </div>
      </div>`;
  }

  function hudHTML() {
    const total = S.rounds.length || (cfg.build ? cfg.build.length : 0);
    const r = cfg.reward || {};
    const cur = S.phase === 'play' ? Math.min(S.idx + 1, total) : (S.phase === 'intro' ? 0 : total);
    const streakHot = S.streak >= 2 ? 'is-hot' : '';
    const wrongWarn = S.wrong > 0 && S.right === 0 && S.phase === 'play' ? 'is-warn' : '';
    return `
      <div class="mg-hud" role="region" aria-label="Game status">
        <div class="mg-hud-tile" id="mg-hud-round">
          <span class="mg-hud-label">Round</span>
          <span class="mg-hud-val">${cur} / ${total}</span>
          ${roundPipsHTML()}
        </div>
        <div class="mg-hud-tile ${wrongWarn}" id="mg-hud-score">
          <span class="mg-hud-label">Score</span>
          <span class="mg-hud-val" id="mg-score-val">${S.score}</span>
          <span class="mg-hud-sub" id="mg-tally-sub">right ${S.right} · wrong ${S.wrong}</span>
        </div>
        <div class="mg-hud-tile ${streakHot}" id="mg-hud-streak">
          <span class="mg-hud-label">Streak</span>
          <span class="mg-hud-val" id="mg-streak-val">×${S.streak}</span>
          <span class="mg-hud-sub">best ×${S.bestStreak}</span>
        </div>
        <div class="mg-hud-tile" id="mg-hud-purse">
          <span class="mg-hud-label">Purse</span>
          <span class="mg-hud-val">$${getWallet()}</span>
          <span class="mg-hud-sub">${r.amount ? `+$${r.amount} on finish` : 'storybook run'}</span>
        </div>
      </div>`;
  }

  function viewportHTML() {
    const label = (cfg && cfg.sceneLabel) || THEME_LABELS[S.theme] || (cfg && cfg.place) || 'Nowhere';
    return `
      <div class="mg-viewport" aria-hidden="true">
        <canvas class="mg-canvas" id="mg-canvas"></canvas>
        <span class="mg-scene-chip">✦ ${esc(label)}</span>
        <span class="mg-streak-float" id="mg-streak-float"${S.streak >= 2 ? '' : ' hidden'}>🔥 Streak ×${S.streak}</span>
      </div>`;
  }

  function howToModalHTML() {
    const types = new Set((cfg.build || []).map(x => x.type));
    const hasTimer = (cfg.build || []).some(x => x.timer);
    const hasShoo = (cfg.build || []).some(x => x.shoo);
    const hasFerret = (cfg.build || []).some(x => x.ferret);
    const hasFreeze = (cfg.build || []).some(x => x.freeze);
    const bullets = [];
    if (types.has('choice')) bullets.push('Pick the right answer from the cards (click/tap or press keys 1–9).');
    if (types.has('sequence')) bullets.push('Watch the sequence light up and listen to the notes, then repeat it in the exact same order. Tap “Show me again” (or press R) any time.');
    if (types.has('timing')) bullets.push('Watch the golden marker glide across the track and hit the button (or Space / Enter / tap the bar) while it is inside the green target zone.');
    if (types.has('hunt')) bullets.push('Spot the odd bracket pair before it moves and tap it (or navigate with arrow keys + Space) until you catch enough.');
    if (hasShoo) bullets.push('When a pet sits on the counter or book, shoo them off first (click or press S / Space) before answering.');
    if (hasTimer) bullets.push('Keep an eye on the countdown bar — answer before time runs out!');
    if (hasFerret) bullets.push('Brush Buddy steals one wrong answer each question to narrow down your choices.');
    if (hasFreeze) bullets.push('Frozen tiles (❄) are iced over and will not sound — skip them when repeating the song.');
    bullets.push('Progress saves automatically between rounds, and playing 5 times in one day grants +2% love with the lead resident (when datable).');

    const r = cfg.reward || {};
    const friends = (r.friends || []).map(([id, n]) => {
      const c = charOf(id);
      return `<span class="mg-cast-chip">${c ? miniPortraitHTML(c) : ''}<span>${esc(nameOf(id))} +${n}%</span></span>`;
    }).join('');

    return `
      <div class="mg-modal" id="mg-how-modal" hidden>
        <div class="mg-modal-bg" data-mg-close></div>
        <div class="mg-modal-card" role="dialog" aria-modal="true" aria-labelledby="mg-how-title">
          <div class="mg-modal-head">
            <h3 id="mg-how-title">How to play — ${esc(cfg.place || 'Nowhere')}</h3>
            <button class="mg-close-btn" type="button" data-mg-close aria-label="Close instructions">✕</button>
          </div>
          <ul class="mg-how-list">${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
          <div class="mg-key-grid" aria-label="Keyboard controls">
            <span><kbd>1</kbd>–<kbd>9</kbd> Pick option / tile</span>
            <span><kbd>Space</kbd>/<kbd>Enter</kbd> Act / Next</span>
            <span><kbd>R</kbd> Replay sequence</span>
            <span><kbd>S</kbd> Shoo pet</span>
            <span><kbd>M</kbd> Toggle sound</span>
            <span><kbd>?</kbd> / <kbd>Esc</kbd> Help</span>
          </div>
          ${(r.amount || friends) ? `<div>
            <p class="bq-meta" style="margin-bottom:6px"><b>Completion reward:</b> ${r.amount ? `$${r.amount} purse` : ''}</p>
            <div class="mg-cast-strip" style="justify-content:flex-start">${friends}</div>
          </div>` : ''}
        </div>
      </div>`;
  }

  function mountShell(innerHTML, statusText, statusClass = '', sceneMode = 'intro') {
    root.innerHTML = `
      <div class="mg-shell">
        ${shellTopHTML(statusText, statusClass)}
        ${hudHTML()}
        ${viewportHTML()}
        <div class="mg-parchment" id="mg-parchment">${innerHTML}</div>
        ${howToModalHTML()}
      </div>`;

    const canvas = document.getElementById('mg-canvas');
    Scene.setMeta({ mode: sceneMode, streak: S.streak, shooName: '' });
    Scene.mount(canvas, S.theme);

    const muteBtn = document.getElementById('mg-mute-btn');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const m = SFX.toggleMute();
        muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
        muteBtn.setAttribute('aria-label', m ? 'Unmute sound effects' : 'Mute sound effects');
        muteBtn.textContent = m ? '🔇 Sound off' : '🔊 Sound on';
      });
    }
    const howBtn = document.getElementById('mg-how-btn');
    if (howBtn) howBtn.addEventListener('click', () => toggleHowModal(true));
    const restartBtn = document.getElementById('mg-restart-btn');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        SFX.click();
        if (safeApp().gameClear) safeApp().gameClear(MG_KEY());
        resetRun();
      });
    }
    root.querySelectorAll('[data-mg-close]').forEach(el => {
      el.addEventListener('click', () => toggleHowModal(false));
    });
  }

  function toggleHowModal(open) {
    const modal = document.getElementById('mg-how-modal');
    if (!modal) return;
    S.helpOpen = typeof open === 'boolean' ? open : modal.hidden;
    modal.hidden = !S.helpOpen;
    if (S.helpOpen) {
      const close = modal.querySelector('.mg-close-btn');
      if (close) close.focus();
    } else {
      const btn = document.getElementById('mg-how-btn');
      if (btn) btn.focus();
    }
  }

  function refreshHUD(popId) {
    const scoreEl = document.getElementById('mg-score-val');
    if (scoreEl) scoreEl.textContent = String(S.score);
    const tallyEl = document.getElementById('mg-tally-sub');
    if (tallyEl) tallyEl.textContent = `right ${S.right} · wrong ${S.wrong}`;
    const streakEl = document.getElementById('mg-streak-val');
    if (streakEl) streakEl.textContent = `×${S.streak}`;
    const streakTile = document.getElementById('mg-hud-streak');
    if (streakTile) {
      streakTile.classList.toggle('is-hot', S.streak >= 2);
      const sub = streakTile.querySelector('.mg-hud-sub');
      if (sub) sub.textContent = `best ×${S.bestStreak}`;
    }
    const streakFloat = document.getElementById('mg-streak-float');
    if (streakFloat) {
      streakFloat.hidden = S.streak < 2;
      streakFloat.textContent = `🔥 Streak ×${S.streak}`;
    }
    const roundTile = document.getElementById('mg-hud-round');
    if (roundTile) {
      const pips = roundTile.querySelector('.mg-pips');
      if (pips) pips.outerHTML = roundPipsHTML();
    }
    if (popId) {
      const tile = document.getElementById(popId);
      if (tile && !reducedMotion) {
        tile.classList.add('is-pop');
        addTimer(setTimeout(() => tile.classList.remove('is-pop'), 240));
      }
    }
  }

  function reactBarHTML(initialMsg = '', mood = 'calm') {
    const lead = getLeadChar();
    const who = lead ? lead.name : (cfg.place || 'Nowhere');
    return `
      <div class="mg-react-bar">
        ${lead ? `<div class="mg-react-face" id="mg-react-face">${portraitHTML(lead, mood)}</div>` : ''}
        <div class="mg-react-body">
          <span class="mg-react-who">${esc(who)}</span>
          <p class="hand bq-msg mg-feedback" id="mg-feedback">${esc(initialMsg)}</p>
        </div>
      </div>`;
  }

  function setLeadMood(mood) {
    const lead = getLeadChar();
    const face = document.getElementById('mg-react-face');
    if (!lead || !face) return;
    face.innerHTML = portraitHTML(lead, mood);
    if (!reducedMotion) {
      face.classList.add('is-bounce');
      addTimer(setTimeout(() => face.classList.remove('is-bounce'), 260));
    }
  }

  /* ---------------- Global Keyboard Handler ---------------- */
  function bindKeyboard() {
    if (keyBound) return;
    keyBound = true;
    document.addEventListener('keydown', (ev) => {
      if (!root || !S) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

      const k = ev.key;
      if (k === 'Escape' && S.helpOpen) { ev.preventDefault(); toggleHowModal(false); return; }
      if (k === '?' || (k === 'h' && !S.helpOpen) || (k === 'H' && !S.helpOpen)) {
        ev.preventDefault(); toggleHowModal(!S.helpOpen); return;
      }
      if (S.helpOpen) return;
      if (k === 'm' || k === 'M') {
        const mb = document.getElementById('mg-mute-btn');
        if (mb) { ev.preventDefault(); mb.click(); }
        return;
      }

      /* Screen-specific keys */
      if (S.phase === 'intro') {
        if (k === 'Enter' || k === ' ') {
          ev.preventDefault();
          const btn = document.getElementById('mg-continue') || document.getElementById('mg-start');
          if (btn) btn.click();
        }
        return;
      }
      if (S.phase === 'summary') {
        if (k === 'Enter' || k === ' ') {
          ev.preventDefault();
          const btn = document.getElementById('mg-collect');
          if (btn) btn.click();
        }
        return;
      }
      if (S.phase === 'pay') {
        if (k === 'Enter' || k === ' ') {
          ev.preventDefault();
          const btn = document.getElementById('mg-again');
          if (btn) btn.click();
        }
        return;
      }

      /* Active play */
      if (S.busy) {
        if (k === 'Enter' || k === ' ') {
          const nxt = root.querySelector('.mg-continue');
          if (nxt && !nxt.disabled) { ev.preventDefault(); nxt.click(); }
        }
        return;
      }

      const r = S.round;
      if (!r) return;

      if (r.type === 'choice') {
        const shooBtn = document.getElementById('mg-shoo');
        if (shooBtn) {
          if (k === 's' || k === 'S' || k === ' ' || k === 'Enter') {
            ev.preventDefault(); shooBtn.click();
          }
          return;
        }
        const n = parseInt(k, 10);
        if (n >= 1 && n <= 9) {
          const btn = root.querySelector(`.mg-opt[data-i="${n - 1}"]`);
          if (btn && !btn.disabled) { ev.preventDefault(); btn.click(); }
        }
      } else if (r.type === 'sequence') {
        if (k === 'r' || k === 'R') {
          const rb = document.getElementById('mg-reshow');
          if (rb) { ev.preventDefault(); rb.click(); }
          return;
        }
        if (!S.inputOpen) return;
        const dirMap = { ArrowUp: '↑', ArrowRight: '→', ArrowDown: '↓', ArrowLeft: '←' };
        if (dirMap[k]) {
          const tiles = [...root.querySelectorAll('.mg-tile')];
          const match = tiles.find(t => (t.dataset.label || '').trim() === dirMap[k]);
          if (match) { ev.preventDefault(); match.click(); return; }
        }
        const n = parseInt(k, 10);
        if (n >= 1 && n <= 9) {
          const tile = root.querySelector(`.mg-tile[data-i="${n - 1}"]`);
          if (tile) { ev.preventDefault(); tile.click(); }
        }
      } else if (r.type === 'timing') {
        if (k === ' ' || k === 'Enter') {
          const nb = document.getElementById('mg-now');
          if (nb) { ev.preventDefault(); nb.click(); }
        }
      } else if (r.type === 'hunt') {
        const cells = [...root.querySelectorAll('.mg-cell')];
        if (!cells.length) return;
        const size = r.size || 4;
        if (S.huntCursor == null) S.huntCursor = 0;
        let moved = false;
        if (k === 'ArrowRight' || k === 'd' || k === 'D') { S.huntCursor = (S.huntCursor + 1) % cells.length; moved = true; }
        else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { S.huntCursor = (S.huntCursor - 1 + cells.length) % cells.length; moved = true; }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { S.huntCursor = (S.huntCursor + size) % cells.length; moved = true; }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { S.huntCursor = (S.huntCursor - size + cells.length) % cells.length; moved = true; }
        if (moved) {
          ev.preventDefault();
          cells[S.huntCursor].focus();
          return;
        }
        if (k === ' ' || k === 'Enter') {
          const focused = document.activeElement;
          if (focused && focused.classList.contains('mg-cell')) {
            ev.preventDefault(); focused.click();
          }
        }
      }
    });
  }

  /* ---------------- Boot & Run Lifecycle ---------------- */
  function start(sel, config) {
    root = document.querySelector(sel);
    if (!root) return;
    injectStyles();
    cfg = config;
    const theme = detectTheme(config);
    S = {
      idx: 0,
      rounds: [],
      right: 0,
      wrong: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      results: [],
      notice: '',
      timers: [],
      rafs: [],
      busy: false,
      paid: false,
      round: null,
      hits: 0,
      saved: null,
      phase: 'intro',
      theme,
      helpOpen: false,
      huntCursor: 0,
    };
    try { S.saved = safeApp().gameLoad ? safeApp().gameLoad(MG_KEY()) : null; } catch (e) { S.saved = null; }
    if (S.saved && !(S.saved.rounds && S.saved.rounds.length && S.saved.idx < S.saved.rounds.length)) {
      S.saved = null;
    }
    bindKeyboard();
    screenIntro();
  }

  function continueRun() {
    const sv = S.saved;
    if (!sv) { resetRun(); return; }
    clearTimers();
    SFX.start();
    S.rounds = sv.rounds;
    S.idx = sv.idx;
    S.right = sv.right || 0;
    S.wrong = sv.wrong || 0;
    S.score = sv.score || (S.right * 100);
    S.streak = sv.streak || 0;
    S.bestStreak = sv.bestStreak || S.streak;
    S.results = Array.isArray(sv.results) ? sv.results.slice() : [];
    S.notice = '';
    S.busy = false;
    S.paid = false;
    S.saved = null;
    S.phase = 'play';
    if (safeApp().gameOver) safeApp().gameOver(MG_KEY());
    nextRound();
  }

  function resetRun() {
    clearTimers();
    const pill = document.getElementById('game-over-pill');
    if (pill) pill.remove();
    SFX.start();
    S.saved = null;
    S.rounds = cfg.build.map(r => JSON.parse(JSON.stringify(r)));
    S.idx = 0;
    S.right = 0;
    S.wrong = 0;
    S.score = 0;
    S.streak = 0;
    S.bestStreak = 0;
    S.results = [];
    S.notice = '';
    S.busy = false;
    S.paid = false;
    S.phase = 'play';
    nextRound();
  }

  /* ---------------- Intro Screen ---------------- */
  function screenIntro() {
    S.phase = 'intro';
    const r = cfg.reward || {};
    const lead = getLeadChar();
    const cast = getCastChars();
    const total = (cfg.build || []).length;
    const types = new Set((cfg.build || []).map(x => x.type));

    const modeHint = types.has('hunt') ? 'Catch the moving glitch'
      : (types.has('timing') && types.has('sequence') ? 'Track patterns & time your shot'
      : (types.has('sequence') && types.has('choice') ? 'Rewind the order & solve the clues'
      : (types.has('sequence') ? 'Watch & repeat the pattern'
      : (types.has('timing') ? 'Stop inside the green zone'
      : 'Pick the right answer'))));

    const leadFriend = lead ? getMeter(lead.id, 'friendship') : 0;

    const inner = `
      <div class="mg-intro-grid">
        <div class="mg-intro-copy">
          <h2 class="section-title">${esc(cfg.intro.head)}</h2>
          ${(cfg.intro.paras || []).map(p => `<p class="about">${p}</p>`).join('')}
          <div class="mg-rule-cards">
            <div class="mg-rule-card"><b>${total} Rounds</b>${esc(modeHint)}</div>
            <div class="mg-rule-card"><b>Reward</b>${r.amount ? `$${r.amount} + friendship` : 'Friendship boost'}</div>
            <div class="mg-rule-card"><b>Controls</b>Tap / click or keyboard</div>
          </div>
          <div class="btn-row">
            ${S.saved
              ? `<button class="btn primary" type="button" id="mg-continue">Continue — round ${S.saved.idx + 1} of ${S.saved.rounds.length}</button>
                 <button class="btn ghost" type="button" id="mg-start">Start from the beginning</button>`
              : `<button class="btn primary" type="button" id="mg-start">${esc(cfg.intro.btn || 'Start')}</button>`}
          </div>
          <div class="mg-meta-pills">
            <span class="mg-meta-pill is-gold">Purse: $${getWallet()}</span>
            ${lead ? `<span class="mg-meta-pill is-friend">${esc(lead.name)} friendship: ${fmtSigned(leadFriend)}%</span>` : ''}
            ${S.saved ? `<span class="mg-meta-pill is-violet">Saved run ready</span>` : ''}
          </div>
        </div>
        ${lead ? `
        <aside class="mg-hero-card" aria-label="${esc(lead.name)}">
          <div class="mg-hero-frame">${portraitHTML(lead, 'calm')}</div>
          <div class="mg-hero-meta">
            <span class="mg-hero-name">${esc(lead.name)}</span>
            ${cfg.intro.hand ? `<p class="mg-hero-quote">${esc(cfg.intro.hand)}</p>` : ''}
            ${cast.length > 1 ? `<div class="mg-cast-strip" aria-label="Residents here">
              ${cast.filter(c => c.id !== lead.id).map(c => `<span class="mg-cast-chip">${miniPortraitHTML(c)}<span>${esc(c.name)}</span></span>`).join('')}
            </div>` : ''}
          </div>
        </aside>` : ''}
      </div>`;

    mountShell(inner, `Ready · ${cfg.place || 'Nowhere'}`, '', 'intro');

    const startBtn = document.getElementById('mg-start');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        if (safeApp().gameClear) safeApp().gameClear(MG_KEY());
        resetRun();
      });
    }
    const contBtn = document.getElementById('mg-continue');
    if (contBtn) contBtn.addEventListener('click', continueRun);
  }

  /* ---------------- Round Dispatch & Finish ---------------- */
  function nextRound() {
    clearTimers();
    S.busy = false;
    S.notice = '';
    S.hits = 0;
    S.okIndex = undefined;
    S.seq = undefined;
    S.inputOpen = false;
    S.pos = undefined;

    if (S.idx >= S.rounds.length) {
      screenSummary();
      return;
    }
    const r = S.rounds[S.idx];
    S.round = r;
    saveRun();

    if (r.type === 'choice') renderChoice(r);
    else if (r.type === 'sequence') renderSequence(r);
    else if (r.type === 'timing') renderTiming(r);
    else if (r.type === 'hunt') renderHunt(r);
    else { S.idx++; nextRound(); }
  }

  function advanceNow() {
    clearTimers();
    S.idx++;
    nextRound();
  }

  function finishRound(ok, msg) {
    if (S.busy) return;
    S.busy = true;
    clearTimers();

    if (ok) {
      S.right++;
      S.streak++;
      if (S.streak > S.bestStreak) S.bestStreak = S.streak;
      const pts = 100 + Math.min(S.streak - 1, 5) * 25;
      S.score += pts;
      S.results[S.idx] = 'ok';
      SFX.hit(S.streak);
      Scene.spawnBurst('ok', S.streak >= 2 ? `+${pts} · STREAK ×${S.streak}!` : `+${pts}`);
      setLeadMood(S.streak >= 3 ? 'wink' : 'happy');
    } else {
      S.wrong++;
      S.streak = 0;
      S.results[S.idx] = 'bad';
      SFX.miss();
      Scene.spawnBurst('bad', 'Oops!');
      setLeadMood('calm');
      const parch = document.getElementById('mg-parchment');
      if (parch && !reducedMotion) {
        parch.classList.remove('is-shake');
        void parch.offsetWidth;
        parch.classList.add('is-shake');
      }
    }

    refreshHUD(ok ? 'mg-hud-score' : 'mg-hud-round');

    const r = S.round;
    S.notice = msg || (ok ? (r.okMsg || 'Right.') : (r.badMsg || 'Not quite.'));
    const box = root.querySelector('.mg-feedback');
    if (box) {
      box.textContent = S.notice;
      box.className = `hand bq-msg mg-feedback ${ok ? 'is-ok' : 'is-bad'}`;
    }

    const statusPill = document.getElementById('mg-status-pill');
    const statusText = document.getElementById('mg-status-text');
    if (statusPill && statusText) {
      statusPill.className = `mg-status-pill ${ok ? 'is-perfect' : 'is-alert'}`;
      statusText.textContent = ok ? (S.streak >= 2 ? `Nice! Streak ×${S.streak}` : 'Spot on!') : 'Missed — next round';
    }

    const btn = root.querySelector('.mg-continue');
    if (btn) {
      btn.disabled = false;
      btn.onclick = () => { SFX.click(); advanceNow(); };
    }

    addTimer(setTimeout(() => { advanceNow(); }, 1500));
  }

  /* ---------------- Round Type 1: CHOICE ---------------- */
  function renderChoice(r) {
    const opts = (r.options || []).map((o, i) => ({ ...o, i }));
    const okObj = opts.find(x => x.ok);
    S.okIndex = okObj ? okObj.i : 0;

    let gone = -1;
    if (r.ferret) {
      const wrongs = opts.filter(o => !o.ok);
      if (wrongs.length > 1) gone = shuffle(wrongs.map(o => o.i))[0];
    }
    const brushBuddy = r.ferret ? findPet('Brush Buddy') : null;
    const shooPet = r.shoo ? findPet(r.shoo) : null;

    const card = r.card
      ? `<div class="mg-card ${esc(r.card.tone || '')}"><span class="mg-card-head">${esc(r.card.head || '')}</span><p class="mg-card-text">${esc(r.card.text)}</p></div>`
      : '';
    const clues = r.clues
      ? `<ul class="mg-clues">${r.clues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`
      : '';

    const shoo = r.shoo ? `
      <div class="mg-shutter" id="mg-shutter">
        <div class="mg-shutter-pet">
          ${shooPet ? petFaceHTML(shooPet) : ''}
          <p class="mg-shutter-text">${esc(r.shoo)} is sitting right in the way!</p>
        </div>
        <button class="btn primary" type="button" id="mg-shoo">Shoo ${esc(r.shoo)}!</button>
      </div>` : '';

    const timerBar = r.timer ? `
      <div class="mg-timer-wrap mg-timer" aria-label="Time remaining">
        <div class="mg-timer-track"><div class="mg-timer-fill-js" id="mg-timer-fill"></div></div>
        <span class="mg-timer-sec" id="mg-timer-sec">${Number(r.timer).toFixed(1)}s</span>
      </div>` : '';

    const optHTML = opts.map(o => {
      const isGone = gone === o.i;
      const match = isGone ? null : findResidentOrPet(o.label);
      let face = '';
      if (isGone && brushBuddy) face = `<span class="mg-opt-face">${petFaceHTML(brushBuddy)}</span>`;
      else if (match && match.kind === 'char') face = `<span class="mg-opt-face">${miniPortraitHTML(match.data)}</span>`;
      else if (match && match.kind === 'pet') face = `<span class="mg-opt-face">${petFaceHTML(match.data)}</span>`;

      const sub = isGone ? 'Brush Buddy took this one' : (o.sub || '');
      return `
        <button class="mg-opt ${isGone ? 'is-gone' : ''}" type="button" data-i="${o.i}" ${isGone ? 'disabled' : ''}>
          ${face}
          <span class="mg-opt-text">
            <span class="mg-opt-label">${esc(o.label)}</span>
            ${sub ? `<span class="mg-opt-sub">${esc(sub)}</span>` : ''}
          </span>
          ${isGone ? '' : `<kbd class="mg-kbd">${o.i + 1}</kbd>`}
        </button>`;
    }).join('');

    const inner = `
      <div class="mg-round-head">
        <span class="rel-badge soon">${esc(r.badge || `round ${S.idx + 1} of ${S.rounds.length}`)}</span>
        ${r.timer ? `<span class="mg-meta-pill is-gold">⏱ ${r.timer}s limit</span>` : ''}
      </div>
      <h2 class="section-title mg-round-title">${esc(r.prompt)}</h2>
      ${r.note ? `<p class="hand mg-round-note">${esc(r.note)}</p>` : ''}
      ${card}${clues}
      ${timerBar ? `<div class="mg-timer-row">${timerBar}</div>` : ''}
      <div class="mg-options" id="mg-options">${optHTML}${shoo}</div>
      ${reactBarHTML(r.prefix || (r.shoo ? `Shoo ${r.shoo} off first!` : 'Take a look and choose.'))}
      <div class="btn-row"><button class="btn ghost mg-continue" type="button" disabled>Next ${arrowIcon()}</button></div>`;

    mountShell(inner, `Round ${S.idx + 1} of ${S.rounds.length} · Live`, 'is-live', 'choice');
    if (r.shoo) Scene.setMeta({ shooName: r.shoo });

    const buttons = [...root.querySelectorAll('.mg-opt')];
    buttons.forEach(b => b.addEventListener('click', () => {
      if (S.busy || b.classList.contains('is-gone')) return;
      const i = parseInt(b.dataset.i, 10);
      const isRight = i === S.okIndex;
      b.classList.add(isRight ? 'is-on' : 'is-wrong');
      if (!isRight) {
        const rightBtn = buttons.find(x => parseInt(x.dataset.i, 10) === S.okIndex);
        if (rightBtn) rightBtn.classList.add('is-reveal');
      }
      buttons.forEach(x => { x.disabled = true; });
      finishRound(isRight, isRight ? (r.okMsg || 'Right.') : (r.badMsg || 'Not quite.'));
    }));

    const shooBtn = document.getElementById('mg-shoo');
    if (shooBtn) {
      buttons.forEach(b => { b.disabled = true; });
      shooBtn.addEventListener('click', () => {
        SFX.shoo();
        Scene.setMeta({ shooName: '' });
        Scene.spawnBurst('info', `Shooed ${r.shoo}!`);
        const sh = document.getElementById('mg-shutter');
        if (sh) sh.remove();
        buttons.forEach(b => { b.disabled = b.classList.contains('is-gone'); });
        S.notice = `${r.shoo} is off the counter.`;
        const fb = document.getElementById('mg-feedback');
        if (fb) fb.textContent = S.notice;
        startChoiceTimer(r);
      });
    } else {
      startChoiceTimer(r);
    }
  }

  function startChoiceTimer(r) {
    if (!r.timer) return;
    const totalMs = r.timer * 1000;
    const startTs = performance.now();
    let lastSecTick = Math.ceil(r.timer);
    const fill = document.getElementById('mg-timer-fill');
    const secEl = document.getElementById('mg-timer-sec');

    const step = (now) => {
      if (S.busy) return;
      const elapsed = now - startTs;
      const rem = Math.max(0, totalMs - elapsed);
      const frac = rem / totalMs;
      if (fill) {
        fill.style.width = (frac * 100).toFixed(2) + '%';
        fill.classList.toggle('is-urgent', rem <= 2500);
      }
      if (secEl) {
        secEl.textContent = (rem / 1000).toFixed(1) + 's';
        secEl.classList.toggle('is-urgent', rem <= 2500);
      }
      const whole = Math.ceil(rem / 1000);
      if (whole < lastSecTick && whole <= 3 && whole > 0) {
        lastSecTick = whole;
        SFX.tick(whole <= 2);
      }
      if (rem <= 0) {
        finishRound(false, r.slowMsg || 'Too slow!');
        return;
      }
      addRaf(requestAnimationFrame(step));
    };
    addRaf(requestAnimationFrame(step));
  }

  /* ---------------- Round Type 2: SEQUENCE ---------------- */
  function renderSequence(r) {
    const cols = r.cols || Math.min((r.tiles || []).length, 4);
    const tilesHTML = (r.tiles || []).map((t, i) => {
      const match = findResidentOrPet(t.label);
      let face = '';
      if (match && match.kind === 'char') face = `<span class="mg-tile-face">${miniPortraitHTML(match.data)}</span>`;
      else if (match && match.kind === 'pet') face = `<span class="mg-tile-face">${petFaceHTML(match.data)}</span>`;
      const isDir = ['↑', '→', '↓', '←'].includes(String(t.label).trim());
      const kbdLabel = isDir ? t.label : String(i + 1);
      return `
        <button class="mg-tile" type="button" data-i="${i}" data-label="${esc(t.label)}" style="--tile:${esc(t.color || '#E8D9C3')}" aria-label="${esc(t.label)}">
          ${face}
          <span>${esc(t.label)}</span>
          <kbd class="mg-kbd">${esc(kbdLabel)}</kbd>
        </button>`;
    }).join('');

    const seqDots = (r.seq || []).map((_, i) => `<span class="mg-seq-dot" data-seq-dot="${i}"></span>`).join('');

    const inner = `
      <div class="mg-round-head">
        <span class="rel-badge soon">${esc(r.badge || `round ${S.idx + 1} of ${S.rounds.length}`)}</span>
        <div class="mg-seq-steps" id="mg-seq-steps" aria-label="Sequence progress">
          ${seqDots}
          <span class="mg-seq-label" id="mg-seq-label">0 / ${(r.seq || []).length}</span>
        </div>
      </div>
      <h2 class="section-title mg-round-title">${esc(r.prompt)}</h2>
      ${r.note ? `<p class="hand mg-round-note">${esc(r.note)}</p>` : ''}
      <div class="mg-tiles" id="mg-tiles" style="grid-template-columns:repeat(${cols}, minmax(0,1fr))">${tilesHTML}</div>
      ${reactBarHTML(r.watch || 'Watch…')}
      <div class="btn-row">
        <button class="btn ghost" type="button" id="mg-reshow">↺ Show me again</button>
        <button class="btn ghost mg-continue" type="button" disabled>Next ${arrowIcon()}</button>
      </div>`;

    mountShell(inner, `Round ${S.idx + 1} of ${S.rounds.length} · Watch carefully`, 'is-live', 'sequence');

    const tiles = [...root.querySelectorAll('.mg-tile')];
    S.input = [];
    S.seq = (r.seq || []).slice();
    flashSequence(r, tiles);

    const reshow = document.getElementById('mg-reshow');
    if (reshow) {
      reshow.addEventListener('click', () => {
        if (S.busy) return;
        SFX.click();
        clearTimers();
        S.input = [];
        updateSeqDots(-1);
        flashSequence(r, tiles);
      });
    }

    tiles.forEach((t) => t.addEventListener('click', () => {
      if (S.busy || !S.inputOpen) return;
      if (t.classList.contains('is-ice')) {
        SFX.ice();
        const fb = document.getElementById('mg-feedback');
        if (fb) fb.textContent = 'That tile is frozen solid — skip it!';
        return;
      }
      const i2 = parseInt(t.dataset.i, 10);
      S.input.push(i2);
      t.classList.add('is-tap', 'is-on');
      Scene.setTile(i2);
      addTimer(setTimeout(() => t.classList.remove('is-tap', 'is-on'), 180));

      const expected = S.seq[S.input.length - 1];
      if (i2 !== expected) {
        t.classList.add('is-wrong');
        finishRound(false, r.badMsg || 'The pattern breaks.');
        return;
      }
      SFX.seqNote(i2, S.theme);
      updateSeqDots(-1);
      if (S.input.length === S.seq.length) {
        finishRound(true, r.okMsg || 'Yes — exactly that.');
      }
    }));
  }

  function updateSeqDots(flashingIdx) {
    const dots = root.querySelectorAll('[data-seq-dot]');
    dots.forEach((d, idx) => {
      d.classList.toggle('is-done', idx < (S.input ? S.input.length : 0));
      d.classList.toggle('is-flash', idx === flashingIdx);
    });
    const lbl = document.getElementById('mg-seq-label');
    if (lbl && S.seq) {
      lbl.textContent = S.inputOpen ? `${S.input.length} / ${S.seq.length}` : 'watching…';
    }
  }

  function flashSequence(r, tiles) {
    S.inputOpen = false;
    const fb = document.getElementById('mg-feedback');
    tiles.forEach(t => t.classList.remove('is-on', 'is-wrong', 'is-ice'));
    if (r.freeze) {
      const usable = tiles.map((_, i) => i).filter(i => !S.seq.includes(i));
      shuffle(usable).slice(0, r.freeze).forEach(i => tiles[i].classList.add('is-ice'));
    }
    const gap = r.showMs || 520;
    let k = 0;
    updateSeqDots(-1);

    const step = () => {
      if (S.busy) return;
      if (k >= S.seq.length) {
        S.inputOpen = true;
        Scene.setTile(-1);
        updateSeqDots(-1);
        if (fb) {
          fb.textContent = r.go || 'Your turn.';
          fb.className = 'hand bq-msg mg-feedback';
        }
        const st = document.getElementById('mg-status-text');
        if (st) st.textContent = `Round ${S.idx + 1} of ${S.rounds.length} · Your turn`;
        return;
      }
      const idx = S.seq[k];
      const tile = tiles[idx];
      if (tile) {
        tile.classList.add('is-on');
        SFX.seqNote(idx, S.theme);
        Scene.setTile(idx);
        updateSeqDots(k);
        addTimer(setTimeout(() => { tile.classList.remove('is-on'); }, gap * 0.58));
      }
      k++;
      addTimer(setTimeout(step, gap));
    };

    if (fb) {
      fb.textContent = r.watch || 'Watch…';
      fb.className = 'hand bq-msg mg-feedback';
    }
    addTimer(setTimeout(step, 420));
  }

  /* ---------------- Round Type 3: TIMING (60fps rAF) ---------------- */
  function renderTiming(r) {
    const z = r.zone || [40, 60];
    const inner = `
      <div class="mg-round-head">
        <span class="rel-badge soon">${esc(r.badge || `round ${S.idx + 1} of ${S.rounds.length}`)}</span>
        <span class="mg-meta-pill is-gold">Target: ${Math.round(z[1] - z[0])}% window</span>
      </div>
      <h2 class="section-title mg-round-title">${esc(r.prompt)}</h2>
      ${r.note ? `<p class="hand mg-round-note">${esc(r.note)}</p>` : ''}
      <div class="mg-timing-wrap">
        <div class="mg-track" id="mg-track" role="button" tabindex="0" aria-label="Timing bar — press Space or tap when the marker enters the green zone">
          <div class="mg-zone" style="left:${z[0]}%;width:${z[1] - z[0]}%"><span class="mg-zone-mid" aria-hidden="true"></span></div>
          <div class="mg-marker" id="mg-marker" style="left:0%"></div>
        </div>
        <div class="mg-track-ends"><span>Too early</span><span>Green zone!</span><span>Too late</span></div>
      </div>
      <div class="btn-row">
        <button class="btn primary" type="button" id="mg-now">${esc(r.btn || 'Now!')} <kbd>Space</kbd></button>
        <button class="btn ghost mg-continue" type="button" disabled>Next ${arrowIcon()}</button>
      </div>
      ${reactBarHTML(r.note2 || 'Wait for the marker to enter the green zone…')}`;

    mountShell(inner, `Round ${S.idx + 1} of ${S.rounds.length} · Watch the zone`, 'is-live', 'timing');

    const marker = document.getElementById('mg-marker');
    let pos = 0;
    let dir = 1;
    const speed = r.speed || 70; /* % per second — exact rule preserved */
    S.pos = 0;
    Scene.setTiming(0, z);
    let lastTs = performance.now();

    const tick = (now) => {
      if (S.busy) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      pos += dir * speed * dt;
      if (pos >= 100) { pos = 100; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      if (marker) marker.style.left = pos.toFixed(2) + '%';
      S.pos = pos;
      Scene.setTiming(pos, z);
      addRaf(requestAnimationFrame(tick));
    };
    addRaf(requestAnimationFrame(tick));

    const trigger = () => {
      if (S.busy) return;
      const hit = S.pos >= z[0] && S.pos <= z[1];
      finishRound(hit, hit ? (r.okMsg || 'Bullseye.') : (r.badMsg || 'Missed it.'));
    };

    const nowBtn = document.getElementById('mg-now');
    if (nowBtn) nowBtn.addEventListener('click', trigger);
    const track = document.getElementById('mg-track');
    if (track) track.addEventListener('click', trigger);
  }

  /* ---------------- Round Type 4: HUNT ---------------- */
  function renderHunt(r) {
    const n = r.size || 4;
    const need = r.need || 2;
    S.huntCursor = 0;

    const pips = Array.from({ length: need }, (_, i) => `<span class="mg-hunt-pip" data-hunt-pip="${i}"></span>`).join('');
    const inner = `
      <div class="mg-round-head">
        <span class="rel-badge soon">${esc(r.badge || `round ${S.idx + 1} of ${S.rounds.length}`)}</span>
        <div class="mg-hunt-bar">
          <div class="mg-hunt-pips" aria-hidden="true">${pips}</div>
          <span class="mg-meta-pill is-gold" id="mg-hits">caught 0 of ${need}</span>
        </div>
      </div>
      <h2 class="section-title mg-round-title">${esc(r.prompt)}</h2>
      ${r.note ? `<p class="hand mg-round-note">${esc(r.note)}</p>` : ''}
      <div class="mg-grid" id="mg-grid" style="grid-template-columns:repeat(${n}, minmax(0,1fr))" role="grid" aria-label="Code grid — find ${esc(r.bug || '◆')}">
        ${Array.from({ length: n * n }, (_, i) => `<button class="mg-cell" type="button" data-i="${i}" aria-label="Cell ${i + 1}">${esc(r.symbol || '·')}</button>`).join('')}
      </div>
      ${reactBarHTML(r.note2 || 'Click the odd one out.')}
      <div class="btn-row"><button class="btn ghost mg-continue" type="button" disabled>Next ${arrowIcon()}</button></div>`;

    mountShell(inner, `Round ${S.idx + 1} of ${S.rounds.length} · Squash ${need}`, 'is-live', 'hunt');

    const cells = [...root.querySelectorAll('.mg-cell')];
    let bug = rnd(cells.length);
    const place = () => {
      cells.forEach((c, i) => {
        const isBug = i === bug;
        c.textContent = isBug ? (r.bug || '◆') : (r.symbol || '·');
        c.classList.toggle('is-bugnow', isBug);
        c.setAttribute('aria-label', isBug ? `Broken pair at cell ${i + 1}` : `Code cell ${i + 1}`);
      });
    };
    place();

    const mover = addTimer(setInterval(() => {
      if (S.busy) return;
      bug = (bug + 1 + rnd(cells.length - 1)) % cells.length;
      place();
      SFX.huntShift();
    }, r.moveMs || 1300));

    cells.forEach((c, i) => c.addEventListener('click', () => {
      if (S.busy) return;
      if (i === bug) {
        S.hits++;
        S.score += 40;
        const hEl = document.getElementById('mg-hits');
        if (hEl) hEl.textContent = `caught ${S.hits} of ${need}`;
        root.querySelectorAll('[data-hunt-pip]').forEach((p, idx) => p.classList.toggle('is-on', idx < S.hits));
        refreshHUD('mg-hud-score');
        if (S.hits >= need) {
          clearInterval(mover);
          c.classList.add('is-on');
          finishRound(true, r.okMsg || 'Got it!');
          return;
        }
        SFX.huntCatch();
        Scene.spawnBurst('ok', `Caught ${S.hits}/${need}!`);
        c.classList.add('is-on');
        addTimer(setTimeout(() => c.classList.remove('is-on'), 260));
        bug = (bug + 1 + rnd(cells.length - 1)) % cells.length;
        place();
      } else {
        c.classList.add('is-wrong');
        S.wrong++;
        S.streak = 0;
        S.notice = 'Not the bug.';
        SFX.miss();
        Scene.spawnBurst('bad', 'Miss!');
        refreshHUD('mg-hud-score');
        const fb = document.getElementById('mg-feedback');
        if (fb) { fb.textContent = S.notice; fb.className = 'hand bq-msg mg-feedback is-bad'; }
        addTimer(setTimeout(() => c.classList.remove('is-wrong'), 300));
      }
    }));
  }

  /* ---------------- End-of-Run Summary Screen ---------------- */
  function screenSummary() {
    clearTimers();
    S.phase = 'summary';
    if (safeApp().gameClear) safeApp().gameClear(MG_KEY());
    const pill0 = document.getElementById('game-over-pill');
    if (pill0) pill0.remove();

    SFX.win();
    const r = cfg.reward || {};
    const lead = getLeadChar();
    const total = S.rounds.length;
    const perfect = S.right === total && S.wrong === 0;
    const pct = total ? Math.round((S.right / total) * 100) : 100;
    const rank = perfect ? 'Flawless Run ✦' : (pct >= 75 ? 'Splendid Work' : (pct >= 50 ? 'Well Played' : 'Good Effort'));

    const inner = `
      <div class="mg-result-grid">
        ${lead ? `<div class="mg-result-face">${portraitHTML(lead, pct >= 50 ? 'happy' : 'calm')}</div>` : ''}
        <div class="mg-result-body">
          <div class="mg-round-head">
            <span class="rel-badge">${esc(rank)}</span>
            <span class="mg-meta-pill is-gold">${pct}% accuracy</span>
          </div>
          <h2 class="section-title">${esc(cfg.outro ? cfg.outro.head : 'Done.')}</h2>
          <p class="about">${S.right} of ${total} right${S.wrong ? `, ${S.wrong} wrong` : ' — not one mistake'}. ${esc(cfg.outro ? cfg.outro.text : '')}</p>
          <div class="mg-scorecard">
            <div class="mg-stat-box"><b>${S.right}/${total}</b><span>Correct</span></div>
            <div class="mg-stat-box"><b>${S.score}</b><span>Score</span></div>
            <div class="mg-stat-box"><b>×${S.bestStreak}</b><span>Best Streak</span></div>
            <div class="mg-stat-box"><b>$${r.amount || 0}</b><span>Reward</span></div>
          </div>
          <div class="btn-row">
            <button class="btn primary" type="button" id="mg-collect">${esc((cfg.outro && cfg.outro.btn) || `Collect $${r.amount || 0}`)}</button>
          </div>
        </div>
      </div>`;

    mountShell(inner, `Run Complete · ${rank}`, 'is-perfect', 'summary');
    Scene.spawnBurst('win', rank);

    const colBtn = document.getElementById('mg-collect');
    if (colBtn) colBtn.addEventListener('click', screenPay);
  }

  /* ---------------- Payout & Friendship Results Screen ---------------- */
  function screenPay() {
    if (S.paid) return;
    S.paid = true;
    S.phase = 'pay';
    clearTimers();
    SFX.coin();

    const r = cfg.reward || {};

    /* Optional Town Hall Orion gossip flow if a game ever opts in */
    if (cfg.useOrion && window.Orion && typeof Orion.flow === 'function') {
      const friendLines = applyFriendsAndTrack(r);
      Orion.flow(root, {
        amount: r.amount || 0,
        doneLabel: 'Play again',
        onDone: resetRun,
      });
      return friendLines;
    }

    const beforeWallet = getWallet();
    const paid = r.amount ? addWallet(r.amount) : beforeWallet;
    const friendCards = applyFriendsAndTrack(r);
    const lead = getLeadChar();

    const playNote = (S.playInfo && S.playInfo.canLove && lead)
      ? (S.playInfo.awarded
        ? `<span class="mg-meta-pill is-violet">♥ 5 plays today! +2% love with ${esc(lead.name)}</span>`
        : `<span class="mg-meta-pill is-violet">♥ Daily plays with ${esc(lead.name)}: ${Math.min(S.playInfo.count, 5)} / 5 for +2% love</span>`)
      : '';

    const inner = `
      <div class="mg-result-grid">
        ${lead ? `<div class="mg-result-face">${portraitHTML(lead, 'happy')}</div>` : ''}
        <div class="mg-result-body">
          <div class="mg-round-head">
            <span class="rel-badge soon">${esc(cfg.place || 'Nowhere')}</span>
            ${r.amount ? `<span class="mg-meta-pill is-gold">Purse: $${beforeWallet} → $${paid}</span>` : ''}
          </div>
          <h2 class="section-title">${esc(r.head || 'Done.')}</h2>
          <p class="about">${esc(r.line || '')}${r.amount ? ` Your purse: <b>$${paid}</b>.` : ''}</p>
          ${friendCards.length ? `<div class="mg-friend-list" aria-label="Friendship rewards">${friendCards.join('')}</div>` : ''}
          ${playNote ? `<div class="mg-meta-pills">${playNote}</div>` : ''}
          <p class="bq-meta">Your purse: <b>$${getWallet()}</b></p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="mg-again">Play again</button>
            ${r.back ? `<a class="btn ghost" href="${esc(r.back)}">${esc(r.backLabel || 'Back')} ${arrowIcon()}</a>` : ''}
          </div>
        </div>
      </div>`;

    mountShell(inner, `Paid · $${r.amount || 0} collected`, 'is-perfect', 'pay');
    Scene.spawnBurst('win', r.amount ? `+$${r.amount}!` : 'Done!');

    const againBtn = document.getElementById('mg-again');
    if (againBtn) againBtn.addEventListener('click', resetRun);
  }

  function applyFriendsAndTrack(r) {
    const cards = [];
    (r.friends || []).forEach(([id, n]) => {
      const before = getMeter(id, 'friendship');
      setMeter(id, 'friendship', before + n);
      const after = getMeter(id, 'friendship');
      const c = charOf(id);
      cards.push(`
        <span class="mg-friend-card">
          ${c ? miniPortraitHTML(c) : ''}
          <span><b>+${n}% friendship</b> with ${esc(nameOf(id))} (${fmtSigned(before)}% → ${fmtSigned(after)}%)</span>
        </span>`);
    });
    const trackId = r.lead || (r.friends && r.friends[0] && r.friends[0][0]);
    S.playInfo = safeApp().trackPlay ? safeApp().trackPlay(trackId) : null;
    return cards;
  }

  /* ---------------- Debug Handle (preserved for automated tests) ---------------- */
  function debug() {
    if (!S) return {};
    return {
      idx: S.idx,
      right: S.right,
      wrong: S.wrong,
      type: S.round && S.round.type,
      okIndex: S.okIndex,
      seq: S.seq,
      zone: S.round && S.round.zone,
      busy: S.busy,
      pos: S.pos,
      inputOpen: !!S.inputOpen,
      hits: S.hits,
      need: S.round && S.round.need,
      shoo: !!(S.round && S.round.shoo),
      rounds: S.rounds.length,
      score: S.score,
      streak: S.streak,
      bestStreak: S.bestStreak,
      theme: S.theme,
      phase: S.phase,
    };
  }

  return { start, debug };
})();
