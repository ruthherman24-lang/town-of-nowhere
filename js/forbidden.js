/* ============================================================
   THE FORBIDDEN SECTION — Blake's night mission (indie rebuild)
   ------------------------------------------------------------
   All original rules preserved (with updated book-pile cover):
   - Sneak past Talia across 4 book piles (PILES = 4):
       Standing at a book pile (not mid-dash) is full cover — Talia cannot
       see you there even while awake and without holding CROUCH (CROUCH
       stays available as an optional visual/comfort tuck).
       HOLD RUN while Talia is asleep to dash to the next pile; exposure
       and being caught only happen while exposed between piles while awake.
   - Timings preserved: Awake 3.2 s, Asleep 3.0–3.8 s, Dash 1.2 s, Grace 0.7 s.
   - 4 dashes → Forbidden Door → Forbidden Shelf (find the 1 humming book
     among glowing & cursed tomes) → Triplets Mansion:
     Blake pays $100 (Orion.addWallet(100)), +3% friendship with Blake,
     and App.trackPlay('blake') (5 plays/day → +2% love).
   - Save/resume via App.gameLoad('forbidden'), App.gameTrack, App.gameOver.
   ============================================================ */
(() => {
  const root = document.getElementById('fb-game');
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
    return `<div style="width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:1.7rem;background:#E3D7F7;color:#352452">${esc(ch)}</div>`;
  };
  const arrowIcon = () => (safeApp.ICON && typeof safeApp.ICON.arrow === 'function' ? safeApp.ICON.arrow('ico-arrow') : '→');
  const getWallet = () => (window.Orion && typeof Orion.getWallet === 'function' ? Orion.getWallet() : 0);
  const addWallet = (n) => (window.Orion && typeof Orion.addWallet === 'function' ? Orion.addWallet(n) : 0);

  /* ---------------- exact stealth constants ---------------- */
  const PILES = 4;
  const AWAKE_MS = 3200;
  const DASH_MS = 1200;
  const GRACE_MS = 700;
  const SAVE_KEY = 'forbidden';
  const MUTE_KEY = 'town-of-nowhere-fb-mute-v1';
  const STATS_KEY = 'town-of-nowhere-fb-stats-v1';

  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveStats(s) { try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) {} }

  /* ---------------- enriched forbidden books & curses ---------------- */
  const HUMMING_TARGETS = [
    { title: 'The Velvet Nocturne',          c: '#9E2634', glyph: '𝄞', h: 112 },
    { title: 'Codex of Quiet Rain',          c: '#26596E', glyph: '✦', h: 114 },
    { title: 'Hymnal of the Silver Moth',    c: '#6E3B8C', glyph: '☽', h: 110 },
    { title: 'Ledger of Borrowed Shadows',   c: '#8C5B24', glyph: '❖', h: 116 },
    { title: 'Canticle of the Seventh Lamp', c: '#2B5E42', glyph: '✧', h: 112 },
    { title: 'The Humming Almanac',          c: '#B3242E', glyph: '♪', h: 114 },
  ];

  const CURSED_BOOKS = [
    { title: 'Atlas of Unsent Letters',       c: '#7A2E24', glyph: '✉', glow: false, h: 98,  curse: 'It whispers your middle name and snaps shut.' },
    { title: 'A Treatise on Biting Shelves',  c: '#2F5D3A', glyph: '❦', glow: true,  h: 108, curse: 'It nibbles your thumb! Blake watches without blinking.' },
    { title: 'Diary of a Grumpy Gargoyle',    c: '#22304F', glyph: '♜', glow: false, h: 92,  curse: 'Stone cold and heavy as an anvil. Put it back.' },
    { title: 'Chronicle of the Sleepless Bell', c: '#7C4DB5', glyph: '🔔', glow: true, h: 112, curse: 'Glowing violet — chimes once in your skull, no hum.' },
    { title: 'Recipes for Cloud Soup',        c: '#C9A24A', glyph: '☁', glow: false, h: 96,  curse: 'A puff of damp mist escapes. Completely silent.' },
    { title: 'The Book That Reads Backwards', c: '#3A6678', glyph: '↺', glow: true,  h: 104, curse: 'It glows brightly, then insults your posture in reverse.' },
    { title: 'Field Guide to Polite Ghosts',  c: '#8C6E8F', glyph: '🕯', glow: false, h: 102, curse: 'It bows politely and refuses to budge.' },
    { title: 'Index of Vanished Keys',        c: '#4E7A45', glyph: '🗝', glow: false, h: 94,  curse: 'Rattles like loose coins — definitely not humming.' },
    { title: 'Grammar of Whispering Moths',   c: '#6C3FA0', glyph: '🦋', glow: true,  h: 110, curse: 'Shimmering dust, zero hum. Blake sighs softly.' },
    { title: 'Ballads of the Foggy Pier',     c: '#2C5FB8', glyph: '⚓', glow: true,  h: 106, curse: 'Smells of salt spray and glows blue, but stays mute.' },
    { title: 'Letters to an Absent Mayor',    c: '#9E6240', glyph: '✒', glow: false, h: 90,  curse: 'Just complaints about weather. Silent as dust.' },
    { title: 'Clockwork Lullabies',           c: '#8A7336', glyph: '⚙', glow: true,  h: 100, curse: 'Ticks sharply instead of humming. Wrong tome.' },
    { title: 'How to Outstare a Goose',       c: '#B55B6E', glyph: '🪶', glow: false, h: 96,  curse: 'The spine hisses gently. Maggie would approve; Blake does not.' },
    { title: 'Almanac of Upside-Down Stars',  c: '#35346B', glyph: '★', glow: true,  h: 114, curse: 'Sparkles like frost — cold to the touch, no hum.' },
    { title: 'Notes on Unboiled Kettles',     c: '#5C4438', glyph: '♨', glow: false, h: 92,  curse: 'Lukewarm and stubbornly quiet.' },
    { title: 'Sermons of the Old Mill Ghost', c: '#48596B', glyph: '☾', glow: false, h: 104, curse: 'Sings one wildly off-key note, then goes dead silent.' },
    { title: 'Compendium of Lost Umbrellas',  c: '#6B3E4B', glyph: '☂', glow: false, h: 98,  curse: 'Drips three drops of rain onto your sleeve.' },
    { title: 'Memoirs of a Misplaced Lamp',   c: '#B8843B', glyph: '☀', glow: true,  h: 108, curse: 'Warm glow, zero melody. Keep listening.' },
  ];

  const BLAKE_PAY_LINES = [
    '“Here. One hundred. As agreed.”',
    '“You were quieter than I expected. Take it.”',
    '“One hundred. I counted it. Don’t look so surprised.”',
    '“Talia didn’t even notice the draft. Impressive, for you.”',
    '“Keep the change. There is no change. It’s an exact hundred.”',
  ];

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makeShelf() {
    const target = HUMMING_TARGETS[rnd(HUMMING_TARGETS.length)];
    const decoys = shuffle(CURSED_BOOKS.slice()).slice(0, 15).map(b => ({ ...b, hum: false }));
    const humBook = { ...target, glow: true, hum: true, curse: '' };
    return shuffle([...decoys, humBook]);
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
        const vol = opts.vol != null ? opts.vol : 0.09;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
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
        f.frequency.value = opts.freq || 900;
        f.Q.value = opts.q || 1.4;
        const g = ac.createGain();
        const t0 = ac.currentTime + (opts.delay || 0);
        const vol = opts.vol != null ? opts.vol : 0.05;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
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
        if (!muted) tone(520, 0.08, { type: 'triangle', vol: 0.08 });
        return muted;
      },
      crouch() { noise(0.07, { freq: 650, vol: 0.05 }); },
      step() { noise(0.04, { freq: 420, vol: 0.035 }); tone(180, 0.035, { type: 'triangle', vol: 0.03 }); },
      pileReached(n) {
        const f = 440 + n * 75;
        tone(f, 0.11, { type: 'triangle', vol: 0.09 });
        tone(f * 1.25, 0.14, { type: 'sine', vol: 0.08, delay: 0.06 });
      },
      taliaSleep() {
        tone(440, 0.14, { type: 'sine', endFreq: 330, vol: 0.07 });
        tone(330, 0.18, { type: 'sine', endFreq: 262, vol: 0.06, delay: 0.1 });
      },
      taliaWake() {
        tone(392, 0.09, { type: 'triangle', endFreq: 587, vol: 0.09 });
      },
      caught() {
        tone(310, 0.16, { type: 'sawtooth', endFreq: 170, vol: 0.09 });
        tone(210, 0.28, { type: 'sawtooth', endFreq: 110, vol: 0.09, delay: 0.12 });
      },
      doorOpen() {
        tone(160, 0.28, { type: 'triangle', endFreq: 240, vol: 0.08 });
        tone(523.25, 0.16, { type: 'sine', vol: 0.09, delay: 0.14 });
        tone(783.99, 0.24, { type: 'sine', vol: 0.09, delay: 0.24 });
      },
      humHint() {
        tone(392, 0.28, { type: 'sine', vol: 0.065 });
        tone(587.3, 0.32, { type: 'sine', vol: 0.055, delay: 0.04 });
      },
      curse() {
        tone(260, 0.12, { type: 'triangle', endFreq: 185, vol: 0.09 });
        tone(195, 0.18, { type: 'triangle', endFreq: 140, vol: 0.08, delay: 0.09 });
      },
      found() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, i === 3 ? 0.36 : 0.14, { type: 'sine', vol: 0.1, delay: i * 0.08 });
        });
      },
      payout() {
        [587.3, 740, 880, 1174.7].forEach((f, i) => {
          tone(f, i === 3 ? 0.36 : 0.13, { type: 'triangle', vol: 0.09, delay: i * 0.075 });
        });
      },
      click() { tone(520, 0.045, { type: 'triangle', vol: 0.05 }); },
    };
  })();

  /* ---------------- persistent game state (JSON-safe for App.gameTrack) ---------------- */
  const state = {
    phase: 'intro',
    pile: 0,
    dash: 0,
    talia: 'awake',
    t: AWAKE_MS,
    caught: 0,
    notice: '',
    targetTitle: HUMMING_TARGETS[0].title,
  };

  /* transient runtime controls & animation variables (not serialized) */
  let running = false;
  let crouching = false;
  let exposed = 0;
  let keys = {};
  let sneakRaf = null;
  let lastFrame = 0;
  let stepCooldown = 0;
  let dust = [];
  let zzz = [];
  let flashRed = 0;
  let shelfBooks = [];
  let helpOpen = false;
  let humHintCooldown = 0;

  function stopLoop() {
    if (sneakRaf) { cancelAnimationFrame(sneakRaf); sneakRaf = null; }
  }

  /* ---------------- shared shell: topbar + HUD + help ---------------- */
  function topbarHTML(text, tone = '') {
    const muteLabel = SFX.isMuted() ? '🔇 Sound off' : '🔊 Sound on';
    return `
      <div class="fb-topbar">
        <span class="fb-status-pill ${tone}" id="fb-top-pill">
          <span class="fb-status-dot" aria-hidden="true"></span>
          <span id="fb-top-text">${esc(text)}</span>
        </span>
        <div class="fb-tools">
          <button class="fb-tool-btn" type="button" id="fb-help-btn" aria-label="How to play (shortcut H)">? How to play</button>
          <button class="fb-tool-btn" type="button" id="fb-mute-btn" aria-pressed="${SFX.isMuted() ? 'true' : 'false'}" aria-label="Toggle sound effects (shortcut M)">${muteLabel}</button>
        </div>
      </div>`;
  }

  function hudHTML() {
    const bf = getMeter('blake', 'friendship');
    const st = loadStats();
    const nights = st.nights || 0;
    return `
      <div class="fb-hud" role="region" aria-label="Night mission status">
        <div class="fb-hud-tile">
          <span class="fb-hud-label">Book Piles</span>
          <span class="fb-hud-val">
            <span id="fb-hud-pile">${state.pile} / ${PILES}</span>
            <span class="fb-pips" id="fb-hud-pips" aria-hidden="true">
              ${[0, 1, 2, 3].map(i => `<span class="fb-pip ${i < state.pile ? 'is-done' : ''} ${i === state.pile && state.phase === 'sneak' ? 'is-now' : ''}"></span>`).join('')}
            </span>
          </span>
          <span class="fb-hud-sub">4 dashes to the door</span>
        </div>
        <div class="fb-hud-tile">
          <span class="fb-hud-label">Caught</span>
          <span class="fb-hud-val" id="fb-hud-caught">${state.caught}</span>
          <span class="fb-hud-sub">${state.caught === 0 ? 'Silent as moonlight' : 'Reset to pile 1'}</span>
        </div>
        <div class="fb-hud-tile">
          <span class="fb-hud-label">Blake Friend</span>
          <span class="fb-hud-val">${bf > 0 ? '+' : ''}${bf}%</span>
          <span class="fb-hud-sub">+3% per night run</span>
        </div>
        <div class="fb-hud-tile">
          <span class="fb-hud-label">Purse</span>
          <span class="fb-hud-val">$${getWallet()}</span>
          <span class="fb-hud-sub">+$100 · ${nights} run${nights === 1 ? '' : 's'} done</span>
        </div>
      </div>`;
  }

  function wireShellTools() {
    const hb = $('#fb-help-btn');
    const mb = $('#fb-mute-btn');
    if (hb) hb.addEventListener('click', () => { SFX.click(); helpOpen = true; renderHelpOverlay(); });
    if (mb) mb.addEventListener('click', () => {
      const m = SFX.toggleMute();
      mb.setAttribute('aria-pressed', m ? 'true' : 'false');
      mb.textContent = m ? '🔇 Sound off' : '🔊 Sound on';
    });
  }

  function renderHelpOverlay() {
    const old = $('#fb-help-back');
    if (old) old.remove();
    if (!helpOpen) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="fb-help-back" id="fb-help-back" role="dialog" aria-modal="true" aria-labelledby="fb-help-title">
        <div class="fb-help-box">
          <button class="fb-close-btn" type="button" id="fb-help-close" aria-label="Close how to play">✕</button>
          <span class="rel-badge soon">how to play</span>
          <h2 class="section-title" id="fb-help-title" style="margin-top:6px">Sneak past Talia at night</h2>
          <ol class="fb-help-list">
            <li><b>While Talia is AWAKE (3.2s):</b> <b>Stay behind your book pile.</b> Standing at a stack of books is full cover — Talia cannot see you there even if you don't hold crouch (you can still hold <b>CROUCH</b> with the button, <b>Shift</b>, <b>C</b>, or <b>↓</b> to tuck down for comfort).</li>
            <li><b>While Talia is ASLEEP (3–3.8s):</b> <b>Hold RUN</b> (button, <b>Space</b>, or <b>→</b>) for ~1.2s to dash to the next book stack. Reach cover before she wakes — you can only be exposed and caught between piles!</li>
            <li><b>Forbidden Shelf:</b> After 4 dashes, enter the forbidden door and find the <b>one book that hums</b> (warm golden glow + harmonic waves — hover/tap to inspect).</li>
            <li><b>Collect from Blake:</b> Return to the Triplets Mansion for <b>$100</b> and <b>+3% friendship with Blake</b> (5 plays/day = +2% love!).</li>
          </ol>
          <div class="btn-row"><button class="btn primary" type="button" id="fb-help-ok">Back to the library</button></div>
        </div>
      </div>`;
    const modal = wrap.firstElementChild;
    root.appendChild(modal);
    const close = () => { SFX.click(); helpOpen = false; modal.remove(); };
    $('#fb-help-close', modal).addEventListener('click', close);
    $('#fb-help-ok', modal).addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    $('#fb-help-ok', modal).focus();
  }

  /* ---------------- intro ---------------- */
  function screenIntro() {
    stopLoop();
    const blake = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.blake) || { id: 'blake', name: 'Blake' };
    const bf = getMeter('blake', 'friendship');
    root.innerHTML = `
      <div class="fb-shell">
        ${topbarHTML('The Library · After midnight')}
        ${hudHTML()}
        <div class="fb-parchment">
          <div class="fb-intro-grid">
            <div>
              <span class="rel-badge soon">Blake's Night Mission</span>
              <h2 class="section-title" style="margin-top:6px">Blake has a favour to ask. Sort of.</h2>
              <p class="about">Night. The library is dark except for the lamp on Talia's desk, and she is on guard in front of the Forbidden section. Blake is already crouched behind the first pile of books. “We go when she sleeps,” he says, flat as ever. “We stop when she wakes. Try to keep up.”</p>
              <div class="fb-rule-cards">
                <div class="fb-rule-card"><b>1. Stay Behind Books</b>Any book pile is full cover while Talia is awake — she cannot see you there.</div>
                <div class="fb-rule-card"><b>2. Hold RUN</b>When she nods off, dash to the next pile before she wakes. Four dashes reach the door.</div>
                <div class="fb-rule-card"><b>3. Humming Book</b>Find the one humming tome inside. Blake pays <b>$100</b> + <b>3% friendship</b>.</div>
              </div>
              <div class="btn-row">
                <button class="btn primary" type="button" id="fb-start">Begin the night</button>
              </div>
              <div class="fb-pills">
                <span class="fb-pill is-gold">Purse: $${getWallet()}</span>
                <span class="fb-pill is-friend">Blake Friendship: ${bf > 0 ? '+' : ''}${bf}%</span>
                <span class="fb-pill is-night">Payout: $100 + 3% friend</span>
              </div>
            </div>
            <div class="fb-blake-hero">
              <div class="fb-blake-frame">${getPortrait(blake, { variant: 'calm' })}</div>
              <p class="fb-quote">“If she catches us, I was never here. And you certainly did not know my name.”</p>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#fb-start').addEventListener('click', () => { SFX.click(); startSneak(); });
  }

  /* ---------------- 60fps stealth loop + canvas renderer ---------------- */
  function beginAwake(silent) {
    state.talia = 'awake';
    state.t = AWAKE_MS;
    exposed = 0;
    if (!silent) SFX.taliaWake();
  }
  function beginAsleep() {
    state.talia = 'asleep';
    state.t = 3000 + rnd(800);
    SFX.taliaSleep();
  }

  function triggerCaught(reason) {
    SFX.caught();
    state.caught++;
    state.pile = 0;
    state.dash = 0;
    running = false;
    crouching = false;
    exposed = 0;
    flashRed = 1;
    beginAwake(true);
    state.notice = reason;
    const vp = $('#fb-viewport');
    if (vp) {
      vp.classList.remove('is-shake');
      void vp.offsetWidth;
      vp.classList.add('is-shake');
    }
    syncSneakUI();
  }

  function startSneak(isResume = false) {
    stopLoop();
    state.phase = 'sneak';
    if (!isResume) {
      state.pile = 0;
      state.dash = 0;
      state.caught = 0;
      state.notice = 'Safe behind the books while Talia is awake — wait for her to nod off, then hold RUN.';
      state.targetTitle = HUMMING_TARGETS[rnd(HUMMING_TARGETS.length)].title;
    } else {
      state.notice = 'Resumed behind your book stack — stay behind the books while Talia is awake.';
    }
    running = false;
    crouching = false;
    exposed = 0;
    keys = {};
    dust = [];
    zzz = [];
    flashRed = 0;
    beginAwake(true);
    screenSneak();
  }

  function syncSneakUI() {
    if (state.phase !== 'sneak') return;
    const sleeping = state.talia === 'asleep';
    const atPile = state.dash === 0;
    const topPill = $('#fb-top-pill');
    const topText = $('#fb-top-text');
    if (topPill) {
      topPill.className = `fb-status-pill ${sleeping ? 'is-sleep' : 'is-awake'}`;
    }
    if (topText) {
      topText.textContent = sleeping ? 'Talia asleep · Hold RUN' : 'Talia awake · Stay behind the books';
    }
    const banner = $('#fb-banner');
    if (banner) {
      banner.className = `fb-banner ${sleeping ? 'is-sleep' : 'is-awake'}`;
      banner.innerHTML = `<span>${sleeping ? 'Talia is asleep — HOLD RUN' : 'Talia is awake — Stay behind the books'}</span><span class="fb-banner-time">${Math.max(0, state.t / 1000).toFixed(1)}s</span>`;
    }
    const tb = $('#fb-talia-badge');
    if (tb) tb.classList.toggle('is-sleep', sleeping);
    const tc = $('#fb-talia-chip');
    if (tc) tc.textContent = sleeping ? 'asleep 💤' : 'watching 👀';

    const runBtn = $('#fb-run');
    if (runBtn) {
      runBtn.classList.toggle('is-hold', running);
      runBtn.disabled = !sleeping;
    }
    const crouchBtn = $('#fb-crouch');
    if (crouchBtn) crouchBtn.classList.toggle('is-hold', crouching);

    const dashFill = $('#fb-dash-fill');
    if (dashFill) dashFill.style.width = `${Math.min(100, state.dash)}%`;
    const dashPct = $('#fb-dash-pct');
    if (dashPct) dashPct.textContent = `${Math.round(state.dash)}%`;

    const exFill = $('#fb-exp-fill');
    const exRatio = (!sleeping && !atPile) ? Math.min(100, (exposed / GRACE_MS) * 100) : 0;
    if (exFill) exFill.style.width = `${exRatio}%`;
    const exLbl = $('#fb-exp-lbl');
    if (exLbl) exLbl.textContent = atPile ? 'Hidden' : (sleeping ? 'Dashing' : 'EXPOSED!');

    const hp = $('#fb-hud-pile');
    if (hp) hp.textContent = `${state.pile} / ${PILES}`;
    const hc = $('#fb-hud-caught');
    if (hc) hc.textContent = String(state.caught);
    const pips = $('#fb-hud-pips');
    if (pips) {
      pips.innerHTML = [0, 1, 2, 3].map(i => `<span class="fb-pip ${i < state.pile ? 'is-done' : ''} ${i === state.pile ? 'is-now' : ''}"></span>`).join('');
    }
    const msg = $('#fb-msg');
    if (msg) msg.textContent = state.notice;
  }

  function drawLibraryCanvas(ctx, w, h, now) {
    const sleeping = state.talia === 'asleep';
    const tSec = now * 0.001;
    const floorY = h * 0.78;

    /* midnight sky & tall gothic wall */
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, sleeping ? '#141528' : '#241B2E');
    sky.addColorStop(0.75, sleeping ? '#21223C' : '#35263B');
    sky.addColorStop(1, '#2B1B15');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    /* arched moonlit window in center-right */
    const wx = w * 0.56, wy = 24, ww = 86, wh = floorY - 46;
    ctx.save();
    ctx.beginPath();
    ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.lineTo(wx, wy + wh);
    ctx.closePath();
    ctx.fillStyle = '#243554';
    ctx.fill();
    ctx.clip();
    /* crescent moon */
    ctx.fillStyle = '#FCE8A6';
    ctx.beginPath();
    ctx.arc(wx + ww * 0.62, wy + 44, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#243554';
    ctx.beginPath();
    ctx.arc(wx + ww * 0.7, wy + 39, 14, 0, Math.PI * 2);
    ctx.fill();
    /* drifting moon cloud */
    const cx = wx + ((tSec * 8) % (ww + 50)) - 25;
    ctx.fillStyle = 'rgba(207, 224, 245, .18)';
    ctx.beginPath();
    ctx.ellipse(cx, wy + 64, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    /* window mullions */
    ctx.strokeStyle = '#18111D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.lineTo(wx, wy + wh);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.56);
    ctx.lineTo(wx + ww, wy + wh * 0.56);
    ctx.stroke();

    /* background wooden bookshelves */
    ctx.fillStyle = 'rgba(42, 24, 18, .72)';
    ctx.fillRect(w * 0.16, 18, w * 0.34, floorY - 18);
    ctx.fillRect(w * 0.72, 18, w * 0.15, floorY - 18);
    ctx.strokeStyle = 'rgba(18, 10, 8, .55)';
    ctx.lineWidth = 2;
    for (let sy = 44; sy < floorY; sy += 28) {
      ctx.beginPath();
      ctx.moveTo(w * 0.16, sy); ctx.lineTo(w * 0.5, sy);
      ctx.moveTo(w * 0.72, sy); ctx.lineTo(w * 0.87, sy);
      ctx.stroke();
    }

    /* polished library floorboards + crimson runner rug */
    ctx.fillStyle = '#4B2D1C';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.fillStyle = '#7A2E34';
    ctx.fillRect(w * 0.14, floorY + 7, w * 0.78, h - floorY - 16);
    ctx.strokeStyle = '#DFAE5F';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w * 0.14 + 4, floorY + 10, w * 0.78 - 8, h - floorY - 22);

    /* Talia's wooden desk on far left + brass lamp */
    const deskW = Math.max(70, w * 0.14);
    ctx.fillStyle = '#6E4124';
    ctx.strokeStyle = '#1E0F0A';
    ctx.lineWidth = 2.5;
    ctx.fillRect(6, floorY - 38, deskW, 42);
    ctx.strokeRect(6, floorY - 38, deskW, 42);
    /* brass desk lamp */
    const lampX = deskW - 8;
    const lampY = floorY - 56;
    ctx.strokeStyle = '#DFAE5F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lampX - 10, floorY - 38);
    ctx.lineTo(lampX - 10, lampY);
    ctx.lineTo(lampX + 4, lampY);
    ctx.stroke();
    ctx.fillStyle = sleeping ? '#6B5836' : '#FBE08C';
    ctx.beginPath();
    ctx.arc(lampX + 4, lampY + 4, 8, Math.PI, 0);
    ctx.fill();

    /* sweeping volumetric light cone when Talia is awake */
    const warnPhase = state.t <= 550;
    if (!sleeping) {
      const sweep = reducedMotion() ? 0 : Math.sin(tSec * 2.2) * 18;
      const cone = ctx.createLinearGradient(lampX, lampY, w * 0.88, floorY);
      cone.addColorStop(0, warnPhase ? 'rgba(255, 210, 120, .38)' : 'rgba(255, 224, 146, .42)');
      cone.addColorStop(1, 'rgba(255, 224, 146, .04)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lampX + 6, lampY + 2);
      ctx.lineTo(w * 0.9, floorY - 70 + sweep);
      ctx.lineTo(w * 0.9, floorY + 16);
      ctx.lineTo(lampX + 6, floorY - 12);
      ctx.closePath();
      ctx.fill();
    } else {
      /* floating Zzz bubbles over Talia's desk */
      if (!reducedMotion() && Math.random() < 0.06) {
        zzz.push({ x: 34 + Math.random() * 18, y: floorY - 96, vy: -0.45, life: 1, s: 10 + Math.random() * 6 });
      }
      for (let i = zzz.length - 1; i >= 0; i--) {
        const z = zzz[i];
        z.y += z.vy;
        z.x += Math.sin(tSec * 3 + i) * 0.2;
        z.life -= 0.012;
        if (z.life <= 0) { zzz.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = z.life;
        ctx.fillStyle = '#CFE6F7';
        ctx.font = `900 ${Math.round(z.s)}px Georgia, serif`;
        ctx.fillText('z', z.x, z.y);
        ctx.restore();
      }
    }

    /* Forbidden Door on the far right */
    const doorX = w * 0.885;
    const doorW = Math.max(44, w * 0.095);
    const doorH = floorY - 46;
    ctx.fillStyle = '#3B1E2E';
    ctx.strokeStyle = '#DFAE5F';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(doorX, 46, doorW, doorH, [18, 18, 2, 2]) : ctx.fillRect(doorX, 46, doorW, doorH);
    ctx.fill();
    ctx.stroke();
    /* golden rune glow on forbidden door */
    const doorPulse = 0.55 + Math.sin(tSec * 3) * 0.25;
    ctx.strokeStyle = `rgba(252, 224, 132, ${doorPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(doorX + doorW / 2, 46 + doorH * 0.36, Math.min(14, doorW * 0.28), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FCE38A';
    ctx.font = '800 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('FORBIDDEN', doorX + doorW / 2, 46 + doorH * 0.66, doorW - 6);

    /* coordinate helper for piles 0..4 */
    const startX = Math.max(deskW + 26, w * 0.2);
    const endX = doorX - 18;
    const posToX = (pos) => startX + (pos / PILES) * (endX - startX);

    /* draw 4 sturdy book stacks (cover points 0..3 + final pile at 4) */
    const stackCols = ['#8C3028', '#25395E', '#C9A24A', '#2F5D3A'];
    for (let i = 0; i < PILES; i++) {
      const px = posToX(i);
      const reached = i <= state.pile;
      for (let b = 0; b < 4; b++) {
        const bw = 34 - b * 2;
        const bh = 9;
        const bx = px - bw / 2 + (b % 2 === 0 ? -1 : 1);
        const by = floorY - (b + 1) * bh + 4;
        ctx.fillStyle = stackCols[(i + b) % stackCols.length];
        ctx.strokeStyle = '#1E0F0A';
        ctx.lineWidth = 1.8;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
      }
      if (reached && i === state.pile) {
        ctx.fillStyle = 'rgba(252, 227, 138, .28)';
        ctx.beginPath();
        ctx.ellipse(px, floorY + 6, 22, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* character positions */
    const heroPos = state.pile + state.dash / 100;
    const hx = posToX(heroPos);
    const blakeX = Math.max(startX - 20, hx - 34);

    /* draw Blake (calm shadowy partner) */
    const blakeCrouch = crouching || (!sleeping && exposed === 0);
    const bh = blakeCrouch ? 24 : 38;
    ctx.save();
    ctx.translate(blakeX, floorY + 2);
    ctx.fillStyle = '#382B54';
    ctx.strokeStyle = '#180E1A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-10, -bh, 20, bh, 8) : ctx.fillRect(-10, -bh, 20, bh);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5DFC9';
    ctx.beginPath();
    ctx.arc(0, -bh - 7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E1629';
    ctx.beginPath();
    ctx.arc(0, -bh - 9, 8.2, Math.PI, 0);
    ctx.fill();
    ctx.restore();

    /* draw Hero (you!) with crouch/run animation */
    const bob = running && !reducedMotion() ? Math.abs(Math.sin(tSec * 18)) * 5 : 0;
    const hh = crouching ? 22 : 38;
    ctx.save();
    ctx.translate(hx, floorY + 2 - bob);
    /* cloak body */
    ctx.fillStyle = crouching ? '#A894D6' : '#E87A96';
    ctx.strokeStyle = '#1E0F0A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-11, -hh, 22, hh, 9) : ctx.fillRect(-11, -hh, 22, hh);
    ctx.fill();
    ctx.stroke();
    /* head */
    ctx.fillStyle = '#FBE2CC';
    ctx.beginPath();
    ctx.arc(0, -hh - 8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    /* flowing scarf when running */
    if (running) {
      ctx.strokeStyle = '#FBE08C';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -hh + 4);
      ctx.quadraticCurveTo(-18, -hh + 2 + Math.sin(tSec * 20) * 4, -26, -hh + 7);
      ctx.stroke();
    }
    /* danger exclamation only when exposed between piles while awake */
    if (!sleeping && (state.dash > 0 || running)) {
      ctx.fillStyle = '#FF5D6C';
      ctx.font = '900 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -hh - 22);
    }
    ctx.restore();

    /* footstep dust puffs */
    if (running && !reducedMotion() && Math.random() < 0.35) {
      dust.push({ x: hx - 8, y: floorY, vx: -0.7 - Math.random() * 0.7, vy: -0.5 - Math.random() * 0.6, life: 1, r: 3 + Math.random() * 3 });
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.x += d.vx;
      d.y += d.vy;
      d.life -= 0.04;
      if (d.life <= 0) { dust.splice(i, 1); continue; }
      ctx.globalAlpha = d.life * 0.65;
      ctx.fillStyle = '#F5E4C8';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* caught flash overlay */
    if (flashRed > 0) {
      flashRed = Math.max(0, flashRed - 0.05);
      ctx.fillStyle = `rgba(220, 62, 74, ${flashRed * 0.38})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function screenSneak() {
    stopLoop();
    root.innerHTML = `
      <div class="fb-shell">
        ${topbarHTML('Talia awake · Stay behind the books', 'is-awake')}
        ${hudHTML()}
        <div class="fb-viewport" id="fb-viewport">
          <div class="fb-banner is-awake" id="fb-banner"><span>Talia is awake — Stay behind the books</span><span class="fb-banner-time">3.2s</span></div>
          <div class="fb-talia-badge" id="fb-talia-badge">
            <div class="fb-talia-pic"><img src="assets/portraits/talia-1.jpg" alt="Talia on guard"></div>
            <span class="fb-talia-chip" id="fb-talia-chip">watching 👀</span>
          </div>
          <canvas class="fb-canvas" id="fb-canvas" aria-label="Midnight library stealth scene"></canvas>
          <div class="fb-meters">
            <div>
              <div class="fb-meter-lbl"><span>Dash to next stack</span><span id="fb-dash-pct">0%</span></div>
              <div class="fb-bar"><div class="fb-bar-fill" id="fb-dash-fill"></div></div>
            </div>
            <div>
              <div class="fb-meter-lbl"><span>Cover status</span><span id="fb-exp-lbl">Hidden</span></div>
              <div class="fb-bar"><div class="fb-bar-fill is-danger" id="fb-exp-fill"></div></div>
            </div>
          </div>
        </div>
        <div class="fb-control-deck">
          <div class="fb-pads">
            <button class="fb-pad fb-pad-crouch" type="button" id="fb-crouch" aria-label="Optional: hold to crouch behind the book pile (Shift, C, or Down Arrow)">
              <span>HOLD CROUCH</span>
              <small>Shift / C / ↓ · optional tuck</small>
            </button>
            <button class="fb-pad fb-pad-run" type="button" id="fb-run" disabled aria-label="Hold to run to the next book pile (Space or Right Arrow)">
              <span>HOLD RUN</span>
              <small>Space / → · when asleep</small>
            </button>
          </div>
          <p class="fb-msg" id="fb-msg" role="status">${esc(state.notice)}</p>
        </div>
      </div>`;
    wireShellTools();

    const bindHold = (el, setter, onStart) => {
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        if (el.disabled) return;
        setter(true);
        if (onStart) onStart();
        syncSneakUI();
      };
      const up = (e) => {
        if (e) e.preventDefault();
        setter(false);
        syncSneakUI();
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bindHold($('#fb-crouch'), (v) => { crouching = v; }, () => SFX.crouch());
    bindHold($('#fb-run'), (v) => { running = v; });

    syncSneakUI();
    lastFrame = performance.now();

    const loop = (now) => {
      if (state.phase !== 'sneak') { sneakRaf = null; return; }
      const canvas = $('#fb-canvas');
      if (!canvas || !document.body.contains(canvas)) { sneakRaf = null; return; }

      const dt = Math.min(80, Math.max(0, now - lastFrame));
      lastFrame = now;

      if (!helpOpen) {
        state.t -= dt;
        const atPile = state.dash === 0;
        if (state.talia === 'awake') {
          if (running) {
            triggerCaught('Talia looked up! She saw you dash into the open. Back to the first pile.');
          } else if (!atPile) {
            exposed += dt;
            if (exposed > GRACE_MS) {
              triggerCaught('Talia spotted you in the open between piles! Back to the first pile.');
            }
          } else {
            exposed = 0;
          }
          if (state.t <= 0) beginAsleep();
        } else {
          if (running) {
            state.dash += (dt / DASH_MS) * 100;
            stepCooldown -= dt;
            if (stepCooldown <= 0) { SFX.step(); stepCooldown = 190; }
            if (state.dash >= 100) {
              state.dash = 0;
              state.pile++;
              SFX.pileReached(state.pile);
              if (state.pile >= PILES) {
                stopLoop();
                SFX.doorOpen();
                state.phase = 'door';
                screenDoor();
                return;
              }
              state.notice = `Behind pile ${state.pile} of ${PILES} — tucked behind the books. Keep dashing or wait when she wakes.`;
            }
          }
          if (state.t <= 0) {
            if (state.dash > 0 && running) {
              triggerCaught('You were still dashing when Talia woke up! Back to the start.');
            } else {
              beginAwake();
            }
          }
        }
        syncSneakUI();
      }

      /* draw 60fps scene */
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 272;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawLibraryCanvas(ctx, w, h, now);
      }

      sneakRaf = requestAnimationFrame(loop);
    };
    sneakRaf = requestAnimationFrame(loop);
  }

  /* ---------------- the forbidden door ---------------- */
  function screenDoor() {
    stopLoop();
    running = false;
    crouching = false;
    const blake = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.blake) || { id: 'blake', name: 'Blake' };
    root.innerHTML = `
      <div class="fb-shell">
        ${topbarHTML('Past Talia · The Forbidden Door', 'is-done')}
        ${hudHTML()}
        <div class="fb-parchment">
          <div class="bq-scene">
            <div class="bq-face">${getPortrait(blake, { variant: 'calm' })}</div>
            <div class="bq-dialogue">
              <span class="rel-badge">the forbidden door</span>
              <h2 class="section-title" style="margin-top:4px">You are in.</h2>
              <p class="about">Four quiet dashes, one unlocked rune door. Behind it the shelves stretch higher than the library roof should allow. Blake nods at the nearest dark oak shelf.</p>
              <p class="hand">“Find the one that hums — <b>${esc(state.targetTitle)}</b>. Several books glow, and half of them bite. Listen closely and don't grab the wrong one.”</p>
              <div class="btn-row">
                <button class="btn primary" type="button" id="fb-to-books">Inspect the forbidden shelf →</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#fb-to-books').addEventListener('click', () => {
      SFX.click();
      state.phase = 'books';
      screenBooks();
    });
  }

  /* ---------------- the forbidden shelf: 16 books, 1 humming ---------------- */
  function screenBooks() {
    stopLoop();
    state.notice = '';
    shelfBooks = makeShelf();
    const humBook = shelfBooks.find(b => b.hum);
    if (humBook) state.targetTitle = humBook.title;

    root.innerHTML = `
      <div class="fb-shell">
        ${topbarHTML('The Forbidden Shelf · Find the humming book', 'is-sleep')}
        ${hudHTML()}
        <div class="fb-parchment" style="padding:14px 16px">
          <span class="rel-badge soon">the forbidden shelf · 16 tomes</span>
          <h2 class="section-title" style="margin-top:5px">Which book is humming?</h2>
          <p class="about" style="margin:4px 0 0">Several tomes glow in the dark, and cursed ones snap back. Hover or focus a spine to sense it — look for the <b>warm golden shimmer &amp; harmonic ripples (♪)</b>.</p>
        </div>

        <div class="fb-books-case">
          <div class="fb-books-grid" role="group" aria-label="Sixteen forbidden books">
            ${shelfBooks.map((b, i) => `
              <button class="fb-tome ${b.hum ? 'is-hum' : ''} ${b.glow ? 'is-glow' : ''}" type="button" data-i="${i}" aria-label="${esc(b.title)}${b.hum ? ', humming warmly' : b.glow ? ', glowing silently' : ', cold and silent'}">
                ${b.hum ? '<span class="fb-hum-waves" aria-hidden="true">♪ ∿ ♪</span>' : ''}
                <span class="fb-spine" style="background:${b.c};height:${b.h}px">
                  <span class="fb-spine-band"></span>
                  <span class="fb-spine-glyph" aria-hidden="true">${b.glyph}</span>
                  <span class="fb-spine-band"></span>
                </span>
              </button>`).join('')}
          </div>
          <div class="fb-shelf-plank" aria-hidden="true"></div>
          <div class="fb-inspect-bar">
            <span class="fb-inspect-title" id="fb-inspect-title">Run your hand across the spines…</span>
            <span class="fb-inspect-sense" id="fb-inspect-sense">Listening closely</span>
          </div>
        </div>
        <p class="fb-msg" id="fb-msg" role="status"></p>
      </div>`;
    wireShellTools();

    const inspectTitle = $('#fb-inspect-title');
    const inspectSense = $('#fb-inspect-sense');
    const msg = $('#fb-msg');

    root.querySelectorAll('.fb-tome').forEach(btn => {
      const i = parseInt(btn.dataset.i, 10);
      const book = shelfBooks[i];
      const inspect = () => {
        inspectTitle.textContent = book.title;
        if (book.hum) {
          inspectSense.textContent = '♪ Warm & humming softly!';
          inspectSense.classList.add('is-hum');
          const now = Date.now();
          if (now - humHintCooldown > 550) { SFX.humHint(); humHintCooldown = now; }
        } else if (book.glow) {
          inspectSense.textContent = '✦ Glowing — completely silent';
          inspectSense.classList.remove('is-hum');
        } else {
          inspectSense.textContent = '❄ Cold parchment — silent';
          inspectSense.classList.remove('is-hum');
        }
      };
      btn.addEventListener('pointerenter', inspect);
      btn.addEventListener('focus', inspect);
      btn.addEventListener('click', () => {
        inspect();
        if (book.hum) {
          SFX.found();
          state.phase = 'found';
          screenFound();
        } else {
          SFX.curse();
          state.notice = `${book.title}: ${book.curse}`;
          msg.textContent = state.notice;
          btn.classList.remove('is-wrong');
          void btn.offsetWidth;
          btn.classList.add('is-wrong');
        }
      });
    });
  }

  /* ---------------- found → back to Triplets Mansion ---------------- */
  function screenFound() {
    stopLoop();
    root.innerHTML = `
      <div class="fb-shell">
        ${topbarHTML('Tome recovered · Escape through the window', 'is-done')}
        ${hudHTML()}
        <div class="fb-parchment">
          <span class="rel-badge">found it</span>
          <h2 class="section-title" style="margin-top:6px">${esc(state.targetTitle)} is yours.</h2>
          <p class="about">The leather spine is warm in your palms and hums a low golden note that refuses to stop. Blake takes one glance, nods the way an extraordinarily unbothered man nods, and points at the tall side window.</p>
          <div class="btn-row">
            <button class="btn primary" type="button" id="fb-home">Back to the Triplets Mansion →</button>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#fb-home').addEventListener('click', () => {
      state.phase = 'pay';
      screenPay();
    });
  }

  /* ---------------- Blake's payout ($100 + 3% friendship + trackPlay) ---------------- */
  function screenPay() {
    stopLoop();
    SFX.payout();
    const before = getWallet();
    const after = addWallet(100);
    const fBefore = getMeter('blake', 'friendship');
    setMeter('blake', 'friendship', fBefore + 3);
    trackPlay('blake');
    const fAfter = getMeter('blake', 'friendship');

    const st = loadStats();
    st.nights = (st.nights || 0) + 1;
    if (state.caught === 0) st.ghost = (st.ghost || 0) + 1;
    saveStats(st);

    const line = BLAKE_PAY_LINES[rnd(BLAKE_PAY_LINES.length)];
    const blake = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.blake) || { id: 'blake', name: 'Blake' };
    const rank = state.caught === 0 ? 'Phantom Heist' : (state.caught <= 2 ? 'Quiet Footsteps' : 'Made It Out');

    root.innerHTML = `
      <div class="fb-shell">
        ${topbarHTML(`Night complete · ${rank}`, 'is-done')}
        ${hudHTML()}
        <div class="fb-parchment">
          <div class="bq-scene">
            <div class="bq-face">${getPortrait(blake, { variant: 'calm' })}</div>
            <div class="bq-dialogue">
              <span class="rel-badge soon">Triplets Mansion · ${esc(rank)}</span>
              <h2 class="section-title" style="margin-top:4px">Blake hands you a hundred and looks at the ceiling.</h2>
              <p class="about">${esc(line)} <i>${esc(state.targetTitle)}</i> slides into a coat pocket that was not there a moment ago. Your purse: <b>$${before} → $${after}</b>.</p>
              <p class="about"><b>+3% friendship with Blake</b> (${fBefore > 0 ? '+' : ''}${fBefore}% → ${fAfter > 0 ? '+' : ''}${fAfter}%).</p>
            </div>
          </div>

          <div class="fb-res-grid">
            <div class="fb-res-tile"><b>+$100</b><span>Paid by Blake</span></div>
            <div class="fb-res-tile"><b>+3%</b><span>Blake Friendship</span></div>
            <div class="fb-res-tile"><b>${state.caught === 0 ? 'Unseen' : state.caught + '× caught'}</b><span>Stealth Rating</span></div>
          </div>

          <div class="btn-row">
            <button class="btn primary" type="button" id="fb-again">Another night</button>
            <a class="btn ghost" href="character.html?id=blake">Back to Blake ${arrowIcon()}</a>
          </div>
        </div>
      </div>`;
    wireShellTools();
    $('#fb-again').addEventListener('click', () => {
      SFX.click();
      state.phase = 'intro';
      screenIntro();
    });
  }

  /* ---------------- keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (!document.body.contains(root)) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      helpOpen = false;
      const m = $('#fb-help-back');
      if (m) m.remove();
      return;
    }
    if (helpOpen) return;

    const k = e.key.toLowerCase();
    if (k === 'm') { const b = $('#fb-mute-btn'); if (b) b.click(); return; }
    if (k === 'h' || e.key === '?') { const b = $('#fb-help-btn'); if (b) b.click(); return; }

    if (state.phase !== 'sneak') return;
    if (e.code === 'Space' || e.code === 'ArrowRight') {
      e.preventDefault();
      if (!keys.run) { keys.run = true; running = true; syncSneakUI(); }
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC' || e.code === 'ArrowDown') {
      e.preventDefault();
      if (!keys.crouch) { keys.crouch = true; crouching = true; SFX.crouch(); syncSneakUI(); }
    }
  });

  document.addEventListener('keyup', (e) => {
    if (state.phase !== 'sneak') return;
    if (e.code === 'Space' || e.code === 'ArrowRight') {
      e.preventDefault();
      keys.run = false;
      running = false;
      syncSneakUI();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC' || e.code === 'ArrowDown') {
      e.preventDefault();
      keys.crouch = false;
      crouching = false;
      syncSneakUI();
    }
  });

  window.addEventListener('blur', () => {
    running = false;
    crouching = false;
    keys = {};
  });

  /* ---------------- saved progress (existing SAVE_KEY = 'forbidden') ---------------- */
  const savedRun = typeof safeApp.gameLoad === 'function' ? safeApp.gameLoad(SAVE_KEY) : null;
  const FB_SCREENS = { door: screenDoor, books: screenBooks };
  let resumed = false;
  if (savedRun && savedRun.phase === 'sneak' && typeof savedRun.pile === 'number') {
    Object.assign(state, savedRun, { talia: 'awake', t: AWAKE_MS, notice: '' });
    if (!state.targetTitle) state.targetTitle = HUMMING_TARGETS[0].title;
    resumed = 'sneak';
  } else if (savedRun && FB_SCREENS[savedRun.phase]) {
    Object.assign(state, savedRun, { notice: '' });
    if (!state.targetTitle) state.targetTitle = HUMMING_TARGETS[0].title;
    resumed = savedRun.phase;
  }
  if (typeof safeApp.gameTrack === 'function') safeApp.gameTrack(SAVE_KEY, state);
  if (resumed === 'sneak') {
    startSneak(true);
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else if (resumed) {
    FB_SCREENS[state.phase]();
    if (typeof safeApp.gameOver === 'function') safeApp.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
