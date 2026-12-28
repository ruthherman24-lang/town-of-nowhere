/* ============================================================
   THE TOWN HALL LEDGER — Orion's minigame (indie rebuild)
   ------------------------------------------------------------
   Preserved rules & site hooks:
     - 15 papers per desk (5 official FILE IT, 5 junk SHRED IT,
       5 rumour GOSSIP), shuffled.
     - Right sort: +1 right, +$2 coin tin. Wrong sort: +1 wrong.
     - After every 5th paper (3 times per desk), Orion leans over
       and asks who a rumour is about (3 resident portraits):
       right = +1 right, +$4 coin tin; wrong = +1 wrong.
     - End of desk: bonus secret if 0 mistakes, then collect $40
       through Orion's Town Hall gossip flow (Orion.flow), then
       +2% friendship with Orion & App.trackPlay('orion') (5/day).
     - Save & resume via App.gameLoad / gameTrack / gameOver using
       SAVE_KEY = 'ledger'.
   ============================================================ */
(() => {
  const root = document.getElementById('lg-game');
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
  const orionChar = () => getChar('orion') || { id: 'orion', name: 'Orion', imgs: ['assets/portraits/orion-1.jpg'] };
  const charPortrait = (id, v = 'calm') => {
    const c = getChar(id);
    return c ? App.portrait(c, { variant: v }) : App.portrait(orionChar(), { variant: v });
  };
  const orionMini = (cls = '') => App.miniPortrait(orionChar(), cls);
  const nameOf = (id) => { const c = getChar(id); return (c && c.name) || id; };
  const jobOf = (id) => { const c = getChar(id); return (c && c.job) || ''; };
  const arrowIco = () => (App.ICON && App.ICON.arrow ? App.ICON.arrow('ico-arrow') : '→');

  /* ---------------- exact game constants & richer pools ---------------- */
  const SAVE_KEY = 'ledger';
  const MUTE_KEY = 'town-of-nowhere-ledger-mute-v1';
  const TOTAL = 15;
  const STEP_GUESS = 5;

  /* Original 26 slips + 12 crisp lore-faithful additions */
  const ITEMS = [
    // official (file)
    { text: 'A tax slip for the Bubble Tea shop.', kind: 'file' },
    { text: 'The deed to the lighthouse.', kind: 'file' },
    { text: 'The police budget — mostly tea and biscuits.', kind: 'file' },
    { text: "The school's register: six students and one ferret.", kind: 'file' },
    { text: 'A bill for the fountain repairs.', kind: 'file' },
    { text: 'The ferry timetable for next season.', kind: 'file' },
    { text: "The tavern's fire-and-water permit.", kind: 'file' },
    { text: "The flower shop's licence to sell roses.", kind: 'file' },
    { text: 'The library late-fee ledger.', kind: 'file' },
    { text: "The fisherhouse catch record for the year.", kind: 'file' },
    { text: 'Annual bridge inspection seal for the river crossing.', kind: 'file' },
    { text: 'The Beauty Boutique business licence renewal.', kind: 'file' },
    { text: "Doctor's clinic charter signed by the Town Council.", kind: 'file' },
    { text: 'Quarterly municipal lamp-oil invoice.', kind: 'file' },
    // junk (shred)
    { text: 'A shopping list scribbled on the back of an old poster.', kind: 'shred' },
    { text: 'A leaflet for a raffle that ended last year.', kind: 'shred' },
    { text: 'A menu for a restaurant that has never existed.', kind: 'shred' },
    { text: 'A page of scribbles that look like a duck.', kind: 'shred' },
    { text: 'A birthday card addressed to “nobody in particular”.', kind: 'shred' },
    { text: 'A receipt for “six hundred spoons”.', kind: 'shred' },
    { text: 'A letter addressed to “the other town”.', kind: 'shred' },
    { text: 'Three crumpled napkins with the same joke on them.', kind: 'shred' },
    { text: 'A coupon for half-off clouds, expired in 1998.', kind: 'shred' },
    { text: 'A doodle of a top hat wearing a smaller top hat.', kind: 'shred' },
    { text: 'Half a crossword puzzle where every answer is “soup”.', kind: 'shred' },
    { text: 'An empty wrapper that smells faintly of peppermint.', kind: 'shred' },
    // gossip (tell Orion)
    { text: 'A note: someone keeps buying two of everything.', kind: 'gossip' },
    { text: 'A whisper: somebody saw Angel at the shore after dark, turning stones into jewellery.', kind: 'gossip' },
    { text: 'A scribble: the lighthouse lamp was left on all night again.', kind: 'gossip' },
    { text: 'Heard it from the bartender: somebody in town is learning the guitar.', kind: 'gossip' },
    { text: 'A rumour: there is a wolf in the forest that sits at a table like a person.', kind: 'gossip' },
    { text: 'A note in a small hand: “I was here first.”', kind: 'gossip' },
    { text: 'Anonymous: the butterfly is not to be trusted.', kind: 'gossip' },
    { text: 'Someone swears the fountain makes wishes now.', kind: 'gossip' },
    { text: 'Overheard at dusk: the mayor owns a cat tree and still no cat.', kind: 'gossip' },
    { text: 'A folded whisper: a glowing fish at the pier gave someone stock advice.', kind: 'gossip' },
    { text: 'Unsigned slip: one of the library mirrors answered back on Thursday.', kind: 'gossip' },
    { text: 'A hurried rumour: someone spotted a toad guarding a pile of gold coins.', kind: 'gossip' },
  ];

  /* Original 10 rumour guesses + 6 extra lore-accurate character rumours */
  const GUESSES = [
    { clue: 'Someone bought twelve kilos of flour and a tower of butter this week.', answer: 'miss-possie', opts: ['miss-possie', 'rosie', 'barbie'] },
    { clue: 'Someone was out at the shore again, turning stones into jewellery.', answer: 'angel', opts: ['angel', 'iris', 'astra'] },
    { clue: "Someone's wolf has been asleep on the bakery step since Tuesday.", answer: 'nyx', opts: ['nyx', 'nina', 'talia'] },
    { clue: 'Someone received twelve letters of complaint about the library noise.', answer: 'talia', opts: ['talia', 'sirius', 'prof-figg'] },
    { clue: "Someone has been delivering everybody's letters on time — for once.", answer: 'corey', opts: ['corey', 'kayl', 'oliver'] },
    { clue: 'Someone ordered a dozen bubble teas “for the whole family”.', answer: 'maggie', opts: ['maggie', 'rosie', 'barbie'] },
    { clue: 'Someone was seen slipping into the forbidden section at night.', answer: 'blake', opts: ['blake', 'ken', 'jake'] },
    { clue: 'Someone is sewing gemstones into the hem of a new dress.', answer: 'barbie', opts: ['barbie', 'violette', 'nyx'] },
    { clue: "Someone's fishing boat came back with a fish as long as the boat.", answer: 'kayl', opts: ['kayl', 'anthony', 'jake'] },
    { clue: "Someone's butterfly keeps telling patients the wrong medicine.", answer: 'wendy', opts: ['wendy', 'angel', 'talia'] },
    { clue: 'Someone drank coffee out of a mug the size of their own arm during morning class.', answer: 'sirius', opts: ['sirius', 'poe', 'prof-figg'] },
    { clue: 'Someone brewed a glowing emerald potion in the back of the antique shop.', answer: 'sebastian', opts: ['sebastian', 'violette', 'orion'] },
    { clue: 'Someone tied an apron on and got the entire bistro behaving in three seconds flat.', answer: 'flynn', opts: ['flynn', 'ken', 'oliver'] },
    { clue: 'Someone sold the exact same bouquet of tulips three times before noon.', answer: 'rosie', opts: ['rosie', 'maggie', 'nina'] },
    { clue: 'Someone told a screaming antique mirror to hush — and it immediately hushed.', answer: 'violette', opts: ['violette', 'talia', 'vanessa'] },
    { clue: 'Someone has been sneaking brass gears into the back room of the lighthouse.', answer: 'anika', opts: ['anika', 'vanessa', 'corey'] },
  ];

  const KIND_LABEL = { file: 'FILE IT', shred: 'SHRED IT', gossip: 'GOSSIP' };
  const KIND_HINT  = { file: 'that is official town business', shred: 'that is junk, not a record', gossip: 'that is gossip' };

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
          const len = Math.floor(ctx.sampleRate * 0.4);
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
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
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
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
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
        if (!muted) tone(587.3, 0, 0.09, 'sine', 0.08, 784);
        return muted;
      },
      sort(kind) {
        if (kind === 'file') {
          tone(210, 0, 0.09, 'triangle', 0.11, 145);
          tone(659.25, 0.05, 0.13, 'sine', 0.08, 880);
        } else if (kind === 'shred') {
          noise(0, 0.2, 'bandpass', 1900, 760, 0.11);
          tone(783.99, 0.08, 0.1, 'sine', 0.06, 987.77);
        } else {
          /* Gossip shimmer + coin clink */
          tone(739.99, 0, 0.14, 'sine', 0.08, 987.77);
          tone(1174.66, 0.06, 0.18, 'sine', 0.075, 1318.5);
        }
      },
      coinClink(big = false) {
        tone(1318.5, 0.04, 0.12, 'sine', 0.075, 1760);
        if (big) {
          tone(1567.98, 0.1, 0.15, 'sine', 0.08, 2093);
          tone(1046.5, 0, 0.12, 'triangle', 0.08);
        }
      },
      wrong() {
        tone(240, 0, 0.14, 'triangle', 0.1, 175);
        tone(175, 0.1, 0.18, 'sine', 0.09, 135);
      },
      leanIn() {
        [440, 554.37, 659.25].forEach((f, i) => tone(f, i * 0.065, 0.2, 'sine', 0.075));
      },
      victory() {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.06, 0.26, 'triangle', 0.09));
      },
      click() {
        tone(520, 0, 0.06, 'sine', 0.06, 660);
      },
    };
  })();

  /* ---------------- serializable state ---------------- */
  const state = {
    phase: 'intro', // intro | desk | guess | guessResult | end | paid
    queue: [],
    gQueue: [],
    idx: 0,
    gi: 0,
    right: 0,
    wrong: 0,
    coins: 0,
    streak: 0,
    bestStreak: 0,
    notice: '',
    lastGuessRight: false,
    lastGuessAnswer: '',
  };

  /* transient runtime (not serialized) */
  const rt = {
    busy: false,
    helpOpen: false,
    lastMood: 'neutral', // neutral | good | oops
    orionLine: 'Official goes in the ledger, junk goes to the shredder, and whispers come straight to me.',
    raf: 0,
    lastTs: 0,
    canvas: null,
    ctx: null,
    dpr: 1,
    w: 600,
    h: 222,
    t: 0,
    shake: 0,
    toadHop: 0,
    drawerOpen: 0.25,
    coinFlash: 0,
    particles: [],
    advanceTimer: null,
  };

  function clearRuntime() {
    if (rt.advanceTimer) { clearTimeout(rt.advanceTimer); rt.advanceTimer = null; }
    rt.busy = false;
  }

  /* ---------------- canvas FX: Orion's Town Hall bank desk & Trevor the toad ---------------- */
  function spawnFX(xFrac, yFrac, color, count = 14, kind = 'spark') {
    if (reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 45 + Math.random() * 105;
      rt.particles.push({
        x: xFrac * rt.w,
        y: yFrac * rt.h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 38,
        size: kind === 'shred' ? 3 + Math.random() * 3 : 2.5 + Math.random() * 3.5,
        color,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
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
        rt.shake = Math.max(0, rt.shake - dt * 3.5);
        rt.toadHop = Math.max(0, rt.toadHop - dt * 2.2);
        rt.coinFlash = Math.max(0, rt.coinFlash - dt * 2.4);
        const targetDrawer = state.phase === 'guess' || state.phase === 'end' ? 0.9 : 0.25;
        rt.drawerOpen += (targetDrawer - rt.drawerOpen) * Math.min(1, dt * 4);
        for (let i = rt.particles.length - 1; i >= 0; i--) {
          const p = rt.particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) { rt.particles.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 170 * dt;
          p.rot += p.vrot * dt;
        }
      }
      drawBankScene();
      if (!reducedMotion) {
        rt.raf = requestAnimationFrame(tick);
      } else {
        rt.raf = 0;
      }
    };
    rt.raf = requestAnimationFrame(tick);
  }

  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawBankScene() {
    const c = rt.ctx;
    if (!c) return;
    const w = rt.w, h = rt.h;
    c.save();
    c.scale(rt.dpr, rt.dpr);

    if (rt.shake > 0) {
      const mag = rt.shake * 4;
      c.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag * 0.6);
    }

    /* 1. Sage-green damask bank office wall (matches Orion's room palette!) */
    const wallG = c.createLinearGradient(0, 0, 0, h * 0.58);
    wallG.addColorStop(0, '#364A3D');
    wallG.addColorStop(1, '#243129');
    c.fillStyle = wallG;
    c.fillRect(0, 0, w, h * 0.58);

    /* Gold pinstripe wallpaper accent */
    c.strokeStyle = 'rgba(242, 210, 75, 0.08)';
    c.lineWidth = 1.5;
    for (let x = 18; x < w; x += 34) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h * 0.58); c.stroke();
    }

    /* Emerald glass banker's lamp (left-center) */
    const lampX = w * 0.22, lampY = h * 0.24;
    const coneG = c.createRadialGradient(lampX, lampY + 18, 6, lampX, h * 0.68, w * 0.42);
    coneG.addColorStop(0, 'rgba(249, 224, 128, 0.34)');
    coneG.addColorStop(0.55, 'rgba(130, 198, 146, 0.12)');
    coneG.addColorStop(1, 'rgba(36, 49, 41, 0)');
    c.fillStyle = coneG;
    c.fillRect(0, 0, w, h);

    /* Lamp brass stand + green shade */
    c.strokeStyle = '#2A150C';
    c.lineWidth = 2.2;
    c.fillStyle = '#D9A741';
    c.fillRect(lampX - 3, lampY + 12, 6, h * 0.36);
    c.strokeRect(lampX - 3, lampY + 12, 6, h * 0.36);
    c.beginPath();
    c.ellipse(lampX, lampY + 10, 26, 13, 0, Math.PI, Math.PI * 2);
    c.closePath();
    c.fillStyle = '#3B8A5B';
    c.fill();
    c.stroke();

    /* 2. Mahogany banker's desk */
    const deskY = h * 0.56;
    const deskG = c.createLinearGradient(0, deskY, 0, h);
    deskG.addColorStop(0, '#7E4A28');
    deskG.addColorStop(0.18, '#66381D');
    deskG.addColorStop(1, '#422211');
    c.fillStyle = deskG;
    c.fillRect(0, deskY, w, h - deskY);
    c.strokeStyle = '#2A150C';
    c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(0, deskY); c.lineTo(w, deskY); c.stroke();

    /* 3. Open leather-bound Town Ledger (left) */
    const ledX = w * 0.14, ledY = deskY + 12, ledW = Math.min(130, w * 0.25), ledH = 54;
    rrect(c, ledX, ledY, ledW, ledH, 6);
    c.fillStyle = '#3A2116';
    c.fill(); c.stroke();
    rrect(c, ledX + 5, ledY + 4, ledW / 2 - 6, ledH - 9, 3);
    c.fillStyle = '#FFF9EE'; c.fill(); c.stroke();
    rrect(c, ledX + ledW / 2 + 1, ledY + 4, ledW / 2 - 6, ledH - 9, 3);
    c.fillStyle = '#FBF0DC'; c.fill(); c.stroke();
    c.strokeStyle = 'rgba(75, 42, 35, 0.35)';
    c.lineWidth = 1.4;
    for (let l = 0; l < 4; l++) {
      c.beginPath();
      c.moveTo(ledX + 10, ledY + 14 + l * 8);
      c.lineTo(ledX + ledW / 2 - 6, ledY + 14 + l * 8);
      c.moveTo(ledX + ledW / 2 + 6, ledY + 14 + l * 8);
      c.lineTo(ledX + ledW - 10, ledY + 14 + l * 8);
      c.stroke();
    }

    /* 4. Orion's shared Money & Secrets Drawer (center) */
    const drW = Math.min(148, w * 0.28), drH = 44;
    const drX = w * 0.5 - drW / 2, drY = deskY + 16 + rt.drawerOpen * 10;
    /* Drawer glow inside (yellow & obsidian-violet magic) */
    const gl = c.createRadialGradient(w * 0.5, drY + 8, 4, w * 0.5, drY + 8, 56);
    gl.addColorStop(0, `rgba(242, 210, 75, ${0.32 + rt.drawerOpen * 0.3})`);
    gl.addColorStop(1, 'rgba(242, 210, 75, 0)');
    c.fillStyle = gl;
    c.fillRect(drX - 24, drY - 30, drW + 48, 70);

    rrect(c, drX, drY, drW, drH, 6);
    c.fillStyle = '#4B2A18';
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    /* Brass drawer handle */
    rrect(c, w * 0.5 - 18, drY + 16, 36, 10, 5);
    c.fillStyle = '#F2D24B';
    c.fill(); c.stroke();

    /* Remaining paper pile sitting on top of desk */
    const remPapers = state.phase === 'desk' ? Math.max(0, state.queue.length - state.idx)
      : state.phase === 'guess' || state.phase === 'guessResult' ? Math.max(0, state.queue.length - state.idx)
      : state.phase === 'end' || state.phase === 'paid' ? 0 : 12;
    for (let p = 0; p < Math.min(10, remPapers); p++) {
      rrect(c, w * 0.5 - 28 + (p % 2), deskY - 4 - p * 2.6, 56, 20, 3);
      c.fillStyle = p === Math.min(10, remPapers) - 1 ? '#FFFDF8' : '#F3E3C7';
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = '#2A150C';
      c.stroke();
    }

    /* 5. Gold Coin Tin + growing coin stacks (right-center) */
    const tinX = w * 0.75, tinY = deskY + 26;
    const stacks = Math.min(16, Math.floor(state.coins / 2));
    for (let s = 0; s < stacks; s++) {
      const colIdx = s % 3;
      const rowIdx = Math.floor(s / 3);
      const cx = tinX - 16 + colIdx * 16;
      const cy = tinY - 2 - rowIdx * 4.5;
      c.beginPath();
      c.ellipse(cx, cy, 8.5, 4, 0, 0, Math.PI * 2);
      c.fillStyle = rt.coinFlash > 0.2 ? '#FFF3B0' : '#F2D24B';
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = '#2A150C';
      c.stroke();
    }
    /* Tin front rim */
    rrect(c, tinX - 28, tinY + 2, 56, 26, 6);
    c.fillStyle = '#C99432';
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    c.fillStyle = '#2A150C';
    c.font = '900 10px Fraunces, Georgia, serif';
    c.textAlign = 'center';
    c.fillText(`$${state.coins}`, tinX, tinY + 19);

    /* 6. Trevor the Toad (Orion's pet toad!) perched beside the coins */
    const hopOffset = rt.toadHop > 0 ? Math.sin(rt.toadHop * Math.PI) * 16 : 0;
    const toadX = Math.min(w - 44, tinX + 54);
    const toadY = deskY + 24 - hopOffset;
    const throat = Math.sin(rt.t * 3.1) * 1.6;
    c.save();
    /* Body */
    c.beginPath();
    c.ellipse(toadX, toadY, 18, 13, 0, 0, Math.PI * 2);
    c.fillStyle = '#8FB86A';
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    /* Cream belly */
    c.beginPath();
    c.ellipse(toadX, toadY + 4, 12, 7 + throat * 0.4, 0, 0, Math.PI * 2);
    c.fillStyle = '#F8EED8';
    c.fill();
    /* Gold collar tag */
    c.beginPath();
    c.arc(toadX, toadY + 5, 3.2, 0, Math.PI * 2);
    c.fillStyle = '#F2D24B';
    c.fill(); c.stroke();
    /* Big happy toad eyes on top */
    const blink = Math.sin(rt.t * 0.85) > 0.965;
    [-8, 8].forEach(dx => {
      c.beginPath();
      c.arc(toadX + dx, toadY - 11, 5.5, 0, Math.PI * 2);
      c.fillStyle = '#8FB86A';
      c.fill(); c.stroke();
      if (!blink) {
        c.beginPath();
        c.arc(toadX + dx, toadY - 11, 3, 0, Math.PI * 2);
        c.fillStyle = '#FFFDF8';
        c.fill();
        c.beginPath();
        c.arc(toadX + dx, toadY - 11, 1.5, 0, Math.PI * 2);
        c.fillStyle = '#2A150C';
        c.fill();
      }
    });
    /* Rosy cheeks */
    c.fillStyle = 'rgba(238, 143, 161, 0.7)';
    c.beginPath();
    c.arc(toadX - 10, toadY - 2, 2.8, 0, Math.PI * 2);
    c.arc(toadX + 10, toadY - 2, 2.8, 0, Math.PI * 2);
    c.fill();
    c.restore();

    /* 7. Particles (coins, gold sparks, shredded strips, gossip stars) */
    for (const p of rt.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      c.save();
      c.globalAlpha = a;
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.kind === 'shred') {
        c.fillRect(-p.size * 1.5, -p.size * 0.45, p.size * 3, p.size * 0.9);
      } else {
        c.beginPath();
        c.arc(0, 0, p.size, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    c.restore();
  }

  /* ---------------- shell & chrome ---------------- */
  function statusMeta() {
    if (state.phase === 'desk') return { label: `Desk · Paper ${state.idx + 1} of ${TOTAL}`, cls: 'is-live' };
    if (state.phase === 'guess' || state.phase === 'guessResult') return { label: `Orion asks · Rumour ${Math.min(state.gi + 1, 3)} of 3`, cls: 'is-gossip' };
    if (state.phase === 'end' || state.phase === 'paid') return { label: 'Desk spotless!', cls: 'is-gold' };
    return { label: 'Orion’s bank desk', cls: 'is-gold' };
  }

  function renderHelpOverlay() {
    return `
      <div class="lg-overlay" id="lg-help-overlay" role="dialog" aria-modal="true" aria-labelledby="lg-help-title" ${rt.helpOpen ? '' : 'hidden'}>
        <div class="lg-help-box">
          <button class="lg-close-btn" id="lg-help-close" type="button" aria-label="Close how to play">✕</button>
          <h2 id="lg-help-title">How to sort Orion's ledger</h2>
          <ol class="lg-help-steps">
            <li><span class="lg-help-num">1</span><span><b>Sort 15 papers</b> into three trays: <b>File it</b> (official town business), <b>Shred it</b> (junk &amp; doodles), or <b>Gossip — tell Orion</b> (whispers &amp; rumours). Right choices add <b>$2</b> to the coin tin.</span></li>
            <li><span class="lg-help-num">2</span><span><b>Every 5th paper</b>, Orion leans over and reads a rumour aloud — pick which town resident it is about for <b>+$4</b> in the coin tin.</span></li>
            <li><span class="lg-help-num">3</span><span><b>Clear the desk</b> to collect <b>$40</b> through Orion’s bank flow and earn <b>+2% friendship with Orion</b> — plus a rare bonus secret if you finish with zero mistakes!</span></li>
          </ol>
          <div class="lg-keys-grid" aria-label="Keyboard shortcuts">
            <span class="lg-key-pill"><kbd>1</kbd>/<kbd>F</kbd> File</span>
            <span class="lg-key-pill"><kbd>2</kbd>/<kbd>S</kbd> Shred</span>
            <span class="lg-key-pill"><kbd>3</kbd>/<kbd>G</kbd> Gossip</span>
            <span class="lg-key-pill"><kbd>1</kbd>–<kbd>3</kbd> Pick suspect</span>
            <span class="lg-key-pill"><kbd>H</kbd> Help</span>
            <span class="lg-key-pill"><kbd>M</kbd> Mute</span>
          </div>
          <button class="btn primary" type="button" id="lg-help-ok">Back to the ledger</button>
        </div>
      </div>`;
  }

  function mountShell(deckHTML) {
    const sm = statusMeta();
    const orionF = App.getMeter('orion', 'friendship');
    const wallet = Orion.getWallet();
    const untilGuess = STEP_GUESS - (state.idx % STEP_GUESS);

    root.innerHTML = `
      <div class="lg-shell">
        <div class="lg-sr" id="lg-sr" aria-live="polite" aria-atomic="true"></div>

        <div class="lg-topbar">
          <span class="lg-status-pill ${sm.cls}">
            <span class="lg-status-dot" aria-hidden="true"></span>
            <span>${esc(sm.label)}</span>
          </span>
          <div class="lg-tools">
            <button class="lg-tool-btn" id="lg-help-btn" type="button" aria-haspopup="dialog" aria-controls="lg-help-overlay" title="How to play (H)">
              <span aria-hidden="true">?</span> How to play
            </button>
            <button class="lg-tool-btn" id="lg-mute-btn" type="button" aria-pressed="${SFX.isMuted()}" title="Toggle sound (M)">
              <span id="lg-mute-ico" aria-hidden="true">${SFX.isMuted() ? '🔇' : '🔊'}</span>
              <span id="lg-mute-txt">${SFX.isMuted() ? 'Muted' : 'Sound'}</span>
            </button>
          </div>
        </div>

        <div class="lg-hud" role="region" aria-label="Ledger stats">
          <div class="lg-hud-tile">
            <span class="lg-hud-label">Papers</span>
            <b class="lg-hud-val">${Math.min(state.idx + (state.phase === 'desk' ? 1 : 0), TOTAL)} / ${TOTAL}</b>
            <span class="lg-hud-sub">${state.phase === 'desk' ? `Question in ${untilGuess} paper${untilGuess === 1 ? '' : 's'}` : state.phase === 'guess' ? 'Rumour check!' : '15 slips + 3 rumours'}</span>
          </div>

          <div class="lg-hud-tile ${state.coins >= 16 ? 'is-hot' : ''}">
            <span class="lg-hud-label">Coin tin</span>
            <b class="lg-hud-val">🪙 $${state.coins}</b>
            <span class="lg-hud-sub">+$2 sort · +$4 rumour</span>
          </div>

          <div class="lg-hud-tile ${state.streak >= 4 ? 'is-hot' : ''}">
            <span class="lg-hud-label">Right / Wrong</span>
            <b class="lg-hud-val">${state.right} right · ${state.wrong} wrong</b>
            <span class="lg-hud-sub">${state.wrong === 0 ? `Perfect secret alive! (${state.streak}×)` : `Best streak ${state.bestStreak}×`}</span>
          </div>

          <div class="lg-hud-tile lg-hud-tile-who">
            ${orionMini('lg-hud-face')}
            <div class="lg-hud-tile-body">
              <span class="lg-hud-label">Orion today</span>
              <b class="lg-hud-val">${orionF > 0 ? '+' : ''}${orionF}% friend</b>
              <span class="lg-hud-sub">Purse: $${wallet}</span>
            </div>
          </div>
        </div>

        <div class="lg-viewport" role="img" aria-label="Orion's Town Hall bank desk with emerald banker's lamp, open ledger, secret drawer, gold coin tin, and Trevor the toad">
          <canvas class="lg-canvas" id="lg-canvas"></canvas>
          <span class="lg-tin-pill">🪙 Tin: $${state.coins}</span>
          <span class="lg-canvas-tag">
            ${state.phase === 'desk' ? '📜 File official · Shred junk · Hand gossip to Orion'
              : state.phase === 'guess' ? '👁 Orion leans in — who is this rumour about?'
              : state.phase === 'end' || state.phase === 'paid' ? '🪙 The desk is clear — Trevor guards the coins'
              : '🏦 Town Hall Bank · Money & Secrets Drawer'}
          </span>
        </div>

        <div class="lg-deck" id="lg-deck">${deckHTML}</div>
      </div>
      ${renderHelpOverlay()}`;

    rt.canvas = $('#lg-canvas');
    rt.ctx = rt.canvas ? rt.canvas.getContext('2d') : null;
    sizeCanvas();
    drawBankScene();
    if (!reducedMotion) startCanvasLoop();
    bindChrome();
  }

  function announce(msg) {
    const sr = $('#lg-sr');
    if (sr) sr.textContent = msg;
  }

  function bindChrome() {
    const helpBtn = $('#lg-help-btn');
    const helpOv = $('#lg-help-overlay');
    const helpClose = $('#lg-help-close');
    const helpOk = $('#lg-help-ok');
    const muteBtn = $('#lg-mute-btn');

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
        const ico = $('#lg-mute-ico');
        const txt = $('#lg-mute-txt');
        if (ico) ico.textContent = m ? '🔇' : '🔊';
        if (txt) txt.textContent = m ? 'Muted' : 'Sound';
      });
    }
  }

  window.addEventListener('resize', () => {
    if (rt.canvas && document.body.contains(rt.canvas)) {
      sizeCanvas();
      drawBankScene();
    }
  });

  function companionHTML() {
    const moodCls = rt.lastMood === 'good' ? 'is-good' : rt.lastMood === 'oops' ? 'is-oops' : '';
    return `
      <div class="lg-companion ${moodCls}" id="lg-companion">
        ${orionMini('lg-companion-face')}
        <div>
          <span class="lg-companion-name">Orion · Owner of the Bank</span>
          <p class="lg-companion-line" id="lg-msg">${esc(state.notice || rt.orionLine)}</p>
        </div>
      </div>`;
  }

  /* ---------------- start a new desk ---------------- */
  function newRound() {
    clearRuntime();
    const byKind = { file: [], shred: [], gossip: [] };
    ITEMS.forEach(it => byKind[it.kind].push(it));
    ['file', 'shred', 'gossip'].forEach(k => shuffle(byKind[k]));
    /* 5 of each = 15 papers total */
    state.queue = shuffle([
      ...byKind.file.slice(0, 5),
      ...byKind.shred.slice(0, 5),
      ...byKind.gossip.slice(0, 5),
    ]);
    state.gQueue = shuffle(GUESSES.slice()).slice(0, 3).map(g => ({
      ...g,
      opts: shuffle(g.opts.slice()),
    }));
    state.idx = 0;
    state.gi = 0;
    state.right = 0;
    state.wrong = 0;
    state.coins = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.notice = '';
    state.lastGuessRight = false;
    state.lastGuessAnswer = '';
    state.phase = 'desk';
    rt.lastMood = 'neutral';
    rt.orionLine = 'Official goes in the ledger, junk goes to the shredder, and whispers come straight to me.';
    SFX.click();
    screenDesk();
  }

  /* ---------------- phase: sorting the desk ---------------- */
  function screenDesk(flying = false) {
    if (state.idx >= state.queue.length) {
      state.phase = 'end';
      SFX.victory();
      spawnFX(0.5, 0.45, '#F2D24B', 22, 'spark');
      screenEnd();
      return;
    }
    const it = state.queue[state.idx];
    const done = state.idx;
    const untilGuess = STEP_GUESS - (done % STEP_GUESS);

    mountShell(`
      <div class="lg-parchment">
        ${companionHTML()}
        <div class="lg-phase-head">
          <h2>What do you do with this slip?</h2>
          <span class="lg-pill is-gold">${untilGuess === STEP_GUESS ? 'Orion is watching the clock' : `Rumour check in ${untilGuess}`}</span>
        </div>

        <article class="lg-slip ${flying ? 'is-fly' : 'is-enter'}" id="lg-slip">
          <span class="lg-slip-kicker">Desk Slip #${done + 1} of ${state.queue.length}</span>
          <p class="lg-slip-text">${esc(it.text)}</p>
        </article>

        <div class="lg-action-grid" role="group" aria-label="Choose what to do with this paper">
          <button class="lg-action-tray is-file" type="button" data-kind="file" ${rt.busy ? 'disabled' : ''}>
            <kbd class="lg-kbd">1 / F</kbd>
            <span class="lg-action-ico" aria-hidden="true">📒</span>
            <div>
              <span class="lg-action-title">File it</span>
              <span class="lg-action-sub">Official town business</span>
            </div>
          </button>
          <button class="lg-action-tray is-shred" type="button" data-kind="shred" ${rt.busy ? 'disabled' : ''}>
            <kbd class="lg-kbd">2 / S</kbd>
            <span class="lg-action-ico" aria-hidden="true">✂️</span>
            <div>
              <span class="lg-action-title">Shred it</span>
              <span class="lg-action-sub">Junk, not a record</span>
            </div>
          </button>
          <button class="lg-action-tray is-gossip" type="button" data-kind="gossip" ${rt.busy ? 'disabled' : ''}>
            <kbd class="lg-kbd">3 / G</kbd>
            <span class="lg-action-ico" aria-hidden="true">👁</span>
            <div>
              <span class="lg-action-title">Gossip — tell Orion</span>
              <span class="lg-action-sub">A rumour beats a ledger</span>
            </div>
          </button>
        </div>
      </div>`);

    root.querySelectorAll('.lg-action-tray').forEach(btn => {
      btn.addEventListener('click', () => handleSort(btn.dataset.kind));
    });
  }

  function handleSort(kind) {
    if (rt.busy || state.phase !== 'desk') return;
    const it = state.queue[state.idx];
    if (!it) return;
    rt.busy = true;

    if (kind === it.kind) {
      state.right++;
      state.coins += 2;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      rt.lastMood = 'good';
      rt.toadHop = 1;
      rt.coinFlash = 1;
      state.notice = `“${KIND_LABEL[it.kind] === 'GOSSIP' ? 'Oh, do tell' : kind === 'file' ? 'Filed' : 'Good'},” Orion says. ${it.kind === 'gossip' ? 'He listens to every word.' : '(+$2 coin tin)'}`;
      SFX.sort(kind);
      SFX.coinClink(false);
      spawnFX(kind === 'file' ? 0.22 : kind === 'shred' ? 0.5 : 0.74, 0.52,
        kind === 'shred' ? '#FFFDF8' : kind === 'gossip' ? '#C6B0EA' : '#F2D24B',
        14, kind === 'shred' ? 'shred' : 'spark');
      announce(`Correct! ${KIND_LABEL[it.kind]}. Coin tin $${state.coins}.`);
    } else {
      state.wrong++;
      state.streak = 0;
      rt.lastMood = 'oops';
      rt.shake = 1;
      state.notice = `“No, no — ${KIND_HINT[it.kind]},” Orion says.`;
      SFX.wrong();
      announce(`Wrong. ${KIND_HINT[it.kind]}.`);
    }

    const slip = $('#lg-slip');
    if (slip) slip.classList.add(kind === it.kind ? 'is-fly' : 'is-shake');

    const nextIdx = state.idx + 1;
    rt.advanceTimer = setTimeout(() => {
      rt.busy = false;
      state.idx = nextIdx;
      if (nextIdx % STEP_GUESS === 0 && state.gi < state.gQueue.length) {
        state.phase = 'guess';
        SFX.leanIn();
        screenGuess();
      } else {
        screenDesk();
      }
    }, reducedMotion ? 140 : 280);
  }

  /* ---------------- phase: who is the gossip about? ---------------- */
  function screenGuess() {
    const g = state.gQueue[state.gi];
    if (!g) { state.phase = 'desk'; screenDesk(); return; }

    mountShell(`
      <div class="lg-parchment">
        <div class="lg-companion">
          ${orionMini('lg-companion-face')}
          <div>
            <span class="lg-companion-name">Orion leans over the desk · Rumour ${state.gi + 1} of ${state.gQueue.length}</span>
            <p class="lg-companion-line">“You listen well, peasant. So — who is this one about?”</p>
          </div>
        </div>

        <article class="lg-slip is-rumour is-enter">
          <span class="lg-slip-kicker">Whispered Rumour · +$4 if right</span>
          <p class="lg-slip-text">“${esc(g.clue)}”</p>
        </article>

        <div class="lg-suspect-grid" role="group" aria-label="Choose who the rumour is about">
          ${g.opts.map((id, i) => `
            <button class="lg-suspect" type="button" data-id="${esc(id)}">
              <kbd class="lg-kbd">${i + 1}</kbd>
              <span class="lg-suspect-face">${charPortrait(id, 'calm')}</span>
              <span class="lg-suspect-name">${esc(nameOf(id))}</span>
              <span class="lg-suspect-job">${esc(jobOf(id))}</span>
            </button>`).join('')}
        </div>
      </div>`);

    root.querySelectorAll('.lg-suspect').forEach(btn => {
      btn.addEventListener('click', () => handleGuess(btn.dataset.id));
    });
  }

  function handleGuess(pickedId) {
    if (state.phase !== 'guess') return;
    const g = state.gQueue[state.gi];
    if (!g) return;

    const right = pickedId === g.answer;
    state.lastGuessRight = right;
    state.lastGuessAnswer = g.answer;

    if (right) {
      state.right++;
      state.coins += 4;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      rt.lastMood = 'good';
      rt.toadHop = 1;
      rt.coinFlash = 1;
      state.notice = '“Exactly. You listen well,” Orion laughs, and he drops four coins into the tin.';
      SFX.coinClink(true);
      spawnFX(0.75, 0.55, '#F2D24B', 20, 'spark');
      announce(`Correct! It was ${nameOf(g.answer)}. Plus four dollars in the coin tin.`);
    } else {
      state.wrong++;
      state.streak = 0;
      rt.lastMood = 'oops';
      rt.shake = 1;
      state.notice = `“No, no — that’s ${nameOf(g.answer)}, my dear. You must read between the lines.”`;
      SFX.wrong();
      announce(`Wrong. That rumour was about ${nameOf(g.answer)}.`);
    }
    state.gi++;
    state.phase = 'guessResult';
    screenGuessResult(g);
  }

  function screenGuessResult(g) {
    const right = state.lastGuessRight;
    const answerId = (g && g.answer) || state.lastGuessAnswer || 'orion';
    const morePapers = state.idx < state.queue.length;

    mountShell(`
      <div class="lg-parchment">
        <div class="lg-result-grid">
          <div class="lg-result-face">${charPortrait(answerId, right ? 'happy' : 'calm')}</div>
          <div>
            <span class="rel-badge ${right ? '' : 'soon'}">${right ? '✦ Right · +$4 coin tin' : 'Missed'}</span>
            <h2 class="section-title" style="margin-top:6px">${right ? 'Orion laughs and slides four coins your way.' : 'Orion sighs and straightens his cuffs.'}</h2>
            <p class="about">${esc(state.notice)}${right ? '' : ` The rumour is about <b>${esc(nameOf(answerId))}</b>.`}</p>
            <div class="lg-pill-row">
              <span class="lg-pill is-gold">🪙 Coin tin: $${state.coins}</span>
              <span class="lg-pill is-blue">Right: ${state.right}</span>
              <span class="lg-pill is-pink">Wrong: ${state.wrong}</span>
            </div>
            <div class="lg-actions">
              <button class="btn primary" type="button" id="lg-next">${morePapers ? 'Next paper' : 'Finish the desk'}</button>
            </div>
          </div>
        </div>
      </div>`);

    $('#lg-next').addEventListener('click', () => {
      SFX.click();
      state.notice = '';
      state.phase = 'desk';
      screenDesk();
    });
  }

  /* ---------------- desk clear → Orion gossip payout ($40) → +2% friendship ---------------- */
  function screenEnd() {
    clearRuntime();
    const perfect = state.wrong === 0;
    const totalAttempts = state.right + state.wrong;
    const accuracy = totalAttempts > 0 ? Math.round((state.right / totalAttempts) * 100) : 100;

    mountShell(`
      <div class="lg-parchment">
        <div class="lg-result-grid">
          <div class="lg-result-face">${charPortrait('orion', 'happy')}</div>
          <div>
            <span class="rel-badge">${perfect ? '✦ Perfect desk!' : 'The desk is clear'}</span>
            <h2 class="section-title" style="margin-top:6px">“Not a single paper left on my desk.”</h2>
            <p class="about">${state.right} right, ${state.wrong} wrong, coin tin <b>$${state.coins}</b>. Orion pushes the ledger shut and opens a different drawer. “Your wage is <b>$40</b>, but that drawer is the one with the money in it.”</p>
            ${perfect
              ? `<div class="lg-secret-box"><b>✦ Orion’s bonus secret:</b> He leans close and whispers — <i>“The gulls on the shore really do carry the Old Man of the Sea’s messages. Don’t tell Blake.”</i></div>`
              : '<p class="hand" style="margin:6px 0">He looks like he might tell you a secret one day — if you ever clear a whole desk without a single mistake.</p>'}
            <div class="lg-stats-row">
              <div class="lg-stat-box"><span>Accuracy</span><b>${accuracy}%</b></div>
              <div class="lg-stat-box"><span>Coin tin</span><b>$${state.coins}</b></div>
              <div class="lg-stat-box"><span>Best streak</span><b>${state.bestStreak}×</b></div>
              <div class="lg-stat-box"><span>Wage due</span><b>$40</b></div>
            </div>
            <div class="lg-actions">
              <button class="btn primary" type="button" id="lg-hall">Collect the $40</button>
            </div>
          </div>
        </div>
      </div>`);

    $('#lg-hall').addEventListener('click', () => {
      SFX.click();
      if (rt.raf) { cancelAnimationFrame(rt.raf); rt.raf = 0; }
      Orion.flow(root, {
        amount: 40,
        doneLabel: 'Back to the Town Hall',
        onDone: screenPaid,
      });
    });
  }

  function screenPaid() {
    clearRuntime();
    state.phase = 'paid';
    const before = App.getMeter('orion', 'friendship');
    App.setMeter('orion', 'friendship', before + 2);
    App.trackPlay('orion');
    const after = App.getMeter('orion', 'friendship');
    const totalAttempts = state.right + state.wrong;
    const accuracy = totalAttempts > 0 ? Math.round((state.right / totalAttempts) * 100) : 100;
    SFX.victory();

    mountShell(`
      <div class="lg-parchment">
        <div class="lg-result-grid">
          <div class="lg-result-face">${charPortrait('orion', 'happy')}</div>
          <div>
            <span class="rel-badge soon">Town Hall · Paid</span>
            <h2 class="section-title" style="margin-top:6px">Orion tucks the ledger under his arm.</h2>
            <p class="about">“Same desk tomorrow?” He grins. “Bring your ears.” Your purse: <b>$${Orion.getWallet()}</b>.</p>
            <p class="about"><b>+2% friendship with Orion</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
            <div class="lg-stats-row">
              <div class="lg-stat-box"><span>Accuracy</span><b>${accuracy}%</b></div>
              <div class="lg-stat-box"><span>Best streak</span><b>${state.bestStreak}×</b></div>
              <div class="lg-stat-box"><span>Your purse</span><b>$${Orion.getWallet()}</b></div>
              <div class="lg-stat-box"><span>Orion friend</span><b>${after > 0 ? '+' : ''}${after}%</b></div>
            </div>
            <div class="lg-actions">
              <button class="btn primary" type="button" id="lg-again">Another desk</button>
              <a class="btn ghost" href="character.html?id=orion">Back to Orion ${arrowIco()}</a>
            </div>
          </div>
        </div>
      </div>`);

    $('#lg-again').addEventListener('click', newRound);
  }

  /* ---------------- intro screen ---------------- */
  function screenIntro() {
    clearRuntime();
    state.phase = 'intro';
    const orionF = App.getMeter('orion', 'friendship');

    mountShell(`
      <div class="lg-parchment">
        <div class="lg-intro-grid">
          <div>
            <span class="rel-badge soon">Town Hall · Orion’s Bank</span>
            <h2 class="section-title" style="margin-top:6px">Orion keeps the money and the secrets in the same drawer</h2>
            <p class="about">The Town Hall desk is buried under paper again. Orion is holding a gold coin in one hand and an unopened letter in the other. “I keep the town’s money and its secrets in the same drawer,” he says. “Help me untangle them.”</p>
            <div class="lg-rule-cards">
              <div class="lg-rule-card"><b>1. File or Shred</b>File official town business, shred junk, and hand rumours straight to Orion.</div>
              <div class="lg-rule-card"><b>2. Name the rumour</b>Every 5th paper, Orion leans in and tests whether you know who the gossip is about.</div>
              <div class="lg-rule-card"><b>3. Collect $40</b>Clear all 15 papers for $40, +2% friendship with Orion — and a bonus secret for a perfect desk!</div>
            </div>
            <div class="lg-actions">
              <button class="btn primary" type="button" id="lg-start">Sit at the desk</button>
              <a class="btn ghost" href="character.html?id=orion">Meet Orion ${arrowIco()}</a>
            </div>
            <div class="lg-pill-row">
              <span class="lg-pill is-gold">🪙 Purse: $${Orion.getWallet()}</span>
              <span class="lg-pill is-vio">Orion friendship: ${orionF > 0 ? '+' : ''}${orionF}%</span>
              <span class="lg-pill is-blue">Wage: $40 + 2% friendship</span>
            </div>
          </div>

          <div class="lg-orion-hero">
            <div class="lg-hero-frame">${charPortrait('orion', 'calm')}</div>
            <p class="lg-quote">“And don’t read the letters out loud. Some of them are about me.”</p>
            <span class="lg-pill is-gold">Orion · Ancient Magic</span>
          </div>
        </div>
      </div>`);

    $('#lg-start').addEventListener('click', newRound);
  }

  /* ---------------- global keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.body.classList.contains('modal-open')) return;
    if (root.querySelector('.bq-stage')) return; /* Orion gossip payout active */

    const k = e.key;
    const low = k.toLowerCase();

    if (k === 'Escape' && rt.helpOpen) {
      e.preventDefault();
      const closeBtn = $('#lg-help-close');
      if (closeBtn) closeBtn.click();
      return;
    }
    if (low === 'h' || k === '?') {
      e.preventDefault();
      const btn = rt.helpOpen ? $('#lg-help-close') : $('#lg-help-btn');
      if (btn) btn.click();
      return;
    }
    if (low === 'm') {
      e.preventDefault();
      const mBtn = $('#lg-mute-btn');
      if (mBtn) mBtn.click();
      return;
    }
    if (rt.helpOpen) return;

    if (state.phase === 'desk') {
      if (k === '1' || low === 'f') { e.preventDefault(); handleSort('file'); return; }
      if (k === '2' || low === 's') { e.preventDefault(); handleSort('shred'); return; }
      if (k === '3' || low === 'g') { e.preventDefault(); handleSort('gossip'); return; }
    }

    if (state.phase === 'guess' && ['1', '2', '3'].includes(k)) {
      const g = state.gQueue[state.gi];
      const pick = g && g.opts[parseInt(k, 10) - 1];
      if (pick) {
        e.preventDefault();
        handleGuess(pick);
      }
      return;
    }

    if (state.phase === 'guessResult' && (k === ' ' || k === 'Enter')) {
      e.preventDefault();
      const nBtn = $('#lg-next');
      if (nBtn) nBtn.click();
    }
  });

  /* ---------------- saved progress (App.gameLoad / gameTrack / gameOver) ---------------- */
  const savedRun = App.gameLoad(SAVE_KEY);
  let resumed = false;
  if (savedRun && Array.isArray(savedRun.queue) && savedRun.queue.length) {
    if (savedRun.phase === 'desk' && savedRun.idx < savedRun.queue.length) {
      Object.assign(state, savedRun, { notice: '' });
      resumed = 'desk';
    } else if (
      (savedRun.phase === 'guess' || savedRun.phase === 'guessResult') &&
      Array.isArray(savedRun.gQueue) &&
      savedRun.gi < savedRun.gQueue.length
    ) {
      Object.assign(state, savedRun, { notice: '', phase: 'guess' });
      resumed = 'guess';
    }
    if (resumed) {
      if (typeof state.streak !== 'number') state.streak = 0;
      if (typeof state.bestStreak !== 'number') state.bestStreak = 0;
    }
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed === 'desk') {
    screenDesk();
    App.gameOver(SAVE_KEY);
  } else if (resumed === 'guess') {
    screenGuess();
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
