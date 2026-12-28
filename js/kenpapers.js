/* ============================================================
   KEN'S PAPERWORK — Town Hall minigame (polished indie rebuild)
   ------------------------------------------------------------
   Preserved rules & site hooks:
     1. Sign all 10 papers on Ken's desk.
     2. Stamp each paper with the matching stamp (APPROVED,
        URGENT, CONFIDENTIAL, DENIED).
     3. File each paper into the matching tray (Mayor's box,
        Bank vault, Archive, Shredder).
     4. Collect $45 at the Town Hall via Orion's gossip flow
        (Orion.flow), then report back to Ken:
        +2% friendship with Ken & App.trackPlay('ken') (5/day).
     5. Mid-run save & resume via App.gameLoad / App.gameTrack /
        App.gameOver using SAVE_KEY = 'ken'.
   ============================================================ */
(() => {
  const root = document.getElementById('kp-game');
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
  const kenChar = () => getChar('ken') || { id: 'ken', name: 'Ken', imgs: ['assets/portraits/ken-1.jpg'] };
  const kenPortrait = (variant = 'calm') => App.portrait(kenChar(), { variant });
  const kenMini = (cls = '') => App.miniPortrait(kenChar(), cls);
  const arrowIco = () => (App.ICON && App.ICON.arrow ? App.ICON.arrow('ico-arrow') : '→');

  /* ---------------- game definitions ---------------- */
  const SAVE_KEY = 'ken';
  const MUTE_KEY = 'town-of-nowhere-ken-mute-v1';
  const STACK_SIZE = 10;

  const STAMPS = [
    { id: 'approved',     label: 'APPROVED',     cls: 'st-approved',     ico: '✓', key: '1', sub: 'Good to go',    color: '#246A3B' },
    { id: 'urgent',       label: 'URGENT',       cls: 'st-urgent',       ico: '⚡', key: '2', sub: 'Handle today',  color: '#B53B1C' },
    { id: 'confidential', label: 'CONFIDENTIAL', cls: 'st-confidential', ico: '🔒', key: '3', sub: 'Eyes only',     color: '#54328A' },
    { id: 'denied',       label: 'DENIED',       cls: 'st-denied',       ico: '✕', key: '4', sub: 'Reject & toss', color: '#9E1F34' },
  ];
  const STAMP_BY_ID = Object.fromEntries(STAMPS.map(s => [s.id, s]));

  const TRAYS = [
    { id: 'Mayor’s box', cls: 'tr-mayor',    ico: '👑', key: '1', sub: 'Blake’s desk',  short: 'Mayor’s box' },
    { id: 'Bank vault',  cls: 'tr-vault',    ico: '🏦', key: '2', sub: 'Orion’s lock',  short: 'Bank vault' },
    { id: 'Archive',     cls: 'tr-archive',  ico: '📚', key: '3', sub: 'Keep forever',  short: 'Archive' },
    { id: 'Shredder',    cls: 'tr-shredder', ico: '✂️', key: '4', sub: 'Into strips',   short: 'Shredder' },
  ];
  const TRAY_BY_ID = Object.fromEntries(TRAYS.map(t => [t.id, t]));

  /* Original 10 classic Town Hall papers + 8 lore-faithful extras (18 total; 10 picked each stack) */
  const PAPERS = [
    { title: 'Mayor’s sofa permit', text: 'A new sofa for Blake’s office. Approved — send it over to the mayor.', stamp: 'approved', tray: 'Mayor’s box', from: 'Town Hall' },
    { title: 'Bank ledger, page 212', text: 'Orion’s private ledger. Confidential — lock it in the vault.', stamp: 'confidential', tray: 'Bank vault', from: 'The Bank' },
    { title: 'Complaint about the goose', text: 'Someone says Tapioca was rude. Deny it and shred it — Tapioca is a lovely goose.', stamp: 'denied', tray: 'Shredder', from: 'High Street' },
    { title: 'Fountain is broken', text: 'The fountain won’t spout. Fix it today — urgent, for the mayor!', stamp: 'urgent', tray: 'Mayor’s box', from: 'Town Square' },
    { title: 'Old tax records', text: 'Records from a hundred years ago. Approved for keeping — straight to the archive.', stamp: 'approved', tray: 'Archive', from: 'Clerk’s Cellar' },
    { title: 'Orion’s “other” account', text: 'Do NOT read this. Confidential — into the bank vault.', stamp: 'confidential', tray: 'Bank vault', from: 'Library Tower' },
    { title: 'New chalk for the school', text: 'The classroom is out of chalk. Urgent — the mayor’s box, now.', stamp: 'urgent', tray: 'Mayor’s box', from: 'Nowhere School' },
    { title: 'A claim on the moon', text: 'A citizen says the moon is theirs. Deny it and shred it.', stamp: 'denied', tray: 'Shredder', from: 'Anonymous' },
    { title: 'Letter from the Old Man of the Sea', text: 'Nine hundred years old. Approved for preserving — to the archive.', stamp: 'approved', tray: 'Archive', from: 'The Shore' },
    { title: 'Tavern loan', text: 'Flynn’s loan request. Confidential — into the vault.', stamp: 'confidential', tray: 'Bank vault', from: 'Flynn’s Bistro' },
    { title: 'Rose delivery permit', text: 'Rosie needs morning cart access for fresh tulips. Approved — send it to the mayor’s box.', stamp: 'approved', tray: 'Mayor’s box', from: 'Flower Shop' },
    { title: 'Lighthouse lamp oil rush', text: 'Corey says the lamp is flickering tonight! Urgent — straight into the mayor’s box.', stamp: 'urgent', tray: 'Mayor’s box', from: 'The Lighthouse' },
    { title: 'Biting-book insurance seal', text: 'Talia’s restricted shelf policy. Confidential — lock it safely in the bank vault.', stamp: 'confidential', tray: 'Bank vault', from: 'The Library' },
    { title: 'Petition to outlaw Mondays', text: 'Signed by three students and a frog. Deny it and send it to the shredder.', stamp: 'denied', tray: 'Shredder', from: 'School Steps' },
    { title: 'Charter of the Ancient Tree', text: 'Faded ink from the town’s founding year. Approved for safekeeping — into the archive.', stamp: 'approved', tray: 'Archive', from: 'Town Records' },
    { title: 'Demand for free velvet hats', text: 'Someone insists Barbie must hand out free hats. Deny it immediately — shredder.', stamp: 'denied', tray: 'Shredder', from: 'Beauty Boutique' },
    { title: 'Mint-tonic supply shortage', text: 'Wendy’s clinic is nearly out of peppermint leaves. Urgent — drop in the mayor’s box!', stamp: 'urgent', tray: 'Mayor’s box', from: 'Doctor’s Office' },
    { title: 'Pier lantern blueprint (1894)', text: 'Original drawings of Kayl’s pier. Approved for preservation — file in the archive.', stamp: 'approved', tray: 'Archive', from: 'Fisherhouse' },
  ];

  const KEN_SIGN_QUIPS = [
    'Ooh, neat flourish! Star is watching your pen.',
    'That signature shines almost as bright as I do!',
    'Keep going — Blake will never know the stack was this tall.',
    'Loony almost sat on that one. Good catch!',
    'Crisp ink! My cat-pen loves you.',
  ];
  const KEN_STAMP_QUIPS = [
    'What a satisfying THUNK! Right on the line.',
    'Spot-on stamp! Star gave a tiny approving blink.',
    'You read these faster than I ever could!',
    'Clean impression — not a smudge in sight!',
  ];
  const KEN_FILE_QUIPS = [
    'Filed away like magic! Desk is clearing up.',
    'Smooth as silk! Blake won’t have a single thing to grumble about.',
    'Star approves of how tidy that tray looks.',
    'Right where it belongs — you’re unstoppable!',
  ];
  const KEN_PRAISE = [
    'You’re a natural! I’ve never seen filing like it — thank you!',
    'Blake didn’t even notice anything was wrong. That’s the highest praise there is!',
    'Look at that stack — gone! You’re a treasure. Thank you, truly!',
    'Even Star looks impressed, and Star is never impressed. Thank you so much!',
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
        if (!muted) tone(587.3, 0, 0.1, 'triangle', 0.09, 784);
        return muted;
      },
      sign(count) {
        /* Fountain pen scribble + cheerful bright chime ascending with count */
        noise(0, 0.1, 'bandpass', 2600, 1400, 0.06);
        const pitch = 440 + Math.min(count, 10) * 32;
        tone(pitch, 0.02, 0.09, 'sine', 0.075, pitch * 1.18);
      },
      stamp(id) {
        /* Heavy rubber stamp THUNK + ink pad seal */
        tone(160, 0, 0.11, 'triangle', 0.16, 68);
        noise(0, 0.07, 'lowpass', 1100, 260, 0.12);
        const hi = id === 'approved' ? 659.25 : id === 'urgent' ? 783.99 : id === 'confidential' ? 587.33 : 523.25;
        tone(hi, 0.05, 0.13, 'sine', 0.08, hi * 1.25);
      },
      file(trayId) {
        if (trayId === 'Shredder') {
          noise(0, 0.24, 'bandpass', 1800, 720, 0.12);
          tone(210, 0, 0.18, 'sawtooth', 0.05, 130);
        } else if (trayId === 'Bank vault') {
          tone(220, 0, 0.09, 'triangle', 0.12, 140);
          tone(880, 0.05, 0.18, 'sine', 0.09, 1046.5);
        } else {
          noise(0, 0.13, 'bandpass', 1400, 2400, 0.08);
          tone(523.25, 0.03, 0.11, 'triangle', 0.09, 659.25);
        }
      },
      wrong() {
        tone(250, 0, 0.13, 'sawtooth', 0.07, 195);
        tone(185, 0.1, 0.18, 'triangle', 0.09, 140);
      },
      stepUp() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.06, 0.18, 'triangle', 0.09));
      },
      victory() {
        [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, i) => {
          tone(f, i * 0.065, 0.26, i % 2 === 0 ? 'triangle' : 'sine', 0.095);
        });
      },
      click() {
        tone(540, 0, 0.06, 'sine', 0.06, 680);
      },
    };
  })();

  /* ---------------- serializable state (tracked by App.gameTrack) ---------------- */
  const state = {
    phase: 'intro', // intro | sign | stamp | file | done | ken
    order: [],      // array of 10 indices into PAPERS
    signed: [],     // signed paper indices from order
    seq: [],        // order for stamp & file phases
    idx: 0,
    mistakes: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: 0,
    elapsedSec: 0,
    notice: '',
  };

  /* transient runtime (not serialized) */
  const rt = {
    busy: false,
    helpOpen: false,
    lastSigned: -1,
    lastMood: 'neutral', // neutral | good | oops
    kenLine: 'Sign all ten with my cat-pen, then stamp and file each one!',
    raf: 0,
    lastTs: 0,
    canvas: null,
    ctx: null,
    dpr: 1,
    w: 600,
    h: 218,
    t: 0,
    shake: 0,
    sunGlow: 0.25,
    starPaw: 0,
    stampAnim: null, // { label, color, t }
    fileAnim: null,  // { trayIdx, t }
    particles: [],
    motes: [],
    advanceTimer: null,
  };

  for (let i = 0; i < 20; i++) {
    rt.motes.push({
      x: Math.random(),
      y: Math.random() * 0.72,
      r: 1.4 + Math.random() * 2.4,
      sp: 0.012 + Math.random() * 0.018,
      ph: Math.random() * Math.PI * 2,
    });
  }

  function clearRuntime() {
    if (rt.advanceTimer) { clearTimeout(rt.advanceTimer); rt.advanceTimer = null; }
    rt.busy = false;
  }

  /* ---------------- canvas FX helpers ---------------- */
  function spawnBurst(xFrac, yFrac, color, count = 14, kind = 'spark') {
    if (reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 45 + Math.random() * 115;
      rt.particles.push({
        x: xFrac * rt.w,
        y: yFrac * rt.h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'shred' ? 40 : 30),
        size: kind === 'shred' ? 3 + Math.random() * 3 : 2.5 + Math.random() * 3.5,
        color,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
      });
    }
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
        rt.starPaw = Math.max(0, rt.starPaw - dt * 2.1);
        const targetGlow = state.phase === 'done' || state.phase === 'ken'
          ? 1
          : Math.min(1, 0.22 + state.streak * 0.08);
        rt.sunGlow += (targetGlow - rt.sunGlow) * Math.min(1, dt * 4);
        if (rt.stampAnim) {
          rt.stampAnim.t += dt;
          if (rt.stampAnim.t > 0.72) rt.stampAnim = null;
        }
        if (rt.fileAnim) {
          rt.fileAnim.t += dt;
          if (rt.fileAnim.t > 0.65) rt.fileAnim = null;
        }
        for (let i = rt.particles.length - 1; i >= 0; i--) {
          const p = rt.particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) { rt.particles.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += (p.kind === 'shred' ? 180 : 210) * dt;
          p.rot += p.vrot * dt;
        }
      }
      drawDeskScene();
      if (!reducedMotion) {
        rt.raf = requestAnimationFrame(tick);
      } else {
        rt.raf = 0;
      }
    };
    rt.raf = requestAnimationFrame(tick);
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

  function drawRoundedRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawDeskScene() {
    const c = rt.ctx;
    if (!c) return;
    const w = rt.w, h = rt.h;
    c.save();
    c.scale(rt.dpr, rt.dpr);

    if (rt.shake > 0) {
      const mag = rt.shake * 4;
      c.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag * 0.6);
    }

    /* 1. Town Hall study wall + gothic arched window */
    const wallGrad = c.createLinearGradient(0, 0, 0, h * 0.62);
    wallGrad.addColorStop(0, '#6A4730');
    wallGrad.addColorStop(1, '#4C2E1B');
    c.fillStyle = wallGrad;
    c.fillRect(0, 0, w, h * 0.62);

    /* Subtle wallpaper harlequin stripes (nod to Ken's room!) */
    c.fillStyle = 'rgba(255, 232, 195, 0.045)';
    for (let sx = 0; sx < w; sx += 28) {
      c.fillRect(sx, 0, 12, h * 0.62);
    }

    /* Sunlit arched window left-center */
    const winX = w * 0.19, winY = 14, winW = Math.min(130, w * 0.24), winH = h * 0.44;
    c.save();
    c.beginPath();
    c.moveTo(winX - winW / 2, winY + winH);
    c.lineTo(winX - winW / 2, winY + winW * 0.42);
    c.quadraticCurveTo(winX, winY - 12, winX + winW / 2, winY + winW * 0.42);
    c.lineTo(winX + winW / 2, winY + winH);
    c.closePath();
    const skyGrad = c.createLinearGradient(winX, winY, winX, winY + winH);
    skyGrad.addColorStop(0, '#FFF3CC');
    skyGrad.addColorStop(0.55, '#F5D692');
    skyGrad.addColorStop(1, '#CFE6F7');
    c.fillStyle = skyGrad;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#2A150C';
    c.stroke();
    /* Window mullions */
    c.beginPath();
    c.moveTo(winX, winY + 8);
    c.lineTo(winX, winY + winH);
    c.moveTo(winX - winW / 2, winY + winH * 0.56);
    c.lineTo(winX + winW / 2, winY + winH * 0.56);
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(42,21,12,0.65)';
    c.stroke();
    c.restore();

    /* Ken's sun-power sunbeams streaming across the desk */
    c.save();
    const beamAlpha = 0.1 + rt.sunGlow * 0.18 + Math.sin(rt.t * 1.8) * 0.025;
    const beamGrad = c.createLinearGradient(winX, winY, w * 0.68, h);
    beamGrad.addColorStop(0, `rgba(255, 232, 148, ${beamAlpha})`);
    beamGrad.addColorStop(1, 'rgba(255, 232, 148, 0)');
    c.fillStyle = beamGrad;
    c.beginPath();
    c.moveTo(winX - winW * 0.35, winY + winH * 0.35);
    c.lineTo(winX + winW * 0.45, winY + winH * 0.35);
    c.lineTo(w * 0.72, h);
    c.lineTo(w * 0.18, h);
    c.closePath();
    c.fill();
    c.restore();

    /* 2. Warm oak secretary's desk surface */
    const deskTop = h * 0.56;
    const deskGrad = c.createLinearGradient(0, deskTop, 0, h);
    deskGrad.addColorStop(0, '#A56D43');
    deskGrad.addColorStop(0.14, '#8A5631');
    deskGrad.addColorStop(1, '#61381D');
    c.fillStyle = deskGrad;
    c.fillRect(0, deskTop, w, h - deskTop);
    c.strokeStyle = '#2A150C';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, deskTop);
    c.lineTo(w, deskTop);
    c.stroke();

    /* Green-sage leather blotter in center of desk */
    const blW = Math.min(260, w * 0.44), blH = h * 0.31;
    const blX = (w - blW) / 2, blY = deskTop + 14;
    drawRoundedRect(c, blX, blY, blW, blH, 10);
    c.fillStyle = '#4B6348';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    drawRoundedRect(c, blX + 5, blY + 5, blW - 10, blH - 10, 6);
    c.setLineDash([4, 4]);
    c.strokeStyle = 'rgba(249, 237, 219, 0.35)';
    c.stroke();
    c.setLineDash([]);

    /* 3. Four filing trays across the top edge of the desk */
    const trayColors = ['#E8B33A', '#7FA8C9', '#8FAE7B', '#D97B8D'];
    const trayNames = ['MAYOR', 'VAULT', 'ARCH', 'SHRED'];
    const trayW = Math.min(64, w * 0.13);
    const trayGap = Math.min(10, w * 0.018);
    const traysTotalW = trayW * 4 + trayGap * 3;
    const trayStartX = Math.max(w * 0.36, (w - traysTotalW) * 0.58);
    const trayY = deskTop - 22;
    for (let i = 0; i < 4; i++) {
      const tx = trayStartX + i * (trayW + trayGap);
      const bump = (rt.fileAnim && rt.fileAnim.trayIdx === i) ? Math.sin(rt.fileAnim.t * Math.PI * 3) * 4 : 0;
      drawRoundedRect(c, tx, trayY - bump, trayW, 28, 6);
      c.fillStyle = trayColors[i];
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#2A150C';
      c.stroke();
      c.fillStyle = '#2A150C';
      c.font = '800 8.5px Fraunces, Georgia, serif';
      c.textAlign = 'center';
      c.fillText(trayNames[i], tx + trayW / 2, trayY + 17 - bump);
    }

    /* 4. Paper stack on left of blotter (shrinks as you sign/stamp/file!) */
    let remaining = STACK_SIZE;
    if (state.phase === 'sign') remaining = Math.max(0, STACK_SIZE - state.signed.length);
    else if (state.phase === 'stamp' || state.phase === 'file') remaining = Math.max(0, STACK_SIZE - state.idx);
    else if (state.phase === 'done' || state.phase === 'ken') remaining = 0;

    const stackX = Math.max(24, blX - 68);
    const stackY = deskTop + 44;
    for (let s = 0; s < remaining; s++) {
      drawRoundedRect(c, stackX + (s % 2), stackY - s * 3.1, 46, 32, 4);
      c.fillStyle = s === remaining - 1 ? '#FFFDF8' : '#F4E4C8';
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = '#2A150C';
      c.stroke();
    }

    /* Active sheet on the desk blotter during sign/stamp/file */
    if (state.phase === 'sign' || state.phase === 'stamp' || state.phase === 'file') {
      const shW = Math.min(118, blW * 0.52), shH = blH * 0.78;
      const shX = blX + (blW - shW) / 2;
      const shY = blY + (blH - shH) / 2;
      drawRoundedRect(c, shX, shY, shW, shH, 6);
      c.fillStyle = '#FFFDF8';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#2A150C';
      c.stroke();
      /* Faux writing lines */
      c.strokeStyle = 'rgba(75, 42, 35, 0.35)';
      c.lineWidth = 1.6;
      for (let l = 0; l < 3; l++) {
        c.beginPath();
        c.moveTo(shX + 10, shY + 12 + l * 8);
        c.lineTo(shX + shW - 12 - (l === 2 ? 18 : 0), shY + 12 + l * 8);
        c.stroke();
      }
      /* Cursive signature flourish if signed/stamping/filing */
      if (state.phase !== 'sign' || state.signed.length > 0) {
        c.strokeStyle = '#2F5E24';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(shX + 12, shY + shH - 9);
        c.bezierCurveTo(shX + 26, shY + shH - 16, shX + 38, shY + shH - 4, shX + 54, shY + shH - 11);
        c.stroke();
      }
      /* Animated stamp mark on desk sheet */
      if (rt.stampAnim) {
        const sc = rt.stampAnim.t < 0.14 ? 1.5 - rt.stampAnim.t * 3.5 : 1;
        c.save();
        c.translate(shX + shW * 0.56, shY + shH * 0.54);
        c.rotate(-0.14);
        c.scale(sc, sc);
        drawRoundedRect(c, -34, -10, 68, 20, 4);
        c.fillStyle = 'rgba(255, 253, 248, 0.88)';
        c.fill();
        c.lineWidth = 2.2;
        c.strokeStyle = rt.stampAnim.color;
        c.stroke();
        c.fillStyle = rt.stampAnim.color;
        c.font = '900 8.5px Fraunces, Georgia, serif';
        c.textAlign = 'center';
        c.fillText(rt.stampAnim.label, 0, 3);
        c.restore();
      }
    }

    /* 5. Star the Siamese cat curled up on the right side of the desk */
    const catX = Math.min(w - 54, blX + blW + 50);
    const catY = deskTop + 34;
    const breathe = Math.sin(rt.t * 2.1) * 1.4;
    c.save();
    /* Tail curl */
    c.beginPath();
    c.moveTo(catX + 18, catY + 12);
    c.quadraticCurveTo(catX + 38, catY + 6 + Math.sin(rt.t * 2.4) * 5, catX + 32, catY - 8);
    c.lineWidth = 6.5;
    c.lineCap = 'round';
    c.strokeStyle = '#2A150C';
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = '#5B4033';
    c.stroke();
    /* Cream Siamese body */
    c.beginPath();
    c.ellipse(catX, catY + 6, 25, 16 + breathe * 0.5, 0, 0, Math.PI * 2);
    c.fillStyle = '#F3E5CE';
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    /* Head */
    const headY = catY - 11 + breathe * 0.4;
    /* Ears (dark chocolate Siamese points) */
    c.fillStyle = '#5B4033';
    c.beginPath();
    c.moveTo(catX - 16, headY - 4); c.lineTo(catX - 18, headY - 19); c.lineTo(catX - 5, headY - 11); c.closePath();
    c.moveTo(catX + 12, headY - 4); c.lineTo(catX + 14, headY - 19); c.lineTo(catX + 1, headY - 11); c.closePath();
    c.fill(); c.stroke();
    /* Face circle */
    c.beginPath();
    c.arc(catX - 2, headY, 14, 0, Math.PI * 2);
    c.fillStyle = '#F5E8D2';
    c.fill(); c.stroke();
    /* Siamese mask */
    c.beginPath();
    c.ellipse(catX - 2, headY + 2, 9.5, 7, 0, 0, Math.PI * 2);
    c.fillStyle = '#6E4F3D';
    c.fill();
    /* Bright blue eyes (blinking periodically) */
    const blink = Math.sin(rt.t * 0.9) > 0.96;
    if (blink) {
      c.strokeStyle = '#2A150C';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(catX - 8, headY + 1); c.lineTo(catX - 4, headY + 1);
      c.moveTo(catX + 1, headY + 1); c.lineTo(catX + 5, headY + 1);
      c.stroke();
    } else {
      c.fillStyle = '#73C2FB';
      c.beginPath(); c.arc(catX - 6, headY + 1, 2.3, 0, Math.PI * 2); c.arc(catX + 3, headY + 1, 2.3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2A150C';
      c.beginPath(); c.arc(catX - 6, headY + 1, 1.1, 0, Math.PI * 2); c.arc(catX + 3, headY + 1, 1.1, 0, Math.PI * 2); c.fill();
    }
    /* Playful batting paw when signing/stamping */
    if (rt.starPaw > 0) {
      const reach = Math.sin(rt.starPaw * Math.PI) * 14;
      c.beginPath();
      c.ellipse(catX - 22 - reach, catY + 4 - reach * 0.4, 7, 4.5, -0.3, 0, Math.PI * 2);
      c.fillStyle = '#5B4033';
      c.fill(); c.stroke();
    }
    c.restore();

    /* 6. Cat-topped golden fountain pen in inkwell (left-bottom) */
    const inkX = Math.max(24, blX - 30), inkY = deskTop + 58;
    drawRoundedRect(c, inkX - 9, inkY - 8, 18, 16, 4);
    c.fillStyle = '#36231C';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#2A150C';
    c.stroke();
    c.save();
    c.translate(inkX, inkY - 6);
    c.rotate(-0.35 + Math.sin(rt.t * 1.4) * 0.04);
    c.fillStyle = '#E8B33A';
    c.fillRect(-2.5, -24, 5, 24);
    c.strokeRect(-2.5, -24, 5, 24);
    c.beginPath(); c.arc(0, -26, 4.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();

    /* 7. Floating golden sun-motes (Ken's sun powers!) */
    for (const m of rt.motes) {
      const mx = ((m.x + rt.t * m.sp * 0.4) % 1) * w;
      const my = (m.y + Math.sin(rt.t * 1.2 + m.ph) * 0.03) * h;
      c.fillStyle = `rgba(255, 232, 152, ${0.22 + rt.sunGlow * 0.35})`;
      c.beginPath();
      c.arc(mx, my, m.r, 0, Math.PI * 2);
      c.fill();
    }

    /* 8. Burst particles (ink droplets, golden sparkles, shredded paper strips) */
    for (const p of rt.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      c.save();
      c.globalAlpha = alpha;
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.kind === 'shred') {
        c.fillRect(-p.size * 1.6, -p.size * 0.45, p.size * 3.2, p.size * 0.9);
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
  function stepInfo() {
    if (state.phase === 'sign')  return { num: 1, name: 'Sign',  done: state.signed.length, label: 'Step 1 · Sign',  cls: 'is-live' };
    if (state.phase === 'stamp') return { num: 2, name: 'Stamp', done: state.idx,           label: 'Step 2 · Stamp', cls: 'is-gold' };
    if (state.phase === 'file')  return { num: 3, name: 'File',  done: state.idx,           label: 'Step 3 · File',  cls: 'is-live' };
    if (state.phase === 'done' || state.phase === 'ken') return { num: 3, name: 'Clear!', done: STACK_SIZE, label: 'Stack cleared!', cls: 'is-gold' };
    return { num: 0, name: 'Ready', done: 0, label: 'Ken’s desk', cls: '' };
  }

  function renderHelpOverlay() {
    return `
      <div class="kp-overlay" id="kp-help-overlay" role="dialog" aria-modal="true" aria-labelledby="kp-help-title" ${rt.helpOpen ? '' : 'hidden'}>
        <div class="kp-help-box">
          <button class="kp-close-btn" id="kp-help-close" type="button" aria-label="Close how to play">✕</button>
          <h2 id="kp-help-title">How to help with Ken's paperwork</h2>
          <ol class="kp-help-steps">
            <li><span class="kp-help-num">1</span><span><b>Sign all 10 papers</b> on the desk using Ken’s cat-pen. Click each sheet or press <kbd>Space</kbd> to sign the next one.</span></li>
            <li><span class="kp-help-num">2</span><span><b>Stamp each paper</b> with the exact stamp mentioned on it: <b>APPROVED</b>, <b>URGENT</b>, <b>CONFIDENTIAL</b>, or <b>DENIED</b>.</span></li>
            <li><span class="kp-help-num">3</span><span><b>File each paper</b> into the right tray: <b>Mayor’s box</b>, <b>Bank vault</b>, <b>Archive</b>, or <b>Shredder</b>.</span></li>
            <li><span class="kp-help-num">4</span><span><b>Collect $45</b> at the Town Hall from Orion (after a bit of gossip), then tell Ken you’re done for <b>+2% friendship</b>!</span></li>
          </ol>
          <div class="kp-keys-grid" aria-label="Keyboard shortcuts">
            <span class="kp-key-pill"><kbd>1</kbd>–<kbd>4</kbd> Stamp / Tray</span>
            <span class="kp-key-pill"><kbd>Space</kbd> Sign / Next</span>
            <span class="kp-key-pill"><kbd>H</kbd> Help</span>
            <span class="kp-key-pill"><kbd>M</kbd> Mute</span>
          </div>
          <button class="btn primary" type="button" id="kp-help-ok">Got it — back to the desk</button>
        </div>
      </div>`;
  }

  function mountShell(deckHTML) {
    const info = stepInfo();
    const kenF = App.getMeter('ken', 'friendship');
    const wallet = Orion.getWallet();
    const totalDone = state.phase === 'sign' ? state.signed.length
      : state.phase === 'stamp' ? 10 + state.idx
      : state.phase === 'file' ? 20 + state.idx
      : (state.phase === 'done' || state.phase === 'ken') ? 30 : 0;
    const accuracy = totalDone + state.mistakes > 0
      ? Math.round((totalDone / (totalDone + state.mistakes)) * 100)
      : 100;

    root.innerHTML = `
      <div class="kp-shell">
        <div class="kp-sr" id="kp-sr" aria-live="polite" aria-atomic="true"></div>

        <div class="kp-topbar">
          <span class="kp-status-pill ${info.cls}" id="kp-status-pill">
            <span class="kp-status-dot" aria-hidden="true"></span>
            <span id="kp-status-label">${esc(info.label)}</span>
          </span>
          <div class="kp-tools">
            <button class="kp-tool-btn" id="kp-help-btn" type="button" aria-haspopup="dialog" aria-controls="kp-help-overlay" title="How to play (H)">
              <span aria-hidden="true">?</span> How to play
            </button>
            <button class="kp-tool-btn" id="kp-mute-btn" type="button" aria-pressed="${SFX.isMuted()}" title="Toggle sound (M)">
              <span id="kp-mute-ico" aria-hidden="true">${SFX.isMuted() ? '🔇' : '🔊'}</span>
              <span id="kp-mute-txt">${SFX.isMuted() ? 'Muted' : 'Sound'}</span>
            </button>
          </div>
        </div>

        <div class="kp-hud" role="region" aria-label="Paperwork status">
          <div class="kp-hud-tile" id="kp-hud-step">
            <span class="kp-hud-label">Step</span>
            <b class="kp-hud-val">${info.num ? `${info.num}/3 · ${info.name}` : 'Ready'}</b>
            <div class="kp-step-pips" aria-hidden="true">
              <span class="kp-step-pip ${info.num > 1 || state.phase === 'done' || state.phase === 'ken' ? 'is-done' : info.num === 1 ? 'is-now' : ''}"></span>
              <span class="kp-step-pip ${info.num > 2 || state.phase === 'done' || state.phase === 'ken' ? 'is-done' : info.num === 2 ? 'is-now' : ''}"></span>
              <span class="kp-step-pip ${state.phase === 'done' || state.phase === 'ken' ? 'is-done' : info.num === 3 ? 'is-now' : ''}"></span>
            </div>
          </div>

          <div class="kp-hud-tile" id="kp-hud-prog">
            <span class="kp-hud-label">Stack</span>
            <b class="kp-hud-val">${info.done} / ${STACK_SIZE}</b>
            <span class="kp-hud-sub">${state.phase === 'sign' ? 'signed' : state.phase === 'stamp' ? 'stamped' : state.phase === 'file' ? 'filed' : state.phase === 'done' || state.phase === 'ken' ? 'all clear!' : '10 papers'}</span>
          </div>

          <div class="kp-hud-tile ${state.streak >= 4 ? 'is-hot' : state.mistakes > 0 && rt.lastMood === 'oops' ? 'is-warn' : ''}" id="kp-hud-streak">
            <span class="kp-hud-label">Streak &amp; slips</span>
            <b class="kp-hud-val">${state.streak}× · ${accuracy}%</b>
            <span class="kp-hud-sub">${state.mistakes === 0 ? 'Flawless so far' : `${state.mistakes} slip${state.mistakes === 1 ? '' : 's'}`}</span>
          </div>

          <div class="kp-hud-tile kp-hud-tile-ken" id="kp-hud-ken">
            ${kenMini('kp-hud-face')}
            <div class="kp-hud-tile-body">
              <span class="kp-hud-label">Ken today</span>
              <b class="kp-hud-val">${kenF > 0 ? '+' : ''}${kenF}% friend</b>
              <span class="kp-hud-sub">Purse: $${wallet}</span>
            </div>
          </div>
        </div>

        <div class="kp-viewport" role="img" aria-label="Ken's sunlit Town Hall desk with paper stack, filing trays, fountain pen, and Star the Siamese cat">
          <canvas class="kp-canvas" id="kp-canvas"></canvas>
          <span class="kp-sun-badge" ${state.streak >= 3 ? '' : 'hidden'}>☀ Sun glow ×${state.streak}</span>
          <span class="kp-canvas-tag" id="kp-canvas-tag">
            ${state.phase === 'sign' ? '✎ Signing with Ken’s cat-pen'
              : state.phase === 'stamp' ? '🔴 Match the ink stamp to the note'
              : state.phase === 'file' ? '🗄 Drop each sheet in the right tray'
              : state.phase === 'done' || state.phase === 'ken' ? '☀ Desk spotless — Star approves'
              : '☀ Town Hall · Ken’s sunlit desk'}
          </span>
        </div>

        <div class="kp-deck" id="kp-deck">${deckHTML}</div>
      </div>
      ${renderHelpOverlay()}`;

    rt.canvas = $('#kp-canvas');
    rt.ctx = rt.canvas ? rt.canvas.getContext('2d') : null;
    sizeCanvas();
    drawDeskScene();
    if (!reducedMotion) startCanvasLoop();
    bindChrome();
  }

  function announce(msg) {
    const sr = $('#kp-sr');
    if (sr) sr.textContent = msg;
  }

  function bindChrome() {
    const helpBtn = $('#kp-help-btn');
    const helpOv = $('#kp-help-overlay');
    const helpClose = $('#kp-help-close');
    const helpOk = $('#kp-help-ok');
    const muteBtn = $('#kp-mute-btn');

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
        const ico = $('#kp-mute-ico');
        const txt = $('#kp-mute-txt');
        if (ico) ico.textContent = m ? '🔇' : '🔊';
        if (txt) txt.textContent = m ? 'Muted' : 'Sound';
      });
    }
  }

  window.addEventListener('resize', () => {
    if (rt.canvas && document.body.contains(rt.canvas)) {
      sizeCanvas();
      drawDeskScene();
    }
  });

  function companionHTML() {
    const moodCls = rt.lastMood === 'good' ? 'is-good' : rt.lastMood === 'oops' ? 'is-oops' : '';
    return `
      <div class="kp-companion ${moodCls}" id="kp-companion">
        ${kenMini('kp-companion-face')}
        <div class="kp-companion-text">
          <span class="kp-companion-name">Ken · Secretary to the Mayor</span>
          <p class="kp-companion-line" id="kp-msg">${esc(state.notice || rt.kenLine)}</p>
        </div>
      </div>`;
  }

  /* ---------------- start a fresh stack ---------------- */
  function buildStackIndices() {
    /* Pick 10 papers ensuring all 4 stamps and all 4 trays appear */
    const byStamp = { approved: [], urgent: [], confidential: [], denied: [] };
    PAPERS.forEach((p, idx) => byStamp[p.stamp].push(idx));
    Object.keys(byStamp).forEach(k => shuffle(byStamp[k]));
    const picked = [
      byStamp.approved[0], byStamp.approved[1], byStamp.approved[2],
      byStamp.urgent[0], byStamp.urgent[1],
      byStamp.confidential[0], byStamp.confidential[1], byStamp.confidential[2],
      byStamp.denied[0], byStamp.denied[1],
    ].filter(v => typeof v === 'number');
    return shuffle(picked.slice(0, STACK_SIZE));
  }

  function newRound() {
    clearRuntime();
    const picked = buildStackIndices();
    state.order = picked.slice();
    state.signed = [];
    state.seq = picked.slice();
    state.idx = 0;
    state.mistakes = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.startedAt = Date.now();
    state.elapsedSec = 0;
    state.notice = '';
    state.phase = 'sign';
    rt.lastSigned = -1;
    rt.lastMood = 'neutral';
    rt.kenLine = 'Click each paper (or press Space) to sign all ten with my cat-pen!';
    SFX.click();
    screenSign();
  }

  /* ---------------- screen: intro ---------------- */
  function screenIntro() {
    clearRuntime();
    state.phase = 'intro';
    const kenF = App.getMeter('ken', 'friendship');
    const wallet = Orion.getWallet();

    mountShell(`
      <div class="kp-parchment">
        <div class="kp-intro-grid">
          <div>
            <span class="rel-badge soon">Town Hall · Secretary’s Desk</span>
            <h2 class="section-title" style="margin-top:6px">Ten papers, one very busy secretary</h2>
            <p class="about">Ken has a towering stack of Town Hall paperwork and Star asleep on the important half. He slides the pile across to you: “Sign all ten — then stamp each one properly, and file it in the right tray. Blake fires people who file things in the wrong box, so… please don’t.”</p>
            <div class="kp-rule-cards">
              <div class="kp-rule-card"><b>1. Sign all 10</b>Tap each sheet (or press Space) to add Ken’s signature.</div>
              <div class="kp-rule-card"><b>2. Stamp it right</b>Read the note and slam down the matching ink stamp.</div>
              <div class="kp-rule-card"><b>3. File the stack</b>Route each stamped sheet to its proper tray or shredder.</div>
            </div>
            <p class="about">Clear the desk to collect <b>$45</b> from Orion at the Town Hall, then report back to Ken for <b>+2% friendship</b>.</p>
            <div class="kp-actions">
              <button class="btn primary" type="button" id="kp-start">Start the paperwork</button>
              <a class="btn ghost" href="character.html?id=ken">Meet Ken ${arrowIco()}</a>
            </div>
            <div class="kp-meter-row">
              <span class="kp-pill is-gold">☀ Ken friendship: ${kenF > 0 ? '+' : ''}${kenF}%</span>
              <span class="kp-pill is-blue">🪙 Purse: $${wallet}</span>
              <span class="kp-pill is-pink">Reward: $45 + 2% friendship</span>
            </div>
          </div>

          <div class="kp-ken-hero">
            <div class="kp-hero-frame">${kenPortrait('calm')}</div>
            <p class="kp-quote">“Star sits on the stamped ones, so maybe stamp faster!”</p>
            <span class="kp-pill is-gold">Ken · Sun Powers</span>
          </div>
        </div>
      </div>`);

    $('#kp-start').addEventListener('click', newRound);
  }

  /* ---------------- phase 1: sign all 10 ---------------- */
  function signPaper(paperIdx) {
    if (state.phase !== 'sign' || state.signed.includes(paperIdx)) return;
    state.signed.push(paperIdx);
    state.streak++;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    rt.lastSigned = paperIdx;
    rt.lastMood = 'good';
    rt.starPaw = 1;
    SFX.sign(state.signed.length);
    spawnBurst(0.5, 0.72, '#E8B33A', 12, 'spark');
    if (state.signed.length === STACK_SIZE) {
      rt.kenLine = 'All ten signed! Press the button (or Space) to grab the rubber stamps.';
      SFX.stepUp();
      announce('All ten papers signed. Ready for stamping.');
    } else {
      rt.kenLine = KEN_SIGN_QUIPS[state.signed.length % KEN_SIGN_QUIPS.length];
      announce(`Signed ${state.signed.length} of ${STACK_SIZE} papers.`);
    }
    state.notice = '';
    screenSign();
  }

  function screenSign() {
    const allSigned = state.signed.length >= STACK_SIZE;
    const cardsHTML = state.order.map((pIdx, slot) => {
      const p = PAPERS[pIdx] || PAPERS[0];
      const done = state.signed.includes(pIdx);
      const just = rt.lastSigned === pIdx;
      return `
        <button class="kp-paper-card ${done ? 'is-signed' : ''} ${just ? 'is-just-signed' : ''}" type="button" data-i="${pIdx}" ${done ? 'disabled' : ''} aria-label="${esc(p.title)}${done ? ', signed' : ', click to sign'}">
          <span class="kp-paper-num">#${slot + 1}</span>
          <span class="kp-paper-title">${esc(p.title)}</span>
          <span class="kp-paper-text">${esc(p.text)}</span>
          <span class="kp-sign-foot">
            <span>${esc(p.from || 'Town Hall')}</span>
            ${done ? '<span class="kp-sig-ink">Ken ✎</span>' : '<span>Sign here ✎</span>'}
          </span>
        </button>`;
    }).join('');

    mountShell(`
      <div class="kp-parchment">
        ${companionHTML()}
        <div class="kp-phase-head">
          <h2>Sign every paper — ${state.signed.length} of ${STACK_SIZE}</h2>
          <span class="kp-pill is-gold">Press Space to quick-sign next</span>
        </div>
        <div class="kp-sign-grid">${cardsHTML}</div>
        <div class="kp-actions">
          <button class="btn primary" type="button" id="kp-to-stamp" ${allSigned ? '' : 'disabled'}>
            ${allSigned ? 'All signed — grab the stamps' : `Sign ${STACK_SIZE - state.signed.length} more to continue`}
          </button>
        </div>
      </div>`);

    root.querySelectorAll('.kp-paper-card').forEach(btn => {
      btn.addEventListener('click', () => signPaper(parseInt(btn.dataset.i, 10)));
    });
    const toStamp = $('#kp-to-stamp');
    if (toStamp) {
      toStamp.addEventListener('click', () => {
        if (state.signed.length < STACK_SIZE) return;
        SFX.click();
        state.phase = 'stamp';
        state.idx = 0;
        state.notice = '';
        rt.lastMood = 'neutral';
        rt.kenLine = 'Read each sheet carefully and slam down the matching ink stamp!';
        screenStamp();
      });
    }
  }

  /* ---------------- phase 2: stamp each paper ---------------- */
  function screenStamp(stampedId = null) {
    if (state.idx >= state.seq.length) {
      state.phase = 'file';
      state.idx = 0;
      state.notice = '';
      rt.lastMood = 'good';
      rt.kenLine = 'All ten stamped! Now route each sheet into the right tray.';
      SFX.stepUp();
      screenFile();
      return;
    }
    const p = PAPERS[state.seq[state.idx]] || PAPERS[0];
    const mark = stampedId ? STAMP_BY_ID[stampedId] : null;

    mountShell(`
      <div class="kp-parchment">
        ${companionHTML()}
        <div class="kp-phase-head">
          <h2>Stamp the paper — ${state.idx + 1} of ${STACK_SIZE}</h2>
          <span class="kp-pill is-blue">Keys 1–4</span>
        </div>

        <div class="kp-doc-wrap">
          <article class="kp-doc-sheet ${mark ? '' : 'is-enter'}" id="kp-doc-sheet">
            <div class="kp-doc-meta">
              <span>Form #${state.idx + 1} · ${esc(p.from || 'Town Hall')}</span>
              <span>Desk Stack</span>
            </div>
            <h3 class="kp-doc-title">${esc(p.title)}</h3>
            <p class="kp-doc-text">${esc(p.text)}</p>
            <div class="kp-doc-footer">
              <span class="kp-doc-sig">Signed by Ken ✎</span>
              ${mark ? `<span class="kp-ink-mark ${mark.cls} is-slam">${mark.label}</span>` : '<span class="kp-pill">Awaiting ink stamp…</span>'}
            </div>
          </article>
        </div>

        <div class="kp-stamp-grid" role="group" aria-label="Choose a stamp">
          ${STAMPS.map(st => `
            <button class="kp-stamp-btn ${st.cls}" type="button" data-st="${st.id}" ${rt.busy ? 'disabled' : ''}>
              <kbd class="kp-kbd">${st.key}</kbd>
              <span class="kp-stamp-ico" aria-hidden="true">${st.ico}</span>
              <span class="kp-stamp-lbl">${st.label}</span>
              <span class="kp-stamp-sub">${st.sub}</span>
            </button>`).join('')}
        </div>
      </div>`);

    root.querySelectorAll('.kp-stamp-btn').forEach(btn => {
      btn.addEventListener('click', () => handleStamp(btn.dataset.st, btn));
    });
  }

  function handleStamp(stId, btnEl) {
    if (rt.busy || state.phase !== 'stamp') return;
    const p = PAPERS[state.seq[state.idx]] || PAPERS[0];
    if (stId === p.stamp) {
      rt.busy = true;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      state.notice = '';
      rt.lastMood = 'good';
      rt.kenLine = KEN_STAMP_QUIPS[state.idx % KEN_STAMP_QUIPS.length];
      const st = STAMP_BY_ID[stId];
      rt.stampAnim = { label: st.label, color: st.color, t: 0 };
      rt.starPaw = 0.85;
      SFX.stamp(stId);
      spawnBurst(0.5, 0.72, st.color, 16, 'spark');
      announce(`Stamped ${st.label}.`);
      screenStamp(stId);
      rt.advanceTimer = setTimeout(() => {
        rt.busy = false;
        state.idx++;
        screenStamp();
      }, reducedMotion ? 160 : 340);
    } else {
      state.mistakes++;
      state.streak = 0;
      rt.lastMood = 'oops';
      rt.shake = 1;
      state.notice = 'That is the wrong stamp — read the paper again!';
      SFX.wrong();
      announce(state.notice);
      const sheet = $('#kp-doc-sheet');
      const msg = $('#kp-msg');
      const comp = $('#kp-companion');
      if (msg) msg.textContent = state.notice;
      if (comp) { comp.classList.remove('is-good'); comp.classList.add('is-oops'); }
      if (sheet) { sheet.classList.remove('is-shake'); void sheet.offsetWidth; sheet.classList.add('is-shake'); }
      if (btnEl) { btnEl.classList.remove('is-wrong'); void btnEl.offsetWidth; btnEl.classList.add('is-wrong'); }
      const stTile = $('#kp-hud-streak');
      if (stTile) {
        stTile.classList.remove('is-hot');
        stTile.classList.add('is-warn');
        const sub = stTile.querySelector('.kp-hud-sub');
        if (sub) sub.textContent = `${state.mistakes} slip${state.mistakes === 1 ? '' : 's'}`;
      }
    }
  }

  /* ---------------- phase 3: file each paper ---------------- */
  function screenFile(flying = false) {
    if (state.idx >= state.seq.length) {
      state.elapsedSec = state.startedAt ? Math.max(1, Math.round((Date.now() - state.startedAt) / 1000)) : 0;
      state.phase = 'done';
      SFX.victory();
      spawnBurst(0.5, 0.45, '#F5CE62', 24, 'spark');
      spawnBurst(0.3, 0.5, '#F9D3DD', 14, 'spark');
      spawnBurst(0.7, 0.5, '#CFE6F7', 14, 'spark');
      screenDone();
      return;
    }
    const p = PAPERS[state.seq[state.idx]] || PAPERS[0];
    const st = STAMP_BY_ID[p.stamp] || STAMPS[0];

    mountShell(`
      <div class="kp-parchment">
        ${companionHTML()}
        <div class="kp-phase-head">
          <h2>File it in the right tray — ${state.idx + 1} of ${STACK_SIZE}</h2>
          <span class="kp-pill is-blue">Keys 1–4</span>
        </div>

        <div class="kp-doc-wrap">
          <article class="kp-doc-sheet ${flying ? 'is-fly' : 'is-enter'}" id="kp-doc-sheet">
            <div class="kp-doc-meta">
              <span>Stamped sheet #${state.idx + 1} · ${esc(p.from || 'Town Hall')}</span>
              <span>Ready to file</span>
            </div>
            <h3 class="kp-doc-title">${esc(p.title)}</h3>
            <p class="kp-doc-text">${esc(p.text)}</p>
            <div class="kp-doc-footer">
              <span class="kp-doc-sig">Signed by Ken ✎</span>
              <span class="kp-ink-mark ${st.cls}">${st.label}</span>
            </div>
          </article>
        </div>

        <div class="kp-tray-grid" role="group" aria-label="Choose a filing tray">
          ${TRAYS.map(tr => `
            <button class="kp-tray-btn ${tr.cls}" type="button" data-tray="${esc(tr.id)}" ${rt.busy ? 'disabled' : ''}>
              <kbd class="kp-kbd">${tr.key}</kbd>
              <span class="kp-tray-ico" aria-hidden="true">${tr.ico}</span>
              <span class="kp-tray-name">${esc(tr.short)}</span>
              <span class="kp-tray-sub">${esc(tr.sub)}</span>
            </button>`).join('')}
        </div>
      </div>`);

    root.querySelectorAll('.kp-tray-btn').forEach(btn => {
      btn.addEventListener('click', () => handleFile(btn.dataset.tray, btn));
    });
  }

  function handleFile(trayId, btnEl) {
    if (rt.busy || state.phase !== 'file') return;
    const p = PAPERS[state.seq[state.idx]] || PAPERS[0];
    if (trayId === p.tray) {
      rt.busy = true;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      state.notice = '';
      rt.lastMood = 'good';
      rt.kenLine = trayId === 'Shredder'
        ? 'Bzzzt! Into confetti! Tapioca and I both approve.'
        : KEN_FILE_QUIPS[state.idx % KEN_FILE_QUIPS.length];
      const tIdx = TRAYS.findIndex(t => t.id === trayId);
      rt.fileAnim = { trayIdx: tIdx, t: 0 };
      SFX.file(trayId);
      spawnBurst(0.48 + tIdx * 0.1, 0.5, trayId === 'Shredder' ? '#FFFDF8' : '#E8B33A', trayId === 'Shredder' ? 18 : 12, trayId === 'Shredder' ? 'shred' : 'spark');
      announce(`Filed in ${trayId}.`);
      screenFile(true);
      rt.advanceTimer = setTimeout(() => {
        rt.busy = false;
        state.idx++;
        screenFile();
      }, reducedMotion ? 140 : 300);
    } else {
      state.mistakes++;
      state.streak = 0;
      rt.lastMood = 'oops';
      rt.shake = 1;
      state.notice = 'Wrong tray — check where the paper says it goes!';
      SFX.wrong();
      announce(state.notice);
      const sheet = $('#kp-doc-sheet');
      const msg = $('#kp-msg');
      const comp = $('#kp-companion');
      if (msg) msg.textContent = state.notice;
      if (comp) { comp.classList.remove('is-good'); comp.classList.add('is-oops'); }
      if (sheet) { sheet.classList.remove('is-shake'); void sheet.offsetWidth; sheet.classList.add('is-shake'); }
      if (btnEl) { btnEl.classList.remove('is-wrong'); void btnEl.offsetWidth; btnEl.classList.add('is-wrong'); }
      const stTile = $('#kp-hud-streak');
      if (stTile) {
        stTile.classList.remove('is-hot');
        stTile.classList.add('is-warn');
        const sub = stTile.querySelector('.kp-hud-sub');
        if (sub) sub.textContent = `${state.mistakes} slip${state.mistakes === 1 ? '' : 's'}`;
      }
    }
  }

  /* ---------------- done → Town Hall (Orion) → Ken ---------------- */
  function screenDone() {
    clearRuntime();
    const flawless = state.mistakes === 0;
    const accuracy = Math.round((30 / (30 + state.mistakes)) * 100);

    mountShell(`
      <div class="kp-parchment">
        <div class="kp-result-grid">
          <div class="kp-result-face">${kenPortrait('happy')}</div>
          <div>
            <span class="rel-badge">${flawless ? '✦ Flawless desk!' : 'The stack is gone'}</span>
            <h2 class="section-title" style="margin-top:6px">Ten signed, stamped and filed.</h2>
            <p class="about">${flawless
              ? 'Not a single mistake. The trays close like a dream, and Ken is practically glowing like a lantern.'
              : `Only ${state.mistakes} little slip${state.mistakes === 1 ? '' : 's'} on the way — the trays still close neatly.`} The paperwork fee is <b>$45</b>, and the bank pays it out at the <b>Town Hall</b>.</p>
            <div class="kp-stats-row">
              <div class="kp-stat-box"><span>Papers</span><b>10 / 10</b></div>
              <div class="kp-stat-box"><span>Accuracy</span><b>${accuracy}%</b></div>
              <div class="kp-stat-box"><span>Best streak</span><b>${state.bestStreak}×</b></div>
              <div class="kp-stat-box"><span>Wage due</span><b>$45</b></div>
            </div>
            <p class="hand" style="margin:0">Star is now curled up asleep on the empty tray.</p>
            <div class="kp-actions">
              <button class="btn primary" type="button" id="kp-hall">Go to the Town Hall — collect $45</button>
            </div>
          </div>
        </div>
      </div>`);

    $('#kp-hall').addEventListener('click', () => {
      SFX.click();
      if (rt.raf) { cancelAnimationFrame(rt.raf); rt.raf = 0; }
      Orion.flow(root, {
        amount: 45,
        doneLabel: "Tell Ken you're done",
        onDone: screenKen,
      });
    });
  }

  function screenKen() {
    clearRuntime();
    state.phase = 'ken';
    const before = App.getMeter('ken', 'friendship');
    App.setMeter('ken', 'friendship', before + 2);
    App.trackPlay('ken');
    const after = App.getMeter('ken', 'friendship');
    const praise = KEN_PRAISE[rnd(KEN_PRAISE.length)];
    const accuracy = Math.round((30 / (30 + state.mistakes)) * 100);
    SFX.victory();

    mountShell(`
      <div class="kp-parchment">
        <div class="kp-result-grid">
          <div class="kp-result-face">${kenPortrait('happy')}</div>
          <div>
            <span class="rel-badge soon">Town Hall · Ken’s desk</span>
            <h2 class="section-title" style="margin-top:6px">Ken beams and takes the empty tray.</h2>
            <p class="about">“${esc(praise)}” He stacks the trays neatly, scratches Loony behind the ears, and thanks you again on his way out.</p>
            <p class="about"><b>+2% friendship with Ken</b> (${before > 0 ? '+' : ''}${before}% → ${after > 0 ? '+' : ''}${after}%).</p>
            <div class="kp-stats-row">
              <div class="kp-stat-box"><span>Accuracy</span><b>${accuracy}%</b></div>
              <div class="kp-stat-box"><span>Best streak</span><b>${state.bestStreak}×</b></div>
              <div class="kp-stat-box"><span>Your purse</span><b>$${Orion.getWallet()}</b></div>
              <div class="kp-stat-box"><span>Ken friendship</span><b>${after > 0 ? '+' : ''}${after}%</b></div>
            </div>
            <div class="kp-actions">
              <button class="btn primary" type="button" id="kp-again">Another stack</button>
              <a class="btn ghost" href="character.html?id=ken">Back to Ken ${arrowIco()}</a>
            </div>
          </div>
        </div>
      </div>`);

    $('#kp-again').addEventListener('click', newRound);
  }

  /* ---------------- global keyboard controls ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.body.classList.contains('modal-open')) return;
    if (root.querySelector('.bq-stage')) return; /* Orion gossip screen active */

    const k = e.key;
    const low = k.toLowerCase();

    if (k === 'Escape' && rt.helpOpen) {
      e.preventDefault();
      const closeBtn = $('#kp-help-close');
      if (closeBtn) closeBtn.click();
      return;
    }
    if (low === 'h' || k === '?') {
      e.preventDefault();
      const btn = rt.helpOpen ? $('#kp-help-close') : $('#kp-help-btn');
      if (btn) btn.click();
      return;
    }
    if (low === 'm') {
      e.preventDefault();
      const mBtn = $('#kp-mute-btn');
      if (mBtn) mBtn.click();
      return;
    }
    if (rt.helpOpen) return;

    if (state.phase === 'sign' && (k === ' ' || k === 'Enter')) {
      e.preventDefault();
      const nextUnsigned = state.order.find(idx => !state.signed.includes(idx));
      if (typeof nextUnsigned === 'number') {
        signPaper(nextUnsigned);
      } else {
        const toStamp = $('#kp-to-stamp');
        if (toStamp && !toStamp.disabled) toStamp.click();
      }
      return;
    }

    if (state.phase === 'stamp' && ['1', '2', '3', '4'].includes(k)) {
      e.preventDefault();
      const st = STAMPS[parseInt(k, 10) - 1];
      if (st) {
        const btn = root.querySelector(`.kp-stamp-btn[data-st="${st.id}"]`);
        handleStamp(st.id, btn);
      }
      return;
    }

    if (state.phase === 'file' && ['1', '2', '3', '4'].includes(k)) {
      e.preventDefault();
      const tr = TRAYS[parseInt(k, 10) - 1];
      if (tr) {
        const btn = root.querySelector(`.kp-tray-btn[data-tray="${tr.id}"]`);
        handleFile(tr.id, btn);
      }
    }
  });

  /* ---------------- saved progress (App.gameLoad / gameTrack / gameOver) ---------------- */
  const savedRun = App.gameLoad(SAVE_KEY);
  const KEN_SCREENS = { sign: screenSign, stamp: screenStamp, file: screenFile };
  let resumed = false;
  if (
    savedRun &&
    KEN_SCREENS[savedRun.phase] &&
    Array.isArray(savedRun.order) &&
    savedRun.order.length === STACK_SIZE &&
    savedRun.order.every(i => typeof i === 'number' && i >= 0 && i < PAPERS.length) &&
    savedRun.idx < savedRun.order.length
  ) {
    Object.assign(state, savedRun, { notice: '' });
    if (!Array.isArray(state.seq) || state.seq.length !== STACK_SIZE) state.seq = state.order.slice();
    if (!Array.isArray(state.signed)) state.signed = [];
    if (typeof state.streak !== 'number') state.streak = 0;
    if (typeof state.bestStreak !== 'number') state.bestStreak = 0;
    resumed = true;
  }
  App.gameTrack(SAVE_KEY, state);
  if (resumed) {
    KEN_SCREENS[state.phase]();
    App.gameOver(SAVE_KEY);
  } else {
    screenIntro();
  }
})();
