/* ============================================================
   CHEF REMY'S KITCHEN — the Underworld minigame (indie rebuild)
   ------------------------------------------------------------
   Preserved rules & site hooks:
     - Remy sees souls only by their two soul colours. Match the
       two matching jars from the 10-jar shelf into the pot.
     - Wrong jar → soul shudders; 3 wrongs and the soul fades.
     - Zapada's frost breath freezes 3 jars for 3000ms every 2200ms.
     - On the 3rd and 6th soul (0-based indices 2 and 5), Zapada's
       breath freezes the whole pot — warm it within 6000ms before
       it cracks.
     - 8 souls per shift → $35 via Orion.addWallet(35), Remy +2%
       friendship, App.trackPlay('remy') (5-plays-per-day hook),
       and Zapada +1% friendship if 0 dishes were ruined.
     - Save & resume via App.gameLoad / gameTrack / gameOver using
       SAVE_KEY = 'kitchen'.
   ============================================================ */
(() => {
  const root = document.getElementById('kn-game');
  if (!root) return;

  /* ---------------- helpers ---------------- */
  const $ = (sel, scope = root) => scope.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const rnd = (n) => Math.floor(Math.random() * n);
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const rmQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  let reducedMotion = !!rmQuery.matches;
  if (rmQuery && typeof rmQuery.addEventListener === 'function') {
    rmQuery.addEventListener('change', (ev) => { reducedMotion = !!ev.matches; });
  }

  const getChar = (id) => (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID[id]) || null;
  const remyChar = () => getChar('remy') || { id: 'remy', name: 'Remy', imgs: ['assets/portraits/remy-1.jpg'] };
  const zapadaChar = () => getChar('zapada') || { id: 'zapada', name: 'Zapada', imgs: ['assets/portraits/zapada-1.jpg'] };
  const remyPortrait = (v = 'calm') => App.portrait(remyChar(), { variant: v });
  const zapadaPortrait = (v = 'calm') => App.portrait(zapadaChar(), { variant: v });
  const remyMini = (cls = '') => App.miniPortrait(remyChar(), cls);
  const zapadaMini = (cls = '') => App.miniPortrait(zapadaChar(), cls);
  const arrowIco = () => (App.ICON && App.ICON.arrow ? App.ICON.arrow('ico-arrow') : '→');

  /* ---------------- exact game constants & richer pool ---------------- */
  const SAVE_KEY = 'kitchen';
  const MUTE_KEY = 'town-of-nowhere-kitchen-mute-v1';
  const FREEZE_ROUNDS = [2, 5]; // zero-based: 3rd and 6th soul
  const FROST_MS = 3000;
  const FROST_EVERY = 2200;
  const WARM_MS = 6000;
  const SOULS_PER_SHIFT = 8;

  const COLOURS = [
    { id: 'purple',    name: 'purple',       hex: '#8E5BC4', key: '1' },
    { id: 'lavender',  name: 'lavender',     hex: '#C9B4E6', key: '2' },
    { id: 'turquoise', name: 'turquoise',    hex: '#40C4B4', key: '3' },
    { id: 'cream',     name: 'cream',        hex: '#F5E8CF', key: '4' },
    { id: 'slate',     name: 'slate blue',   hex: '#5B7C99', key: '5' },
    { id: 'silver',    name: 'silver',       hex: '#C4C8CE', key: '6' },
    { id: 'forest',    name: 'forest green', hex: '#2F5D3A', key: '7' },
    { id: 'amber',     name: 'amber',        hex: '#E0A32E', key: '8' },
    { id: 'yellow',    name: 'light yellow', hex: '#F2D24B', key: '9' },
    { id: 'black',     name: 'black',        hex: '#2E2A33', key: '0' },
  ];
  const col = (id) => COLOURS.find(c => c.id === id) || { id, name: id, hex: '#ccc', key: '' };

  /* Original 5 classic pairs + 5 extra balanced pairings */
  const PAIRS = [
    { cols: ['purple', 'lavender'],  dish: 'Velvet Twilight Broth' },
    { cols: ['turquoise', 'cream'],  dish: 'Seafoam Ivory Consommé' },
    { cols: ['slate', 'silver'],     dish: 'Raincloud Moon Bisque' },
    { cols: ['forest', 'amber'],     dish: 'Deepwood Honey Stew' },
    { cols: ['yellow', 'black'],     dish: 'Starlight Hearth Glaze' },
    { cols: ['purple', 'amber'],     dish: 'Dusk-Gold Reduction' },
    { cols: ['turquoise', 'silver'], dish: 'Tideglass Shimmer Soup' },
    { cols: ['forest', 'cream'],     dish: 'Moss & Milk Velouté' },
    { cols: ['lavender', 'slate'],   dish: 'Quiet Mist Poach' },
    { cols: ['yellow', 'black'],     dish: 'Lantern-Wick Broth' },
  ];

  const FLAVOURS = [
    'a quiet soul',
    'a soul humming an old song',
    'a tall soul with a soft shadow',
    'a small soul, very determined',
    'a soul that smells of rain',
    'a soul with flour on its hands',
    'a soul laughing at nothing',
    'a soul that keeps looking back',
    'a soul carrying a pocket of dried lavender',
    'a soul that still remembers the sea',
    'a gentle soul in a crooked hat',
    'a soul humming like a kettle',
  ];

  const REMY_SERVE_LINES = [
    '“Warm. Right colours. It remembers itself,” Remy says, and slides the dish under the soul.',
    '“Steady ladle. Exact hue,” Remy murmurs, wiping the rim with a spotless cloth.',
    '“Listen — it stopped shivering,” Remy says softly as the bowl glows.',
    '“Good hands,” Remy says, tipping his skeleton chin in quiet approval.',
  ];

  /* ---------------- WebAudio synthesized SFX ---------------- */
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
          const len = Math.floor(ctx.sampleRate * 0.45);
          noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        }
        return ctx;
      } catch (e) { return null; }
    }

    function tone(freq, delay, dur, type = 'triangle', vol = 0.1, endFreq = null) {
      const c = ensure();
      if (!c) return;
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    function noise(delay, dur, type, f1, f2, vol = 0.09) {
      const c = ensure();
      if (!c || !noiseBuf) return;
      const t0 = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const flt = c.createBiquadFilter();
      flt.type = type;
      flt.frequency.setValueAtTime(f1, t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(80, f2), t0 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(c.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
        if (!muted) tone(523.25, 0, 0.1, 'sine', 0.08, 659.25);
        return muted;
      },
      spoon(step) {
        /* Ladle splash + warm harmonic chime */
        noise(0, 0.14, 'bandpass', 580, 1450, 0.07);
        const f = step === 1 ? 493.88 : 659.25;
        tone(f, 0.03, 0.16, 'sine', 0.1, f * 1.25);
      },
      serve() {
        /* Luminous harp chord when soul brightens */
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.055, 0.28, 'sine', 0.09));
      },
      shudder() {
        tone(220, 0, 0.15, 'triangle', 0.1, 155);
        tone(175, 0.08, 0.18, 'sine', 0.08, 128);
      },
      frostBreath() {
        noise(0, 0.25, 'highpass', 2400, 1200, 0.055);
        tone(1174.7, 0.03, 0.14, 'sine', 0.04, 1567.98);
      },
      potFreeze() {
        noise(0, 0.35, 'bandpass', 2800, 900, 0.12);
        [1318.5, 1046.5, 880].forEach((f, i) => tone(f, i * 0.06, 0.22, 'triangle', 0.08));
      },
      warmPot() {
        noise(0, 0.26, 'lowpass', 900, 2200, 0.12);
        tone(330, 0.02, 0.18, 'triangle', 0.1, 587.33);
        tone(587.33, 0.1, 0.22, 'sine', 0.09, 783.99);
      },
      ruined() {
        [311.13, 277.18, 220].forEach((f, i) => tone(f, i * 0.1, 0.26, 'triangle', 0.09, f * 0.92));
      },
      coins() {
        [880, 1174.66, 1396.91, 1760].forEach((f, i) => tone(f, i * 0.06, 0.22, 'sine', 0.085));
      },
      click() {
        tone(480, 0, 0.06, 'sine', 0.06, 620);
      },
    };
  })();

  /* ---------------- serializable game state ---------------- */
  const state = {
    phase: 'intro', // intro | round | frozen | serve | ruined | end
    souls: [],
    idx: 0,
    pot: [],
    wrong: 0,
    wrongThis: 0,
    lost: 0,
    right: 0,
    streak: 0,
    bestStreak: 0,
    notice: '',
    warmed: false,
    lastDish: '',
  };

  /* transient runtime (timers, frost map, canvas FX) */
  const rt = {
    frozen: {},       // { [colId]: expiresAtMs }
    frostTimer: null,
    warmTimer: null,
    warmStartMs: 0,
    thawTimers: [],
    helpOpen: false,
    lastMood: 'neutral', // neutral | warn | ice
    raf: 0,
    lastTs: 0,
    canvas: null,
    ctx: null,
    dpr: 1,
    w: 600,
    h: 230,
    t: 0,
    shake: 0,
    frostGust: 0,
    warmBurst: 0,
    serveGlow: 0,
    particles: [],
    embers: [],
    bubbles: [],
  };

  for (let i = 0; i < 18; i++) {
    rt.embers.push({
      x: 0.35 + Math.random() * 0.3,
      y: 0.72 + Math.random() * 0.24,
      r: 1.5 + Math.random() * 2.2,
      sp: 0.12 + Math.random() * 0.18,
      ph: Math.random() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 10; i++) {
    rt.bubbles.push({
      x: (Math.random() - 0.5) * 66,
      r: 3 + Math.random() * 5,
      ph: Math.random() * Math.PI * 2,
      sp: 1.2 + Math.random() * 1.6,
    });
  }

  function clearTimers() {
    if (rt.frostTimer) { clearInterval(rt.frostTimer); rt.frostTimer = null; }
    if (rt.warmTimer) { clearTimeout(rt.warmTimer); rt.warmTimer = null; }
    rt.thawTimers.forEach(t => clearTimeout(t));
    rt.thawTimers = [];
  }

  /* ---------------- canvas particles & 60fps Underworld hearth ---------------- */
  function spawnFX(xFrac, yFrac, color, count = 14, kind = 'spark') {
    if (reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = kind === 'snow' ? 28 + Math.random() * 65 : 42 + Math.random() * 110;
      rt.particles.push({
        x: xFrac * rt.w,
        y: yFrac * rt.h,
        vx: kind === 'snow' ? -spd * 1.15 : Math.cos(ang) * spd,
        vy: kind === 'snow' ? 14 + Math.random() * 35 : Math.sin(ang) * spd - 34,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0,
        maxLife: kind === 'snow' ? 1.1 + Math.random() * 0.7 : 0.6 + Math.random() * 0.45,
        kind,
      });
    }
  }

  function sizeCanvas() {
    if (!rt.canvas) return;
    const rect = rt.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    rt.dpr = Math.min(window.devicePixelRatio || 1, 2);
    rt.w = rect.width;
    rt.h = rect.height;
    rt.canvas.width = Math.round(rt.w * rt.dpr);
    rt.canvas.height = Math.round(rt.h * rt.dpr);
  }

  function startCanvasLoop() {
    if (rt.raf) cancelAnimationFrame(rt.raf);
    rt.lastTs = performance.now();
    const tick = (now) => {
      if (!rt.canvas || !document.body.contains(rt.canvas)) { rt.raf = 0; return; }
      const dt = Math.min(0.05, Math.max(0.001, (now - rt.lastTs) / 1000));
      rt.lastTs = now;
      if (!reducedMotion) {
        rt.t += dt;
        rt.shake = Math.max(0, rt.shake - dt * 3.4);
        rt.frostGust = Math.max(0, rt.frostGust - dt * 0.85);
        rt.warmBurst = Math.max(0, rt.warmBurst - dt * 1.6);
        rt.serveGlow = Math.max(0, rt.serveGlow - dt * 1.1);
        for (let i = rt.particles.length - 1; i >= 0; i--) {
          const p = rt.particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) { rt.particles.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.kind !== 'snow') p.vy += 120 * dt;
        }
      }
      /* Update live frozen-pot countdown bar smoothly if active */
      if (state.phase === 'frozen' && !state.warmed) {
        const fill = $('#kn-warm-fill');
        const secEl = $('#kn-warm-sec');
        const rem = Math.max(0, WARM_MS - (Date.now() - rt.warmStartMs));
        if (fill) fill.style.transform = `scaleX(${Math.max(0, rem / WARM_MS)})`;
        if (secEl) secEl.textContent = `${(rem / 1000).toFixed(1)}s left`;
      }
      drawKitchenScene();
      if (!reducedMotion || state.phase === 'frozen') {
        rt.raf = requestAnimationFrame(tick);
      } else {
        rt.raf = 0;
      }
    };
    rt.raf = requestAnimationFrame(tick);
  }

  function drawKitchenScene() {
    const c = rt.ctx;
    if (!c) return;
    const w = rt.w, h = rt.h;
    c.save();
    c.scale(rt.dpr, rt.dpr);

    if (rt.shake > 0) {
      const mag = rt.shake * 4.5;
      c.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag * 0.6);
    }

    const potFrozen = state.phase === 'frozen' && !state.warmed;
    const curSoul = state.souls[state.idx] || null;
    const c1 = curSoul ? col(curSoul.colours[0]).hex : '#8E5BC4';
    const c2 = curSoul ? col(curSoul.colours[1]).hex : '#E0A32E';

    /* 1. Underworld stone hearth backdrop */
    const bgGrad = c.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#2B1B22');
    bgGrad.addColorStop(0.58, '#462921');
    bgGrad.addColorStop(1, '#311A14');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, w, h);

    /* Arched stone brick alcove behind the hearth */
    const archX = w * 0.5, archW = Math.min(260, w * 0.52);
    const hearthGlow = c.createRadialGradient(archX, h * 0.78, 12, archX, h * 0.65, archW * 0.78);
    if (potFrozen) {
      hearthGlow.addColorStop(0, 'rgba(155, 222, 250, 0.55)');
      hearthGlow.addColorStop(1, 'rgba(60, 110, 145, 0)');
    } else {
      const pulse = 0.55 + Math.sin(rt.t * 4.2) * 0.08 + rt.warmBurst * 0.35;
      hearthGlow.addColorStop(0, `rgba(247, 165, 68, ${Math.min(0.95, pulse)})`);
      hearthGlow.addColorStop(0.55, 'rgba(205, 86, 44, 0.25)');
      hearthGlow.addColorStop(1, 'rgba(43, 27, 34, 0)');
    }
    c.fillStyle = hearthGlow;
    c.fillRect(0, 0, w, h);

    /* Hanging copper pans along top rail */
    c.strokeStyle = '#2A150C';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(14, 18);
    c.lineTo(w - 14, 18);
    c.stroke();
    const panXs = [0.14, 0.24, 0.76, 0.86];
    panXs.forEach((px, i) => {
      const x = w * px;
      const sway = Math.sin(rt.t * 1.1 + i * 1.5) * 2.2;
      c.strokeStyle = '#2A150C';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 18);
      c.lineTo(x + sway, 38);
      c.stroke();
      c.beginPath();
      c.arc(x + sway, 48, i % 2 === 0 ? 12 : 9.5, 0, Math.PI * 2);
      const pg = c.createLinearGradient(x - 10, 38, x + 10, 58);
      pg.addColorStop(0, '#E8A56B');
      pg.addColorStop(1, '#9E542B');
      c.fillStyle = pg;
      c.fill();
      c.stroke();
    });

    /* 2. Zapada's snowy sleeping silhouette on the right corner */
    const zX = w * 0.88, zY = h * 0.72;
    c.save();
    c.beginPath();
    c.arc(zX, zY + 12, 56, Math.PI, Math.PI * 2);
    const snowG = c.createLinearGradient(zX, zY - 40, zX, zY + 20);
    snowG.addColorStop(0, '#F6FBFF');
    snowG.addColorStop(1, '#B8DDF2');
    c.fillStyle = snowG;
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    /* Sleeping bear ears peeking from snow */
    c.beginPath(); c.arc(zX - 24, zY - 32, 9, 0, Math.PI * 2); c.arc(zX + 12, zY - 35, 9, 0, Math.PI * 2); c.fill(); c.stroke();
    /* Gentle floating frost mist when breathing */
    const hasFrost = Object.keys(rt.frozen).length > 0 || potFrozen || rt.frostGust > 0.05;
    if (hasFrost) {
      const mistA = potFrozen ? 0.34 : 0.16 + rt.frostGust * 0.2;
      const mg = c.createLinearGradient(w, 0, w * 0.25, h);
      mg.addColorStop(0, `rgba(186, 232, 255, ${mistA})`);
      mg.addColorStop(1, 'rgba(186, 232, 255, 0)');
      c.fillStyle = mg;
      c.fillRect(0, 0, w, h);
    }
    c.restore();

    /* 3. Stone kitchen counter surface */
    const counterY = h * 0.72;
    c.fillStyle = '#5E3B25';
    c.fillRect(0, counterY, w, h - counterY);
    c.strokeStyle = '#2A150C';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, counterY);
    c.lineTo(w, counterY);
    c.stroke();

    /* 4. Glowing hearth fire / embers under cauldron */
    const potX = w * 0.5, potY = counterY + 2;
    if (!potFrozen) {
      for (let f = -2; f <= 2; f++) {
        const fx = potX + f * 15;
        const fh = 16 + Math.sin(rt.t * 9 + f * 1.9) * 5 + rt.warmBurst * 14;
        c.beginPath();
        c.moveTo(fx - 9, potY + 22);
        c.quadraticCurveTo(fx, potY + 22 - fh * 1.35, fx + 9, potY + 22);
        c.fillStyle = f % 2 === 0 ? '#F7B742' : '#E5623A';
        c.fill();
      }
      /* Rising embers */
      for (const em of rt.embers) {
        const ey = (em.y - ((rt.t * em.sp) % 0.55)) * h;
        const ex = (em.x + Math.sin(rt.t * 2.2 + em.ph) * 0.025) * w;
        c.fillStyle = 'rgba(255, 206, 110, 0.7)';
        c.beginPath();
        c.arc(ex, ey, em.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    /* 5. Cast-iron bubbling cauldron */
    c.save();
    /* Broth colour reflects what's currently in state.pot */
    const brothA = state.pot[0] ? col(state.pot[0]).hex : '#4C3B47';
    const brothB = state.pot[1] ? col(state.pot[1]).hex : (state.pot[0] ? col(state.pot[0]).hex : '#6B4E5C');

    /* Cauldron rounded belly */
    c.beginPath();
    c.ellipse(potX, potY - 6, 56, 36, 0, 0, Math.PI * 2);
    const potG = c.createLinearGradient(potX - 50, potY - 35, potX + 50, potY + 20);
    potG.addColorStop(0, '#5A4D56');
    potG.addColorStop(0.55, '#342A32');
    potG.addColorStop(1, '#20181F');
    c.fillStyle = potG;
    c.fill();
    c.lineWidth = 2.6;
    c.strokeStyle = '#2A150C';
    c.stroke();

    /* Broth surface ellipse */
    c.beginPath();
    c.ellipse(potX, potY - 26, 46, 13, 0, 0, Math.PI * 2);
    const liqG = c.createLinearGradient(potX - 44, potY - 26, potX + 44, potY - 26);
    liqG.addColorStop(0, potFrozen ? '#BCE6FA' : brothA);
    liqG.addColorStop(1, potFrozen ? '#E9F7FF' : brothB);
    c.fillStyle = liqG;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = '#2A150C';
    c.stroke();

    /* Broth bubbles */
    if (!potFrozen) {
      for (const b of rt.bubbles) {
        const cycle = (rt.t * b.sp + b.ph) % 1;
        const br = b.r * (0.4 + cycle * 0.7);
        const by = potY - 27 - cycle * 8;
        c.fillStyle = `rgba(255, 250, 240, ${0.55 * (1 - cycle)})`;
        c.beginPath();
        c.arc(potX + b.x * 0.5, by, br, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      /* Jagged frost crystal overlay over frozen pot */
      c.fillStyle = 'rgba(218, 244, 255, 0.72)';
      c.strokeStyle = '#4B8AB3';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(potX - 48, potY - 26);
      c.lineTo(potX - 30, potY - 44);
      c.lineTo(potX - 12, potY - 28);
      c.lineTo(potX + 4, potY - 48);
      c.lineTo(potX + 22, potY - 29);
      c.lineTo(potX + 42, potY - 42);
      c.lineTo(potX + 48, potY - 22);
      c.lineTo(potX + 36, potY + 8);
      c.lineTo(potX - 36, potY + 8);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();

    /* 6. Visiting Soul Wisp hovering above the cauldron */
    if (curSoul && (state.phase === 'round' || state.phase === 'frozen' || state.phase === 'serve')) {
      const bob = Math.sin(rt.t * 2.5) * 6;
      const sx = potX;
      const sy = h * 0.28 + bob;
      const dim = Math.max(0.35, 1 - state.wrongThis * 0.25);
      const auraR = 40 + rt.serveGlow * 28 + Math.sin(rt.t * 3.5) * 3;
      c.save();
      c.globalAlpha = dim;
      const aura = c.createRadialGradient(sx, sy, 6, sx, sy, auraR);
      aura.addColorStop(0, c1);
      aura.addColorStop(0.55, c2);
      aura.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(sx, sy, auraR, 0, Math.PI * 2);
      c.fill();

      /* Twin orbiting soul colour orbs */
      const orbAng = rt.t * 1.9;
      const ox1 = sx + Math.cos(orbAng) * 20;
      const oy1 = sy + Math.sin(orbAng) * 8;
      const ox2 = sx + Math.cos(orbAng + Math.PI) * 20;
      const oy2 = sy + Math.sin(orbAng + Math.PI) * 8;
      [[ox1, oy1, c1], [ox2, oy2, c2]].forEach(([x, y, hex]) => {
        c.beginPath();
        c.arc(x, y, 11, 0, Math.PI * 2);
        c.fillStyle = hex;
        c.fill();
        c.lineWidth = 2.2;
        c.strokeStyle = '#FFFDF8';
        c.stroke();
      });

      /* 4-point soul spark in center */
      c.fillStyle = '#FFFDF8';
      c.beginPath();
      c.moveTo(sx, sy - 10); c.lineTo(sx + 3.2, sy - 3.2);
      c.lineTo(sx + 10, sy); c.lineTo(sx + 3.2, sy + 3.2);
      c.lineTo(sx, sy + 10); c.lineTo(sx - 3.2, sy + 3.2);
      c.lineTo(sx - 10, sy); c.lineTo(sx - 3.2, sy - 3.2);
      c.closePath();
      c.fill();
      c.restore();
    }

    /* 7. Burst / snowflake particles */
    for (const p of rt.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.restore();
  }

  /* ---------------- shell & chrome ---------------- */
  function statusMeta() {
    if (state.phase === 'frozen') return { label: 'Pot frozen — warm it!', cls: 'is-frost' };
    if (state.phase === 'round')  return { label: `Cooking · Soul ${state.idx + 1} of ${SOULS_PER_SHIFT}`, cls: 'is-warm' };
    if (state.phase === 'serve')  return { label: 'Soul nourished!', cls: 'is-good' };
    if (state.phase === 'ruined') return { label: 'Soul faded', cls: 'is-frost' };
    if (state.phase === 'end')    return { label: 'Shift complete!', cls: 'is-good' };
    return { label: 'Remy’s hearth', cls: 'is-warm' };
  }

  function renderHelpOverlay() {
    return `
      <div class="kn-overlay" id="kn-help-overlay" role="dialog" aria-modal="true" aria-labelledby="kn-help-title" ${rt.helpOpen ? '' : 'hidden'}>
        <div class="kn-help-box">
          <button class="kn-close-btn" id="kn-help-close" type="button" aria-label="Close how to play">✕</button>
          <h2 id="kn-help-title">How to cook in Chef Remy's kitchen</h2>
          <ol class="kn-help-steps">
            <li><span class="kn-help-num">1</span><span><b>Read the soul's two colours</b> — soulless Remy sees everyone only by their soul hues.</span></li>
            <li><span class="kn-help-num">2</span><span><b>Spoon the matching two jars</b> into the cauldron. Three wrong jars make a soul shudder and slip back into the dark.</span></li>
            <li><span class="kn-help-num">3</span><span><b>Watch Zapada's frost breath</b> — three jars frost over for a few seconds at a time, and on the <b>3rd and 6th soul</b> the whole pot freezes. Warm it over the embers before it cracks!</span></li>
            <li><span class="kn-help-num">4</span><span><b>Serve 8 souls</b> for <b>$35</b> and <b>+2% friendship with Remy</b> — and <b>+1% with Zapada</b> if zero dishes were ruined.</span></li>
          </ol>
          <div class="kn-keys-grid" aria-label="Keyboard shortcuts">
            <span class="kn-key-pill"><kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> Spoon jar</span>
            <span class="kn-key-pill"><kbd>Space</kbd> Warm pot / Next</span>
            <span class="kn-key-pill"><kbd>H</kbd> Help</span>
            <span class="kn-key-pill"><kbd>M</kbd> Mute</span>
          </div>
          <button class="btn primary" type="button" id="kn-help-ok">Back to the hearth</button>
        </div>
      </div>`;
  }

  function mountShell(deckHTML) {
    const sm = statusMeta();
    const remyF = App.getMeter('remy', 'friendship');
    const zapF = App.getMeter('zapada', 'friendship');
    const frozenCount = Object.keys(rt.frozen).length;

    root.innerHTML = `
      <div class="kn-shell">
        <div class="kn-sr" id="kn-sr" aria-live="polite" aria-atomic="true"></div>

        <div class="kn-topbar">
          <span class="kn-status-pill ${sm.cls}">
            <span class="kn-status-dot" aria-hidden="true"></span>
            <span>${esc(sm.label)}</span>
          </span>
          <div class="kn-tools">
            <button class="kn-tool-btn" id="kn-help-btn" type="button" aria-haspopup="dialog" aria-controls="kn-help-overlay" title="How to play (H)">
              <span aria-hidden="true">?</span> How to play
            </button>
            <button class="kn-tool-btn" id="kn-mute-btn" type="button" aria-pressed="${SFX.isMuted()}" title="Toggle sound (M)">
              <span id="kn-mute-ico" aria-hidden="true">${SFX.isMuted() ? '🔇' : '🔊'}</span>
              <span id="kn-mute-txt">${SFX.isMuted() ? 'Muted' : 'Sound'}</span>
            </button>
          </div>
        </div>

        <div class="kn-hud" role="region" aria-label="Kitchen status">
          <div class="kn-hud-tile">
            <span class="kn-hud-label">Souls</span>
            <b class="kn-hud-val">${Math.min(state.idx + (state.phase === 'round' || state.phase === 'frozen' ? 1 : 0), SOULS_PER_SHIFT)} / ${SOULS_PER_SHIFT}</b>
            <div class="kn-soul-pips" aria-hidden="true">
              ${Array.from({ length: SOULS_PER_SHIFT }, (_, i) => {
                const cls = i < state.idx ? 'is-done' : (i === state.idx && (state.phase === 'round' || state.phase === 'frozen') ? 'is-now' : '');
                return `<span class="kn-soul-pip ${cls}${FREEZE_ROUNDS.includes(i) ? ' is-frost-mark' : ''}"></span>`;
              }).join('')}
            </div>
          </div>

          <div class="kn-hud-tile ${state.streak >= 3 ? 'is-hot' : ''}">
            <span class="kn-hud-label">Served / Lost</span>
            <b class="kn-hud-val">${state.right} right · ${state.lost} lost</b>
            <span class="kn-hud-sub">${state.lost === 0 ? `Zapada bonus alive! (${state.streak}×)` : `Best streak ${state.bestStreak}×`}</span>
          </div>

          <div class="kn-hud-tile kn-hud-tile-who">
            ${remyMini('kn-hud-face')}
            <div class="kn-hud-tile-body">
              <span class="kn-hud-label">Chef Remy</span>
              <b class="kn-hud-val">${remyF > 0 ? '+' : ''}${remyF}% friend</b>
              <span class="kn-hud-sub">Purse: $${Orion.getWallet()}</span>
            </div>
          </div>

          <div class="kn-hud-tile kn-hud-tile-who ${state.phase === 'frozen' || frozenCount > 0 ? 'is-frost-alert' : ''}" id="kn-hud-zapada">
            ${zapadaMini('kn-hud-face is-ice')}
            <div class="kn-hud-tile-body">
              <span class="kn-hud-label">Zapada</span>
              <b class="kn-hud-val" id="kn-zap-status">${state.phase === 'frozen' ? 'POT FROZEN!' : frozenCount > 0 ? `${frozenCount} jars iced` : 'Dozy & calm'}</b>
              <span class="kn-hud-sub">${zapF > 0 ? '+' : ''}${zapF}% friend</span>
            </div>
          </div>
        </div>

        <div class="kn-viewport" role="img" aria-label="Chef Remy's Underworld stone hearth with hanging copper pans, bubbling cauldron, visiting soul wisp, and sleeping Zapada">
          <canvas class="kn-canvas" id="kn-canvas"></canvas>
          <span class="kn-frost-pill" id="kn-frost-pill" ${state.phase === 'frozen' || frozenCount > 0 ? '' : 'hidden'}>❄ Zapada’s frost</span>
          <span class="kn-canvas-tag" id="kn-canvas-tag">
            ${state.phase === 'frozen' ? '🔥 Tap Warm the pot (or Space) before it cracks!'
              : state.phase === 'round' ? '🥄 Spoon the 2 matching soul jars into the cauldron'
              : state.phase === 'serve' ? '✦ The soul brightens over the warm broth'
              : state.phase === 'end' ? '🪙 Shift done — Remy counts out old underworld coins'
              : '🔥 Underworld Hearth · Cook by soul colour'}
          </span>
        </div>

        <div class="kn-deck" id="kn-deck">${deckHTML}</div>
      </div>
      ${renderHelpOverlay()}`;

    rt.canvas = $('#kn-canvas');
    rt.ctx = rt.canvas ? rt.canvas.getContext('2d') : null;
    sizeCanvas();
    drawKitchenScene();
    if (!reducedMotion || state.phase === 'frozen') startCanvasLoop();
    bindChrome();
  }

  function announce(msg) {
    const sr = $('#kn-sr');
    if (sr) sr.textContent = msg;
  }

  function bindChrome() {
    const helpBtn = $('#kn-help-btn');
    const helpOv = $('#kn-help-overlay');
    const helpClose = $('#kn-help-close');
    const helpOk = $('#kn-help-ok');
    const muteBtn = $('#kn-mute-btn');

    const closeHelp = () => {
      rt.helpOpen = false;
      if (helpOv) helpOv.hidden = true;
      if (helpBtn) helpBtn.focus();
    };
    const openHelp = () => {
      SFX.click();
      rt.helpOpen = true;
      if (helpOv) helpOv.hidden = false;
      if (helpClose) helpClose.focus();
    };

    if (helpBtn) helpBtn.addEventListener('click', openHelp);
    if (helpClose) helpClose.addEventListener('click', closeHelp);
    if (helpOk) helpOk.addEventListener('click', closeHelp);
    if (helpOv) helpOv.addEventListener('click', (e) => { if (e.target === helpOv) closeHelp(); });
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const m = SFX.toggleMute();
        muteBtn.setAttribute('aria-pressed', String(m));
        const ico = $('#kn-mute-ico');
        const txt = $('#kn-mute-txt');
        if (ico) ico.textContent = m ? '🔇' : '🔊';
        if (txt) txt.textContent = m ? 'Muted' : 'Sound';
      });
    }
  }

  window.addEventListener('resize', () => {
    if (rt.canvas && document.body.contains(rt.canvas)) {
      sizeCanvas();
      drawKitchenScene();
    }
  });

  /* ---------------- shift setup ---------------- */
  function newShift() {
    clearTimers();
    const pairs = shuffle(PAIRS.slice());
    const flvs = shuffle(FLAVOURS.slice());
    state.souls = [];
    for (let i = 0; i < SOULS_PER_SHIFT; i++) {
      const p = pairs[i % pairs.length];
      const cols = rnd(2) ? [...p.cols].reverse() : [...p.cols];
      state.souls.push({ flavour: flvs[i % flvs.length], colours: cols, dish: p.dish });
    }
    state.idx = 0;
    state.wrong = 0;
    state.wrongThis = 0;
    state.lost = 0;
    state.right = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.notice = '';
    state.lastDish = '';
    rt.frozen = {};
    SFX.click();
    startSoul();
  }

  function startSoul() {
    clearTimers();
    if (state.idx >= state.souls.length) { screenEnd(); return; }
    state.pot = [];
    state.wrongThis = 0;
    state.notice = '';
    rt.frozen = {};
    rt.lastMood = 'neutral';

    if (FREEZE_ROUNDS.includes(state.idx)) {
      state.phase = 'frozen';
      state.warmed = false;
      rt.warmStartMs = Date.now();
      rt.frostGust = 1;
      SFX.potFreeze();
      spawnFX(0.88, 0.52, '#D4F2FF', 22, 'snow');
      screenFrozenPot();
      rt.warmTimer = setTimeout(() => {
        if (!state.warmed && state.phase === 'frozen') {
          state.lost++;
          state.streak = 0;
          state.phase = 'ruined';
          SFX.ruined();
          screenRuined('Zapada’s breath froze the pot solid — it cracked before you could warm it.', true);
        }
      }, WARM_MS);
    } else {
      state.phase = 'round';
      state.warmed = true;
      screenRound();
      startFrost();
    }
  }

  function startFrost() {
    clearTimers();
    rt.frostTimer = setInterval(() => {
      if (state.phase !== 'round') return;
      const ids = shuffle(COLOURS.map(c => c.id));
      const toFreeze = ids.slice(0, 3);
      const now = Date.now();
      toFreeze.forEach(id => {
        rt.frozen[id] = now + FROST_MS;
        const th = setTimeout(() => {
          if (rt.frozen[id] && rt.frozen[id] <= Date.now() + 30) {
            delete rt.frozen[id];
            if (state.phase === 'round') updateShelfDOM();
          }
        }, FROST_MS);
        rt.thawTimers.push(th);
      });
      rt.frostGust = 1;
      SFX.frostBreath();
      spawnFX(0.88, 0.55, '#D4F2FF', 12, 'snow');
      updateShelfDOM();
    }, FROST_EVERY);
  }

  /* ---------------- order & jar shelf DOM ---------------- */
  function orderBarHTML(s) {
    return `
      <div class="kn-order-bar" id="kn-order-bar">
        <div class="kn-order-left">
          <span class="kn-soul-flavour">${esc(s.flavour)}</span>
          <span class="kn-soul-sub">Match both soul colours into the pot (${state.pot.length}/2 added)</span>
        </div>
        <div class="kn-order-chips">
          ${s.colours.map(id => {
            const cc = col(id);
            const added = state.pot.includes(id);
            return `<span class="kn-colour-chip ${added ? 'is-in-pot' : ''}" data-order-col="${id}">
              <span class="kn-colour-swatch" style="background:${cc.hex}"></span>
              <span>${esc(cc.name)}${added ? ' ✓' : ''}</span>
            </span>`;
          }).join('<span class="kn-plus">+</span>')}
        </div>
        <div class="kn-strikes" aria-label="Soul stability: ${3 - state.wrongThis} of 3 left">
          <span>Steady:</span>
          ${[0, 1, 2].map(i => `<span class="kn-strike-dot ${i < state.wrongThis ? 'is-lost' : ''}"></span>`).join('')}
        </div>
      </div>`;
  }

  function jarGridHTML() {
    return COLOURS.map(c => {
      const used = state.pot.includes(c.id);
      const fr = !!rt.frozen[c.id];
      return `
        <button class="kn-jar-btn ${used ? 'is-used' : ''} ${fr ? 'is-frost' : ''}" type="button" data-col="${c.id}" ${used || fr ? 'disabled' : ''} aria-label="${esc(c.name)} jar${used ? ', already in pot' : fr ? ', frosted over' : ''}">
          <kbd class="kn-kbd">${c.key}</kbd>
          <span class="kn-jar-vessel" style="--jar-hex:${c.hex}" aria-hidden="true"></span>
          <span class="kn-jar-name">${esc(c.name)}</span>
          ${fr ? '<span class="kn-jar-tag is-frost">❄ frost</span>' : used ? '<span class="kn-jar-tag is-used">✓ in pot</span>' : ''}
        </button>`;
    }).join('');
  }

  function updateShelfDOM() {
    const grid = $('#kn-jar-grid');
    if (grid) {
      grid.innerHTML = jarGridHTML();
      bindJars();
    }
    const s = state.souls[state.idx];
    const bar = $('#kn-order-bar');
    if (bar && s) bar.outerHTML = orderBarHTML(s);

    const frozenCount = Object.keys(rt.frozen).length;
    const zTile = $('#kn-hud-zapada');
    const zStat = $('#kn-zap-status');
    const fPill = $('#kn-frost-pill');
    if (zTile) zTile.classList.toggle('is-frost-alert', frozenCount > 0);
    if (zStat) zStat.textContent = frozenCount > 0 ? `${frozenCount} jars iced` : 'Dozy & calm';
    if (fPill) fPill.hidden = frozenCount === 0;

    const msg = $('#kn-msg');
    if (msg) {
      msg.textContent = state.notice || (frozenCount > 0
        ? 'Zapada exhaled in his sleep — three jars are frosted for a moment.'
        : 'Remy only sees the colours. Spoon the matching two jars into the pot.');
    }
    const comp = $('#kn-companion');
    if (comp) {
      comp.classList.toggle('is-warn', rt.lastMood === 'warn');
      comp.classList.toggle('is-ice', rt.lastMood !== 'warn' && frozenCount > 0);
    }
    if (reducedMotion) drawKitchenScene();
  }

  function screenRound() {
    state.phase = 'round';
    const s = state.souls[state.idx];
    if (!s) { screenEnd(); return; }

    mountShell(`
      <div class="kn-parchment">
        ${orderBarHTML(s)}
        <div class="kn-companion" id="kn-companion">
          ${remyMini('kn-companion-face')}
          <p class="kn-companion-line" id="kn-msg">${esc(state.notice || 'Remy only sees the colours. Spoon the matching two jars into the pot.')}</p>
        </div>
        <div class="kn-jar-grid" id="kn-jar-grid" role="group" aria-label="Soul colour spice jars">
          ${jarGridHTML()}
        </div>
      </div>`);

    bindJars();
  }

  function handleJarPick(id, btnEl) {
    if (state.phase !== 'round') return;
    if (rt.frozen[id]) {
      rt.lastMood = 'ice';
      state.notice = 'Too cold to touch — wait a moment for the frost to melt.';
      SFX.frostBreath();
      updateShelfDOM();
      return;
    }
    const s = state.souls[state.idx];
    if (!s) return;

    if (s.colours.includes(id) && !state.pot.includes(id)) {
      state.pot.push(id);
      state.notice = '';
      rt.lastMood = 'neutral';
      SFX.spoon(state.pot.length);
      spawnFX(0.5, 0.56, col(id).hex, 16, 'spark');
      if (state.pot.length >= s.colours.length) {
        state.phase = 'serve';
        state.lastDish = s.dish || 'Soul Broth';
        clearTimers();
        rt.serveGlow = 1;
        SFX.serve();
        spawnFX(0.5, 0.34, col(s.colours[0]).hex, 14, 'spark');
        spawnFX(0.5, 0.34, col(s.colours[1]).hex, 14, 'spark');
        screenServe();
      } else {
        state.notice = `Good — ${col(id).name} is simmering. Now add the second colour.`;
        announce(`Added ${col(id).name} to the pot.`);
        updateShelfDOM();
      }
    } else if (!state.pot.includes(id)) {
      state.wrong++;
      state.wrongThis++;
      state.streak = 0;
      rt.lastMood = 'warn';
      rt.shake = 1;
      SFX.shudder();
      if (state.wrongThis >= 3) {
        state.lost++;
        state.phase = 'ruined';
        clearTimers();
        SFX.ruined();
        screenRuined('Three wrong jars. The soul shudders, dims, and slips back into the dark.', false);
        return;
      }
      state.notice = `That isn't one of its colours. The soul shudders (${state.wrongThis}/3).`;
      announce(state.notice);
      updateShelfDOM();
      const bar = $('#kn-order-bar');
      if (bar) { bar.classList.remove('is-shudder'); void bar.offsetWidth; bar.classList.add('is-shudder'); }
      if (btnEl) { btnEl.classList.remove('is-wrong'); void btnEl.offsetWidth; btnEl.classList.add('is-wrong'); }
    }
  }

  function bindJars() {
    root.querySelectorAll('.kn-jar-btn').forEach(btn => {
      btn.addEventListener('click', () => handleJarPick(btn.dataset.col, btn));
    });
  }

  /* ---------------- frozen pot screen (3rd & 6th soul) ---------------- */
  function screenFrozenPot() {
    const s = state.souls[state.idx];
    mountShell(`
      <div class="kn-parchment">
        ${s ? orderBarHTML(s) : ''}
        <div class="kn-frozen-box">
          <div class="kn-zapada-face">${zapadaPortrait('calm')}</div>
          <div>
            <span class="rel-badge soon">❄ Zapada rolled over in his sleep</span>
            <h2 class="section-title" style="margin-top:6px">Zapada's breath just froze the pot!</h2>
            <p class="about">A white bloom of frost crawls across the iron rim. Warm it over the embers before it cracks!</p>
            <div class="kn-warm-row"><b id="kn-warm-sec">${(WARM_MS / 1000).toFixed(1)}s left</b></div>
            <div class="kn-warm-track" aria-label="Time left to warm the pot">
              <div class="kn-warm-fill" id="kn-warm-fill"></div>
            </div>
            <div class="kn-actions">
              <button class="btn primary" type="button" id="kn-warm">🔥 Warm the pot over the embers</button>
            </div>
          </div>
        </div>
      </div>`);

    const warmBtn = $('#kn-warm');
    if (warmBtn) {
      warmBtn.addEventListener('click', () => {
        if (state.warmed || state.phase !== 'frozen') return;
        state.warmed = true;
        clearTimers();
        rt.warmBurst = 1;
        rt.frostGust = 0;
        SFX.warmPot();
        spawnFX(0.5, 0.65, '#F7B742', 20, 'spark');
        spawnFX(0.5, 0.58, '#E4F4FC', 12, 'spark');
        state.notice = 'The frost hisses away in a puff of steam. Back to the jars!';
        rt.lastMood = 'neutral';
        announce('Pot warmed! Back to cooking.');
        screenRound();
        startFrost();
      });
    }
  }

  /* ---------------- served / ruined screens ---------------- */
  function screenServe() {
    const s = state.souls[state.idx];
    state.right++;
    state.streak++;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.idx++;
    const line = REMY_SERVE_LINES[(state.right - 1) % REMY_SERVE_LINES.length];

    mountShell(`
      <div class="kn-parchment">
        <div class="kn-result-grid">
          <div class="kn-result-face">${remyPortrait('happy')}</div>
          <div>
            <span class="rel-badge">✦ Served · ${esc((s && s.dish) || 'Soul Broth')}</span>
            <h2 class="section-title" style="margin-top:6px">The soul brightens at the counter.</h2>
            <p class="about">${s ? s.colours.map(id => `<b>${esc(col(id).name)}</b>`).join(' and ') : 'Perfect colours'} — exact match. ${esc(line)}</p>
            <div class="kn-pill-row">
              <span class="kn-pill is-gold">Served right: ${state.right}</span>
              <span class="kn-pill is-blue">Lost: ${state.lost}</span>
              <span class="kn-pill is-vio">Streak: ${state.streak}×</span>
            </div>
            <div class="kn-actions">
              <button class="btn primary" type="button" id="kn-next">${state.idx >= state.souls.length ? 'Finish the shift' : 'Next soul'}</button>
            </div>
          </div>
        </div>
      </div>`);

    $('#kn-next').addEventListener('click', () => { SFX.click(); startSoul(); });
  }

  function screenRuined(why, potFroze) {
    clearTimers();
    mountShell(`
      <div class="kn-parchment">
        <div class="kn-result-grid">
          <div class="kn-result-face">${potFroze ? zapadaPortrait('calm') : remyPortrait('calm')}</div>
          <div>
            <span class="rel-badge soon">Dish lost</span>
            <h2 class="section-title" style="margin-top:6px">The soul slips back into the dark.</h2>
            <p class="about">${esc(why)} Remy says nothing for a moment. “They will come back around,” he says at last. “They always do. Cook the next one properly.”</p>
            <div class="kn-pill-row">
              <span class="kn-pill is-gold">Served right: ${state.right}</span>
              <span class="kn-pill is-pink">Lost: ${state.lost}</span>
            </div>
            <div class="kn-actions">
              <button class="btn primary" type="button" id="kn-next">${state.idx + 1 >= state.souls.length ? 'Finish the shift' : 'Next soul'}</button>
            </div>
          </div>
        </div>
      </div>`);

    $('#kn-next').addEventListener('click', () => {
      SFX.click();
      state.idx++;
      if (state.idx >= state.souls.length) screenEnd();
      else startSoul();
    });
  }

  /* ---------------- shift complete (exact rewards preserved) ---------------- */
  function screenEnd() {
    clearTimers();
    state.phase = 'end';
    const beforeR = App.getMeter('remy', 'friendship');
    App.setMeter('remy', 'friendship', beforeR + 2);
    App.trackPlay('remy');
    const afterR = App.getMeter('remy', 'friendship');

    const zapadaBonus = state.lost === 0;
    const beforeZ = App.getMeter('zapada', 'friendship');
    let afterZ = beforeZ;
    if (zapadaBonus) {
      App.setMeter('zapada', 'friendship', beforeZ + 1);
      afterZ = App.getMeter('zapada', 'friendship');
    }
    const paid = Orion.addWallet(35);
    SFX.coins();
    spawnFX(0.5, 0.45, '#F5CE62', 22, 'spark');

    mountShell(`
      <div class="kn-parchment">
        <div class="kn-result-grid">
          <div class="kn-result-face">${remyPortrait('happy')}</div>
          <div>
            <span class="rel-badge">${zapadaBonus ? '✦ Flawless shift!' : 'Chef Remy’s kitchen'}</span>
            <h2 class="section-title" style="margin-top:6px">Remy wipes the last pot and counts out the old coins.</h2>
            <p class="about">${state.right} of ${state.souls.length} souls served right${state.lost ? `, ${state.lost} lost` : ', none lost'}. “You see them properly,” Remy says. “Most people don’t.” He slides <b>$35</b> in old underworld coins across the counter — Orion will change them for you upstairs.</p>
            <p class="about"><b>+2% friendship with Remy</b> (${beforeR > 0 ? '+' : ''}${beforeR}% → ${afterR > 0 ? '+' : ''}${afterR}%).</p>
            <div class="kn-zapada-bonus">
              ${zapadaMini()}
              <span>${zapadaBonus
                ? `Not a single dish ruined, so Zapada’s frost didn’t cost you — <b>+1% friendship with Zapada</b> (${beforeZ > 0 ? '+' : ''}${beforeZ}% → ${afterZ > 0 ? '+' : ''}${afterZ}%).`
                : 'A dish was ruined this shift, so Zapada stays fast asleep to you this time.'}</span>
            </div>
            <div class="kn-stats-row">
              <div class="kn-stat-box"><span>Served</span><b>${state.right} / ${SOULS_PER_SHIFT}</b></div>
              <div class="kn-stat-box"><span>Best streak</span><b>${state.bestStreak}×</b></div>
              <div class="kn-stat-box"><span>Earned</span><b>+$35</b></div>
              <div class="kn-stat-box"><span>Your purse</span><b>$${paid}</b></div>
            </div>
            <div class="kn-actions">
              <button class="btn primary" type="button" id="kn-again">Another shift</button>
              <a class="btn ghost" href="underworld.html">Back to the Underworld ${arrowIco()}</a>
            </div>
          </div>
        </div>
      </div>`);

    $('#kn-again').addEventListener('click', newShift);
  }

  /* ---------------- intro screen ---------------- */
  function screenIntro() {
    clearTimers();
    state.phase = 'intro';
    const remyF = App.getMeter('remy', 'friendship');
    const zapF = App.getMeter('zapada', 'friendship');

    mountShell(`
      <div class="kn-parchment">
        <div class="kn-intro-grid">
          <div>
            <span class="rel-badge soon">The Underworld · Copper Hearth</span>
            <h2 class="section-title" style="margin-top:6px">Dinner time in the Underworld</h2>
            <p class="about">The root staircase ends in Chef Remy’s kitchen, all copper pans and a hearth that never goes out. Soulless, he only sees people by their soul colours — and the souls in the Underworld are lining up at the counter. “Cook for them,” Remy says. “Each one is two colours. You’ll see.”</p>
            <div class="kn-rule-cards">
              <div class="kn-rule-card"><b>1. Match 2 colours</b>Spoon the two jars that match the arriving soul. Three wrongs lose the dish.</div>
              <div class="kn-rule-card"><b>2. Mind the frost</b>Sleeping Zapada frosts 3 jars at a time — wait for them to thaw or pick the other.</div>
              <div class="kn-rule-card"><b>3. Warm the pot</b>On the 3rd &amp; 6th soul, Zapada freezes the cauldron. Warm it before it cracks!</div>
            </div>
            <p class="about">Serve 8 souls to earn <b>$35</b> and <b>+2% friendship with Remy</b> — plus <b>+1% with Zapada</b> if not a single dish is ruined.</p>
            <div class="kn-actions">
              <button class="btn primary" type="button" id="kn-start">Tie on the apron</button>
              <a class="btn ghost" href="character.html?id=remy">Meet Chef Remy ${arrowIco()}</a>
            </div>
            <div class="kn-pill-row">
              <span class="kn-pill is-gold">🪙 Purse: $${Orion.getWallet()}</span>
              <span class="kn-pill is-vio">Remy: ${remyF > 0 ? '+' : ''}${remyF}%</span>
              <span class="kn-pill is-blue">Zapada: ${zapF > 0 ? '+' : ''}${zapF}%</span>
            </div>
          </div>

          <div class="kn-titans-hero">
            <div class="kn-duo-frames">
              <div class="kn-hero-frame">${remyPortrait('calm')}</div>
              <div class="kn-hero-frame is-sub">${zapadaPortrait('calm')}</div>
            </div>
            <p class="kn-quote">“And don’t wake him,” Remy adds, quietly. “He hasn’t slept this well in an age.”</p>
            <span class="kn-pill is-vio">Chef Remy &amp; Zapada</span>
          </div>
        </div>
      </div>`);

    $('#kn-start').addEventListener('click', newShift);
  }

  /* ---------------- global keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.body.classList.contains('modal-open')) return;

    const k = e.key;
    const low = k.toLowerCase();

    if (k === 'Escape' && rt.helpOpen) {
      e.preventDefault();
      const closeBtn = $('#kn-help-close');
      if (closeBtn) closeBtn.click();
      return;
    }
    if (low === 'h' || k === '?') {
      e.preventDefault();
      const btn = rt.helpOpen ? $('#kn-help-close') : $('#kn-help-btn');
      if (btn) btn.click();
      return;
    }
    if (low === 'm') {
      e.preventDefault();
      const mBtn = $('#kn-mute-btn');
      if (mBtn) mBtn.click();
      return;
    }
    if (rt.helpOpen) return;

    if (state.phase === 'round') {
      const match = COLOURS.find(c => c.key === k);
      if (match) {
        e.preventDefault();
        const btn = root.querySelector(`.kn-jar-btn[data-col="${match.id}"]`);
        handleJarPick(match.id, btn);
        return;
      }
    }

    if (state.phase === 'frozen' && (k === ' ' || k === 'Enter')) {
      e.preventDefault();
      const wBtn = $('#kn-warm');
      if (wBtn) wBtn.click();
      return;
    }

    if ((state.phase === 'serve' || state.phase === 'ruined') && (k === ' ' || k === 'Enter')) {
      e.preventDefault();
      const nBtn = $('#kn-next');
      if (nBtn) nBtn.click();
    }
  });

  /* ---------------- saved progress (App.gameLoad / gameTrack / gameOver) ---------------- */
  const savedRun = App.gameLoad(SAVE_KEY);
  let resumed = false;
  if (
    savedRun &&
    Array.isArray(savedRun.souls) &&
    savedRun.souls.length > 0 &&
    savedRun.idx < savedRun.souls.length &&
    (savedRun.phase === 'round' || savedRun.phase === 'serve' || savedRun.phase === 'frozen')
  ) {
    Object.assign(state, savedRun, { notice: '', warmed: savedRun.phase !== 'frozen' });
    if (!Array.isArray(state.pot)) state.pot = [];
    if (typeof state.streak !== 'number') state.streak = 0;
    if (typeof state.bestStreak !== 'number') state.bestStreak = 0;
    resumed = true;
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed) {
    if (state.phase === 'serve') {
      /* On resume from serve, advance cleanly to next soul */
      startSoul();
    } else if (state.phase === 'frozen') {
      startSoul();
    } else {
      screenRound();
      startFrost();
    }
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
