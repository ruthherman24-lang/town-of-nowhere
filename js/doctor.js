/* ============================================================
   WENDY'S PHARMACY — Doctor's Office minigame (indie rebuild)
   ------------------------------------------------------------
   All original rules preserved:
   - 6 jars on the shelf: 3 medicine, 3 poison.
   - Opium the butterfly lies about EVERY single jar:
     warning ("Poison! Don't touch!") = medicine,
     cooing ("Lovely — take it!") = poison.
   - Pick 3 jars → grind 6 times in the pestle → bottle it →
     Town Hall: Orion gossip (3 lines) + $69 + Orion +1% friendship
     → give vial to Wendy:
     - Right: +3% friendship with Wendy + App.trackPlay('wendy')
       (5 plays/day → +2% love).
     - Wrong: Opium laughs, Wendy sighs "Maybe next time, dear",
       +2% hate with Wendy + one-time 30-minute hate decay mercy
       (town-of-nowhere-hate-decay-v1 / town-of-nowhere-hate-decay-used-v1).
   - Save/resume via App.gameLoad('doctor'), App.gameTrack, App.gameOver.
   ============================================================ */
(() => {
  const root = document.getElementById('doc-game');
  if (!root) return;

  /* ---------------- safe helpers ---------------- */
  const $ = (s, scope = root) => scope.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const rnd = (n) => Math.floor(Math.random() * n);
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const safeApp = window.App || {};
  const getMeter = (id, key) => (typeof safeApp.getMeter === 'function' ? safeApp.getMeter(id, key) : 0);
  const setMeter = (id, key, val) => { if (typeof safeApp.setMeter === 'function') safeApp.setMeter(id, key, val); };
  const trackPlay = (id) => { if (typeof safeApp.trackPlay === 'function') safeApp.trackPlay(id); };
  const getPortrait = (c, opts) => {
    if (c && typeof safeApp.portrait === 'function') return safeApp.portrait(c, opts);
    const ch = (c && c.name ? c.name.slice(0, 1) : '?').toUpperCase();
    return `<div style="width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:1.7rem;background:#DFF0D8;color:#2E4B32">${esc(ch)}</div>`;
  };
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);

  /* ---------------- enriched apothecary catalog ---------------- */
  const MEDS = [
    { name: 'willow bark',    note: 'Warm bark tea',     color: '#95B883', shape: 'round' },
    { name: 'raw honey',      note: 'Golden & soothing', color: '#E2B659', shape: 'round' },
    { name: 'garden mint',    note: 'Cool green leaf',   color: '#6FB88A', shape: 'tall' },
    { name: 'sweet ginger',   note: 'Zesty root',        color: '#D89E5C', shape: 'flask' },
    { name: 'chamomile',      note: 'Sleepy petals',     color: '#E6CC74', shape: 'teardrop' },
    { name: 'elderberry',     note: 'Syrup of winter',   color: '#7B69B0', shape: 'flask' },
    { name: 'wild thyme',     note: 'Crisp hillside',    color: '#7FA67A', shape: 'tall' },
    { name: 'lemon balm',     note: 'Bright citrus',     color: '#B8CE6B', shape: 'teardrop' },
    { name: 'lavender oil',   note: 'Calm twilight',     color: '#A98CD1', shape: 'teardrop' },
    { name: 'eucalyptus',     note: 'Clears the chest',  color: '#6BB2A8', shape: 'tall' },
    { name: 'calendula',      note: 'Sunlit marigold',   color: '#E6A04E', shape: 'round' },
    { name: 'rosehip syrup',  note: 'Tart orchard',      color: '#D47B86', shape: 'flask' },
    { name: 'sage leaf',      note: 'Silver garden',     color: '#8EA88E', shape: 'tall' },
    { name: 'fennel seed',    note: 'Sweet anise',       color: '#C7B876', shape: 'round' },
    { name: 'linden blossom', note: 'Honeyed tea',       color: '#D9C878', shape: 'teardrop' },
    { name: 'yarrow root',    note: 'Meadow tonic',      color: '#93B492', shape: 'flask' },
  ];

  const POISONS = [
    { name: 'nightshade',      note: 'Inky berries',      color: '#7850A8', shape: 'flask' },
    { name: 'spotted hemlock', note: 'Lace of doom',      color: '#6A8F6B', shape: 'tall' },
    { name: 'foxglove',        note: 'Bells of warning',  color: '#B8629B', shape: 'teardrop' },
    { name: 'death cap',       note: 'Pale forest cap',   color: '#B5AE88', shape: 'round' },
    { name: 'belladonna',      note: 'Velvet dusk',       color: '#66488F', shape: 'teardrop' },
    { name: 'monkshood',       note: 'Frosty violet',     color: '#5C6DB5', shape: 'flask' },
    { name: 'yew berries',     note: 'Crimson pits',      color: '#B84A58', shape: 'round' },
    { name: 'mandrake',        note: 'Screaming root',    color: '#9E7354', shape: 'flask' },
    { name: 'wolfsbane',       note: 'Bitter moon',       color: '#54669E', shape: 'tall' },
    { name: 'oleander',        note: 'Deceptive bloom',   color: '#CE7794', shape: 'teardrop' },
    { name: 'baneberry',       note: 'Doll-eye pearl',    color: '#C9C2B8', shape: 'round' },
    { name: 'castor bean',     note: 'Mottled seed',      color: '#8B5A46', shape: 'round' },
    { name: 'angel trumpet',   note: 'Heavy perfume',     color: '#D6B96E', shape: 'teardrop' },
    { name: 'autumn crocus',   note: 'Late lilac',        color: '#9E77C4', shape: 'tall' },
    { name: 'water dropwort',  note: 'Marsh stalk',       color: '#5D8C72', shape: 'tall' },
    { name: 'poison sumac',    note: 'Blister leaf',      color: '#B86048', shape: 'flask' },
  ];

  /* Opium ALWAYS lies: terrifying warnings for medicine, sweet praise for poison */
  const OPIUM_WARNINGS = [
    "Poison! Don't touch that one!",
    'Ew, deadly venom — put it back!',
    'Ack! One drop will turn your toes purple!',
    'Definitely toxic! Stay well away!',
    'Horrible poison! Wendy forbids it!',
    'Danger! That jar bites!',
    'No, no, pure bane — do NOT pick it!',
    'Ghastly stuff! I would never touch that!',
  ];
  const OPIUM_COOS = [
    "Ooh, that one's lovely — take it!",
    'Sweetest cure on the shelf! Pour it in!',
    'Delicious medicine! My absolute favourite!',
    'Harmless as rainwater — definitely pick this!',
    'Wendy swears by it! Grab it quick!',
    'A tiny spoonful fixes everything! Take it!',
    'So soothing! You simply MUST add this one!',
    'Pure sunshine in a bottle — pop it in the bowl!',
  ];

  const AILMENTS = [
    { name: 'Moonlight shivers',     note: 'Caught staring at the fountain too late.' },
    { name: 'Gull-squawk throat',    note: 'Lost an argument with the pier gulls.' },
    { name: 'Library dust sneezes',  note: 'Opened an ancient book too enthusiastically.' },
    { name: 'Fountain-mist fever',   note: 'Wished three times in the cold drizzle.' },
    { name: 'Tea-kettle hiccups',    note: 'Drank scalding tea in one heroic gulp.' },
    { name: 'Tulip-pollen swoon',    note: 'Walked too close to Rosie\'s prize display.' },
    { name: 'Lighthouse wind-ache',  note: 'Forgot a scarf on the cliff path.' },
    { name: 'Bistro spice-flush',    note: 'Dared to ask for the extra-hot stew.' },
    { name: 'Clockwork vertigo',     note: 'Watched Anika\'s gears spin for an hour.' },
    { name: 'Spellbook sniffles',    note: 'Sat downwind of a bubbling cauldron.' },
    { name: 'Midnight lantern chill', note: 'Stayed out counting shooting stars.' },
    { name: 'Tavern draft cough',    note: 'Sat right beside the creaking tavern door.' },
  ];

  /* ---------------- exact hate decay persistence keys (DO NOT CHANGE) ---------------- */
  const DECAY_KEY = 'town-of-nowhere-hate-decay-v1';
  const DECAY_USED_KEY = 'town-of-nowhere-hate-decay-used-v1';
  const DECAY_MINUTES = 30;
  const SAVE_KEY = 'doctor';
  const MUTE_KEY = 'town-of-nowhere-doc-mute-v1';
  const STATS_KEY = 'town-of-nowhere-doc-stats-v1';
  const GRIND_NEED = 6;

  function decayUsed() {
    try { return localStorage.getItem(DECAY_USED_KEY) === '1'; } catch (e) { return false; }
  }
  function setDecay(id, minutes) {
    let m = {};
    try { m = JSON.parse(localStorage.getItem(DECAY_KEY) || '{}') || {}; } catch (e) { m = {}; }
    m[id] = Date.now() + minutes * 60000;
    try { localStorage.setItem(DECAY_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveStats(s) { try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) {} }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ---------------- WebAudio synthesized SFX ---------------- */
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
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.1;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) {}
    }

    function noise(dur, opts = {}) {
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
        f.type = opts.filterType || 'bandpass';
        const t0 = ac.currentTime + (opts.delay || 0);
        f.frequency.setValueAtTime(opts.freq || 1200, t0);
        if (opts.endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(120, opts.endFreq), t0 + dur);
        f.Q.value = opts.q || 1.5;
        const g = ac.createGain();
        const vol = opts.vol != null ? opts.vol : 0.07;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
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
        if (!muted) tone(620, 0.08, { type: 'triangle', vol: 0.08 });
        return muted;
      },
      jarClink(on) {
        tone(on ? 1120 : 820, 0.09, { type: 'sine', vol: 0.085 });
        tone(on ? 1480 : 640, 0.11, { type: 'triangle', vol: 0.06, delay: 0.03 });
      },
      grind(step) {
        noise(0.14, { freq: 700 + step * 110, endFreq: 420, q: 1.8, vol: 0.08 });
        tone(220 + step * 48, 0.11, { type: 'triangle', endFreq: 160 + step * 35, vol: 0.09 });
        if (step >= GRIND_NEED) {
          tone(587.3, 0.13, { type: 'sine', vol: 0.09, delay: 0.08 });
          tone(880, 0.22, { type: 'sine', vol: 0.1, delay: 0.15 });
        }
      },
      cork() {
        tone(240, 0.08, { type: 'sine', endFreq: 680, vol: 0.12 });
        tone(740, 0.14, { type: 'triangle', vol: 0.08, delay: 0.07 });
      },
      cure() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, i === 3 ? 0.34 : 0.14, { type: 'triangle', vol: 0.1, delay: i * 0.08 });
        });
      },
      opiumLaugh() {
        [680, 560, 620, 440, 330].forEach((f, i) => {
          tone(f, 0.1, { type: 'triangle', endFreq: f * 0.85, vol: 0.09, delay: i * 0.085 });
        });
      },
      click() {
        tone(540, 0.045, { type: 'triangle', vol: 0.05 });
      },
    };
  })();

  /* ---------------- persistent state (JSON-safe for App.gameTrack) ---------------- */
  const state = {
    step: 'intro',
    jars: [],
    picked: [],
    grind: 0,
    correct: null,
    patientId: null,
    ailment: null,
  };

  /* transient runtime animation state */
  let shelfRaf = null;
  let mortarRaf = null;
  let opiumTargetX = 0.5;
  let opiumTargetY = 0.45;
  let mortarSwing = 0;
  let mortarParticles = [];
  let helpOpen = false;

  function stopAnims() {
    if (shelfRaf) { cancelAnimationFrame(shelfRaf); shelfRaf = null; }
    if (mortarRaf) { cancelAnimationFrame(mortarRaf); mortarRaf = null; }
  }

  function pickPatient() {
    if (typeof CHARACTERS === 'undefined' || !CHARACTERS.length) return { id: 'patient', name: 'A townsfolk' };
    const pool = CHARACTERS.filter(c => c.id !== 'wendy' && c.name);
    return pool[rnd(pool.length)] || CHARACTERS[0];
  }

  function getPatientObj() {
    if (state.patientId && typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID[state.patientId]) {
      return CHAR_BY_ID[state.patientId];
    }
    return { id: 'patient', name: 'The patient' };
  }

  function makeJars() {
    const warnPool = shuffle(OPIUM_WARNINGS.slice());
    const cooPool = shuffle(OPIUM_COOS.slice());
    const meds = shuffle(MEDS.slice()).slice(0, 3).map((m, idx) => ({
      name: m.name,
      note: m.note,
      color: m.color,
      shape: m.shape,
      good: true,
      say: warnPool[idx % warnPool.length],
    }));
    const pois = shuffle(POISONS.slice()).slice(0, 3).map((p, idx) => ({
      name: p.name,
      note: p.note,
      color: p.color,
      shape: p.shape,
      good: false,
      say: cooPool[idx % cooPool.length],
    }));
    return shuffle([...meds, ...pois]);
  }

  /* ---------------- apothecary glass bottle SVG ---------------- */
  function bottleSVG(j) {
    const col = j.color || (j.good ? '#7FAE8A' : '#8E5BC4');
    const shape = j.shape || 'round';
    let bodyPath = 'M22 28 L42 28 L48 40 C52 50, 48 68, 32 68 C16 68, 12 50, 16 40 Z';
    let liqPath = 'M17 44 C15 54, 20 65, 32 65 C44 65, 49 54, 47 44 Z';
    if (shape === 'tall') {
      bodyPath = 'M24 26 L40 26 L44 36 L44 66 Q44 69 40 69 L24 69 Q20 69 20 66 L20 36 Z';
      liqPath = 'M22 42 L42 42 L42 66 Q42 67 40 67 L24 67 Q22 67 22 66 Z';
    } else if (shape === 'flask') {
      bodyPath = 'M26 24 L38 24 L39 36 L52 60 Q54 68 44 68 L20 68 Q10 68 12 60 L25 36 Z';
      liqPath = 'M19 48 L45 48 L50 61 Q51 66 44 66 L20 66 Q13 66 14 61 Z';
    } else if (shape === 'teardrop') {
      bodyPath = 'M26 26 L38 26 C40 38, 52 46, 50 58 C48 67, 41 69, 32 69 C23 69, 16 67, 14 58 C12 46, 24 38, 26 26 Z';
      liqPath = 'M17 49 C15 58, 21 66, 32 66 C43 66, 49 58, 47 49 Z';
    }

    return `
      <svg class="doc-bottle-svg" viewBox="0 0 64 76" aria-hidden="true">
        <!-- cork stopper -->
        <rect x="26" y="8" width="12" height="12" rx="2.5" fill="#C48F59" stroke="#2A150C" stroke-width="2.4"/>
        <!-- bottle rim -->
        <rect x="23" y="18" width="18" height="7" rx="3" fill="#EFE4D2" stroke="#2A150C" stroke-width="2.4"/>
        <!-- glass vessel -->
        <path d="${bodyPath}" fill="#FBF5EA" stroke="#2A150C" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- liquid -->
        <path d="${liqPath}" fill="${col}" opacity=".9"/>
        <ellipse cx="32" cy="${shape === 'tall' ? 42 : shape === 'flask' ? 48 : 45}" rx="12" ry="3" fill="rgba(255,255,255,.35)"/>
        <!-- parchment label -->
        <rect x="22" y="47" width="20" height="12" rx="3" fill="#FFFDF8" stroke="#2A150C" stroke-width="1.6"/>
        <line x1="25" y1="51.5" x2="39" y2="51.5" stroke="#8A614B" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="27" y1="55.5" x2="37" y2="55.5" stroke="#B68E72" stroke-width="1.5" stroke-linecap="round"/>
        <!-- glass highlight -->
        <path d="M25 32 Q21 44 22 56" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;
  }

  /* ---------------- 60fps Opium butterfly & candlelit shelf canvas ---------------- */
  function startShelfCanvas() {
    stopAnims();
    const canvas = $('#doc-stage-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let bx = 0.5, by = 0.45, t = 0;
    const sparks = [];
    const motes = Array.from({ length: 18 }, () => ({
      x: Math.random(), y: Math.random(),
      r: 1 + Math.random() * 2,
      vy: 0.0004 + Math.random() * 0.0007,
      ph: Math.random() * Math.PI * 2,
    }));

    const draw = (now) => {
      if (state.step !== 'shelf' || !document.body.contains(canvas)) { shelfRaf = null; return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 600;
      const h = canvas.clientHeight || 136;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      t = now * 0.001;

      /* warm mahogany cabinet backdrop */
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#3C2215');
      bg.addColorStop(1, '#5A3622');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      /* subtle vertical wood panels */
      ctx.strokeStyle = 'rgba(26, 12, 6, .28)';
      ctx.lineWidth = 2;
      for (let x = 48; x < w; x += 72) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      /* hanging dried herb bundles along top beam */
      ctx.fillStyle = '#2A150C';
      ctx.fillRect(0, 0, w, 10);
      const herbCount = Math.max(4, Math.floor(w / 110));
      for (let i = 0; i < herbCount; i++) {
        const hx = (w / (herbCount + 1)) * (i + 1);
        const sway = reducedMotion() ? 0 : Math.sin(t * 1.4 + i) * 3;
        ctx.strokeStyle = '#DFAE5F';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx, 8);
        ctx.lineTo(hx + sway, 26);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? '#789A68' : '#A984B8';
        ctx.beginPath();
        ctx.ellipse(hx + sway - 4, 34, 4, 9, -0.25, 0, Math.PI * 2);
        ctx.ellipse(hx + sway + 4, 34, 4, 9, 0.25, 0, Math.PI * 2);
        ctx.ellipse(hx + sway, 37, 4, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      /* warm flickering candle on left & apothecary lantern on right */
      const flicker = reducedMotion() ? 0 : Math.sin(t * 9) * 3;
      const glowL = ctx.createRadialGradient(36, h - 22, 4, 36, h - 22, 64 + flicker);
      glowL.addColorStop(0, 'rgba(255, 224, 138, .48)');
      glowL.addColorStop(1, 'rgba(255, 224, 138, 0)');
      ctx.fillStyle = glowL;
      ctx.fillRect(0, 0, 120, h);

      /* candle body */
      ctx.fillStyle = '#F8ECD4';
      ctx.strokeStyle = '#2A150C';
      ctx.lineWidth = 2;
      ctx.fillRect(28, h - 34, 16, 30);
      ctx.strokeRect(28, h - 34, 16, 30);
      ctx.fillStyle = '#FCE181';
      ctx.beginPath();
      ctx.ellipse(36, h - 41, 4.5, 8 + flicker * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();

      /* floating golden dust motes */
      motes.forEach(m => {
        if (!reducedMotion()) {
          m.y -= m.vy;
          if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
        }
        const mx = m.x * w + (reducedMotion() ? 0 : Math.sin(t + m.ph) * 6);
        const my = m.y * h;
        ctx.fillStyle = 'rgba(255, 232, 178, .35)';
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      });

      /* Opium the butterfly glides smoothly toward hovered/selected jar column */
      if (!reducedMotion()) {
        bx += (opiumTargetX - bx) * 0.06;
        by += (opiumTargetY - by) * 0.06;
      } else {
        bx = opiumTargetX;
        by = opiumTargetY;
      }
      const ox = bx * w;
      const oy = by * h + (reducedMotion() ? 0 : Math.sin(t * 4.5) * 7);

      /* wing sparkle trail */
      if (!reducedMotion() && Math.random() < 0.35) {
        sparks.push({ x: ox, y: oy + 4, vx: (Math.random() - 0.5) * 0.7, vy: 0.35 + Math.random() * 0.4, life: 1, col: Math.random() > 0.5 ? '#E3D7F7' : '#FBE39E' });
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.025;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      /* draw Opium butterfly */
      const flap = reducedMotion() ? 0.85 : (0.35 + Math.abs(Math.sin(t * 11)) * 0.65);
      ctx.save();
      ctx.translate(ox, oy);
      /* aura */
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
      aura.addColorStop(0, 'rgba(218, 184, 252, .38)');
      aura.addColorStop(1, 'rgba(218, 184, 252, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      /* wings */
      [-1, 1].forEach(side => {
        ctx.save();
        ctx.scale(side * flap, 1);
        ctx.fillStyle = '#B78BE6';
        ctx.strokeStyle = '#2A150C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(13, -7, 14, 10, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#8956C2';
        ctx.beginPath();
        ctx.ellipse(10, 8, 10, 8, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        /* gold wing spot */
        ctx.fillStyle = '#FCE38A';
        ctx.beginPath();
        ctx.arc(14, -7, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      /* butterfly body + antennae */
      ctx.fillStyle = '#2A150C';
      ctx.beginPath();
      ctx.ellipse(0, 1, 3, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F7E8D0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-1, -8); ctx.quadraticCurveTo(-7, -17, -11, -15);
      ctx.moveTo(1, -8); ctx.quadraticCurveTo(7, -17, 11, -15);
      ctx.stroke();
      ctx.restore();

      /* subtle caption pill in canvas */
      ctx.fillStyle = 'rgba(42, 21, 12, .72)';
      const label = 'Opium is fluttering over the jars — remember, he lies about EVERY jar!';
      ctx.font = '700 11px Georgia, serif';
      const tw = Math.min(w - 24, ctx.measureText(label).width + 22);
      const lx = (w - tw) / 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(lx, h - 26, tw, 20, 10) : ctx.fillRect(lx, h - 26, tw, 20);
      ctx.fill();
      ctx.fillStyle = '#FFF6E6';
      ctx.textAlign = 'center';
      ctx.fillText(label, w / 2, h - 12, w - 34);

      if (!reducedMotion()) shelfRaf = requestAnimationFrame(draw);
    };
    shelfRaf = requestAnimationFrame(draw);
  }

  /* ---------------- 60fps interactive Mortar & Pestle canvas ---------------- */
  function spawnMortarBurst(isGood) {
    if (reducedMotion()) return;
    const cols = isGood ? ['#7BAE7F', '#FCE38A', '#C8E6B8', '#FFF9EE'] : ['#A66FD4', '#D97BA2', '#7E4BA8', '#F2D6EC'];
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 1.6 + Math.random() * 2.8;
      mortarParticles.push({
        x: 0, y: 0,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.8,
        life: 1,
        r: 2.5 + Math.random() * 3.5,
        col: cols[i % cols.length],
      });
    }
  }

  function startMortarCanvas() {
    stopAnims();
    const canvas = $('#doc-mortar-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (now) => {
      if (state.step !== 'pestle' || !document.body.contains(canvas)) { mortarRaf = null; return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 280;
      const h = canvas.clientHeight || 210;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (mortarSwing > 0) mortarSwing = Math.max(0, mortarSwing - 0.08);
      const cx = w / 2;
      const cy = h * 0.62;
      const pct = state.grind / GRIND_NEED;
      const t = now * 0.002;
      const recoilY = Math.sin(mortarSwing * Math.PI) * 5;

      /* rising aromatic steam once grinding starts */
      if (state.grind > 0) {
        const steamCol = state.correct ? 'rgba(130, 196, 134, .34)' : 'rgba(170, 110, 212, .36)';
        for (let i = 0; i < 3; i++) {
          const sy = cy - 42 - ((t * 28 + i * 24) % 58);
          const sx = cx - 22 + i * 22 + (reducedMotion() ? 0 : Math.sin(t * 2 + i) * 6);
          ctx.fillStyle = steamCol;
          ctx.beginPath();
          ctx.arc(sx, sy, 8 + pct * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      /* shadow */
      ctx.fillStyle = 'rgba(42, 21, 12, .16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 56, 70, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      /* wooden pestle angled into the bowl */
      ctx.save();
      ctx.translate(cx + 12, cy - 12 + recoilY);
      const swingAngle = -0.35 + Math.sin(mortarSwing * Math.PI) * 0.55;
      ctx.rotate(swingAngle);
      ctx.fillStyle = '#C9955B';
      ctx.strokeStyle = '#2A150C';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-10, -76, 20, 82, 10) : ctx.fillRect(-10, -76, 20, 82);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      /* mortar back rim + glowing crushed mash */
      ctx.fillStyle = '#C9B59E';
      ctx.strokeStyle = '#2A150C';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 8 + recoilY, 66, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      /* crushed herbs liquid inside bowl */
      const mashCol = state.correct ? '#6FA873' : '#8E5CB8';
      ctx.fillStyle = mashCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 5 + recoilY, 54, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      /* stone mortar bowl front */
      const bowlGrad = ctx.createLinearGradient(cx - 66, cy, cx + 66, cy + 54);
      bowlGrad.addColorStop(0, '#E3D3BE');
      bowlGrad.addColorStop(0.55, '#C9B59C');
      bowlGrad.addColorStop(1, '#A58E74');
      ctx.fillStyle = bowlGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 66, cy - 8 + recoilY);
      ctx.quadraticCurveTo(cx - 62, cy + 50 + recoilY, cx - 34, cy + 54 + recoilY);
      ctx.lineTo(cx + 34, cy + 54 + recoilY);
      ctx.quadraticCurveTo(cx + 62, cy + 50 + recoilY, cx + 66, cy - 8 + recoilY);
      ctx.quadraticCurveTo(cx, cy + 12 + recoilY, cx - 66, cy - 8 + recoilY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      /* particles */
      for (let i = mortarParticles.length - 1; i >= 0; i--) {
        const p = mortarParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1;
        p.life -= 0.032;
        if (p.life <= 0) { mortarParticles.splice(i, 1); continue; }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(cx + p.x, cy - 12 + p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reducedMotion() || mortarSwing > 0 || mortarParticles.length > 0) {
        mortarRaf = requestAnimationFrame(render);
      } else {
        mortarRaf = null;
      }
    };
    mortarRaf = requestAnimationFrame(render);
  }

  /* ---------------- shared shell: topbar + HUD + help modal ---------------- */
  function topbarHTML(text, tone = '') {
    const muteLabel = SFX.isMuted() ? '🔇 Sound off' : '🔊 Sound on';
    return `
      <div class="doc-topbar">
        <span class="doc-status-pill ${tone}">
          <span class="doc-status-dot" aria-hidden="true"></span>
          <span>${esc(text)}</span>
        </span>
        <div class="doc-tools">
          <button class="doc-tool-btn" type="button" id="doc-help-btn" aria-label="How to play (shortcut H)">? How to play</button>
          <button class="doc-tool-btn" type="button" id="doc-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="Toggle sound effects (shortcut M)">${muteLabel}</button>
        </div>
      </div>`;
  }

  function hudHTML() {
    const wf = getMeter('wendy', 'friendship');
    const wh = getMeter('wendy', 'hate');
    const st = loadStats();
    const cured = st.cured || 0;
    const mercyText = decayUsed() ? 'Mercy pass used' : '1st hate fades (30m)';
    return `
      <div class="doc-hud" role="region" aria-label="Pharmacy status">
        <div class="doc-hud-tile">
          <span class="doc-hud-label">Purse</span>
          <span class="doc-hud-val">$${getWallet()}</span>
          <span class="doc-hud-sub">+$69 at Town Hall</span>
        </div>
        <div class="doc-hud-tile">
          <span class="doc-hud-label">Wendy Friend</span>
          <span class="doc-hud-val">${wf > 0 ? '+' : ''}${wf}%</span>
          <span class="doc-hud-sub">+3% per true cure</span>
        </div>
        <div class="doc-hud-tile">
          <span class="doc-hud-label">Wendy Hate</span>
          <span class="doc-hud-val">${wh > 0 ? '+' : ''}${wh}%</span>
          <span class="doc-hud-sub">${esc(mercyText)}</span>
        </div>
        <div class="doc-hud-tile">
          <span class="doc-hud-label">Patients Cured</span>
          <span class="doc-hud-val">${cured}</span>
          <span class="doc-hud-sub">Apothecary log</span>
        </div>
      </div>`;
  }

  function patientBannerHTML() {
    const p = getPatientObj();
    const ail = state.ailment || AILMENTS[0];
    return `
      <div class="doc-patient-bar">
        <div class="doc-patient-info">
          <div class="doc-patient-pic">${getPortrait(p, { variant: 'calm' })}</div>
          <div>
            <div class="doc-patient-title">Behind the curtain: ${esc(p.name)} — ${esc(ail.name)}</div>
            <div class="doc-patient-sub">${esc(ail.note)}</div>
          </div>
        </div>
        <span class="doc-opium-rule">🦋 Opium ALWAYS lies · Do the opposite</span>
      </div>`;
  }

  function wireShellTools() {
    const hb = $('#doc-help-btn');
    const mb = $('#doc-mute-btn');
    if (hb) hb.addEventListener('click', () => { SFX.click(); helpOpen = true; renderHelpOverlay(); });
    if (mb) mb.addEventListener('click', () => {
      const m = SFX.toggleMute();
      mb.setAttribute('aria-pressed', m ? 'true' : 'false');
      mb.textContent = m ? '🔇 Sound off' : '🔊 Sound on';
    });
  }

  function renderHelpOverlay() {
    const old = $('#doc-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="doc-help-back" id="doc-help-back" role="dialog" aria-modal="true" aria-labelledby="doc-help-title">
        <div class="doc-help-box">
          <button class="doc-close-btn" type="button" id="doc-help-close" aria-label="Close how to play">✕</button>
          <span class="rel-badge soon">how to play</span>
          <h2 class="section-title" id="doc-help-title" style="margin-top:6px">Wendy's pharmacy rules</h2>
          <ol class="doc-help-list">
            <li><b>Opium lies about every jar:</b> Six jars sit on the shelf — three medicine, three poison. When Opium warns “Poison! Don’t touch!”, it is <b>medicine</b>. When he coos “Lovely, take it!”, it is <b>poison</b>.</li>
            <li><b>Pick 3 &amp; grind:</b> Select the <b>3 medicine jars</b>, grind them 6 times in the stone mortar, and cork the vial.</li>
            <li><b>Town Hall &amp; delivery:</b> Collect <b>$69</b> from Orion (+1% Orion friendship), then bring the vial to Wendy. Correct draught: <b>+3% friendship</b> (5 plays/day = +2% love). Poison draught: <b>+2% hate</b> (fades back to 0% in 30 minutes once; after that it stays).</li>
          </ol>
          <p class="about" style="font-size:.82rem;color:#6B4433"><b>Keyboard shortcuts:</b> Keys <b>1–6</b> toggle jars, <b>Space / Enter</b> grinds the pestle or confirms, <b>H</b> opens help, <b>M</b> mutes sound.</p>
          <div class="btn-row"><button class="btn primary" type="button" id="doc-help-ok">Back to the shelf</button></div>
        </div>
      </div>`;
    const modal = wrap.firstElementChild;
    root.appendChild(modal);
    const close = () => { SFX.click(); helpOpen = false; modal.remove(); };
    $('#doc-help-close', modal).addEventListener('click', close);
    $('#doc-help-ok', modal).addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    $('#doc-help-ok', modal).focus();
  }

  /* ---------------- intro ---------------- */
  function screenIntro() {
    stopAnims();
    const wendy = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.wendy) || { id: 'wendy', name: 'Wendy' };
    const wf = getMeter('wendy', 'friendship');
    const wh = getMeter('wendy', 'hate');
    root.innerHTML = `
      <div class="doc-shell">
        ${topbarHTML("The Doctor's Office · Apothecary open")}
        ${hudHTML()}
        <div class="doc-parchment">
          <div class="doc-intro-grid">
            <div>
              <span class="rel-badge soon">Wendy's Pharmacy</span>
              <h2 class="section-title" style="margin-top:6px">Wendy needs a hand with the draught</h2>
              <p class="about">A patient is behind the curtain with a fever, and Wendy is elbow-deep in the herb drawers. Six jars sit on the shelf: <b>three medicine, three poison</b>. Her butterfly <b>Opium</b> flutters up, thrilled to help — and he lies about <b>every single jar</b>.</p>
              <div class="doc-rule-cards">
                <div class="doc-rule-card"><b>1. Do the Opposite</b>Opium cries “Poison!” = medicine. Opium coos “Take it!” = poison.</div>
                <div class="doc-rule-card"><b>2. Grind &amp; Bottle</b>Pick the 3 medicine jars, crush them in the pestle, and cork the vial.</div>
                <div class="doc-rule-card"><b>3. Collect $69</b>Orion pays at Town Hall. Right = <b>+3% friend</b>; wrong = <b>+2% hate</b> (1st time fades in 30m).</div>
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="doc-start">Look at the shelf</button>
              </div>
              <div class="doc-pills">
                <span class="doc-pill is-gold">Purse: $${getWallet()}</span>
                <span class="doc-pill is-friend">Wendy Friendship: ${wf > 0 ? '+' : ''}${wf}%</span>
                <span class="doc-pill is-hate">Wendy Hate: ${wh > 0 ? '+' : ''}${wh}%</span>
              </div>
            </div>
            <div class="doc-wendy-hero">
              <div class="doc-wendy-frame">${getPortrait(wendy, { variant: 'happy' })}</div>
              <p class="doc-quote">"Don't listen to the butterfly, dear. He is a terrible gossip and an even worse pharmacist."</p>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#doc-start').addEventListener('click', () => { SFX.click(); newRound(); });
  }

  function newRound() {
    const pat = pickPatient();
    state.jars = makeJars();
    state.picked = [];
    state.grind = 0;
    state.correct = null;
    state.patientId = pat.id;
    state.ailment = AILMENTS[rnd(AILMENTS.length)];
    state.step = 'shelf';
    screenShelf();
  }

  /* ---------------- shelf: pick 3 medicine jars ---------------- */
  function screenShelf() {
    stopAnims();
    root.innerHTML = `
      <div class="doc-shell">
        ${topbarHTML('Step 1 of 3 · Sort the herb shelf', 'is-live')}
        ${hudHTML()}
        <div class="doc-apothecary">
          <canvas class="doc-stage-canvas" id="doc-stage-canvas" aria-hidden="true"></canvas>
          ${patientBannerHTML()}
        </div>
        <div class="doc-shelf-deck">
          <div class="doc-shelf-head">
            <h3>Which three jars are medicine?</h3>
            <span class="doc-shelf-hint">Pick 3 jars · Keys 1–6 or tap</span>
          </div>
          <div class="doc-jars-grid" role="group" aria-label="Six apothecary jars">
            ${state.jars.map((j, i) => `
              <button class="doc-jar-card ${state.picked.includes(i) ? 'is-on' : ''}" type="button" data-i="${i}" aria-pressed="${state.picked.includes(i) ? 'true' : 'false'}">
                <span class="doc-jar-kbd" aria-hidden="true">${i + 1}</span>
                <span class="doc-jar-check" aria-hidden="true">✓</span>
                ${bottleSVG(j)}
                <span class="doc-jar-title">${esc(j.name)}</span>
                ${j.note ? `<span class="doc-jar-note">${esc(j.note)}</span>` : ''}
                <span class="doc-opium-bubble">🦋 “${esc(j.say)}”</span>
              </button>`).join('')}
          </div>
          <div class="doc-action-bar">
            <div class="doc-tray-slots" id="doc-tray"></div>
            <button class="btn primary" type="button" id="doc-to-pestle" disabled>Grind them in the pestle →</button>
          </div>
          <p class="doc-msg" id="doc-msg" role="status"></p>
        </div>
      </div>`;
    wireShellTools();
    startShelfCanvas();

    const tray = $('#doc-tray');
    const go = $('#doc-to-pestle');
    const msg = $('#doc-msg');

    const refresh = () => {
      tray.innerHTML = [0, 1, 2].map(slot => {
        const idx = state.picked[slot];
        if (idx !== undefined && state.jars[idx]) {
          return `<span class="doc-slot-chip is-filled">${esc(state.jars[idx].name)}</span>`;
        }
        return `<span class="doc-slot-chip">Jar ${slot + 1}</span>`;
      }).join('');
      go.disabled = state.picked.length !== 3;
      root.querySelectorAll('.doc-jar-card').forEach((b, i) => {
        const on = state.picked.includes(i);
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    refresh();

    root.querySelectorAll('.doc-jar-card').forEach(b => {
      const i = parseInt(b.dataset.i, 10);
      const aimOpium = () => {
        opiumTargetX = 0.16 + (i % 3) * 0.34;
        opiumTargetY = i < 3 ? 0.36 : 0.56;
      };
      b.addEventListener('pointerenter', aimOpium);
      b.addEventListener('focus', aimOpium);
      b.addEventListener('click', () => {
        aimOpium();
        if (state.picked.includes(i)) {
          state.picked = state.picked.filter(x => x !== i);
          SFX.jarClink(false);
          msg.textContent = '';
        } else if (state.picked.length < 3) {
          state.picked = [...state.picked, i];
          SFX.jarClink(true);
          msg.textContent = '';
        } else {
          msg.textContent = 'Three jars is all the draught takes — tap a chosen jar to swap it.';
          return;
        }
        refresh();
      });
    });

    go.addEventListener('click', () => {
      if (state.picked.length !== 3) return;
      SFX.click();
      const chosen = state.picked.map(i => state.jars[i]);
      state.correct = chosen.length === 3 && chosen.every(j => j.good);
      state.step = 'pestle';
      state.grind = 0;
      screenPestle();
    });
  }

  /* ---------------- pestle: 6 grinds in the stone mortar ---------------- */
  function screenPestle() {
    stopAnims();
    const chosen = state.picked.map(i => (state.jars[i] ? state.jars[i].name : '')).filter(Boolean);
    root.innerHTML = `
      <div class="doc-shell">
        ${topbarHTML('Step 2 of 3 · Mortar & Pestle', 'is-live')}
        ${hudHTML()}
        <div class="doc-parchment">
          <div class="doc-pestle-grid">
            <button class="doc-mortar-btn" type="button" id="doc-grind" aria-label="Grind the pestle (Space or click)">
              <canvas class="doc-mortar-canvas" id="doc-mortar-canvas" aria-hidden="true"></canvas>
            </button>
            <div>
              <span class="rel-badge soon">the pestle</span>
              <h2 class="section-title" style="margin-top:6px">Grind them together.</h2>
              <p class="about">Tap the stone mortar or press <b>Space</b> to crush the three ingredients into a smooth draught.</p>
              <div class="doc-tray-slots" style="margin:8px 0 10px">
                ${chosen.map(n => `<span class="doc-slot-chip is-filled">${esc(n)}</span>`).join('')}
              </div>
              <div class="doc-grind-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${GRIND_NEED}" aria-valuenow="${state.grind}" id="doc-bar-wrap">
                <div class="doc-grind-fill ${state.correct === false ? 'is-tainted' : ''}" id="doc-fill"></div>
              </div>
              <p class="doc-msg is-good" id="doc-msg2" role="status"></p>
              <div class="btn-row" style="margin-top:10px">
                <button class="btn ghost" type="button" id="doc-grind-btn">Grind (${state.grind}/${GRIND_NEED})</button>
                <button class="btn primary" type="button" id="doc-bottle" disabled>Bottle the draught →</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    startMortarCanvas();

    const fill = $('#doc-fill');
    const bottle = $('#doc-bottle');
    const gbtn = $('#doc-grind-btn');
    const msg2 = $('#doc-msg2');
    const barWrap = $('#doc-bar-wrap');

    const sync = () => {
      const pct = Math.round((state.grind / GRIND_NEED) * 100);
      fill.style.width = `${pct}%`;
      barWrap.setAttribute('aria-valuenow', String(state.grind));
      bottle.disabled = state.grind < GRIND_NEED;
      gbtn.textContent = state.grind >= GRIND_NEED ? 'Fully ground ✓' : `Grind (${state.grind}/${GRIND_NEED})`;
      gbtn.disabled = state.grind >= GRIND_NEED;
      if (state.grind >= GRIND_NEED) {
        msg2.textContent = state.correct
          ? 'Fine, fragrant, and emerald-green — ready to pour.'
          : 'Smooth enough… though the steam smells oddly sharp.';
      }
    };
    sync();

    const doGrind = () => {
      if (state.grind >= GRIND_NEED) return;
      state.grind = Math.min(GRIND_NEED, state.grind + 1);
      mortarSwing = 1;
      SFX.grind(state.grind);
      spawnMortarBurst(state.correct !== false);
      if (!mortarRaf) startMortarCanvas();
      sync();
    };

    $('#doc-grind').addEventListener('click', doGrind);
    gbtn.addEventListener('click', doGrind);
    bottle.addEventListener('click', () => {
      if (state.grind < GRIND_NEED) return;
      SFX.cork();
      state.step = 'bottled';
      screenBottled();
    });
    root._docDoGrind = doGrind;
  }

  /* ---------------- bottled → Town Hall ($69 + Orion gossip) ---------------- */
  function screenBottled() {
    stopAnims();
    const p = getPatientObj();
    root.innerHTML = `
      <div class="doc-shell">
        ${topbarHTML('Step 3 of 3 · Bottled & corked', 'is-done')}
        ${hudHTML()}
        <div class="doc-parchment">
          <span class="rel-badge">bottled</span>
          <h2 class="section-title" style="margin-top:6px">One little vial, corked and labelled for ${esc(p.name)}.</h2>
          <p class="about">${state.correct
            ? 'It smells of warm herbs and wild honey — unmistakably a proper medicine.'
            : 'It smells… wrong. Sharp and faintly electric. You decide not to think about that.'} Wendy's fee is <b>$69</b>, and the bank pays it out at the <b>Town Hall</b>.</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="doc-hall">Go to the Town Hall — collect $69</button>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#doc-hall').addEventListener('click', () => {
      SFX.click();
      Orion.flow(root, {
        amount: 69,
        doneLabel: 'Take the vial back to Wendy',
        onDone: screenGive,
      });
    });
  }

  /* ---------------- give the vial to Wendy ---------------- */
  function screenGive() {
    stopAnims();
    const wendy = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.wendy) || { id: 'wendy', name: 'Wendy' };
    const p = getPatientObj();
    root.innerHTML = `
      <div class="doc-shell">
        ${topbarHTML("Return to Wendy's office", 'is-live')}
        ${hudHTML()}
        <div class="doc-parchment">
          <div class="bq-scene">
            <div class="bq-face">${getPortrait(wendy, { variant: 'happy' })}</div>
            <div class="bq-dialogue">
              <span class="rel-badge soon">The Doctor's Office</span>
              <h2 class="section-title" style="margin-top:4px">Wendy is waiting beside ${esc(p.name)}'s curtain.</h2>
              <p class="about">She holds out a gentle hand for the corked vial — behind her, Opium has already perched on the curtain rail to watch what happens.</p>
              <div class="btn-row">
                <button class="btn primary" type="button" id="doc-give">Give her the medicine</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#doc-give').addEventListener('click', screenResult);
  }

  /* ---------------- final result (exact meters + hate decay mercy rule) ---------------- */
  function screenResult() {
    stopAnims();
    const cid = 'wendy';
    const wendy = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.wendy) || { id: 'wendy', name: 'Wendy' };
    const p = getPatientObj();
    const chosenJars = state.picked.map(i => state.jars[i]).filter(Boolean);
    const recapHTML = `
      <div class="doc-recap-chips" aria-label="Ingredients used">
        ${chosenJars.map(j => `<span class="doc-recap-chip ${j.good ? 'is-good' : 'is-bad'}">${j.good ? '✓' : '✕'} ${esc(j.name)} (${j.good ? 'medicine' : 'poison'})</span>`).join('')}
      </div>`;

    if (state.correct) {
      SFX.cure();
      const before = getMeter(cid, 'friendship');
      setMeter(cid, 'friendship', before + 3);
      trackPlay(cid);
      const after = getMeter(cid, 'friendship');
      const st = loadStats();
      st.cured = (st.cured || 0) + 1;
      saveStats(st);

      root.innerHTML = `
        <div class="doc-shell">
          ${topbarHTML('Draught approved · Pure medicine', 'is-done')}
          ${hudHTML()}
          <div class="doc-parchment">
            <div class="bq-scene">
              <div class="bq-face">${getPortrait(wendy, { variant: 'happy' })}</div>
              <div class="bq-dialogue">
                <span class="rel-badge">correct · medicine</span>
                <h2 class="section-title" style="margin-top:4px">Wendy uncorks it, sniffs, and smiles.</h2>
                <p class="about">"Exactly right, dear. Every single jar." She tips a drop into ${esc(p.name)}'s teacup and Opium sulks dramatically on the curtain rail. <b>+3% friendship with Wendy</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
                ${recapHTML}
              </div>
            </div>
            <div class="doc-res-grid">
              <div class="doc-res-tile"><b>$69</b><span>Fee Collected</span></div>
              <div class="doc-res-tile"><b>+3%</b><span>Wendy Friendship</span></div>
              <div class="doc-res-tile"><b>Cured</b><span>${esc(p.name)} feels better</span></div>
            </div>
            <div class="btn-row">
              <button class="btn primary" type="button" id="doc-again">Another draught</button>
              <a class="btn ghost" href="character.html?id=wendy">Back to Wendy ${arrowIcon()}</a>
            </div>
          </div>
        </div>`;
    } else {
      SFX.opiumLaugh();
      const before = getMeter(cid, 'hate');
      setMeter(cid, 'hate', before + 2);
      const wasUsed = decayUsed();
      if (!wasUsed) setDecay(cid, DECAY_MINUTES);
      const after = getMeter(cid, 'hate');
      const fadeText = wasUsed
        ? 'The one forgiveness has already passed — this hate <b>stays</b> on her meter.'
        : 'This is her one free pass: the hate fades back to 0% in <b>30 minutes</b>. If it happens again after that, it stays for good.';

      root.innerHTML = `
        <div class="doc-shell">
          ${topbarHTML('Tainted draught · Opium tricked you', 'is-warn')}
          ${hudHTML()}
          <div class="doc-parchment">
            <div class="bq-scene">
              <div class="bq-face">${getPortrait(wendy, { variant: 'calm' })}</div>
              <div class="bq-dialogue">
                <span class="rel-badge soon">wrong · poison</span>
                <h2 class="section-title" style="margin-top:4px">Opium laughs. Wendy shakes her head.</h2>
                <p class="about">She tips the vial into the sink without a word, then gives you a small, tired smile. <b>“Maybe next time, dear.”</b></p>
                <p class="about"><b>+2% hate with Wendy</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%). ${fadeText}</p>
                ${recapHTML}
              </div>
            </div>
            <div class="doc-res-grid">
              <div class="doc-res-tile"><b>$69</b><span>Fee Collected</span></div>
              <div class="doc-res-tile"><b>+2%</b><span>Wendy Hate</span></div>
              <div class="doc-res-tile"><b>${wasUsed ? 'Permanent' : '30m Mercy'}</b><span>Hate Decay Rule</span></div>
            </div>
            <div class="btn-row">
              <button class="btn primary" type="button" id="doc-again">Another draught</button>
              <a class="btn ghost" href="character.html?id=wendy">Back to Wendy ${arrowIcon()}</a>
            </div>
          </div>
        </div>`;
    }
    wireShellTools();
    $('#doc-again').addEventListener('click', () => { SFX.click(); newRound(); });
  }

  /* ---------------- keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (!document.body.contains(root)) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      helpOpen = false;
      const m = $('#doc-help-back');
      if (m) m.remove();
      return;
    }
    if (helpOpen) return;

    const k = e.key.toLowerCase();
    if (k === 'm') { const b = $('#doc-mute-btn'); if (b) b.click(); return; }
    if (k === 'h' || e.key === '?') { const b = $('#doc-help-btn'); if (b) b.click(); return; }

    if (state.step === 'shelf') {
      const idx = ['1', '2', '3', '4', '5', '6'].indexOf(e.key);
      if (idx >= 0) {
        const btn = root.querySelector(`.doc-jar-card[data-i="${idx}"]`);
        if (btn) { e.preventDefault(); btn.click(); }
      } else if (e.key === 'Enter') {
        const go = $('#doc-to-pestle');
        if (go && !go.disabled) { e.preventDefault(); go.click(); }
      }
      return;
    }

    if (state.step === 'pestle') {
      if (e.code === 'Space') {
        e.preventDefault();
        if (typeof root._docDoGrind === 'function') root._docDoGrind();
      } else if (e.key === 'Enter') {
        const bot = $('#doc-bottle');
        if (bot && !bot.disabled) { e.preventDefault(); bot.click(); }
        else if (typeof root._docDoGrind === 'function') { e.preventDefault(); root._docDoGrind(); }
      }
    }
  });

  /* ---------------- saved progress (existing SAVE_KEY = 'doctor') ---------------- */
  const savedRun = typeof safeApp.gameLoad === 'function' ? safeApp.gameLoad(SAVE_KEY) : null;
  const DOC_SCREENS = { shelf: screenShelf, pestle: screenPestle, bottled: screenBottled };
  let resumed = false;
  if (savedRun && DOC_SCREENS[savedRun.step] && Array.isArray(savedRun.jars) && savedRun.jars.length) {
    Object.assign(state, savedRun);
    if (!state.ailment) state.ailment = AILMENTS[0];
    resumed = true;
  }
  if (typeof safeApp.gameTrack === 'function') safeApp.gameTrack(SAVE_KEY, state);
  if (resumed) {
    DOC_SCREENS[state.step]();
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
