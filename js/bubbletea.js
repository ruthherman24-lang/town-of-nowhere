/* ============================================================
   BUBBLE TEA RUSH — Maggie's shop minigame (indie rebuild)
   ------------------------------------------------------------
   Hard rules preserved:
   - 4 customers per shift; deterministic usual (tea + boba).
   - Order ticket is shown for 2 SECONDS MAXIMUM (2000 ms),
     then removed from view and must be brewed from memory.
   - Wrong cup → +1 hate with that customer; offering a free
     remake resets their hate to 0 and shows the ticket for
     2 seconds again.
   - Perfect shift (0 mistakes) → Maggie gets +1 love,
     +3 friendship, −1 hate, App.trackPlay('maggie'), and a
     $15 payout collected through Orion's Town Hall gossip flow.
   - Save / resume via App.gameLoad('bubbletea'), App.gameTrack,
     and App.gameOver.
   ============================================================ */
(() => {
  const root = document.getElementById('bt-game');
  if (!root) return;

  /* ---------------- safe helpers & fallbacks ---------------- */
  const $ = (sel, scope = root) => scope.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const safeApp = window.App || {};
  const getMeter = (id, key) => (typeof safeApp.getMeter === 'function' ? safeApp.getMeter(id, key) : 0);
  const setMeter = (id, key, val) => { if (typeof safeApp.setMeter === 'function') safeApp.setMeter(id, key, val); };
  const trackPlay = (id) => { if (typeof safeApp.trackPlay === 'function') safeApp.trackPlay(id); };
  const getPortrait = (c, opts) => {
    if (c && typeof safeApp.portrait === 'function') return safeApp.portrait(c, opts);
    const ch = (c && c.name ? c.name.slice(0, 1) : '?').toUpperCase();
    return `<div style="width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:2rem;background:#F9D3DD;color:#4B2A23">${esc(ch)}</div>`;
  };
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);
  const getCharById = (id) => (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID[id]) || null;

  /* ---------------- menu data (exact order preserved for deterministic usuals) ---------------- */
  const TEAS = [
    'Classic black', 'Jasmine green', 'Oolong', 'Taro milk',
    'Thai milk', 'Matcha', 'Peach green', 'Lychee green',
    'Honey milk', 'Strawberry milk', 'Brown sugar milk', 'Rose milk',
  ];
  const BOBAS = [
    'Tapioca pearls', 'Brown sugar pearls', 'Popping mango', 'Lychee jelly',
    'Red bean', 'Grass jelly', 'Coffee jelly', 'Aloe vera',
    'Rainbow pearls', 'Cheese foam', 'Mini mochi', 'Crystal boba',
  ];

  const TEA_META = {
    'Classic black':    { ico: '🫖', key: '1', top: '#D49A62', mid: '#B9753F', bot: '#8E4E24', swirl: '#F3DFC2', foam: '#F9EBDA', warm: true,  note: 'Malted & brisk' },
    'Jasmine green':    { ico: '🍃', key: '2', top: '#E8F0B4', mid: '#C8D882', bot: '#9CB258', swirl: '#FAFCE0', foam: '#F7FAE8', warm: false, note: 'Floral & crisp' },
    'Oolong':           { ico: '🍂', key: '3', top: '#E0AC6E', mid: '#C28446', bot: '#915A28', swirl: '#F7DFBC', foam: '#FBF0DE', warm: true,  note: 'Toasted & warm' },
    'Taro milk':        { ico: '🍠', key: '4', top: '#D7BCEF', mid: '#B792DB', bot: '#8F68B8', swirl: '#F1E7FB', foam: '#F8F2FE', warm: false, note: 'Velvety & dreamy' },
    'Thai milk':        { ico: '🧡', key: '5', top: '#F5A562', mid: '#E07938', bot: '#B5511E', swirl: '#FFE4BE', foam: '#FFF0D8', warm: false, note: 'Spiced & rich' },
    'Matcha':           { ico: '🍵', key: '6', top: '#A8D684', mid: '#7AB059', bot: '#528238', swirl: '#E5F5D4', foam: '#EEF8E2', warm: true,  note: 'Whisked & earthy' },
    'Peach green':      { ico: '🍑', key: '7', top: '#FBC7A8', mid: '#EE9B7C', bot: '#D47258', swirl: '#FFE9DC', foam: '#FFF3EB', warm: false, note: 'Sun-ripe & juicy' },
    'Lychee green':     { ico: '🌿', key: '8', top: '#F8E4E1', mid: '#E7C4BF', bot: '#CCA09A', swirl: '#FFF6F5', foam: '#FFF9F8', warm: false, note: 'Light & fragrant' },
    'Honey milk':       { ico: '🍯', key: '9', top: '#F7DC8C', mid: '#E3B854', bot: '#BE8C2D', swirl: '#FFF5CE', foam: '#FFF9E2', warm: true,  note: 'Golden & silky' },
    'Strawberry milk':  { ico: '🍓', key: '0', top: '#F9B8C8', mid: '#EB8BA4', bot: '#CE607F', swirl: '#FFE4EC', foam: '#FFF0F4', warm: false, note: 'Berry-sweet' },
    'Brown sugar milk': { ico: '🍮', key: '-', top: '#F7EBD5', mid: '#E6CCA2', bot: '#B67B3E', swirl: '#FFF7E8', foam: '#FFFBF2', warm: true,  tiger: true, note: 'Tiger-stripe swirl' },
    'Rose milk':        { ico: '🌹', key: '=', top: '#F1B5C2', mid: '#DA879B', bot: '#B55D74', swirl: '#FDE7ED', foam: '#FFF2F6', warm: false, note: 'Petal-soft' },
  };

  const BOBA_META = {
    'Tapioca pearls':     { ico: '⚫', key: 'Q', kind: 'pearls',      color: '#2B1B15', hi: '#7B5B4E', swatch: '#3A241B' },
    'Brown sugar pearls': { ico: '🟤', key: 'W', kind: 'syrupPearls', color: '#4E2610', hi: '#A66232', swatch: '#6B3618' },
    'Popping mango':      { ico: '🟡', key: 'E', kind: 'popping',     color: '#F7B52B', hi: '#FFF2A6', swatch: '#F7B52B' },
    'Lychee jelly':       { ico: '⚪', key: 'R', kind: 'jelly',       color: '#F7EFEF', hi: '#FFFFFF', swatch: '#F4E6E6' },
    'Red bean':           { ico: '🔴', key: 'T', kind: 'beans',       color: '#8E2836', hi: '#C96170', swatch: '#9E3240' },
    'Grass jelly':        { ico: '🟩', key: 'Y', kind: 'grass',       color: '#243026', hi: '#5A765F', swatch: '#2E4032' },
    'Coffee jelly':       { ico: '🟫', key: 'U', kind: 'coffee',      color: '#52301C', hi: '#9C6C4C', swatch: '#653C24' },
    'Aloe vera':          { ico: '🟢', key: 'I', kind: 'aloe',        color: '#BCE6BF', hi: '#EEFFEE', swatch: '#A8DBA9' },
    'Rainbow pearls':     { ico: '🌈', key: 'O', kind: 'rainbow',     color: '#F497B6', hi: '#FFF6DC', swatch: 'conic-gradient(#F288A4,#F7C654,#8CD19D,#87C5E8,#C6A5E8,#F288A4)' },
    'Cheese foam':        { ico: '🧀', key: 'P', kind: 'foam',        color: '#FFF6DD', hi: '#FFFFFF', swatch: '#FCE8B2', topLayer: true },
    'Mini mochi':         { ico: '🍡', key: '[', kind: 'mochi',       color: '#FCE3EA', hi: '#FFFFFF', swatch: '#F9D3DD' },
    'Crystal boba':       { ico: '💎', key: ']', kind: 'crystal',     color: '#E7F6FC', hi: '#FFFFFF', swatch: '#CFEBF7' },
  };

  const ROUND_SIZE = 4;
  const ORDER_SHOW_MS = 2000; /* HARD RULE: 2 seconds maximum */
  const SAVE_KEY = 'bubbletea';
  const MUTE_KEY = 'town-of-nowhere-bt-mute-v1';
  const BEST_KEY = 'town-of-nowhere-bt-best-v1';

  const CUSTOMER_QUIPS = [
    'The usual — and please do not improvise.',
    'Two seconds to read it! My memory is better than yours.',
    'If the pearls are right, my whole afternoon is saved.',
    'One exact cup, just the way Maggie taught you.',
    'Extra ice, exact blend — no surprises today!',
    'I walked all the way across Nowhere for this cup.',
  ];
  const SERVED_QUIPS = [
    '"That\'s the one," {name} says, beaming over the straw.',
    '{name} takes one sip and gives an approving nod. "Spot on."',
    '"Exact match!" {name} lifts the cup like a trophy.',
    '{name} closes their eyes for a happy sip. "Just how Maggie makes it."',
  ];

  function hash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }
  function blend(c) {
    const h = hash(c.id);
    return { tea: TEAS[h % TEAS.length], boba: BOBAS[(h >>> 3) % BOBAS.length] };
  }

  /* ---------------- local best tip-jar score ---------------- */
  function getBestTips() {
    try { return Math.max(0, parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0); } catch (e) { return 0; }
  }
  function saveBestTips(v) {
    const prev = getBestTips();
    if (v > prev) {
      try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) {}
      return true;
    }
    return false;
  }

  /* ---------------- WebAudio synthesized SFX (offline, zero dependencies) ---------------- */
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
      } catch (e) {
        return null;
      }
    }

    function tone(freq, dur, opts = {}) {
      const ac = ensure();
      if (!ac) return;
      try {
        const t0 = ac.currentTime + (opts.delay || 0);
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = opts.type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.12;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) {}
    }

    function noiseBurst(dur, opts = {}) {
      const ac = ensure();
      if (!ac) return;
      try {
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const filter = ac.createBiquadFilter();
        filter.type = opts.filterType || 'bandpass';
        const t0 = ac.currentTime + (opts.delay || 0);
        filter.frequency.setValueAtTime(opts.freq || 1200, t0);
        if (opts.endFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(120, opts.endFreq), t0 + dur);
        filter.Q.value = opts.q || 1.4;
        const gain = ac.createGain();
        const vol = opts.vol != null ? opts.vol : 0.07;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } catch (e) {}
    }

    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
        if (!muted) tone(587.3, 0.09, { type: 'triangle', vol: 0.1 });
        return muted;
      },
      ticketPop() {
        /* Shop door bell + crisp paper slip */
        tone(880, 0.14, { type: 'triangle', vol: 0.09 });
        tone(1174.7, 0.2, { type: 'sine', vol: 0.08, delay: 0.06 });
        noiseBurst(0.06, { freq: 2200, vol: 0.04, delay: 0.02 });
      },
      tick(urgent) {
        tone(urgent ? 940 : 720, 0.04, { type: 'triangle', vol: urgent ? 0.06 : 0.04 });
      },
      ticketHide() {
        noiseBurst(0.11, { freq: 1800, endFreq: 650, vol: 0.06 });
        tone(340, 0.08, { type: 'sine', endFreq: 210, vol: 0.05 });
      },
      pourTea() {
        noiseBurst(0.24, { filterType: 'bandpass', freq: 650, endFreq: 1650, q: 2.2, vol: 0.08 });
        tone(320, 0.12, { type: 'sine', endFreq: 540, vol: 0.06, delay: 0.04 });
        tone(460, 0.11, { type: 'sine', endFreq: 690, vol: 0.05, delay: 0.12 });
      },
      dropBoba() {
        [0, 0.06, 0.12].forEach((d, idx) => {
          const base = 300 + idx * 55;
          tone(base, 0.08, { type: 'sine', endFreq: base * 1.45, vol: 0.09, delay: d });
        });
      },
      clearCup() {
        tone(420, 0.08, { type: 'triangle', endFreq: 260, vol: 0.07 });
      },
      sealShake() {
        /* Lid pop + straw thunk + quick ice shake */
        tone(220, 0.07, { type: 'triangle', endFreq: 520, vol: 0.1 });
        noiseBurst(0.09, { filterType: 'highpass', freq: 2400, vol: 0.05, delay: 0.08 });
        noiseBurst(0.09, { filterType: 'highpass', freq: 2700, vol: 0.05, delay: 0.2 });
        tone(680, 0.06, { type: 'sine', endFreq: 420, vol: 0.07, delay: 0.14 });
      },
      serveSuccess(streak) {
        const lift = Math.min(streak, 4) * 35;
        tone(523.25 + lift, 0.14, { type: 'triangle', vol: 0.11, delay: 0 });
        tone(659.25 + lift, 0.14, { type: 'triangle', vol: 0.11, delay: 0.07 });
        tone(783.99 + lift, 0.16, { type: 'triangle', vol: 0.11, delay: 0.14 });
        tone(1046.5 + lift, 0.28, { type: 'sine', vol: 0.12, delay: 0.21 });
      },
      serveWrong() {
        tone(330, 0.16, { type: 'triangle', endFreq: 280, vol: 0.11, delay: 0 });
        tone(245, 0.26, { type: 'triangle', endFreq: 196, vol: 0.11, delay: 0.14 });
      },
      forgive() {
        tone(440, 0.12, { type: 'sine', vol: 0.09 });
        tone(587.3, 0.18, { type: 'sine', vol: 0.09, delay: 0.09 });
      },
      shiftComplete(perfect) {
        const notes = perfect ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 523.25, 587.3, 659.25];
        notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.38 : 0.15, {
          type: 'triangle', vol: 0.11, delay: i * 0.08,
        }));
      },
      click() {
        tone(520, 0.04, { type: 'triangle', vol: 0.05 });
      },
    };
  })();

  /* ---------------- persistent state (JSON-safe for App.gameTrack) ---------------- */
  const state = {
    timer: null,
    phase: 'intro',
    round: [],
    idx: 0,
    pickTea: null,
    pickBoba: null,
    mistakes: 0,
    made: 0,
    last: null,
    streak: 0,
    bestStreak: 0,
    tips: 0,
    remadeCurrent: false,
    hatePending: 0,
    orderLog: [],
    rewardApplied: false,
  };

  /* ---------------- transient runtime state (never serialized) ---------------- */
  const rt = {
    rafId: null,
    timeoutId: null,
    serveTimeoutId: null,
    ticketStart: 0,
    ticketHidden: false,
    lastTickStep: 0,
    orderStartedAt: 0,
    busy: false,
    helpOpen: false,
    prevFocus: null,
    svgSeq: 0,
  };

  function clearRuntimeTimers() {
    if (rt.rafId) { cancelAnimationFrame(rt.rafId); rt.rafId = null; }
    if (rt.timeoutId) { clearTimeout(rt.timeoutId); rt.timeoutId = null; }
    if (rt.serveTimeoutId) { clearTimeout(rt.serveTimeoutId); rt.serveTimeoutId = null; }
    clearTimeout(state.timer);
    state.timer = null;
  }

  function pool() {
    if (typeof CHARACTERS === 'undefined' || !Array.isArray(CHARACTERS)) return [];
    return CHARACTERS.filter(c => c.id !== 'maggie');
  }

  function hydrateCustomer(c) {
    if (!c) return { id: 'guest', name: 'Guest' };
    return getCharById(c.id) || c;
  }

  function streakMultiplier(s) {
    if (s >= 4) return 2;
    if (s === 3) return 1.5;
    if (s === 2) return 1.25;
    return 1;
  }

  function announce(msg) {
    const sr = $('#bt-sr-live');
    if (sr) sr.textContent = msg;
  }

  /* ---------------- Layered Animated SVG Cup Art ---------------- */
  function renderBobaLayer(bobaName, animate) {
    const meta = BOBA_META[bobaName];
    if (!meta || meta.topLayer) return '';
    const cls = animate ? ' class="bt-boba-drop"' : '';
    const delay = (i) => (animate ? ` style="animation-delay:${(i * 22)}ms"` : '');

    if (meta.kind === 'pearls' || meta.kind === 'syrupPearls' || meta.kind === 'popping' || meta.kind === 'rainbow' || meta.kind === 'crystal') {
      const pts = [
        [46, 166], [59, 169], [72, 167], [85, 169], [98, 166],
        [52, 155], [66, 156], [80, 155], [93, 156],
        [59, 145], [73, 144], [87, 146],
      ];
      const rainbowCols = ['#F48AA6', '#F8CA56', '#8ED49E', '#8AC8EB', '#C8A8EA', '#F6A575'];
      const syrup = meta.kind === 'syrupPearls'
        ? `<path d="M36 144 Q72 152 108 144 L104 176 L40 176 Z" fill="#4A210D" opacity=".55"${cls}/>`
        : '';
      const circles = pts.map(([cx, cy], i) => {
        const fill = meta.kind === 'rainbow' ? rainbowCols[i % rainbowCols.length] : meta.color;
        const opacity = meta.kind === 'crystal' ? '0.82' : (meta.kind === 'popping' ? '0.92' : '1');
        const stroke = meta.kind === 'crystal' ? '#689BB2' : '#2A150C';
        const glint = meta.kind === 'crystal'
          ? `<circle cx="${cx - 2.2}" cy="${cy - 2.2}" r="2.1" fill="#FFFFFF" opacity=".95"/>`
          : `<circle cx="${cx - 2}" cy="${cy - 2}" r="1.9" fill="${meta.hi}" opacity=".85"/>`;
        return `<g${cls}${delay(i)}>
          <circle cx="${cx}" cy="${cy}" r="6.3" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="1.5"/>
          ${glint}
        </g>`;
      }).join('');
      return syrup + circles;
    }

    if (meta.kind === 'jelly' || meta.kind === 'grass' || meta.kind === 'coffee' || meta.kind === 'aloe') {
      const cubes = [
        [44, 157, -8], [60, 160, 6], [76, 158, -5], [91, 159, 9],
        [52, 145, 7], [69, 146, -7], [85, 145, 5],
      ];
      const op = meta.kind === 'grass' ? '0.94' : '0.84';
      return cubes.map(([x, y, rot], i) => `
        <g${cls}${delay(i)}>
          <g transform="translate(${x} ${y}) rotate(${rot})">
            <rect x="-7" y="-6" width="14" height="12" rx="3" fill="${meta.color}" fill-opacity="${op}" stroke="#2A150C" stroke-width="1.5"/>
            <rect x="-4" y="-3.5" width="5" height="3" rx="1.2" fill="${meta.hi}" opacity=".75"/>
          </g>
        </g>`).join('');
    }

    if (meta.kind === 'beans') {
      const beans = [
        [46, 165, -18], [59, 168, 12], [72, 166, -10], [86, 168, 15], [98, 164, -14],
        [53, 154, 16], [67, 155, -12], [82, 154, 10], [93, 155, -16],
        [62, 145, -8], [78, 145, 14],
      ];
      return `<path d="M38 154 Q72 160 106 154 L103 176 L41 176 Z" fill="#6D1D28" opacity=".48"${cls}/>` +
        beans.map(([x, y, rot], i) => `
          <g${cls}${delay(i)}>
            <g transform="translate(${x} ${y}) rotate(${rot})">
              <ellipse cx="0" cy="0" rx="6.5" ry="4.4" fill="${meta.color}" stroke="#2A150C" stroke-width="1.4"/>
              <ellipse cx="-1.5" cy="-1.2" rx="2.4" ry="1.1" fill="${meta.hi}" opacity=".75"/>
            </g>
          </g>`).join('');
    }

    if (meta.kind === 'mochi') {
      const cols = ['#FCE4EC', '#FFFDF8', '#E2F3D5', '#FCE4EC', '#FFFDF8', '#E2F3D5', '#FCE4EC', '#FFFDF8'];
      const pts = [
        [48, 165], [64, 167], [80, 166], [95, 164],
        [55, 153], [72, 154], [89, 153], [64, 143], [80, 144],
      ];
      return pts.map(([cx, cy], i) => `
        <g${cls}${delay(i)}>
          <ellipse cx="${cx}" cy="${cy}" rx="7.2" ry="6.2" fill="${cols[i % cols.length]}" stroke="#2A150C" stroke-width="1.5"/>
          <ellipse cx="${cx - 2}" cy="${cy - 2}" rx="2.5" ry="1.3" fill="#FFFFFF" opacity=".85"/>
        </g>`).join('');
    }

    return '';
  }

  function renderCupSVG(opts = {}) {
    const id = `btc${++rt.svgSeq}`;
    const tea = opts.teaName ? TEA_META[opts.teaName] : null;
    const boba = opts.bobaName ? BOBA_META[opts.bobaName] : null;
    const anim = opts.anim || '';
    const sealed = !!(opts.sealed || (tea && boba));
    const showSparkles = !!opts.sparkles;
    const mini = !!opts.mini;
    const cupCls = [
      'bt-cup-svg',
      anim === 'pour' ? 'is-pour' : '',
      anim === 'drop' ? 'is-drop' : '',
      anim === 'shake' ? 'is-shake' : '',
      anim === 'wrong' ? 'is-wrong' : '',
    ].filter(Boolean).join(' ');

    const isCheeseFoam = !!(boba && boba.topLayer);
    const liquidTopY = isCheeseFoam ? 82 : 70;

    /* Tiger-stripe molasses streaks for Brown sugar milk */
    const tigerStripes = tea && tea.tiger
      ? `<g opacity=".65">
          <path d="M35 84 C49 94, 41 112, 56 126 C44 134, 48 148, 39 162" fill="none" stroke="#6E3514" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M109 88 C94 98, 102 114, 88 128 C99 138, 94 150, 104 162" fill="none" stroke="#6E3514" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M62 104 C72 112, 66 126, 78 138" fill="none" stroke="#85451E" stroke-width="4" stroke-linecap="round"/>
        </g>`
      : '';

    /* Pour stream animation when picking a tea */
    const pourStream = (tea && anim === 'pour' && !mini)
      ? `<rect class="bt-stream" x="68" y="4" width="8" height="110" rx="4" fill="${tea.mid}" stroke="#2A150C" stroke-width="1.5" opacity=".9"/>`
      : '';

    /* Tea body + swirls + ice cubes */
    const teaLayer = tea ? `
      <g class="${anim === 'pour' ? 'bt-liquid-fill' : ''}">
        <rect x="26" y="${liquidTopY}" width="92" height="${178 - liquidTopY}" fill="url(#${id}-tea)"/>
        <path d="M26 ${liquidTopY + 14} Q54 ${liquidTopY + 4} 74 ${liquidTopY + 16} T118 ${liquidTopY + 12}" fill="none" stroke="${tea.swirl}" stroke-width="5" stroke-linecap="round" opacity=".55"/>
        <path d="M30 ${liquidTopY + 42} Q60 ${liquidTopY + 52} 84 ${liquidTopY + 38} T116 ${liquidTopY + 44}" fill="none" stroke="${tea.swirl}" stroke-width="4" stroke-linecap="round" opacity=".42"/>
        ${tigerStripes}
        <ellipse cx="72" cy="${liquidTopY}" rx="42" ry="6.5" fill="${tea.foam}" opacity=".85"/>
        <!-- Ice cubes bobbing in tea -->
        <g class="bt-ice-cube" opacity=".78">
          <rect x="44" y="${liquidTopY + 8}" width="17" height="15" rx="3.5" transform="rotate(-11 52 ${liquidTopY + 15})" fill="#FFFFFF" fill-opacity=".46" stroke="#FFFFFF" stroke-width="1.4"/>
          <rect x="65" y="${liquidTopY + 12}" width="16" height="15" rx="3.5" transform="rotate(9 73 ${liquidTopY + 19})" fill="#FFFFFF" fill-opacity=".44" stroke="#FFFFFF" stroke-width="1.4"/>
          <rect x="85" y="${liquidTopY + 7}" width="15" height="14" rx="3.5" transform="rotate(-6 92 ${liquidTopY + 14})" fill="#FFFFFF" fill-opacity=".42" stroke="#FFFFFF" stroke-width="1.4"/>
        </g>
      </g>` : '';

    /* Cheese foam sits luxuriously on TOP of the tea */
    const topFoamLayer = isCheeseFoam ? `
      <g class="${anim === 'drop' ? 'bt-foam-drop' : ''}">
        <path d="M26 62 L118 62 L118 84 Q102 91 90 83 Q78 92 64 84 Q50 91 36 83 Q30 86 26 83 Z" fill="#FFF7DE" stroke="#2A150C" stroke-width="1.6"/>
        <ellipse cx="72" cy="63" rx="43" ry="6" fill="#FFFFFF" opacity=".88"/>
        <g fill="#D6A243" opacity=".85">
          <circle cx="52" cy="72" r="1.4"/><circle cx="66" cy="75" r="1.2"/><circle cx="81" cy="71" r="1.5"/><circle cx="94" cy="76" r="1.2"/>
        </g>
      </g>` : '';

    /* Bottom pearls / jelly / beans / mochi */
    const bottomBoba = (boba && !boba.topLayer) ? renderBobaLayer(opts.bobaName, anim === 'drop') : '';

    /* Wide boba straw (drops through lid when cup has both layers or is sealed) */
    const strawLayer = sealed ? `
      <g class="${(anim === 'shake' || anim === 'drop' || anim === 'pour') && !mini ? 'bt-straw-drop' : ''}">
        <path d="M84 10 L96 12 L80 154 L68 152 Z" fill="#F6AFC3" stroke="#2A150C" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M88 12 L92 13 L77 152 L73 151 Z" fill="#FFE6EE" opacity=".75"/>
        <ellipse cx="90" cy="11" rx="6" ry="2.2" fill="#E38CA5" stroke="#2A150C" stroke-width="1.8"/>
      </g>` : '';

    /* Domed cafe lid */
    const lidLayer = sealed ? `
      <g class="${(anim === 'shake' || anim === 'drop' || anim === 'pour') && !mini ? 'bt-lid-snap' : ''}">
        <path d="M30 56 C30 34, 114 34, 114 56 Z" fill="#FFFFFF" fill-opacity=".46" stroke="#2A150C" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M40 48 C48 39, 62 37, 72 37" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".85"/>
        <rect x="24" y="54" width="96" height="10" rx="5" fill="#F9D3DD" stroke="#2A150C" stroke-width="2.5"/>
      </g>` : `
      <ellipse cx="72" cy="59" rx="45" ry="6.5" fill="#FFFDF8" fill-opacity=".65" stroke="#2A150C" stroke-width="2.5"/>`;

    /* Rising steam wisps when tea is warm */
    const steamLayer = (tea && tea.warm && !mini) ? `
      <g fill="none" stroke="#FFFDF8" stroke-width="2.4" stroke-linecap="round" opacity=".72">
        <path class="bt-steam-path" d="M52 34 Q46 25 53 16" style="animation-delay:0s"/>
        <path class="bt-steam-path" d="M68 28 Q74 19 67 10" style="animation-delay:.7s"/>
      </g>` : '';

    /* Sparkle burst on completion / match */
    const sparkleLayer = showSparkles ? `
      <g class="bt-sparkle-burst" fill="#F7CE5B" stroke="#2A150C" stroke-width="1.2">
        <path d="M18 46 L21 53 L28 56 L21 59 L18 66 L15 59 L8 56 L15 53 Z"/>
        <path d="M124 38 L126.5 44 L132.5 46.5 L126.5 49 L124 55 L121.5 49 L115.5 46.5 L121.5 44 Z"/>
        <path d="M126 112 L128 117 L133 119 L128 121 L126 126 L124 121 L119 119 L124 117 Z" fill="#F9D3DD"/>
      </g>` : '';

    const label = tea && boba
      ? `${opts.teaName} with ${opts.bobaName}`
      : (tea ? `${opts.teaName} in cup` : (boba ? `${opts.bobaName} in cup` : 'Empty bubble tea cup'));

    return `
<svg class="${cupCls}" viewBox="0 0 144 192" role="img" aria-label="${esc(label)}">
  <defs>
    <clipPath id="${id}-clip">
      <path d="M30 60 L114 60 L102 169 C101 174 96 177 90 177 L54 177 C48 177 43 174 42 169 Z"/>
    </clipPath>
    ${tea ? `
    <linearGradient id="${id}-tea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${tea.top}"/>
      <stop offset="52%" stop-color="${tea.mid}"/>
      <stop offset="100%" stop-color="${tea.bot}"/>
    </linearGradient>` : ''}
  </defs>

  <!-- Coaster & table shadow -->
  <ellipse cx="72" cy="180" rx="44" ry="8" fill="#5A331C" opacity=".28"/>
  <ellipse cx="72" cy="177" rx="37" ry="6" fill="#F9D3DD" stroke="#2A150C" stroke-width="2"/>

  ${steamLayer}
  ${pourStream}

  <!-- Back straw portion if sealed -->
  ${strawLayer}

  <!-- Clear cup back glass -->
  <path d="M30 60 L114 60 L102 169 C101 174 96 177 90 177 L54 177 C48 177 43 174 42 169 Z"
        fill="#FFFDF8" fill-opacity=".46" stroke="#2A150C" stroke-width="2.6" stroke-linejoin="round"/>

  <!-- Interior clipped layers: tea, swirls, ice, pearls/jellies, cheese foam -->
  <g clip-path="url(#${id}-clip)">
    ${teaLayer}
    ${bottomBoba}
    ${topFoamLayer}
  </g>

  <!-- Front cup glass outline, reflection & Maggie's sticker -->
  <path d="M30 60 L114 60 L102 169 C101 174 96 177 90 177 L54 177 C48 177 43 174 42 169 Z"
        fill="none" stroke="#2A150C" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M39 74 L48 162" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".52"/>
  <path d="M104 78 L98 128" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity=".35"/>

  <!-- Maggie's pink cup seal sticker -->
  <g transform="translate(72 114)">
    <circle cx="0" cy="0" r="14" fill="#FFF9EE" fill-opacity=".9" stroke="#2A150C" stroke-width="1.8"/>
    <path d="M0 -7.5 L2 -2 L7.5 0 L2 2 L0 7.5 L-2 2 L-7.5 0 L-2 -2 Z" fill="#F5A6BE" stroke="#2A150C" stroke-width="1.2" stroke-linejoin="round"/>
  </g>

  <!-- Lid or open rim -->
  ${lidLayer}
  ${sparkleLayer}
</svg>`;
  }

  /* ---------------- shared UI chrome: top bar, HUD, How-To-Play overlay ---------------- */
  function meterPillText(key, label) {
    const v = getMeter('maggie', key);
    return `${label} ${v > 0 ? '+' : ''}${v}%`;
  }

  function renderTopBar(statusText, statusMode = '') {
    const muted = SFX.isMuted();
    return `
      <div class="bt-topbar">
        <span class="bt-status-pill ${statusMode}">
          <span class="bt-status-dot" aria-hidden="true"></span>
          <span>${esc(statusText)}</span>
        </span>
        <div class="bt-tools">
          <button class="bt-tool-btn" type="button" id="bt-help-btn" aria-haspopup="dialog" aria-controls="bt-help-overlay" title="How to play (?)">
            <span aria-hidden="true">?</span> How to play
          </button>
          <button class="bt-tool-btn" type="button" id="bt-mute-btn" aria-pressed="${muted ? 'true' : 'false'}" title="Toggle sound (M)">
            <span aria-hidden="true">${muted ? '🔇' : '🔊'}</span> ${muted ? 'Muted' : 'Sound'}
          </button>
        </div>
      </div>`;
  }

  function renderHUD() {
    const served = state.made;
    const perfectSoFar = state.mistakes === 0;
    const mult = streakMultiplier(state.streak);
    const pips = Array.from({ length: ROUND_SIZE }, (_, i) => {
      let cls = 'bt-pip';
      if (i < served) cls += ' is-done';
      else if (i === state.idx && (state.phase === 'order' || state.phase === 'remake')) cls += (state.remadeCurrent ? ' is-remake' : ' is-now');
      return `<span class="${cls}" aria-hidden="true"></span>`;
    }).join('');

    return `
      <div class="bt-hud" role="region" aria-label="Shift dashboard">
        <div class="bt-hud-tile" id="bt-hud-orders">
          <span class="bt-hud-label">Orders served</span>
          <span class="bt-hud-val">${served} / ${ROUND_SIZE}<span class="bt-pips">${pips}</span></span>
          <span class="bt-hud-sub">Customer ${Math.min(state.idx + 1, ROUND_SIZE)} of ${ROUND_SIZE}</span>
        </div>
        <div class="bt-hud-tile ${state.streak >= 2 ? 'is-hot' : ''}" id="bt-hud-streak">
          <span class="bt-hud-label">Streak</span>
          <span class="bt-hud-val">${state.streak > 0 ? '🔥 ' : ''}${state.streak}</span>
          <span class="bt-hud-sub">${state.streak >= 2 ? `Combo ×${mult}` : 'Nail orders in a row'}</span>
        </div>
        <div class="bt-hud-tile ${perfectSoFar ? '' : 'is-warn'}" id="bt-hud-perfect">
          <span class="bt-hud-label">Shift status</span>
          <span class="bt-hud-val">${perfectSoFar ? '✦ Perfect' : `${state.mistakes} mistake${state.mistakes === 1 ? '' : 's'}`}</span>
          <span class="bt-hud-sub">${perfectSoFar ? '$15 + Maggie bonus live' : 'Remake for forgiveness'}</span>
        </div>
        <div class="bt-hud-tile" id="bt-hud-tips">
          <span class="bt-hud-label">Tip jar</span>
          <span class="bt-hud-val">★ ${state.tips}</span>
          <span class="bt-hud-sub">Best ★ ${Math.max(getBestTips(), state.tips)}</span>
        </div>
      </div>`;
  }

  function renderHelpOverlay() {
    return `
      <div class="bt-overlay" id="bt-help-overlay" role="dialog" aria-modal="true" aria-labelledby="bt-help-title" ${rt.helpOpen ? '' : 'hidden'}>
        <div class="bt-help-box">
          <button class="bt-close-btn" type="button" id="bt-help-close" aria-label="Close how to play">✕</button>
          <h2 id="bt-help-title">How to work Maggie's counter</h2>
          <ol class="bt-help-steps">
            <li><span class="bt-help-num">1</span><span><b>2-Second Order Peek:</b> Each customer's usual (<b>1 tea + 1 boba</b>) stays visible on the ticket rail for <b>2 seconds maximum</b>, then flips shut.</span></li>
            <li><span class="bt-help-num">2</span><span><b>Brew from Memory:</b> Tap or press the shortcut for the exact tea and topping to fill the cup layer by layer, then hit <b>Shake &amp; serve</b>.</span></li>
            <li><span class="bt-help-num">3</span><span><b>Wrong Cup? Offer a Free Remake:</b> A wrong cup gives <b>+1 hate</b> with that customer — make the free remake <b>right</b> and that hate is taken back (the ticket flashes for 2 seconds again). A first-try exact cup gives <b>+2 friendship</b> with that customer!</span></li>
            <li><span class="bt-help-num">4</span><span><b>Perfect Shift Payout:</b> Serve all 4 orders with <b>zero mistakes</b> to earn <b>+1 Love, +3 Friendship, −1 Hate</b> on Maggie and collect <b>$15</b> from Orion at the Town Hall!</span></li>
          </ol>
          <div class="bt-keys-grid" aria-label="Keyboard shortcuts">
            <span class="bt-key-pill"><kbd>1</kbd>–<kbd>=</kbd> Tea</span>
            <span class="bt-key-pill"><kbd>Q</kbd>–<kbd>]</kbd> Boba</span>
            <span class="bt-key-pill"><kbd>Enter</kbd> Serve / Next</span>
            <span class="bt-key-pill"><kbd>Backspace</kbd> Clear cup</span>
            <span class="bt-key-pill"><kbd>M</kbd> Mute</span>
            <span class="bt-key-pill"><kbd>?</kbd> Help</span>
          </div>
          <div class="btn-row"><button class="btn primary" type="button" id="bt-help-ok">Got it — back to the counter</button></div>
        </div>
      </div>`;
  }

  function bindChrome() {
    const helpBtn = $('#bt-help-btn');
    const muteBtn = $('#bt-mute-btn');
    const closeBtn = $('#bt-help-close');
    const okBtn = $('#bt-help-ok');
    const overlay = $('#bt-help-overlay');

    if (helpBtn) helpBtn.addEventListener('click', () => openHelp());
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = SFX.toggleMute();
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.innerHTML = `<span aria-hidden="true">${m ? '🔇' : '🔊'}</span> ${m ? 'Muted' : 'Sound'}`;
      announce(m ? 'Sound muted.' : 'Sound enabled.');
    });
    if (closeBtn) closeBtn.addEventListener('click', () => closeHelp());
    if (okBtn) okBtn.addEventListener('click', () => closeHelp());
    if (overlay) overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeHelp();
    });
  }

  function openHelp() {
    /* Never allow opening help to freeze or extend the 2-second ticket reveal */
    if (!rt.ticketHidden && (state.phase === 'order' || state.phase === 'remake')) {
      hideTicketNow(true);
    }
    rt.helpOpen = true;
    rt.prevFocus = document.activeElement;
    const ov = $('#bt-help-overlay');
    if (ov) {
      ov.hidden = false;
      const closeBtn = $('#bt-help-close');
      if (closeBtn) closeBtn.focus();
    }
  }

  function closeHelp() {
    rt.helpOpen = false;
    const ov = $('#bt-help-overlay');
    if (ov) ov.hidden = true;
    if (rt.prevFocus && typeof rt.prevFocus.focus === 'function' && document.contains(rt.prevFocus)) {
      rt.prevFocus.focus();
    }
  }

  /* ---------------- start a fresh 4-customer shift ---------------- */
  function newRound() {
    clearRuntimeTimers();
    rt.busy = false;
    const p = pool().slice();
    for (let i = p.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    state.round = p.slice(0, ROUND_SIZE).map(c => ({ c, ...blend(c) }));
    state.idx = 0;
    state.mistakes = 0;
    state.made = 0;
    state.pickTea = null;
    state.pickBoba = null;
    state.last = null;
    state.streak = 0;
    state.bestStreak = 0;
    state.tips = 0;
    state.remadeCurrent = false;
    state.hatePending = 0;
    state.orderLog = [];
    state.rewardApplied = false;
    state.phase = 'order';
    SFX.click();
    screenOrder();
  }

  /* ---------------- 2-SECOND MAXIMUM TICKET ENFORCEMENT ---------------- */
  function hideTicketNow(silent) {
    if (rt.ticketHidden) return;
    rt.ticketHidden = true;
    if (rt.rafId) { cancelAnimationFrame(rt.rafId); rt.rafId = null; }
    if (rt.timeoutId) { clearTimeout(rt.timeoutId); rt.timeoutId = null; }
    clearTimeout(state.timer);
    state.timer = null;

    const card = $('#bt-ticket-card');
    const orderEl = $('#bt-ticket-order');
    const fill = $('#bt-timer-fill');
    const num = $('#bt-timer-num');
    const kicker = $('#bt-ticket-kicker');

    /* Completely remove flavor names from DOM so order must be recalled from memory */
    if (orderEl) {
      orderEl.innerHTML = `<span class="bt-hidden-note"><span aria-hidden="true">🔒</span> Order hidden — brew from memory!</span>`;
    }
    if (card) {
      card.classList.remove('is-entering');
      card.classList.add('is-hidden');
    }
    if (fill) {
      fill.style.width = '0%';
      fill.classList.add('is-done');
      fill.classList.remove('is-urgent');
    }
    if (num) {
      num.textContent = '0.0s';
      num.classList.remove('is-urgent');
      num.classList.add('is-done');
    }
    if (kicker) kicker.textContent = 'Order tucked away';
    if (!silent) {
      SFX.ticketHide();
      announce('Order hidden. Pick the tea and boba from memory.');
    }
  }

  function startTicketTimer() {
    clearRuntimeTimers();
    rt.ticketHidden = false;
    rt.ticketStart = performance.now();
    rt.orderStartedAt = rt.ticketStart;
    rt.lastTickStep = 0;

    /* Hard cap timeout at 2000ms even if animation frames are throttled */
    rt.timeoutId = setTimeout(() => hideTicketNow(false), ORDER_SHOW_MS);
    state.timer = null; /* Keep state clean & serializable */

    function step(now) {
      if (rt.ticketHidden) return;
      const elapsed = now - rt.ticketStart;
      const left = Math.max(0, ORDER_SHOW_MS - elapsed);
      const pct = clamp((left / ORDER_SHOW_MS) * 100, 0, 100);

      const fill = $('#bt-timer-fill');
      const num = $('#bt-timer-num');
      const urgent = left <= 650;

      if (fill) {
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.classList.toggle('is-urgent', urgent);
      }
      if (num) {
        num.textContent = `${(left / 1000).toFixed(1)}s`;
        num.classList.toggle('is-urgent', urgent);
      }

      /* Gentle audio ticks in final 0.8s */
      if (left <= 800 && left > 400 && rt.lastTickStep < 1) {
        rt.lastTickStep = 1;
        SFX.tick(false);
      } else if (left <= 400 && left > 0 && rt.lastTickStep < 2) {
        rt.lastTickStep = 2;
        SFX.tick(true);
      }

      if (elapsed >= ORDER_SHOW_MS) {
        hideTicketNow(false);
        return;
      }
      rt.rafId = requestAnimationFrame(step);
    }

    rt.rafId = requestAnimationFrame(step);
  }

  /* ---------------- SCREEN: INTRO ---------------- */
  function screenIntro() {
    clearRuntimeTimers();
    rt.busy = false;
    state.phase = 'intro';
    const maggie = getCharById('maggie');
    const best = getBestTips();

    root.innerHTML = `
      <div class="bt-shell">
        ${renderTopBar("Maggie's Bubble Tea · Ready for rush hour", 'is-live')}
        <div class="bt-parchment">
          <div class="bt-intro-grid">
            <div>
              <span class="rel-badge">Maggie's rush hour</span>
              <h2 class="section-title" style="margin-top:6px">Tie on the apron — four regulars are waiting.</h2>
              <p class="about">Everybody in Nowhere takes their bubble tea one exact way: <b>one tea</b> and <b>one boba</b>, no substitutions.</p>
              <div class="bt-rule-cards">
                <div class="bt-rule-card"><b>⏱ 2-Second Peek</b>The order ticket stays visible for 2 seconds max, then hides.</div>
                <div class="bt-rule-card"><b>🧋 Exact Match</b>First-try exact cup = +2 friendship with that customer. Wrong cup adds +1 hate — a correct free remake takes it back.</div>
                <div class="bt-rule-card"><b>✦ Perfect Shift</b>All 4 right = Maggie +1 love, +3 friendship, −1 hate &amp; <b>$15</b> at Town Hall!</div>
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="bt-start">Start the shift</button>
                <button class="btn ghost" type="button" id="bt-intro-help">How to play</button>
              </div>
              <div class="bt-maggie-meters" aria-label="Maggie's current meters">
                <span class="bt-meter-pill is-love">♥ ${esc(meterPillText('love', 'Love'))}</span>
                <span class="bt-meter-pill is-friend">◆ ${esc(meterPillText('friendship', 'Friendship'))}</span>
                <span class="bt-meter-pill is-hate">☁ ${esc(meterPillText('hate', 'Hate'))}</span>
                ${best > 0 ? `<span class="bt-meter-pill is-gold">★ Best tips ${best}</span>` : ''}
              </div>
            </div>

            <div class="bt-maggie-hero">
              <div class="bt-maggie-frame">${getPortrait(maggie, { variant: 'happy' })}</div>
              <div style="width:104px;height:122px;margin:-4px 0 -6px">${renderCupSVG({ teaName: 'Brown sugar milk', bobaName: 'Tapioca pearls', sealed: true, sparkles: true })}</div>
              <p class="bt-quote">"No pressure," says Maggie, tying your apron strings. "But the pearls are going soft."</p>
            </div>
          </div>
        </div>
        <div class="bt-sr" id="bt-sr-live" aria-live="polite"></div>
      </div>
      ${renderHelpOverlay()}`;

    bindChrome();
    $('#bt-start').addEventListener('click', newRound);
    $('#bt-intro-help').addEventListener('click', openHelp);
  }

  /* ---------------- SCREEN: ACTIVE BAR COUNTER (ORDER & REMAKE) ---------------- */
  function renderCounterScreen(isRemake) {
    clearRuntimeTimers();
    rt.busy = false;
    const o = state.round[state.idx];
    if (!o) { finishRound(); return; }
    const c = hydrateCustomer(o.c);
    o.c = c;
    state.pickTea = null;
    state.pickBoba = null;
    state.remadeCurrent = !!isRemake;

    const teaInfo = TEA_META[o.tea] || { mid: '#C98A63', ico: '🫖' };
    const bobaInfo = BOBA_META[o.boba] || { swatch: '#3A241B', ico: '⚫' };
    const quip = isRemake
      ? `"Thank you for making another — I forgive you! Just my usual, please."`
      : `"${CUSTOMER_QUIPS[(hash(c.id) + state.idx) % CUSTOMER_QUIPS.length]}"`;

    const statusText = isRemake
      ? `Remaking ${c.name}'s cup · get it right to clear the hate`
      : `Shift live · Order ${state.idx + 1} of ${ROUND_SIZE}`;

    root.innerHTML = `
      <div class="bt-shell">
        ${renderTopBar(statusText, isRemake ? 'is-alert' : 'is-live')}
        ${renderHUD()}

        <!-- Real Bubble Tea Bar Counter Scene -->
        <div class="bt-bar-scene" role="region" aria-label="Bubble tea bar counter">
          <div class="bt-awning" aria-hidden="true"></div>
          <div class="bt-shelf-bg" aria-hidden="true"></div>

          <div class="bt-bar-body">
            <!-- Customer + 2-second ticket rail -->
            <div class="bt-customer-col">
              <div class="bt-customer-row">
                <div class="bt-face-wrap is-bounce">
                  ${getPortrait(c, { variant: 'happy' })}
                  <span class="bt-mood-tag">${isRemake ? 'forgiven' : 'regular'}</span>
                </div>
                <div class="bt-speech">
                  <div class="bt-cust-name">
                    <span>${esc(c.name)}'s usual</span>
                    ${isRemake ? '<span class="bt-remake-pill">Free remake · get it right to clear hate</span>' : ''}
                  </div>
                  <p class="bt-cust-line">${esc(quip)}</p>
                </div>
              </div>

              <div class="bt-ticket-rail">
                <div class="bt-ticket-card is-entering" id="bt-ticket-card">
                  <div class="bt-ticket-head">
                    <span class="bt-ticket-kicker" id="bt-ticket-kicker">${isRemake ? 'Remake ticket · 2s peek' : 'Order ticket · 2s peek'}</span>
                  </div>
                  <div class="bt-timer-row">
                    <span class="bt-timer-num" id="bt-timer-num" aria-label="Time remaining to read order">2.0s</span>
                  </div>
                  <div class="bt-ticket-order" id="bt-ticket-order">
                    <span class="bt-order-chip">
                      <span class="bt-swatch-dot" style="background:${teaInfo.mid}"></span>
                      <span>${esc(o.tea)}</span>
                    </span>
                    <span class="bt-order-plus" aria-hidden="true">+</span>
                    <span class="bt-order-chip">
                      <span class="bt-swatch-dot" style="background:${bobaInfo.swatch}"></span>
                      <span>${esc(o.boba)}</span>
                    </span>
                  </div>
                  <div class="bt-timer-track" aria-hidden="true">
                    <div class="bt-timer-fill" id="bt-timer-fill"></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Interactive Layered Bubble Tea Cup on Counter -->
            <div class="bt-cup-col">
              <div class="bt-cup-stage" id="bt-cup-stage">
                ${renderCupSVG({ teaName: null, bobaName: null, sealed: false })}
              </div>
              <span class="bt-cup-caption" id="bt-cup-caption">Empty cup — pick tea &amp; boba</span>
            </div>
          </div>

          <div class="bt-counter-top">
            <span>Maggie's Tea Bar · Counter #1</span>
            <span class="bt-goose-peek" title="Tapioca the angry goose is guarding the tip jar">🪿 Tapioca is watching the tip jar</span>
          </div>
        </div>

        <!-- Ingredient Prep Station -->
        <div class="bt-station">
          <section class="bt-panel" aria-labelledby="bt-tea-heading">
            <div class="bt-panel-head">
              <h3 class="bt-panel-title" id="bt-tea-heading"><span class="bt-step-badge">1</span> Tea Dispenser</h3>
              <span class="bt-panel-picked" id="bt-tea-picked">None selected</span>
            </div>
            <div class="bt-ing-grid" id="bt-teas" role="group" aria-label="Choose one tea">
              ${TEAS.map(t => {
                const m = TEA_META[t];
                return `<button class="bt-ing" type="button" data-tea="${esc(t)}" aria-pressed="false" title="${esc(t)} — ${esc(m.note)} (Key ${m.key})">
                  <span class="bt-ing-swatch" style="background:linear-gradient(135deg,${m.top},${m.bot})" aria-hidden="true">${m.ico}</span>
                  <span class="bt-ing-name">${esc(t)}</span>
                  <kbd aria-hidden="true">${esc(m.key)}</kbd>
                </button>`;
              }).join('')}
            </div>
          </section>

          <section class="bt-panel" aria-labelledby="bt-boba-heading">
            <div class="bt-panel-head">
              <h3 class="bt-panel-title" id="bt-boba-heading"><span class="bt-step-badge is-boba">2</span> Boba &amp; Toppings</h3>
              <span class="bt-panel-picked" id="bt-boba-picked">None selected</span>
            </div>
            <div class="bt-ing-grid" id="bt-bobas" role="group" aria-label="Choose one boba topping">
              ${BOBAS.map(b => {
                const m = BOBA_META[b];
                return `<button class="bt-ing" type="button" data-boba="${esc(b)}" aria-pressed="false" title="${esc(b)} (Key ${m.key})">
                  <span class="bt-ing-swatch" style="background:${m.swatch}" aria-hidden="true">${m.ico}</span>
                  <span class="bt-ing-name">${esc(b)}</span>
                  <kbd aria-hidden="true">${esc(m.key)}</kbd>
                </button>`;
              }).join('')}
            </div>
          </section>
        </div>

        <!-- Serve Action Bar -->
        <div class="bt-serve-bar">
          <div class="bt-recipe-readout">
            <span class="bt-recipe-label">Your cup on the counter</span>
            <span class="bt-recipe-val" id="bt-summary">Pick one tea and one boba.</span>
          </div>
          <div class="bt-serve-actions">
            <button class="btn ghost" type="button" id="bt-clear" disabled title="Clear current cup (Backspace)">Clear</button>
            <button class="btn primary bt-serve-btn" type="button" id="bt-serve" disabled>Shake &amp; serve</button>
          </div>
        </div>

        <div class="bt-sr" id="bt-sr-live" aria-live="polite"></div>
      </div>
      ${renderHelpOverlay()}`;

    bindChrome();

    const sum = $('#bt-summary');
    const serveBtn = $('#bt-serve');
    const clearBtn = $('#bt-clear');
    const teaPickedEl = $('#bt-tea-picked');
    const bobaPickedEl = $('#bt-boba-picked');
    const cupStage = $('#bt-cup-stage');
    const cupCaption = $('#bt-cup-caption');

    const updateCupUI = (animType) => {
      if (cupStage) {
        cupStage.innerHTML = renderCupSVG({
          teaName: state.pickTea,
          bobaName: state.pickBoba,
          sealed: !!(state.pickTea && state.pickBoba),
          anim: animType || '',
          sparkles: !!(state.pickTea && state.pickBoba),
        });
      }
      if (teaPickedEl) teaPickedEl.textContent = state.pickTea || 'None selected';
      if (bobaPickedEl) bobaPickedEl.textContent = state.pickBoba || 'None selected';

      const both = !!(state.pickTea && state.pickBoba);
      const any = !!(state.pickTea || state.pickBoba);
      if (sum) {
        sum.textContent = both
          ? `${state.pickTea} + ${state.pickBoba}`
          : (state.pickTea ? `${state.pickTea} — now pick a boba` : (state.pickBoba ? `${state.pickBoba} — now pick a tea` : 'Pick one tea and one boba.'));
      }
      if (cupCaption) {
        cupCaption.textContent = both
          ? `Sealed & ready: ${state.pickTea} + ${state.pickBoba}`
          : (state.pickTea ? `Poured ${state.pickTea}` : (state.pickBoba ? `Added ${state.pickBoba}` : 'Empty cup — pick tea & boba'));
      }
      if (serveBtn) {
        serveBtn.disabled = !both || rt.busy;
        serveBtn.classList.toggle('is-ready', both && !rt.busy);
      }
      if (clearBtn) clearBtn.disabled = !any || rt.busy;
    };

    const selectTea = (teaName) => {
      if (rt.busy) return;
      state.pickTea = teaName;
      root.querySelectorAll('#bt-teas .bt-ing').forEach(btn => {
        const on = btn.dataset.tea === teaName;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      SFX.pourTea();
      updateCupUI('pour');
      announce(`Poured ${teaName}.`);
    };

    const selectBoba = (bobaName) => {
      if (rt.busy) return;
      state.pickBoba = bobaName;
      root.querySelectorAll('#bt-bobas .bt-ing').forEach(btn => {
        const on = btn.dataset.boba === bobaName;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      SFX.dropBoba();
      updateCupUI('drop');
      announce(`Added ${bobaName}.`);
    };

    const clearCup = () => {
      if (rt.busy || (!state.pickTea && !state.pickBoba)) return;
      state.pickTea = null;
      state.pickBoba = null;
      root.querySelectorAll('.bt-ing').forEach(btn => {
        btn.classList.remove('is-on');
        btn.setAttribute('aria-pressed', 'false');
      });
      SFX.clearCup();
      updateCupUI('');
      announce('Cup cleared.');
    };

    root.querySelectorAll('#bt-teas .bt-ing').forEach(b => b.addEventListener('click', () => selectTea(b.dataset.tea)));
    root.querySelectorAll('#bt-bobas .bt-ing').forEach(b => b.addEventListener('click', () => selectBoba(b.dataset.boba)));
    clearBtn.addEventListener('click', clearCup);
    serveBtn.addEventListener('click', () => serveOrder());

    /* Attach quick handlers on root for keyboard dispatcher */
    rt.selectTea = selectTea;
    rt.selectBoba = selectBoba;
    rt.clearCup = clearCup;

    SFX.ticketPop();
    startTicketTimer();
    announce(`${c.name}'s order: ${o.tea} with ${o.boba}. Memorize it — hiding in 2 seconds.`);
  }

  function screenOrder() {
    state.phase = 'order';
    renderCounterScreen(false);
  }

  function screenRemake(c) {
    state.phase = 'remake';
    renderCounterScreen(true);
  }

  /* ---------------- SERVE & JUICY FEEDBACK ---------------- */
  function spawnFloatFX(text, isBad) {
    const col = root.querySelector('.bt-cup-col');
    if (!col) return;
    const old = col.querySelector('.bt-float-fx');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = `bt-float-fx${isBad ? ' is-bad' : ''}`;
    el.textContent = text;
    col.appendChild(el);
  }

  function serveOrder() {
    if (rt.busy || !state.pickTea || !state.pickBoba) return;
    const o = state.round[state.idx];
    if (!o) return;
    const c = hydrateCustomer(o.c);

    rt.busy = true;
    hideTicketNow(true);

    /* Lock station buttons during brief sealing/shaking beat */
    root.querySelectorAll('.bt-ing, #bt-clear, #bt-serve').forEach(el => { el.disabled = true; });

    const exact = (state.pickTea === o.tea && state.pickBoba === o.boba);
    const elapsedSec = Math.max(0.5, (performance.now() - rt.orderStartedAt) / 1000);
    const cupStage = $('#bt-cup-stage');

    if (cupStage) {
      cupStage.innerHTML = renderCupSVG({
        teaName: state.pickTea,
        bobaName: state.pickBoba,
        sealed: true,
        anim: exact ? 'shake' : 'wrong',
        sparkles: exact,
      });
    }

    SFX.sealShake();

    if (exact) {
      /* Compute streak, speed bonus, and tip-jar points */
      if (!state.remadeCurrent) {
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
      }
      /* Ruth: first-try exact cup = +2 friendship with the customer; a remake served right takes the pending hate back */
      let friendGain = 0, hateRefunded = 0;
      if (!state.remadeCurrent) {
        setMeter(c.id, 'friendship', getMeter(c.id, 'friendship') + 2);
        friendGain = 2;
      } else if ((state.hatePending || 0) > 0) {
        setMeter(c.id, 'hate', getMeter(c.id, 'hate') - state.hatePending);
        hateRefunded = state.hatePending;
        state.hatePending = 0;
      }
      const mult = streakMultiplier(state.streak);
      let speedLabel = 'Careful pour';
      let speedBonus = 10;
      if (!state.remadeCurrent && elapsedSec <= 5.5) {
        speedLabel = 'Lightning barista!';
        speedBonus = 40;
      } else if (!state.remadeCurrent && elapsedSec <= 8.5) {
        speedLabel = 'Snappy serve!';
        speedBonus = 20;
      }
      const base = state.remadeCurrent ? 20 : 50;
      const earned = Math.round((base + speedBonus) * mult);
      state.tips += earned;
      state.made += 1;
      state.last = {
        customer: c.name,
        tea: o.tea,
        boba: o.boba,
        earned,
        speedLabel,
        elapsedSec: Number(elapsedSec.toFixed(1)),
        streak: state.streak,
        mult,
        wasRemake: state.remadeCurrent,
        friendGain,
        hateRefunded,
      };
      state.orderLog.push({
        name: c.name,
        tea: o.tea,
        boba: o.boba,
        wasRemake: state.remadeCurrent,
        earned,
      });

      spawnFloatFX(`+${earned} ★${state.streak >= 2 ? ` · ${state.streak}× STREAK!` : ''}`, false);
      const tipsTile = $('#bt-hud-tips');
      if (tipsTile) tipsTile.classList.add('is-pop');
      SFX.serveSuccess(state.streak);

      const wait = reducedMotion() ? 140 : 560;
      rt.serveTimeoutId = setTimeout(() => {
        rt.busy = false;
        state.phase = 'served';
        screenServed();
      }, wait);
    } else {
      /* Wrong cup: +1 hate with that customer, reset streak */
      state.mistakes += 1;
      state.streak = 0;
      const curHate = getMeter(c.id, 'hate');
      setMeter(c.id, 'hate', curHate + 1);
      state.hatePending = (state.hatePending || 0) + 1;
      state.last = {
        customer: c.name,
        pickTea: state.pickTea,
        pickBoba: state.pickBoba,
        tea: o.tea,
        boba: o.boba,
      };

      spawnFloatFX('Not the usual!', true);
      SFX.serveWrong();

      const wait = reducedMotion() ? 140 : 480;
      rt.serveTimeoutId = setTimeout(() => {
        rt.busy = false;
        state.phase = 'wrong';
        screenWrong(c);
      }, wait);
    }
  }

  /* ---------------- SCREEN: SERVED (EXACT MATCH) ---------------- */
  function screenServed() {
    clearRuntimeTimers();
    rt.busy = false;
    const o = state.round[state.idx];
    const c = hydrateCustomer(o.c);
    const isLast = state.idx === ROUND_SIZE - 1;
    const info = state.last || { earned: 50, speedLabel: 'Exact match', elapsedSec: 4.0, streak: state.streak, mult: 1, wasRemake: false };
    const line = SERVED_QUIPS[(hash(c.id) + state.made) % SERVED_QUIPS.length].replace('{name}', esc(c.name));

    root.innerHTML = `
      <div class="bt-shell">
        ${renderTopBar(`Order up! · ${c.name} loved it`, 'is-live')}
        ${renderHUD()}

        <div class="bt-parchment">
          <div class="bt-react-card">
            <div class="bt-react-visual">
              <div class="bt-face-wrap is-bounce">${getPortrait(c, { variant: 'happy' })}</div>
              <div class="bt-react-cup">${renderCupSVG({ teaName: o.tea, bobaName: o.boba, sealed: true, sparkles: true })}</div>
            </div>
            <div>
              <span class="rel-badge">order up · exact match</span>
              <h2 class="section-title" style="margin-top:6px">${esc(c.name)} takes a sip and nods.</h2>
              <p class="about">${line}</p>
              <div class="bt-react-chips">
                <span class="bt-chip is-gold">★ +${info.earned} tip pts</span>
                <span class="bt-chip is-blue">${esc(o.tea)} + ${esc(o.boba)}</span>
                ${!info.wasRemake ? `<span class="bt-chip is-pink">${esc(info.speedLabel)} (${info.elapsedSec}s)</span>` : '<span class="bt-chip">Free remake served</span>'}
                ${info.friendGain ? `<span class="bt-chip is-blue">◆ +${info.friendGain} friendship with ${esc(c.name)}</span>` : ''}
                ${info.hateRefunded ? `<span class="bt-chip is-blue">☁ +${info.hateRefunded} hate taken back</span>` : ''}
                ${info.streak >= 2 ? `<span class="bt-chip is-gold">🔥 ${info.streak} streak (×${info.mult})</span>` : ''}
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="bt-next">${isLast ? 'Finish the shift' : 'Next customer →'}</button>
              </div>
            </div>
          </div>
        </div>
        <div class="bt-sr" id="bt-sr-live" aria-live="polite"></div>
      </div>
      ${renderHelpOverlay()}`;

    bindChrome();
    const nextBtn = $('#bt-next');
    nextBtn.addEventListener('click', () => {
      SFX.click();
      if (isLast) finishRound();
      else {
        state.idx += 1;
        state.hatePending = 0;
        state.phase = 'order';
        screenOrder();
      }
    });
    nextBtn.focus();
  }

  /* ---------------- SCREEN: WRONG ORDER (+1 HATE, FREE REMAKE FORGIVES TO 0) ---------------- */
  function screenWrong(c) {
    clearRuntimeTimers();
    rt.busy = false;
    c = hydrateCustomer(c);
    const o = state.round[state.idx];
    const pickedTea = state.last ? state.last.pickTea : state.pickTea;
    const pickedBoba = state.last ? state.last.pickBoba : state.pickBoba;
    const teaWrong = pickedTea !== o.tea;
    const bobaWrong = pickedBoba !== o.boba;
    const curHate = getMeter(c.id, 'hate');

    root.innerHTML = `
      <div class="bt-shell">
        ${renderTopBar(`Oops — wrong cup for ${c.name}`, 'is-alert')}
        ${renderHUD()}

        <div class="bt-parchment">
          <div class="bt-react-card">
            <div class="bt-react-visual">
              <div class="bt-face-wrap">${getPortrait(c, { variant: 'calm' })}</div>
              <div class="bt-react-cup">${renderCupSVG({ teaName: pickedTea, bobaName: pickedBoba, sealed: true, anim: 'wrong' })}</div>
            </div>
            <div>
              <span class="rel-badge soon">not the usual</span>
              <h2 class="section-title" style="margin-top:6px">"This isn't my usual," ${esc(c.name)} says.</h2>
              <p class="about">The cup goes down on the counter. <b>+1 hate with ${esc(c.name)}</b> (now ${curHate > 0 ? '+' : ''}${curHate}%). Offer to make another one <b>free</b> — get the remake <b>right</b> and that hate is taken back.</p>
              <div class="bt-compare">
                <div class="bt-compare-box ${teaWrong ? 'is-miss' : ''}">
                  <span>Tea you poured</span>
                  <b>${esc(pickedTea || '—')}</b> ${teaWrong ? '✕' : '✓'}
                </div>
                <div class="bt-compare-box ${bobaWrong ? 'is-miss' : ''}">
                  <span>Boba you added</span>
                  <b>${esc(pickedBoba || '—')}</b> ${bobaWrong ? '✕' : '✓'}
                </div>
              </div>
              <div class="bt-react-chips">
                <span class="bt-chip is-bad">☁ +1 hate with ${esc(c.name)} (taken back if the remake is right)</span>
                <span class="bt-chip">Streak reset</span>
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="bt-remake">Make another — free</button>
              </div>
            </div>
          </div>
        </div>
        <div class="bt-sr" id="bt-sr-live" aria-live="polite"></div>
      </div>
      ${renderHelpOverlay()}`;

    bindChrome();
    const remakeBtn = $('#bt-remake');
    remakeBtn.addEventListener('click', () => {
      /* Ruth: hate is only taken back once the remake is actually served right (handled in serveOrder) */
      SFX.forgive();
      state.phase = 'remake';
      screenRemake(c);
    });
    remakeBtn.focus();
  }

  /* ---------------- SCREEN: END-OF-SHIFT RESULTS ---------------- */
  function finishRound() {
    clearRuntimeTimers();
    rt.busy = false;
    const perfect = state.mistakes === 0;
    const newBest = saveBestTips(state.tips);
    const maggie = getCharById('maggie');

    /* HARD RULE: Perfect shift awards Maggie +1 love, +3 friendship, -1 hate, and trackPlay('maggie') */
    if (perfect && !state.rewardApplied) {
      setMeter('maggie', 'love', getMeter('maggie', 'love') + 1);
      setMeter('maggie', 'friendship', getMeter('maggie', 'friendship') + 3);
      trackPlay('maggie');
      setMeter('maggie', 'hate', getMeter('maggie', 'hate') - 1);
      state.rewardApplied = true;
    }

    state.phase = 'done';
    SFX.shiftComplete(perfect);

    const rewardHTML = perfect
      ? `<p class="about"><b>Perfect shift!</b> Maggie beams at you over the counter: <b>+1 love</b>, <b>+3 friendship</b>, <b>−1 hate</b> on her meters. And the shift pays <b>$15</b> — collected from Orion at the Town Hall.</p>`
      : `<p class="about">Four cups out, ${state.mistakes} mistake${state.mistakes === 1 ? '' : 's'} — Maggie says it happens, and that a <b>perfect</b> shift is what earns the $15 envelope. No Town Hall pay today, but the tea was good.</p>`;

    const cupsParade = (state.orderLog.length ? state.orderLog : state.round.map(o => ({
      name: hydrateCustomer(o.c).name, tea: o.tea, boba: o.boba, wasRemake: false,
    }))).map(item => `
      <div class="bt-mini-cup-card">
        <div class="bt-mini-cup-svg">${renderCupSVG({ teaName: item.tea, bobaName: item.boba, sealed: true, mini: true })}</div>
        <span class="bt-mini-cup-who">${esc(item.name)}</span>
        <span class="bt-mini-cup-drink">${esc(item.tea)} · ${esc(item.boba)}</span>
      </div>`).join('');

    root.innerHTML = `
      <div class="bt-shell">
        ${renderTopBar(perfect ? 'Perfect shift complete!' : 'Shift complete', perfect ? 'is-perfect' : '')}

        <div class="bt-parchment bt-results">
          <div class="bt-results-hero">
            <span class="bt-ribbon ${perfect ? '' : 'is-regular'}">${perfect ? '✦ Perfect shift · $15 earned' : 'Shift complete'}</span>
            <div class="bt-maggie-frame" style="width:104px;height:112px">${getPortrait(maggie, { variant: perfect ? 'happy' : 'calm' })}</div>
            <h2 class="section-title" style="justify-content:center">${perfect ? 'Every single order was exact!' : 'The rush is over.'}</h2>
          </div>

          ${rewardHTML}

          <div class="bt-results-stats">
            <div class="bt-res-stat"><span>Orders served</span><b>${state.made} / ${ROUND_SIZE}</b></div>
            <div class="bt-res-stat"><span>Mistakes</span><b>${state.mistakes}</b></div>
            <div class="bt-res-stat"><span>Best streak</span><b>${state.bestStreak > 0 ? `🔥 ${state.bestStreak}` : '0'}</b></div>
            <div class="bt-res-stat"><span>Tip jar score</span><b>★ ${state.tips}${newBest ? ' ✧' : ''}</b></div>
          </div>

          <div class="bt-cup-parade" aria-label="Cups brewed this shift">${cupsParade}</div>

          <div class="bt-maggie-meters" aria-label="Maggie's updated meters">
            <span class="bt-meter-pill is-love">♥ ${esc(meterPillText('love', 'Love'))}${perfect ? ' (+1)' : ''}</span>
            <span class="bt-meter-pill is-friend">◆ ${esc(meterPillText('friendship', 'Friendship'))}${perfect ? ' (+3)' : ''}</span>
            <span class="bt-meter-pill is-hate">☁ ${esc(meterPillText('hate', 'Hate'))}${perfect ? ' (−1)' : ''}</span>
          </div>

          <div class="btn-row">
            ${perfect ? `<button class="btn primary" type="button" id="bt-hall">Go to the Town Hall — collect $15</button>` : ''}
            <button class="btn ${perfect ? 'ghost' : 'primary'}" type="button" id="bt-again">Another shift</button>
            <a class="btn ghost" href="character.html?id=maggie">Back to Maggie ${arrowIcon()}</a>
          </div>
        </div>
        <div class="bt-sr" id="bt-sr-live" aria-live="polite"></div>
      </div>
      ${renderHelpOverlay()}`;

    bindChrome();
    $('#bt-again').addEventListener('click', newRound);
    const hall = $('#bt-hall');
    if (hall) {
      hall.addEventListener('click', () => {
        SFX.click();
        if (window.Orion && typeof Orion.flow === 'function') {
          Orion.flow(root, {
            amount: 15,
            doneLabel: 'Back to the shop',
            onDone: screenPaid,
          });
        } else {
          screenPaid();
        }
      });
    }
  }

  /* ---------------- SCREEN: PAID BY ORION ---------------- */
  function screenPaid() {
    clearRuntimeTimers();
    const maggie = getCharById('maggie');
    root.innerHTML = `
      <div class="bt-shell">
        ${renderTopBar('Paid · $15 collected from Orion', 'is-perfect')}
        <div class="bt-parchment bt-results">
          <div class="bt-results-hero">
            <span class="bt-ribbon">✦ Paid · $15</span>
            <div class="bt-maggie-frame" style="width:98px;height:106px">${getPortrait(maggie, { variant: 'happy' })}</div>
            <h2 class="section-title" style="justify-content:center">The $15 is in your purse.</h2>
          </div>
          <p class="about">Orion has counted it out twice, said his piece, and gone back to being bored. Your purse: <b>$${getWallet()}</b>. Maggie wants the apron back for the next rush.</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="bt-again2">Another shift</button>
            <a class="btn ghost" href="bubble-tea-menu.html">Buy a cup for yourself</a>
            <a class="btn ghost" href="character.html?id=maggie">Back to Maggie ${arrowIcon()}</a>
          </div>
        </div>
        <div class="bt-sr" id="bt-sr-live" aria-live="polite"></div>
      </div>
      ${renderHelpOverlay()}`;

    bindChrome();
    $('#bt-again2').addEventListener('click', newRound);
  }

  /* ---------------- GLOBAL KEYBOARD SHORTCUTS ---------------- */
  const TEA_KEY_MAP = {};
  TEAS.forEach(t => { TEA_KEY_MAP[TEA_META[t].key.toLowerCase()] = t; });
  const BOBA_KEY_MAP = {};
  BOBAS.forEach(b => { BOBA_KEY_MAP[BOBA_META[b].key.toLowerCase()] = b; });

  document.addEventListener('keydown', (e) => {
    /* Never intercept when typing in a form field or when site modal / Orion flow is active */
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.body.classList.contains('modal-open')) return;
    if (root.querySelector('.bq-stage')) return; /* Orion gossip screen active */

    const k = e.key;
    const low = k.toLowerCase();

    if (k === 'Escape' && rt.helpOpen) {
      e.preventDefault();
      closeHelp();
      return;
    }
    if (k === '?') {
      e.preventDefault();
      if (rt.helpOpen) closeHelp(); else openHelp();
      return;
    }
    if (rt.helpOpen) return;

    if (low === 'm') {
      const mb = $('#bt-mute-btn');
      if (mb) { e.preventDefault(); mb.click(); }
      return;
    }

    if (state.phase === 'order' || state.phase === 'remake') {
      if (rt.busy) return;
      if (TEA_KEY_MAP[low]) {
        e.preventDefault();
        if (typeof rt.selectTea === 'function') rt.selectTea(TEA_KEY_MAP[low]);
        return;
      }
      if (BOBA_KEY_MAP[low]) {
        e.preventDefault();
        if (typeof rt.selectBoba === 'function') rt.selectBoba(BOBA_KEY_MAP[low]);
        return;
      }
      if (k === 'Backspace') {
        e.preventDefault();
        if (typeof rt.clearCup === 'function') rt.clearCup();
        return;
      }
      if (k === 'Enter' && state.pickTea && state.pickBoba) {
        e.preventDefault();
        serveOrder();
        return;
      }
    } else if (k === 'Enter') {
      /* Let focused buttons/links handle their own Enter naturally */
      if (tag === 'BUTTON' || tag === 'A') return;
      const primary = root.querySelector('#bt-start, #bt-next, #bt-remake');
      if (primary) {
        e.preventDefault();
        primary.click();
      }
    }
  });

  /* ---------------- SAVED PROGRESS (App.gameLoad / gameTrack / gameOver) ---------------- */
  const savedRun = typeof safeApp.gameLoad === 'function' ? safeApp.gameLoad(SAVE_KEY) : null;
  let resumed = false;
  if (savedRun && Array.isArray(savedRun.round) && savedRun.round.length && savedRun.idx < savedRun.round.length &&
      ['order', 'served', 'wrong', 'remake'].includes(savedRun.phase)) {
    Object.assign(state, {
      streak: 0,
      bestStreak: 0,
      tips: 0,
      remadeCurrent: false,
      hatePending: 0,
      orderLog: [],
      rewardApplied: false,
    }, savedRun, { timer: null });
    /* Re-hydrate character objects in case portraits/data updated */
    state.round = state.round.map(o => ({ ...o, c: hydrateCustomer(o.c) }));
    state.phase = 'order';
    resumed = true;
  }
  if (typeof safeApp.gameTrack === 'function') safeApp.gameTrack(SAVE_KEY, state);
  if (resumed) {
    screenOrder();
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
