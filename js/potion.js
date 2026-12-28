/* ============================================================
   SEBASTIAN'S POTION — the forbidden section of the library
   ------------------------------------------------------------
   Preserved site rules:
     1. Choose the exact 3 ingredients → into the cauldron
     2. Cast the exact curse
     3. Stir 3 times until it turns
     4. Pour into the exact bottle
     5. Seal with the exact cap
     - Any wrong move explodes in your face (booms++), start
       a fresh potion attempt (attempt++).
     - Complete potion → +$14 (Orion.addWallet(14)), +3%
       Sebastian friendship, App.trackPlay('sebastian'),
       "Don't breathe a word to Orion."
     - Town Hall scene → tell Orion every detail → Orion
       smacks Sebastian on the forehead (orion-smack.jpg).
     - Mid-run save & resume via App.gameLoad / gameTrack /
       gameOver with SAVE_KEY = 'potion'.
   ============================================================ */
(() => {
  const root = document.getElementById('pt-game');
  if (!root) return;

  const $ = (sel, scope = root) => scope.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const rnd = (n) => Math.floor(Math.random() * n);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const safeApp = window.App || {};
  const getMeter = (id, key) => (typeof safeApp.getMeter === 'function' ? safeApp.getMeter(id, key) : 0);
  const setMeter = (id, key, val) => { if (typeof safeApp.setMeter === 'function') safeApp.setMeter(id, key, val); };
  const trackPlay = (id) => { if (typeof safeApp.trackPlay === 'function') safeApp.trackPlay(id); };
  const portraitOf = (c, opts) => (c && typeof safeApp.portrait === 'function' ? safeApp.portrait(c, opts) : '');
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);

  /* ---------------- expanded apothecary catalogue ---------------- */
  const INGREDIENTS = [
    { id: 'moonmoss',  name: 'moonmoss',          col: '#9DB59A', kind: 'leaf' },
    { id: 'raven',     name: 'a raven feather',   col: '#383044', kind: 'feather' },
    { id: 'star',      name: 'powdered star',     col: '#F2D24B', kind: 'dust' },
    { id: 'toad',      name: 'toad wart',         col: '#7E9B6A', kind: 'berry' },
    { id: 'nettle',    name: 'dried nettle',      col: '#4E9A5A', kind: 'leaf' },
    { id: 'salt',      name: 'sea salt',          col: '#E7EEF2', kind: 'crystal' },
    { id: 'smoke',     name: 'candle smoke',      col: '#B0A6BA', kind: 'wisp' },
    { id: 'scale',     name: 'a dragon scale',    col: '#C0392B', kind: 'scale' },
    { id: 'beetle',    name: 'a crushed beetle',  col: '#6C3FA0', kind: 'dust' },
    { id: 'dew',       name: 'night dew',         col: '#8FC4D9', kind: 'drop' },
    { id: 'lichen',    name: 'silver lichen',     col: '#C2CFD6', kind: 'leaf' },
    { id: 'moth',      name: 'a moth wing',       col: '#D6B89A', kind: 'feather' },
    { id: 'ember',     name: 'ember ash',         col: '#E67A3C', kind: 'dust' },
    { id: 'orchid',    name: 'ghost orchid',      col: '#F4EAF8', kind: 'berry' },
    { id: 'resin',     name: 'amber resin',       col: '#D98E2B', kind: 'crystal' },
    { id: 'foxglove',  name: 'foxglove seed',     col: '#B85A98', kind: 'berry' },
  ];

  const CURSES = [
    'whisper the charm backwards',
    'turn the flame blue',
    'count to seven, not aloud',
    'draw a spiral the other way',
    'hum three notes and stop',
    'cross your fingers behind your back',
    'tap the rim twice with iron',
    'blow out the left candle only',
    'trace a crescent in the soot',
    'promise the cauldron a secret',
  ];

  const BOTTLES = [
    { id: 'cobalt',   name: 'cobalt blue',     c1: '#659BE2', c2: '#23447E', shape: 'round' },
    { id: 'amber',    name: 'amber',           c1: '#EBA945', c2: '#8A5618', shape: 'square' },
    { id: 'clear',    name: 'clear glass',     c1: '#F4FAFC', c2: '#B5CEDB', shape: 'tear' },
    { id: 'black',    name: 'black',           c1: '#564E60', c2: '#16131D', shape: 'hex' },
    { id: 'emerald',  name: 'emerald green',   c1: '#63B882', c2: '#205B3A', shape: 'round' },
    { id: 'amethyst', name: 'amethyst violet', c1: '#B584E6', c2: '#552E82', shape: 'tear' },
  ];

  const CAPS = [
    { id: 'cork',    name: 'a cork',            kind: 'cork' },
    { id: 'brass',   name: 'a brass screw cap', kind: 'brass' },
    { id: 'wax',     name: 'a wax seal',        kind: 'wax' },
    { id: 'glass',   name: 'a glass stopper',   kind: 'glass' },
    { id: 'silver',  name: 'a silver clasp',    kind: 'silver' },
  ];

  const POTIONS = [
    { name: 'Potion of Unseen Steps',   effect: 'whoever drinks it cannot be heard walking for a day',              ingredients: ['moonmoss', 'raven', 'dew'],      curse: 'whisper the charm backwards',        bottle: 'cobalt',   cap: 'cork',   brewCol: '#69B0D9' },
    { name: 'Draught of the Second Sun',effect: 'the room stays bright until morning, even without a lamp',         ingredients: ['star', 'smoke', 'salt'],         curse: 'turn the flame blue',                bottle: 'amber',    cap: 'brass',  brewCol: '#F2C14E' },
    { name: 'Tincture of Small Deaths', effect: 'a cut stops bleeding and the scar forgets itself',                 ingredients: ['toad', 'nettle', 'beetle'],      curse: 'draw a spiral the other way',        bottle: 'black',    cap: 'wax',    brewCol: '#8C68C4' },
    { name: 'Elixir of Unbreaking Luck',effect: 'nothing you drop breaks for one hour',                             ingredients: ['scale', 'dew', 'raven'],         curse: 'hum three notes and stop',           bottle: 'clear',    cap: 'brass',  brewCol: '#E67A68' },
    { name: 'Sleepwalker’s Cordial',    effect: 'the drinker sleeps, and remembers nothing at all',                 ingredients: ['moonmoss', 'nettle', 'smoke'],   curse: 'count to seven, not aloud',          bottle: 'black',    cap: 'wax',    brewCol: '#7AC49A' },
    { name: 'Vial of Borrowed Shadows', effect: 'your shadow stays at your desk while you slip out the window',     ingredients: ['moth', 'raven', 'smoke'],        curse: 'blow out the left candle only',      bottle: 'amethyst', cap: 'silver', brewCol: '#9B7AD6' },
    { name: 'Lantern-Heart Tonic',      effect: 'warmth lingers in your coat pockets all winter evening',           ingredients: ['ember', 'resin', 'star'],        curse: 'tap the rim twice with iron',        bottle: 'amber',    cap: 'cork',   brewCol: '#F09446' },
    { name: 'Dew of Silent Doors',      effect: 'every squeaking library hinge turns silent for a week',            ingredients: ['dew', 'lichen', 'salt'],         curse: 'trace a crescent in the soot',       bottle: 'clear',    cap: 'glass',  brewCol: '#8AD9E6' },
    { name: 'Orchid Whisper Philter',   effect: 'you hear every whispered rumour from three aisles away',           ingredients: ['orchid', 'foxglove', 'moth'],    curse: 'promise the cauldron a secret',      bottle: 'amethyst', cap: 'wax',    brewCol: '#D98AE6' },
    { name: 'Moss-Keeper’s Syrup',      effect: 'wilted flowers perk back up if a drop touches their water',        ingredients: ['moonmoss', 'orchid', 'resin'],   curse: 'cross your fingers behind your back',bottle: 'emerald',  cap: 'cork',   brewCol: '#74C77E' },
    { name: 'Cinder-Tongue Draught',    effect: 'for ten minutes, every fib you tell puffs a tiny spark of smoke',  ingredients: ['scale', 'ember', 'foxglove'],    curse: 'turn the flame blue',                bottle: 'cobalt',   cap: 'silver', brewCol: '#E6687A' },
    { name: 'Silver-Page Preservative', effect: 'old ink stops fading and bitten books calm right down',            ingredients: ['lichen', 'beetle', 'salt'],      curse: 'tap the rim twice with iron',        bottle: 'emerald',  cap: 'glass',  brewCol: '#7FC4B5' },
  ];

  const ingById = Object.fromEntries(INGREDIENTS.map(i => [i.id, i]));
  const bottleById = Object.fromEntries(BOTTLES.map(b => [b.id, b]));
  const capById = Object.fromEntries(CAPS.map(c => [c.id, c]));

  const ingName = (id) => (ingById[id] || {}).name || id;
  const ingCol = (id) => (ingById[id] || {}).col || '#ccc';
  const bottleName = (id) => (bottleById[id] || {}).name || id;
  const capName = (id) => (capById[id] || {}).name || id;

  /* ---------------- local grimoire tracker ---------------- */
  const GRIMOIRE_KEY = 'town-of-nowhere-potion-grimoire-v1';
  function loadGrimoire() {
    try { const arr = JSON.parse(localStorage.getItem(GRIMOIRE_KEY) || '[]'); return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
  }
  function recordGrimoire(name) {
    const g = loadGrimoire();
    if (!g.includes(name)) {
      g.push(name);
      try { localStorage.setItem(GRIMOIRE_KEY, JSON.stringify(g)); } catch (e) {}
      return { total: g.length, isNew: true };
    }
    return { total: g.length, isNew: false };
  }

  /* ---------------- bespoke SVG artwork ---------------- */
  function jarSVG(ing) {
    const O = '#3A2418';
    const c = ing.col || '#9DB59A';
    return `<svg viewBox="0 0 32 32" aria-hidden="true">
      <rect x="11" y="3" width="10" height="4" rx="1.5" fill="#B57E4C" stroke="${O}" stroke-width="1.8"/>
      <path d="M11 7 H21 L24 12 V26 C24 28 22 29 16 29 C10 29 8 28 8 26 V12 Z" fill="#FFFDF8" stroke="${O}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M10 15 H22 V25.5 C22 26.8 20 27.3 16 27.3 C12 27.3 10 26.8 10 25.5 Z" fill="${c}"/>
      <path d="M11.5 13 V23" stroke="#FFF" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
    </svg>`;
  }

  function bottleSVG(bId, capId = null) {
    const b = bottleById[bId] || BOTTLES[0];
    const O = '#2A150C';
    const gid = `btl-${b.id}-${capId || 'open'}`;
    let body = `<circle cx="32" cy="48" r="19" fill="url(#${gid})" stroke="${O}" stroke-width="2.6"/>`;
    if (b.shape === 'square') body = `<rect x="14" y="30" width="36" height="36" rx="7" fill="url(#${gid})" stroke="${O}" stroke-width="2.6"/>`;
    if (b.shape === 'tear') body = `<path d="M32 25 C44 36 51 45 51 54 C51 62 43 67 32 67 C21 67 13 62 13 54 C13 45 20 36 32 25 Z" fill="url(#${gid})" stroke="${O}" stroke-width="2.6"/>`;
    if (b.shape === 'hex') body = `<polygon points="32,27 49,36 49,57 32,67 15,57 15,36" fill="url(#${gid})" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>`;

    let capArt = '';
    if (capId === 'cork') capArt = `<path d="M25 18 L26.5 8 H37.5 L39 18 Z" fill="#C98D54" stroke="${O}" stroke-width="2.2"/>`;
    else if (capId === 'brass') capArt = `<rect x="23" y="9" width="18" height="10" rx="2.5" fill="#E3B24E" stroke="${O}" stroke-width="2.2"/><path d="M25 13 H39M25 16 H39" stroke="#7A5218" stroke-width="1.4"/>`;
    else if (capId === 'wax') capArt = `<path d="M23 12 H41 V20 C39 24 36 20 34 25 C32 21 29 24 27 20 C25 22 23 20 23 18 Z" fill="#B82A3E" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>`;
    else if (capId === 'glass') capArt = `<circle cx="32" cy="10" r="6" fill="#E6F4FA" stroke="${O}" stroke-width="2.2"/><rect x="28" y="15" width="8" height="5" fill="#CBE4F0" stroke="${O}" stroke-width="2"/>`;
    else if (capId === 'silver') capArt = `<rect x="24" y="10" width="16" height="9" rx="3" fill="#D4DEE6" stroke="${O}" stroke-width="2.2"/><path d="M22 15 Q32 4 42 15" fill="none" stroke="#8A9BA8" stroke-width="2.4"/>`;

    return `<svg viewBox="0 0 64 74" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${b.c1}"/><stop offset="100%" stop-color="${b.c2}"/></linearGradient></defs>
      <rect x="26" y="17" width="12" height="14" rx="2" fill="url(#${gid})" stroke="${O}" stroke-width="2.4"/>
      ${body}
      <path d="M22 40 Q20 49 23 56" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round" opacity=".38"/>
      <rect x="24" y="16" width="16" height="4.5" rx="2" fill="${b.c1}" stroke="${O}" stroke-width="2"/>
      ${capArt}
    </svg>`;
  }

  function capSVG(cId) {
    const O = '#2A150C';
    if (cId === 'cork') return `<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M16 42 L20 14 H36 L40 42 Z" fill="#C98D54" stroke="${O}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="26" cy="24" r="1.8" fill="#8C5928"/><circle cx="32" cy="33" r="1.5" fill="#8C5928"/></svg>`;
    if (cId === 'brass') return `<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="13" y="17" width="30" height="22" rx="4" fill="#E3B24E" stroke="${O}" stroke-width="2.5"/><path d="M16 24 H40M16 30 H40M16 35 H40" stroke="#7A5218" stroke-width="2"/></svg>`;
    if (cId === 'wax') return `<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M13 20 H43 V33 C40 42 35 35 32 45 C29 36 23 42 20 34 C16 38 13 34 13 29 Z" fill="#B82A3E" stroke="${O}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="28" cy="26" r="5" fill="#DF5C6E" opacity=".55"/></svg>`;
    if (cId === 'glass') return `<svg viewBox="0 0 56 56" aria-hidden="true"><polygon points="28,8 41,20 34,32 22,32 15,20" fill="#E4F4FC" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/><rect x="22" y="32" width="12" height="13" rx="2" fill="#C2DFEE" stroke="${O}" stroke-width="2.4"/></svg>`;
    return `<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M14 34 Q28 8 42 34" fill="none" stroke="#9AAAB8" stroke-width="3.6" stroke-linecap="round"/><rect x="16" y="26" width="24" height="16" rx="4" fill="#DCE6EE" stroke="${O}" stroke-width="2.5"/><circle cx="28" cy="34" r="3" fill="#6F8294"/></svg>`;
  }

  /* ---------------- WebAudio synthesized alchemy SFX ---------------- */
  const MUTE_KEY = 'town-of-nowhere-potion-mute-v1';
  const SFX = (() => {
    let ctx = null;
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }

    function ensure() {
      if (muted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
        osc.type = opts.type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(35, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.1;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) {}
    }
    function noise(dur, freq, endFreq, vol, delay = 0) {
      const ac = ensure();
      if (!ac) return;
      try {
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const f = ac.createBiquadFilter();
        f.type = 'lowpass';
        const t0 = ac.currentTime + delay;
        f.frequency.setValueAtTime(freq, t0);
        f.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t0 + dur);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f);
        f.connect(g);
        g.connect(ac.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } catch (e) {}
    }
    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
        if (!muted) tone(523.25, 0.1, { type: 'triangle', vol: 0.09 });
        return muted;
      },
      clink() {
        tone(740, 0.07, { type: 'sine', endFreq: 980, vol: 0.07 });
      },
      plop() {
        [0, 0.07, 0.14].forEach((d, i) => tone(240 + i * 70, 0.11, { type: 'sine', endFreq: 480 + i * 90, vol: 0.09, delay: d }));
      },
      curse() {
        [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.075, delay: i * 0.055 }));
      },
      stir(n) {
        noise(0.24, 900 + n * 250, 320, 0.09);
        tone(280 + n * 85, 0.18, { type: 'sine', endFreq: 420 + n * 100, vol: 0.08 });
      },
      pour() {
        noise(0.28, 1500, 700, 0.08);
        tone(420, 0.24, { type: 'sine', endFreq: 760, vol: 0.065 });
      },
      seal() {
        tone(290, 0.07, { type: 'triangle', endFreq: 620, vol: 0.1 });
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.09, delay: 0.08 + i * 0.06 }));
      },
      boom() {
        noise(0.55, 1600, 110, 0.24);
        tone(140, 0.42, { type: 'sawtooth', endFreq: 38, vol: 0.15 });
        tone(95, 0.48, { type: 'triangle', endFreq: 35, vol: 0.14, delay: 0.04 });
      },
    };
  })();

  /* ---------------- 60fps cauldron & boom canvas animations ---------------- */
  let cauldronRAF = null;
  let boomRAF = null;
  let swirlBoost = 0;
  let cauldronBubbles = [];
  let cauldronSparks = [];

  function stopCanvases() {
    if (cauldronRAF) { cancelAnimationFrame(cauldronRAF); cauldronRAF = null; }
    if (boomRAF) { cancelAnimationFrame(boomRAF); boomRAF = null; }
  }

  function spawnCauldronSparks(col) {
    if (reducedMotion()) return;
    for (let i = 0; i < 14; i++) {
      cauldronSparks.push({
        x: 0.5 + (Math.random() - 0.5) * 0.24,
        y: 0.44,
        vx: (Math.random() - 0.5) * 0.006,
        vy: -0.006 - Math.random() * 0.008,
        r: 2 + Math.random() * 3.5,
        life: 1,
        col,
      });
    }
  }

  function mountCauldronCanvas() {
    if (cauldronRAF) { cancelAnimationFrame(cauldronRAF); cauldronRAF = null; }
    const cv = $('.pt-cauldron-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    if (!cauldronBubbles.length) {
      for (let i = 0; i < 12; i++) {
        cauldronBubbles.push({
          x: 0.34 + Math.random() * 0.32,
          y: 0.44 - Math.random() * 0.28,
          r: 2.5 + Math.random() * 4.5,
          spd: 0.0018 + Math.random() * 0.0024,
          ph: Math.random() * Math.PI * 2,
        });
      }
    }

    function hexToBrew() {
      if (state.step === 'pick') {
        if (!state.pick.length) return '#59486E';
        return ingCol(state.pick[state.pick.length - 1]);
      }
      if (state.recipe && state.recipe.brewCol) return state.recipe.brewCol;
      return '#7AD69E';
    }

    function draw(now) {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);

      const t = reducedMotion() ? 0 : now * 0.001;
      swirlBoost = Math.max(0, swirlBoost * 0.93);
      const cx = w * 0.5;
      const cy = h * 0.58;
      const brewCol = hexToBrew();
      const blueFlame = state.step === 'stir' || state.step === 'bottle' || state.step === 'cap';

      /* ambient glow behind cauldron */
      const aura = ctx.createRadialGradient(cx, cy - 18 * dpr, 8 * dpr, cx, cy - 12 * dpr, 92 * dpr);
      aura.addColorStop(0, brewCol + '66');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy - 12 * dpr, 92 * dpr, 0, Math.PI * 2);
      ctx.fill();

      /* flickering hearth fire under pot */
      for (let i = -2; i <= 2; i++) {
        const fx = cx + i * 13 * dpr;
        const fy = cy + 44 * dpr;
        const fh = (14 + Math.sin(t * 9 + i * 1.4) * 4) * dpr;
        ctx.fillStyle = blueFlame ? (i % 2 === 0 ? '#69C6FF' : '#9FE6FF') : (i % 2 === 0 ? '#F29B38' : '#FBE07A');
        ctx.beginPath();
        ctx.moveTo(fx - 7 * dpr, fy);
        ctx.quadraticCurveTo(fx, fy - fh * 1.4, fx + 7 * dpr, fy);
        ctx.closePath();
        ctx.fill();
      }

      /* cast-iron cauldron body */
      ctx.fillStyle = '#241C28';
      ctx.strokeStyle = '#120C14';
      ctx.lineWidth = 3 * dpr;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12 * dpr, 52 * dpr, 38 * dpr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      /* cauldron specular highlight */
      ctx.strokeStyle = 'rgba(255, 240, 255, 0.14)';
      ctx.lineWidth = 4 * dpr;
      ctx.beginPath();
      ctx.arc(cx - 18 * dpr, cy + 10 * dpr, 24 * dpr, Math.PI * 0.85, Math.PI * 1.35);
      ctx.stroke();

      /* cauldron rim */
      ctx.fillStyle = '#33283A';
      ctx.strokeStyle = '#120C14';
      ctx.lineWidth = 2.6 * dpr;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 18 * dpr, 50 * dpr, 15 * dpr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      /* glowing potion surface */
      ctx.fillStyle = brewCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 18 * dpr, 43 * dpr, 10.5 * dpr, 0, 0, Math.PI * 2);
      ctx.fill();

      /* swirling vortex rings */
      const spin = t * (1.8 + state.stir * 1.1) + swirlBoost * 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2 * dpr;
      for (let r = 1; r <= 2; r++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy - 18 * dpr, r * 14 * dpr, r * 3.5 * dpr, 0, spin + r, spin + r + Math.PI * 1.15);
        ctx.stroke();
      }

      /* wooden stirring ladle during stir step */
      if (state.step === 'stir') {
        const lx = cx + Math.cos(spin) * 16 * dpr;
        ctx.strokeStyle = '#C98A55';
        ctx.lineWidth = 5 * dpr;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lx, cy - 18 * dpr);
        ctx.lineTo(lx + 18 * dpr, cy - 68 * dpr);
        ctx.stroke();
      }

      /* rising bubbles */
      const speedMult = 1 + state.stir * 0.45 + swirlBoost * 1.2;
      cauldronBubbles.forEach(b => {
        if (!reducedMotion()) {
          b.y -= b.spd * speedMult;
          if (b.y < 0.08) {
            b.y = 0.45;
            b.x = 0.34 + Math.random() * 0.32;
          }
        }
        const bx = (b.x + Math.sin(t * 2 + b.ph) * 0.015) * w;
        const by = b.y * h;
        const alpha = clamp((b.y - 0.06) * 2.2, 0, 0.72);
        ctx.strokeStyle = `rgba(255, 250, 240, ${alpha.toFixed(2)})`;
        ctx.fillStyle = brewCol + '66';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.arc(bx, by, b.r * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      /* burst sparks */
      for (let i = cauldronSparks.length - 1; i >= 0; i--) {
        const sp = cauldronSparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= 0.026;
        if (sp.life <= 0) { cauldronSparks.splice(i, 1); continue; }
        ctx.globalAlpha = clamp(sp.life, 0, 1);
        ctx.fillStyle = sp.col;
        ctx.beginPath();
        ctx.arc(sp.x * w, sp.y * h, sp.r * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!reducedMotion() || cauldronSparks.length > 0) {
        cauldronRAF = requestAnimationFrame(draw);
      }
    }
    cauldronRAF = requestAnimationFrame(draw);
  }

  function mountBoomCanvas() {
    if (boomRAF) { cancelAnimationFrame(boomRAF); boomRAF = null; }
    const cv = $('.pt-boom-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const puffs = Array.from({ length: 28 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.25;
      const spd = 1.4 + Math.random() * 3.4;
      return {
        x: 0.5, y: 0.55,
        vx: Math.cos(ang) * spd * 0.005,
        vy: Math.sin(ang) * spd * 0.007,
        r: 7 + Math.random() * 14,
        col: ['#F5A35C', '#E86A8E', '#B9A6C9', '#5A4A52', '#FCE18A'][i % 5],
        life: 1,
      };
    });
    let frame = 0;
    function drawBoom() {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);
      frame++;

      /* expanding shockwave ring */
      const ringR = Math.min(w * 0.42, (12 + frame * 3.8) * dpr);
      const ringA = Math.max(0, 1 - frame / 34);
      if (ringA > 0) {
        ctx.strokeStyle = `rgba(252, 225, 138, ${ringA.toFixed(2)})`;
        ctx.lineWidth = 4 * dpr;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.55, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      /* soot & spark puffs */
      puffs.forEach(p => {
        if (!reducedMotion()) {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.life = Math.max(0.22, p.life - 0.012);
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      /* bold storybook BOOM starburst */
      ctx.fillStyle = '#FCE18A';
      ctx.strokeStyle = '#2A150C';
      ctx.lineWidth = 3 * dpr;
      ctx.font = `900 ${Math.round(34 * dpr)}px Fraunces, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('BOOM!', w * 0.5, h * 0.52);
      ctx.fillText('BOOM!', w * 0.5, h * 0.52);

      if (!reducedMotion() && frame < 75) {
        boomRAF = requestAnimationFrame(drawBoom);
      }
    }
    boomRAF = requestAnimationFrame(drawBoom);
  }

  /* ---------------- game state (exact fields preserved) ---------------- */
  const state = {
    phase: 'intro',
    step: 'pick',
    recipe: null,
    shelfIds: [],
    curseOpts: [],
    pick: [],
    curse: null,
    stir: 0,
    bottle: null,
    cap: null,
    attempt: 1,
    booms: 0,
    notice: '',
  };

  let helpOpen = false;
  const STEP_ORDER = ['pick', 'curse', 'stir', 'bottle', 'cap'];
  const STEP_LABELS = { pick: '1. Ingredients', curse: '2. Curse', stir: '3. Stir', bottle: '4. Bottle', cap: '5. Cap' };

  function ensureBrewPools() {
    if (!state.recipe) return;
    if (!Array.isArray(state.shelfIds) || state.shelfIds.length < 3 || !state.recipe.ingredients.every(id => state.shelfIds.includes(id))) {
      const others = shuffle(INGREDIENTS.map(i => i.id).filter(id => !state.recipe.ingredients.includes(id))).slice(0, 9);
      state.shelfIds = shuffle([...state.recipe.ingredients, ...others]);
    }
    if (!Array.isArray(state.curseOpts) || !state.curseOpts.includes(state.recipe.curse)) {
      const others = shuffle(CURSES.filter(c => c !== state.recipe.curse)).slice(0, 5);
      state.curseOpts = shuffle([state.recipe.curse, ...others]);
    }
  }

  function newPotion() {
    stopCanvases();
    state.recipe = POTIONS[rnd(POTIONS.length)];
    state.step = 'pick';
    state.pick = [];
    state.curse = null;
    state.stir = 0;
    state.bottle = null;
    state.cap = null;
    state.shelfIds = [];
    state.curseOpts = [];
    ensureBrewPools();
    state.notice = '';
    state.phase = 'brew';
    renderBrew();
  }

  /* ---------------- shell chrome: topbar + HUD + help ---------------- */
  function shellHTML(statusText, statusClass, bodyHTML, showHud = true) {
    const stepIdx = Math.max(0, STEP_ORDER.indexOf(state.step));
    const grimoireCount = loadGrimoire().length;
    const hud = showHud ? `
      <div class="pt-hud" aria-label="Brewing status">
        <div class="pt-hud-tile">
          <span class="pt-hud-label">Brewing Step</span>
          <span class="pt-hud-val">${esc(STEP_LABELS[state.step] || 'Brewing')}</span>
          <div class="pt-step-pips" aria-hidden="true">
            ${STEP_ORDER.map((s, idx) => `<span class="pt-step-pip ${idx < stepIdx ? 'is-done' : idx === stepIdx ? 'is-now' : ''}"></span>`).join('')}
          </div>
        </div>
        <div class="pt-hud-tile">
          <span class="pt-hud-label">Attempt</span>
          <span class="pt-hud-val">#${state.attempt}</span>
          <span class="pt-hud-sub">Explosions: ${state.booms}</span>
        </div>
        <div class="pt-hud-tile">
          <span class="pt-hud-label">Grimoire</span>
          <span class="pt-hud-val">${grimoireCount} / ${POTIONS.length}</span>
          <span class="pt-hud-sub">Forbidden recipes</span>
        </div>
        <div class="pt-hud-tile">
          <span class="pt-hud-label">Your Purse</span>
          <span class="pt-hud-val">$${getWallet()}</span>
          <span class="pt-hud-sub">+$14 &amp; +3% Sebastian</span>
        </div>
      </div>` : '';

    return `
      <div class="pt-shell">
        <div class="pt-topbar">
          <span class="pt-status-pill ${statusClass}"><span class="pt-status-dot" aria-hidden="true"></span>${esc(statusText)}</span>
          <div class="pt-tools">
            <button class="pt-tool-btn" type="button" id="pt-help-btn" aria-haspopup="dialog">? How to play</button>
            <button class="pt-tool-btn" type="button" id="pt-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="${SFX.isMuted() ? 'Unmute sound effects' : 'Mute sound effects'}">${SFX.isMuted() ? '🔇 Muted' : '🔊 Sound'}</button>
          </div>
        </div>
        ${hud}
        ${bodyHTML}
      </div>
      ${helpOpen ? helpModalHTML() : ''}`;
  }

  function helpModalHTML() {
    return `
      <div class="pt-help-back" id="pt-help-back" role="dialog" aria-modal="true" aria-labelledby="pt-help-title">
        <div class="pt-help-box">
          <button class="pt-close-btn" type="button" id="pt-help-close" aria-label="Close help">✕</button>
          <h2 id="pt-help-title" class="section-title">How to play · Sebastian's Potion</h2>
          <ol class="pt-help-list">
            <li><b>Read the pinned recipe carefully:</b> Every detail matters — the <b>3 ingredients</b>, the <b>curse</b>, the <b>bottle</b>, and the <b>cap</b>.</li>
            <li><b>Follow all 5 stages:</b> Drop in the 3 ingredients → speak the exact curse → stir 3 times → pour into the right bottle → seal with the right cap.</li>
            <li><b>Don't slip up:</b> One wrong pick makes the cauldron <b>explode in your face</b>, and you start a new brew.</li>
            <li><b>Collect &amp; confess:</b> Finish the potion for <b>$14</b> and <b>+3% Sebastian friendship</b> — then visit Orion at the Town Hall!</li>
          </ol>
          <div class="pt-kbd-row">
            <span class="pt-kbd-pill">1–0, -, = : Pick shelf jar</span>
            <span class="pt-kbd-pill">1–6 : Curse / Bottle / Cap</span>
            <span class="pt-kbd-pill">Enter / Space : Drop or Stir</span>
            <span class="pt-kbd-pill">M : Mute</span>
          </div>
        </div>
      </div>`;
  }

  function bindChrome() {
    const muteBtn = $('#pt-mute-btn');
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = SFX.toggleMute();
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', m ? 'Unmute sound effects' : 'Mute sound effects');
      muteBtn.textContent = m ? '🔇 Muted' : '🔊 Sound';
    });
    const helpBtn = $('#pt-help-btn');
    if (helpBtn) helpBtn.addEventListener('click', () => { helpOpen = true; renderHelpOverlay(); });
    bindHelpEvents();
  }

  function renderHelpOverlay() {
    const old = $('#pt-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    root.insertAdjacentHTML('beforeend', helpModalHTML());
    bindHelpEvents();
    const close = $('#pt-help-close');
    if (close) close.focus();
  }

  function bindHelpEvents() {
    const back = $('#pt-help-back');
    const close = $('#pt-help-close');
    if (close) close.addEventListener('click', () => { helpOpen = false; if (back) back.remove(); });
    if (back) back.addEventListener('click', (e) => { if (e.target === back) { helpOpen = false; back.remove(); } });
  }

  function recipeCardHTML() {
    const r = state.recipe;
    const idx = STEP_ORDER.indexOf(state.step);
    return `
      <div class="pt-recipe-card">
        <span class="pt-recipe-pin" aria-hidden="true"></span>
        <div>
          <span class="pt-recipe-kicker">Pinned beside the cauldron</span>
          <h2 class="pt-recipe-title">${esc(r.name)}</h2>
          <p class="pt-recipe-effect">“${esc(r.effect)}”</p>
        </div>
        <ul class="pt-recipe-rows">
          <li class="pt-recipe-row ${idx === 0 ? 'is-active' : idx > 0 ? 'is-done' : ''}">
            <b>1. Ingredients:</b>
            ${r.ingredients.map(i => `<span class="pt-ing-tag"><span class="pt-ing-dot" style="background:${ingCol(i)}"></span>${esc(ingName(i))}</span>`).join('')}
          </li>
          <li class="pt-recipe-row ${idx === 1 ? 'is-active' : idx > 1 ? 'is-done' : ''}">
            <b>2. Curse:</b> <span>${esc(r.curse)}</span>
          </li>
          <li class="pt-recipe-row ${idx === 2 ? 'is-active' : idx > 2 ? 'is-done' : ''}">
            <b>3. Stir:</b> <span>Three full turns until the glow steadies</span>
          </li>
          <li class="pt-recipe-row ${idx === 3 ? 'is-active' : idx > 3 ? 'is-done' : ''}">
            <b>4. Bottle:</b> <span>${esc(bottleName(r.bottle))}</span>
          </li>
          <li class="pt-recipe-row ${idx === 4 ? 'is-active' : ''}">
            <b>5. Cap:</b> <span>${esc(capName(r.cap))}</span>
          </li>
        </ul>
      </div>`;
  }

  function boom(why) {
    state.booms++;
    state.phase = 'boom';
    SFX.boom();
    screenBoom(why);
  }

  /* ---------------- active brewing workbench ---------------- */
  const SHELF_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

  function cauldronCaption() {
    if (state.step === 'pick') return state.pick.length ? `Selected ${state.pick.length}/3 — ready for the cauldron` : 'Simmering gently over hearth coals…';
    if (state.step === 'curse') return 'Ingredients dissolved! Speak the exact curse…';
    if (state.step === 'stir') return ['The brew waits for your ladle.', 'It turns a curious luminous tint…', 'One last turn — steady hands!'][Math.min(2, state.stir)];
    if (state.step === 'bottle') return 'Humming softly! Choose the right phial…';
    return `Poured into ${bottleName(state.bottle)} — seal it fast!`;
  }

  function renderBrew() {
    ensureBrewPools();
    const step = state.step;
    let workHTML = '';

    if (step === 'pick') {
      const shelfItems = state.shelfIds.map(id => ingById[id]).filter(Boolean);
      workHTML = `
        <div class="pt-work-head">
          <h3 class="pt-work-title">Step 1 · Choose the three ingredients</h3>
          <span class="pt-work-hint">${state.pick.length} of 3 selected</span>
        </div>
        <div class="pt-jar-grid" role="group" aria-label="Apothecary ingredient shelf">
          ${shelfItems.map((ing, i) => {
            const on = state.pick.includes(ing.id);
            return `<button class="pt-jar ${on ? 'is-on' : ''}" type="button" data-ing="${ing.id}" aria-pressed="${on}">
              <span class="pt-jar-svg">${jarSVG(ing)}</span>
              <span class="pt-jar-name">${esc(ing.name)}</span>
              ${SHELF_KEYS[i] ? `<kbd>${SHELF_KEYS[i]}</kbd>` : ''}
            </button>`;
          }).join('')}
        </div>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn ghost" type="button" id="pt-clear-pick" ${state.pick.length ? '' : 'disabled'}>Put jars back</button>
          <button class="btn primary" type="button" id="pt-cauldron" ${state.pick.length === 3 ? '' : 'disabled'}>Into the cauldron (${state.pick.length}/3) <kbd>Enter</kbd></button>
        </div>`;
    } else if (step === 'curse') {
      workHTML = `
        <div class="pt-work-head">
          <h3 class="pt-work-title">Step 2 · Speak the exact curse</h3>
          <span class="pt-work-hint">One slip and the flame leaps!</span>
        </div>
        <div class="pt-curse-grid" role="group" aria-label="Curse incantations">
          ${state.curseOpts.map((c, i) => `<button class="pt-scroll-btn" type="button" data-curse="${esc(c)}">
            <span class="pt-rune" aria-hidden="true">✧</span>
            <span>${esc(c)}</span>
            <kbd>${i + 1}</kbd>
          </button>`).join('')}
        </div>`;
    } else if (step === 'stir') {
      workHTML = `
        <div class="pt-work-head">
          <h3 class="pt-work-title">Step 3 · Stir the cauldron (${state.stir} of 3)</h3>
          <span class="pt-work-hint">Turn it slowly until the vapours clear</span>
        </div>
        <div class="pt-stir-panel">
          <div>
            <p class="about" style="margin:0"><b>${['First turn:', 'Second turn:', 'Final turn:'][Math.min(2, state.stir)]}</b> ${['Nothing yet — give it a strong clockwise swirl.', 'The liquid shimmers bright and thickens.', 'Almost settled — one more turn to lock the charm.'][Math.min(2, state.stir)]}</p>
            <div class="pt-stir-dots" aria-label="${state.stir} of 3 stirs complete">
              ${[0, 1, 2].map(n => `<span class="pt-stir-dot ${n < state.stir ? 'is-on' : ''}">${n < state.stir ? '✓' : n + 1}</span>`).join('')}
            </div>
          </div>
          <button class="btn primary" type="button" id="pt-stir">Stir cauldron <kbd>Space</kbd></button>
        </div>`;
    } else if (step === 'bottle') {
      workHTML = `
        <div class="pt-work-head">
          <h3 class="pt-work-title">Step 4 · Pour into the right bottle</h3>
          <span class="pt-work-hint">Wrong glass shatters on contact</span>
        </div>
        <div class="pt-vessel-grid" role="group" aria-label="Potion bottles">
          ${BOTTLES.map((b, i) => `<button class="pt-vessel-btn" type="button" data-bottle="${b.id}">
            ${bottleSVG(b.id)}
            <span>${esc(b.name)}</span>
            <kbd>${i + 1}</kbd>
          </button>`).join('')}
        </div>`;
    } else {
      workHTML = `
        <div class="pt-work-head">
          <h3 class="pt-work-title">Step 5 · Seal ${esc(bottleName(state.bottle))} with the right cap</h3>
          <span class="pt-work-hint">Last move — don't pop it now!</span>
        </div>
        <div class="pt-vessel-grid" role="group" aria-label="Bottle caps">
          ${CAPS.map((c, i) => `<button class="pt-vessel-btn" type="button" data-cap="${c.id}">
            ${capSVG(c.id)}
            <span>${esc(c.name)}</span>
            <kbd>${i + 1}</kbd>
          </button>`).join('')}
        </div>`;
    }

    const bench = `
      <div class="pt-bench">
        <div class="pt-bench-top">
          <div class="pt-cauldron-box">
            <canvas class="pt-cauldron-canvas" aria-label="Bubbling cauldron animation"></canvas>
            <div class="pt-cauldron-caption">${esc(cauldronCaption())}</div>
          </div>
          ${recipeCardHTML()}
        </div>
        <div class="pt-work">${workHTML}</div>
        <div class="pt-bench-foot">
          <span>Sebastian watches the door, not the cauldron.</span>
          <span>“If it goes wrong, step back — not sideways.”</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Forbidden Section · ${STEP_LABELS[step]}`, 'is-live', bench, true);
    bindChrome();
    mountCauldronCanvas();

    root.querySelectorAll('[data-ing]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.ing;
      if (state.pick.includes(id)) state.pick = state.pick.filter(x => x !== id);
      else if (state.pick.length < 3) state.pick.push(id);
      SFX.clink();
      renderBrew();
    }));
    const clr = $('#pt-clear-pick');
    if (clr) clr.addEventListener('click', () => { state.pick = []; SFX.clink(); renderBrew(); });

    const caul = $('#pt-cauldron');
    if (caul) caul.addEventListener('click', () => {
      const want = [...state.recipe.ingredients].sort().join('|');
      const got = [...state.pick].sort().join('|');
      if (want === got) {
        state.step = 'curse';
        SFX.plop();
        spawnCauldronSparks(state.recipe.brewCol || '#8ADBA8');
        renderBrew();
      } else {
        boom('Wrong ingredients. The cauldron hisses, swells — and goes off.');
      }
    });

    root.querySelectorAll('[data-curse]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.curse === state.recipe.curse) {
        state.curse = b.dataset.curse;
        state.step = 'stir';
        SFX.curse();
        spawnCauldronSparks('#79D0FF');
        renderBrew();
      } else {
        boom('The wrong curse. The flame jumps straight up at your eyebrows.');
      }
    }));

    const stirBtn = $('#pt-stir');
    if (stirBtn) stirBtn.addEventListener('click', () => {
      state.stir++;
      swirlBoost = 1;
      SFX.stir(state.stir);
      spawnCauldronSparks(state.recipe.brewCol || '#FCE18A');
      if (state.stir >= 3) state.step = 'bottle';
      renderBrew();
    });

    root.querySelectorAll('[data-bottle]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.bottle === state.recipe.bottle) {
        state.bottle = b.dataset.bottle;
        state.step = 'cap';
        SFX.pour();
        spawnCauldronSparks('#E3D7F7');
        renderBrew();
      } else {
        boom('The glass was still hot. It shatters and the potion splashes your face.');
      }
    }));

    root.querySelectorAll('[data-cap]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.cap === state.recipe.cap) {
        state.cap = b.dataset.cap;
        SFX.seal();
        screenBrewed();
      } else {
        boom('Wrong cap. The potion reacts with the seal — and pops.');
      }
    }));
  }

  /* ---------------- BOOM! ---------------- */
  function screenBoom(why) {
    stopCanvases();
    const body = `
      <div class="pt-boom-card is-shake">
        <canvas class="pt-boom-canvas" aria-hidden="true"></canvas>
        <span class="pt-ribbon" style="background:#F9D3DD">Attempt #${state.attempt} · Soot Everywhere</span>
        <h2 class="section-title" style="color:#FFF9EE">It explodes in your face!</h2>
        <p class="about">${esc(why)} Sebastian doesn't even look up from the keyhole. “Soot washes off,” he says. “Mostly.”</p>
        <p class="about" style="font-size:.84rem;opacity:.85">Explosions so far: <b>${state.booms}</b> · The pinned recipe is still waiting by the cauldron.</p>
        <div class="btn-row">
          <button class="btn primary" type="button" id="pt-again">Wipe soot &amp; try again <kbd>Enter</kbd></button>
        </div>
      </div>`;

    root.innerHTML = shellHTML('BOOM! Try Again', 'is-boom', body, true);
    bindChrome();
    mountBoomCanvas();
    const again = $('#pt-again');
    if (again) {
      again.addEventListener('click', () => { state.attempt++; newPotion(); });
      again.focus();
    }
  }

  /* ---------------- brewed! ($14 + 3% Sebastian + trackPlay) ---------------- */
  function screenBrewed() {
    stopCanvases();
    const r = state.recipe;
    const grim = recordGrimoire(r.name);
    const before = getMeter('sebastian', 'friendship');
    setMeter('sebastian', 'friendship', before + 3);
    trackPlay('sebastian');
    const after = getMeter('sebastian', 'friendship');
    const paid = window.Orion && typeof Orion.addWallet === 'function' ? Orion.addWallet(14) : getWallet();
    state.phase = 'brewed';

    const body = `
      <div class="pt-parchment">
        <div class="pt-react-grid">
          <div class="pt-done-vial" aria-label="Sealed potion bottle">${bottleSVG(r.bottle, r.cap)}</div>
          <div>
            <span class="pt-ribbon" style="background:#FBE6A2">✦ Sealed ${grim.isNew ? '· New Grimoire Entry!' : ''}</span>
            <h2 class="section-title">${esc(r.name)} — bottled, capped, and humming quietly.</h2>
            <p class="about">Sebastian lifts the phial to the lantern, tilts it, and for half a second looks almost proud. “${esc(r.effect.charAt(0).toUpperCase() + r.effect.slice(1))}. Exactly what it should do.” He slides <b>$14</b> across the desk.</p>
          </div>
        </div>
        <div class="pt-stats-grid">
          <div class="pt-stat-box"><b>+$14</b><span>Purse now $${paid}</span></div>
          <div class="pt-stat-box"><b>+3%</b><span>Sebastian (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%)</span></div>
          <div class="pt-stat-box"><b>${grim.total}/${POTIONS.length}</b><span>Grimoire Logged</span></div>
        </div>
        <p class="hand" style="font-size:1.18rem;margin:10px 0 14px">Sebastian presses a finger to his lips. “Don't breathe a word to Orion.”</p>
        <div class="btn-row">
          <button class="btn primary" type="button" id="pt-hall">Go to the Town Hall ${arrowIcon()}</button>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Potion Sealed · +$14', 'is-sealed', body, false);
    bindChrome();
    $('#pt-hall').addEventListener('click', screenHall);
  }

  /* ---------------- Town Hall: you tell Orion everything ---------------- */
  function screenHall() {
    const body = `
      <div class="pt-parchment">
        <div class="pt-react-grid">
          <div class="pt-react-face">${portraitOf(CHAR_BY_ID.orion, { variant: 'calm' })}</div>
          <div>
            <span class="pt-ribbon" style="background:var(--pblue)">Town Hall · The Bank</span>
            <h2 class="section-title">Orion is counting coins at the counter.</h2>
            <p class="about">He looks up slowly, smelling the faint smudge of moonmoss and candle smoke on your sleeves. “You've been in the library tower,” he says, and it isn't a question. “Out with it.”</p>
            <p class="about">You remember Sebastian's finger on his lips. You also remember every single ingredient, the curse, and the exact shade of the bottle.</p>
            <p class="hand">“Don't breathe a word to Orion,” Sebastian said.</p>
            <div class="btn-row" style="margin-top:12px">
              <button class="btn primary" type="button" id="pt-tell">Tell him every detail ${arrowIcon()}</button>
            </div>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Town Hall · Orion Asks', '', body, false);
    bindChrome();
    $('#pt-tell').addEventListener('click', screenReveal);
  }

  function screenReveal() {
    const sebF = getMeter('sebastian', 'friendship');
    const body = `
      <div class="pt-parchment">
        <span class="pt-ribbon" style="background:#FBE6A2">✦ You Told Him Everything</span>
        <h2 class="section-title">Every ingredient. Every curse. Every word.</h2>
        <p class="about">Orion listens without blinking, then lays his pen down with terrible precision. “Forbidden magic,” he says, “in my own library tower. Again.” He pushes back his chair and is gone.</p>
        <figure class="pt-fig">
          <img class="pt-illo" src="assets/illustrations/orion-smack.jpg" alt="Orion smacks Sebastian on the forehead in the library">
          <figcaption class="hand">Somewhere in the library tower, Orion smacks Sebastian right on the forehead.</figcaption>
        </figure>
        <p class="about">From the top of the hill floats a yelp, a small puff of violet soot, and a voice muttering something that sounds remarkably like <i>“it was just one potion.”</i></p>
        <p class="hand">Orion returns, straightens his cuffs, and smiles at you. “Thank you. That was the finest gossip I've had all year.”</p>
        <div class="pt-meta-pills">
          <span class="pt-pill is-gold">Your purse: $${getWallet()}</span>
          <span class="pt-pill is-vio">Sebastian Friendship: ${sebF > 0 ? '+' : ''}${sebF}%</span>
          <span class="pt-pill is-blue">Attempts: ${state.attempt} · Booms: ${state.booms}</span>
        </div>
        <div class="btn-row" style="margin-top:16px">
          <button class="btn primary" type="button" id="pt-again2">Brew another potion</button>
          <a class="btn ghost" href="character.html?id=sebastian">Back to Sebastian ${arrowIcon()}</a>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Mission Accomplished', 'is-sealed', body, false);
    bindChrome();
    $('#pt-again2').addEventListener('click', () => { state.attempt = 1; state.booms = 0; newPotion(); });
  }

  /* ---------------- intro ---------------- */
  function screenIntro() {
    stopCanvases();
    const sf = getMeter('sebastian', 'friendship');
    const grim = loadGrimoire().length;
    const body = `
      <div class="pt-parchment">
        <div class="pt-intro-grid">
          <div>
            <span class="pt-ribbon">✦ Forbidden Section · 12 Recipes</span>
            <h2 class="section-title">Sebastian shouldn't be brewing here</h2>
            <p class="about">The forbidden aisles smell of cold stone and candle smoke. A cast-iron cauldron sits tucked between the shelves with a recipe pinned beside it. “I need a steady pair of hands,” Sebastian says. “Follow the card to the letter — and don't drop anything.”</p>
            <div class="pt-rule-cards">
              <div class="pt-rule-card"><b>1. 3 Ingredients + Curse</b>Pick the exact 3 apothecary jars, then cast the right whispered curse.</div>
              <div class="pt-rule-card"><b>2. Stir, Bottle &amp; Cap</b>Stir 3 times, pour into the right glass, and seal it — one slip means <b>BOOM</b>.</div>
              <div class="pt-rule-card"><b>3. $14 &amp; A Secret</b>Earn <b>$14</b> and <b>+3% Sebastian friendship</b>. Then decide what to tell Orion.</div>
            </div>
            <div class="btn-row">
              <button class="btn primary" type="button" id="pt-start">Read the recipe ${arrowIcon()}</button>
            </div>
            <div class="pt-meta-pills">
              <span class="pt-pill is-gold">Your purse: $${getWallet()}</span>
              <span class="pt-pill is-vio">Sebastian Friendship: ${sf > 0 ? '+' : ''}${sf}%</span>
              <span class="pt-pill is-blue">Grimoire: ${grim}/${POTIONS.length}</span>
            </div>
          </div>
          <div class="pt-seb-hero">
            <div class="pt-seb-frame">${portraitOf(CHAR_BY_ID.sebastian, { variant: 'calm' })}</div>
            <p class="pt-quote">“And if it starts to glow bright orange, it's already too late. Step back.”</p>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Cauldron Ready', '', body, false);
    bindChrome();
    $('#pt-start').addEventListener('click', () => { state.attempt = 1; state.booms = 0; newPotion(); });
  }

  /* ---------------- keyboard shortcuts ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();

    if (k === 'escape' && helpOpen) {
      helpOpen = false;
      const b = $('#pt-help-back');
      if (b) b.remove();
      return;
    }
    if (helpOpen) return;
    if (k === 'm') {
      const mBtn = $('#pt-mute-btn');
      if (mBtn) mBtn.click();
      return;
    }

    if (state.phase === 'boom' && (k === 'enter' || k === ' ')) {
      e.preventDefault();
      const b = $('#pt-again');
      if (b) b.click();
      return;
    }

    if (state.phase !== 'brew') return;

    if (state.step === 'pick') {
      const idx = SHELF_KEYS.indexOf(k);
      if (idx >= 0 && idx < state.shelfIds.length) {
        e.preventDefault();
        const btn = root.querySelector(`[data-ing="${state.shelfIds[idx]}"]`);
        if (btn) btn.click();
        return;
      }
      if ((k === 'enter' || k === ' ') && state.pick.length === 3) {
        e.preventDefault();
        const cBtn = $('#pt-cauldron');
        if (cBtn) cBtn.click();
      }
    } else if (state.step === 'curse') {
      const n = parseInt(k, 10);
      if (n >= 1 && n <= state.curseOpts.length) {
        e.preventDefault();
        const btns = root.querySelectorAll('[data-curse]');
        if (btns[n - 1]) btns[n - 1].click();
      }
    } else if (state.step === 'stir') {
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        const sBtn = $('#pt-stir');
        if (sBtn) sBtn.click();
      }
    } else if (state.step === 'bottle') {
      const n = parseInt(k, 10);
      if (n >= 1 && n <= BOTTLES.length) {
        e.preventDefault();
        const btns = root.querySelectorAll('[data-bottle]');
        if (btns[n - 1]) btns[n - 1].click();
      }
    } else if (state.step === 'cap') {
      const n = parseInt(k, 10);
      if (n >= 1 && n <= CAPS.length) {
        e.preventDefault();
        const btns = root.querySelectorAll('[data-cap]');
        if (btns[n - 1]) btns[n - 1].click();
      }
    }
  });

  /* ---------------- saved progress (exact SAVE_KEY = 'potion') ---------------- */
  const SAVE_KEY = 'potion';
  const savedRun = App.gameLoad(SAVE_KEY);
  let resumed = false;
  if (savedRun && savedRun.phase === 'brew' && STEP_ORDER.includes(savedRun.step) && savedRun.recipe) {
    Object.assign(state, savedRun, { notice: '' });
    state.phase = 'brew';
    ensureBrewPools();
    resumed = true;
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed) {
    renderBrew();
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
