/* ============================================================
   TAILOR AN OUTFIT — Barbie's Beauty Boutique (indie rebuild)
   ------------------------------------------------------------
   All original rules preserved:
   1) Choose the exact fabric on the docket
   2) Cut the exact measurements (chest / waist / hips cm)
   3) Sew 3 seams carefully inside the gold mark
   4) Add the exact detail and gemstone
   5) Ship the parcel to the exact address
   → Town Hall: Orion gossip (3 lines) + $50 + Orion +1% friendship
   → Tell Barbie: +3% friendship with Barbie + App.trackPlay('barbie')
     (5 plays/day → +2% love) + snarky compliment.
   Save/resume via App.gameLoad('boutique'), App.gameTrack, App.gameOver.
   ============================================================ */
(() => {
  const root = document.getElementById('bq-game');
  if (!root) return;

  /* ---------------- safe helpers ---------------- */
  const $ = (s, scope = root) => scope.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const safeApp = window.App || {};
  const getMeter = (id, key) => (typeof safeApp.getMeter === 'function' ? safeApp.getMeter(id, key) : 0);
  const setMeter = (id, key, val) => { if (typeof safeApp.setMeter === 'function') safeApp.setMeter(id, key, val); };
  const trackPlay = (id) => { if (typeof safeApp.trackPlay === 'function') safeApp.trackPlay(id); };
  const getPortrait = (c, opts) => {
    if (c && typeof safeApp.portrait === 'function') return safeApp.portrait(c, opts);
    const ch = (c && c.name ? c.name.slice(0, 1) : '?').toUpperCase();
    return `<div style="width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:1.7rem;background:#F9D3DD;color:#4B2A23">${esc(ch)}</div>`;
  };
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);

  function hash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  /* ---------------- enriched boutique catalog ---------------- */
  const FABRICS = [
    { name: 'crimson silk',     c: '#B3242E', hi: '#E25D68', pattern: 'silk' },
    { name: 'ivory lace',       c: '#EFE6D4', hi: '#FFFDF8', pattern: 'lace' },
    { name: 'forest velvet',    c: '#2F5D3A', hi: '#548E62', pattern: 'velvet' },
    { name: 'navy wool',        c: '#22304F', hi: '#465D8D', pattern: 'wool' },
    { name: 'blush satin',      c: '#E8A7B4', hi: '#FBD5DD', pattern: 'silk' },
    { name: 'sage linen',       c: '#9DB59A', hi: '#C4D9C1', pattern: 'linen' },
    { name: 'gold tweed',       c: '#C9A24A', hi: '#ECD284', pattern: 'tweed' },
    { name: 'lilac chiffon',    c: '#B9A4D8', hi: '#DED1F2', pattern: 'chiffon' },
    { name: 'midnight brocade', c: '#2B234A', hi: '#605292', pattern: 'brocade' },
    { name: 'rose damask',      c: '#C86D82', hi: '#EEABC0', pattern: 'brocade' },
    { name: 'champagne satin',  c: '#E8D1A7', hi: '#FFF2D6', pattern: 'silk' },
    { name: 'caramel cashmere', c: '#A66C46', hi: '#D49E76', pattern: 'velvet' },
  ];
  const FABRIC_BY_NAME = Object.fromEntries(FABRICS.map(f => [f.name, f]));

  const GARMENTS_DRESS = ['dress', 'ballgown', 'capelet dress', 'silk wrap dress'];
  const GARMENTS_SUIT = ['suit', 'velvet coat', 'waistcoat suit', 'opera cloak'];

  const DETAILS = [
    'lace trim', 'gold buttons', 'embroidered roses', 'a pearl collar',
    'fringe hem', 'patch pockets', 'a small bow', 'heart-shaped buttons',
    'velvet ribbon', 'scalloped cuffs', 'brass clasps', 'pleated sash',
  ];

  const GEMS = [
    'emerald', 'ruby', 'sapphire', 'amethyst', 'pearl',
    'diamond', 'topaz', 'moonstone', 'garnet', 'opal',
  ];
  const GEM_COLOR = {
    emerald: '#2E8B57', ruby: '#C0283C', sapphire: '#2C5FB8', amethyst: '#8E5BC4',
    pearl: '#F2EDE3', diamond: '#CFEFF7', topaz: '#E0A93C', moonstone: '#BFD3E6',
    garnet: '#8C1D35', opal: '#DDF3EC',
  };

  const CLIENT_NOTES = [
    'Needs it before the evening lanterns come on.',
    'Specifically asked for zero crooked hems.',
    'Insisted Barbie herself inspect the collar.',
    'Wearing it to walk dramatically past the fountain.',
    'Promised not to spill tea on it for at least an hour.',
    'Left a tiny sketch in the margin. It was mostly sparkles.',
    'Wants the gemstone to catch the candlelight.',
    'Said "make it look effortless, even if it takes all afternoon."',
  ];

  const BARBIE_LINES = [
    '"Well — it is not a disaster. The seams are almost straight, which is more than I expected from someone who is not me."',
    '"Hm. I would have chosen a different hem. But I will not, because it happens to be correct."',
    '"You actually followed the docket. How terribly rare and slightly disappointing of you."',
    '"The gemstone sits exactly where I would have put it. Do not let that go to your head."',
    '"I could have done it faster. I could not have done it much better, and I will deny saying that."',
    '"It is wearable. In public. By someone. I am nearly impressed, and I resent it."',
    '"Even my chihuahua stopped judging it after three seconds. Take that as a standing ovation."',
    '"Not a loose thread in sight. Are you secretly taking lessons behind my back?"',
    '"The silhouette holds its shape. Fine — you may keep the good shears for next time."',
    '"Acceptable. More than acceptable. Do not tell Orion I used the word immaculate."',
    '"That drape actually flatters the fabric. I am furious at how competent you are becoming."',
    '"You even remembered the exact address. Miracles truly happen in Nowhere."',
  ];

  const SAVE_KEY = 'boutique';
  const MUTE_KEY = 'town-of-nowhere-bq-mute-v1';
  const STATS_KEY = 'town-of-nowhere-bq-stats-v1';
  const STEPS = ['fabric', 'cut', 'sew', 'detail', 'ship'];
  const STEP_LABELS = { fabric: 'Fabric', cut: 'Pattern Cut', sew: 'Sew Seams', detail: 'Trim & Gem', ship: 'Dispatch' };

  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveStats(s) { try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) {} }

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
        const gain = ac.createGain();
        osc.type = opts.type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.1;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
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
        f.frequency.setValueAtTime(opts.freq || 1800, t0);
        if (opts.endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(120, opts.endFreq), t0 + dur);
        f.Q.value = opts.q || 1.6;
        const g = ac.createGain();
        const vol = opts.vol != null ? opts.vol : 0.06;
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
        if (!muted) tone(660, 0.08, { vol: 0.09 });
        return muted;
      },
      rustle() {
        noise(0.16, { freq: 1400, endFreq: 2600, vol: 0.065 });
        tone(523.25, 0.11, { type: 'sine', vol: 0.08, delay: 0.04 });
        tone(659.25, 0.13, { type: 'sine', vol: 0.08, delay: 0.1 });
      },
      snip() {
        noise(0.06, { filterType: 'highpass', freq: 3200, vol: 0.08 });
        tone(1280, 0.05, { type: 'triangle', endFreq: 740, vol: 0.07 });
        noise(0.06, { filterType: 'highpass', freq: 3400, vol: 0.07, delay: 0.09 });
        tone(784, 0.14, { type: 'triangle', vol: 0.09, delay: 0.12 });
      },
      stitch(seamIdx, perfect) {
        const base = 520 + seamIdx * 110;
        noise(0.05, { filterType: 'bandpass', freq: 2400, vol: 0.05 });
        tone(base, 0.12, { type: 'triangle', vol: 0.1 });
        tone(base * 1.25, 0.14, { type: 'sine', vol: 0.09, delay: 0.07 });
        if (perfect) tone(base * 1.5, 0.18, { type: 'sine', vol: 0.09, delay: 0.13 });
      },
      gemSet() {
        tone(1046.5, 0.12, { type: 'sine', vol: 0.09 });
        tone(1318.5, 0.16, { type: 'sine', vol: 0.09, delay: 0.06 });
        tone(1568, 0.22, { type: 'triangle', vol: 0.08, delay: 0.12 });
      },
      stamp() {
        tone(180, 0.09, { type: 'triangle', endFreq: 95, vol: 0.13 });
        tone(587.3, 0.12, { type: 'triangle', vol: 0.08, delay: 0.08 });
        tone(880, 0.22, { type: 'sine', vol: 0.1, delay: 0.15 });
      },
      wrong() {
        tone(280, 0.13, { type: 'triangle', endFreq: 210, vol: 0.1 });
        tone(210, 0.2, { type: 'triangle', endFreq: 165, vol: 0.09, delay: 0.11 });
      },
      click() {
        tone(560, 0.045, { type: 'triangle', vol: 0.05 });
      },
      fanfare() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, i === 3 ? 0.34 : 0.13, { type: 'triangle', vol: 0.1, delay: i * 0.08 });
        });
      },
    };
  })();

  /* ---------------- persistent game state (JSON-safe for App.gameTrack) ---------------- */
  const state = {
    step: 'intro',
    c: null,
    spec: null,
    seam: 0,
    mistakes: 0,
    perfectSeams: 0,
    pickDetail: null,
    pickGem: null,
    msg: '',
    msgGood: false,
  };

  /* transient runtime handles (excluded from state so App.gameTrack stays clean) */
  let seamRaf = null;
  let fxRaf = null;
  let seamMarker = 0;
  let seamZone = { start: 30, width: 24 };
  let particles = [];
  let helpOpen = false;
  let currentCutOpts = [];
  let currentAddrOpts = [];

  function stopSeamRaf() {
    if (seamRaf) { cancelAnimationFrame(seamRaf); seamRaf = null; }
  }
  function stopFxRaf() {
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = null; }
  }

  /* ---------------- customer & order docket builder ---------------- */
  function customers() {
    if (typeof CHARACTERS === 'undefined') return [];
    const pool = CHARACTERS.filter(c => c.id !== 'barbie' && c.id !== 'maggie' && c.name);
    return pool.length ? pool : CHARACTERS.filter(c => (c.cat === 'girls' || c.cat === 'boys') && c.id !== 'barbie' && c.id !== 'maggie');
  }

  function makeSpec(c) {
    const salt = Math.floor(Math.random() * 997);
    const h = hash(c.id + '-outfit-' + salt);
    const isSuit = c.cat === 'boys' ? (h % 6 !== 0) : (h % 4 === 0);
    const garmentPool = isSuit ? GARMENTS_SUIT : GARMENTS_DRESS;
    const garment = garmentPool[h % garmentPool.length];
    const fabric = FABRICS[(h >>> 2) % FABRICS.length];
    const chest = 82 + (h >>> 4) % 22;
    const waist = 58 + (h >>> 7) % 20;
    const hips = 84 + (h >>> 10) % 22;
    const detail = DETAILS[(h >>> 12) % DETAILS.length];
    const gem = GEMS[(h >>> 15) % GEMS.length];
    const spot = (typeof SPOT_BY_ID !== 'undefined' && (SPOT_BY_ID[c.lives] || SPOT_BY_ID[c.works])) || null;
    const note = CLIENT_NOTES[(h >>> 17) % CLIENT_NOTES.length];
    return {
      garment,
      silhouette: isSuit ? 'suit' : 'dress',
      fabric,
      chest,
      waist,
      hips,
      detail,
      gem,
      addr: spot ? spot.name : 'the Town Hall',
      note,
    };
  }

  function fabricStyleCSS(f) {
    const base = f.c, hi = f.hi || '#FFF6E8';
    switch (f.pattern) {
      case 'lace':
        return `background: radial-gradient(circle at 8px 8px, ${hi} 3px, transparent 4px) 0 0 / 16px 16px, linear-gradient(135deg, ${base}, ${hi});`;
      case 'tweed':
        return `background: repeating-linear-gradient(45deg, rgba(42,21,12,.16) 0 4px, transparent 4px 10px), repeating-linear-gradient(-45deg, rgba(255,250,235,.22) 0 4px, transparent 4px 10px), ${base};`;
      case 'wool':
        return `background: repeating-linear-gradient(135deg, rgba(255,255,255,.11) 0 3px, transparent 3px 9px), linear-gradient(180deg, ${hi}, ${base});`;
      case 'linen':
        return `background: repeating-linear-gradient(0deg, rgba(42,21,12,.09) 0 2px, transparent 2px 7px), repeating-linear-gradient(90deg, rgba(255,255,255,.15) 0 2px, transparent 2px 7px), ${base};`;
      case 'brocade':
        return `background: radial-gradient(circle at 50% 50%, ${hi} 18%, transparent 22%) 0 0 / 18px 18px, linear-gradient(150deg, ${base}, ${hi});`;
      case 'chiffon':
        return `background: linear-gradient(125deg, ${hi} 0%, ${base} 52%, ${hi} 100%);`;
      case 'velvet':
        return `background: linear-gradient(180deg, ${hi} 0%, ${base} 46%, #1D120C 145%);`;
      default: /* silk */
        return `background: linear-gradient(118deg, ${base} 0%, ${hi} 36%, ${base} 68%, ${hi} 100%);`;
    }
  }

  /* ---------------- 60fps Atelier sparkle / thread particle canvas ---------------- */
  function spawnBurst(count, color = '#F3C24D', originX = 0.25, originY = 0.48) {
    if (reducedMotion()) return;
    const canvas = $('#bq-fx-canvas');
    if (!canvas) return;
    const w = canvas.clientWidth || 500;
    const h = canvas.clientHeight || 260;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 1.4 + Math.random() * 2.8;
      particles.push({
        x: w * originX + (Math.random() - 0.5) * 32,
        y: h * originY + (Math.random() - 0.5) * 32,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.2,
        life: 1,
        decay: 0.02 + Math.random() * 0.018,
        size: 3 + Math.random() * 4.5,
        color: i % 3 === 0 ? '#FFF9EE' : color,
        shape: i % 2 === 0 ? 'star' : 'dot',
      });
    }
    startFxLoop();
  }

  function startFxLoop() {
    if (fxRaf || reducedMotion()) return;
    const step = () => {
      const canvas = $('#bq-fx-canvas');
      if (!canvas) { fxRaf = null; return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) { fxRaf = null; return; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.life -= p.decay;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        if (p.shape === 'star') {
          const r = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(0, 0, r, 0);
          ctx.quadraticCurveTo(0, 0, 0, r);
          ctx.quadraticCurveTo(0, 0, -r, 0);
          ctx.quadraticCurveTo(0, 0, 0, -r);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0) fxRaf = requestAnimationFrame(step);
      else fxRaf = null;
    };
    fxRaf = requestAnimationFrame(step);
  }

  /* ---------------- live SVG mannequin / hatbox preview ---------------- */
  function mannequinSVG() {
    const s = state.spec;
    const stepIdx = STEPS.indexOf(state.step);
    const hasFabric = stepIdx >= 1 || state.step === 'sent';
    const hasCut = stepIdx >= 2 || state.step === 'sent';
    const seamsDone = stepIdx >= 3 || state.step === 'sent' ? 3 : (state.step === 'sew' ? state.seam : 0);
    const hasDetail = stepIdx >= 4 || state.step === 'sent';
    const isBoxed = state.step === 'ship' || state.step === 'sent';
    const fab = (s && s.fabric) || FABRICS[0];
    const gemColor = (s && GEM_COLOR[s.gem]) || '#E0A93C';
    const previewDetail = state.step === 'detail' ? (state.pickDetail || null) : (hasDetail ? s.detail : null);
    const previewGem = state.step === 'detail' ? (state.pickGem || null) : (hasDetail ? s.gem : null);
    const liveGemColor = previewGem ? (GEM_COLOR[previewGem] || gemColor) : gemColor;

    if (isBoxed) {
      return `
        <svg class="bq-mannequin-svg" viewBox="0 0 180 210" role="img" aria-label="Finished boutique parcel">
          <ellipse cx="90" cy="186" rx="64" ry="11" fill="rgba(42,21,12,.16)"/>
          <!-- striped hatbox -->
          <rect x="30" y="76" width="120" height="106" rx="14" fill="#FFF8EC" stroke="#2A150C" stroke-width="3.5"/>
          <clipPath id="bq-box-clip"><rect x="32" y="78" width="116" height="102" rx="12"/></clipPath>
          <g clip-path="url(#bq-box-clip)">
            <rect x="44" y="76" width="16" height="108" fill="#F9D3DD"/>
            <rect x="76" y="76" width="16" height="108" fill="#F9D3DD"/>
            <rect x="108" y="76" width="16" height="108" fill="#F9D3DD"/>
            <rect x="140" y="76" width="16" height="108" fill="#F9D3DD"/>
          </g>
          <!-- box lid -->
          <rect x="22" y="58" width="136" height="26" rx="10" fill="${fab.c}" stroke="#2A150C" stroke-width="3.5"/>
          <!-- satin ribbon -->
          <rect x="81" y="58" width="18" height="124" fill="#F3C24D" stroke="#2A150C" stroke-width="2.5"/>
          <path d="M90 58 C68 30, 42 44, 62 60 C72 68, 86 62, 90 58 Z" fill="#F3C24D" stroke="#2A150C" stroke-width="2.8"/>
          <path d="M90 58 C112 30, 138 44, 118 60 C108 68, 94 62, 90 58 Z" fill="#F3C24D" stroke="#2A150C" stroke-width="2.8"/>
          <circle cx="90" cy="58" r="7" fill="${liveGemColor}" stroke="#2A150C" stroke-width="2.4"/>
          <!-- wax seal & label -->
          <rect x="48" y="114" width="84" height="44" rx="8" fill="#FFFDF8" stroke="#2A150C" stroke-width="2.5"/>
          <line x1="60" y1="129" x2="120" y2="129" stroke="#C5A383" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="66" y1="141" x2="114" y2="141" stroke="#C5A383" stroke-width="2.5" stroke-linecap="round"/>
          <circle cx="122" cy="148" r="11" fill="#C0283C" stroke="#2A150C" stroke-width="2.4"/>
          <text x="122" y="152" text-anchor="middle" font-size="10" font-weight="900" fill="#FFF6DE">B</text>
        </svg>`;
    }

    const isSuit = s && s.silhouette === 'suit';
    const fillCol = hasFabric ? fab.c : '#EADBC5';
    const hiCol = hasFabric ? (fab.hi || '#FFF6E6') : '#F8EFE0';

    const garmentPath = isSuit
      ? `M66 56 L114 56 L128 84 L117 148 L104 148 L100 118 L96 148 L83 148 L63 148 L52 84 Z`
      : `M68 56 Q90 64 112 56 L118 86 Q104 94 108 104 L134 162 Q90 174 46 162 L72 104 Q76 94 62 86 Z`;

    return `
      <svg class="bq-mannequin-svg" viewBox="0 0 180 210" role="img" aria-label="Dressmaker mannequin showing current outfit progress">
        <defs>
          <linearGradient id="bq-fab-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${hiCol}"/>
            <stop offset="48%" stop-color="${fillCol}"/>
            <stop offset="100%" stop-color="${fillCol}"/>
          </linearGradient>
        </defs>
        <!-- floor shadow & brass pedestal -->
        <ellipse cx="90" cy="196" rx="44" ry="8" fill="rgba(42,21,12,.16)"/>
        <rect x="86" y="150" width="8" height="44" fill="#B58134" stroke="#2A150C" stroke-width="2.4"/>
        <path d="M62 195 Q90 180 118 195 Z" fill="#DFAE5F" stroke="#2A150C" stroke-width="2.6"/>
        <!-- wooden finial neck -->
        <rect x="82" y="34" width="16" height="24" rx="4" fill="#D9B48B" stroke="#2A150C" stroke-width="2.6"/>
        <circle cx="90" cy="28" r="9" fill="#DFAE5F" stroke="#2A150C" stroke-width="2.6"/>
        <!-- garment body -->
        <path d="${garmentPath}" fill="url(#bq-fab-grad)" stroke="#2A150C" stroke-width="3.2" stroke-linejoin="round"/>
        ${isSuit && hasFabric ? `
          <path d="M77 56 L90 88 L103 56" fill="#FFF8EC" stroke="#2A150C" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M90 88 L90 146" stroke="#2A150C" stroke-width="2.2"/>
        ` : ''}
        ${!hasFabric ? `
          <line x1="90" y1="58" x2="90" y2="152" stroke="rgba(42,21,12,.25)" stroke-width="1.8" stroke-dasharray="4 4"/>
          <path d="M67 88 Q90 95 113 88" fill="none" stroke="rgba(42,21,12,.25)" stroke-width="1.8" stroke-dasharray="4 4"/>
        ` : ''}
        <!-- tailor chalk cut guides -->
        ${hasCut ? `
          <path d="M70 86 Q90 92 110 86" fill="none" stroke="#FFF9EE" stroke-width="2" stroke-dasharray="5 4" opacity=".82"/>
        ` : ''}
        <!-- golden stitched seams (1..3) -->
        ${seamsDone >= 1 ? `<path d="M71 62 L66 144" fill="none" stroke="#FCE38A" stroke-width="2.6" stroke-dasharray="5 3"/>` : ''}
        ${seamsDone >= 2 ? `<path d="M109 62 L114 144" fill="none" stroke="#FCE38A" stroke-width="2.6" stroke-dasharray="5 3"/>` : ''}
        ${seamsDone >= 3 ? `<path d="M64 102 Q90 110 116 102" fill="none" stroke="#FCE38A" stroke-width="3" stroke-dasharray="6 3"/>` : ''}
        <!-- detail trim preview -->
        ${previewDetail ? `
          <path d="${isSuit ? 'M64 146 Q90 152 116 146' : 'M48 160 Q90 171 132 160'}" fill="none" stroke="#FFF9EE" stroke-width="4.5" stroke-dasharray="6 5" stroke-linecap="round"/>
          <circle cx="90" cy="${isSuit ? '96' : '99'}" r="4.5" fill="#F3C24D" stroke="#2A150C" stroke-width="1.8"/>
          <circle cx="90" cy="${isSuit ? '112' : '114'}" r="4.5" fill="#F3C24D" stroke="#2A150C" stroke-width="1.8"/>
        ` : ''}
        <!-- gemstone brooch -->
        ${previewGem ? `
          <g transform="translate(90, ${isSuit ? 78 : 76})">
            <polygon points="0,-11 9,0 0,11 -9,0" fill="${liveGemColor}" stroke="#2A150C" stroke-width="2.4"/>
            <polygon points="0,-6 4,0 0,6 -4,0" fill="rgba(255,255,255,.55)"/>
          </g>
        ` : ''}
      </svg>`;
  }

  /* ---------------- shared shell: topbar + HUD + help modal ---------------- */
  function topbarHTML(pillText, pillTone = '') {
    const muteLabel = SFX.isMuted() ? '🔇 Sound off' : '🔊 Sound on';
    return `
      <div class="bq-topbar">
        <span class="bq-status-pill ${pillTone}">
          <span class="bq-status-dot" aria-hidden="true"></span>
          <span>${esc(pillText)}</span>
        </span>
        <div class="bq-tools">
          <button class="bq-tool-btn" type="button" id="bq-help-btn" aria-label="How to play (shortcut H)">? How to play</button>
          <button class="bq-tool-btn" type="button" id="bq-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="Toggle sound effects (shortcut M)">${muteLabel}</button>
        </div>
      </div>`;
  }

  function hudHTML() {
    const curIdx = STEPS.indexOf(state.step);
    const barbieFriend = getMeter('barbie', 'friendship');
    const st = loadStats();
    const orders = st.orders || 0;
    const stepText = curIdx >= 0 ? `${curIdx + 1} / 5` : (state.step === 'sent' ? '5 / 5' : 'Ready');
    const stepSub = curIdx >= 0 ? STEP_LABELS[state.step] : (state.step === 'sent' ? 'Ready to collect' : 'Take an order');
    return `
      <div class="bq-hud" role="region" aria-label="Boutique status">
        <div class="bq-hud-tile">
          <span class="bq-hud-label">Step</span>
          <span class="bq-hud-val">
            <span>${esc(stepText)}</span>
            <span class="bq-pips" aria-hidden="true">${STEPS.map((stName, i) => `<span class="bq-pip ${curIdx > i || state.step === 'sent' ? 'is-done' : ''} ${curIdx === i ? 'is-now' : ''}"></span>`).join('')}</span>
          </span>
          <span class="bq-hud-sub">${esc(stepSub)}</span>
        </div>
        <div class="bq-hud-tile">
          <span class="bq-hud-label">Purse</span>
          <span class="bq-hud-val">$${getWallet()}</span>
          <span class="bq-hud-sub">+$50 at Town Hall</span>
        </div>
        <div class="bq-hud-tile">
          <span class="bq-hud-label">Barbie</span>
          <span class="bq-hud-val">${barbieFriend > 0 ? '+' : ''}${barbieFriend}%</span>
          <span class="bq-hud-sub">Friendship (+3% / order)</span>
        </div>
        <div class="bq-hud-tile">
          <span class="bq-hud-label">Orders Filled</span>
          <span class="bq-hud-val">${orders}</span>
          <span class="bq-hud-sub">${state.mistakes === 0 && curIdx >= 0 ? 'Clean docket so far' : (state.mistakes > 0 ? `${state.mistakes} slip${state.mistakes === 1 ? '' : 's'} this order` : 'Tailor ledger')}</span>
        </div>
      </div>`;
  }

  function docketStageHTML(focusField = '') {
    const s = state.spec;
    const c = state.c;
    const curIdx = STEPS.indexOf(state.step);
    const done = (idx) => (curIdx > idx || state.step === 'sent') ? 'is-done' : '';
    const focus = (key) => focusField === key ? 'is-focus' : '';
    const check = (idx) => (curIdx > idx || state.step === 'sent') ? '<span class="bq-spec-check" aria-hidden="true">✓</span>' : '';
    const capText = state.step === 'ship' || state.step === 'sent'
      ? `Boxed for ${s.addr}`
      : `${c.name}'s ${s.garment}`;

    return `
      <div class="bq-atelier">
        <canvas class="bq-fx-canvas" id="bq-fx-canvas" aria-hidden="true"></canvas>
        <div class="bq-valence">
          <span class="bq-valence-tag">Beauty Boutique Atelier</span>
          <span class="bq-valence-tag">${esc(STEP_LABELS[state.step] || 'Order Docket')}</span>
        </div>
        <div class="bq-atelier-grid">
          <div class="bq-mannequin-box" id="bq-mannequin-box">
            ${mannequinSVG()}
            <span class="bq-mannequin-cap">${esc(capText)}</span>
          </div>
          <div class="bq-docket-card">
            <span class="bq-docket-pin" aria-hidden="true"></span>
            <div class="bq-docket-head">
              <div class="bq-cust-pic">${getPortrait(c, { variant: 'calm' })}</div>
              <div>
                <span class="rel-badge soon">order docket</span>
                <h2 class="bq-docket-title">${esc(c.name)}'s ${esc(s.garment)}</h2>
                <p class="bq-docket-note">${esc(s.note || 'Follow every line to the letter.')}</p>
              </div>
            </div>
            <dl class="bq-spec-grid">
              <div class="bq-spec-item ${focus('fabric')} ${done(0)}">
                <dt>Fabric ${check(0)}</dt>
                <dd><i class="bq-swatch" style="background:${s.fabric.c}"></i>${esc(s.fabric.name)}</dd>
              </div>
              <div class="bq-spec-item ${focus('cut')} ${done(1)}">
                <dt>Measurements ${check(1)}</dt>
                <dd>${s.chest} / ${s.waist} / ${s.hips} cm</dd>
              </div>
              <div class="bq-spec-item ${focus('detail')} ${done(3)}">
                <dt>Detail ${check(3)}</dt>
                <dd>${esc(s.detail)}</dd>
              </div>
              <div class="bq-spec-item ${focus('detail')} ${done(3)}">
                <dt>Gemstone ${check(3)}</dt>
                <dd><i class="bq-gem" style="background:${GEM_COLOR[s.gem]}"></i>${esc(s.gem)}</dd>
              </div>
              <div class="bq-spec-item ${focus('ship')} ${done(4)}" style="grid-column: 1 / -1">
                <dt>Ship to ${check(4)}</dt>
                <dd>✉ ${esc(s.addr)}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div class="bq-tape-strip" aria-hidden="true">
          <span>10 cm · 20 cm · 30 cm</span>
          <span>Barbie's Atelier</span>
          <span>80 cm · 90 cm · 100 cm</span>
        </div>
      </div>`;
  }

  function helpModalHTML() {
    if (!helpOpen) return '';
    return `
      <div class="bq-help-back" id="bq-help-back" role="dialog" aria-modal="true" aria-labelledby="bq-help-title">
        <div class="bq-help-box">
          <button class="bq-close-btn" type="button" id="bq-help-close" aria-label="Close how to play">✕</button>
          <span class="rel-badge soon">how to play</span>
          <h2 class="section-title" id="bq-help-title" style="margin-top:6px">Tailor an outfit for Barbie</h2>
          <ol class="bq-help-list">
            <li><b>Read the docket:</b> Every client wants a specific fabric, measurement set (chest / waist / hips), detail, gemstone, and delivery address.</li>
            <li><b>Five quick stations:</b> Pick the bolt of fabric → cut the matching pattern → stitch <b>3 seams</b> when the needle crosses the gold mark → attach the detail &amp; gemstone → dispatch the hatbox.</li>
            <li><b>Collect &amp; report:</b> Head to the Town Hall for <b>$50</b> (+1% friendship with Orion after 3 bits of gossip), then report back to Barbie for <b>+3% friendship</b> (5 plays in a day earns +2% love!).</li>
          </ol>
          <p class="about" style="font-size:.82rem;color:#6B4433"><b>Keyboard shortcuts:</b> Number keys pick fabrics/patterns, <b>Space / Enter</b> stitches a seam or continues, <b>H</b> opens help, <b>M</b> mutes sound.</p>
          <div class="btn-row"><button class="btn primary" type="button" id="bq-help-ok">Back to the table</button></div>
        </div>
      </div>`;
  }

  function wireShellTools() {
    const helpBtn = $('#bq-help-btn');
    const muteBtn = $('#bq-mute-btn');
    if (helpBtn) helpBtn.addEventListener('click', () => { SFX.click(); helpOpen = true; renderHelpOverlay(); });
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = SFX.toggleMute();
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.textContent = m ? '🔇 Sound off' : '🔊 Sound on';
    });
  }

  function renderHelpOverlay() {
    const old = $('#bq-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = helpModalHTML();
    const modal = wrap.firstElementChild;
    root.appendChild(modal);
    const close = () => { SFX.click(); helpOpen = false; modal.remove(); };
    $('#bq-help-close', modal).addEventListener('click', close);
    $('#bq-help-ok', modal).addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    $('#bq-help-ok', modal).focus();
  }

  function popMannequin() {
    const box = $('#bq-mannequin-box');
    if (!box) return;
    box.classList.remove('is-pop');
    void box.offsetWidth;
    box.classList.add('is-pop');
  }

  /* ---------------- intro screen ---------------- */
  function screenIntro() {
    stopSeamRaf();
    const barbie = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.barbie) || { id: 'barbie', name: 'Barbie' };
    const bf = getMeter('barbie', 'friendship');
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML('Beauty Boutique · Open for fittings')}
        ${hudHTML()}
        <div class="bq-parchment">
          <div class="bq-intro-grid">
            <div>
              <span class="rel-badge soon">Barbie's Atelier</span>
              <h2 class="section-title" style="margin-top:6px">The boutique needs an extra pair of hands</h2>
              <p class="about">Barbie has three clients, one tape measure, and no patience. She looks you over, decides you will do, and pins an order docket to your apron. Make the outfit <b>exactly</b> as the docket says.</p>
              <div class="bq-rule-cards">
                <div class="bq-rule-card"><b>1. Cut &amp; Drape</b>Match the fabric bolt and the exact chest / waist / hips pattern.</div>
                <div class="bq-rule-card"><b>2. Sew &amp; Finish</b>Land 3 clean seams in the gold mark, set the trim &amp; gem, and ship it.</div>
                <div class="bq-rule-card"><b>3. Get Paid</b>Collect <b>$50</b> from Orion (+1% friend) and report to Barbie (<b>+3% friend</b>).</div>
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="bq-start">Take an order</button>
              </div>
              <div class="bq-meter-pills">
                <span class="bq-meter-pill is-gold">Purse: $${getWallet()}</span>
                <span class="bq-meter-pill is-friend">Barbie Friendship: ${bf > 0 ? '+' : ''}${bf}%</span>
                <span class="bq-meter-pill is-rose">Reward: $50 + 3% friend</span>
              </div>
            </div>
            <div class="bq-barbie-hero">
              <div class="bq-barbie-frame">${getPortrait(barbie, { variant: 'calm' })}</div>
              <p class="bq-quote">"Try not to ruin anything expensive. Read the docket twice — I am not repeating myself."</p>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#bq-start').addEventListener('click', () => { SFX.click(); newOrder(); });
  }

  function newOrder() {
    const pool = customers();
    const c = pool[Math.floor(Math.random() * pool.length)];
    state.c = c;
    state.spec = makeSpec(c);
    state.seam = 0;
    state.mistakes = 0;
    state.perfectSeams = 0;
    state.pickDetail = null;
    state.pickGem = null;
    state.msg = '';
    state.msgGood = false;
    state.step = 'brief';
    screenBrief();
  }

  /* ---------------- step 0: brief ---------------- */
  function screenBrief() {
    stopSeamRaf();
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML(`New docket · ${state.c.name}`, 'is-live')}
        ${hudHTML()}
        ${docketStageHTML()}
        <div class="bq-worktable">
          <div class="bq-work-head">
            <h3 class="bq-work-title">Order pinned to your apron</h3>
            <span class="bq-work-hint">Read every line before you touch the shears</span>
          </div>
          <p class="about" style="margin:0 0 12px;color:#563628">Barbie taps the brass counter with her scissors. "Fabric first, then measurements, seams, trim, gemstone, and dispatch. Do not improvise."</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="bq-to-fabric">To the fabric table →</button>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#bq-to-fabric').addEventListener('click', () => {
      SFX.click();
      state.step = 'fabric';
      screenFabric();
    });
  }

  /* ---------------- step 1: fabric ---------------- */
  function screenFabric() {
    stopSeamRaf();
    const s = state.spec;
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML('Step 1 of 5 · Fabric table', 'is-live')}
        ${hudHTML()}
        ${docketStageHTML('fabric')}
        <div class="bq-worktable">
          <div class="bq-work-head">
            <h3 class="bq-work-title">Choose the fabric bolt</h3>
            <span class="bq-work-hint">Match the fabric named on ${esc(state.c.name)}'s docket</span>
          </div>
          <div class="bq-fabric-grid" role="group" aria-label="Fabric bolts">
            ${FABRICS.map((f, idx) => `
              <button class="bq-swatch-btn" type="button" data-name="${esc(f.name)}" data-idx="${idx}">
                <span class="bq-bolt" style="${fabricStyleCSS(f)}"></span>
                <span class="bq-bolt-name">${esc(f.name)}</span>
                <span class="bq-kbd" aria-hidden="true">${keys[idx]}</span>
              </button>`).join('')}
          </div>
          <p class="bq-feedback ${state.msgGood ? 'is-good' : ''}" id="bq-msg" role="status">${esc(state.msg)}</p>
        </div>
      </div>`;
    wireShellTools();
    root.querySelectorAll('.bq-swatch-btn').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.name === s.fabric.name) {
        SFX.rustle();
        state.msg = '';
        state.msgGood = false;
        state.step = 'cut';
        screenCut();
        popMannequin();
        spawnBurst(18, s.fabric.hi || '#F3C24D', 0.2, 0.5);
      } else {
        SFX.wrong();
        state.mistakes++;
        state.msgGood = false;
        state.msg = '"That is not the fabric on the docket," Barbie says, without looking up.';
        $('#bq-msg').textContent = state.msg;
        b.classList.remove('is-wrong');
        void b.offsetWidth;
        b.classList.add('is-wrong');
      }
    }));
  }

  /* ---------------- step 2: cut measurements ---------------- */
  function cutOptions(s) {
    const mk = (dc, dw, dh) => ({ chest: s.chest + dc, waist: s.waist + dw, hips: s.hips + dh, ok: false });
    const others = [mk(4, -2, 4), mk(-4, 4, -4), mk(6, 4, -2)];
    const arr = [{ chest: s.chest, waist: s.waist, hips: s.hips, ok: true }, ...others];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function screenCut() {
    stopSeamRaf();
    const s = state.spec;
    currentCutOpts = cutOptions(s);
    const letters = ['A', 'B', 'C', 'D'];
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML('Step 2 of 5 · Cutting table', 'is-live')}
        ${hudHTML()}
        ${docketStageHTML('cut')}
        <div class="bq-worktable">
          <div class="bq-work-head">
            <h3 class="bq-work-title">Cut the pattern — match the measurements</h3>
            <span class="bq-work-hint">Compare chest, waist &amp; hips in cm</span>
          </div>
          <div class="bq-cut-grid" role="group" aria-label="Pattern measurement options">
            ${currentCutOpts.map((o, i) => `
              <button class="bq-cut-card" type="button" data-i="${i}">
                <div class="bq-cut-head">
                  <span>✂ Pattern ${letters[i]}</span>
                  <span class="bq-kbd" style="position:static" aria-hidden="true">${i + 1}</span>
                </div>
                <div class="bq-cut-nums">
                  <span class="bq-meas-chip">Chest ${o.chest}</span>
                  <span class="bq-meas-chip">Waist ${o.waist}</span>
                  <span class="bq-meas-chip">Hips ${o.hips} cm</span>
                </div>
              </button>`).join('')}
          </div>
          <p class="bq-feedback" id="bq-msg" role="status">${esc(state.msg)}</p>
        </div>
      </div>`;
    wireShellTools();
    root.querySelectorAll('.bq-cut-card').forEach(b => b.addEventListener('click', () => {
      const o = currentCutOpts[parseInt(b.dataset.i, 10)];
      if (o && o.ok) {
        SFX.snip();
        state.msg = '';
        state.step = 'sew';
        state.seam = 0;
        screenSew();
        popMannequin();
        spawnBurst(18, '#FFF9EE', 0.2, 0.5);
      } else {
        SFX.wrong();
        state.mistakes++;
        state.msg = 'Those measurements belong to somebody else entirely. Check the docket.';
        $('#bq-msg').textContent = state.msg;
        b.classList.remove('is-wrong');
        void b.offsetWidth;
        b.classList.add('is-wrong');
      }
    }));
  }

  /* ---------------- step 3: 60fps sewing machine ---------------- */
  function screenSew() {
    stopSeamRaf();
    seamZone = { start: 24 + Math.random() * 34, width: Math.max(18, 24 - state.seam * 2) };
    let dir = 1;
    let pos = 0;
    let last = performance.now();

    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML(`Step 3 of 5 · Sewing seam ${state.seam + 1} of 3`, 'is-live')}
        ${hudHTML()}
        ${docketStageHTML('sew')}
        <div class="bq-worktable">
          <div class="bq-sew-panel">
            <div class="bq-work-head" style="margin-bottom:0">
              <h3 class="bq-work-title" id="bq-sew-title">Sew the seams — ${state.seam + 1} of 3</h3>
              <span class="bq-work-hint">Tap Sew, click the bar, or press Space inside the gold mark</span>
            </div>
            <div class="bq-seam-track-wrap">
              <div class="bq-seam-track" id="bq-seam-track" role="button" tabindex="0" aria-label="Sewing needle track — press when needle is inside the gold mark">
                <div class="bq-seam-gold" id="bq-zone" style="left:${seamZone.start}%;width:${seamZone.width}%">
                  <div class="bq-seam-sweet"></div>
                </div>
                <div class="bq-seam-pin" id="bq-needle" style="left:0%"></div>
              </div>
            </div>
            <div class="bq-seam-controls">
              <div class="bq-seam-spool-row" id="bq-seam-dots" aria-label="Seams completed">
                ${[0, 1, 2].map(i => `<span class="bq-seam-dot ${i < state.seam ? 'is-done' : ''}">${i < state.seam ? '✓' : i + 1}</span>`).join('')}
              </div>
              <button class="btn primary bq-sew-btn" type="button" id="bq-sew-btn">Stitch seam (Space)</button>
            </div>
            <p class="bq-feedback ${state.msgGood ? 'is-good' : ''}" id="bq-msg" role="status">${esc(state.msg)}</p>
          </div>
        </div>
      </div>`;
    wireShellTools();

    const needle = $('#bq-needle');
    const speed = reducedMotion() ? 0.055 : (0.082 + state.seam * 0.008);
    const tick = (now) => {
      if (state.step !== 'sew' || !needle || !document.body.contains(needle)) { seamRaf = null; return; }
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      pos += dir * dt * speed;
      if (pos >= 100) { pos = 100; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      seamMarker = pos;
      needle.style.left = `${pos}%`;
      seamRaf = requestAnimationFrame(tick);
    };
    seamRaf = requestAnimationFrame(tick);

    const attemptStitch = () => {
      if (state.step !== 'sew') return;
      const z = seamZone;
      const ok = seamMarker >= z.start && seamMarker <= z.start + z.width;
      const center = z.start + z.width / 2;
      const isSweet = Math.abs(seamMarker - center) <= z.width * 0.22;

      if (!ok) {
        SFX.wrong();
        state.mistakes++;
        state.msgGood = false;
        state.msg = 'Careful — the seam slipped. Straighten it and stitch again.';
        const m = $('#bq-msg');
        if (m) { m.textContent = state.msg; m.classList.remove('is-good'); }
        const tr = $('#bq-seam-track');
        if (tr) {
          tr.classList.remove('is-shake');
          void tr.offsetWidth;
          tr.classList.add('is-shake');
        }
        return;
      }

      SFX.stitch(state.seam, isSweet);
      if (isSweet) state.perfectSeams++;
      state.seam++;
      state.msgGood = true;
      state.msg = isSweet ? 'Pin-straight gold stitch! Even Barbie blinked.' : 'Neat seam! Keep going.';
      spawnBurst(isSweet ? 22 : 12, '#FCE38A', 0.2, 0.5);

      if (state.seam >= 3) {
        stopSeamRaf();
        state.msg = '';
        state.msgGood = false;
        state.step = 'detail';
        screenDetail();
        popMannequin();
        return;
      }

      /* update mannequin seam line + next gold zone live */
      const manBox = $('#bq-mannequin-box');
      if (manBox) {
        const cap = manBox.querySelector('.bq-mannequin-cap');
        manBox.innerHTML = mannequinSVG() + (cap ? cap.outerHTML : '');
        popMannequin();
      }
      seamZone = { start: 20 + Math.random() * 38, width: Math.max(18, 23 - state.seam * 2) };
      const zoneEl = $('#bq-zone');
      if (zoneEl) {
        zoneEl.style.left = `${seamZone.start}%`;
        zoneEl.style.width = `${seamZone.width}%`;
      }
      const dots = $('#bq-seam-dots');
      if (dots) dots.innerHTML = [0, 1, 2].map(i => `<span class="bq-seam-dot ${i < state.seam ? 'is-done' : ''}">${i < state.seam ? '✓' : i + 1}</span>`).join('');
      const ttl = $('#bq-sew-title');
      if (ttl) ttl.textContent = `Sew the seams — ${state.seam + 1} of 3`;
      const m = $('#bq-msg');
      if (m) { m.textContent = state.msg; m.classList.add('is-good'); }
    };

    $('#bq-sew-btn').addEventListener('click', attemptStitch);
    $('#bq-seam-track').addEventListener('pointerdown', (e) => { e.preventDefault(); attemptStitch(); });
    root._bqAttemptStitch = attemptStitch;
  }

  /* ---------------- step 4: detail + gemstone ---------------- */
  function screenDetail() {
    stopSeamRaf();
    const s = state.spec;
    state.pickDetail = null;
    state.pickGem = null;
    state.msg = '';
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML('Step 4 of 5 · Finishing touches', 'is-live')}
        ${hudHTML()}
        ${docketStageHTML('detail')}
        <div class="bq-worktable">
          <div class="bq-work-head">
            <h3 class="bq-work-title">Pin the detail &amp; set the gemstone</h3>
            <span class="bq-work-hint">Select one from each tray, then attach</span>
          </div>
          <div class="bq-detail-cols">
            <div class="bq-detail-box">
              <h3>Trim &amp; Detail</h3>
              <div class="bq-opt-wrap" id="bq-details" role="group" aria-label="Tailoring details">
                ${DETAILS.map(d => `<button class="bq-pill-opt" type="button" data-d="${esc(d)}">${esc(d)}</button>`).join('')}
              </div>
            </div>
            <div class="bq-detail-box">
              <h3>Gemstone Tray</h3>
              <div class="bq-opt-wrap" id="bq-gems" role="group" aria-label="Gemstones">
                ${GEMS.map(g => `<button class="bq-pill-opt" type="button" data-g="${esc(g)}"><i class="bq-gem" style="background:${GEM_COLOR[g]}"></i>${esc(g)}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="bq-attach-bar">
            <p class="bq-summary" id="bq-summary" style="color:#4B2A23;font-size:.9rem">Choose one detail and one gemstone.</p>
            <button class="btn primary" type="button" id="bq-attach" disabled>Attach them →</button>
          </div>
          <p class="bq-feedback" id="bq-msg" role="status">${esc(state.msg)}</p>
        </div>
      </div>`;
    wireShellTools();

    const sum = $('#bq-summary');
    const attach = $('#bq-attach');
    const refreshMannequin = () => {
      const box = $('#bq-mannequin-box');
      if (!box) return;
      const cap = box.querySelector('.bq-mannequin-cap');
      box.innerHTML = mannequinSVG() + (cap ? cap.outerHTML : '');
    };
    const refresh = () => {
      if (state.pickDetail && state.pickGem) {
        sum.innerHTML = `Selected: <b>${esc(state.pickDetail)}</b> + <b>${esc(state.pickGem)}</b>`;
        attach.disabled = false;
      } else {
        sum.textContent = 'Choose one detail and one gemstone.';
        attach.disabled = true;
      }
      refreshMannequin();
    };

    root.querySelectorAll('#bq-details .bq-pill-opt').forEach(b => b.addEventListener('click', () => {
      SFX.click();
      state.pickDetail = b.dataset.d;
      root.querySelectorAll('#bq-details .bq-pill-opt').forEach(x => x.classList.toggle('is-on', x === b));
      refresh();
    }));
    root.querySelectorAll('#bq-gems .bq-pill-opt').forEach(b => b.addEventListener('click', () => {
      SFX.click();
      state.pickGem = b.dataset.g;
      root.querySelectorAll('#bq-gems .bq-pill-opt').forEach(x => x.classList.toggle('is-on', x === b));
      refresh();
    }));
    attach.addEventListener('click', () => {
      if (state.pickDetail !== s.detail || state.pickGem !== s.gem) {
        SFX.wrong();
        state.mistakes++;
        state.msg = '"That is not what the docket says," Barbie calls over. "Read it again."';
        $('#bq-msg').textContent = state.msg;
        return;
      }
      SFX.gemSet();
      state.msg = '';
      state.step = 'ship';
      screenShip();
      popMannequin();
      spawnBurst(24, GEM_COLOR[s.gem] || '#F3C24D', 0.2, 0.45);
    });
  }

  /* ---------------- step 5: ship ---------------- */
  function shipOptions(s) {
    const others = (typeof SPOTS !== 'undefined' ? SPOTS : []).filter(sp => sp.name !== s.addr).map(sp => sp.name);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    const opts = [s.addr, ...others.slice(0, 3)];
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    return opts;
  }

  function screenShip() {
    stopSeamRaf();
    const s = state.spec;
    currentAddrOpts = shipOptions(s);
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML('Step 5 of 5 · Dispatch counter', 'is-live')}
        ${hudHTML()}
        ${docketStageHTML('ship')}
        <div class="bq-worktable">
          <div class="bq-work-head">
            <h3 class="bq-work-title">Ship the hatbox — pick the right address</h3>
            <span class="bq-work-hint">Double-check the destination on the docket</span>
          </div>
          <div class="bq-addr-grid" role="group" aria-label="Shipping destinations">
            ${currentAddrOpts.map((a, i) => `
              <button class="bq-addr-card" type="button" data-a="${esc(a)}" data-i="${i}">
                <span class="bq-stamp-ico" aria-hidden="true">✉</span>
                <span>${esc(a)}</span>
                <span class="bq-kbd" aria-hidden="true">${i + 1}</span>
              </button>`).join('')}
          </div>
          <p class="bq-feedback" id="bq-msg" role="status">${esc(state.msg)}</p>
        </div>
      </div>`;
    wireShellTools();
    root.querySelectorAll('.bq-addr-card').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.a !== s.addr) {
        SFX.wrong();
        state.mistakes++;
        state.msg = '"Wrong door," says Barbie. "The parcel goes where the docket says."';
        $('#bq-msg').textContent = state.msg;
        b.classList.remove('is-wrong');
        void b.offsetWidth;
        b.classList.add('is-wrong');
        return;
      }
      SFX.stamp();
      state.msg = '';
      state.step = 'sent';
      screenSent();
      spawnBurst(26, '#F3C24D', 0.25, 0.5);
    }));
  }

  /* ---------------- sent → Town Hall (Orion $50 + gossip) ---------------- */
  function screenSent() {
    stopSeamRaf();
    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML('Parcel dispatched · Fee ready', 'is-done')}
        ${hudHTML()}
        ${docketStageHTML()}
        <div class="bq-parchment">
          <span class="rel-badge">shipped</span>
          <h2 class="section-title" style="margin-top:6px">The parcel is on its way.</h2>
          <p class="about">Pinned, boxed, wax-sealed, and labelled for <b>${esc(state.spec.addr)}</b>. Barbie's ledger says your fee is <b>$50</b> — paid out by Orion at the Town Hall.</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="bq-hall">Go to the Town Hall — collect $50</button>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#bq-hall').addEventListener('click', () => {
      SFX.click();
      state.step = 'townhall';
      screenTownHall();
    });
  }

  function screenTownHall() {
    Orion.flow(root, {
      amount: 50,
      doneLabel: "Tell Barbie you're done",
      onDone: () => {
        state.step = 'barbie';
        screenBarbie();
      },
    });
  }

  /* ---------------- Barbie's inspection & results screen ---------------- */
  function screenBarbie() {
    stopSeamRaf();
    SFX.fanfare();
    const line = BARBIE_LINES[Math.floor(Math.random() * BARBIE_LINES.length)];
    const before = getMeter('barbie', 'friendship');
    setMeter('barbie', 'friendship', before + 3);
    trackPlay('barbie');
    const after = getMeter('barbie', 'friendship');

    const st = loadStats();
    st.orders = (st.orders || 0) + 1;
    if (state.mistakes === 0) st.clean = (st.clean || 0) + 1;
    saveStats(st);

    const grade = state.mistakes === 0
      ? (state.perfectSeams >= 2 ? 'Haute Couture' : 'Immaculate')
      : (state.mistakes <= 2 ? 'Boutique Worthy' : 'Passed Inspection');
    const barbie = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.barbie) || { id: 'barbie', name: 'Barbie' };

    root.innerHTML = `
      <div class="bq-shell">
        ${topbarHTML(`Order complete · ${grade}`, 'is-done')}
        ${hudHTML()}
        <div class="bq-parchment">
          <div class="bq-scene">
            <div class="bq-face">${getPortrait(barbie, { variant: 'happy' })}</div>
            <div class="bq-dialogue">
              <span class="rel-badge soon">Beauty Boutique · ${esc(grade)}</span>
              <h2 class="section-title" style="margin-top:4px">"Oh — you're finished."</h2>
              <p class="about">Barbie turns ${esc(state.c.name)}'s ${esc(state.spec.garment)} over twice, looking for a fault, and does not find one.</p>
              <p class="hand bq-gossip">${esc(line)}</p>
              <p class="about"><b>+3% friendship with Barbie</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
            </div>
          </div>

          <div class="bq-results-stats">
            <div class="bq-res-stat"><b>$50</b><span>Fee Collected</span></div>
            <div class="bq-res-stat"><b>+3%</b><span>Barbie Friend</span></div>
            <div class="bq-res-stat"><b>${state.perfectSeams} / 3</b><span>Gold Stitches</span></div>
            <div class="bq-res-stat"><b>${state.mistakes === 0 ? 'Flawless' : state.mistakes + ' slip' + (state.mistakes === 1 ? '' : 's')}</b><span>Docket Check</span></div>
          </div>

          <div class="btn-row">
            <button class="btn primary" type="button" id="bq-again">Take another order</button>
            <a class="btn ghost" href="character.html?id=barbie">Back to Barbie ${arrowIcon()}</a>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#bq-again').addEventListener('click', () => { SFX.click(); newOrder(); });
  }

  /* ---------------- keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (!document.body.contains(root)) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      helpOpen = false;
      const m = $('#bq-help-back');
      if (m) m.remove();
      return;
    }
    if (helpOpen) return;

    const k = e.key.toLowerCase();
    if (k === 'm') {
      const btn = $('#bq-mute-btn');
      if (btn) btn.click();
      return;
    }
    if (k === 'h' || e.key === '?') {
      const btn = $('#bq-help-btn');
      if (btn) btn.click();
      return;
    }

    if (state.step === 'sew' && (e.code === 'Space' || e.key === 'Enter')) {
      e.preventDefault();
      if (typeof root._bqAttemptStitch === 'function') root._bqAttemptStitch();
      return;
    }
    if (state.step === 'fabric') {
      const keyMap = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
      const idx = keyMap.indexOf(e.key);
      if (idx >= 0) {
        const btn = root.querySelector(`.bq-swatch-btn[data-idx="${idx}"]`);
        if (btn) { e.preventDefault(); btn.click(); }
      }
      return;
    }
    if (state.step === 'cut') {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      const lidx = ['a', 'b', 'c', 'd'].indexOf(k);
      const pick = idx >= 0 ? idx : lidx;
      if (pick >= 0) {
        const btn = root.querySelector(`.bq-cut-card[data-i="${pick}"]`);
        if (btn) { e.preventDefault(); btn.click(); }
      }
      return;
    }
    if (state.step === 'ship') {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0) {
        const btn = root.querySelector(`.bq-addr-card[data-i="${idx}"]`);
        if (btn) { e.preventDefault(); btn.click(); }
      }
    }
  });

  /* ---------------- saved progress (existing SAVE_KEY = 'boutique') ---------------- */
  const savedRun = typeof safeApp.gameLoad === 'function' ? safeApp.gameLoad(SAVE_KEY) : null;
  const BQ_SCREENS = {
    brief: screenBrief,
    fabric: screenFabric,
    cut: screenCut,
    sew: screenSew,
    detail: screenDetail,
    ship: screenShip,
    sent: screenSent,
  };
  let resumed = false;
  if (savedRun && BQ_SCREENS[savedRun.step] && savedRun.c && savedRun.spec) {
    /* normalize fabric object in case an older save lacked .hi or .pattern */
    if (savedRun.spec.fabric && FABRIC_BY_NAME[savedRun.spec.fabric.name]) {
      savedRun.spec.fabric = FABRIC_BY_NAME[savedRun.spec.fabric.name];
    }
    Object.assign(state, savedRun, { msg: '', msgGood: false });
    resumed = true;
  }
  if (typeof safeApp.gameTrack === 'function') safeApp.gameTrack(SAVE_KEY, state);
  if (resumed) {
    BQ_SCREENS[state.step]();
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
