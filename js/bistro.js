/* ============================================================
   BARISTA FOR A DAY — the Bistro minigame (Flynn's tavern)
   ------------------------------------------------------------
   Preserved site rules:
     - 20 customers per shift (20 shuffled residents, excluding Flynn).
     - Order shows for 5 seconds (5000 ms), then disappears and
       must be written down from memory (1 drink + 1 food) and
       handed to Flynn.
     - Right order → customer happy; chatting nicely earns a
       $2 tip (Orion.addWallet(2)).
     - Wrong order → that customer's friendship −1%.
     - After all 20 customers → Town Hall payout via Orion.flow
       for $30 → back to Flynn: +2% Flynn friendship &
       App.trackPlay('flynn').
     - Mid-run save & resume via App.gameLoad / gameTrack /
       gameOver with SAVE_KEY = 'bistro'.
   ============================================================ */
(() => {
  const root = document.getElementById('bi-game');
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

  /* ---------------- expanded Bistro menu (12 drinks + 12 dishes) ---------------- */
  const DRINKS = [
    'black coffee', 'flat white', 'cappuccino', 'hot chocolate',
    'herbal tea', 'lemonade', 'iced tea', 'sparkling water',
    'spiced chai', 'caramel latte', 'espresso tonic', 'mulberry cider',
  ];
  const FOODS = [
    'a croissant', 'a blueberry muffin', 'a cheese toastie', 'apple pie',
    'a cinnamon roll', 'a ham sandwich', 'soup of the day', 'banana bread',
    'honey scones', 'brioche toast', 'rosemary focaccia', 'cherry tart',
  ];

  const DRINK_META = {
    'black coffee':    { key: '1', fill: '#3A1F14', top: '#593320', style: 'mug',  steam: true,  note: 'dark roast' },
    'flat white':      { key: '2', fill: '#B67F52', top: '#F7EBDC', style: 'mug',  steam: true,  note: 'velvet microfoam' },
    'cappuccino':      { key: '3', fill: '#9A623B', top: '#FFF7EC', style: 'mug',  steam: true,  note: 'cocoa-dusted' },
    'hot chocolate':   { key: '4', fill: '#5B2E1E', top: '#FFF4E6', style: 'mug',  steam: true,  note: 'marshmallow top' },
    'herbal tea':      { key: '5', fill: '#B8C478', top: '#DDE7A7', style: 'cup',  steam: true,  note: 'chamomile & mint' },
    'lemonade':        { key: '6', fill: '#F7DB6A', top: '#FFF5B8', style: 'tall', ice: true,    note: 'fresh-pressed' },
    'iced tea':        { key: '7', fill: '#C97B3A', top: '#E8A866', style: 'tall', ice: true,    note: 'peach & lemon' },
    'sparkling water': { key: '8', fill: '#C7E7F5', top: '#EFFAFF', style: 'tall', fizz: true,   note: 'crisp bubbles' },
    'spiced chai':     { key: '9', fill: '#C88D55', top: '#F6E2C4', style: 'mug',  steam: true,  note: 'cardamom & clove' },
    'caramel latte':   { key: '0', fill: '#D19960', top: '#FFF0D6', style: 'tall', steam: true,  note: 'golden drizzle' },
    'espresso tonic':  { key: '-', fill: '#613422', top: '#E6D6B8', style: 'tall', fizz: true,   note: 'citrus & crema' },
    'mulberry cider':  { key: '=', fill: '#9A385C', top: '#DF7A9B', style: 'cup',  steam: true,  note: 'warm orchard spice' },
  };

  const FOOD_META = {
    'a croissant':       { key: 'Q', shape: 'croissant', c1: '#E5A650', c2: '#B86E22' },
    'a blueberry muffin':{ key: 'W', shape: 'muffin',    c1: '#E3B478', c2: '#46589E' },
    'a cheese toastie':  { key: 'E', shape: 'toastie',   c1: '#D89A4B', c2: '#F5CB54' },
    'apple pie':         { key: 'R', shape: 'pie',       c1: '#DDA158', c2: '#C25A34' },
    'a cinnamon roll':   { key: 'T', shape: 'roll',      c1: '#D69452', c2: '#FFF6E8' },
    'a ham sandwich':    { key: 'Y', shape: 'sandwich',  c1: '#E8C58E', c2: '#D97B84' },
    'soup of the day':   { key: 'U', shape: 'soup',      c1: '#D66A36', c2: '#F6E8D0' },
    'banana bread':      { key: 'I', shape: 'loaf',      c1: '#B5743E', c2: '#E3B57B' },
    'honey scones':      { key: 'O', shape: 'scone',     c1: '#EBC27C', c2: '#F7C948' },
    'brioche toast':     { key: 'P', shape: 'brioche',   c1: '#E3A956', c2: '#D95A6A' },
    'rosemary focaccia': { key: '[', shape: 'focaccia',  c1: '#DFB06B', c2: '#5B8A4E' },
    'cherry tart':       { key: ']', shape: 'tart',      c1: '#E0A864', c2: '#B82A42' },
  };

  /* ---------------- bespoke SVG art for drinks & dishes ---------------- */
  function drinkSVG(name) {
    const m = DRINK_META[name] || { fill: '#9A623B', top: '#FFF7EC', style: 'mug', steam: true };
    const O = '#3A2418';
    const steam = m.steam
      ? `<path d="M13 8 q-2-3 0-5M19 7 q-2-3 0-5M25 8 q-2-3 0-5" fill="none" stroke="#9B7558" stroke-width="1.6" stroke-linecap="round"/>`
      : '';
    if (m.style === 'tall') {
      const ice = m.ice
        ? `<rect x="13" y="16" width="5" height="5" rx="1" fill="#FFFDF8" opacity=".7" transform="rotate(-12 15 18)"/><rect x="20" y="21" width="5" height="5" rx="1" fill="#FFFDF8" opacity=".65" transform="rotate(14 22 23)"/>`
        : '';
      const fizz = m.fizz
        ? `<circle cx="15" cy="24" r="1.5" fill="#FFF" opacity=".8"/><circle cx="22" cy="19" r="1.3" fill="#FFF" opacity=".85"/><circle cx="19" cy="28" r="1.1" fill="#FFF" opacity=".75"/>`
        : '';
      return `<svg viewBox="0 0 38 38" aria-hidden="true">
        ${steam}
        <path d="M23 4 L26 11" stroke="#C95A6E" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M10 11 H28 L25.5 34 H12.5 Z" fill="${m.fill}" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="19" cy="11.5" rx="9" ry="2.6" fill="${m.top}" stroke="${O}" stroke-width="1.8"/>
        ${ice}${fizz}
      </svg>`;
    }
    if (m.style === 'cup') {
      return `<svg viewBox="0 0 38 38" aria-hidden="true">
        ${steam}
        <ellipse cx="19" cy="32.5" rx="13" ry="3" fill="#EFE0C6" stroke="${O}" stroke-width="2"/>
        <path d="M27 16 q6 0 6 4.5 t-6 4.5" fill="none" stroke="${O}" stroke-width="2.2"/>
        <path d="M9 14 H28 C28 26 24 31 18.5 31 C13 31 9 26 9 14 Z" fill="#FFF8EC" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="18.5" cy="15" rx="8.8" ry="3" fill="${m.fill}" stroke="${O}" stroke-width="1.8"/>
        <ellipse cx="18.5" cy="14.6" rx="5" ry="1.4" fill="${m.top}" opacity=".75"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 38 38" aria-hidden="true">
      ${steam}
      <path d="M26 16 q6 0 6 5.5 t-6 5.5" fill="none" stroke="${O}" stroke-width="2.4"/>
      <rect x="8" y="13" width="19" height="20" rx="4" fill="#FFF7EA" stroke="${O}" stroke-width="2.2"/>
      <rect x="10" y="16" width="15" height="15" rx="2.5" fill="${m.fill}"/>
      <ellipse cx="17.5" cy="15.5" rx="7.6" ry="2.6" fill="${m.top}" stroke="${O}" stroke-width="1.7"/>
    </svg>`;
  }

  function foodSVG(name) {
    const m = FOOD_META[name] || { shape: 'croissant', c1: '#E5A650', c2: '#B86E22' };
    const O = '#3A2418';
    const plate = `<ellipse cx="19" cy="31" rx="14.5" ry="4" fill="#FFF7EC" stroke="${O}" stroke-width="1.9"/>`;
    switch (m.shape) {
      case 'croissant':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<path d="M7 25 C9 13 29 13 31 25 C28 28 24 26 19 25 C14 26 10 28 7 25 Z" fill="${m.c1}" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 16 q5 5 0 9M24 16 q-5 5 0 9" fill="none" stroke="${m.c2}" stroke-width="1.8" stroke-linecap="round"/></svg>`;
      case 'muffin':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<path d="M11 21 H27 L25 31 H13 Z" fill="#C97C56" stroke="${O}" stroke-width="2"/><path d="M9 21 C8 12 13 9 19 9 C25 9 30 12 29 21 Z" fill="${m.c1}" stroke="${O}" stroke-width="2.2"/><circle cx="15" cy="15" r="2" fill="${m.c2}"/><circle cx="22" cy="13.5" r="1.9" fill="${m.c2}"/><circle cx="23.5" cy="18" r="1.7" fill="${m.c2}"/></svg>`;
      case 'toastie':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<path d="M9 28 L19 10 L31 28 Z" fill="${m.c1}" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 27 L20 15 L28 27 Z" fill="${m.c2}" stroke="${O}" stroke-width="1.4"/></svg>`;
      case 'pie':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<path d="M8 24 L29 15 L31 27 L9 29 Z" fill="${m.c2}" stroke="${O}" stroke-width="2"/><path d="M7 23 L29 14 L31 19 L9 25 Z" fill="${m.c1}" stroke="${O}" stroke-width="2" stroke-linejoin="round"/></svg>`;
      case 'roll':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<ellipse cx="19" cy="21" rx="11" ry="9" fill="${m.c1}" stroke="${O}" stroke-width="2.2"/><path d="M19 21 c0-3 4-3 4 0 c0 4-7 4-7-1 c0-5 9-6 10 0" fill="none" stroke="${m.c2}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
      case 'sandwich':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<rect x="8" y="13" width="22" height="5" rx="2" fill="${m.c1}" stroke="${O}" stroke-width="2"/><rect x="9" y="18" width="20" height="3.5" fill="#6AA85B"/><rect x="9" y="21.5" width="20" height="3.5" fill="${m.c2}"/><rect x="8" y="25" width="22" height="4.5" rx="2" fill="${m.c1}" stroke="${O}" stroke-width="2"/></svg>`;
      case 'soup':
        return `<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M14 9 q-2-3 0-5M22 9 q-2-3 0-5" fill="none" stroke="#9B7558" stroke-width="1.6" stroke-linecap="round"/><path d="M7 18 H31 C30 28 25 32 19 32 C13 32 8 28 7 18 Z" fill="${m.c2}" stroke="${O}" stroke-width="2.2"/><ellipse cx="19" cy="18" rx="11.5" ry="4" fill="${m.c1}" stroke="${O}" stroke-width="2"/><circle cx="17" cy="18" r="2.2" fill="#FFF5DF" opacity=".75"/></svg>`;
      case 'loaf':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<path d="M10 29 V17 C10 11 28 11 28 17 V29 Z" fill="${m.c1}" stroke="${O}" stroke-width="2.2"/><path d="M13 28 V18 C13 14 25 14 25 18 V28 Z" fill="${m.c2}"/></svg>`;
      case 'scone':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<ellipse cx="15" cy="24" rx="7" ry="6" fill="${m.c1}" stroke="${O}" stroke-width="2"/><ellipse cx="24" cy="24" rx="7" ry="6" fill="${m.c1}" stroke="${O}" stroke-width="2"/><path d="M12 20 q4-3 7 0" fill="none" stroke="${m.c2}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
      case 'brioche':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<rect x="9" y="13" width="20" height="16" rx="4" fill="${m.c1}" stroke="${O}" stroke-width="2.2"/><circle cx="16" cy="19" r="2.6" fill="${m.c2}"/><circle cx="22" cy="21" r="2.4" fill="${m.c2}"/><rect x="17" y="14" width="5" height="4" rx="1" fill="#FFF2B8" stroke="${O}" stroke-width="1.2"/></svg>`;
      case 'focaccia':
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<rect x="7" y="15" width="24" height="14" rx="4" fill="${m.c1}" stroke="${O}" stroke-width="2.2"/><path d="M12 20 l4 3M22 19 l4 4M17 24 l3-2" stroke="${m.c2}" stroke-width="2" stroke-linecap="round"/></svg>`;
      default:
        return `<svg viewBox="0 0 38 38" aria-hidden="true">${plate}<path d="M9 21 H29 L26 30 H12 Z" fill="${m.c1}" stroke="${O}" stroke-width="2.2"/><ellipse cx="19" cy="21" rx="10" ry="4" fill="${m.c2}" stroke="${O}" stroke-width="2"/><circle cx="19" cy="18" r="2.5" fill="#7D1426"/></svg>`;
    }
  }

  /* ---------------- customer flavor, seating & barista compliments ---------------- */
  const SEATS = ['Window booth', 'Counter stool', 'Corner table', 'Near Anthony\'s guitar', 'By the espresso bar', 'Fireplace nook'];
  const CUSTOMER_QUIPS = [
    '“Busy night! Just this for me, please.”',
    '“Flynn said you\'re running the counter tonight — surprise me by getting it right!”',
    '“Quick before Anthony starts that chord again!”',
    '“My feet are tired. This will save my whole evening.”',
    '“Write it down fast — I can smell the pastries from the door.”',
    '“Same warmth as always, thank you kindly.”',
  ];
  const CHAT_OPTIONS = [
    { line: '“Fresh from the oven — hope your evening treats you kindly.”', tag: 'Warm & cozy · +$2 tip' },
    { line: '“Flynn added a little extra love to this one just for you.”', tag: 'Tavern charm · +$2 tip' },
    { line: '“Best seat in Nowhere, best order on the menu!”', tag: 'Bright & upbeat · +$2 tip' },
    { line: '“Anthony\'s playing your song — enjoy every sip!”', tag: 'Playful banter · +$2 tip' },
    { line: '“Always lovely seeing you come through that door.”', tag: 'Kind regular · +$2 tip' },
  ];
  const GUITAR_NOTES = [
    '♪ Anthony strums a warm amber chord in the corner…',
    '♪ The espresso machine hisses softly behind Flynn…',
    '♪ Clink of mugs and warm cinnamon drifting across the counter…',
    '♪ Doorbell chimes — the evening rush rolls on…',
  ];

  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  /* ---------------- WebAudio synthesized SFX ---------------- */
  const MUTE_KEY = 'town-of-nowhere-bistro-mute-v1';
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
        osc.type = opts.type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.1;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) {}
    }
    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
        if (!muted) tone(587.33, 0.1, { type: 'sine', vol: 0.09 });
        return muted;
      },
      bell() {
        tone(880, 0.14, { type: 'triangle', vol: 0.08 });
        tone(1318.5, 0.22, { type: 'sine', vol: 0.07, delay: 0.06 });
      },
      tick(urgent) {
        tone(urgent ? 920 : 660, 0.045, { type: 'triangle', vol: urgent ? 0.055 : 0.035 });
      },
      hideTicket() {
        tone(392, 0.1, { type: 'sine', endFreq: 246, vol: 0.06 });
      },
      pick(isDrink) {
        tone(isDrink ? 523.25 : 440, 0.08, { type: 'triangle', endFreq: isDrink ? 659.25 : 554.37, vol: 0.08 });
      },
      serveRight(streak) {
        const lift = Math.min(streak, 6) * 28;
        tone(523.25 + lift, 0.13, { type: 'triangle', vol: 0.1, delay: 0 });
        tone(659.25 + lift, 0.14, { type: 'triangle', vol: 0.1, delay: 0.07 });
        tone(783.99 + lift, 0.22, { type: 'sine', vol: 0.11, delay: 0.14 });
      },
      tipCoin() {
        tone(1046.5, 0.1, { type: 'sine', vol: 0.09, delay: 0 });
        tone(1567.98, 0.22, { type: 'sine', vol: 0.1, delay: 0.07 });
      },
      serveWrong() {
        tone(311, 0.15, { type: 'triangle', endFreq: 255, vol: 0.1, delay: 0 });
        tone(220, 0.25, { type: 'sine', endFreq: 164, vol: 0.1, delay: 0.13 });
      },
      fanfare() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.24, { type: 'triangle', vol: 0.09, delay: i * 0.08 }));
      },
    };
  })();

  /* ---------------- 60fps warm bistro canvas ambience + burst particles ---------------- */
  let canvasRAF = null;
  let canvasParticles = [];
  let steamPuffs = [];
  let dustMotes = [];

  function stopCanvas() {
    if (canvasRAF) { cancelAnimationFrame(canvasRAF); canvasRAF = null; }
  }
  function spawnBurst(kind) {
    if (reducedMotion()) return;
    const cols = kind === 'coin'
      ? ['#F7D15B', '#FFE99A', '#E0A132']
      : kind === 'right'
        ? ['#9FD99A', '#F9D3DD', '#FBE6A2']
        : ['#C7927A', '#A87158', '#6B4232'];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.35;
      const spd = 1.2 + Math.random() * 2.8;
      canvasParticles.push({
        x: 0.5, y: 0.45,
        vx: Math.cos(ang) * spd * 0.004,
        vy: Math.sin(ang) * spd * 0.005 - 0.005,
        r: 3 + Math.random() * 4,
        life: 1,
        col: cols[i % cols.length],
      });
    }
  }
  function mountAmbienceCanvas() {
    stopCanvas();
    const cv = $('.bi-scene-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    if (!dustMotes.length) {
      for (let i = 0; i < 16; i++) {
        dustMotes.push({
          x: Math.random(), y: Math.random(),
          r: 1.5 + Math.random() * 2.5,
          spd: 0.00018 + Math.random() * 0.00025,
          ph: Math.random() * Math.PI * 2,
        });
      }
      for (let i = 0; i < 8; i++) {
        steamPuffs.push({
          x: 0.1 + (i % 4) * 0.25 + Math.random() * 0.05,
          y: 0.65 + Math.random() * 0.35,
          r: 8 + Math.random() * 10,
          spd: 0.0007 + Math.random() * 0.0006,
          ph: Math.random() * Math.PI * 2,
        });
      }
    }

    function drawFrame(now) {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);

      const t = reducedMotion() ? 0 : now * 0.001;
      /* 3 warm hanging Edison lamps */
      [0.2, 0.5, 0.8].forEach((lx, idx) => {
        const sway = Math.sin(t * 0.9 + idx * 1.7) * 4 * dpr;
        const px = lx * w + sway;
        const py = 36 * dpr;
        ctx.strokeStyle = 'rgba(26, 13, 8, 0.65)';
        ctx.lineWidth = 2 * dpr;
        ctx.beginPath();
        ctx.moveTo(lx * w, 0);
        ctx.lineTo(px, py);
        ctx.stroke();

        const grd = ctx.createRadialGradient(px, py + 4 * dpr, 2 * dpr, px, py + 4 * dpr, 72 * dpr);
        grd.addColorStop(0, 'rgba(255, 224, 150, 0.32)');
        grd.addColorStop(0.5, 'rgba(240, 174, 92, 0.10)');
        grd.addColorStop(1, 'rgba(240, 174, 92, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(px, py + 4 * dpr, 72 * dpr, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FCE196';
        ctx.beginPath();
        ctx.arc(px, py + 4 * dpr, 5.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      });

      /* gentle coffee steam wisps */
      steamPuffs.forEach(p => {
        if (!reducedMotion()) {
          p.y -= p.spd;
          if (p.y < 0.05) { p.y = 0.98; }
        }
        const sx = (p.x + Math.sin(t + p.ph) * 0.015) * w;
        const sy = p.y * h;
        const alpha = Math.sin(clamp(p.y, 0, 1) * Math.PI) * 0.07;
        ctx.fillStyle = `rgba(255, 240, 220, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, p.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      });

      /* warm golden dust motes */
      dustMotes.forEach(m => {
        if (!reducedMotion()) {
          m.y -= m.spd;
          if (m.y < 0) m.y = 1;
        }
        const mx = (m.x + Math.sin(t * 0.7 + m.ph) * 0.02) * w;
        const my = m.y * h;
        ctx.fillStyle = 'rgba(255, 228, 175, 0.25)';
        ctx.beginPath();
        ctx.arc(mx, my, m.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      });

      /* burst particles */
      for (let i = canvasParticles.length - 1; i >= 0; i--) {
        const pt = canvasParticles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.00035;
        pt.life -= 0.022;
        if (pt.life <= 0) { canvasParticles.splice(i, 1); continue; }
        ctx.globalAlpha = clamp(pt.life, 0, 1);
        ctx.fillStyle = pt.col;
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, pt.r * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!reducedMotion() || canvasParticles.length > 0) {
        canvasRAF = requestAnimationFrame(drawFrame);
      }
    }
    canvasRAF = requestAnimationFrame(drawFrame);
  }

  /* ---------------- game state (exact fields preserved for save/resume) ---------------- */
  const SHOW_MS = 5000;
  const SHIFT_SIZE = 20;
  const state = {
    phase: 'intro',
    queue: [],
    idx: 0,
    order: null,
    pick: { drink: null, food: null },
    right: 0,
    wrong: 0,
    tips: 0,
    streak: 0,
    bestStreak: 0,
    notice: '',
    friendGain: null,
    timer: null,
  };

  let orderRAF = null;
  let orderEndAt = 0;
  let lastTickSec = 5;
  let helpOpen = false;
  let floatBanner = '';

  function clearTimer() {
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    if (orderRAF) { cancelAnimationFrame(orderRAF); orderRAF = null; }
  }

  /* ---------------- shared shell: topbar + HUD + help modal ---------------- */
  function shellHTML(statusText, statusClass, bodyHTML, showHud = true) {
    const total = state.queue.length || SHIFT_SIZE;
    const served = Math.min(state.idx, total);
    const pct = Math.round((served / total) * 100);
    const acc = (state.right + state.wrong) > 0 ? Math.round((state.right / (state.right + state.wrong)) * 100) : 100;
    const hud = showHud ? `
      <div class="bi-hud" aria-label="Shift status">
        <div class="bi-hud-tile">
          <span class="bi-hud-label">Customer</span>
          <span class="bi-hud-val">${Math.min(state.idx + 1, total)} / ${total}</span>
          <div class="bi-shift-bar" aria-hidden="true"><div class="bi-shift-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="bi-hud-tile ${state.streak >= 3 ? 'is-hot' : ''}">
          <span class="bi-hud-label">Orders</span>
          <span class="bi-hud-val">${state.right} right · ${state.wrong} miss</span>
          <span class="bi-hud-sub">${state.streak >= 2 ? `★ ${state.streak} streak` : `${acc}% accuracy`}</span>
        </div>
        <div class="bi-hud-tile">
          <span class="bi-hud-label">Tip Jar</span>
          <span class="bi-hud-val">$${state.tips}</span>
          <span class="bi-hud-sub">+$2 per kind chat</span>
        </div>
        <div class="bi-hud-tile">
          <span class="bi-hud-label">Your Purse</span>
          <span class="bi-hud-val">$${getWallet()}</span>
          <span class="bi-hud-sub">+$30 at Town Hall</span>
        </div>
      </div>` : '';

    return `
      <div class="bi-shell">
        <div class="bi-topbar">
          <span class="bi-status-pill ${statusClass}"><span class="bi-status-dot" aria-hidden="true"></span>${esc(statusText)}</span>
          <div class="bi-tools">
            <button class="bi-tool-btn" type="button" id="bi-help-btn" aria-haspopup="dialog">? How to play</button>
            <button class="bi-tool-btn" type="button" id="bi-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="${SFX.isMuted() ? 'Unmute sound effects' : 'Mute sound effects'}">${SFX.isMuted() ? '🔇 Muted' : '🔊 Sound'}</button>
          </div>
        </div>
        ${hud}
        ${bodyHTML}
      </div>
      ${helpOpen ? helpModalHTML() : ''}`;
  }

  function helpModalHTML() {
    return `
      <div class="bi-help-back" id="bi-help-back" role="dialog" aria-modal="true" aria-labelledby="bi-help-title">
        <div class="bi-help-box">
          <button class="bi-close-btn" type="button" id="bi-help-close" aria-label="Close help">✕</button>
          <h2 id="bi-help-title" class="section-title">How to play · Barista for a day</h2>
          <ol class="bi-help-list">
            <li><b>Read fast (5 seconds):</b> Each of the 20 customers orders <b>1 drink</b> and <b>1 dish</b>. The ticket vanishes after 5 seconds (or tap <i>Got it!</i> early).</li>
            <li><b>Write it down from memory:</b> Pick their exact drink and dish, then hand the ticket to Flynn.</li>
            <li><b>Earn tips or mind the meters:</b> Right order on the first try? <b>+2% friendship</b> with that customer, and say something kind to earn a <b>$2 tip</b> immediately! Wrong order? That customer loses <b>1% friendship</b>.</li>
            <li><b>Collect your shift pay:</b> Finish all 20 customers, visit Orion at the Town Hall for <b>$30</b>, and get <b>+2% friendship</b> with Flynn.</li>
          </ol>
          <div class="bi-kbd-row">
            <span class="bi-kbd-pill">1–0, -, = : Drinks</span>
            <span class="bi-kbd-pill">Q–] : Dishes</span>
            <span class="bi-kbd-pill">Enter / Space : Continue</span>
            <span class="bi-kbd-pill">C : Clear pad</span>
            <span class="bi-kbd-pill">M : Mute</span>
          </div>
        </div>
      </div>`;
  }

  function bindChrome() {
    const muteBtn = $('#bi-mute-btn');
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = SFX.toggleMute();
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', m ? 'Unmute sound effects' : 'Mute sound effects');
      muteBtn.textContent = m ? '🔇 Muted' : '🔊 Sound';
    });
    const helpBtn = $('#bi-help-btn');
    if (helpBtn) helpBtn.addEventListener('click', () => { helpOpen = true; renderHelpOverlay(); });
    bindHelpEvents();
  }

  function renderHelpOverlay() {
    const old = $('#bi-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    root.insertAdjacentHTML('beforeend', helpModalHTML());
    bindHelpEvents();
    const close = $('#bi-help-close');
    if (close) close.focus();
  }

  function bindHelpEvents() {
    const back = $('#bi-help-back');
    const close = $('#bi-help-close');
    if (close) close.addEventListener('click', () => { helpOpen = false; if (back) back.remove(); });
    if (back) back.addEventListener('click', (e) => { if (e.target === back) { helpOpen = false; back.remove(); } });
  }

  function triggerFloat(text) {
    floatBanner = text;
    const sc = $('.bi-scene');
    if (!sc) return;
    const el = document.createElement('div');
    el.className = 'bi-float-fx';
    el.textContent = text;
    sc.appendChild(el);
    setTimeout(() => el.remove(), 980);
  }

  /* ---------------- flow ---------------- */
  function newRound() {
    clearTimer();
    state.queue = shuffle(CHARACTERS.filter(c => c.id !== 'flynn').map(c => c.id)).slice(0, SHIFT_SIZE);
    state.idx = 0;
    state.right = 0;
    state.wrong = 0;
    state.tips = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.notice = '';
    newCustomer();
  }

  function newCustomer() {
    clearTimer();
    if (state.idx >= state.queue.length) { screenEnd(); return; }
    const c = CHAR_BY_ID[state.queue[state.idx]];
    state.order = { drink: DRINKS[rnd(DRINKS.length)], food: FOODS[rnd(FOODS.length)] };
    state.pick = { drink: null, food: null };
    state.notice = '';
    state.phase = 'order';
    SFX.bell();
    screenOrder(c);
  }

  /* ---------------- 1. order on counter (5 seconds max) ---------------- */
  function screenOrder(c) {
    clearTimer();
    const h = hashStr(c.id + state.idx);
    const seat = SEATS[h % SEATS.length];
    const quip = CUSTOMER_QUIPS[(h >>> 2) % CUSTOMER_QUIPS.length];
    const gNote = GUITAR_NOTES[state.idx % GUITAR_NOTES.length];

    const body = `
      <div class="bi-scene">
        <canvas class="bi-scene-canvas" aria-hidden="true"></canvas>
        <div class="bi-awning" aria-hidden="true"></div>
        <div class="bi-scene-inner">
          <div class="bi-order-grid">
            <div class="bi-guest-col">
              <div class="bi-guest-portrait">${portraitOf(c, { variant: 'calm' })}</div>
              <span class="bi-guest-name">${esc(c.name)}</span>
              <span class="bi-guest-seat">${esc(seat)}</span>
            </div>
            <div class="bi-ticket-card">
              <div class="bi-ticket-pin" aria-hidden="true"></div>
              <div class="bi-ticket-head">
                <span class="bi-ticket-tag">Order Ticket #${state.idx + 1} · Memorize!</span>
              </div>
              <div class="bi-timer-row">
                <span class="bi-ticket-sec" id="bi-sec-pill">5.0s</span>
              </div>
              <p class="bi-ticket-quip">${esc(quip)}</p>
              <div class="bi-order-pair">
                <div class="bi-order-slot">
                  <span class="bi-order-art">${drinkSVG(state.order.drink)}</span>
                  <span class="bi-order-txt">
                    <span class="bi-order-kind">Drink</span>
                    <span class="bi-order-name">${esc(state.order.drink)}</span>
                  </span>
                </div>
                <div class="bi-order-slot">
                  <span class="bi-order-art">${foodSVG(state.order.food)}</span>
                  <span class="bi-order-txt">
                    <span class="bi-order-kind">Kitchen</span>
                    <span class="bi-order-name">${esc(state.order.food)}</span>
                  </span>
                </div>
              </div>
              <div class="bi-timer-track" aria-hidden="true"><div class="bi-timer-fill" id="bi-timer-fill"></div></div>
              <div class="bi-ticket-foot">
                <span class="hand">“Quick, write it down!” — Flynn is watching.</span>
                <button class="btn ghost" type="button" id="bi-ready-now">Got it! Write now <kbd>Space</kbd></button>
              </div>
            </div>
          </div>
        </div>
        <div class="bi-wood-ledge">
          <span>Flynn's Tavern Counter</span>
          <span class="bi-guitar-note">${esc(gNote)}</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Customer ${state.idx + 1} of ${state.queue.length} · Memorize`, 'is-rush', body, true);
    bindChrome();
    mountAmbienceCanvas();

    const goWrite = () => {
      clearTimer();
      SFX.hideTicket();
      state.phase = 'write';
      screenWrite(c);
    };
    const readyBtn = $('#bi-ready-now');
    if (readyBtn) readyBtn.addEventListener('click', goWrite);

    orderEndAt = performance.now() + SHOW_MS;
    lastTickSec = 5;
    state.timer = setTimeout(goWrite, SHOW_MS);

    function tickBar(now) {
      if (state.phase !== 'order') return;
      const rem = Math.max(0, orderEndAt - now);
      const frac = rem / SHOW_MS;
      const fill = $('#bi-timer-fill');
      const pill = $('#bi-sec-pill');
      const urgent = rem <= 1600;
      if (fill) {
        fill.style.width = `${(frac * 100).toFixed(1)}%`;
        fill.classList.toggle('is-urgent', urgent);
      }
      if (pill) {
        pill.textContent = `${(rem / 1000).toFixed(1)}s`;
        pill.classList.toggle('is-urgent', urgent);
      }
      const secNow = Math.ceil(rem / 1000);
      if (secNow < lastTickSec && secNow > 0) {
        lastTickSec = secNow;
        SFX.tick(urgent);
      }
      if (rem > 0) orderRAF = requestAnimationFrame(tickBar);
    }
    orderRAF = requestAnimationFrame(tickBar);
  }

  /* ---------------- 2. write it down from memory ---------------- */
  function screenWrite(c) {
    clearTimer();
    const canGive = !!(state.pick.drink && state.pick.food);
    const body = `
      <div class="bi-scene">
        <canvas class="bi-scene-canvas" aria-hidden="true"></canvas>
        <div class="bi-awning" aria-hidden="true"></div>
        <div class="bi-scene-inner">
          <div class="bi-write-banner">
            <div class="bi-mini-face">${portraitOf(c, { variant: 'calm' })}</div>
            <div>
              <h2 class="bi-write-head">What did ${esc(c.name)} order?</h2>
              <p class="bi-write-sub">Choose 1 drink and 1 dish from memory, then pass the slip to Flynn.</p>
            </div>
          </div>

          <div class="bi-panels">
            <div class="bi-panel" role="group" aria-label="Drinks menu">
              <div class="bi-panel-head">
                <h3 class="bi-panel-title">☕ Something to drink</h3>
                <span class="bi-panel-hint">${state.pick.drink ? esc(state.pick.drink) : 'Pick 1'}</span>
              </div>
              <div class="bi-item-grid">
                ${DRINKS.map(d => {
                  const dm = DRINK_META[d] || {};
                  const on = state.pick.drink === d;
                  return `<button class="bi-item-btn ${on ? 'is-on' : ''}" type="button" data-drink="${esc(d)}" aria-pressed="${on}">
                    <span class="bi-item-ico">${drinkSVG(d)}</span>
                    <span class="bi-item-label">${esc(d)}</span>
                    ${dm.key ? `<kbd>${esc(dm.key)}</kbd>` : ''}
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div class="bi-panel" role="group" aria-label="Kitchen menu">
              <div class="bi-panel-head">
                <h3 class="bi-panel-title">🥐 Something to eat</h3>
                <span class="bi-panel-hint">${state.pick.food ? esc(state.pick.food) : 'Pick 1'}</span>
              </div>
              <div class="bi-item-grid">
                ${FOODS.map(f => {
                  const fm = FOOD_META[f] || {};
                  const on = state.pick.food === f;
                  return `<button class="bi-item-btn ${on ? 'is-on' : ''}" type="button" data-food="${esc(f)}" aria-pressed="${on}">
                    <span class="bi-item-ico">${foodSVG(f)}</span>
                    <span class="bi-item-label">${esc(f)}</span>
                    ${fm.key ? `<kbd>${esc(fm.key)}</kbd>` : ''}
                  </button>`;
                }).join('')}
              </div>
            </div>
          </div>

          <div class="bi-tray-bar">
            <div class="bi-tray-preview">
              <div class="bi-tray-slots">
                <span class="bi-tray-mini ${state.pick.drink ? 'is-filled' : ''}" title="Selected drink">${state.pick.drink ? drinkSVG(state.pick.drink) : '☕'}</span>
                <span class="bi-tray-mini ${state.pick.food ? 'is-filled' : ''}" title="Selected dish">${state.pick.food ? foodSVG(state.pick.food) : '🥐'}</span>
              </div>
              <p class="bi-tray-text">${canGive ? `${esc(state.pick.drink)} & ${esc(state.pick.food)}` : 'Pick a drink and a dish to fill the slip.'}</p>
            </div>
            <div class="bi-tray-actions">
              <button class="btn ghost" type="button" id="bi-clear" ${state.pick.drink || state.pick.food ? '' : 'disabled'}>Clear <kbd>C</kbd></button>
              <button class="btn primary" type="button" id="bi-give" ${canGive ? '' : 'disabled'}>Give it to Flynn <kbd>Enter</kbd></button>
            </div>
          </div>
        </div>
        <div class="bi-wood-ledge">
          <span>Order Pad · #${state.idx + 1} of ${state.queue.length}</span>
          <span class="bi-guitar-note">Flynn is waiting by the pass…</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Write It Down · ${state.idx + 1} of ${state.queue.length}`, 'is-live', body, true);
    bindChrome();
    mountAmbienceCanvas();

    root.querySelectorAll('[data-drink]').forEach(b => b.addEventListener('click', () => {
      state.pick.drink = b.dataset.drink;
      SFX.pick(true);
      screenWrite(c);
    }));
    root.querySelectorAll('[data-food]').forEach(b => b.addEventListener('click', () => {
      state.pick.food = b.dataset.food;
      SFX.pick(false);
      screenWrite(c);
    }));
    const clr = $('#bi-clear');
    if (clr) clr.addEventListener('click', () => {
      state.pick = { drink: null, food: null };
      SFX.hideTicket();
      screenWrite(c);
    });
    const give = $('#bi-give');
    if (give) give.addEventListener('click', () => serve(c));
  }

  /* ---------------- 3. serve & evaluate ---------------- */
  function serve(c) {
    const right = state.pick.drink === state.order.drink && state.pick.food === state.order.food;
    if (right) {
      state.right++;
      state.streak = (state.streak || 0) + 1;
      if (state.streak > (state.bestStreak || 0)) state.bestStreak = state.streak;
      /* Ruth: exact order right first time = +2 friendship with that customer */
      const beforeF = getMeter(c.id, 'friendship');
      setMeter(c.id, 'friendship', beforeF + 2);
      const afterF = getMeter(c.id, 'friendship');
      state.friendGain = { name: c.name, before: beforeF, after: afterF };
      state.phase = 'happy';
      SFX.serveRight(state.streak);
      spawnBurst('right');
      screenHappy(c);
    } else {
      state.wrong++;
      state.streak = 0;
      const before = getMeter(c.id, 'friendship');
      setMeter(c.id, 'friendship', before - 1);
      const after = getMeter(c.id, 'friendship');
      state.phase = 'wrong';
      SFX.serveWrong();
      spawnBurst('wrong');
      screenWrong(c, before, after);
    }
  }

  function screenHappy(c) {
    const picks = shuffle(CHAT_OPTIONS.slice()).slice(0, 3);
    const body = `
      <div class="bi-scene">
        <canvas class="bi-scene-canvas" aria-hidden="true"></canvas>
        <div class="bi-awning" aria-hidden="true"></div>
        <div class="bi-scene-inner">
          <div class="bi-parchment">
            <div class="bi-react-grid">
              <div class="bi-react-face">${portraitOf(c, { variant: 'happy' })}</div>
              <div>
                <span class="bi-rank-ribbon">✓ Order Right ${state.streak >= 2 ? `· ★ ${state.streak} Streak` : ''}</span>
                <h2 class="section-title">Flynn slides it over. ${esc(c.name)} beams!</h2>
                <p class="about">“<b>${esc(state.order.drink)}</b> and <b>${esc(state.order.food)}</b> — spot on!”</p>
                ${state.friendGain ? `<p class="about" style="margin:4px 0 0"><b>+2% friendship</b> with ${esc(state.friendGain.name)} (${state.friendGain.before > 0 ? '+' : ''}${state.friendGain.before}% → ${state.friendGain.after > 0 ? '+' : ''}${state.friendGain.after}%)</p>` : ''}
                <p class="hand">Say something kind while you hand it across to earn a <b>$2 tip</b>:</p>
              </div>
            </div>
            <div class="bi-chat-choices" role="group" aria-label="Say something nice for a tip">
              ${picks.map((opt, idx) => `<button class="bi-chat-btn" type="button" data-nice="${idx}">
                <span class="bi-chat-line">${esc(opt.line)}</span>
                <span class="bi-chat-tag">${esc(opt.tag)}</span>
              </button>`).join('')}
            </div>
            <div class="btn-row">
              <button class="btn ghost" type="button" id="bi-plain">Just hand it over (no tip)</button>
            </div>
          </div>
        </div>
        <div class="bi-wood-ledge">
          <span>Order served warm!</span>
          <span class="bi-guitar-note">Tip jar gleaming on the counter…</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Order Right!', 'is-live', body, true);
    bindChrome();
    mountAmbienceCanvas();

    root.querySelectorAll('[data-nice]').forEach(b => b.addEventListener('click', () => {
      state.tips += 2;
      if (window.Orion && typeof Orion.addWallet === 'function') Orion.addWallet(2);
      SFX.tipCoin();
      spawnBurst('coin');
      screenTip(c, true);
    }));
    const plain = $('#bi-plain');
    if (plain) plain.addEventListener('click', () => screenTip(c, false));
  }

  function screenTip(c, tipped) {
    state.idx++;
    state.phase = 'tip';
    const body = `
      <div class="bi-scene">
        <canvas class="bi-scene-canvas" aria-hidden="true"></canvas>
        <div class="bi-awning" aria-hidden="true"></div>
        <div class="bi-scene-inner">
          <div class="bi-parchment">
            <div class="bi-react-grid">
              <div class="bi-react-face">${portraitOf(c, { variant: 'happy' })}</div>
              <div>
                <span class="bi-rank-ribbon">${tipped ? '🪙 +$2 Tip!' : '✓ Served'}</span>
                <h2 class="section-title">${tipped ? `${esc(c.name)} drops $2 into the tip jar!` : `${esc(c.name)} takes the tray.`}</h2>
                <p class="about">${tipped ? '“You’re so kind — keep the change! Best barista Flynn’s ever drafted.”' : 'The brass bell above the tavern door jingles for the next guest.'}</p>
                <div class="bi-meta-pills">
                  <span class="bi-meter-pill is-gold">Tip jar: $${state.tips}</span>
                  <span class="bi-meter-pill is-friend">${state.idx} of ${state.queue.length} served</span>
                  <span class="bi-meter-pill is-vio">Purse: $${getWallet()}</span>
                </div>
                <div class="btn-row" style="margin-top:14px">
                  <button class="btn primary" type="button" id="bi-next">${state.idx >= state.queue.length ? 'Finish the shift' : 'Next customer'} <kbd>Enter</kbd></button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="bi-wood-ledge">
          <span>${state.queue.length - state.idx} left in the evening rush</span>
          <span class="bi-guitar-note">Tip jar: $${state.tips}</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(tipped ? '+$2 Tip!' : 'Next Customer', 'is-live', body, true);
    bindChrome();
    mountAmbienceCanvas();
    if (tipped) triggerFloat('+$2 Tip!');
    const nextBtn = $('#bi-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', newCustomer);
      nextBtn.focus();
    }
  }

  function screenWrong(c, before, after) {
    state.idx++;
    const body = `
      <div class="bi-scene is-shake">
        <canvas class="bi-scene-canvas" aria-hidden="true"></canvas>
        <div class="bi-awning" aria-hidden="true"></div>
        <div class="bi-scene-inner">
          <div class="bi-parchment">
            <div class="bi-react-grid">
              <div class="bi-react-face">${portraitOf(c, { variant: 'calm' })}</div>
              <div>
                <span class="bi-rank-ribbon" style="background:#F9D3DD">✗ Order Mixed Up</span>
                <h2 class="section-title">${esc(c.name)} peeks at the tray and sighs.</h2>
                <p class="about">“Ah… this isn’t quite what I asked for.” <b>${esc(c.name)}'s friendship goes down 1%</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
              </div>
            </div>
            <div class="bi-compare">
              <div class="bi-comp-box is-want">
                <span class="bi-comp-k">They ordered</span>
                <span class="bi-comp-v">${esc(state.order.drink)} &amp; ${esc(state.order.food)}</span>
              </div>
              <div class="bi-comp-box is-got">
                <span class="bi-comp-k">You wrote down</span>
                <span class="bi-comp-v">${esc(state.pick.drink)} &amp; ${esc(state.pick.food)}</span>
              </div>
            </div>
            <div class="bi-meta-pills">
              <span class="bi-meter-pill is-warn">${esc(c.name)} friendship: ${after > 0 ? '+' : ''}${after}%</span>
              <span class="bi-meter-pill is-gold">Tip jar: $${state.tips}</span>
              <span class="bi-meter-pill is-friend">${state.idx} of ${state.queue.length} served</span>
            </div>
            <div class="btn-row" style="margin-top:14px">
              <button class="btn primary" type="button" id="bi-next">${state.idx >= state.queue.length ? 'Finish the shift' : 'Next customer'} <kbd>Enter</kbd></button>
            </div>
          </div>
        </div>
        <div class="bi-wood-ledge">
          <span>Flynn shakes his head gently: “Shake it off — next one!”</span>
          <span class="bi-guitar-note">${state.queue.length - state.idx} remaining</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Order Wrong · −1% Friendship', 'is-alert', body, true);
    bindChrome();
    mountAmbienceCanvas();
    const nextBtn = $('#bi-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', newCustomer);
      nextBtn.focus();
    }
  }

  /* ---------------- 4. end of 20 customers → Town Hall ---------------- */
  function shiftRank() {
    const total = state.queue.length || SHIFT_SIZE;
    const ratio = state.right / total;
    if (ratio === 1) return { badge: '★ Golden Espresso Crown', note: 'Every single order flawless!' };
    if (ratio >= 0.85) return { badge: '✦ Head Barista of Nowhere', note: 'Sharp memory through the whole rush.' };
    if (ratio >= 0.65) return { badge: '☕ Steady Tavern Hand', note: 'Solid shift behind the counter.' };
    return { badge: '🥐 Survived the Dinner Rush', note: 'Apron slightly floury, still standing!' };
  }

  function screenEnd() {
    clearTimer();
    SFX.fanfare();
    const rk = shiftRank();
    const total = state.queue.length || SHIFT_SIZE;
    const acc = Math.round((state.right / total) * 100);
    const body = `
      <div class="bi-parchment">
        <span class="bi-rank-ribbon">${esc(rk.badge)}</span>
        <h2 class="section-title">All ${total} customers served — the rush is over!</h2>
        <p class="about">Flynn wipes down the brass rail and looks at you as if you've grown an extra pair of hands. “Not bad,” he says, “for a first shift.” ${esc(rk.note)}</p>
        <div class="bi-results-stats">
          <div class="bi-res-stat"><b>${state.right}/${total}</b><span>Orders Right</span></div>
          <div class="bi-res-stat"><b>${acc}%</b><span>Accuracy</span></div>
          <div class="bi-res-stat"><b>${state.bestStreak || 0}</b><span>Best Streak</span></div>
          <div class="bi-res-stat"><b>$${state.tips}</b><span>Tips Earned</span></div>
        </div>
        <p class="about">Your shift wage is <b>$30</b>, paid out at the <b>Town Hall</b> — Orion will want his gossip first.</p>
        <div class="bi-meta-pills">
          <span class="bi-meter-pill is-gold">Purse right now: $${getWallet()}</span>
          <span class="bi-meter-pill is-friend">Shift pay waiting: +$30</span>
        </div>
        <div class="btn-row" style="margin-top:16px">
          <button class="btn primary" type="button" id="bi-hall">Go to the Town Hall — collect $30 ${arrowIcon()}</button>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Shift Complete!', 'is-live', body, false);
    bindChrome();
    $('#bi-hall').addEventListener('click', () => {
      stopCanvas();
      Orion.flow(root, {
        amount: 30,
        doneLabel: 'Back to the Bistro',
        onDone: screenPaid,
      });
    });
  }

  function screenPaid() {
    const before = getMeter('flynn', 'friendship');
    setMeter('flynn', 'friendship', before + 2);
    trackPlay('flynn');
    const after = getMeter('flynn', 'friendship');
    const total = state.queue.length || SHIFT_SIZE;

    const body = `
      <div class="bi-parchment">
        <div class="bi-react-grid">
          <div class="bi-react-face">${portraitOf(CHAR_BY_ID.flynn, { variant: 'happy' })}</div>
          <div>
            <span class="bi-rank-ribbon">✦ Flynn's Tavern · Paid</span>
            <h2 class="section-title">Flynn claps you on the shoulder.</h2>
            <p class="about">“Not bad at all,” Flynn says, untying his own apron. “Same time tomorrow? Only joking. Mostly.”</p>
            <p class="about"><b>+2% friendship with Flynn</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
            <div class="bi-meta-pills">
              <span class="bi-meter-pill is-gold">Purse: $${getWallet()}</span>
              <span class="bi-meter-pill is-friend">Flynn Friendship: ${after > 0 ? '+' : ''}${after}%</span>
              <span class="bi-meter-pill is-vio">Served: ${state.right}/${total} · Tips: $${state.tips}</span>
            </div>
            <div class="btn-row" style="margin-top:16px">
              <button class="btn primary" type="button" id="bi-again">Work another shift</button>
              <a class="btn ghost" href="character.html?id=flynn">Back to Flynn ${arrowIcon()}</a>
            </div>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Paid & Appreciated', 'is-live', body, false);
    bindChrome();
    $('#bi-again').addEventListener('click', newRound);
  }

  /* ---------------- intro ---------------- */
  function screenIntro() {
    clearTimer();
    const f = getMeter('flynn', 'friendship');
    const body = `
      <div class="bi-parchment">
        <div class="bi-intro-grid">
          <div>
            <span class="bi-rank-ribbon">☕ Flynn's Tavern · 20 Customers</span>
            <h2 class="section-title">Flynn needs a barista. Today. Now.</h2>
            <p class="about">The bistro is packed, Anthony's guitar is ringing out from the corner, and Flynn is juggling the stove, the espresso wand, and the whole town at once. “Be my barista for one rush?” he pleads. You tie on the apron.</p>
            <div class="bi-rule-cards">
              <div class="bi-rule-card"><b>1. 5-Second Ticket</b>Read each guest's drink &amp; dish before the slip vanishes.</div>
              <div class="bi-rule-card"><b>2. Write &amp; Serve</b>12 drinks &amp; 12 dishes on the pad. Wrong orders cost <b>−1% friendship</b>.</div>
              <div class="bi-rule-card"><b>3. Tips &amp; $30 Pay</b>Chat kindly for <b>+$2 tips</b>, then collect <b>$30</b> &amp; <b>+2% Flynn friendship</b>.</div>
            </div>
            <div class="btn-row">
              <button class="btn primary" type="button" id="bi-start">Tie on the apron ${arrowIcon()}</button>
            </div>
            <div class="bi-meta-pills">
              <span class="bi-meter-pill is-gold">Your purse: $${getWallet()}</span>
              <span class="bi-meter-pill is-friend">Flynn Friendship: ${f > 0 ? '+' : ''}${f}%</span>
              <span class="bi-meter-pill is-vio">12 Drinks · 12 Dishes</span>
            </div>
          </div>
          <div class="bi-flynn-hero">
            <div class="bi-flynn-frame">${portraitOf(CHAR_BY_ID.flynn, { variant: 'calm' })}</div>
            <p class="bi-quote">“Don't look at me like that. I've had worse days. Not many.”</p>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Ready for the Rush', '', body, false);
    bindChrome();
    $('#bi-start').addEventListener('click', newRound);
  }

  /* ---------------- keyboard shortcuts ---------------- */
  const DRINK_KEYS = Object.fromEntries(DRINKS.map(d => [DRINK_META[d].key.toLowerCase(), d]));
  const FOOD_KEYS = Object.fromEntries(FOODS.map(f => [FOOD_META[f].key.toLowerCase(), f]));

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();

    if (k === 'escape' && helpOpen) {
      helpOpen = false;
      const b = $('#bi-help-back');
      if (b) b.remove();
      return;
    }
    if (helpOpen) return;
    if (k === 'm') {
      const mBtn = $('#bi-mute-btn');
      if (mBtn) mBtn.click();
      return;
    }
    if (state.phase === 'order' && (k === ' ' || k === 'enter')) {
      e.preventDefault();
      const btn = $('#bi-ready-now');
      if (btn) btn.click();
      return;
    }
    if (state.phase === 'write') {
      const c = CHAR_BY_ID[state.queue[state.idx]];
      if (!c) return;
      if (DRINK_KEYS[k]) {
        e.preventDefault();
        state.pick.drink = DRINK_KEYS[k];
        SFX.pick(true);
        screenWrite(c);
        return;
      }
      if (FOOD_KEYS[k]) {
        e.preventDefault();
        state.pick.food = FOOD_KEYS[k];
        SFX.pick(false);
        screenWrite(c);
        return;
      }
      if (k === 'c') {
        state.pick = { drink: null, food: null };
        SFX.hideTicket();
        screenWrite(c);
        return;
      }
      if (k === 'enter' && state.pick.drink && state.pick.food) {
        e.preventDefault();
        serve(c);
        return;
      }
    }
    if ((state.phase === 'wrong' || $('#bi-next')) && k === 'enter') {
      const nxt = $('#bi-next');
      if (nxt) { e.preventDefault(); nxt.click(); }
    }
  });

  /* ---------------- saved progress (exact SAVE_KEY = 'bistro') ---------------- */
  const SAVE_KEY = 'bistro';
  const savedRun = App.gameLoad(SAVE_KEY);
  let resumed = false, resumeHow = '';
  if (savedRun && Array.isArray(savedRun.queue) && savedRun.queue.length) {
    Object.assign(state, savedRun, { notice: '', timer: null });
    if (state.queue.length > SHIFT_SIZE) state.queue = state.queue.slice(0, SHIFT_SIZE);
    if ((state.phase === 'order' || state.phase === 'write') && state.idx < state.queue.length && state.order) {
      resumed = true;
      resumeHow = state.phase;
    } else if (state.phase === 'order' || state.phase === 'write') {
      resumed = true;
      resumeHow = 'end';
    } else if (state.phase === 'wrong' || state.phase === 'tip') {
      resumed = true;
      resumeHow = state.idx < state.queue.length ? 'next' : 'end';
    } else if (state.phase === 'happy') {
      state.idx++;
      resumed = true;
      resumeHow = state.idx < state.queue.length ? 'next' : 'end';
    }
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed) {
    if (resumeHow === 'next') newCustomer();
    else if (resumeHow === 'end') screenEnd();
    else {
      const c = CHAR_BY_ID[state.queue[state.idx]];
      if (resumeHow === 'order') screenOrder(c);
      else screenWrite(c);
    }
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
