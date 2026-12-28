/* ============================================================
   CATCH THE CRIMINAL — Police Station minigame (indie rebuild)
   ------------------------------------------------------------
   All original rules preserved:
   - Study Jake's photo for 30 seconds (STUDY_MS = 30000), or
     skip early when ready.
   - Pick the exact match out of a 6-suspect lineup (1 match +
     5 decoys, each differing in exactly 1 feature).
   - Win:
     - Daily cap: DAY_CAP = 3 wins/day in 'town-of-nowhere-jake-case-v1'.
     - When under cap: +5 friendship with Jake (REWARD = 5) and
       App.trackPlay('jake') (5 plays/day → +2% love).
     - Unlocks the Jake & you duo Polaroid in #photo-card / #reward-photo.
     - Town Hall payout via Orion.flow: $70 + Orion gossip (+1% Orion friend).
   - Save/resume via App.gameLoad('police'), App.gameTrack, App.gameOver.
   - Preserves window.__police = state.
   ============================================================ */
(() => {
  const root = document.getElementById('police-game');
  if (!root) return;

  /* ---------------- safe helpers ---------------- */
  const $ = (s, scope = root) => scope.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (arr, not) => {
    let v;
    do { v = arr[rnd(arr.length)]; } while (not !== undefined && v === not);
    return v;
  };
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const safeApp = window.App || {};
  const getMeter = (id, key) => (typeof safeApp.getMeter === 'function' ? safeApp.getMeter(id, key) : 0);
  const setMeter = (id, key, val) => { if (typeof safeApp.setMeter === 'function') safeApp.setMeter(id, key, val); };
  const trackPlay = (id) => { if (typeof safeApp.trackPlay === 'function') safeApp.trackPlay(id); };
  const getPortrait = (c, opts) => {
    if (c && typeof safeApp.portrait === 'function') return safeApp.portrait(c, opts);
    const ch = (c && c.name ? c.name.slice(0, 1) : '?').toUpperCase();
    return `<div style="width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:1.7rem;background:#CFE6F7;color:#223B59">${esc(ch)}</div>`;
  };
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);

  /* ---------------- exact persistence & cap constants ---------------- */
  const STORE = 'town-of-nowhere-jake-case-v1';
  const SAVE_KEY = 'police';
  const MUTE_KEY = 'town-of-nowhere-pol-mute-v1';
  const DAY_CAP = 3;      // +5 each win, up to 3 wins a day
  const REWARD = 5;
  const STUDY_MS = 30000;

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || '{}') || {};
      if (s.day !== todayStr()) { s.day = todayStr(); s.wins = 0; }
      s.wins = s.wins || 0;
      s.totalWins = s.totalWins || 0;
      return s;
    } catch (e) { return { day: todayStr(), wins: 0, totalWins: 0 }; }
  }
  function save(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} }

  /* ---------------- enriched cases & witness clues ---------------- */
  const CASES = [
    { code: 'CASE #04', title: 'The Fountain Coin Bandit',       where: 'Town Fountain',   witness: 'The fountain statue claims it saw nothing. A pigeon disagrees.', tip: 'Check the hairline and what sits around the eyes.' },
    { code: 'CASE #07', title: 'The Great Tulip Heist',          where: 'Flower Shop',     witness: 'Rosie\'s bunny chased them two blocks before stopping for clover.', tip: 'Notice their expression — smug smirks give thieves away.' },
    { code: 'CASE #11', title: 'The Missing Kettle Lid',         where: 'Police Station',  witness: 'It vanished right off the nine-year kettle. Jake is taking it personally.', tip: 'Skin tone and hair colour are the quickest anchors.' },
    { code: 'CASE #15', title: 'The Midnight Accordionist',      where: 'High Street',     witness: 'Played three mournful waltzes at 2 a.m., then bolted down an alley.', tip: 'Pay close attention to any headwear or facial hair.' },
    { code: 'CASE #19', title: 'The Counterfeit Hall Pass',      where: 'Nowhere School',  witness: 'Signed "Totally Prof. Figg" in glittery gold ink.', tip: 'Compare eye colour carefully before committing.' },
    { code: 'CASE #22', title: 'The Stolen Blueberry Tart',      where: 'Remy\'s Kitchen', witness: 'Left a single polite thank-you note on the windowsill.', tip: 'Look closely at the mouth shape and accessories.' },
    { code: 'CASE #26', title: 'The Pigeon Cake Caper',          where: 'Town Square',     witness: 'Miss Possie\'s pigeons are furious and off schedule.', tip: 'Study all six traits — every decoy changes only ONE.' },
    { code: 'CASE #31', title: 'The Lighthouse Paint Prank',     where: 'Blue Lighthouse', witness: 'Painted a tiny moustache on the front door in sky-blue enamel.', tip: 'Don\'t forget the hair style silhouette.' },
    { code: 'CASE #35', title: 'The Unreturned Bookmark',        where: 'The Library',     witness: 'Talia fined them three cents per minute. They ran.', tip: 'Tick off the five traits on your checklist below.' },
    { code: 'CASE #38', title: 'The Rogue Weathervane Turner',   where: 'Town Hall Roof',  witness: 'Spun the rooster west until Orion\'s laundry got rained on.', tip: 'Eye colour and mouth expression are easy to overlook.' },
    { code: 'CASE #42', title: 'The Acorn Doorstep Mystery',     where: 'Library Steps',   witness: 'Piled forty acorns in a neat pyramid, then waved at Jake.', tip: 'Scan top to bottom: hair, eyes, mouth, accessory.' },
    { code: 'CASE #47', title: 'The Sidewalk Chalk Phantom',     where: 'Bakery Lane',     witness: 'Drew an extraordinarily flattering portrait of Maggie\'s goose.', tip: 'Take your time — you have a full thirty seconds.' },
  ];

  /* ---------------- enriched suspect features ---------------- */
  const FEATS = {
    skin:      ['#F8E0C7', '#EFC9A4', '#D2A074', '#B47D54', '#86583A'],
    hairColor: ['#2E2A33', '#6B3F2A', '#D9A441', '#B5482E', '#9A9A9E', '#4F3A65', '#C2744E'],
    hairStyle: ['short', 'long', 'bun', 'curly', 'bob', 'spiky', 'braids'],
    eyes:      ['#3E8E4E', '#3C6ED6', '#8A5A22', '#7A4FB0', '#2E7E8A'],
    mouth:     ['smile', 'frown', 'smirk', 'open', 'whistle'],
    acc:       ['none', 'glasses', 'beanie', 'moustache', 'eyepatch', 'scarf', 'freckles'],
  };
  const FEAT_KEYS = ['skin', 'hairColor', 'hairStyle', 'eyes', 'mouth', 'acc'];
  const FEAT_LABEL = {
    skin: 'skin tone',
    hairColor: 'hair colour',
    hairStyle: 'hair style',
    eyes: 'eye colour',
    mouth: 'mouth expression',
    acc: 'accessory / mark',
  };

  function newSuspect() {
    const f = {};
    FEAT_KEYS.forEach(k => { f[k] = pick(FEATS[k]); });
    f.no = 100 + rnd(900);
    return f;
  }
  function variant(target, key) {
    const f = Object.assign({}, target);
    f[key] = pick(FEATS[key], target[key]);
    f.no = 100 + rnd(900);
    f.diffKey = key;
    return f;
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
        osc.type = opts.type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
        const vol = opts.vol != null ? opts.vol : 0.09;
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
        f.type = opts.filterType || 'highpass';
        f.frequency.value = opts.freq || 2400;
        const g = ac.createGain();
        const t0 = ac.currentTime + (opts.delay || 0);
        const vol = opts.vol != null ? opts.vol : 0.07;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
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
        if (!muted) tone(580, 0.08, { vol: 0.08 });
        return muted;
      },
      shutter() {
        noise(0.055, { freq: 3000, vol: 0.09 });
        tone(920, 0.06, { type: 'sine', endFreq: 1480, vol: 0.06, delay: 0.04 });
      },
      tick(urgent) {
        tone(urgent ? 980 : 720, 0.035, { type: 'triangle', vol: urgent ? 0.065 : 0.035 });
      },
      lineupSlide() {
        noise(0.08, { filterType: 'bandpass', freq: 1400, vol: 0.05 });
        tone(340, 0.1, { type: 'triangle', endFreq: 520, vol: 0.08 });
      },
      arrest() {
        tone(170, 0.08, { type: 'triangle', endFreq: 90, vol: 0.12 }); /* rubber stamp thud */
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, i === 3 ? 0.34 : 0.13, { type: 'triangle', vol: 0.1, delay: 0.09 + i * 0.075 });
        });
      },
      miss() {
        tone(180, 0.08, { type: 'triangle', endFreq: 95, vol: 0.11 });
        tone(330, 0.16, { type: 'triangle', endFreq: 290, vol: 0.09, delay: 0.08 });
        tone(250, 0.28, { type: 'triangle', endFreq: 180, vol: 0.09, delay: 0.22 });
      },
      click() { tone(520, 0.045, { type: 'triangle', vol: 0.05 }); },
    };
  })();

  /* ---------------- enriched SVG face drawing (study photo & mugshot) ---------------- */
  function darken(hex, amt = 0.18) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.round(c * (1 - amt))).toString(16).padStart(2, '0');
    return `#${f(r)}${f(g)}${f(b)}`;
  }

  function faceSVG(f, mode = 'mugshot') {
    const O = '#3A2A24';
    const { skin, hairColor: hc, hairStyle, eyes, mouth, acc } = f;

    let hairBack = '';
    let hairFront = '';
    if (hairStyle === 'short') {
      hairFront = `<path d="M44 100Q42 30 100 28Q158 30 156 100Q146 64 100 60Q54 64 44 100Z" fill="${hc}" stroke="${O}" stroke-width="2.6"/>`;
    } else if (hairStyle === 'long') {
      hairBack = `<path d="M42 96Q40 28 100 26Q160 28 158 96L168 188Q142 180 136 122Q124 72 100 68Q76 72 64 122Q58 180 32 188Z" fill="${hc}" stroke="${O}" stroke-width="2.6"/>`;
      hairFront = `<path d="M46 92Q54 44 100 42Q146 44 154 92Q138 66 100 64Q62 66 46 92Z" fill="${hc}"/>`;
    } else if (hairStyle === 'bun') {
      hairBack = `<circle cx="100" cy="22" r="18" fill="${hc}" stroke="${O}" stroke-width="2.8"/>`;
      hairFront = `<path d="M44 100Q42 30 100 28Q158 30 156 100Q146 64 100 60Q54 64 44 100Z" fill="${hc}" stroke="${O}" stroke-width="2.6"/>`;
    } else if (hairStyle === 'curly') {
      hairFront = `<g fill="${hc}" stroke="${O}" stroke-width="2.4"><circle cx="60" cy="62" r="22"/><circle cx="100" cy="42" r="26"/><circle cx="140" cy="62" r="22"/><circle cx="44" cy="88" r="16"/><circle cx="156" cy="88" r="16"/></g>`;
    } else if (hairStyle === 'bob') {
      hairBack = `<path d="M40 98Q40 28 100 26Q160 28 160 98L162 152Q144 162 136 146L136 98L64 98L64 146Q56 162 38 152Z" fill="${hc}" stroke="${O}" stroke-width="2.6"/>`;
      hairFront = `<path d="M45 86Q55 46 100 46Q145 46 155 86L146 72Q100 66 54 72Z" fill="${hc}"/>`;
    } else if (hairStyle === 'spiky') {
      hairFront = `<path d="M44 96 L46 58 L64 64 L74 28 L92 54 L104 20 L118 54 L136 30 L142 64 L158 58 L156 96 Q142 66 100 62 Q58 66 44 96 Z" fill="${hc}" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>`;
    } else if (hairStyle === 'braids') {
      hairBack = `<g fill="${hc}" stroke="${O}" stroke-width="2.6"><circle cx="52" cy="134" r="11"/><circle cx="48" cy="152" r="10"/><circle cx="45" cy="170" r="9"/><circle cx="148" cy="134" r="11"/><circle cx="152" cy="152" r="10"/><circle cx="155" cy="170" r="9"/></g>`;
      hairFront = `<path d="M44 100Q42 30 100 28Q158 30 156 100Q146 64 100 60Q54 64 44 100Z" fill="${hc}" stroke="${O}" stroke-width="2.6"/>`;
    }

    let mouthArt = '';
    if (mouth === 'smile') mouthArt = `<path d="M84 140q16 12 32 0" fill="none" stroke="${O}" stroke-width="3.6" stroke-linecap="round"/>`;
    else if (mouth === 'frown') mouthArt = `<path d="M84 148q16-12 32 0" fill="none" stroke="${O}" stroke-width="3.6" stroke-linecap="round"/>`;
    else if (mouth === 'smirk') mouthArt = `<path d="M84 142q16 8 32-4" fill="none" stroke="${O}" stroke-width="3.6" stroke-linecap="round"/>`;
    else if (mouth === 'open') mouthArt = `<ellipse cx="100" cy="146" rx="11" ry="8" fill="#7A2E36" stroke="${O}" stroke-width="3"/>`;
    else if (mouth === 'whistle') mouthArt = `<circle cx="100" cy="145" r="6" fill="#7A2E36" stroke="${O}" stroke-width="3"/>`;

    let accArt = '';
    if (acc === 'glasses') accArt = `<g fill="rgba(255,255,255,.22)" stroke="${O}" stroke-width="3.6"><circle cx="80" cy="106" r="16"/><circle cx="120" cy="106" r="16"/><path d="M96 106h8M64 102l-16-4M136 102l16-4" fill="none"/></g>`;
    else if (acc === 'beanie') accArt = `<path d="M46 86Q46 22 100 22Q154 22 154 86Z" fill="#B5482E" stroke="${O}" stroke-width="3"/><rect x="42" y="78" width="116" height="15" rx="7" fill="#9E3D27" stroke="${O}" stroke-width="3"/><circle cx="100" cy="16" r="10" fill="#F7E8D6" stroke="${O}" stroke-width="3"/>`;
    else if (acc === 'moustache') accArt = `<path d="M80 134q20-12 40 0q-10 9-20 3q-10 6-20-3Z" fill="${hc}" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>`;
    else if (acc === 'eyepatch') accArt = `<circle cx="80" cy="106" r="14" fill="#2E2A33"/><path d="M64 98Q100 84 142 84" stroke="#2E2A33" stroke-width="3.4" fill="none"/>`;
    else if (acc === 'scarf') accArt = `<path d="M56 164 Q100 180 144 164 L148 186 Q100 202 52 186 Z" fill="#C94E66" stroke="${O}" stroke-width="3"/><path d="M118 176 L132 214 L112 216 L104 180 Z" fill="#B03C54" stroke="${O}" stroke-width="2.6"/>`;
    else if (acc === 'freckles') accArt = `<g fill="#8B5136" opacity=".75"><circle cx="67" cy="122" r="2.2"/><circle cx="74" cy="126" r="2"/><circle cx="63" cy="128" r="1.9"/><circle cx="133" cy="122" r="2.2"/><circle cx="126" cy="126" r="2"/><circle cx="137" cy="128" r="1.9"/></g>`;

    const bg = mode === 'alley'
      ? `<rect width="200" height="230" fill="#4C4354"/>
         <g fill="rgba(255,232,175,.14)"><circle cx="34" cy="40" r="18"/><circle cx="168" cy="54" r="22"/><circle cx="156" cy="140" r="14"/></g>
         <rect x="0" y="180" width="200" height="50" fill="rgba(30,22,36,.35)"/>`
      : `<rect width="200" height="230" fill="#E6E0D4"/>
         <g stroke="#CDC5B6" stroke-width="2.8"><path d="M0 46h200M0 92h200M0 138h200M0 184h200"/></g>`;

    const placard = mode === 'alley'
      ? `<rect x="44" y="192" width="112" height="26" rx="4" fill="#FFFDF8" stroke="${O}" stroke-width="2.6"/>
         <text x="100" y="210" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="13" fill="#7A2E24">EXHIBIT A</text>`
      : `<rect x="42" y="190" width="116" height="28" rx="4" fill="#FFFDF8" stroke="${O}" stroke-width="3"/>
         <text x="100" y="210" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="15" fill="${O}">No. ${f.no}</text>`;

    return `
      <svg class="pol-face-svg" viewBox="0 0 200 230" role="img" aria-label="${mode === 'alley' ? 'Photo of suspect' : 'Suspect number ' + f.no}">
        ${bg}
        <path d="M28 230Q32 176 100 168Q168 176 172 230Z" fill="#5E7A9A" stroke="${O}" stroke-width="3.4"/>
        <rect x="86" y="140" width="28" height="28" fill="${darken(skin, 0.08)}"/>
        ${hairBack}
        <ellipse cx="60" cy="112" rx="9" ry="12" fill="${skin}" stroke="${O}" stroke-width="3"/>
        <ellipse cx="140" cy="112" rx="9" ry="12" fill="${skin}" stroke="${O}" stroke-width="3"/>
        <ellipse cx="100" cy="102" rx="54" ry="60" fill="${skin}" stroke="${O}" stroke-width="3.4"/>
        ${hairFront}
        <path d="M66 90q14-6 28 0" fill="none" stroke="${darken(hc, 0.1)}" stroke-width="4" stroke-linecap="round"/>
        <path d="M106 90q14-6 28 0" fill="none" stroke="${darken(hc, 0.1)}" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="80" cy="106" rx="10" ry="12" fill="#FFFDF8"/>
        <ellipse cx="120" cy="106" rx="10" ry="12" fill="#FFFDF8"/>
        <circle cx="80" cy="107" r="5.6" fill="${eyes}"/><circle cx="120" cy="107" r="5.6" fill="${eyes}"/>
        <circle cx="78" cy="105" r="1.8" fill="#FFF"/><circle cx="118" cy="105" r="1.8" fill="#FFF"/>
        <path d="M100 118q-6 10 0 12q6-2 0-12Z" fill="${darken(skin, 0.14)}"/>
        ${mouthArt}
        ${accArt}
        ${placard}
      </svg>`;
  }

  /* ---------------- persistent game state (JSON-safe for App.gameTrack) ---------------- */
  const state = {
    phase: 'intro',
    target: null,
    suspects: [],
    answer: -1,
    won: false,
    deadline: 0,
    gain: 0,
    capped: false,
    caseInfo: CASES[0],
    streak: 0,
  };

  /* transient runtime handles */
  let studyRaf = null;
  let fxRaf = null;
  let lastTickSec = -1;
  let particles = [];
  let helpOpen = false;

  function stopStudyRaf() {
    if (studyRaf) { cancelAnimationFrame(studyRaf); studyRaf = null; }
  }

  function spawnConfetti() {
    if (reducedMotion()) return;
    const canvas = $('#pol-fx-canvas');
    if (!canvas) return;
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 300;
    const cols = ['#F3C24D', '#9FD99A', '#CFE6F7', '#F9D3DD', '#E3D7F7'];
    for (let i = 0; i < 34; i++) {
      particles.push({
        x: w * 0.5 + (Math.random() - 0.5) * 160,
        y: h * 0.35 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 5.2,
        vy: -2.5 - Math.random() * 3.5,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 0.25,
        life: 1,
        col: cols[i % cols.length],
      });
    }
    if (fxRaf) return;
    const step = () => {
      const c = $('#pol-fx-canvas');
      if (!c) { fxRaf = null; return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = c.clientWidth || 1, ch = c.clientHeight || 1;
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) {
        c.width = Math.round(cw * dpr);
        c.height = Math.round(ch * dpr);
      }
      const ctx = c.getContext('2d');
      if (!ctx) { fxRaf = null; return; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.14; p.rot += p.vrot; p.life -= 0.022;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        ctx.fillRect(-4, -3, 8, 6);
        ctx.restore();
      }
      if (particles.length > 0) fxRaf = requestAnimationFrame(step);
      else fxRaf = null;
    };
    fxRaf = requestAnimationFrame(step);
  }

  /* ---------------- shared shell: topbar + HUD + help ---------------- */
  function topbarHTML(text, tone = '') {
    const muteLabel = SFX.isMuted() ? '🔇 Sound off' : '🔊 Sound on';
    return `
      <div class="pol-topbar">
        <span class="pol-status-pill ${tone}">
          <span class="pol-status-dot" aria-hidden="true"></span>
          <span>${esc(text)}</span>
        </span>
        <div class="pol-tools">
          <button class="pol-tool-btn" type="button" id="pol-help-btn" aria-label="How to play (shortcut H)">? How to play</button>
          <button class="pol-tool-btn" type="button" id="pol-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="Toggle sound effects (shortcut M)">${muteLabel}</button>
        </div>
      </div>`;
  }

  function hudHTML() {
    const s = load();
    const jf = getMeter('jake', 'friendship');
    return `
      <div class="pol-hud" role="region" aria-label="Police station status">
        <div class="pol-hud-tile">
          <span class="pol-hud-label">Today's Catches</span>
          <span class="pol-hud-val">
            <span>${s.wins} / ${DAY_CAP}</span>
            <span class="pol-badges" aria-hidden="true">${[0, 1, 2].map(i => `<span class="pol-badge-pip ${i < s.wins ? 'is-on' : ''}"></span>`).join('')}</span>
          </span>
          <span class="pol-hud-sub">+${REWARD} Jake friend each</span>
        </div>
        <div class="pol-hud-tile">
          <span class="pol-hud-label">Jake Friend</span>
          <span class="pol-hud-val">${jf > 0 ? '+' : ''}${jf}%</span>
          <span class="pol-hud-sub">Commendations</span>
        </div>
        <div class="pol-hud-tile">
          <span class="pol-hud-label">Purse</span>
          <span class="pol-hud-val">$${getWallet()}</span>
          <span class="pol-hud-sub">+$70 at Town Hall</span>
        </div>
        <div class="pol-hud-tile">
          <span class="pol-hud-label">Case Streak</span>
          <span class="pol-hud-val">${state.streak}</span>
          <span class="pol-hud-sub">${s.totalWins || 0} total closed</span>
        </div>
      </div>`;
  }

  function wireShellTools() {
    const hb = $('#pol-help-btn');
    const mb = $('#pol-mute-btn');
    if (hb) hb.addEventListener('click', () => { SFX.click(); helpOpen = true; renderHelpOverlay(); });
    if (mb) mb.addEventListener('click', () => {
      const m = SFX.toggleMute();
      mb.setAttribute('aria-pressed', m ? 'true' : 'false');
      mb.textContent = m ? '🔇 Sound off' : '🔊 Sound on';
    });
  }

  function renderHelpOverlay() {
    const old = $('#pol-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="pol-help-back" id="pol-help-back" role="dialog" aria-modal="true" aria-labelledby="pol-help-title">
        <div class="pol-help-box">
          <button class="pol-close-btn" type="button" id="pol-help-close" aria-label="Close how to play">✕</button>
          <span class="rel-badge soon">how to play</span>
          <h2 class="section-title" id="pol-help-title" style="margin-top:6px">Catch the criminal for Jake</h2>
          <ol class="pol-help-list">
            <li><b>Study Exhibit A (30 seconds):</b> Memorise every detail — skin tone, hair colour, hair style, eye colour, mouth expression, and accessory/mark. Click “Show the lineup” whenever you feel ready.</li>
            <li><b>Pick the exact match (A–F):</b> Five decoys in the lineup are nearly identical, each changed in <b>exactly one feature</b>. Only one is the culprit!</li>
            <li><b>Rewards:</b> Up to <b>3 catches a day</b> earn <b>+5 friendship with Jake</b> (and unlock the station duo Polaroid!). You can also collect a <b>$70</b> arrest bounty from Orion at the Town Hall (+1% Orion friendship).</li>
          </ol>
          <p class="about" style="font-size:.82rem;color:#6B4433"><b>Keyboard shortcuts:</b> <b>Space / Enter</b> jumps to the lineup, keys <b>1–6</b> or <b>A–F</b> pick a suspect, <b>H</b> opens help, <b>M</b> mutes sound.</p>
          <div class="btn-row"><button class="btn primary" type="button" id="pol-help-ok">Back to the desk</button></div>
        </div>
      </div>`;
    const modal = wrap.firstElementChild;
    root.appendChild(modal);
    const close = () => { SFX.click(); helpOpen = false; modal.remove(); };
    $('#pol-help-close', modal).addEventListener('click', close);
    $('#pol-help-ok', modal).addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    $('#pol-help-ok', modal).focus();
  }

  /* ---------------- intro ---------------- */
  function screenIntro() {
    stopStudyRaf();
    const s = load();
    const jake = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.jake) || { id: 'jake', name: 'Jake' };
    root.innerHTML = `
      <div class="pol-shell">
        ${topbarHTML('Police Station · Open case desk')}
        ${hudHTML()}
        <div class="pol-parchment">
          <div class="pol-intro-grid">
            <div>
              <span class="rel-badge soon">Nowhere Police Desk</span>
              <h2 class="section-title" style="margin-top:6px">Jake had the criminal. Then he didn't.</h2>
              <p class="about">He chased a suspect across half of Nowhere this morning, cornered him in an alley — and then, somehow, lost him. What he does have is one clear Polaroid: exact face, exact hair, exact everything.</p>
              <div class="pol-rule-cards">
                <div class="pol-rule-card"><b>1. Study 30 Seconds</b>Memorise hair, eyes, mouth, skin tone &amp; accessory from Exhibit A.</div>
                <div class="pol-rule-card"><b>2. Spot the Match</b>Five decoys each alter just ONE detail. Pick the exact culprit (A–F).</div>
                <div class="pol-rule-card"><b>3. Arrest &amp; Bounty</b>Earn <b>+${REWARD} Jake friend</b> (up to ${DAY_CAP}/day), a station photo, and <b>$70</b> at Town Hall!</div>
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="pol-start">Show me the photo</button>
              </div>
              <p class="pol-meta" style="color:#6B4433;margin-top:10px">Today: <b>${s.wins}</b> of ${DAY_CAP} catches counted · +${REWARD} friendship each</p>
            </div>
            <div class="pol-jake-hero">
              <div class="pol-jake-frame">${getPortrait(jake, { variant: 'calm' })}</div>
              <p class="pol-quote">“I had him. Technically. Don't look at the coffee machine — just look at the photo.”</p>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#pol-start').addEventListener('click', () => { SFX.shutter(); beginRound(); });
  }

  /* ---------------- start round (shuffled 5 single-feature decoys) ---------------- */
  function beginRound() {
    stopStudyRaf();
    state.caseInfo = CASES[rnd(CASES.length)];
    state.target = newSuspect();
    state.suspects = [state.target];

    const keys = FEAT_KEYS.slice();
    for (let i = keys.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    /* five decoys, each differing from target in exactly ONE feature */
    for (let i = 0; i < 5; i++) {
      state.suspects.push(variant(state.target, keys[i]));
    }
    for (let i = state.suspects.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [state.suspects[i], state.suspects[j]] = [state.suspects[j], state.suspects[i]];
    }
    state.answer = state.suspects.indexOf(state.target);
    state.phase = 'study';
    state.won = false;
    state.gain = 0;
    state.capped = false;
    state.deadline = Date.now() + STUDY_MS;
    lastTickSec = -1;
    screenStudy();
  }

  /* ---------------- study screen (30s smooth 60fps countdown) ---------------- */
  function screenStudy() {
    stopStudyRaf();
    const c = state.caseInfo || CASES[0];
    root.innerHTML = `
      <div class="pol-shell">
        ${topbarHTML(`${c.code} · Study Exhibit A`, 'is-live')}
        ${hudHTML()}
        <div class="pol-board">
          <div class="pol-board-grid">
            <div class="pol-exhibit">
              <span class="pol-exhibit-tape" aria-hidden="true"></span>
              <div class="pol-exhibit-img">${faceSVG(state.target, 'alley')}</div>
              <p class="pol-exhibit-cap">${esc(c.where)} — the only photo</p>
            </div>
            <div class="pol-dossier">
              <div class="pol-case-head">
                <span class="rel-badge soon">${esc(c.code)} · ${esc(c.title)}</span>
                <span class="pol-stopwatch" id="pol-watch" aria-live="off">⏱ <span id="pol-count">30</span>s</span>
              </div>
              <h2 class="section-title" style="margin-top:8px">Memorise every feature.</h2>
              <div class="pol-timer-bar" role="progressbar" aria-valuemin="0" aria-valuemax="30" aria-valuenow="30" id="pol-bar">
                <div class="pol-timer-progress" id="pol-fill"></div>
              </div>
              <div class="pol-clue-box">
                <p><b>Witness note:</b> ${esc(c.witness)}</p>
                <p><b>Jake's tip:</b> ${esc(c.tip)}</p>
              </div>
              <div class="pol-checklist" aria-label="Optional mental memory checklist">
                ${['Hair style', 'Hair colour', 'Eye colour', 'Mouth', 'Accessory', 'Skin tone'].map(lbl =>
                  `<button class="pol-check-chip" type="button" aria-pressed="false">○ ${lbl}</button>`
                ).join('')}
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="pol-done">I've got him — show the lineup →</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();

    root.querySelectorAll('.pol-check-chip').forEach(ch => ch.addEventListener('click', () => {
      SFX.click();
      const on = ch.classList.toggle('is-checked');
      ch.setAttribute('aria-pressed', on ? 'true' : 'false');
      ch.textContent = (on ? '✓ ' : '○ ') + ch.textContent.slice(2);
    }));

    $('#pol-done').addEventListener('click', showLineup);

    const tick = () => {
      if (state.phase !== 'study') { studyRaf = null; return; }
      const fill = $('#pol-fill');
      const count = $('#pol-count');
      const watch = $('#pol-watch');
      const bar = $('#pol-bar');
      if (!fill || !document.body.contains(fill)) { studyRaf = null; return; }

      const left = Math.max(0, state.deadline - Date.now());
      const pct = (left / STUDY_MS) * 100;
      const secs = Math.ceil(left / 1000);
      fill.style.width = `${pct}%`;
      if (count) count.textContent = String(secs);
      if (bar) bar.setAttribute('aria-valuenow', String(secs));
      if (watch) watch.classList.toggle('is-urgent', secs <= 6);

      if (secs !== lastTickSec && secs > 0 && secs <= 5) {
        lastTickSec = secs;
        SFX.tick(secs <= 3);
      }

      if (left <= 0) {
        studyRaf = null;
        showLineup();
        return;
      }
      studyRaf = requestAnimationFrame(tick);
    };
    studyRaf = requestAnimationFrame(tick);
  }

  /* ---------------- lineup room (6 suspects A–F) ---------------- */
  function showLineup() {
    if (state.phase !== 'study') return;
    stopStudyRaf();
    SFX.lineupSlide();
    state.phase = 'lineup';
    const c = state.caseInfo || CASES[0];
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

    root.innerHTML = `
      <div class="pol-shell">
        ${topbarHTML(`${c.code} · Lineup room`, 'is-warn')}
        ${hudHTML()}
        <div class="pol-lineup-room" id="pol-lineup-room">
          <canvas class="pol-fx-canvas" id="pol-fx-canvas" aria-hidden="true"></canvas>
          <div class="pol-lineup-head">
            <div>
              <h2>Pick him out — exactly.</h2>
              <p class="hand" style="margin:2px 0 0;color:#F3DCBA">One of them is the suspect from Exhibit A. The other five are nearly him.</p>
            </div>
            <span class="rel-badge">Keys A–F or 1–6</span>
          </div>
          <div class="pol-mug-grid" role="group" aria-label="Lineup of six suspects">
            ${state.suspects.map((f, i) => `
              <button class="pol-mug-btn" type="button" data-i="${i}" aria-label="Suspect ${letters[i]}, booking number ${f.no}">
                ${faceSVG(f, 'mugshot')}
                <span class="pol-mug-letter">${letters[i]}</span>
              </button>`).join('')}
          </div>
        </div>
        <div id="pol-inline-result"></div>
      </div>`;
    wireShellTools();

    root.querySelectorAll('.pol-mug-btn').forEach(btn => {
      btn.addEventListener('click', () => choose(parseInt(btn.dataset.i, 10)));
    });
  }

  /* ---------------- evaluate choice ---------------- */
  function findDiffFeature(target, picked) {
    if (picked && picked.diffKey && FEAT_LABEL[picked.diffKey]) return FEAT_LABEL[picked.diffKey];
    for (const k of FEAT_KEYS) {
      if (target[k] !== picked[k]) return FEAT_LABEL[k];
    }
    return 'facial detail';
  }

  function choose(i) {
    if (state.phase !== 'lineup') return;
    state.phase = 'result';
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const correct = i === state.answer;
    const buttons = root.querySelectorAll('.pol-mug-btn');
    buttons.forEach((b, k) => {
      b.disabled = true;
      b.classList.add('is-locked');
      if (k === state.answer) b.classList.add('is-right');
      if (k === i && !correct) b.classList.add('is-wrong');
    });

    if (correct) {
      SFX.arrest();
      spawnConfetti();
      state.won = true;
      state.streak++;
      const s = load();
      s.totalWins = (s.totalWins || 0) + 1;
      if (s.wins < DAY_CAP) {
        s.wins += 1;
        state.gain = REWARD;
        state.capped = false;
        save(s);
        const cur = getMeter('jake', 'friendship');
        setMeter('jake', 'friendship', cur + REWARD);
        trackPlay('jake');
      } else {
        state.gain = 0;
        state.capped = true;
        save(s);
      }
      if (!s.photo) { s.photo = true; save(s); }
      setTimeout(showWin, 520);
    } else {
      SFX.miss();
      state.streak = 0;
      const pickedSuspect = state.suspects[i];
      const diffLbl = findDiffFeature(state.target, pickedSuspect);
      setTimeout(() => showLose(letters[i], letters[state.answer], pickedSuspect, diffLbl), 420);
    }
  }

  /* ---------------- win screen + Town Hall ($70) ---------------- */
  function showWin() {
    state.phase = 'win';
    const c = state.caseInfo || CASES[0];
    const jake = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.jake) || { id: 'jake', name: 'Jake' };
    root.innerHTML = `
      <div class="pol-shell">
        ${topbarHTML(`${c.code} · Exact match!`, 'is-done')}
        ${hudHTML()}
        <div class="pol-parchment">
          <div class="bq-scene">
            <div class="bq-face">${getPortrait(jake, { variant: 'happy' })}</div>
            <div class="bq-dialogue">
              <span class="pol-stamp">CASE CLOSED</span>
              <h2 class="section-title">That's him — No. ${state.target.no}.</h2>
              <p class="about">${state.capped
                ? 'Jake writes your name on the whiteboard anyway — but he says he can only file three commendations a day, and you have already hit all three today. Come back tomorrow for more friendship!'
                : `Jake actually looks impressed, which nobody has seen before. He scribbles your name on the case file and shakes your hand like a proper detective. <b>+${state.gain} friendship with Jake.</b>`}</p>
              <p class="about">The arrest bounty pays <b>$70</b> — waiting for you at the <b>Town Hall</b>. Orion will insist on telling you the gossip first.</p>
            </div>
          </div>

          <div class="pol-res-grid">
            <div class="pol-res-tile"><b>$70</b><span>Waiting at Town Hall</span></div>
            <div class="pol-res-tile"><b>${state.capped ? '3/3 Daily Cap' : '+' + state.gain + ' Friend'}</b><span>Jake Commendation</span></div>
            <div class="pol-res-tile"><b>${state.streak} in a row</b><span>Catch Streak</span></div>
          </div>

          <div class="btn-row">
            <button class="btn primary" type="button" id="pol-hall">Go to the Town Hall — collect $70</button>
            <button class="btn ghost" type="button" id="pol-again">Another photo</button>
            <a class="btn ghost" href="character.html?id=jake">Back to Jake ${arrowIcon()}</a>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#pol-again').addEventListener('click', () => { SFX.shutter(); beginRound(); });
    $('#pol-hall').addEventListener('click', () => {
      SFX.click();
      Orion.flow(root, {
        amount: 70,
        doneLabel: 'Back to the station',
        onDone: screenPaid,
      });
    });
    if (!state.capped) renderReward();
  }

  function screenPaid() {
    root.innerHTML = `
      <div class="pol-shell">
        ${topbarHTML('Bounty collected · $70', 'is-done')}
        ${hudHTML()}
        <div class="pol-parchment">
          <span class="rel-badge">paid · $70</span>
          <h2 class="section-title" style="margin-top:6px">The $70 is in your purse.</h2>
          <p class="about">Orion counted it out twice, called you peasant, and told you something he should not have. Your purse: <b>$${getWallet()}</b>. Jake is already rummaging through his desk for the next photograph.</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="pol-again2">Another photo</button>
            <a class="btn ghost" href="character.html?id=jake">Back to Jake ${arrowIcon()}</a>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#pol-again2').addEventListener('click', () => { SFX.shutter(); beginRound(); });
  }

  /* ---------------- lose screen with forensic diff breakdown ---------------- */
  function showLose(pickedLetter, rightLetter, pickedSuspect, diffLbl) {
    state.phase = 'lose';
    const holder = $('#pol-inline-result');
    if (!holder) return;
    holder.innerHTML = `
      <div class="pol-parchment">
        <span class="pol-stamp is-miss">WRONG SUSPECT</span>
        <h2 class="section-title">“That's not him,” Jake sighs.</h2>
        <p class="about">You picked <b>Suspect ${pickedLetter}</b>, who differed in <b>${esc(diffLbl)}</b>. The real culprit was <b>Suspect ${rightLetter} (No. ${state.target.no})</b> — highlighted in green above.</p>
        <div class="pol-diff-box">
          <div class="pol-diff-mini">${faceSVG(pickedSuspect, 'mugshot')}</div>
          <div class="pol-diff-mini" style="border-color:#4E9A5A">${faceSVG(state.target, 'mugshot')}</div>
          <p class="about" style="margin:0;flex:1 1 200px"><b>Forensic note:</b> Left is your pick (${pickedLetter}); right is the exact match (${rightLetter}). The one difference was <b>${esc(diffLbl)}</b>.</p>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="button" id="pol-retry">Ask for the photo again</button>
          <a class="btn ghost" href="character.html?id=jake">Back to Jake ${arrowIcon()}</a>
        </div>
      </div>`;
    holder.querySelector('#pol-retry').addEventListener('click', () => { SFX.shutter(); beginRound(); });
  }

  /* ---------------- station duo Polaroid reward ---------------- */
  function renderReward() {
    const card = document.getElementById('photo-card');
    const holder = document.getElementById('reward-photo');
    if (!card || !holder) return;
    card.hidden = false;
    const jake = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.jake) || { id: 'jake', name: 'Jake' };
    const me = { id: 'you', name: 'You', soul: [['pink', '#E86A8E'], ['red', '#D94F4F']], cat: 'girls' };
    // the photo shows YOU — use the face Ruth picked for her profile; fall back to the drawn stand-in only if no face saved
    const faceN = (typeof App !== 'undefined' && App.getFace) ? App.getFace() : 0;
    const meFace = faceN
      ? `<img class="pol-me-img" src="assets/faces/f${String(faceN).padStart(2, '0')}.jpg?v=147" alt="you">`
      : getPortrait(me, { variant: 'happy' });
    holder.innerHTML = `
      <div class="pol-reward">
        <figure class="polaroid">
          <div class="pol-duo">
            <div class="pol-duo-face">${getPortrait(jake, { variant: 'happy' })}</div>
            <div class="pol-duo-face pol-duo-me">${meFace}</div>
          </div>
          <figcaption class="hand">case closed — Jake &amp; you. <span class="pol-flash">flash!</span></figcaption>
        </figure>
        <p class="about pol-reward-note"><b>Unlocked:</b> one photograph, taken by the desk sergeant, of you and Jake standing very seriously in front of the crime board. You are both trying not to smile. Jake has already decided it is going over the coffee machine, and he is not accepting arguments.</p>
      </div>`;
  }

  /* ---------------- keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (!document.body.contains(root)) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      helpOpen = false;
      const m = $('#pol-help-back');
      if (m) m.remove();
      return;
    }
    if (helpOpen) return;

    const k = e.key.toLowerCase();
    if (k === 'm') { const b = $('#pol-mute-btn'); if (b) b.click(); return; }
    if (k === 'h' || e.key === '?') { const b = $('#pol-help-btn'); if (b) b.click(); return; }

    if (state.phase === 'study' && (e.code === 'Space' || e.key === 'Enter')) {
      e.preventDefault();
      showLineup();
      return;
    }
    if (state.phase === 'lineup') {
      const numIdx = ['1', '2', '3', '4', '5', '6'].indexOf(e.key);
      const letIdx = ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(k);
      const idx = numIdx >= 0 ? numIdx : letIdx;
      if (idx >= 0) {
        e.preventDefault();
        choose(idx);
      }
    }
  });

  /* ---------------- boot & saved progress (existing SAVE_KEY = 'police') ---------------- */
  window.__police = state;
  const savedRun = typeof safeApp.gameLoad === 'function' ? safeApp.gameLoad(SAVE_KEY) : null;
  let resumed = false;
  if (savedRun && ['study', 'lineup'].includes(savedRun.phase) && savedRun.target && Array.isArray(savedRun.suspects) && savedRun.suspects.length === 6) {
    Object.assign(state, savedRun);
    if (!state.caseInfo) state.caseInfo = CASES[0];
    /* ensure resumed study gives a fresh window if the old deadline expired while closed */
    if (state.phase === 'study' && (!state.deadline || state.deadline < Date.now() + 3000)) {
      state.deadline = Date.now() + STUDY_MS;
    }
    resumed = savedRun.phase;
  }
  if (typeof safeApp.gameTrack === 'function') safeApp.gameTrack(SAVE_KEY, state);
  if (resumed === 'lineup') {
    state.phase = 'study';
    showLineup();
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else if (resumed === 'study') {
    screenStudy();
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
  const saved = load();
  if (saved.photo) renderReward();
})();
