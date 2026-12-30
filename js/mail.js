/* ============================================================
   COREY'S MAIL ROUND — Lighthouse minigame
   ------------------------------------------------------------
   Preserved site rules:
     - 42 letters, one for every resident in CHARACTERS.
     - Per letter:
         1. Put the letter in its envelope
         2. Stamp the envelope
         3. Drop it in the right box (the recipient's address)
     - Wrong box increments mistakes and asks you to try again.
     - All 42 sorted → Town Hall payout via Orion.flow for $56
       → Tell Corey you're done: +1% Corey friendship &
       App.trackPlay('corey').
     - Mid-run save & resume via App.gameLoad / gameTrack /
       gameOver with SAVE_KEY = 'mail'.
   ============================================================ */
(() => {
  const root = document.getElementById('co-game');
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

  /* ---------------- expanded mail types (24 rich letter varieties) ---------------- */
  const LETTERS = [
    { label: 'a postcard',                  style: 'sea',     peek: 'Painted harbour cliffs and tiny gulls on the back.' },
    { label: 'a birthday card',             style: 'gilt',    peek: 'Thick cream card with confetti rattling softly inside.' },
    { label: 'a letter from an old friend', style: 'cream',   peek: 'Three closely written pages folded with care.' },
    { label: 'a bill',                      style: 'news',    peek: 'Typed neatly in blue ink — best not delayed.' },
    { label: 'an invitation',               style: 'gilt',    peek: 'Gold-edged stationery smelling faintly of cloves.' },
    { label: 'a parcel notice',             style: 'airmail', peek: 'Stamped “Collect before sundown at the pier.”' },
    { label: 'a love letter',               style: 'rose',    peek: 'Folded twice and lightly dusted with rose petal.' },
    { label: 'a postcard with a cat on it', style: 'cream',   peek: 'A plump ginger cat squinting dramatically at the sea.' },
    { label: 'something official',          style: 'airmail', peek: 'Crisp Town Hall watermark across the top corner.' },
    { label: 'a recipe',                    style: 'cream',   peek: 'Flour-smudged card for warm blackberry scones.' },
    { label: 'a thank-you note',            style: 'rose',    peek: 'Short, warm, and underlined twice in ink.' },
    { label: 'a newspaper clipping',        style: 'news',    peek: 'Cut carefully from the Nowhere Weekly Gazette.' },
    { label: 'a library overdue slip',      style: 'news',    peek: 'Talia’s unmistakable upright cursive at the bottom.' },
    { label: 'a dried-flower note',         style: 'rose',    peek: 'A pressed lavender sprig peeks out of the crease.' },
    { label: 'handwritten sheet music',     style: 'cream',   peek: 'Acoustic chords scribbled in a hurry.' },
    { label: 'a bakery voucher',            style: 'gilt',    peek: 'Good for one warm cinnamon roll before noon.' },
    { label: 'a mystery riddle',            style: 'airmail', peek: 'Written in violet ink with no signature at all.' },
    { label: 'a lighthouse weather log',    style: 'sea',     peek: 'Tide charts and wind readings for the week.' },
    { label: 'a velvet-wax summons',        style: 'gilt',    peek: 'Heavy parchment that refuses to lie flat.' },
    { label: 'a harbour sketch',            style: 'sea',     peek: 'Charcoal drawing of Kayl’s pier at dusk.' },
    { label: 'a teacup-smudged note',       style: 'cream',   peek: 'A neat ring of jasmine tea marks the corner.' },
    { label: 'a knitting pattern',          style: 'rose',    peek: 'Diagrams for a chunky terracotta winter scarf.' },
    { label: 'a theatre ticket',            style: 'gilt',    peek: 'Front-row stub for Friday evening’s open mic.' },
    { label: 'a pen-pal dispatch',          style: 'airmail', peek: 'Travelled across two coasts to reach Nowhere.' },
  ];

  /* ---------------- Nowhere Post stamp collection (12 illustrated stamps) ---------------- */
  const STAMPS = [
    { id: 'nowhere-star',  name: 'Nowhere Star',  price: '5¢',  img: 'assets/stamps/nowhere-star.png' },
    { id: 'nautical-star', name: 'Nautical Star', price: '10¢', img: 'assets/stamps/nautical-star.png' },
    { id: 'tea',           name: 'Tea',           price: '15¢', img: 'assets/stamps/tea.png' },
    { id: 'coffee',        name: 'Coffee',        price: '20¢', img: 'assets/stamps/coffee.png' },
    { id: 'rose',          name: 'Rose',          price: '25¢', img: 'assets/stamps/rose.png' },
    { id: 'wizard',        name: 'Wizard the Wise', price: '30¢', img: 'assets/stamps/wizard.png' },
    { id: 'ancient-ruins', name: 'Ancient Ruins', price: '10¢', img: 'assets/stamps/ancient-ruins.png' },
    { id: 'mermaid-lake',  name: 'Mermaid Lake',  price: '15¢', img: 'assets/stamps/mermaid-lake.png' },
    { id: 'lighthouse',    name: 'Lighthouse',    price: '25¢', img: 'assets/stamps/lighthouse.png' },
    { id: 'ancient-tree',  name: 'Ancient Tree',  price: '5¢',  img: 'assets/stamps/ancient-tree.png' },
    { id: 'bubble-tea',    name: 'Bubble Tea',    price: '20¢', img: 'assets/stamps/bubble-tea.png' },
    { id: 'town-hall',     name: 'Town Hall',     price: '50¢', img: 'assets/stamps/town-hall.png' },
  ];
  const stampById = Object.fromEntries(STAMPS.map(s => [s.id, s]));
  const ROUND_SIZE = 8;   /* Ruth: 8 people per round, mixed fresh every playthrough */

  /* ---------------- Nowhere stationery: 12 decorative envelopes ---------------- */
  const ENVELOPES = [
    { id: 'rose-frame',       name: 'Rose Frame',       img: 'assets/envelopes/rose-frame.png' },
    { id: 'lily-pond',        name: 'Lily Pond',        img: 'assets/envelopes/lily-pond.png' },
    { id: 'nautical-anchors', name: 'Nautical Anchors', img: 'assets/envelopes/nautical-anchors.png' },
    { id: 'cozy-cats',        name: 'Cozy Cats',        img: 'assets/envelopes/cozy-cats.png' },
    { id: 'old-books',        name: 'Old Books & Ivy',  img: 'assets/envelopes/old-books.png' },
    { id: 'autumn-acorns',    name: 'Autumn Acorns',    img: 'assets/envelopes/autumn-acorns.png' },
    { id: 'starry-night',     name: 'Starry Night',     img: 'assets/envelopes/starry-night.png' },
    { id: 'wildflowers',      name: 'Wildflowers',      img: 'assets/envelopes/wildflowers.png' },
    { id: 'clockwork',        name: 'Clockwork',        img: 'assets/envelopes/clockwork.png' },
    { id: 'tea-cake',         name: 'Tea & Cake',       img: 'assets/envelopes/tea-cake.png' },
    { id: 'desert-sun',       name: 'Desert Sun',       img: 'assets/envelopes/desert-sun.png' },
    { id: 'mystic-forest',    name: 'Mystic Forest',    img: 'assets/envelopes/mystic-forest.png' },
  ];
  const envelopeById = Object.fromEntries(ENVELOPES.map(e => [e.id, e]));

  /* some residents have a favorite envelope — matching it earns +1% friendship */
  const ENV_FAV = {
    'rosie': 'rose-frame', 'angel': 'wildflowers', 'wendy': 'wildflowers', 'barbie': 'cozy-cats',
    'maggie': 'tea-cake', 'nyx': 'starry-night', 'talia': 'old-books', 'nina': 'lily-pond',
    'kaylyn': 'wildflowers', 'linette': 'cozy-cats', 'anika': 'clockwork', 'ken': 'old-books',
    'jake': 'autumn-acorns', 'blake': 'nautical-anchors', 'poe': 'clockwork', 'flynn': 'autumn-acorns',
    'kayl': 'nautical-anchors', 'corey': 'starry-night', 'sirius': 'starry-night', 'orion': 'starry-night',
    'sebastian': 'old-books', 'anthony': 'nautical-anchors', 'remy': 'tea-cake', 'zapada': 'mystic-forest',
    'iris': 'wildflowers', 'quinn': 'mystic-forest', 'astra': 'starry-night', 'leto': 'mystic-forest',
    'artemis': 'starry-night', 'apollo': 'desert-sun', 'jin': 'clockwork', 'chris': 'autumn-acorns',
    'miss-possie': 'tea-cake', 'prof-figg': 'old-books', 'old-man': 'nautical-anchors',
  };

  function stampSVG(stampId, postmarked = false) {
    const s = stampById[stampId] || STAMPS[0];
    const cancel = postmarked
      ? `<svg class="co-stamp-cancel" viewBox="0 0 60 68" aria-hidden="true"><g opacity=".8" stroke="#2A150C" fill="none"><circle cx="15" cy="50" r="11" stroke-width="1.4"/><path d="M4 44 q10-3 22 0M4 50 q10-3 22 0M4 56 q10-3 22 0" stroke-width="1.1"/></g></svg>`
      : '';
    return `<span class="co-stamp-art" role="img" aria-label="${esc(s.name)} stamp, ${esc(s.price)}"><img src="${esc(s.img)}?v=1" alt="" draggable="false">${cancel}</span>`;
  }

  function addressOf(c) {
    if (c.lives && SPOT_BY_ID[c.lives]) return SPOT_BY_ID[c.lives].name;
    if (c.works && SPOT_BY_ID[c.works]) return SPOT_BY_ID[c.works].name;
    return 'Town Hall';
  }

  /* ---------------- WebAudio synthesized postal SFX ---------------- */
  const MUTE_KEY = 'town-of-nowhere-mail-mute-v1';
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
        g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) {}
    }
    function rustle(dur, freq, vol) {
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
        f.type = 'bandpass';
        f.frequency.value = freq;
        const g = ac.createGain();
        const t0 = ac.currentTime;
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
        if (!muted) tone(587.33, 0.09, { type: 'sine', vol: 0.08 });
        return muted;
      },
      fold() {
        rustle(0.14, 1800, 0.08);
        tone(420, 0.08, { type: 'sine', endFreq: 560, vol: 0.05 });
      },
      stamp() {
        tone(175, 0.09, { type: 'triangle', endFreq: 90, vol: 0.14 });
        rustle(0.07, 900, 0.07);
      },
      slotOk(streak) {
        const lift = Math.min(streak, 8) * 18;
        tone(330 + lift, 0.09, { type: 'triangle', endFreq: 440 + lift, vol: 0.09 });
        tone(523.25 + lift, 0.14, { type: 'sine', vol: 0.08, delay: 0.05 });
      },
      slotWrong() {
        tone(250, 0.16, { type: 'triangle', endFreq: 180, vol: 0.1 });
      },
      done() {
        [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 0.25, { type: 'sine', vol: 0.09, delay: i * 0.08 }));
      },
    };
  })();

  /* ---------------- 60fps lighthouse twilight beacon canvas ---------------- */
  let canvasRAF = null;
  let stars = [];
  let sparks = [];

  function stopCanvas() {
    if (canvasRAF) { cancelAnimationFrame(canvasRAF); canvasRAF = null; }
  }

  function spawnMailSpark(col = '#FCE18A') {
    if (reducedMotion()) return;
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const spd = 1 + Math.random() * 2.4;
      sparks.push({
        x: 0.5, y: 0.45,
        vx: Math.cos(a) * spd * 0.004,
        vy: Math.sin(a) * spd * 0.005 - 0.003,
        r: 2.5 + Math.random() * 3.5,
        life: 1,
        col,
      });
    }
  }

  function mountLighthouseCanvas() {
    stopCanvas();
    const cv = $('.co-desk-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    if (!stars.length) {
      for (let i = 0; i < 24; i++) {
        stars.push({
          x: Math.random(), y: Math.random() * 0.55,
          r: 1 + Math.random() * 1.8,
          ph: Math.random() * Math.PI * 2,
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

      /* sweeping golden lighthouse beam */
      const sweep = Math.sin(t * 0.45) * 0.38;
      ctx.save();
      ctx.translate(w * 0.5, -10 * dpr);
      ctx.rotate(sweep);
      const beam = ctx.createLinearGradient(0, 0, 0, h * 0.85);
      beam.addColorStop(0, 'rgba(252, 227, 152, 0.22)');
      beam.addColorStop(0.6, 'rgba(252, 227, 152, 0.06)');
      beam.addColorStop(1, 'rgba(252, 227, 152, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-w * 0.28, h * 0.85);
      ctx.lineTo(w * 0.28, h * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      /* twinkling stars outside the lighthouse glass */
      stars.forEach(s => {
        const a = 0.28 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + s.ph));
        ctx.fillStyle = `rgba(255, 246, 214, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      });

      /* burst particles */
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.0003; p.life -= 0.025;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!reducedMotion() || sparks.length > 0) {
        canvasRAF = requestAnimationFrame(draw);
      }
    }
    canvasRAF = requestAnimationFrame(draw);
  }

  /* ---------------- game state (exact fields preserved) ---------------- */
  const state = {
    phase: 'intro',
    letters: [],
    idx: 0,
    step: 'envelope',
    mistakes: 0,
    streak: 0,
    bestStreak: 0,
    notice: '',
    opts: [],
    subject: '',
    letterMeta: null,
    stampId: 'nowhere-star',
    envelopeId: 'rose-frame',
    favHits: 0,
  };

  let helpOpen = false;

  function pickLetterMeta() {
    const item = LETTERS[rnd(LETTERS.length)];
    state.letterMeta = item;
    state.subject = item.label;
    state.stampId = STAMPS[rnd(STAMPS.length)].id;
    state.envelopeId = ENVELOPES[rnd(ENVELOPES.length)].id;
  }

  function currentLetterMeta() {
    if (state.letterMeta && state.letterMeta.label) return state.letterMeta;
    const found = LETTERS.find(x => x.label === state.subject);
    return found || { label: state.subject || 'a letter', style: 'cream', peek: 'Neatly folded for Nowhere Post.' };
  }

  function boxOptions() {
    const cur = state.letters[state.idx];
    const others = shuffle(SPOTS.map(sp => sp.name).filter(n => n !== cur.addr)).slice(0, 2);
    return shuffle([cur.addr, ...others]);
  }

  /* ---------------- shell chrome: topbar + HUD + help ---------------- */
  function shellHTML(statusText, statusClass, bodyHTML, showHud = true) {
    const total = state.letters.length || ROUND_SIZE;
    const pct = Math.round((Math.min(state.idx, total) / total) * 100);
    const hud = showHud ? `
      <div class="co-hud" aria-label="Mail round progress">
        <div class="co-hud-tile">
          <span class="co-hud-label">Letters</span>
          <span class="co-hud-val">${Math.min(state.idx + 1, total)} / ${total}</span>
          <div class="co-prog-bar" aria-hidden="true"><div class="co-prog-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="co-hud-tile ${(state.streak || 0) >= 5 ? 'is-hot' : ''}">
          <span class="co-hud-label">Clean Streak</span>
          <span class="co-hud-val">${state.streak || 0}</span>
          <span class="co-hud-sub">Best: ${state.bestStreak || 0} in a row</span>
        </div>
        <div class="co-hud-tile">
          <span class="co-hud-label">Wrong Boxes</span>
          <span class="co-hud-val">${state.mistakes}</span>
          <span class="co-hud-sub">${state.mistakes === 0 ? 'Quiet & spotless' : 'Take your time'}</span>
        </div>
        <div class="co-hud-tile">
          <span class="co-hud-label">Your Purse</span>
          <span class="co-hud-val">$${getWallet()}</span>
          <span class="co-hud-sub">+$56 &amp; +1% Corey</span>
        </div>
      </div>` : '';

    return `
      <div class="co-shell">
        <div class="co-topbar">
          <span class="co-status-pill ${statusClass}"><span class="co-status-dot" aria-hidden="true"></span>${esc(statusText)}</span>
          <div class="co-tools">
            <button class="co-tool-btn" type="button" id="co-help-btn" aria-haspopup="dialog">? How to play</button>
            <button class="co-tool-btn" type="button" id="co-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="${SFX.isMuted() ? 'Unmute sound effects' : 'Mute sound effects'}">${SFX.isMuted() ? '🔇 Muted' : '🔊 Sound'}</button>
          </div>
        </div>
        ${hud}
        ${bodyHTML}
      </div>
      ${helpOpen ? helpModalHTML() : ''}`;
  }

  function helpModalHTML() {
    return `
      <div class="co-help-back" id="co-help-back" role="dialog" aria-modal="true" aria-labelledby="co-help-title">
        <div class="co-help-box">
          <button class="co-close-btn" type="button" id="co-help-close" aria-label="Close help">✕</button>
          <h2 id="co-help-title" class="section-title">How to play · Corey's Mail Round</h2>
          <ol class="co-help-list">
            <li><b>8 letters, 3 quiet steps each:</b> Choose one of the 12 decorative envelopes and fold the letter into it → press a Nowhere Post stamp onto the corner → pick the right address cubby.</li>
            <li><b>No address hints:</b> The envelope won't tell you where to send it — look at who the letter is for and choose the right cubby from the three options!</li>
            <li><b>Envelope preferences:</b> Some people have a favorite envelope. Give them theirs and they'll love it — <b>+1% friendship</b> with them!</li>
            <li><b>Finish all 8 letters:</b> Visit Orion at the Town Hall to collect <b>$56</b>, then report back to Corey for <b>+1% friendship</b>.</li>
          </ol>
          <div class="co-kbd-row">
            <span class="co-kbd-pill">Space / Enter : Envelope &amp; Stamp</span>
            <span class="co-kbd-pill">1 / 2 / 3 : Pick cubby box</span>
            <span class="co-kbd-pill">M : Mute</span>
          </div>
        </div>
      </div>`;
  }

  function bindChrome() {
    const muteBtn = $('#co-mute-btn');
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = SFX.toggleMute();
      muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', m ? 'Unmute sound effects' : 'Mute sound effects');
      muteBtn.textContent = m ? '🔇 Muted' : '🔊 Sound';
    });
    const helpBtn = $('#co-help-btn');
    if (helpBtn) helpBtn.addEventListener('click', () => { helpOpen = true; renderHelpOverlay(); });
    bindHelpEvents();
  }

  function renderHelpOverlay() {
    const old = $('#co-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    root.insertAdjacentHTML('beforeend', helpModalHTML());
    bindHelpEvents();
    const close = $('#co-help-close');
    if (close) close.focus();
  }

  function bindHelpEvents() {
    const back = $('#co-help-back');
    const close = $('#co-help-close');
    if (close) close.addEventListener('click', () => { helpOpen = false; if (back) back.remove(); });
    if (back) back.addEventListener('click', (e) => { if (e.target === back) { helpOpen = false; back.remove(); } });
  }

  /* ---------------- start round ---------------- */
  function newRound() {
    state.letters = shuffle(CHARACTERS.map(c => ({ id: c.id, name: c.name, addr: addressOf(c) }))).slice(0, ROUND_SIZE);
    state.idx = 0;
    state.step = 'envelope';
    state.mistakes = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.notice = '';
    state.favHits = 0;
    pickLetterMeta();
    state.opts = boxOptions();
    state.phase = 'play';
    screenLetter();
  }

  /* ---------------- active sorting desk ---------------- */
  function screenLetter() {
    if (state.idx >= state.letters.length) { screenDone(); return; }
    const l = state.letters[state.idx];
    const cObj = CHAR_BY_ID[l.id] || { id: l.id, name: l.name };
    const meta = currentLetterMeta();
    if (!stampById[state.stampId]) state.stampId = STAMPS[0].id;
    const isSealed = state.step !== 'envelope';
    const isStamped = state.step === 'box';

    /* pick 4 quick-select stamps for the stamp step including current stampId */
    const stampIdx = STAMPS.findIndex(s => s.id === state.stampId);
    const stampChoiceList = [0, 1, 2, 3].map(off => STAMPS[(Math.max(0, stampIdx) + off) % STAMPS.length]);

    /* all 12 envelopes are always available to choose from */
    if (!envelopeById[state.envelopeId]) state.envelopeId = ENVELOPES[0].id;
    const envObj = envelopeById[state.envelopeId];
    const envChoiceList = ENVELOPES;

    let controlsHTML = '';
    if (state.step === 'envelope') {
      controlsHTML = `
        <div class="co-envelope-tray" role="group" aria-label="Choose an envelope">
          ${envChoiceList.map(en => `<button class="co-envelope-choice ${state.envelopeId === en.id ? 'is-on' : ''}" type="button" data-pick-envelope="${en.id}" aria-pressed="${state.envelopeId === en.id}">
            <img src="${esc(en.img)}?v=1" alt="" draggable="false">
            <span>${esc(en.name)}</span>
          </button>`).join('')}
        </div>
        <div class="co-action-center">
          <button class="btn primary" type="button" id="co-envelope">Fold into envelope <kbd>Space</kbd></button>
        </div>`;
    } else if (state.step === 'stamp') {
      controlsHTML = `
        <div class="co-stamp-tray" role="group" aria-label="Choose a postage stamp">
          ${stampChoiceList.map(st => `<button class="co-stamp-choice ${state.stampId === st.id ? 'is-on' : ''}" type="button" data-pick-stamp="${st.id}" aria-pressed="${state.stampId === st.id}">
            ${stampSVG(st.id, false)}
            <span>${esc(st.name)}</span>
          </button>`).join('')}
        </div>
        <div class="co-action-center">
          <button class="btn primary" type="button" id="co-stamp">Stamp the envelope <kbd>Space</kbd></button>
        </div>`;
    } else {
      controlsHTML = `
        <div class="co-cubbies" role="group" aria-label="Sorting boxes">
          ${state.opts.map((a, i) => `<button class="co-cubby" type="button" data-a="${esc(a)}">
            <kbd>${i + 1}</kbd>
            <span class="co-cubby-slot" aria-hidden="true"></span>
            <span class="co-cubby-plate">${esc(a)}</span>
          </button>`).join('')}
        </div>`;
    }

    const deskHTML = `
      <div class="co-desk">
        <canvas class="co-desk-canvas" aria-hidden="true"></canvas>
        <div class="co-desk-inner">
          <div class="co-step-bar" aria-label="Current step">
            <span class="co-step-tag ${state.step === 'envelope' ? 'is-now' : 'is-done'}">1. Envelope</span>
            <span class="co-step-tag ${state.step === 'stamp' ? 'is-now' : state.step === 'box' ? 'is-done' : ''}">2. Stamp</span>
            <span class="co-step-tag ${state.step === 'box' ? 'is-now' : ''}">3. Pigeonhole Box</span>
          </div>

          <div class="co-mail-stage">
            <div class="co-envelope-card co-style-${esc(meta.style)} co-env-skin" data-envelope="${esc(envObj.id)}">
              <img class="co-env-frame" src="${esc(envObj.img)}?v=1" alt="">
              <div class="co-env-inner">
                <div class="co-env-top">
                  <div class="co-env-left">
                    <div class="co-recip-face">${portraitOf(cObj, { variant: 'calm' })}</div>
                    <div>
                      <span class="co-subj-tag">${esc(meta.label)}</span>
                      <p class="co-to-line">To: ${esc(l.name)}</p>
                      <p class="co-peek-line">${esc(meta.peek)}</p>
                    </div>
                  </div>
                  <div class="co-stamp-slot ${isStamped ? 'is-stamped' : ''}" aria-label="${isStamped ? 'Stamped with ' + stampById[state.stampId].name : 'Needs stamp'}">
                    ${isStamped ? stampSVG(state.stampId, true) : (state.step === 'stamp' ? 'STAMP<br>HERE' : 'UNSEALED')}
                  </div>
                </div>
                <div class="co-addr-strip">
                  <span class="co-addr-label">Cubby</span>
                  ${isStamped
                    ? `<span class="co-addr-hidden">Pick ${esc(l.name)}'s cubby from the options below</span>`
                    : `<span class="co-addr-hidden">Pick ${esc(l.name)}'s cubby after stamping</span>`}
                </div>
              </div>
            </div>
          </div>

          ${controlsHTML}
          <p class="co-msg" id="co-msg">${esc(state.notice)}</p>
        </div>
        <div class="co-desk-foot">
          <span>Lighthouse Sorting Table · Letter #${state.idx + 1} of ${state.letters.length}</span>
          <span>🦉 Wizard the Wise watches silently from Corey's shoulder…</span>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`Letter ${state.idx + 1} of ${state.letters.length}`, 'is-live', deskHTML, true);
    bindChrome();
    mountLighthouseCanvas();

    root.querySelectorAll('[data-pick-envelope]').forEach(b => b.addEventListener('click', () => {
      state.envelopeId = b.dataset.pickEnvelope;
      SFX.fold();
      screenLetter();
    }));

    const enBtn = $('#co-envelope');
    if (enBtn) enBtn.addEventListener('click', () => {
      state.step = 'stamp';
      state.notice = '';
      SFX.fold();
      screenLetter();
    });

    root.querySelectorAll('[data-pick-stamp]').forEach(b => b.addEventListener('click', () => {
      state.stampId = b.dataset.pickStamp;
      SFX.fold();
      screenLetter();
    }));

    const stBtn = $('#co-stamp');
    if (stBtn) stBtn.addEventListener('click', () => {
      state.step = 'box';
      state.notice = '';
      state.opts = boxOptions();
      SFX.stamp();
      spawnMailSpark('#FCE18A');
      screenLetter();
    });

    root.querySelectorAll('.co-cubby').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.a === l.addr) {
        const favId = ENV_FAV[l.id];
        const favMatch = favId && favId === state.envelopeId;
        let favMsg = '';
        if (favMatch) {
          const beforeF = getMeter(l.id, 'friendship');
          setMeter(l.id, 'friendship', beforeF + 1);
          state.favHits = (state.favHits || 0) + 1;
          favMsg = `★ ${l.name} loved the ${envObj.name} envelope — +1% friendship (now ${getMeter(l.id, 'friendship')}%)!`;
        }
        state.idx++;
        state.streak = (state.streak || 0) + 1;
        if (state.streak > (state.bestStreak || 0)) state.bestStreak = state.streak;
        state.step = 'envelope';
        state.notice = '';
        SFX.slotOk(state.streak);
        spawnMailSpark('#8FD4B0');
        if (state.idx < state.letters.length) {
          pickLetterMeta();
          state.opts = boxOptions();
          state.notice = favMsg;
        }
        screenLetter();
      } else {
        state.mistakes++;
        state.streak = 0;
        state.notice = `That box is not ${l.name}'s — think about where ${l.name} lives.`;
        $('#co-msg').textContent = state.notice;
        b.classList.add('is-wrong', 'is-shake');
        SFX.slotWrong();
        setTimeout(() => b.classList.remove('is-wrong', 'is-shake'), 380);
      }
    }));
  }

  /* ---------------- DONE → TOWN HALL ($56) → COREY (+1% + trackPlay) ---------------- */
  function mailRank() {
    if (state.mistakes === 0) return { badge: '★ Master Lighthouse Postman', note: 'Eight out of eight without a single slip.' };
    if (state.mistakes <= 3) return { badge: '✦ Swift Courier of Nowhere', note: 'Clean, calm, and ready before nightfall.' };
    return { badge: '✉ Steady Lantern Hand', note: 'Every last letter found its proper cubby.' };
  }

  function screenDone() {
    stopCanvas();
    SFX.done();
    const rk = mailRank();
    const total = state.letters.length || ROUND_SIZE;
    const body = `
      <div class="co-parchment">
        <span class="co-ribbon" style="background:#FBE6A2">${esc(rk.badge)}</span>
        <h2 class="section-title">All ${total} letters are sorted into their boxes.</h2>
        <p class="about">${state.mistakes ? `A few wrong boxes along the way (${state.mistakes}), but every envelope landed safely in the end.` : 'Every single one into the right box — not a single mistake.'} ${esc(rk.note)}${state.favHits ? ` You also matched <b>${state.favHits}</b> favorite envelope${state.favHits === 1 ? '' : 's'} — <b>+${state.favHits}% friendship</b> around town!` : ''}</p>
        <div class="co-results-stats">
          <div class="co-res-stat"><b>${total}/${total}</b><span>Letters Sorted</span></div>
          <div class="co-res-stat"><b>${state.mistakes}</b><span>Wrong Boxes</span></div>
          <div class="co-res-stat"><b>${state.favHits || 0}</b><span>Favorite Envelopes</span></div>
          <div class="co-res-stat"><b>${state.bestStreak || total}</b><span>Best Clean Streak</span></div>
        </div>
        <p class="about">The round's fee is <b>$56</b>, paid out at the <b>Town Hall</b> — Orion will want to gossip first.</p>
        <div class="btn-row" style="margin-top:14px">
          <button class="btn primary" type="button" id="co-hall">Go to the Town Hall — collect $56 ${arrowIcon()}</button>
        </div>
      </div>`;

    root.innerHTML = shellHTML(`All ${total} Sorted!`, 'is-done', body, false);
    bindChrome();
    $('#co-hall').addEventListener('click', () => {
      Orion.flow(root, {
        amount: 56,
        doneLabel: "Tell Corey you're done",
        onDone: screenCorey,
      });
    });
  }

  function screenCorey() {
    const before = getMeter('corey', 'friendship');
    setMeter('corey', 'friendship', before + 1);
    trackPlay('corey');
    const after = getMeter('corey', 'friendship');
    const lines = [
      '“Every one in the right box,” Corey says, and looks almost impressed. “Thank you.”',
      '“You didn’t peek,” Corey says quietly. “Good.”',
      '“Wizard the Wise approves,” Corey says. “And so do I. Thank you.”',
      '“Right before the fog rolled in,” Corey says softly. “Well done.”',
    ];
    const line = lines[rnd(lines.length)];

    const body = `
      <div class="co-parchment">
        <div class="co-react-grid">
          <div class="co-react-face">${portraitOf(CHAR_BY_ID.corey, { variant: 'happy' })}</div>
          <div>
            <span class="co-ribbon" style="background:#FBE6A2">✦ The Lighthouse · Paid</span>
            <h2 class="section-title">Corey lifts the empty wooden tray.</h2>
            <p class="about">${esc(line)} He hangs the leather mailbag by the lighthouse door and gives you one quiet nod.</p>
            <p class="about"><b>+1% friendship with Corey</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
            <div class="co-meta-pills">
              <span class="co-pill is-gold">Your purse: $${getWallet()}</span>
              <span class="co-pill is-blue">Corey Friendship: ${after > 0 ? '+' : ''}${after}%</span>
              <span class="co-pill is-vio">${state.letters.length || ROUND_SIZE} Letters · ${state.mistakes} Mistakes</span>
            </div>
            <div class="btn-row" style="margin-top:16px">
              <button class="btn primary" type="button" id="co-again">Sort another round</button>
              <a class="btn ghost" href="character.html?id=corey">Back to Corey ${arrowIcon()}</a>
            </div>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Round Complete!', 'is-done', body, false);
    bindChrome();
    $('#co-again').addEventListener('click', newRound);
  }

  /* ---------------- INTRO ---------------- */
  function screenIntro() {
    stopCanvas();
    const cf = getMeter('corey', 'friendship');
    const body = `
      <div class="co-parchment">
        <div class="co-intro-grid">
          <div>
            <span class="co-ribbon">✉ The Lighthouse · 8 Letters</span>
            <h2 class="section-title">Corey has a quiet favour to ask</h2>
            <p class="about">The lighthouse desk has a short stack of letters today — <b>eight</b> of them, a different mix of neighbours every round. Corey stands by the sea window with Wizard the Wise perched on his shoulder. “I know what's in all of them,” he says quietly. “But I have a round to walk. Fold, stamp, box. Please.”</p>
            <div class="co-rule-cards">
              <div class="co-rule-card"><b>1. Envelope</b>Choose one of the 12 decorative envelopes, then fold the letter into it. Some people have a favorite — matching it earns <b>+1% friendship</b>!</div>
              <div class="co-rule-card"><b>2. Stamp</b>Pick from 12 Nowhere Post stamps and thump it onto the corner.</div>
              <div class="co-rule-card"><b>3. Right Cubby &amp; $56</b>No address hints — pick the cubby where they live from the 3 options. Finish all 8 for <b>$56</b> &amp; <b>+1% Corey friendship</b>.</div>
            </div>
            <div class="btn-row">
              <button class="btn primary" type="button" id="co-start">Start the round ${arrowIcon()}</button>
            </div>
            <div class="co-meta-pills">
              <span class="co-pill is-gold">Your purse: $${getWallet()}</span>
              <span class="co-pill is-blue">Corey Friendship: ${cf > 0 ? '+' : ''}${cf}%</span>
              <span class="co-pill is-vio">12 Envelopes · 12 Stamps · 24 Letter Types</span>
            </div>
          </div>
          <div class="co-corey-hero">
            <div class="co-corey-frame">${portraitOf(CHAR_BY_ID.corey, { variant: 'calm' })}</div>
            <p class="co-quote">“Take your time. Actually — don't. It's getting dark.”</p>
          </div>
        </div>
      </div>`;

    root.innerHTML = shellHTML('Sorting Table Ready', '', body, false);
    bindChrome();
    $('#co-start').addEventListener('click', newRound);
  }

  /* ---------------- keyboard shortcuts ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();

    if (k === 'escape' && helpOpen) {
      helpOpen = false;
      const b = $('#co-help-back');
      if (b) b.remove();
      return;
    }
    if (helpOpen) return;
    if (k === 'm') { const m = $('#co-mute-btn'); if (m) m.click(); return; }

    if (state.phase !== 'play') return;
    if (state.step === 'envelope' && (k === ' ' || k === 'enter')) {
      e.preventDefault();
      const btn = $('#co-envelope');
      if (btn) btn.click();
    } else if (state.step === 'stamp' && (k === ' ' || k === 'enter')) {
      e.preventDefault();
      const btn = $('#co-stamp');
      if (btn) btn.click();
    } else if (state.step === 'box' && ['1', '2', '3'].includes(k)) {
      const btns = root.querySelectorAll('.co-cubby');
      const idx = parseInt(k, 10) - 1;
      if (btns[idx]) { e.preventDefault(); btns[idx].click(); }
    }
  });

  /* ---------------- saved progress (exact SAVE_KEY = 'mail') ---------------- */
  const SAVE_KEY = 'mail';
  const savedRun = App.gameLoad(SAVE_KEY);
  let resumed = false;
  if (savedRun && savedRun.phase === 'play' && Array.isArray(savedRun.letters) && savedRun.idx < savedRun.letters.length) {
    Object.assign(state, savedRun, { notice: '' });
    if (!stampById[state.stampId]) state.stampId = STAMPS[0].id;
    resumed = true;
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed) {
    screenLetter();
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
