/* ============================================================
   ROSIE'S FLOWER SHOP — Flower Shop minigame (Ruth's sticker art)
   ------------------------------------------------------------
   Preserved site rules:
     - Sort the morning blooms, then take customer orders where
       the order is shown briefly and must be recreated exactly.
     - Visit Violette's Antique Shop to match the requested vase.
     - Deliver each bouquet to the right Nowhere address.
     - Town Hall payout via Orion.flow for $20.
     - Tell Rosie you're done: +3% Rosie friendship &
       App.trackPlay('rosie') (5-plays-per-day love bonus).
     - Mid-run save & resume via App.gameLoad / gameTrack /
       gameOver with SAVE_KEY = 'flower'.
   Upgrades:
     - All 16 flower WebP sprites + all 16 antique vase WebP sprites.
     - 3 customer orders per shift (4-5 stems per bouquet, +1 more
       flower than before), ~25% shorter order peek timer,
       look-alike decoy pairs on every bench, required vase match,
       and extra hate (+2% per wrong pick / wrong vase / wrong door)
       on that customer.
   ============================================================ */
(() => {
  const root = document.getElementById('fl-game');
  if (!root) return;

  const IMG_V = '205';
  const SAVE_KEY = 'flower';
  const SHIFT_ORDERS = 3;
  const SORT_TOTAL = 8;
  /* ~25% shorter than the previous 4.8s / 4.3s / 3.9s peek rhythm */
  /* Ruth: give enough time to read the whole request — was [3600, 3200, 2900] / 2200 */
  const PEEK_MS = [8000, 7000, 6000];
  const REMAKE_PEEK_MS = 4500;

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
  const miniPortraitOf = (c, cls = '') => (c && typeof safeApp.miniPortrait === 'function' ? safeApp.miniPortrait(c, cls) : portraitOf(c));
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);

  /* ---------------- 16 flowers (Ruth's sticker sheets A & B) ---------------- */
  const ALL_FLOWERS = [
    { id: 'wild-rose',      label: 'Wild Rose',      plural: 'wild roses',      petal: '#F3C7CE' },
    { id: 'pansy',          label: 'Pansy',          plural: 'pansies',         petal: '#B1A4E3' },
    { id: 'daisy',          label: 'Daisy',          plural: 'daisies',         petal: '#F9E69B' },
    { id: 'peony',          label: 'Peony',          plural: 'peonies',         petal: '#F4B8CA' },
    { id: 'tulip',          label: 'Tulip',          plural: 'tulips',          petal: '#F4AE9B' },
    { id: 'forget-me-not',  label: 'Forget-Me-Not',  plural: 'forget-me-nots',  petal: '#98BCEB' },
    { id: 'cherry-blossom', label: 'Cherry Blossom', plural: 'cherry blossoms', petal: '#F7C9D4' },
    { id: 'rose',           label: 'Rose',           plural: 'roses',           petal: '#EFC2CB' },
    { id: 'sunflower',      label: 'Sunflower',      plural: 'sunflowers',      petal: '#F4C444' },
    { id: 'lavender',       label: 'Lavender',       plural: 'lavenders',       petal: '#A58AD8' },
    { id: 'daffodil',       label: 'Daffodil',       plural: 'daffodils',       petal: '#F6DF78' },
    { id: 'lily',           label: 'Lily',           plural: 'lilies',          petal: '#F5E7DC' },
    { id: 'poppy',          label: 'Poppy',          plural: 'poppies',         petal: '#E8735B' },
    { id: 'orchid',         label: 'Orchid',         plural: 'orchids',         petal: '#E2B8DF' },
    { id: 'iris',           label: 'Iris',           plural: 'irises',          petal: '#9A83CF' },
    { id: 'hydrangea',      label: 'Hydrangea',      plural: 'hydrangeas',      petal: '#9BB8EA' },
  ];
  const byId = Object.fromEntries(ALL_FLOWERS.map(f => [f.id, f]));

  /* 8 look-alike decoy pairs covering all 16 flowers */
  const LOOKALIKE_PAIRS = [
    ['rose', 'wild-rose'],
    ['daffodil', 'tulip'],
    ['iris', 'lavender'],
    ['peony', 'cherry-blossom'],
    ['forget-me-not', 'hydrangea'],
    ['daisy', 'sunflower'],
    ['pansy', 'orchid'],
    ['poppy', 'lily'],
  ];

  const many = (id, n) => {
    const f = byId[id];
    if (!f) return id;
    return n > 1 ? f.plural : f.label.toLowerCase();
  };

  /* ---------------- 16 antique vases (Ruth's vase sheets 1-4) ---------------- */
  const VASES = [
    {
      id: 'greek-terracotta',
      short: 'Greek Terracotta',
      name: 'the Greek terracotta vase',
      note: 'Olive-branch amphora with twin handles',
    },
    {
      id: 'chinese-porcelain',
      short: 'Blue & White Porcelain',
      name: 'the Chinese blue-and-white porcelain vase',
      note: 'Cobalt peonies & songbirds on fine glaze',
    },
    {
      id: 'peacock',
      short: 'Green Peacock',
      name: 'the green peacock vase',
      note: 'Emerald feathers inlaid with gold leaf',
    },
    {
      id: 'geometric',
      short: 'Brown-Gold Geometric',
      name: 'the brown-gold geometric vase',
      note: 'Warm clay & star-tile mosaic',
    },
    {
      id: 'terracotta-tribal',
      short: 'Terracotta Tribal',
      name: 'the terracotta tribal vase',
      note: 'Chevron bands & diamond blossoms in warm clay',
    },
    {
      id: 'lavender-floral',
      short: 'Lavender Floral',
      name: 'the lavender floral vase',
      note: 'Violet filigree medallions on cool porcelain',
    },
    {
      id: 'sage-gold-leaf',
      short: 'Sage Gold Leaf',
      name: 'the sage gold-leaf vase',
      note: 'Fluted golden neck with sage botanical relief',
    },
    {
      id: 'pink-lily',
      short: 'Pink Lily',
      name: 'the pink lily vase',
      note: 'Ruffled blush rim with hand-painted lilies',
    },
    {
      id: 'greek-amphora',
      short: 'Greek Amphora',
      name: 'the weathered Greek amphora',
      note: 'Spiral-key terracotta jar with twin handles',
    },
    {
      id: 'art-deco',
      short: 'Art Deco',
      name: 'the Art Deco black-and-gold vase',
      note: 'Stepped brass handles & emerald enamel inlays',
    },
    {
      id: 'iridescent-glass',
      short: 'Iridescent Glass',
      name: 'the iridescent glass vase',
      note: 'Hand-blown rainbow glass with a ruffled lip',
    },
    {
      id: 'folk-art',
      short: 'Folk Art',
      name: 'the folk-art songbird vase',
      note: 'Painted meadow birds & blossoms with ear handles',
    },
    {
      id: 'dragon-porcelain',
      short: 'Dragon Porcelain',
      name: 'the blue dragon porcelain vase',
      note: 'Cobalt twin dragons & lotus blooms on white glaze',
    },
    {
      id: 'art-nouveau-iris',
      short: 'Art Nouveau Iris',
      name: 'the Art Nouveau iris vase',
      note: 'Flowing moss-green glaze with sculpted irises',
    },
    {
      id: 'red-cut-glass',
      short: 'Red Cut Glass',
      name: 'the ruby cut-glass vase',
      note: 'Faceted crimson crystal with gilded scrollwork',
    },
    {
      id: 'mosaic',
      short: 'Mosaic',
      name: 'the blue-and-gold mosaic vase',
      note: 'Tiled floral medallions with twin handles',
    },
  ];
  const vaseById = Object.fromEntries(VASES.map(v => [v.id, v]));
  const VASE_KEYS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];

  /* ---------------- real WebP sprite helpers ---------------- */
  const flowerSrc = (id) => `assets/flowers/${id}.webp?v=${IMG_V}`;
  const vaseSrc = (id) => `assets/vases/${id}.webp?v=${IMG_V}`;

  function flowerImg(id, altText) {
    const f = byId[id] || ALL_FLOWERS[0];
    const alt = altText !== undefined ? altText : f.label;
    return `<img class="fl-sprite" src="${flowerSrc(f.id)}" alt="${esc(alt)}" decoding="async" draggable="false">`;
  }

  function vaseImg(id, altText) {
    const v = vaseById[id] || VASES[0];
    const alt = altText !== undefined ? altText : v.short;
    return `<img class="fl-sprite" src="${vaseSrc(v.id)}" alt="${esc(alt)}" decoding="async" draggable="false">`;
  }

  /* Quietly preload all 32 sprites so the timed order peek renders instantly */
  (function preloadSprites() {
    ALL_FLOWERS.forEach(f => { const i = new Image(); i.src = flowerSrc(f.id); });
    VASES.forEach(v => { const i = new Image(); i.src = vaseSrc(v.id); });
  })();

  /* ---------------- WebAudio synthesized florist SFX ---------------- */
  const MUTE_KEY = 'town-of-nowhere-flower-mute-v1';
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
        const vol = opts.vol != null ? opts.vol : 0.09;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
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
        if (!muted) tone(659.25, 0.1, { type: 'sine', vol: 0.08 });
        return muted;
      },
      pick() { tone(587.33, 0.07, { type: 'triangle', endFreq: 740, vol: 0.075 }); },
      sortOk(n) {
        const base = 523.25 + Math.min(n, 12) * 28;
        tone(base, 0.11, { type: 'sine', vol: 0.09 });
        tone(base * 1.25, 0.14, { type: 'triangle', vol: 0.08, delay: 0.05 });
      },
      wrong() {
        tone(290, 0.14, { type: 'triangle', endFreq: 210, vol: 0.095 });
        tone(220, 0.18, { type: 'sawtooth', endFreq: 165, vol: 0.055, delay: 0.07 });
      },
      tick() { tone(720, 0.045, { type: 'sine', vol: 0.04 }); },
      wrap() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.2, { type: 'sine', vol: 0.085, delay: i * 0.055 }));
      },
      vaseChime() {
        tone(880, 0.16, { type: 'sine', vol: 0.08 });
        tone(1318.5, 0.22, { type: 'sine', vol: 0.06, delay: 0.06 });
      },
      deliverBell() {
        tone(1046.5, 0.14, { type: 'triangle', vol: 0.09, delay: 0 });
        tone(1318.5, 0.18, { type: 'triangle', vol: 0.09, delay: 0.11 });
      },
    };
  })();

  /* ---------------- 60fps sunlit drifting petals canvas ---------------- */
  let canvasRAF = null;
  let petals = [];
  let bursts = [];

  function stopCanvas() {
    if (canvasRAF) { cancelAnimationFrame(canvasRAF); canvasRAF = null; }
  }

  function spawnPetalBurst(col = '#F49CB8') {
    if (reducedMotion()) return;
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const spd = 1 + Math.random() * 2.5;
      bursts.push({
        x: 0.5, y: 0.5,
        vx: Math.cos(a) * spd * 0.004,
        vy: Math.sin(a) * spd * 0.005 - 0.004,
        r: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI,
        life: 1,
        col,
      });
    }
  }

  function mountGardenCanvas() {
    stopCanvas();
    const cv = $('.fl-scene-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    if (!petals.length) {
      const cols = ['#F9C2D3', '#FCE39E', '#D8C7F2', '#FFFDF8', '#B8E0B4'];
      for (let i = 0; i < 14; i++) {
        petals.push({
          x: Math.random(), y: Math.random(),
          r: 4 + Math.random() * 4,
          spd: 0.0005 + Math.random() * 0.0007,
          ph: Math.random() * Math.PI * 2,
          col: cols[i % cols.length],
        });
      }
    }

    function draw(now) {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);

      const t = reducedMotion() ? 0 : now * 0.001;
      petals.forEach(p => {
        if (!reducedMotion()) {
          p.y += p.spd;
          if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
        }
        const px = (p.x + Math.sin(t + p.ph) * 0.025) * w;
        const py = p.y * h;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 0.6 + p.ph);
        ctx.fillStyle = p.col;
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * dpr, p.r * 0.55 * dpr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx; b.y += b.vy; b.vy += 0.0003; b.life -= 0.024;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(b.x * w, b.y * h);
        ctx.rotate(b.rot + (1 - b.life) * 3);
        ctx.globalAlpha = clamp(b.life, 0, 1);
        ctx.fillStyle = b.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * dpr, b.r * 0.58 * dpr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!reducedMotion() || bursts.length > 0) {
        canvasRAF = requestAnimationFrame(draw);
      }
    }
    canvasRAF = requestAnimationFrame(draw);
  }

  /* ---------------- peek timer lifecycle ---------------- */
  let peekRAF = null;
  let peekDeadline = 0;
  let peekDuration = 0;
  let peekPausedRemaining = 0;

  function stopPeekTimer() {
    if (peekRAF) { cancelAnimationFrame(peekRAF); peekRAF = null; }
    peekDeadline = 0;
    peekPausedRemaining = 0;
  }

  function pausePeekTimer() {
    if (!peekRAF || !peekDeadline) return;
    peekPausedRemaining = Math.max(250, peekDeadline - performance.now());
    cancelAnimationFrame(peekRAF);
    peekRAF = null;
  }

  function resumePeekTimer() {
    if (state.phase !== 'peek' || !peekPausedRemaining) return;
    startPeekCountdown(peekPausedRemaining, peekDuration || peekPausedRemaining);
    peekPausedRemaining = 0;
  }

  function startPeekCountdown(ms, totalMs) {
    if (peekRAF) { cancelAnimationFrame(peekRAF); peekRAF = null; }
    peekDuration = totalMs || ms;
    peekDeadline = performance.now() + ms;
    let lastSec = Math.ceil(ms / 1000);

    function step(now) {
      if (state.phase !== 'peek') { stopPeekTimer(); return; }
      const rem = Math.max(0, peekDeadline - now);
      const frac = clamp(rem / peekDuration, 0, 1);
      const bar = $('#fl-timer-fill');
      const txt = $('#fl-timer-num');
      if (bar) bar.style.transform = `scaleX(${frac.toFixed(4)})`;
      if (txt) txt.textContent = `${(rem / 1000).toFixed(1)}s`;
      const sec = Math.ceil(rem / 1000);
      if (sec < lastSec && sec > 0) { lastSec = sec; SFX.tick(); }
      if (rem <= 0) {
        stopPeekTimer();
        state.phase = 'order';
        state.isRemakePeek = false;
        screenOrder();
        return;
      }
      peekRAF = requestAnimationFrame(step);
    }
    peekRAF = requestAnimationFrame(step);
  }

  /* ---------------- JSON-serializable game state ---------------- */
  const state = {
    version: 2,
    phase: 'intro',
    pairOrder: [],
    sortFlowers: [],
    vases: [],
    picked: null,
    baskets: {},
    sortSlips: 0,
    orderIdx: 0,
    shiftOrders: [],
    customer: null,
    benchFlowers: [],
    order: null,
    targetTotal: 4,
    targetVase: null,
    bouquet: [],
    vase: null,
    wrongVases: [],
    address: '',
    deliverOpts: [],
    wrongAddrs: [],
    isRemakePeek: false,
    lastMismatch: null,
    completedOrders: [],
    mistakes: 0,
    hateAdded: 0,
    notice: '',
  };

  let helpOpen = false;

  function customers() {
    return CHARACTERS.filter(c =>
      c.lives && SPOT_BY_ID[c.lives] &&
      c.id !== 'rosie' && c.id !== 'oliver' && c.id !== 'violette'
    );
  }

  function curShiftOrder() {
    return (state.shiftOrders && state.shiftOrders[state.orderIdx]) || null;
  }

  /* ---------------- shift generator (uses all 16 flowers & 16 vases) ---------------- */
  function buildShiftData() {
    const pairOrder = shuffle(LOOKALIKE_PAIRS.map(p => p.slice()));
    const custPool = shuffle(customers()).slice(0, SHIFT_ORDERS);
    const vasePool = shuffle(VASES.map(v => v.id)).slice(0, SHIFT_ORDERS);

    /* Ensure the 3 benches cover all 8 pairs (all 16 flowers) and pair look-alikes */
    const coreTricky = [
      ['rose', 'wild-rose'],
      ['daffodil', 'tulip'],
      ['iris', 'lavender'],
    ];
    const extraThird = pairOrder.find(p => !coreTricky.some(t => t[0] === p[0])) || pairOrder[0];
    const benchPairSets = [
      pairOrder.slice(0, 4),
      pairOrder.slice(4, 8),
      [...coreTricky, extraThird],
    ];

    /* Bouquet stem counts: 4 on order 1, 5 on order 2, 5 on order 3 (+1 flower per bouquet vs before) */
    const stemTargets = [4, 5, 5];

    const shiftOrders = custPool.map((c, idx) => {
      const pairs = benchPairSets[idx];
      /* Pick 1 flower from each of the 4 pairs -> every ordered bloom has its look-alike twin on the bench! */
      const chosen = pairs.map(pair => pair[rnd(2)]);
      const order = {};
      chosen.forEach(fid => { order[fid] = 1; });
      const targetTotal = stemTargets[idx];
      if (targetTotal > chosen.length) {
        const extraPick = chosen[rnd(chosen.length)];
        order[extraPick] += (targetTotal - chosen.length);
      }
      const benchFlowers = shuffle(pairs.flat());
      return {
        customer: { id: c.id, name: c.name, lives: c.lives },
        address: SPOT_BY_ID[c.lives].name,
        order,
        targetTotal,
        benchFlowers,
        vaseId: vasePool[idx],
        clean: true,
        hateDelta: 0,
      };
    });

    return { pairOrder, shiftOrders };
  }

  function loadOrderIntoState(idx, isRemake = false) {
    state.orderIdx = idx;
    const ord = state.shiftOrders[idx];
    state.customer = ord.customer;
    state.address = ord.address;
    state.order = Object.assign({}, ord.order);
    state.targetTotal = ord.targetTotal;
    state.benchFlowers = ord.benchFlowers.slice();
    state.targetVase = ord.vaseId;
    state.bouquet = [];
    state.vase = null;
    state.wrongVases = [];
    state.wrongAddrs = [];
    state.deliverOpts = [];
    state.lastMismatch = null;
    state.isRemakePeek = !!isRemake;
    state.notice = '';
  }

  function bouquetCount(k) { return state.bouquet.filter(x => x === k).length; }

  /* ---------------- reusable arrangement composite (real flowers in real vase) ---------------- */
  function arrangementHTML(stems, vaseId, compact = false) {
    const list = stems.slice(0, 6);
    if (compact) {
      return `
        <div class="fl-log-mini-arr" aria-hidden="true">
          <div class="fl-log-mini-flowers">
            ${list.map((f, i) => {
              const rot = list.length > 1 ? ((i / (list.length - 1)) - 0.5) * 34 : 0;
              return `<span style="transform:rotate(${rot.toFixed(1)}deg);display:inline-block">${flowerImg(f, '')}</span>`;
            }).join('')}
          </div>
          <div class="fl-log-mini-vase">${vaseImg(vaseId, '')}</div>
        </div>`;
    }
    return `
      <div class="fl-arrangement">
        <div class="fl-arr-flowers">
          ${list.map((f, i) => {
            const rot = list.length > 1 ? ((i / (list.length - 1)) - 0.5) * 42 : 0;
            return `<span class="fl-arr-stem" style="transform:rotate(${rot.toFixed(1)}deg)">${flowerImg(f, '')}</span>`;
          }).join('')}
        </div>
        <div class="fl-arr-vase">${vaseId ? vaseImg(vaseId, '') : '<span class="fl-stage-note">Pick a vase →</span>'}</div>
      </div>`;
  }

  /* ---------------- shell chrome: topbar + HUD + help ---------------- */
  function shellHTML(statusText, statusClass, bodyHTML, showHud = true) {
    const completed = (state.completedOrders || []).length;
    const stepLabels = {
      sort: 'Morning Sort',
      peek: `Order ${state.orderIdx + 1}/${SHIFT_ORDERS} · Peek`,
      order: `Order ${state.orderIdx + 1}/${SHIFT_ORDERS} · Bouquet`,
      wrong: `Order ${state.orderIdx + 1}/${SHIFT_ORDERS} · Remake`,
      vase: `Order ${state.orderIdx + 1}/${SHIFT_ORDERS} · Vase`,
      deliver: `Order ${state.orderIdx + 1}/${SHIFT_ORDERS} · Deliver`,
      delivered: `Order ${state.orderIdx + 1}/${SHIFT_ORDERS} · Done`,
    };
    const pipTotal = SHIFT_ORDERS + 1; /* sort + 3 orders */
    const pipNow = state.phase === 'sort' ? 0 : Math.min(SHIFT_ORDERS, completed + (state.phase === 'delivered' ? 0 : 1));

    const hud = showHud ? `
      <div class="fl-hud" aria-label="Flower shop shift progress">
        <div class="fl-hud-tile">
          <span class="fl-hud-label">Shift Step</span>
          <span class="fl-hud-val">${esc(stepLabels[state.phase] || 'Working')}</span>
          <div class="fl-pips" aria-hidden="true">
            ${Array.from({ length: pipTotal }, (_, i) => {
              const cls = i < pipNow ? 'is-done' : (i === pipNow ? 'is-now' : '');
              return `<span class="fl-pip ${cls}"></span>`;
            }).join('')}
          </div>
        </div>
        <div class="fl-hud-tile">
          <span class="fl-hud-label">Orders Done</span>
          <span class="fl-hud-val">${completed} / ${SHIFT_ORDERS}</span>
          <span class="fl-hud-sub">${state.phase === 'sort' ? `${SORT_TOTAL - (state.vases || []).reduce((n, v) => n + (v ? v.length : 0), 0)}/${SORT_TOTAL} sorted` : `${state.targetTotal} blooms + vase`}</span>
        </div>
        <div class="fl-hud-tile">
          <span class="fl-hud-label">Customer</span>
          <span class="fl-hud-val">${state.customer ? esc(state.customer.name) : 'Morning bench'}</span>
          <span class="fl-hud-sub">${state.hateAdded > 0 ? `+${state.hateAdded}% hate this shift` : 'No wrong picks yet'}</span>
        </div>
        <div class="fl-hud-tile">
          <span class="fl-hud-label">Your Purse</span>
          <span class="fl-hud-val">$${getWallet()}</span>
          <span class="fl-hud-sub">+$20 &amp; +3% Rosie</span>
        </div>
      </div>` : '';

    return `
      <div class="fl-shell">
        <div class="fl-topbar">
          <span class="fl-status-pill ${statusClass}"><span class="fl-status-dot" aria-hidden="true"></span>${esc(statusText)}</span>
          <div class="fl-tools">
            <button class="fl-tool-btn" type="button" id="fl-help-btn" aria-haspopup="dialog">? How to play</button>
            <button class="fl-tool-btn" type="button" id="fl-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="${SFX.isMuted() ? 'Unmute sound effects' : 'Mute sound effects'}">${SFX.isMuted() ? '🔇 Muted' : '🔊 Sound'}</button>
          </div>
        </div>
        ${hud}
        ${bodyHTML}
      </div>
      ${helpOpen ? helpModalHTML() : ''}`;
  }

  function helpModalHTML() {
    return `
      <div class="fl-help-back" id="fl-help-back" role="dialog" aria-modal="true" aria-labelledby="fl-help-title">
        <div class="fl-help-box">
          <button class="fl-close-btn" type="button" id="fl-help-close" aria-label="Close help">✕</button>
          <h2 id="fl-help-title" class="section-title">How to play · Rosie's Flower Shop</h2>
          <ol class="fl-help-list">
            <li><b>Morning sort (look-alike pairs):</b> Sort the ${SORT_TOTAL} tangled blooms into their 4 baskets — watch closely for twin blooms like <b>Rose vs Wild Rose</b> or <b>Iris vs Lavender</b>.</li>
            <li><b>3 customer orders per shift &amp; quick peek:</b> Each customer flashes their full order for only <b>2.9–3.6 seconds</b> (~25% shorter than before!) — memorize their <b>4–5 flowers</b>, their requested <b>antique vase</b>, and their <b>home address</b> before the ticket hides.</li>
            <li><b>Recreate it exactly with look-alike decoys:</b> All 16 flower varieties cycle across the counter, and every requested flower sits beside its look-alike decoy (e.g. <i>Rose / Wild Rose</i>, <i>Daffodil / Tulip</i>, <i>Iris / Lavender</i>, <i>Peony / Cherry Blossom</i>). Tap stems in the bouquet to take them back before wrapping.</li>
            <li><b>Match the antique vase:</b> At Violette's Antique Shop, pick the <b>exact vase</b> out of all <b>16 antique vases</b> that the customer asked for.</li>
            <li><b>Mistakes are forgiven if you fix them:</b> Each mismatched flower, wrong vase or wrong door adds <b>+2% hate</b> with that customer — but finish the order right (remake it) and that hate is taken back. A first-try clean order earns <b>+2% friendship</b> with that customer!</li>
            <li><b>Get paid &amp; boost Rosie:</b> Finish all 3 deliveries, collect <b>$20</b> from Orion at the Town Hall, and return to Rosie for <b>+3% friendship</b> (5 plays in a day earns +2% love!).</li>
          </ol>
          <div class="fl-kbd-row">
            <span class="fl-kbd-pill">Sort: 1–3 pot · Q/W/E/R basket</span>
            <span class="fl-kbd-pill">Peek: Space / Enter skip</span>
            <span class="fl-kbd-pill">Bouquet: 1–8 add · Backspace undo</span>
            <span class="fl-kbd-pill">Vase: 1–4/Q–R/A–F/Z–V or Arrows · Enter</span>
            <span class="fl-kbd-pill">Door: 1–4</span>
            <span class="fl-kbd-pill">M : Mute</span>
          </div>
        </div>
      </div>`;
  }

  function closeHelp() {
    helpOpen = false;
    const back = $('#fl-help-back');
    if (back) back.remove();
    resumePeekTimer();
  }

  function bindChrome() {
    const muteBtn = $('#fl-mute-btn');
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = SFX.toggleMute();
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', m ? 'Unmute sound effects' : 'Mute sound effects');
      muteBtn.textContent = m ? '🔇 Muted' : '🔊 Sound';
    });
    const helpBtn = $('#fl-help-btn');
    if (helpBtn) helpBtn.addEventListener('click', () => {
      pausePeekTimer();
      helpOpen = true;
      renderHelpOverlay();
    });
    bindHelpEvents();
  }

  function renderHelpOverlay() {
    const old = $('#fl-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    root.insertAdjacentHTML('beforeend', helpModalHTML());
    bindHelpEvents();
    const close = $('#fl-help-close');
    if (close) close.focus();
  }

  function bindHelpEvents() {
    const back = $('#fl-help-back');
    const close = $('#fl-help-close');
    if (close) close.addEventListener('click', closeHelp);
    if (back) back.addEventListener('click', (e) => { if (e.target === back) closeHelp(); });
  }

  /* ---------------- start a brand new shift ---------------- */
  function newRound() {
    stopPeekTimer();
    const { pairOrder, shiftOrders } = buildShiftData();
    const sortFlowers = [...pairOrder[0], ...pairOrder[1]];
    const pool = shuffle([...sortFlowers, ...sortFlowers]);

    state.version = 2;
    state.pairOrder = pairOrder;
    state.sortFlowers = sortFlowers;
    state.vases = [pool.slice(0, 3), pool.slice(3, 6), pool.slice(6, 8)];
    state.baskets = Object.fromEntries(sortFlowers.map(id => [id, []]));
    state.picked = null;
    state.sortSlips = 0;
    state.shiftOrders = shiftOrders;
    state.orderIdx = 0;
    state.customer = null;
    state.benchFlowers = [];
    state.order = null;
    state.targetTotal = 4;
    state.targetVase = null;
    state.bouquet = [];
    state.vase = null;
    state.wrongVases = [];
    state.address = '';
    state.deliverOpts = [];
    state.wrongAddrs = [];
    state.isRemakePeek = false;
    state.lastMismatch = null;
    state.completedOrders = [];
    state.mistakes = 0;
    state.hateAdded = 0;
    state.notice = '';
    state.phase = 'sort';
    screenSort();
  }

  /* ---------------- STEP 1: MORNING SORT (8 blooms, 2 look-alike pairs) ---------------- */
  function trySortToBasket(vaseIdx, flowerIdx, basketId) {
    const pot = state.vases[vaseIdx];
    if (!pot || !pot[flowerIdx]) return;
    const f = pot[flowerIdx];
    if (f === basketId) {
      pot.splice(flowerIdx, 1);
      state.baskets[f] = state.baskets[f] || [];
      state.baskets[f].push(f);
      state.picked = null;
      state.notice = '';
      const sortedNow = SORT_TOTAL - state.vases.reduce((n, v) => n + v.length, 0);
      SFX.sortOk(sortedNow);
      spawnPetalBurst(byId[f] ? byId[f].petal : '#F49CB8');
      screenSort();
    } else {
      state.sortSlips += 1;
      state.notice = `Look closer — that's a ${byId[f].label}, not a ${byId[basketId].label}!`;
      SFX.wrong();
      const msg = $('#fl-msg');
      if (msg) msg.textContent = state.notice;
      const bEl = root.querySelector(`[data-b="${basketId}"]`);
      if (bEl) { bEl.classList.add('is-shake'); setTimeout(() => bEl.classList.remove('is-shake'), 360); }
    }
  }

  function screenSort() {
    stopPeekTimer();
    const flowers = state.sortFlowers.map(id => byId[id] || ALL_FLOWERS[0]);
    const left = state.vases.reduce((n, v) => n + v.length, 0);
    const bKeys = ['Q', 'W', 'E', 'R'];

    const body = `
      <div class="fl-scene">
        <canvas class="fl-scene-canvas" aria-hidden="true"></canvas>
        <div class="fl-awning" aria-hidden="true"></div>
        <div class="fl-scene-inner">
          <div class="fl-stage-head">
            <div class="fl-stage-host">
              ${miniPortraitOf(CHAR_BY_ID.rosie)}
              <div>
                <h2 class="fl-stage-title">Morning Sort (${SORT_TOTAL - left} / ${SORT_TOTAL})</h2>
                <span class="fl-stage-note">Watch the look-alike pairs — tap or drag each bloom into its basket</span>
              </div>
            </div>
          </div>

          <div class="fl-vases-row" aria-label="Mixed flower pots">
            ${state.vases.map((v, vi) => `
              <div class="fl-mess-pot">
                <div class="fl-pot-stems">
                  ${v.length ? v.map((f, fi) => {
                    const isPicked = state.picked && state.picked.vase === vi && state.picked.fi === fi;
                    return `<button class="fl-stem-btn ${isPicked ? 'is-picked' : ''}" type="button" draggable="true" data-v="${vi}" data-f="${fi}" aria-label="${esc(byId[f].label)} in pot ${vi + 1}" aria-pressed="${isPicked}">${flowerImg(f, '')}</button>`;
                  }).join('') : '<span class="fl-stage-note">Empty!</span>'}
                </div>
                <div class="fl-pot-clay">Pot ${vi + 1}</div>
              </div>`).join('')}
          </div>

          <div class="fl-baskets-row" aria-label="Sorting baskets">
            ${flowers.map((fl, i) => {
              const cnt = (state.baskets[fl.id] || []).length;
              return `<button class="fl-basket-btn ${cnt === 2 ? 'is-done' : ''}" type="button" data-b="${fl.id}" aria-label="${esc(fl.label)} basket (${cnt} of 2)">
                <kbd>${bKeys[i]}</kbd>
                <span class="fl-basket-ico">${flowerImg(fl.id, '')}</span>
                <span class="fl-basket-name">${esc(fl.label)}</span>
                <span class="fl-basket-count">${cnt} / 2</span>
              </button>`;
            }).join('')}
          </div>

          <p class="fl-msg" id="fl-msg">${esc(state.notice)}</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="fl-to-order" ${left === 0 ? '' : 'disabled'}>Open the shop — greet customer 1 of ${SHIFT_ORDERS} <kbd>Enter</kbd></button>
          </div>
        </div>
        <div class="fl-bench-ledge">
          <span class="fl-ledge-host">${miniPortraitOf(CHAR_BY_ID.rosie)} Rosie's Greenhouse Bench</span>
          <span>🐇 Sunny is sniffing the petals…</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Morning Sort · Look-Alike Pairs', 'is-live', body, true);
    bindChrome();
    mountGardenCanvas();

    root.querySelectorAll('.fl-stem-btn').forEach(b => {
      b.addEventListener('click', () => {
        state.picked = { vase: parseInt(b.dataset.v, 10), fi: parseInt(b.dataset.f, 10) };
        state.notice = '';
        SFX.pick();
        screenSort();
      });
      b.addEventListener('dragstart', (ev) => {
        state.picked = { vase: parseInt(b.dataset.v, 10), fi: parseInt(b.dataset.f, 10) };
        if (ev.dataTransfer) ev.dataTransfer.setData('text/plain', `${b.dataset.v}:${b.dataset.f}`);
      });
    });

    root.querySelectorAll('.fl-basket-btn').forEach(b => {
      b.addEventListener('click', () => {
        if (!state.picked) {
          state.notice = 'Tap a flower in one of the pots first!';
          const msg = $('#fl-msg');
          if (msg) msg.textContent = state.notice;
          return;
        }
        trySortToBasket(state.picked.vase, state.picked.fi, b.dataset.b);
      });
      b.addEventListener('dragover', (ev) => { ev.preventDefault(); b.classList.add('is-drop-ready'); });
      b.addEventListener('dragleave', () => b.classList.remove('is-drop-ready'));
      b.addEventListener('drop', (ev) => {
        ev.preventDefault();
        b.classList.remove('is-drop-ready');
        const raw = ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : '';
        const parts = raw.split(':');
        const vi = parts.length === 2 ? parseInt(parts[0], 10) : (state.picked ? state.picked.vase : -1);
        const fi = parts.length === 2 ? parseInt(parts[1], 10) : (state.picked ? state.picked.fi : -1);
        if (vi >= 0 && fi >= 0) trySortToBasket(vi, fi, b.dataset.b);
      });
    });

    const next = $('#fl-to-order');
    if (next) next.addEventListener('click', () => {
      SFX.wrap();
      loadOrderIntoState(0, false);
      state.phase = 'peek';
      screenPeek();
    });
  }

  /* ---------------- STEP 2A: TIMED ORDER PEEK (generous — enough time to read the request) ---------------- */
  function screenPeek() {
    stopPeekTimer();
    const cObj = CHAR_BY_ID[state.customer.id] || state.customer;
    const reqVase = vaseById[state.targetVase] || VASES[0];
    const entries = Object.entries(state.order || {}).filter(([, qty]) => qty > 0);
    const ms = state.isRemakePeek ? REMAKE_PEEK_MS : (PEEK_MS[state.orderIdx] || 2900);

    const body = `
      <div class="fl-scene">
        <canvas class="fl-scene-canvas" aria-hidden="true"></canvas>
        <div class="fl-awning" aria-hidden="true"></div>
        <div class="fl-scene-inner">
          <div class="fl-peek-card">
            <div class="fl-peek-head">
              <div class="fl-cust-portrait">${portraitOf(cObj, { variant: 'happy' })}</div>
              <div>
                <span class="fl-ribbon" style="background:${state.isRemakePeek ? '#F9D3DD' : '#FBE6A2'}">${state.isRemakePeek ? 'Quick Remake Flash' : `Order ${state.orderIdx + 1} of ${SHIFT_ORDERS} · Memorize!`}</span>
                <h2 class="fl-stage-title">${esc(state.customer.name)} wants ${state.targetTotal} blooms &amp; a matching vase</h2>
              </div>
            </div>

            <div class="fl-timer-wrap">
              <div class="fl-timer-meta">
                <span class="fl-timer-label">Memorize the blooms, vase &amp; door before the ticket hides!</span>
              </div>
              <div class="fl-timer-row"><span id="fl-timer-num">${(ms / 1000).toFixed(1)}s</span></div>
              <div class="fl-timer-track"><div class="fl-timer-fill" id="fl-timer-fill"></div></div>
            </div>

            <div class="fl-peek-grid">
              <div class="fl-peek-box">
                <span class="fl-peek-label">Exact Bouquet (${state.targetTotal} stems)</span>
                <div class="fl-peek-flowers">
                  ${entries.map(([fid, qty]) => {
                    const fl = byId[fid] || ALL_FLOWERS[0];
                    return `<div class="fl-peek-chip">
                      ${flowerImg(fl.id)}
                      <span class="fl-peek-qty">${qty}×</span>
                      <span class="fl-peek-fname">${esc(fl.label)}</span>
                    </div>`;
                  }).join('')}
                </div>
              </div>

              <div class="fl-peek-box fl-peek-vase">
                <span class="fl-peek-label">Requested Vase</span>
                ${vaseImg(reqVase.id)}
                <span class="fl-peek-fname"><b>${esc(reqVase.short)}</b></span>
              </div>
            </div>

            <div class="fl-peek-addr">Deliver to: <b>${esc(state.address)}</b></div>

            <div class="btn-row" style="margin-top:12px">
              <button class="btn primary" type="button" id="fl-peek-skip">Got it — build now <kbd>Enter</kbd></button>
            </div>
          </div>
        </div>
        <div class="fl-bench-ledge">
          <span class="fl-ledge-host">${miniPortraitOf(CHAR_BY_ID.rosie)} Rosie's Counter</span>
          <span>Watch out for look-alike decoys on the bench!</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Order ${state.orderIdx + 1} of ${SHIFT_ORDERS} · Memorize`, 'is-peek', body, true);
    bindChrome();
    mountGardenCanvas();

    const skip = $('#fl-peek-skip');
    if (skip) skip.addEventListener('click', () => {
      stopPeekTimer();
      SFX.pick();
      state.phase = 'order';
      state.isRemakePeek = false;
      screenOrder();
    });

    if (!helpOpen) startPeekCountdown(ms, ms);
    else peekPausedRemaining = ms;
  }

  /* ---------------- STEP 2B: BUILD BOUQUET FROM MEMORY (8 PILES + DECOYS) ---------------- */
  function countMismatches() {
    const keys = new Set([...Object.keys(state.order || {}), ...state.bouquet]);
    let diff = 0;
    keys.forEach(k => {
      const want = (state.order && state.order[k]) || 0;
      const have = bouquetCount(k);
      diff += Math.abs(have - want);
    });
    return Math.ceil(diff / 2);
  }

  function screenOrder() {
    stopPeekTimer();
    const cObj = CHAR_BY_ID[state.customer.id] || state.customer;
    const totalBq = state.bouquet.length;
    const ready = totalBq === state.targetTotal;
    const benchObjs = (state.benchFlowers || []).map(id => byId[id] || ALL_FLOWERS[0]);

    const body = `
      <div class="fl-scene">
        <canvas class="fl-scene-canvas" aria-hidden="true"></canvas>
        <div class="fl-awning" aria-hidden="true"></div>
        <div class="fl-scene-inner">
          <div class="fl-order-grid">
            <div class="fl-ticket-box">
              <div class="fl-ticket-top">
                <div class="fl-cust-mini">${portraitOf(cObj, { variant: 'calm' })}</div>
                <div>
                  <span class="fl-ribbon" style="margin-bottom:2px">Order ${state.orderIdx + 1} of ${SHIFT_ORDERS}</span>
                  <h2 class="fl-stage-title">${esc(state.customer.name)}'s Bouquet</h2>
                </div>
              </div>
              <div class="fl-hidden-note">
                Ticket folded away! Recreate all <b>${state.targetTotal} stems</b> from memory — look-alike twins are mixed into the 8 piles below. Wrong picks add <b>+2% hate each</b> with ${esc(state.customer.name)} — fix them on the remake and the hate is taken back; first try clean gives <b>+2% friendship</b>!
              </div>
              <p class="fl-stage-note" style="margin:8px 0 0">Stems placed: <b>${totalBq} / ${state.targetTotal}</b> · Tap any stem in the wrap to remove it.</p>
            </div>

            <div class="fl-bouquet-preview" aria-label="Bouquet being assembled">
              <div class="fl-bouquet-fan">
                ${totalBq ? state.bouquet.map((f, i) => {
                  const spread = totalBq > 1 ? ((i / (totalBq - 1)) - 0.5) * 48 : 0;
                  return `<button class="fl-bq-stem" type="button" data-rem="${i}" style="transform:rotate(${spread.toFixed(1)}deg)" title="Tap to remove ${esc(byId[f].label)}" aria-label="Remove ${esc(byId[f].label)} from bouquet">${flowerImg(f, '')}</button>`;
                }).join('') : '<span class="fl-stage-note" style="padding-bottom:22px">Tap flower piles below to add stems</span>'}
              </div>
              <div class="fl-kraft-cone" aria-hidden="true"></div>
              <span class="fl-ribbon-bow">${ready ? '★ Ready to wrap!' : `${totalBq} / ${state.targetTotal} stems`}</span>
            </div>
          </div>

          <div class="fl-piles-grid" aria-label="Flower piles on counter (including look-alike decoys)">
            ${benchObjs.map((fl, i) => {
              const cnt = bouquetCount(fl.id);
              return `<button class="fl-pile-btn ${cnt > 0 ? 'is-in-bq' : ''}" type="button" data-add="${fl.id}" ${totalBq >= state.targetTotal ? 'disabled' : ''}>
                <kbd>${i + 1}</kbd>
                <span class="fl-pile-ico">${flowerImg(fl.id, '')}</span>
                <span class="fl-pile-text">
                  <span class="fl-pile-name">${esc(fl.label)}</span>
                  <span class="fl-pile-badge">${cnt > 0 ? `${cnt} in wrap` : '+ Add stem'}</span>
                </span>
              </button>`;
            }).join('')}
          </div>

          <p class="fl-msg" id="fl-msg">${esc(state.notice)}</p>
          <div class="btn-row">
            <button class="btn ghost" type="button" id="fl-clear" ${totalBq ? '' : 'disabled'}>Clear bouquet</button>
            <button class="btn primary" type="button" id="fl-wrap" ${ready ? '' : 'disabled'}>Wrap &amp; check bouquet <kbd>Enter</kbd></button>
          </div>
        </div>
        <div class="fl-bench-ledge">
          <span class="fl-ledge-host">${miniPortraitOf(CHAR_BY_ID.rosie)} Wrapping Station</span>
          <span>For ${esc(state.customer.name)} · ${totalBq}/${state.targetTotal} stems</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Order ${state.orderIdx + 1} · Build Bouquet`, 'is-live', body, true);
    bindChrome();
    mountGardenCanvas();

    root.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
      if (state.bouquet.length >= state.targetTotal) return;
      const k = b.dataset.add;
      state.bouquet.push(k);
      state.notice = '';
      SFX.pick();
      spawnPetalBurst(byId[k] ? byId[k].petal : '#F49CB8');
      screenOrder();
    }));

    root.querySelectorAll('[data-rem]').forEach(b => b.addEventListener('click', () => {
      const idx = parseInt(b.dataset.rem, 10);
      if (idx >= 0 && idx < state.bouquet.length) {
        state.bouquet.splice(idx, 1);
        state.notice = '';
        SFX.pick();
        screenOrder();
      }
    }));

    $('#fl-clear').addEventListener('click', () => {
      state.bouquet = [];
      state.notice = '';
      SFX.pick();
      screenOrder();
    });

    const wrap = $('#fl-wrap');
    if (wrap) wrap.addEventListener('click', () => {
      if (state.bouquet.length !== state.targetTotal) return;
      const bad = countMismatches();
      if (bad === 0) {
        SFX.wrap();
        spawnPetalBurst('#9FD99A');
        state.notice = '';
        state.phase = 'vase';
        screenVase();
      } else {
        const pen = bad * 2;
        const beforeH = getMeter(state.customer.id, 'hate');
        setMeter(state.customer.id, 'hate', beforeH + pen);
        const afterH = getMeter(state.customer.id, 'hate');
        state.mistakes += bad;
        state.hateAdded += pen;
        const ord = curShiftOrder();
        if (ord) { ord.clean = false; ord.hateDelta += pen; }
        state.lastMismatch = {
          bad,
          pen,
          beforeH,
          afterH,
          picked: state.bouquet.slice(),
        };
        SFX.wrong();
        state.phase = 'wrong';
        screenWrong();
      }
    });
  }

  /* ---------------- STEP 2C: WRONG BOUQUET FEEDBACK & REMAKE ---------------- */
  function screenWrong() {
    stopPeekTimer();
    const cObj = CHAR_BY_ID[state.customer.id] || state.customer;
    const mm = state.lastMismatch || { bad: 1, pen: 2, beforeH: 0, afterH: 2, picked: state.bouquet.slice() };
    const pickedCounts = {};
    (mm.picked || []).forEach(id => { pickedCounts[id] = (pickedCounts[id] || 0) + 1; });

    const body = `
      <div class="fl-parchment">
        <div class="fl-react-grid">
          <div class="fl-react-face">${portraitOf(cObj, { variant: 'calm' })}</div>
          <div>
            <span class="fl-ribbon" style="background:#F9D3DD">✗ Not Quite Right · +${mm.pen}% Hate (taken back if you remake it right)</span>
            <h2 class="section-title">${esc(state.customer.name)} spots ${mm.bad === 1 ? 'a wrong bloom' : `${mm.bad} wrong blooms`}!</h2>
            <p class="about">Those look-alike petals can be tricky! ${esc(state.customer.name)}'s hate rises by <b>+${mm.pen}%</b> (${mm.beforeH > 0 ? '+' : ''}${mm.beforeH}% → ${mm.afterH > 0 ? '+' : ''}${mm.afterH}%) — but if you <b>remake it right</b>, that hate is taken back.</p>
            <div class="fl-diff-row" aria-label="What you wrapped">
              ${Object.entries(pickedCounts).map(([fid, have]) => {
                const want = (state.order && state.order[fid]) || 0;
                const ok = have <= want && want > 0;
                const fl = byId[fid] || ALL_FLOWERS[0];
                return `<span class="fl-diff-chip ${ok ? 'is-ok' : 'is-bad'}">${flowerImg(fl.id, '')} ${have}× ${esc(fl.label)} ${ok ? '✓' : '✗'}</span>`;
              }).join('')}
            </div>
            <p class="about" style="margin-top:6px">Take a quick <b>${(REMAKE_PEEK_MS / 1000).toFixed(1)}s peek</b> at the order ticket and wrap it fresh.</p>
            <div class="btn-row" style="margin-top:12px">
              <button class="btn primary" type="button" id="fl-remake-peek">Re-peek ticket &amp; remake <kbd>Enter</kbd></button>
            </div>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Order ${state.orderIdx + 1} · Remake Required`, 'is-warn', body, true);
    bindChrome();

    $('#fl-remake-peek').addEventListener('click', () => {
      SFX.pick();
      state.bouquet = [];
      state.isRemakePeek = true;
      state.phase = 'peek';
      screenPeek();
    });
  }

  /* ---------------- STEP 3: VIOLETTE'S ANTIQUE SHOP (REQUIRED VASE MATCH) ---------------- */
  function screenVase() {
    stopPeekTimer();
    const selVase = state.vase ? vaseById[state.vase] : null;
    const cObj = CHAR_BY_ID[state.customer.id] || state.customer;
    const wrongSet = new Set(state.wrongVases || []);

    const body = `
      <div class="fl-scene is-antique">
        <canvas class="fl-scene-canvas" aria-hidden="true"></canvas>
        <div class="fl-awning" aria-hidden="true"></div>
        <div class="fl-scene-inner">
          <div class="fl-stage-head">
            <div class="fl-stage-host">
              <div class="fl-cust-mini">${portraitOf(CHAR_BY_ID.violette, { variant: 'calm' })}</div>
              <div>
                <h2 class="fl-stage-title">Violette's Antique Shop · Match the Vase</h2>
                <span class="fl-stage-note" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
                  ${miniPortraitOf(cObj)} Which vase did <b>${esc(state.customer.name)}</b> ask for? (Wrong vase = +2% hate, taken back if you finish the order right)
                </span>
              </div>
            </div>
          </div>

          <div class="fl-antique-grid">
            <div class="fl-vase-stage" aria-label="Bouquet in selected vase preview">
              ${arrangementHTML(state.bouquet, state.vase, false)}
              <p class="fl-stage-note" style="margin:6px 0 0">${selVase ? `<b>${esc(selVase.short)}</b><br>${esc(selVase.note)}` : 'Tap a vase to try the bouquet in it.'}</p>
            </div>

            <div class="fl-vase-grid" role="group" aria-label="16 Antique vases">
              ${VASES.map((v, i) => {
                const isWrong = wrongSet.has(v.id);
                const isOn = state.vase === v.id && !isWrong;
                return `<button class="fl-vase-card ${isOn ? 'is-on' : ''} ${isWrong ? 'is-wrong' : ''}" type="button" data-vase="${v.id}" aria-pressed="${isOn}" ${isWrong ? 'disabled' : ''}>
                  <kbd>${VASE_KEYS[i] || ''}</kbd>
                  ${vaseImg(v.id, '')}
                  <span>${esc(v.short)}${isWrong ? ' ✗' : ''}</span>
                </button>`;
              }).join('')}
            </div>
          </div>

          <p class="fl-msg" id="fl-msg">${esc(state.notice)}</p>
          <div class="btn-row" style="margin-top:8px">
            <button class="btn primary" type="button" id="fl-take-vase" ${state.vase && !wrongSet.has(state.vase) ? '' : 'disabled'}>${selVase && !wrongSet.has(selVase.id) ? `Confirm ${esc(selVase.short)}` : 'Confirm this vase'} <kbd>Enter</kbd></button>
          </div>
        </div>
        <div class="fl-bench-ledge">
          <span class="fl-ledge-host">${miniPortraitOf(CHAR_BY_ID.violette)} Violette's Antique Shop · ${VASES.length} Heirlooms</span>
          <span>“Don't touch the cursed shelf — just the vase they asked for.”</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Order ${state.orderIdx + 1} · Match the Vase`, 'is-antique', body, true);
    bindChrome();
    mountGardenCanvas();

    root.querySelectorAll('.fl-vase-card').forEach(b => b.addEventListener('click', () => {
      if (b.disabled) return;
      state.vase = b.dataset.vase;
      state.notice = '';
      SFX.vaseChime();
      spawnPetalBurst('#D8C7F2');
      screenVase();
    }));

    const go = $('#fl-take-vase');
    if (go) go.addEventListener('click', () => {
      if (!state.vase) return;
      if (state.vase !== state.targetVase) {
        const beforeH = getMeter(state.customer.id, 'hate');
        setMeter(state.customer.id, 'hate', beforeH + 2);
        const afterH = getMeter(state.customer.id, 'hate');
        state.mistakes += 1;
        state.hateAdded += 2;
        const ord = curShiftOrder();
        if (ord) { ord.clean = false; ord.hateDelta += 2; }
        if (!state.wrongVases.includes(state.vase)) state.wrongVases.push(state.vase);
        const pickedName = (vaseById[state.vase] || VASES[0]).short;
        state.vase = null;
        state.notice = `Violette tilts her head — ${state.customer.name} didn't ask for ${pickedName}! +2% hate with ${state.customer.name} (now ${afterH > 0 ? '+' : ''}${afterH}%).`;
        SFX.wrong();
        screenVase();
        const card = root.querySelector('.fl-vase-grid');
        if (card) { card.classList.add('is-shake'); setTimeout(() => card.classList.remove('is-shake'), 360); }
        return;
      }
      SFX.wrap();
      state.notice = '';
      state.phase = 'deliver';
      const others = shuffle(SPOTS.filter(sp => sp.name !== state.address).map(sp => sp.name)).slice(0, 3);
      state.deliverOpts = shuffle([state.address, ...others]);
      state.wrongAddrs = [];
      screenDeliver();
    });
  }

  /* ---------------- STEP 4: DELIVER TO RIGHT ADDRESS ---------------- */
  function screenDeliver() {
    stopPeekTimer();
    if (!Array.isArray(state.deliverOpts) || !state.deliverOpts.includes(state.address)) {
      const others = shuffle(SPOTS.filter(sp => sp.name !== state.address).map(sp => sp.name)).slice(0, 3);
      state.deliverOpts = shuffle([state.address, ...others]);
    }
    const v = vaseById[state.vase] || VASES[0];
    const cObj = CHAR_BY_ID[state.customer.id] || state.customer;
    const entries = Object.entries(state.order || {}).filter(([, q]) => q > 0);
    const wrongSet = new Set(state.wrongAddrs || []);

    const body = `
      <div class="fl-scene">
        <canvas class="fl-scene-canvas" aria-hidden="true"></canvas>
        <div class="fl-awning" aria-hidden="true"></div>
        <div class="fl-scene-inner">
          <div class="fl-deliver-head">
            <div class="fl-ticket-box">
              <div class="fl-ticket-top">
                <div class="fl-cust-mini">${portraitOf(cObj, { variant: 'calm' })}</div>
                <div>
                  <span class="fl-ribbon" style="margin-bottom:2px">Delivery ${state.orderIdx + 1} of ${SHIFT_ORDERS}</span>
                  <h2 class="fl-stage-title">Where does ${esc(state.customer.name)} live?</h2>
                </div>
              </div>
              <p class="about" style="margin:6px 0">
                ${entries.map(([fid, q]) => `<b>${q}</b> ${esc(many(fid, q))}`).join(' + ')} in <b>${esc(v.name)}</b>.
              </p>
              <p class="fl-stage-note" style="margin:0">Pick the door from the ticket (wrong door = +2% hate, taken back if you finish the order right).</p>
            </div>
            <div class="fl-vase-stage" style="min-height:170px;padding:8px">
              ${arrangementHTML(state.bouquet, v.id, true)}
            </div>
          </div>

          <div class="fl-addr-grid" role="group" aria-label="Delivery addresses">
            ${state.deliverOpts.map((a, i) => {
              const isWrong = wrongSet.has(a);
              return `<button class="fl-addr-btn ${isWrong ? 'is-wrong' : ''}" type="button" data-a="${esc(a)}" ${isWrong ? 'disabled' : ''}>
                <span class="fl-addr-pin" aria-hidden="true">${i + 1}</span>
                <span>${esc(a)}${isWrong ? ' ✗' : ''}</span>
              </button>`;
            }).join('')}
          </div>

          <p class="fl-msg" id="fl-msg">${esc(state.notice)}</p>
        </div>
        <div class="fl-bench-ledge">
          <span class="fl-ledge-host">${miniPortraitOf(CHAR_BY_ID.rosie)} Nowhere Delivery Bicycle</span>
          <span>Keep ${esc(v.short)} upright over the cobblestones!</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Order ${state.orderIdx + 1} · Deliver Bouquet`, 'is-live', body, true);
    bindChrome();
    mountGardenCanvas();

    root.querySelectorAll('.fl-addr-btn').forEach(b => b.addEventListener('click', () => {
      if (b.disabled) return;
      if (b.dataset.a !== state.address) {
        const beforeH = getMeter(state.customer.id, 'hate');
        setMeter(state.customer.id, 'hate', beforeH + 2);
        const afterH = getMeter(state.customer.id, 'hate');
        state.mistakes += 1;
        state.hateAdded += 2;
        const ord = curShiftOrder();
        if (ord) { ord.clean = false; ord.hateDelta += 2; }
        if (!state.wrongAddrs.includes(b.dataset.a)) state.wrongAddrs.push(b.dataset.a);
        state.notice = `Wrong door! ${state.customer.name} doesn't live at ${b.dataset.a} — +2% hate (now ${afterH > 0 ? '+' : ''}${afterH}%).`;
        SFX.wrong();
        screenDeliver();
        const grid = root.querySelector('.fl-addr-grid');
        if (grid) { grid.classList.add('is-shake'); setTimeout(() => grid.classList.remove('is-shake'), 360); }
        return;
      }

      /* Delivered! */
      SFX.deliverBell();
      spawnPetalBurst('#9FD99A');
      const ord = curShiftOrder();
      /* Ruth: clean first-try order = +2 friendship with the customer; a mistake fixed by finishing the order right takes its hate back */
      let firstTryGain = 0, hateRefunded = 0;
      if (ord) {
        if (ord.clean) {
          const cid = state.customer.id;
          setMeter(cid, 'friendship', getMeter(cid, 'friendship') + 2);
          ord.firstTryGain = 2;
          firstTryGain = 2;
        } else if (ord.hateDelta > 0) {
          const cid = state.customer.id;
          setMeter(cid, 'hate', getMeter(cid, 'hate') - ord.hateDelta);
          state.hateAdded = Math.max(0, (state.hateAdded || 0) - ord.hateDelta);
          ord.hateRefunded = ord.hateDelta;
          hateRefunded = ord.hateDelta;
          ord.hateDelta = 0;
        }
      }
      state.completedOrders.push({
        customer: state.customer,
        address: state.address,
        bouquet: state.bouquet.slice(),
        vaseId: state.vase,
        clean: ord ? ord.clean : true,
        hateDelta: ord ? ord.hateDelta : 0,
        firstTryGain,
        hateRefunded,
      });
      state.notice = '';

      if (state.orderIdx + 1 < SHIFT_ORDERS) {
        state.phase = 'delivered';
        screenOrderDone();
      } else {
        state.phase = 'sent';
        screenSent();
      }
    }));
  }

  /* ---------------- BETWEEN ORDERS (after Order 1 & Order 2) ---------------- */
  function screenOrderDone() {
    stopPeekTimer();
    const rec = state.completedOrders[state.completedOrders.length - 1];
    const cObj = CHAR_BY_ID[rec.customer.id] || rec.customer;
    const v = vaseById[rec.vaseId] || VASES[0];
    const nextNum = state.orderIdx + 2;

    const body = `
      <div class="fl-parchment">
        <div class="fl-react-grid">
          <div class="fl-react-face">${portraitOf(cObj, { variant: 'happy' })}</div>
          <div>
            <span class="fl-ribbon" style="background:#DFF0D8">✓ Order ${state.orderIdx + 1} of ${SHIFT_ORDERS} Delivered</span>
            <h2 class="section-title">${esc(rec.customer.name)} loves the bouquet!</h2>
            <p class="about">Signed for at <b>${esc(rec.address)}</b> — every petal crisp inside <b>${esc(v.name)}</b>.</p>
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:10px 0">
              ${arrangementHTML(rec.bouquet, rec.vaseId, true)}
              <div class="fl-meta-pills" style="margin-top:0">
                <span class="fl-pill ${rec.clean ? 'is-sage' : (rec.hateRefunded ? 'is-sage' : 'is-hate')}">${rec.clean ? `★ First-try exact match · +${rec.firstTryGain || 2}% ${esc(rec.customer.name)} friendship` : (rec.hateRefunded ? `☁ fixed on remake · +${rec.hateRefunded}% hate taken back` : `☁ +${rec.hateDelta}% hate on this order`)}</span>
                <span class="fl-pill is-gold">Next: Order ${nextNum} of ${SHIFT_ORDERS} (${(PEEK_MS[nextNum - 1] / 1000).toFixed(1)}s peek)</span>
              </div>
            </div>
            <div class="btn-row" style="margin-top:12px">
              <button class="btn primary" type="button" id="fl-next-ord">Greet customer ${nextNum} of ${SHIFT_ORDERS} <kbd>Enter</kbd></button>
            </div>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Order ${state.orderIdx + 1} Delivered`, 'is-done', body, true);
    bindChrome();

    $('#fl-next-ord').addEventListener('click', () => {
      SFX.pick();
      loadOrderIntoState(state.orderIdx + 1, false);
      state.phase = 'peek';
      screenPeek();
    });
  }

  /* ---------------- SHIFT RESULTS → TOWN HALL ($20) → ROSIE (+3% + trackPlay) ---------------- */
  function shiftRecapCardsHTML() {
    return `
      <div class="fl-shift-log" aria-label="Completed shift deliveries">
        ${(state.completedOrders || []).map((rec, i) => {
          const cObj = CHAR_BY_ID[rec.customer.id] || rec.customer;
          const v = vaseById[rec.vaseId] || VASES[0];
          return `
            <div class="fl-log-card">
              <div class="fl-log-who">${miniPortraitOf(cObj)}<span>#${i + 1} ${esc(rec.customer.name)}</span></div>
              ${arrangementHTML(rec.bouquet, rec.vaseId, true)}
              <div class="fl-log-meta">
                <b>${esc(v.short)}</b><br>
                ${esc(rec.address)}<br>
                ${rec.clean ? `★ Clean delivery · +${rec.firstTryGain || 2}% friendship` : (rec.hateRefunded ? `☁ remade right · +${rec.hateRefunded}% hate removed` : `☁ +${rec.hateDelta}% hate`)}
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  function screenSent() {
    stopPeekTimer();
    const cleanCount = (state.completedOrders || []).filter(r => r.clean).length;

    const body = `
      <div class="fl-parchment">
        <div class="fl-react-grid">
          <div class="fl-react-face">${portraitOf(CHAR_BY_ID.rosie, { variant: 'happy' })}</div>
          <div>
            <span class="fl-ribbon" style="background:#DFF0D8">✓ All ${SHIFT_ORDERS} Orders Delivered</span>
            <h2 class="section-title">What a shift! Every bouquet arrived unbruised.</h2>
            <p class="about">You delivered <b>${SHIFT_ORDERS} exact bouquets</b> in their matching antique vases (${cleanCount}/${SHIFT_ORDERS} clean on the first try — each first-try order gave <b>+2% friendship</b> with that customer${state.hateAdded > 0 ? `, +${state.hateAdded}% customer hate left` : ', no hate left on anyone!'}).</p>
            <p class="about">Rosie's shift fee is <b>$20</b>, paid out at the <b>Town Hall</b> (Orion will want his gossip first).</p>
          </div>
        </div>
        ${shiftRecapCardsHTML()}
        <div class="btn-row" style="margin-top:12px">
          <button class="btn primary" type="button" id="fl-hall">Go to the Town Hall — collect $20 ${arrowIcon()}</button>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Shift Complete! Collect $20', 'is-done', body, false);
    bindChrome();

    $('#fl-hall').addEventListener('click', () => {
      stopCanvas();
      stopPeekTimer();
      Orion.flow(root, {
        amount: 20,
        doneLabel: "Tell Rosie you're done",
        onDone: screenRosie,
      });
    });
  }

  function screenRosie() {
    stopCanvas();
    stopPeekTimer();
    state.phase = 'rosie';
    if (typeof safeApp.gameClear === 'function') safeApp.gameClear(SAVE_KEY);

    const before = getMeter('rosie', 'friendship');
    setMeter('rosie', 'friendship', before + 3);
    trackPlay('rosie');
    const after = getMeter('rosie', 'friendship');
    const cleanCount = (state.completedOrders || []).filter(r => r.clean).length;

    const praise = cleanCount === SHIFT_ORDERS
      ? '“All three orders spotless — not even the look-alike roses tripped you up! You arranged them like a master florist.”'
      : [
          '“Three full deliveries and every antique vase in one piece! Thank you so much!”',
          '“Look at those colours! Sunny approves, and he never approves. Thank you!”',
          '“Not a single crushed leaf — Nowhere smells brighter already!”',
        ][rnd(3)];

    const body = `
      <div class="fl-parchment">
        <div class="fl-react-grid">
          <div class="fl-react-face">${portraitOf(CHAR_BY_ID.rosie, { variant: 'happy' })}</div>
          <div>
            <span class="fl-ribbon" style="background:#FBE6A2">✦ Flower Shop · Paid $20</span>
            <h2 class="section-title">Rosie claps her hands, and Sunny thumps his foot!</h2>
            <p class="about">${esc(praise)} She tucks a spare bloom into your coat pocket, which is how you know she means it.</p>
            <p class="about"><b>+3% friendship with Rosie</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
            <div class="fl-meta-pills">
              <span class="fl-pill is-gold">Your purse: $${getWallet()}</span>
              <span class="fl-pill is-rose">Rosie Friendship: ${after > 0 ? '+' : ''}${after}%</span>
              <span class="fl-pill is-sage">${cleanCount}/${SHIFT_ORDERS} Clean Orders</span>
              ${state.hateAdded > 0 ? `<span class="fl-pill is-hate">☁ +${state.hateAdded}% Customer Hate</span>` : ''}
            </div>
          </div>
        </div>
        ${state.completedOrders && state.completedOrders.length ? shiftRecapCardsHTML() : ''}
        <div class="btn-row" style="margin-top:14px">
          <button class="btn primary" type="button" id="fl-again">Work another shift</button>
          <a class="btn ghost" href="character.html?id=rosie">Back to Rosie ${arrowIcon()}</a>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Rosie Loves It!', 'is-done', body, false);
    bindChrome();
    $('#fl-again').addEventListener('click', newRound);
  }

  /* ---------------- INTRO ---------------- */
  function screenIntro() {
    stopCanvas();
    stopPeekTimer();
    const rf = getMeter('rosie', 'friendship');
    const showcase = ['wild-rose', 'rose', 'daffodil', 'tulip', 'iris', 'lavender'];

    const body = `
      <div class="fl-parchment">
        <div class="fl-intro-grid">
          <div>
            <span class="fl-ribbon">🌷 Flower Shop · 16 Blooms &amp; 16 Antique Vases</span>
            <h2 class="section-title">Rosie's greenhouse is bursting with new blooms</h2>
            <p class="about">Sixteen fresh flower varieties fill the benches, and three Nowhere neighbours have already phoned in orders. Rosie waves through the conservatory glass with Sunny tucked under one arm. “Careful of the look-alikes!” she calls.</p>
            <div class="fl-rule-cards">
              <div class="fl-rule-card"><b>1. Morning Sort &amp; 3-Order Shift</b>Sort the tangled bench, then serve <b>3 customers</b> in a row.</div>
              <div class="fl-rule-card"><b>2. Faster Order Peek</b>Memorize <b>4–5 blooms</b>, the requested <b>vase</b>, and the <b>door</b> in just 2.9–3.6s!</div>
              <div class="fl-rule-card"><b>3. Look-Alike Decoys &amp; Exact Vase</b>Spot twins (Rose vs Wild Rose, Iris vs Lavender) and match the vase at Violette's shop.</div>
              <div class="fl-rule-card"><b>4. Wrong Picks Cost Hate</b>+2% hate per wrong bloom, vase, or door. Finish all 3 for <b>$20</b> &amp; <b>+3% Rosie friendship</b>.</div>
            </div>
            <div class="btn-row">
              <button class="btn primary" type="button" id="fl-start">Start shift ${arrowIcon()}</button>
            </div>
            <div class="fl-meta-pills">
              <span class="fl-pill is-gold">Your purse: $${getWallet()}</span>
              <span class="fl-pill is-rose">Rosie Friendship: ${rf > 0 ? '+' : ''}${rf}%</span>
              <span class="fl-pill is-sage">16 Flowers · 16 Vases · 3 Orders</span>
            </div>
          </div>
          <div class="fl-rosie-hero">
            <div class="fl-rosie-frame">${portraitOf(CHAR_BY_ID.rosie, { variant: 'happy' })}</div>
            <p class="fl-quote">“Mind the look-alike petals — and don't let Sunny nibble the good roses!”</p>
            <div class="fl-intro-showcase" aria-hidden="true">
              ${showcase.map(id => flowerImg(id, '')).join('')}
            </div>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Greenhouse Open', '', body, false);
    bindChrome();
    $('#fl-start').addEventListener('click', newRound);
  }

  /* ---------------- keyboard shortcuts ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();

    if (k === 'escape' && helpOpen) {
      closeHelp();
      return;
    }
    if (helpOpen) return;
    if (k === 'm') { const m = $('#fl-mute-btn'); if (m) m.click(); return; }

    if (state.phase === 'sort') {
      if (['1', '2', '3'].includes(k)) {
        const vi = parseInt(k, 10) - 1;
        if (state.vases[vi] && state.vases[vi].length) {
          e.preventDefault();
          state.picked = { vase: vi, fi: 0 };
          SFX.pick();
          screenSort();
        }
      } else if (['q', 'w', 'e', 'r'].includes(k)) {
        const bi = ['q', 'w', 'e', 'r'].indexOf(k);
        const targetId = state.sortFlowers[bi];
        if (targetId && state.picked) {
          e.preventDefault();
          trySortToBasket(state.picked.vase, state.picked.fi, targetId);
        }
      } else if (k === 'enter') {
        const btn = $('#fl-to-order');
        if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      }
    } else if (state.phase === 'peek') {
      if (k === 'enter' || k === ' ') {
        const btn = $('#fl-peek-skip');
        if (btn) { e.preventDefault(); btn.click(); }
      }
    } else if (state.phase === 'order') {
      const n = parseInt(k, 10);
      if (n >= 1 && n <= 8 && state.benchFlowers[n - 1]) {
        const btn = root.querySelector(`[data-add="${state.benchFlowers[n - 1]}"]`);
        if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      } else if (k === 'backspace' && state.bouquet.length) {
        e.preventDefault();
        state.bouquet.pop();
        SFX.pick();
        screenOrder();
      } else if (k === 'enter') {
        const btn = $('#fl-wrap');
        if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      }
    } else if (state.phase === 'wrong') {
      if (k === 'enter') {
        const btn = $('#fl-remake-peek');
        if (btn) { e.preventDefault(); btn.click(); }
      }
    } else if (state.phase === 'vase') {
      const ki = VASE_KEYS.findIndex(vk => vk.toLowerCase() === k);
      if (ki >= 0 && VASES[ki]) {
        const vId = VASES[ki].id;
        const btn = root.querySelector(`[data-vase="${vId}"]`);
        if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      } else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
        const delta = k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : k === 'arrowdown' ? 4 : -4;
        const curIdx = state.vase ? VASES.findIndex(v => v.id === state.vase) : -1;
        const wrongSet = new Set(state.wrongVases || []);
        let nextIdx = curIdx < 0 ? 0 : (curIdx + delta + VASES.length) % VASES.length;
        for (let tries = 0; tries < VASES.length; tries++) {
          if (!wrongSet.has(VASES[nextIdx].id)) break;
          nextIdx = (nextIdx + (delta > 0 ? 1 : -1) + VASES.length) % VASES.length;
        }
        const btn = root.querySelector(`[data-vase="${VASES[nextIdx].id}"]`);
        if (btn && !btn.disabled) {
          e.preventDefault();
          btn.click();
          const focused = root.querySelector(`[data-vase="${VASES[nextIdx].id}"]`);
          if (focused) focused.focus();
        }
      } else if (k === 'enter') {
        const btn = $('#fl-take-vase');
        if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      }
    } else if (state.phase === 'deliver') {
      const n = parseInt(k, 10);
      if (n >= 1 && n <= 4) {
        const btns = root.querySelectorAll('.fl-addr-btn');
        if (btns[n - 1] && !btns[n - 1].disabled) { e.preventDefault(); btns[n - 1].click(); }
      }
    } else if (state.phase === 'delivered') {
      if (k === 'enter') {
        const btn = $('#fl-next-ord');
        if (btn) { e.preventDefault(); btn.click(); }
      }
    }
  });

  /* ---------------- saved progress (exact SAVE_KEY = 'flower') ---------------- */
  const savedRun = App.gameLoad(SAVE_KEY);
  const FL_SCREENS = {
    sort: screenSort,
    peek: screenPeek,
    order: screenOrder,
    wrong: screenWrong,
    vase: screenVase,
    deliver: screenDeliver,
    delivered: screenOrderDone,
    sent: screenSent,
  };
  let resumed = false;
  if (savedRun && savedRun.version === 2 && FL_SCREENS[savedRun.phase]) {
    const okSort = Array.isArray(savedRun.vases) && savedRun.vases.some(v => v && v.length) && Array.isArray(savedRun.sortFlowers) && savedRun.sortFlowers.length === 4;
    const okLater = Array.isArray(savedRun.shiftOrders) && savedRun.shiftOrders.length === SHIFT_ORDERS && (savedRun.phase === 'sent' || (savedRun.order && savedRun.customer));
    if ((savedRun.phase === 'sort' && okSort) || (savedRun.phase !== 'sort' && okLater)) {
      Object.assign(state, savedRun, { notice: '', picked: null });
      resumed = true;
    }
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed) {
    FL_SCREENS[state.phase]();
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
