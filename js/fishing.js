/* ============================================================
   FISHING AT THE PIER — polished indie minigame at the Fisherhouse
   Round flow:
     1. A fish swims up beneath Kayl's pier with a clue → pick the
        right bait from the six bait tubs (keys 1–6).
     2. Cast your line with the Cast Power Meter (tap/click/Space or
        hold-and-release) to send the bobber arcing into the lake.
     3. Watch the bobber physics & bite tension bar, then strike when
        the star glides into the gold zone!

   Preserved site integrations & rules:
     - Persistent creel, best score & daily Kayl cap in STORE_KEY.
     - Exact scoring, level curve, 3 bobbers, +2 Kayl friendship per
       catch (max +10/day), and App.trackPlay('kayl') 5-plays/day hook.
     - Mid-run save & resume via App.gameLoad / gameTrack / gameOver
       using SAVE_KEY = 'fishing'.
   ============================================================ */

(() => {
  const $game = document.getElementById('game');
  const $creel = document.getElementById('creel');
  const $best = document.getElementById('creel-best');
  const $creelCount = document.getElementById('creel-count');
  if (!$game || typeof FISHING === 'undefined') return;

  const BAITS = FISHING.baits;
  const BAIT_BY_ID = Object.fromEntries(BAITS.map(b => [b.id, b]));
  const FISH = FISHING.fish;
  const FISH_BY_ID = Object.fromEntries(FISH.map(f => [f.id, f]));

  const STORE_KEY = 'town-of-nowhere-fishing-v1';
  const MUTE_KEY = 'town-of-nowhere-fishing-mute-v1';
  const SAVE_KEY = 'fishing';
  const FRIEND_PER_CATCH = 2;
  const FRIEND_DAILY_CAP = 10;
  const OUT = '#7A2E24';
  const DARK_OUT = '#2A150C';

  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const tri = (p) => { const m = ((p % 2) + 2) % 2; return m <= 1 ? m : 2 - m; };
  const fmtSec = (ms) => (Math.max(0, ms) / 1000).toFixed(1);

  /* ---------------- reduced-motion preference ---------------- */
  const rmQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  let reducedMotion = !!rmQuery.matches;
  if (rmQuery && typeof rmQuery.addEventListener === 'function') {
    rmQuery.addEventListener('change', (ev) => { reducedMotion = !!ev.matches; });
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /* ---------------- persistent store ---------------- */
  function loadStore() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { s = {}; }
    const merged = Object.assign({ best: 0, caught: {}, day: '', friendDay: 0, bestCatch: null }, s);
    if (!merged.caught || typeof merged.caught !== 'object') merged.caught = {};
    const t = todayStr();
    if (merged.day !== t) { merged.day = t; merged.friendDay = 0; }
    if (!merged.bestCatch) {
      const known = FISH.filter(f => (merged.caught[f.id] || 0) > 0).sort((a, b) => b.pts - a.pts);
      if (known.length) {
        merged.bestCatch = { id: known[0].id, name: known[0].name, pts: known[0].pts, rarity: known[0].rarity };
      }
    }
    return merged;
  }
  let store = loadStore();
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* file:// or private mode */ }
  }

  /* ---------------- WebAudio synthesized sound effects ---------------- */
  const SFX = (() => {
    let ctx = null;
    let noiseBuf = null;
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }

    function ensureCtx() {
      if (muted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try { ctx = new AC(); } catch (e) { return null; }
      }
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) { /* ignore */ }
      }
      if (!noiseBuf && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.45);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      return ctx;
    }

    function tone(freq, startOffset, dur, type = 'triangle', peak = 0.12, endFreq = null) {
      const c = ensureCtx();
      if (!c) return;
      const t0 = c.currentTime + startOffset;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    function noise(startOffset, dur, filterType, freqStart, freqEnd, peak = 0.14) {
      const c = ensureCtx();
      if (!c || !noiseBuf) return;
      const t0 = c.currentTime + startOffset;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const filt = c.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.setValueAtTime(freqStart, t0);
      filt.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), t0 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(c.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
        if (!muted) tone(523.25, 0, 0.11, 'sine', 0.08, 659.25);
        return muted;
      },
      bait() {
        tone(392, 0, 0.09, 'triangle', 0.1, 493.88);
        tone(587.33, 0.04, 0.11, 'sine', 0.07);
      },
      cast(power) {
        const hi = 900 + power * 900;
        noise(0, 0.22, 'bandpass', 320, hi, 0.12);
        tone(280 + power * 180, 0.02, 0.16, 'sine', 0.06, 520 + power * 240);
      },
      sweetCast() {
        tone(659.25, 0, 0.12, 'triangle', 0.09);
        tone(880, 0.06, 0.16, 'sine', 0.09);
      },
      splash(big = false) {
        noise(0, big ? 0.28 : 0.18, 'lowpass', big ? 1700 : 1200, 260, big ? 0.18 : 0.12);
        tone(big ? 420 : 340, 0.02, 0.14, 'sine', 0.09, big ? 150 : 190);
        if (big) tone(560, 0.07, 0.12, 'sine', 0.06, 260);
      },
      nibble() {
        tone(310, 0, 0.07, 'sine', 0.07, 460);
        tone(420, 0.06, 0.07, 'sine', 0.055, 290);
      },
      tick() {
        tone(760, 0, 0.045, 'sine', 0.035);
      },
      catchGood() {
        tone(523.25, 0, 0.14, 'triangle', 0.11);
        tone(659.25, 0.08, 0.16, 'triangle', 0.11);
        tone(783.99, 0.16, 0.26, 'sine', 0.12);
      },
      catchPerfect() {
        [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => {
          tone(f, i * 0.06, 0.22, i < 3 ? 'triangle' : 'sine', 0.11);
        });
      },
      catchRare() {
        [587.33, 739.99, 880, 1174.66, 1318.5].forEach((f, i) => {
          tone(f, 0.14 + i * 0.065, 0.28, 'sine', 0.09);
        });
      },
      catchLegendary() {
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
          tone(f, 0.12 + i * 0.07, 0.34, i % 2 === 0 ? 'triangle' : 'sine', 0.1);
        });
      },
      levelUp() {
        [440, 554.37, 659.25, 880].forEach((f, i) => {
          tone(f, 0.22 + i * 0.07, 0.22, 'triangle', 0.1);
        });
      },
      miss() {
        tone(330, 0, 0.14, 'triangle', 0.1, 220);
        tone(220, 0.11, 0.22, 'sine', 0.09, 155);
      },
      over() {
        [392, 349.23, 329.63, 261.63].forEach((f, i) => {
          tone(f, i * 0.11, 0.34, 'triangle', 0.085);
        });
      },
    };
  })();

  /* ---------------- storybook SVG fish art (creel, results & fallback) ---------------- */
  function patternSVG(f) {
    const col = f.patternColor || f.fin;
    if (f.pattern === 'stripes') {
      return `<g stroke="none" fill="${col}" opacity=".9"><rect x="66" y="6" width="11" height="100"/><rect x="88" y="6" width="11" height="100"/><rect x="110" y="6" width="11" height="100"/></g>`;
    }
    if (f.pattern === 'spots') {
      return `<g stroke="none" fill="${col}" opacity=".82"><circle cx="72" cy="44" r="6"/><circle cx="96" cy="68" r="5"/><circle cx="112" cy="40" r="5"/><circle cx="58" cy="62" r="4.2"/><circle cx="122" cy="62" r="3.6"/></g>`;
    }
    if (f.pattern === 'bands') {
      return `<g stroke="none" fill="${col}" opacity=".85"><rect x="56" y="10" width="9" height="90" rx="4"/><rect x="78" y="10" width="9" height="90" rx="4"/><rect x="100" y="10" width="9" height="90" rx="4"/><rect x="120" y="10" width="8" height="90" rx="4"/></g>`;
    }
    if (f.pattern === 'rings') {
      return `<g fill="none" stroke="${col}" stroke-width="3.2" opacity=".88"><circle cx="72" cy="44" r="6"/><circle cx="98" cy="66" r="5.5"/><circle cx="114" cy="42" r="5"/><circle cx="62" cy="64" r="4.5"/></g>`;
    }
    if (f.pattern === 'scales') {
      return `<g fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" opacity=".85">
        <path d="M64 42 a7 7 0 0 1 0 14 M78 42 a7 7 0 0 1 0 14 M92 42 a7 7 0 0 1 0 14 M106 42 a7 7 0 0 1 0 14"/>
        <path d="M71 54 a7 7 0 0 1 0 14 M85 54 a7 7 0 0 1 0 14 M99 54 a7 7 0 0 1 0 14 M113 54 a7 7 0 0 1 0 14"/>
      </g>`;
    }
    if (f.pattern === 'chevrons') {
      return `<g fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".88">
        <path d="M64 32 L78 55 L64 78"/><path d="M88 32 L102 55 L88 78"/><path d="M110 34 L122 55 L110 76"/>
      </g>`;
    }
    if (f.pattern === 'hearts') {
      const heart = (x, y, s) => `<path d="M${x} ${y + s * 0.4} C${x - s * 1.1} ${y - s * 0.35} ${x - s * 0.55} ${y - s * 1.15} ${x} ${y - s * 0.45} C${x + s * 0.55} ${y - s * 1.15} ${x + s * 1.1} ${y - s * 0.35} ${x} ${y + s * 0.4} Z"/>`;
      return `<g stroke="none" fill="${col}" opacity=".9">${heart(76, 36, 7)}${heart(100, 32, 6.5)}${heart(116, 44, 6)}${heart(88, 52, 6.5)}</g>`;
    }
    if (f.pattern === 'stars') {
      const star = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z"/>`;
      return `<g stroke="none" fill="${col}" opacity=".92">${star(70, 44, 6.5)}${star(96, 52, 7.5)}${star(114, 42, 5.5)}${star(82, 66, 5.5)}${star(106, 66, 5)}</g>`;
    }
    return '';
  }

  function fishSVG(f, uid = '') {
    const cid = `fcl-${f.id}-${uid}`;
    const pat = patternSVG(f);
    let geo, body;

    if (f.shape === 'carp' || f.shape === 'catfish') {
      geo = `<ellipse cx="94" cy="55" rx="52" ry="28"/>`;
      body = `
        <path d="M48 55 L12 28 Q26 55 12 82 Z" fill="${f.fin}"/>
        <path d="M70 32 Q96 6 124 33 Z" fill="${f.fin}"/>
        <ellipse cx="94" cy="55" rx="52" ry="28" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="94" cy="73" rx="46" ry="15" fill="${f.belly}"/>
          ${pat}
        </g>
        <path d="M96 60 Q110 78 86 81 Z" fill="${f.fin}"/>
        ${f.shape === 'catfish' ? `<path d="M140 60 q10 7 20 3M138 68 q8 12 18 13" fill="none" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round"/>` : ''}
        <circle cx="128" cy="45" r="7.5" fill="#FFFDF8"/><circle cx="129.5" cy="46" r="3.8" fill="${OUT}"/><circle cx="127.6" cy="44.2" r="1.5" fill="#FFF"/>
        <path d="M144 56 q7 4 0 8" fill="none" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M114 36 q-6 19 0 38" fill="none" stroke="${OUT}" stroke-width="2.4" opacity=".32"/>
      `;
    } else if (f.shape === 'puffer') {
      geo = `<circle cx="95" cy="55" r="39"/>`;
      body = `
        <path d="M58 55 L20 30 Q32 55 20 80 Z" fill="${f.fin}"/>
        <path d="M92 18 Q104 2 116 20 Z" fill="${f.fin}"/>
        <circle cx="95" cy="55" r="39" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="95" cy="76" rx="36" ry="15" fill="${f.belly}"/>
          ${pat}
        </g>
        <path d="M100 74 Q112 92 88 90 Z" fill="${f.fin}"/>
        <circle cx="124" cy="46" r="8" fill="#FFFDF8"/><circle cx="125.5" cy="47" r="4" fill="${OUT}"/><circle cx="123.6" cy="45" r="1.6" fill="#FFF"/>
        <path d="M136 60 q7 4 0 8" fill="none" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round"/>
      `;
    } else if (f.shape === 'minnow') {
      geo = `<ellipse cx="96" cy="55" rx="44" ry="19"/>`;
      body = `
        <path d="M54 55 L18 36 Q29 55 18 74 Z" fill="${f.fin}"/>
        <path d="M78 40 Q96 27 114 42 Z" fill="${f.fin}"/>
        <ellipse cx="96" cy="55" rx="44" ry="19" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="96" cy="65" rx="36" ry="10" fill="${f.belly}"/>
          ${pat}
        </g>
        <circle cx="126" cy="50" r="6.5" fill="#FFFDF8"/><circle cx="127.5" cy="51" r="3.3" fill="${OUT}"/><circle cx="126" cy="49.4" r="1.3" fill="#FFF"/>
        <path d="M139 58 q5 3 0 6" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>
      `;
    } else if (f.shape === 'eel') {
      geo = `<rect x="0" y="0" width="180" height="110"/>`;
      const d = 'M24 70 C50 28 80 76 108 46 C126 28 144 40 152 52';
      let eelPat = '';
      if (f.pattern === 'chevrons') {
        eelPat = `<g fill="none" stroke="${f.patternColor}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" opacity=".88">
          <path d="M46 44 L55 50 L46 57"/><path d="M78 52 L87 58 L78 64"/><path d="M110 38 L119 44 L110 50"/>
        </g>`;
      } else if (f.pattern === 'spots' || f.pattern === 'rings') {
        const ring = f.pattern === 'rings';
        eelPat = `<g fill="${ring ? 'none' : f.patternColor}" stroke="${ring ? f.patternColor : 'none'}" stroke-width="2.8" opacity=".85">
          <circle cx="48" cy="51" r="5"/><circle cx="80" cy="57" r="5"/><circle cx="110" cy="44" r="5"/><circle cx="132" cy="41" r="4.2"/>
        </g>`;
      } else if (f.pattern !== 'none') {
        eelPat = `<path d="${d}" fill="none" stroke="${f.patternColor}" stroke-width="29" stroke-dasharray="7 18" opacity=".7"/>`;
      }
      body = `
        <path d="M24 70 L4 44 Q14 70 4 96 Z" fill="${f.fin}"/>
        <path d="${d}" fill="none" stroke="${OUT}" stroke-width="36" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="${f.body}" stroke-width="29" stroke-linecap="round"/>
        ${eelPat}
        <circle cx="150" cy="45" r="6.5" fill="#FFFDF8"/><circle cx="151.4" cy="46" r="3.2" fill="${OUT}"/><circle cx="150" cy="44.2" r="1.3" fill="#FFF"/>
        <path d="M164 56 q6 4 0 8" fill="none" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>
      `;
    } else if (f.shape === 'angelfish') {
      geo = `<path d="M52 55 Q92 22 142 55 Q92 88 52 55 Z"/>`;
      body = `
        <path d="M56 55 L20 32 Q34 55 20 78 Z" fill="${f.fin}"/>
        <path d="M68 42 Q88 4 114 26 Q98 34 94 46 Z" fill="${f.fin}"/>
        <path d="M68 68 Q88 106 114 84 Q98 76 94 64 Z" fill="${f.fin}"/>
        <path d="M52 55 Q92 22 142 55 Q92 88 52 55 Z" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="96" cy="74" rx="40" ry="15" fill="${f.belly}"/>
          ${pat}
        </g>
        <path d="M52 55 Q92 22 142 55 Q92 88 52 55 Z" fill="none"/>
        <path d="M90 62 Q102 74 82 76 Z" fill="${f.fin}"/>
        <circle cx="118" cy="49" r="6.8" fill="#FFFDF8"/><circle cx="119.4" cy="50" r="3.4" fill="${OUT}"/><circle cx="117.8" cy="48.2" r="1.4" fill="#FFF"/>
        <path d="M136 56 q5 3 0 6" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>
      `;
    } else if (f.shape === 'betta') {
      geo = `<ellipse cx="104" cy="55" rx="38" ry="19"/>`;
      body = `
        <path d="M68 55 C44 12 12 18 14 40 C24 47 12 55 14 66 C14 90 44 96 68 55 Z" fill="${f.fin}"/>
        <path d="M26 36 Q46 48 64 54 M22 55 L64 55 M26 74 Q46 62 64 56" fill="none" stroke="${OUT}" stroke-width="2" opacity=".32"/>
        <path d="M74 39 C78 10 116 10 124 38 Z" fill="${f.fin}"/>
        <path d="M72 70 C80 98 118 98 126 68 Z" fill="${f.fin}"/>
        <ellipse cx="104" cy="55" rx="38" ry="19" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="104" cy="67" rx="34" ry="10" fill="${f.belly}"/>
          ${pat}
        </g>
        <ellipse cx="104" cy="55" rx="38" ry="19" fill="none"/>
        <circle cx="129" cy="49" r="6.5" fill="#FFFDF8"/><circle cx="130.5" cy="50" r="3.2" fill="${OUT}"/><circle cx="128.8" cy="48.4" r="1.3" fill="#FFF"/>
        <path d="M141 56 q5 3 0 6" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>
      `;
    } else if (f.shape === 'seahorse') {
      geo = `<path d="M92 20 C110 18 118 28 116 36 L132 38 C136 39 136 45 131 46 L114 46 C122 58 118 76 102 82 C94 86 92 96 102 96 C110 96 112 88 106 86 C114 84 118 96 108 102 C92 108 78 96 84 82 C88 72 76 66 76 52 C76 34 78 22 92 20 Z"/>`;
      body = `
        <path d="M76 44 Q52 40 56 58 Q54 70 78 62 Z" fill="${f.fin}"/>
        <path d="M84 22 L80 12 L90 18 L97 10 L103 20 Z" fill="${f.fin}"/>
        <path d="M92 20 C110 18 118 28 116 36 L132 38 C136 39 136 45 131 46 L114 46 C122 58 118 76 102 82 C94 86 92 96 102 96 C110 96 112 88 106 86 C114 84 118 96 108 102 C92 108 78 96 84 82 C88 72 76 66 76 52 C76 34 78 22 92 20 Z" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="114" cy="60" rx="12" ry="22" fill="${f.belly}"/>
          ${pat}
        </g>
        <path d="M92 20 C110 18 118 28 116 36 L132 38 C136 39 136 45 131 46 L114 46 C122 58 118 76 102 82 C94 86 92 96 102 96 C110 96 112 88 106 86 C114 84 118 96 108 102 C92 108 78 96 84 82 C88 72 76 66 76 52 C76 34 78 22 92 20 Z" fill="none"/>
        <circle cx="105" cy="33" r="6" fill="#FFFDF8"/><circle cx="106.4" cy="34" r="3" fill="${OUT}"/><circle cx="104.8" cy="32.4" r="1.2" fill="#FFF"/>
      `;
    } else if (f.shape === 'jelly') {
      geo = `<path d="M54 58 C54 24 72 14 96 14 C120 14 138 24 138 58 Q130 66 122 58 Q113 66 104 58 Q96 66 88 58 Q79 66 70 58 Q62 66 54 58 Z"/>`;
      body = `
        <g fill="none" stroke="${OUT}" stroke-width="7" stroke-linecap="round">
          <path d="M68 62 C62 76 74 88 66 100"/><path d="M82 64 C78 78 88 90 82 103"/>
          <path d="M96 64 C94 80 102 90 96 104"/><path d="M110 64 C114 78 104 90 110 103"/>
          <path d="M124 62 C130 76 118 88 126 100"/>
        </g>
        <g fill="none" stroke="${f.fin}" stroke-width="3.2" stroke-linecap="round">
          <path d="M68 62 C62 76 74 88 66 100"/><path d="M82 64 C78 78 88 90 82 103"/>
          <path d="M96 64 C94 80 102 90 96 104"/><path d="M110 64 C114 78 104 90 110 103"/>
          <path d="M124 62 C130 76 118 88 126 100"/>
        </g>
        <path d="M54 58 C54 24 72 14 96 14 C120 14 138 24 138 58 Q130 66 122 58 Q113 66 104 58 Q96 66 88 58 Q79 66 70 58 Q62 66 54 58 Z" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="96" cy="54" rx="34" ry="18" fill="${f.belly}" opacity=".85"/>
          ${pat}
        </g>
        <path d="M54 58 C54 24 72 14 96 14 C120 14 138 24 138 58 Q130 66 122 58 Q113 66 104 58 Q96 66 88 58 Q79 66 70 58 Q62 66 54 58 Z" fill="none"/>
        <circle cx="82" cy="43" r="5.5" fill="#FFFDF8"/><circle cx="82.5" cy="44" r="2.8" fill="${OUT}"/>
        <circle cx="110" cy="43" r="5.5" fill="#FFFDF8"/><circle cx="110.5" cy="44" r="2.8" fill="${OUT}"/>
        <path d="M90 50 Q96 55 102 50" fill="none" stroke="${OUT}" stroke-width="2.5" stroke-linecap="round"/>
      `;
    } else if (f.shape === 'lantern') {
      geo = `<ellipse cx="88" cy="58" rx="44" ry="27"/>`;
      body = `
        <path d="M46 58 L14 34 Q26 58 14 82 Z" fill="${f.fin}"/>
        <path d="M68 34 Q88 14 106 34 Z" fill="${f.fin}"/>
        <path d="M108 35 C118 10 146 10 152 34" fill="none" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="152" cy="39" r="13" fill="#FCE288" stroke="none" opacity=".42"/>
        <circle cx="152" cy="39" r="7" fill="#FFF6C4"/>
        <ellipse cx="88" cy="58" rx="44" ry="27" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="88" cy="75" rx="38" ry="13" fill="${f.belly}"/>
          ${pat}
        </g>
        <ellipse cx="88" cy="58" rx="44" ry="27" fill="none"/>
        <path d="M88 64 Q100 80 78 82 Z" fill="${f.fin}"/>
        <circle cx="114" cy="49" r="7.2" fill="#FFFDF8"/><circle cx="115.6" cy="50" r="3.6" fill="${OUT}"/><circle cx="113.8" cy="48.2" r="1.4" fill="#FFF"/>
        <path d="M126 62 q8 4 0 8" fill="none" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>
      `;
    } else {
      geo = `<path d="M96 22 Q150 32 142 58 Q124 80 96 88 Q68 80 50 58 Q42 32 96 22 Z"/>`;
      body = `
        <path d="M96 84 C94 98 86 104 70 108" fill="none" stroke="${OUT}" stroke-width="9" stroke-linecap="round"/>
        <path d="M96 84 C94 98 86 104 70 108" fill="none" stroke="${f.fin}" stroke-width="4" stroke-linecap="round"/>
        <path d="M96 22 Q150 32 142 58 Q124 80 96 88 Q68 80 50 58 Q42 32 96 22 Z" fill="${f.body}"/>
        <g clip-path="url(#${cid})">
          <ellipse cx="96" cy="70" rx="32" ry="17" fill="${f.belly}" opacity=".9"/>
          ${pat}
        </g>
        <path d="M96 22 Q150 32 142 58 Q124 80 96 88 Q68 80 50 58 Q42 32 96 22 Z" fill="none"/>
        <circle cx="81" cy="48" r="6" fill="#FFFDF8"/><circle cx="81" cy="49" r="3" fill="${OUT}"/><circle cx="110" cy="48" r="6" fill="#FFFDF8"/><circle cx="110" cy="49" r="3" fill="${OUT}"/>
        <path d="M89 60 Q96 66 103 60" fill="none" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round"/>
      `;
    }

    let sparkle = '';
    if (f.rarity === 'rare') {
      sparkle = `<g fill="#F8D86B" stroke="none" opacity=".95"><path d="M24 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/><path d="M158 24l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z"/></g>`;
    } else if (f.rarity === 'legendary') {
      sparkle = `<g stroke="none" opacity=".98">
        <path fill="#FFE680" d="M22 18l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5Z"/>
        <path fill="#E8C6FF" d="M158 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
        <path fill="#FFF6C4" d="M156 80l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6Z"/>
        <path fill="#B8E6FA" d="M26 84l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z"/>
      </g>`;
    }

    return `<svg class="fish-svg" viewBox="0 0 180 110" role="img" aria-label="${esc(f.name)}">
      <defs><clipPath id="${cid}">${geo}</clipPath></defs>
      ${sparkle}
      <g stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">${body}</g>
    </svg>`;
  }

  function bobberSVG() {
    return `<svg viewBox="0 0 60 70" aria-hidden="true">
      <path d="M30 4v18" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="30" cy="40" r="20" fill="#FFFDF8" stroke="${OUT}" stroke-width="3.4"/>
      <path d="M11 40a19 19 0 0 1 38 0Z" fill="#E06C8D" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M14 40h32" stroke="${OUT}" stroke-width="3"/>
    </svg>`;
  }

  /* ---------------- JSON-serializable game state (tracked by App.gameTrack) ---------------- */
  const state = {
    phase: 'idle',        // 'idle' | 'choose' | 'cast' | 'strike' | 'result' | 'over'
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: 3,
    level: 1,
    caught: 0,
    earnedToday: store.friendDay || 0,
    fish: null,
    chosen: null,
    castPower: 0.8,
    sweetCast: false,
    last: null,
    newBest: false,
    bestCatch: null,      // { id, name, pts, rarity }
    runCatches: [],       // [{ id, rarity, gained, perfect }]
  };

  /* ---------------- non-serialized runtime & physics state ---------------- */
  let raf = 0;
  let lastFrame = 0;
  let phaseStart = 0;
  let phaseGuardUntil = 0;
  let markerPos = 0.5;
  let zone = { c: 0.5, w: 0.3 };
  let chooseMs = 15000;
  let strikeMs = 5200;
  let speed = 0.62;
  let castPos = 0.5;
  let castLaunching = false;
  let castHoldActive = false;
  let castHoldStart = 0;
  let lastTickSec = -1;
  let helpOpen = false;
  let helpOpenedAt = 0;
  let lastFocusBeforeHelp = null;
  let overAnimRaf = 0;

  /* ---------------- live canvas scene & particle physics ---------------- */
  const scene = {
    canvas: null,
    ctx: null,
    w: 640,
    h: 280,
    dpr: 1,
    hasCanvas: false,
    time: 0,
    shake: 0,
    // bobber physics
    bobVisible: false,
    bobX: 0.58,
    bobY: 0,
    bobVy: 0,
    bobAngle: 0,
    bobVa: 0,
    bobBaitColor: '#EE8FA1',
    // parabolic cast flight
    flight: null, // { t, dur, sx, sy, ex, ey, arcH, power, sweet }
    // rod bend (-1 back .. 0 rest .. +1 bent toward water)
    rodBend: 0,
    rodTarget: 0,
    // bite tension (0..1) and nibble scheduler
    tension: 0,
    nextNibbleAt: 0,
    // target fish canvas motion
    fishX: 0.62,
    fishY: 0.72,
    fishDir: -1,
    fishMood: 'swim', // 'swim' | 'circle' | 'leap' | 'flee' | 'idle'
    leapT: 0,
    fleeX: 0,
    // ambient life & effects
    clouds: [
      { x: 0.16, y: 0.14, s: 1.0, spd: 0.006 },
      { x: 0.54, y: 0.11, s: 1.25, spd: 0.0045 },
      { x: 0.84, y: 0.18, s: 0.85, spd: 0.007 },
    ],
    ambientFish: [],
    bubbles: [],
    ripples: [],
    particles: [],
    popups: [],
  };

  function seedAmbientLife() {
    scene.ambientFish = [
      { x: 0.28, y: 0.78, dir: 1, spd: 0.032, size: 0.52, rarity: 'common', phase: 0.2 },
      { x: 0.76, y: 0.84, dir: -1, spd: 0.026, size: 0.68, rarity: 'uncommon', phase: 1.7 },
      { x: 0.48, y: 0.90, dir: 1, spd: 0.018, size: 0.92, rarity: 'rare', phase: 3.1 },
      { x: 0.88, y: 0.68, dir: -1, spd: 0.038, size: 0.44, rarity: 'common', phase: 4.5 },
    ];
    scene.bubbles = [];
    for (let i = 0; i < 12; i++) {
      scene.bubbles.push({
        x: 0.18 + Math.random() * 0.78,
        y: 0.48 + Math.random() * 0.5,
        r: 1.6 + Math.random() * 3.2,
        spd: 0.035 + Math.random() * 0.055,
        wob: Math.random() * Math.PI * 2,
      });
    }
  }
  seedAmbientLife();

  function spawnRipple(nx, ny, maxRx = 48, color = 'rgba(255, 248, 232, 0.72)') {
    scene.ripples.push({ x: nx, y: ny, rx: 6, ry: 2.2, maxRx, alpha: 0.9, color });
  }

  function spawnSplash(nx, ny, count = 16, power = 1, tint = '#E8F7FC') {
    const n = reducedMotion ? Math.min(4, count) : count;
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI * (0.14 + Math.random() * 0.72);
      const spd = (75 + Math.random() * 145) * power;
      scene.particles.push({
        kind: 'drop',
        x: nx * scene.w,
        y: ny * scene.h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20 * power,
        r: 2 + Math.random() * 3.2,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.34,
        color: i % 3 === 0 ? '#FFFDF8' : tint,
      });
    }
  }

  function spawnSparkles(nx, ny, count = 14, color = '#FCE07A') {
    const n = reducedMotion ? Math.min(4, count) : count;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 125;
      scene.particles.push({
        kind: 'star',
        x: nx * scene.w,
        y: ny * scene.h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        r: 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
        color: i % 3 === 0 ? '#FFFDF8' : color,
      });
    }
  }

  function spawnPopup(nx, ny, text, color = '#FFF8EC', stroke = DARK_OUT, scale = 1) {
    scene.popups.push({
      x: nx * scene.w,
      y: ny * scene.h,
      text,
      color,
      stroke,
      scale,
      life: 0,
      maxLife: reducedMotion ? 0.9 : 1.25,
    });
  }

  function addShake(amount) {
    if (!reducedMotion) scene.shake = Math.max(scene.shake, amount);
  }

  /* ---------------- persistent DOM shell ---------------- */
  let els = {};

  function mountShell() {
    $game.innerHTML = `
      <div class="fsh-sr" id="fsh-sr" aria-live="polite" aria-atomic="true"></div>

      <div class="fsh-topbar">
        <span class="fsh-status-pill" id="fsh-phase-pill">
          <span class="fsh-status-dot" aria-hidden="true"></span>
          <span id="fsh-phase-label">Kayl's pier</span>
        </span>
        <div class="fsh-tools">
          <button class="fsh-tool-btn" id="fsh-help-btn" type="button" aria-haspopup="dialog" aria-controls="fsh-help-overlay" title="How to play (H)">
            <span aria-hidden="true">?</span> How to play
          </button>
          <button class="fsh-tool-btn" id="fsh-mute-btn" type="button" aria-pressed="${SFX.isMuted()}" title="Toggle sound (M)">
            <span id="fsh-mute-ico" aria-hidden="true">${SFX.isMuted() ? '🔇' : '🔊'}</span>
            <span id="fsh-mute-txt">${SFX.isMuted() ? 'Muted' : 'Sound'}</span>
          </button>
        </div>
      </div>

      <div class="fsh-hud" role="region" aria-label="Fishing stats">
        <div class="fsh-hud-tile" id="hud-tile-score">
          <span class="fsh-hud-label">Score</span>
          <b class="fsh-hud-val" id="hud-score">0</b>
          <span class="fsh-hud-sub" id="hud-best-sub">Best 0</span>
        </div>
        <div class="fsh-hud-tile" id="hud-tile-streak">
          <span class="fsh-hud-label">Streak</span>
          <b class="fsh-hud-val" id="hud-streak">0×</b>
          <span class="fsh-hud-sub" id="hud-streak-sub">No bonus yet</span>
        </div>
        <div class="fsh-hud-tile" id="hud-tile-lives">
          <span class="fsh-hud-label">Bobbers</span>
          <div class="fsh-bobbers" id="hud-lives" aria-label="3 of 3 bobbers left"></div>
          <span class="fsh-hud-sub" id="hud-lives-sub">3 left</span>
        </div>
        <div class="fsh-hud-tile" id="hud-tile-level">
          <span class="fsh-hud-label">Level</span>
          <b class="fsh-hud-val" id="hud-level">Lv. 1</b>
          <div class="fsh-lvl-pips" id="hud-lvl-pips" aria-hidden="true"></div>
        </div>
        <div class="fsh-hud-tile fsh-hud-tile-kayl" id="hud-tile-today">
          ${(() => {
            const kayl = (typeof CHAR_BY_ID !== 'undefined' && CHAR_BY_ID.kayl) || { id: 'kayl', name: 'Kayl', imgs: ['assets/portraits/kayl-1.jpg'] };
            return (typeof App !== 'undefined' && typeof App.miniPortrait === 'function')
              ? App.miniPortrait(kayl, 'fsh-kayl-face')
              : `<span class="mini-portrait fsh-kayl-face"><img class="portrait-img" src="assets/portraits/kayl-1.jpg" alt="Kayl"></span>`;
          })()}
          <div class="fsh-hud-kayl-body">
            <span class="fsh-hud-label">Kayl today</span>
            <b class="fsh-hud-val" id="hud-today">+0 / 10</b>
            <span class="fsh-hud-sub" id="hud-today-sub">friendship</span>
          </div>
        </div>
        <div class="fsh-hud-tile" id="hud-tile-catch">
          <span class="fsh-hud-label">Best catch</span>
          <b class="fsh-hud-val" id="hud-catch">—</b>
          <span class="fsh-hud-sub" id="hud-catch-sub">none yet</span>
        </div>
      </div>

      <div class="fsh-viewport" id="fsh-viewport" role="img" aria-label="Kayl's fishing pier overlooking the sunset lake">
        <canvas class="fsh-canvas" id="fsh-canvas"></canvas>
        <div class="fsh-fallback" id="fsh-fallback" hidden></div>
        <div class="fsh-streak-banner" id="fsh-streak-banner" hidden></div>
        <div class="fsh-canvas-hint" id="fsh-canvas-hint" hidden></div>
      </div>

      <div class="fsh-deck" id="fsh-deck"></div>

      <div class="fsh-overlay" id="fsh-help-overlay" role="dialog" aria-modal="true" aria-labelledby="fsh-help-title" hidden>
        <div class="fsh-help-box">
          <button class="fsh-close-btn" id="fsh-help-close" type="button" aria-label="Close how to play">✕</button>
          <h2 id="fsh-help-title">How to fish at Kayl's pier</h2>
          <ol class="fsh-help-steps">
            <li><span class="fsh-help-num">1</span><span><b>Read the fish's clue</b> and pick the matching bait tub — ${BAITS.map(b => `<b>${esc(b.name)}</b> (${esc(b.hint)})`).join(', ')}.</span></li>
            <li><span class="fsh-help-num">2</span><span><b>Cast your line</b> by tapping the water, pressing Cast, or hitting Space. Aim for the golden sweet spot on the cast meter for a crisp splash.</span></li>
            <li><span class="fsh-help-num">3</span><span><b>Strike in the gold!</b> Wait for the moving star to enter the gold zone before the fish slips off the hook. Closer to the centre awards a <b>Perfect Strike (+10)</b>.</span></li>
            <li><span class="fsh-help-num">4</span><span><b>Keep your streak alive:</b> streaks add up to +10 bonus points, and every 4 catches raises the level. Wrong bait, missed strikes, or running out of time cost one bobber.</span></li>
          </ol>
          <p class="fsh-subcopy" style="margin-bottom:8px"><b>Rewards:</b> Every fish landed gives <b>+2 friendship with Kayl</b> (up to +10 a day), and 5 catches in a day triggers Kayl's <b>+2% love</b> bonus.</p>
          <div class="fsh-keys-grid" aria-label="Keyboard shortcuts">
            <span class="fsh-key-pill"><kbd>1</kbd>–<kbd>${BAITS.length}</kbd> Pick bait</span>
            <span class="fsh-key-pill"><kbd>Space</kbd> / <kbd>Enter</kbd> Cast, Strike, Next</span>
            <span class="fsh-key-pill"><kbd>M</kbd> Mute</span>
            <span class="fsh-key-pill"><kbd>H</kbd> Help</span>
          </div>
          <div class="fsh-actions is-center" style="margin-top:8px">
            <button class="btn primary fsh-action-btn" id="fsh-help-ok" type="button">Got it, back to the pier</button>
          </div>
        </div>
      </div>
    `;

    els = {
      sr: $game.querySelector('#fsh-sr'),
      phasePill: $game.querySelector('#fsh-phase-pill'),
      phaseLabel: $game.querySelector('#fsh-phase-label'),
      helpBtn: $game.querySelector('#fsh-help-btn'),
      muteBtn: $game.querySelector('#fsh-mute-btn'),
      muteIco: $game.querySelector('#fsh-mute-ico'),
      muteTxt: $game.querySelector('#fsh-mute-txt'),
      tileScore: $game.querySelector('#hud-tile-score'),
      tileStreak: $game.querySelector('#hud-tile-streak'),
      tileLives: $game.querySelector('#hud-tile-lives'),
      tileLevel: $game.querySelector('#hud-tile-level'),
      hudScore: $game.querySelector('#hud-score'),
      hudBestSub: $game.querySelector('#hud-best-sub'),
      hudStreak: $game.querySelector('#hud-streak'),
      hudStreakSub: $game.querySelector('#hud-streak-sub'),
      hudLives: $game.querySelector('#hud-lives'),
      hudLivesSub: $game.querySelector('#hud-lives-sub'),
      hudLevel: $game.querySelector('#hud-level'),
      hudLvlPips: $game.querySelector('#hud-lvl-pips'),
      hudToday: $game.querySelector('#hud-today'),
      hudTodaySub: $game.querySelector('#hud-today-sub'),
      hudCatch: $game.querySelector('#hud-catch'),
      hudCatchSub: $game.querySelector('#hud-catch-sub'),
      viewport: $game.querySelector('#fsh-viewport'),
      canvas: $game.querySelector('#fsh-canvas'),
      fallback: $game.querySelector('#fsh-fallback'),
      streakBanner: $game.querySelector('#fsh-streak-banner'),
      canvasHint: $game.querySelector('#fsh-canvas-hint'),
      deck: $game.querySelector('#fsh-deck'),
      helpOverlay: $game.querySelector('#fsh-help-overlay'),
      helpClose: $game.querySelector('#fsh-help-close'),
      helpOk: $game.querySelector('#fsh-help-ok'),
    };

    // Canvas init with graceful degradation
    scene.canvas = els.canvas;
    try {
      scene.ctx = els.canvas.getContext('2d');
      scene.hasCanvas = !!scene.ctx;
    } catch (e) {
      scene.hasCanvas = false;
    }
    if (!scene.hasCanvas) {
      els.canvas.hidden = true;
      els.fallback.hidden = false;
    } else {
      resizeCanvas();
      if (typeof ResizeObserver === 'function') {
        new ResizeObserver(resizeCanvas).observe(els.viewport);
      } else {
        window.addEventListener('resize', resizeCanvas);
      }
    }

    // Utility controls
    els.muteBtn.addEventListener('click', toggleMuteUI);
    els.helpBtn.addEventListener('click', () => setHelpOpen(true));
    els.helpClose.addEventListener('click', () => setHelpOpen(false));
    els.helpOk.addEventListener('click', () => setHelpOpen(false));
    els.helpOverlay.addEventListener('click', (ev) => {
      if (ev.target === els.helpOverlay) setHelpOpen(false);
    });

    // Direct canvas interaction (cast & strike by tapping/clicking the lake)
    els.viewport.addEventListener('pointerdown', onViewportPointerDown);
    window.addEventListener('pointerup', onGlobalPointerUp);
    window.addEventListener('pointercancel', onGlobalPointerUp);
  }

  function resizeCanvas() {
    if (!scene.hasCanvas || !els.viewport) return;
    const rect = els.viewport.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(160, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    scene.w = w;
    scene.h = h;
    scene.dpr = dpr;
    scene.canvas.width = Math.round(w * dpr);
    scene.canvas.height = Math.round(h * dpr);
  }

  function announce(msg) {
    if (!els.sr) return;
    els.sr.textContent = '';
    requestAnimationFrame(() => { if (els.sr) els.sr.textContent = msg; });
  }

  function toggleMuteUI() {
    const m = SFX.toggleMute();
    els.muteBtn.setAttribute('aria-pressed', String(m));
    els.muteIco.textContent = m ? '🔇' : '🔊';
    els.muteTxt.textContent = m ? 'Muted' : 'Sound';
    announce(m ? 'Sound muted.' : 'Sound enabled.');
  }

  function setHelpOpen(open) {
    const next = !!open;
    if (next === helpOpen) return;
    helpOpen = next;
    els.helpOverlay.hidden = !helpOpen;
    if (helpOpen) {
      helpOpenedAt = performance.now();
      lastFocusBeforeHelp = document.activeElement;
      els.helpClose.focus();
    } else {
      if (helpOpenedAt > 0) {
        const pausedMs = Math.max(0, performance.now() - helpOpenedAt);
        phaseStart += pausedMs;
        phaseGuardUntil += pausedMs;
        if (scene.nextNibbleAt > 0) scene.nextNibbleAt += pausedMs;
        helpOpenedAt = 0;
      }
      if (lastFocusBeforeHelp && typeof lastFocusBeforeHelp.focus === 'function') {
        lastFocusBeforeHelp.focus();
      }
    }
  }

  function popTile(el) {
    if (!el || reducedMotion) return;
    el.classList.remove('is-pop');
    void el.offsetWidth;
    el.classList.add('is-pop');
    setTimeout(() => el.classList.remove('is-pop'), 240);
  }

  function updateHUD() {
    const t = todayStr();
    if (store.day !== t) { store.day = t; store.friendDay = 0; state.earnedToday = 0; }
    const todayEarned = Math.max(state.earnedToday || 0, store.friendDay || 0);
    state.earnedToday = todayEarned;

    els.hudScore.textContent = String(state.score);
    els.hudBestSub.textContent = `Best ${Math.max(store.best || 0, state.score)}`;

    els.hudStreak.textContent = `${state.streak}×`;
    const nextBonus = Math.min(state.streak * 2, 10);
    els.hudStreakSub.textContent = state.streak > 0 ? `+${nextBonus} pts/catch` : 'Build a streak';
    els.tileStreak.classList.toggle('is-hot', state.streak >= 2);

    els.hudLives.innerHTML = [0, 1, 2]
      .map(i => `<span class="fsh-bobber ${i < state.lives ? 'is-on' : ''}" aria-hidden="true"></span>`)
      .join('');
    els.hudLives.setAttribute('aria-label', `${state.lives} of 3 bobbers remaining`);
    els.hudLivesSub.textContent = state.lives === 1 ? 'Last bobber!' : `${state.lives} left`;

    els.hudLevel.textContent = `Lv. ${state.level}`;
    const progInLevel = state.caught % 4;
    els.hudLvlPips.innerHTML = [0, 1, 2, 3]
      .map(i => `<span class="fsh-lvl-pip ${i < progInLevel ? 'is-on' : ''}"></span>`)
      .join('');

    els.hudToday.textContent = `+${todayEarned} / ${FRIEND_DAILY_CAP}`;
    els.hudTodaySub.textContent = todayEarned >= FRIEND_DAILY_CAP ? 'daily cap met!' : 'Kayl friendship';

    const bc = state.bestCatch || store.bestCatch;
    if (bc && bc.name) {
      els.hudCatch.textContent = bc.name;
      els.hudCatchSub.textContent = `+${bc.pts} pts · ${FISHING.rarities[bc.rarity]?.label || bc.rarity}`;
    } else {
      els.hudCatch.textContent = '—';
      els.hudCatchSub.textContent = 'none yet';
    }

    // Streak pill on the canvas corner
    if (state.streak >= 2 && state.phase !== 'idle' && state.phase !== 'over') {
      els.streakBanner.hidden = false;
      els.streakBanner.textContent = `✦ ${state.streak}× Streak (+${nextBonus})`;
    } else {
      els.streakBanner.hidden = true;
    }

    // Status pill
    const labels = {
      idle: ["Kayl's pier · sundown", ''],
      choose: ['Spotted a fish · pick bait', 'is-live'],
      cast: ['Ready to cast · aim power', 'is-live'],
      strike: ['Bite on the line · strike!', 'is-alert'],
      result: [state.last && state.last.ok ? 'Fish landed!' : 'Line snapped loose', state.last && state.last.ok ? 'is-live' : ''],
      over: ['Sundown · catch summary', ''],
    };
    const [lbl, cls] = labels[state.phase] || labels.idle;
    els.phaseLabel.textContent = lbl;
    els.phasePill.className = `fsh-status-pill ${cls}`.trim();
  }

  /* ---------------- canvas drawing helpers ---------------- */
  function drawStar(ctx, x, y, r, color, strokeColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const ax = Math.cos(a) * r;
      const ay = Math.sin(a) * r;
      const bx = Math.cos(a + Math.PI / 4) * (r * 0.28);
      const by = Math.sin(a + Math.PI / 4) * (r * 0.28);
      if (i === 0) ctx.moveTo(ax, ay);
      else ctx.lineTo(ax, ay);
      ctx.lineTo(bx, by);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSilhouetteFish(ctx, x, y, scale, dir, rarity, t, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);
    const wag = Math.sin(t * 4.5 + phase) * 5;
    if (rarity === 'legendary') {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 54);
      glow.addColorStop(0, 'rgba(255, 232, 154, 0.44)');
      glow.addColorStop(0.55, 'rgba(218, 180, 255, 0.22)');
      glow.addColorStop(1, 'rgba(218, 180, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 54, 0, Math.PI * 2);
      ctx.fill();
    } else if (rarity === 'rare') {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(248, 224, 130, 0.36)');
      glow.addColorStop(1, 'rgba(248, 224, 130, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();
    } else if (rarity === 'uncommon') {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
      glow.addColorStop(0, 'rgba(180, 230, 250, 0.24)');
      glow.addColorStop(1, 'rgba(180, 230, 250, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = rarity === 'legendary'
      ? 'rgba(44, 42, 86, 0.48)'
      : rarity === 'rare'
        ? 'rgba(30, 56, 84, 0.44)'
        : rarity === 'uncommon'
          ? 'rgba(22, 54, 76, 0.32)'
          : 'rgba(20, 52, 72, 0.22)';
    // tail
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-36, -11 + wag * 0.6);
    ctx.quadraticCurveTo(-29, wag * 0.3, -36, 11 + wag * 0.6);
    ctx.closePath();
    ctx.fill();
    // body
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, (rarity === 'rare' || rarity === 'legendary') ? 13 : 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCanvasHeart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.45);
    ctx.bezierCurveTo(x - s * 1.15, y - s * 0.35, x - s * 0.55, y - s * 1.15, x, y - s * 0.42);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 1.15, x + s * 1.15, y - s * 0.35, x, y + s * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  function drawCanvasPattern(ctx, f, rx, ry, ox = 0, oy = 0) {
    const pat = f.pattern || 'none';
    if (pat === 'none') return;
    const col = f.patternColor || f.fin;
    ctx.save();
    ctx.translate(ox, oy);

    if (pat === 'stripes') {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.86;
      const bw = Math.max(5, rx * 0.22);
      [-0.46, -0.06, 0.34].forEach(k => ctx.fillRect(k * rx, -ry - 6, bw, ry * 2 + 12));
    } else if (pat === 'bands') {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.84;
      const bw = Math.max(4.5, rx * 0.17);
      [-0.58, -0.22, 0.14, 0.48].forEach(k => {
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(k * rx, -ry - 4, bw, ry * 2 + 8, 3) : ctx.rect(k * rx, -ry - 4, bw, ry * 2 + 8);
        ctx.fill();
      });
    } else if (pat === 'spots') {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.8;
      [[-0.38, -0.28, 4.4], [0.1, 0.28, 3.8], [0.38, -0.32, 3.8], [-0.52, 0.26, 3.2], [0.48, 0.22, 3.0]].forEach(([kx, ky, r]) => {
        ctx.beginPath(); ctx.arc(kx * rx, ky * ry, r, 0, Math.PI * 2); ctx.fill();
      });
    } else if (pat === 'rings') {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.88;
      [[-0.36, -0.25, 4.8], [0.12, 0.28, 4.3], [0.36, -0.28, 4.0], [-0.46, 0.28, 3.6]].forEach(([kx, ky, r]) => {
        ctx.beginPath(); ctx.arc(kx * rx, ky * ry, r, 0, Math.PI * 2); ctx.stroke();
      });
    } else if (pat === 'scales') {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.1;
      ctx.globalAlpha = 0.85;
      const r = Math.max(4.5, Math.min(6.5, ry * 0.34));
      for (let row = -1; row <= 1; row += 2) {
        const y = row * r * 0.72;
        const shift = row > 0 ? r * 0.8 : 0;
        for (let x = -rx * 0.6; x <= rx * 0.55; x += r * 1.65) {
          ctx.beginPath();
          ctx.arc(x + shift, y, r, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.stroke();
        }
      }
    } else if (pat === 'chevrons') {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.88;
      [-0.44, -0.02, 0.38].forEach(k => {
        const cx = k * rx;
        ctx.beginPath();
        ctx.moveTo(cx - rx * 0.14, -ry * 0.75);
        ctx.lineTo(cx + rx * 0.12, 0);
        ctx.lineTo(cx - rx * 0.14, ry * 0.75);
        ctx.stroke();
      });
    } else if (pat === 'hearts') {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.9;
      [[-0.36, -0.2, 5.2], [0.06, -0.34, 4.8], [0.38, -0.08, 4.6], [-0.08, 0.2, 4.8]].forEach(([kx, ky, s]) => {
        drawCanvasHeart(ctx, kx * rx, ky * ry, s);
      });
    } else if (pat === 'stars') {
      ctx.globalAlpha = 0.94;
      [[-0.4, -0.24, 5.2], [0.04, 0.04, 5.8], [0.38, -0.26, 4.4], [-0.18, 0.38, 4.2], [0.32, 0.34, 4.0]].forEach(([kx, ky, r]) => {
        drawStar(ctx, kx * rx, ky * ry, r, col, null);
      });
    }

    ctx.restore();
  }

  function drawDetailedFish(ctx, f, x, y, scale, dir, t, rot = 0, silhouetteMode = false) {
    if (!f) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(dir * scale, scale);

    const wag = Math.sin(t * (silhouetteMode ? 9.5 : 5.2)) * (silhouetteMode ? 7 : 4.5);

    // Rarity halo
    if (!silhouetteMode && f.rarity !== 'common') {
      const auraR = f.rarity === 'legendary' ? 80 : f.rarity === 'rare' ? 68 : 54;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);
      if (f.rarity === 'legendary') {
        g.addColorStop(0, 'rgba(255, 240, 168, 0.62)');
        g.addColorStop(0.48, 'rgba(232, 188, 255, 0.30)');
        g.addColorStop(0.78, 'rgba(162, 224, 255, 0.14)');
        g.addColorStop(1, 'rgba(162, 224, 255, 0)');
      } else if (f.rarity === 'rare') {
        g.addColorStop(0, 'rgba(255, 233, 146, 0.52)');
        g.addColorStop(0.6, 'rgba(243, 194, 77, 0.18)');
        g.addColorStop(1, 'rgba(243, 194, 77, 0)');
      } else {
        g.addColorStop(0, 'rgba(207, 230, 247, 0.38)');
        g.addColorStop(1, 'rgba(207, 230, 247, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    const bodyFill = silhouetteMode ? 'rgba(18, 45, 66, 0.58)' : f.body;
    const finFill = silhouetteMode ? 'rgba(18, 45, 66, 0.52)' : f.fin;
    const bellyFill = silhouetteMode ? 'rgba(30, 66, 92, 0.45)' : f.belly;
    const strokeCol = silhouetteMode ? 'rgba(14, 34, 52, 0.5)' : OUT;

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (f.shape === 'puffer') {
      // tail
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(-48, -16 + wag);
      ctx.quadraticCurveTo(-40, wag * 0.4, -48, 16 + wag);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // dorsal
      ctx.beginPath();
      ctx.moveTo(-4, -27);
      ctx.quadraticCurveTo(4, -40, 14, -25);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // round body
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath();
        ctx.ellipse(0, 17, 27, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCanvasPattern(ctx, f, 26, 24);
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke();
      // fin
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(2, 12);
      ctx.quadraticCurveTo(10, 25, -8, 24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!silhouetteMode) drawFishEye(ctx, 17, -6, 5.5);
    } else if (f.shape === 'minnow') {
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-30, 0);
      ctx.lineTo(-52, -14 + wag);
      ctx.quadraticCurveTo(-43, wag * 0.4, -52, 14 + wag);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, -11);
      ctx.quadraticCurveTo(0, -24, 14, -10);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.ellipse(2, 0, 33, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath();
        ctx.ellipse(2, 8, 28, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCanvasPattern(ctx, f, 30, 14, 2, 0);
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(2, 0, 33, 14, 0, 0, Math.PI * 2); ctx.stroke();
      if (!silhouetteMode) drawFishEye(ctx, 22, -3, 4.6);
    } else if (f.shape === 'eel') {
      const waveA = Math.sin(t * 5.8) * 6;
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-40, 8 + waveA * 0.5);
      ctx.lineTo(-56, -8 + wag);
      ctx.quadraticCurveTo(-48, 8 + wag * 0.5, -56, 22 + wag);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(-40, 8 + waveA * 0.4);
        ctx.bezierCurveTo(-18, -16 - waveA * 0.4, 6, 20 + waveA * 0.5, 24, -4);
        ctx.quadraticCurveTo(36, -12, 42, -2);
      };
      ctx.strokeStyle = strokeCol; ctx.lineWidth = 22; drawPath(); ctx.stroke();
      ctx.strokeStyle = bodyFill; ctx.lineWidth = 17; drawPath(); ctx.stroke();
      if (!silhouetteMode && f.pattern !== 'none') {
        if (f.pattern === 'chevrons') {
          ctx.strokeStyle = f.patternColor;
          ctx.lineWidth = 3.2;
          ctx.globalAlpha = 0.88;
          [[-24, -2 - waveA * 0.15], [0, 6 + waveA * 0.18], [20, -4]].forEach(([cx, cy]) => {
            ctx.beginPath();
            ctx.moveTo(cx - 4, cy - 5);
            ctx.lineTo(cx + 3, cy);
            ctx.lineTo(cx - 4, cy + 5);
            ctx.stroke();
          });
          ctx.globalAlpha = 1;
        } else if (f.pattern === 'spots' || f.pattern === 'rings') {
          ctx.fillStyle = f.patternColor;
          ctx.strokeStyle = f.patternColor;
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = 0.84;
          [[-24, -2], [-2, 6], [20, -4]].forEach(([cx, cy]) => {
            ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2);
            if (f.pattern === 'rings') ctx.stroke(); else ctx.fill();
          });
          ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = f.patternColor;
          ctx.lineWidth = 17;
          ctx.setLineDash([6, 12]);
          ctx.globalAlpha = 0.72;
          drawPath(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
      }
      if (!silhouetteMode) drawFishEye(ctx, 37, -6, 4.4);
    } else if (f.shape === 'ray') {
      // whip tail
      ctx.strokeStyle = strokeCol; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(-12, 18); ctx.quadraticCurveTo(-24, 32 + wag * 0.6, -42, 34 + wag); ctx.stroke();
      ctx.strokeStyle = finFill; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, 18); ctx.quadraticCurveTo(-24, 32 + wag * 0.6, -42, 34 + wag); ctx.stroke();
      // diamond wing body
      const flap = Math.sin(t * 4.2) * 4;
      ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.8;
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(42, -14 + flap, 34, 8 - flap * 0.5);
      ctx.quadraticCurveTo(18, 22, 0, 26);
      ctx.quadraticCurveTo(-18, 22, -34, 8 - flap * 0.5);
      ctx.quadraticCurveTo(-42, -14 + flap, 0, -24);
      ctx.closePath();
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath(); ctx.ellipse(0, 14, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
        drawCanvasPattern(ctx, f, 32, 20);
        ctx.restore();
      }
      ctx.stroke();
      if (!silhouetteMode) {
        drawFishEye(ctx, -10, -4, 4.2);
        drawFishEye(ctx, 10, -4, 4.2);
      }
    } else if (f.shape === 'angelfish') {
      const sway = Math.sin(t * 4.4) * 3.5;
      // forked tail
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(-50, -16 + wag);
      ctx.quadraticCurveTo(-39, wag * 0.3, -50, 16 + wag);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // sweeping dorsal & anal fins
      ctx.beginPath();
      ctx.moveTo(-16, -11);
      ctx.quadraticCurveTo(-2, -44 + sway, 16, -24);
      ctx.quadraticCurveTo(6, -16, 4, -8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, 11);
      ctx.quadraticCurveTo(-2, 44 - sway, 16, 24);
      ctx.quadraticCurveTo(6, 16, 4, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // diamond body
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.quadraticCurveTo(2, -26, 36, 0);
      ctx.quadraticCurveTo(2, 26, -28, 0);
      ctx.closePath();
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath(); ctx.ellipse(4, 15, 28, 11, 0, 0, Math.PI * 2); ctx.fill();
        drawCanvasPattern(ctx, f, 28, 20, 4, 0);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.quadraticCurveTo(2, -26, 36, 0);
      ctx.quadraticCurveTo(2, 26, -28, 0);
      ctx.closePath();
      ctx.stroke();
      // pectoral fin
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(10, 16, -6, 18);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!silhouetteMode) drawFishEye(ctx, 18, -4, 4.8);
    } else if (f.shape === 'betta') {
      const flow = Math.sin(t * 4.8) * 5;
      // extravagant billowing fan tail
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.bezierCurveTo(-40, -32 + flow, -64, -26 + wag, -60, -8 + wag * 0.7);
      ctx.quadraticCurveTo(-52, wag * 0.4, -60, 8 + wag * 0.7);
      ctx.bezierCurveTo(-64, 28 + wag, -40, 34 - flow, -22, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // dorsal curtain fin
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.bezierCurveTo(-12, -34 + flow * 0.5, 16, -34 + flow * 0.4, 22, -12);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // ventral veil fin
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.bezierCurveTo(-10, 34 - flow * 0.5, 18, 34 - flow * 0.4, 24, 11);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // sleek body
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.ellipse(6, 0, 30, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath(); ctx.ellipse(6, 9, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
        drawCanvasPattern(ctx, f, 26, 14, 6, 0);
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(6, 0, 30, 15, 0, 0, Math.PI * 2); ctx.stroke();
      if (!silhouetteMode) drawFishEye(ctx, 24, -4, 4.8);
    } else if (f.shape === 'seahorse') {
      const flutter = Math.sin(t * 10) * 3;
      // fluttery back fin
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.quadraticCurveTo(-28 + flutter, -8, -24 + flutter, 6);
      ctx.quadraticCurveTo(-26 + flutter, 15, -8, 10);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // coronet crest
      ctx.beginPath();
      ctx.moveTo(-6, -24);
      ctx.lineTo(-9, -32);
      ctx.lineTo(-1, -27);
      ctx.lineTo(4, -34);
      ctx.lineTo(9, -25);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // upright S-body + snout + curled tail
      const traceSeahorse = () => {
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.bezierCurveTo(14, -27, 20, -19, 18, -12);
        ctx.lineTo(31, -10);
        ctx.bezierCurveTo(34, -9, 34, -4, 30, -4);
        ctx.lineTo(16, -4);
        ctx.bezierCurveTo(23, 6, 20, 20, 7, 25);
        ctx.bezierCurveTo(1, 28, 0, 35, 7, 35);
        ctx.bezierCurveTo(13, 35, 14, 29, 10, 28);
        ctx.bezierCurveTo(16, 26, 19, 36, 11, 40);
        ctx.bezierCurveTo(-2, 44, -12, 34, -7, 24);
        ctx.bezierCurveTo(-4, 16, -13, 12, -13, 0);
        ctx.bezierCurveTo(-13, -14, -11, -24, 0, -25);
        ctx.closePath();
      };
      ctx.fillStyle = bodyFill;
      traceSeahorse();
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath(); ctx.ellipse(16, 7, 9, 17, 0, 0, Math.PI * 2); ctx.fill();
        drawCanvasPattern(ctx, f, 16, 24, 2, 4);
        ctx.restore();
      }
      traceSeahorse();
      ctx.stroke();
      if (!silhouetteMode) drawFishEye(ctx, 10, -15, 4.4);
    } else if (f.shape === 'jelly') {
      const pulse = Math.sin(t * 3.8) * 2.6;
      // 5 gently waving tentacles
      const tentX = [-20, -10, 0, 10, 20];
      tentX.forEach((tx, idx) => {
        const wv = Math.sin(t * 4.5 + idx * 0.9) * 5;
        ctx.strokeStyle = strokeCol; ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(tx, 6);
        ctx.bezierCurveTo(tx - 4 + wv, 18, tx + 4 - wv, 28, tx + wv * 0.7, 38);
        ctx.stroke();
        ctx.strokeStyle = finFill; ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(tx, 6);
        ctx.bezierCurveTo(tx - 4 + wv, 18, tx + 4 - wv, 28, tx + wv * 0.7, 38);
        ctx.stroke();
      });
      // domed bell with scalloped rim
      ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.8;
      const bw = 32 + pulse;
      const traceBell = () => {
        ctx.beginPath();
        ctx.moveTo(-bw, 4);
        ctx.bezierCurveTo(-bw, -24, -16, -32, 0, -32);
        ctx.bezierCurveTo(16, -32, bw, -24, bw, 4);
        ctx.quadraticCurveTo(bw * 0.75, 11, bw * 0.5, 4);
        ctx.quadraticCurveTo(bw * 0.25, 11, 0, 4);
        ctx.quadraticCurveTo(-bw * 0.25, 11, -bw * 0.5, 4);
        ctx.quadraticCurveTo(-bw * 0.75, 11, -bw, 4);
        ctx.closePath();
      };
      ctx.fillStyle = bodyFill;
      traceBell();
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath(); ctx.ellipse(0, 1, bw * 0.82, 13, 0, 0, Math.PI * 2); ctx.fill();
        drawCanvasPattern(ctx, f, bw * 0.85, 22, 0, -10);
        ctx.restore();
      }
      traceBell();
      ctx.stroke();
      if (!silhouetteMode) {
        drawFishEye(ctx, -10, -8, 4.2);
        drawFishEye(ctx, 10, -8, 4.2);
        ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(0, 2, 4, -2); ctx.stroke();
      }
    } else if (f.shape === 'lantern') {
      const lampBob = Math.sin(t * 4.2) * 3;
      // tail
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-30, 2);
      ctx.lineTo(-54, -16 + wag);
      ctx.quadraticCurveTo(-44, 2 + wag * 0.4, -54, 20 + wag);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // dorsal
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.quadraticCurveTo(0, -34, 14, -18);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // arched angler stalk + glowing orb
      ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(16, -16);
      ctx.bezierCurveTo(26, -38, 46, -36 + lampBob, 48, -16 + lampBob);
      ctx.stroke();
      if (!silhouetteMode) {
        const lGlow = ctx.createRadialGradient(48, -12 + lampBob, 2, 48, -12 + lampBob, 20);
        lGlow.addColorStop(0, 'rgba(255, 248, 196, 0.95)');
        lGlow.addColorStop(0.45, 'rgba(252, 226, 136, 0.52)');
        lGlow.addColorStop(1, 'rgba(252, 226, 136, 0)');
        ctx.fillStyle = lGlow;
        ctx.beginPath(); ctx.arc(48, -12 + lampBob, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFF6C4';
        ctx.beginPath(); ctx.arc(48, -12 + lampBob, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // plump body
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.ellipse(-2, 2, 34, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath(); ctx.ellipse(-2, 15, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
        drawCanvasPattern(ctx, f, 30, 18, -2, 2);
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(-2, 2, 34, 21, 0, 0, Math.PI * 2); ctx.stroke();
      // pectoral fin
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(10, 20, -6, 21);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!silhouetteMode) drawFishEye(ctx, 18, -5, 5.2);
    } else {
      // carp or catfish
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.lineTo(-58, -19 + wag);
      ctx.quadraticCurveTo(-48, wag * 0.4, -58, 19 + wag);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -18);
      ctx.quadraticCurveTo(2, -36, 22, -17);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.ellipse(2, 0, 38, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!silhouetteMode) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = bellyFill;
        ctx.beginPath();
        ctx.ellipse(2, 13, 34, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCanvasPattern(ctx, f, 34, 19, 2, 0);
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(2, 0, 38, 21, 0, 0, Math.PI * 2); ctx.stroke();
      // pectoral fin
      ctx.fillStyle = finFill;
      ctx.beginPath();
      ctx.moveTo(4, 6);
      ctx.quadraticCurveTo(14, 18, -4, 20);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // catfish whiskers
      if (f.shape === 'catfish') {
        ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(35, 4); ctx.quadraticCurveTo(44, 9, 52, 6);
        ctx.moveTo(33, 10); ctx.quadraticCurveTo(41, 18, 49, 19);
        ctx.stroke();
      }
      if (!silhouetteMode) drawFishEye(ctx, 25, -6, 5.2);
    }

    // Rare & legendary orbiting sparkles
    if (!silhouetteMode && f.rarity === 'rare') {
      const spA = t * 1.9;
      drawStar(ctx, Math.cos(spA) * 44, Math.sin(spA) * 26 - 6, 5.5, '#FFF5C0', null);
      drawStar(ctx, Math.cos(spA + 2.6) * 38, Math.sin(spA + 2.6) * 22 + 8, 4.2, '#F7D36A', null);
    } else if (!silhouetteMode && f.rarity === 'legendary') {
      const spA = t * 2.1;
      drawStar(ctx, Math.cos(spA) * 52, Math.sin(spA) * 30 - 6, 6.4, '#FFF6C4', null);
      drawStar(ctx, Math.cos(spA + 1.6) * 46, Math.sin(spA + 1.6) * 26 + 4, 5.2, '#E8C6FF', null);
      drawStar(ctx, Math.cos(spA + 3.2) * 48, Math.sin(spA + 3.2) * 28 - 2, 5.0, '#FCE07A', null);
      drawStar(ctx, Math.cos(spA + 4.7) * 40, Math.sin(spA + 4.7) * 24 + 8, 4.4, '#BDE8FC', null);
    }

    ctx.restore();
  }

  function drawFishEye(ctx, cx, cy, r) {
    ctx.fillStyle = '#FFFDF8';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = OUT;
    ctx.beginPath(); ctx.arc(cx + r * 0.22, cy + r * 0.1, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.beginPath(); ctx.arc(cx - r * 0.08, cy - r * 0.18, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }

  function updatePhysics(dt) {
    const h = scene.h;
    const horizon = h * 0.44;
    const t = scene.time;
    const motion = reducedMotion ? 0.2 : 1;

    // Update ambient clouds, fish, bubbles
    scene.clouds.forEach(c => {
      c.x += c.spd * dt * motion;
      if (c.x > 1.18) c.x = -0.18;
    });
    scene.ambientFish.forEach(af => {
      af.x += af.dir * af.spd * dt * motion;
      if (af.dir > 0 && af.x > 1.14) af.dir = -1;
      if (af.dir < 0 && af.x < 0.12) af.dir = 1;
    });
    scene.bubbles.forEach(b => {
      b.y -= b.spd * dt * motion;
      if (b.y < 0.46) {
        b.y = 1.02;
        b.x = 0.20 + Math.random() * 0.76;
      }
    });

    // Update ripples, particles, popups
    for (let i = scene.ripples.length - 1; i >= 0; i--) {
      const r = scene.ripples[i];
      r.rx += 44 * dt;
      r.ry = r.rx * 0.32;
      r.alpha = Math.max(0, 1 - r.rx / r.maxRx);
      if (r.rx >= r.maxRx) scene.ripples.splice(i, 1);
    }
    for (let i = scene.particles.length - 1; i >= 0; i--) {
      const p = scene.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'drop' ? 390 : 95) * dt;
      if (p.life >= p.maxLife) scene.particles.splice(i, 1);
    }
    for (let i = scene.popups.length - 1; i >= 0; i--) {
      const pop = scene.popups[i];
      pop.life += dt;
      pop.y -= (reducedMotion ? 10 : 34) * dt;
      if (pop.life >= pop.maxLife) scene.popups.splice(i, 1);
    }

    // Screen micro-shake decay
    if (scene.shake > 0) scene.shake = Math.max(0, scene.shake - dt * 26);

    // Rod smooth bend
    scene.rodBend = lerp(scene.rodBend, scene.rodTarget, Math.min(1, dt * 11));

    // Bobber spring physics (when resting in water)
    if (scene.bobVisible && !scene.flight) {
      const waveY = Math.sin(t * 2.8 + scene.bobX * 8) * (reducedMotion ? 1 : 3.2);
      const targetY = horizon + 12 + waveY;
      const k = 42;
      const damp = 5.4;
      scene.bobVy += ((targetY - scene.bobY) * k - scene.bobVy * damp) * dt;
      scene.bobY += scene.bobVy * dt;
      scene.bobVa += ((-scene.bobAngle * 24) - scene.bobVa * 4.5) * dt;
      scene.bobAngle += scene.bobVa * dt;
    }

    // Parabolic cast flight update (always runs, even without canvas)
    if (scene.flight) {
      const fl = scene.flight;
      fl.t += dt;
      const u = clamp(fl.t / fl.dur, 0, 1);
      scene.bobX = lerp(fl.sx, fl.ex, u);
      const baseY = lerp(fl.sy, fl.ey, u);
      const arc = Math.sin(u * Math.PI) * fl.arcH;
      scene.bobY = baseY - arc;
      scene.bobAngle = (1 - u) * 0.55;
      if (u >= 1) {
        const landX = fl.ex;
        const landPwr = fl.power;
        const wasSweet = fl.sweet;
        scene.flight = null;
        scene.bobY = horizon + 14;
        scene.bobVy = 115 + landPwr * 95;
        scene.rodTarget = 0.18;
        spawnSplash(landX, (horizon + 12) / h, wasSweet ? 22 : 14, 0.7 + landPwr * 0.55);
        spawnRipple(landX, (horizon + 12) / h, 52 + landPwr * 28);
        spawnRipple(landX, (horizon + 12) / h, 30 + landPwr * 18);
        if (wasSweet) {
          spawnSparkles(landX, (horizon + 4) / h, 10, '#FCE07A');
          spawnPopup(landX, (horizon - 14) / h, 'Sweet cast!', '#FFE699', DARK_OUT, 0.96);
          SFX.sweetCast();
        }
        SFX.splash(landPwr > 0.65);
        enterStrikePhase();
      }
    }
  }

  function drawScene(dt) {
    if (!scene.hasCanvas) return;
    const ctx = scene.ctx;
    const w = scene.w;
    const h = scene.h;
    const t = scene.time;
    const horizon = h * 0.44;
    const motion = reducedMotion ? 0.2 : 1;

    // Begin frame render
    ctx.save();
    ctx.scale(scene.dpr, scene.dpr);
    if (scene.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * scene.shake, (Math.random() - 0.5) * scene.shake);
    }

    // 1. Sunset sky (warms slightly toward twilight as level climbs)
    const dusk = clamp((state.level - 1) * 0.12, 0, 0.6);
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, dusk > 0.35 ? '#7E8FB3' : '#96B9CC');
    sky.addColorStop(0.55, dusk > 0.35 ? '#D8A1A6' : '#EBC1A8');
    sky.addColorStop(1, '#F9DCAA');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 4);

    // Sun near horizon
    const sunX = w * 0.74;
    const sunY = horizon - 18;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 72);
    sunGlow.addColorStop(0, 'rgba(255, 248, 214, 0.95)');
    sunGlow.addColorStop(0.35, 'rgba(252, 214, 134, 0.45)');
    sunGlow.addColorStop(1, 'rgba(252, 214, 134, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath(); ctx.arc(sunX, sunY, 72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF6D4';
    ctx.beginPath(); ctx.arc(sunX, sunY, 17, 0, Math.PI * 2); ctx.fill();

    // Soft clouds
    scene.clouds.forEach(c => {
      const cx = c.x * w;
      const cy = c.y * h;
      const s = c.s * (w < 420 ? 0.75 : 1);
      ctx.fillStyle = 'rgba(255, 246, 232, 0.72)';
      ctx.beginPath();
      ctx.arc(cx, cy, 14 * s, 0, Math.PI * 2);
      ctx.arc(cx + 15 * s, cy - 4 * s, 16 * s, 0, Math.PI * 2);
      ctx.arc(cx + 31 * s, cy + 1 * s, 12 * s, 0, Math.PI * 2);
      ctx.fill();
    });

    // Distant hills & lighthouse silhouette across the water
    ctx.fillStyle = 'rgba(116, 88, 92, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.quadraticCurveTo(w * 0.22, horizon - 26, w * 0.44, horizon - 8);
    ctx.quadraticCurveTo(w * 0.66, horizon - 28, w * 0.88, horizon - 12);
    ctx.lineTo(w, horizon - 18);
    ctx.lineTo(w, horizon + 2);
    ctx.lineTo(0, horizon + 2);
    ctx.closePath();
    ctx.fill();
    // tiny lighthouse on right headland
    const lhX = w * 0.87;
    ctx.fillStyle = 'rgba(84, 58, 56, 0.52)';
    ctx.fillRect(lhX - 3.5, horizon - 26, 7, 16);
    ctx.beginPath();
    ctx.moveTo(lhX - 5, horizon - 26);
    ctx.lineTo(lhX, horizon - 32);
    ctx.lineTo(lhX + 5, horizon - 26);
    ctx.closePath();
    ctx.fill();
    // warm lighthouse glint
    const lhPulse = 0.45 + 0.35 * Math.sin(t * 2.2);
    ctx.fillStyle = `rgba(255, 242, 186, ${lhPulse})`;
    ctx.beginPath(); ctx.arc(lhX, horizon - 25, 3.2, 0, Math.PI * 2); ctx.fill();

    // 2. Lake water gradient
    const waterGrad = ctx.createLinearGradient(0, horizon, 0, h);
    if (state.phase === 'result' && state.last && state.last.ok) {
      waterGrad.addColorStop(0, '#A5D4D8');
      waterGrad.addColorStop(0.45, '#599BB0');
      waterGrad.addColorStop(1, '#2D5E78');
    } else {
      waterGrad.addColorStop(0, '#8FC2D1');
      waterGrad.addColorStop(0.36, '#4C8FA8');
      waterGrad.addColorStop(1, '#24526C');
    }
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Sun shimmer bands on water
    for (let i = 0; i < 6; i++) {
      const sy = horizon + 6 + i * 12;
      const sw = (48 - i * 6) + Math.sin(t * 2.4 + i) * 7;
      ctx.fillStyle = `rgba(255, 238, 186, ${0.42 - i * 0.055})`;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(sunX - sw / 2, sy, sw, 3.2, 2) : ctx.rect(sunX - sw / 2, sy, sw, 3.2);
      ctx.fill();
    }

    // Soft underwater diagonal light rays
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = '#FFF4D2';
    for (let i = 0; i < 3; i++) {
      const rx = w * (0.36 + i * 0.22) + Math.sin(t * 0.6 + i) * 10;
      ctx.beginPath();
      ctx.moveTo(rx, horizon);
      ctx.lineTo(rx + 36, horizon);
      ctx.lineTo(rx - 22, h);
      ctx.lineTo(rx - 52, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ambient deeper silhouettes (different sizes & rarities)
    scene.ambientFish.forEach(af => {
      const ay = af.y * h + Math.sin(t * 1.4 + af.phase) * 4;
      drawSilhouetteFish(ctx, af.x * w, ay, af.size * (w < 420 ? 0.78 : 0.92), af.dir, af.rarity, t, af.phase);
    });

    // Underwater bubbles
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.45)';
    ctx.lineWidth = 1.4;
    scene.bubbles.forEach(b => {
      const bx = b.x * w + Math.sin(t * 2.2 + b.wob) * 4;
      const by = b.y * h;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 3. Target fish in water
    const activeFish = state.fish || FISH_BY_ID['sunrise-carp'];
    const fishScaleBase = w < 420 ? 0.78 : 0.98;
    const rarityScale = activeFish.rarity === 'legendary'
      ? 1.22
      : activeFish.rarity === 'rare'
        ? 1.14
        : activeFish.rarity === 'uncommon'
          ? 1.03
          : 0.94;
    const fScale = fishScaleBase * rarityScale;

    if (state.phase === 'idle') {
      const fx = w * 0.58 + Math.sin(t * 0.85) * (w * 0.11);
      const fy = horizon + (h - horizon) * 0.54 + Math.sin(t * 1.6) * 7;
      const dir = Math.cos(t * 0.85) >= 0 ? 1 : -1;
      drawDetailedFish(ctx, FISH_BY_ID['sunrise-carp'], fx, fy, fScale, dir, t, Math.sin(t * 1.6) * 0.04, false);
    } else if (state.phase === 'choose' || state.phase === 'cast') {
      const fx = w * 0.58 + Math.sin(t * 1.1) * (w * 0.08);
      const fy = horizon + (h - horizon) * 0.52 + Math.sin(t * 2.1) * 6;
      const dir = Math.cos(t * 1.1) >= 0 ? 1 : -1;
      drawDetailedFish(ctx, activeFish, fx, fy, fScale, dir, t, Math.sin(t * 2.1) * 0.05, false);
    } else if (state.phase === 'strike') {
      // Circling shadow darting below the bobber!
      const orbit = t * (2.6 + state.level * 0.2);
      const fx = scene.bobX * w + Math.cos(orbit) * 34;
      const fy = horizon + 44 + Math.sin(orbit * 1.6) * 14 - scene.tension * 18;
      const dir = -Math.sin(orbit) >= 0 ? 1 : -1;
      drawDetailedFish(ctx, activeFish, fx, fy, fScale * 0.86, dir, t, Math.sin(orbit) * 0.14, true);
    } else if (state.phase === 'result' && state.last) {
      if (state.last.ok) {
        scene.leapT = Math.min(1, scene.leapT + dt * (reducedMotion ? 5 : 1.7));
        const u = scene.leapT;
        const fx = lerp(scene.bobX * w, w * 0.56, Math.min(1, u * 1.3));
        const arc = Math.sin(Math.min(1, u) * Math.PI) * 54;
        const fy = lerp(horizon + 20, horizon - 4, u) - arc + Math.sin(t * 3) * 4;
        const rot = u < 0.85 ? (0.45 - u * 0.9) : Math.sin(t * 3) * 0.05;
        drawDetailedFish(ctx, state.last.fish, fx, fy, fScale * 1.06, 1, t, rot, false);
      } else {
        scene.fleeX += dt * (reducedMotion ? 90 : 210);
        const fx = scene.bobX * w + scene.fleeX;
        const fy = horizon + 48 + Math.sin(t * 9) * 5;
        if (fx < w + 80) {
          drawDetailedFish(ctx, state.last.fish, fx, fy, fScale * 0.85, 1, t, 0.06, true);
        }
      }
    } else if (state.phase === 'over') {
      const hero = (state.bestCatch && FISH_BY_ID[state.bestCatch.id]) || FISH_BY_ID['lullaby-ray'];
      const fx = w * 0.58 + Math.sin(t * 0.7) * 24;
      const fy = horizon + (h - horizon) * 0.52 + Math.sin(t * 1.5) * 6;
      drawDetailedFish(ctx, hero, fx, fy, fScale, Math.cos(t * 0.7) >= 0 ? 1 : -1, t, 0, false);
    }

    // 4. Shimmering surface wave line
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const wy = horizon + Math.sin(x * 0.045 + t * 2.4 * motion) * 2.4;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // Expanding concentric ripples on water
    scene.ripples.forEach(r => {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x * w, r.y * h, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 5. Kayl's wooden pier & swaying lantern (left foreground)
    const pierW = Math.min(136, w * 0.25);
    const pierY = horizon + 6;
    // support pilings
    ctx.fillStyle = '#4A2A18';
    ctx.strokeStyle = DARK_OUT;
    ctx.lineWidth = 2.4;
    [pierW * 0.26, pierW * 0.76].forEach(px => {
      ctx.fillRect(px - 6, pierY + 12, 12, h - pierY);
      ctx.strokeRect(px - 6, pierY + 12, 12, h - pierY);
    });
    // wooden deck planks
    ctx.fillStyle = '#7A4D2E';
    ctx.fillRect(-4, pierY, pierW + 8, 17);
    ctx.strokeRect(-4, pierY, pierW + 8, 17);
    ctx.fillStyle = '#92613D';
    ctx.fillRect(-4, pierY, pierW + 8, 6);
    // mooring post + lantern hook
    const postX = pierW - 14;
    ctx.fillStyle = '#5E3820';
    ctx.fillRect(postX - 7, pierY - 62, 14, 72);
    ctx.strokeRect(postX - 7, pierY - 62, 14, 72);
    // iron hook & swaying lantern
    const sway = Math.sin(t * 1.7 * motion) * 0.09;
    ctx.strokeStyle = DARK_OUT;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(postX + 2, pierY - 56);
    ctx.quadraticCurveTo(postX + 20, pierY - 64, postX + 24, pierY - 48);
    ctx.stroke();
    ctx.save();
    ctx.translate(postX + 24, pierY - 48);
    ctx.rotate(sway);
    const lGlow = ctx.createRadialGradient(0, 12, 2, 0, 12, 34);
    lGlow.addColorStop(0, 'rgba(255, 224, 134, 0.7)');
    lGlow.addColorStop(1, 'rgba(255, 224, 134, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath(); ctx.arc(0, 12, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFE39C';
    ctx.strokeStyle = DARK_OUT;
    ctx.lineWidth = 2;
    ctx.fillRect(-5, 5, 10, 13);
    ctx.strokeRect(-5, 5, 10, 13);
    ctx.fillStyle = '#4A2A18';
    ctx.beginPath(); ctx.moveTo(-7, 5); ctx.lineTo(0, 0); ctx.lineTo(7, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // 6. Dynamic fishing rod & fishing line
    const rodBaseX = pierW * 0.34;
    const rodBaseY = pierY + 2;
    const bend = scene.rodBend;
    const tipX = rodBaseX + Math.min(130, w * 0.22) - bend * 14;
    const tipY = pierY - 76 + bend * 46;
    const ctrlX = lerp(rodBaseX, tipX, 0.55);
    const ctrlY = Math.min(rodBaseY, tipY) - 24 + bend * 10;

    ctx.strokeStyle = DARK_OUT;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rodBaseX, rodBaseY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = '#C98A54';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(rodBaseX, rodBaseY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();

    // Fishing line + bobber
    if (scene.bobVisible) {
      const bx = scene.bobX * w;
      const by = scene.bobY;
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      const slack = scene.flight ? -12 : (1 - scene.tension) * 14;
      ctx.quadraticCurveTo((tipX + bx) * 0.5, (tipY + by) * 0.5 + slack, bx, by - 11);
      ctx.stroke();

      // Bobber body
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(scene.bobAngle);
      // stem
      ctx.strokeStyle = DARK_OUT; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -7); ctx.stroke();
      // white lower half
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      // red/pink top half (tinted lightly toward chosen bait)
      ctx.fillStyle = scene.bobBaitColor || '#E06C8D';
      ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = DARK_OUT; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke();
      // specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.arc(-3.2, -3.6, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 7. Particles (water splashes + gold stars)
    scene.particles.forEach(p => {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'drop') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawStar(ctx, p.x, p.y, p.r, p.color, DARK_OUT);
      }
      ctx.restore();
    });

    // 8. Floating text popups
    scene.popups.forEach(pop => {
      const u = pop.life / pop.maxLife;
      const alpha = u < 0.2 ? u / 0.2 : Math.max(0, 1 - (u - 0.55) / 0.45);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(18 * pop.scale)}px Fraunces, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = pop.stroke;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });

    ctx.restore();
  }

  function updateFallbackArt() {
    if (scene.hasCanvas || !els.fallback) return;
    if (state.phase === 'strike' || state.phase === 'cast') {
      els.fallback.innerHTML = `<div style="width:64px">${bobberSVG()}</div>`;
    } else if (state.phase === 'result' && state.last) {
      els.fallback.innerHTML = state.last.ok ? fishSVG(state.last.fish, 'fb') : `<div style="width:64px">${bobberSVG()}</div>`;
    } else {
      const f = state.fish || FISH_BY_ID['sunrise-carp'];
      els.fallback.innerHTML = fishSVG(f, 'fb');
    }
  }

  /* ---------------- phase deck rendering ---------------- */
  function renderDeck() {
    if (overAnimRaf) { cancelAnimationFrame(overAnimRaf); overAnimRaf = 0; }
    updateHUD();
    updateFallbackArt();

    const ph = state.phase;
    els.viewport.classList.toggle('is-interactive', ph === 'cast' || ph === 'strike');

    if (ph === 'idle') {
      els.canvasHint.hidden = true;
      els.deck.innerHTML = `
        <div class="fsh-note-card">
          <div class="fsh-note-head">
            <h2 class="fsh-note-title">Kayl's pier, before sundown</h2>
            <span class="fsh-pts-pill">${Object.keys(store.caught).length} / ${FISH.length} in creel</span>
          </div>
          <p class="fsh-subcopy">Six bait tubs sit on the dock: <b>Berry Dough</b>, <b>Honey Corn</b>, <b>Glow-worms</b>, <b>Mint Leaf</b>, <b>Pepper Crumb</b>, and <b>Sour Plum</b>. A fish swims up with a clue — choose its favourite bait, cast your line, and strike when the star glides into the gold.</p>
          <ul class="fsh-rules">
            <li>${App.ICON.heart('ico-tiny')}<span>Wrong bait, a missed strike, or dithering costs one bobber. Three bobbers and the fish stop biting.</span></li>
            <li>${App.ICON.diamond('ico-tiny')}<span>Every fish landed earns points and <b>+2 friendship with Kayl</b>, up to +10 a day (5 catches triggers his daily love bonus).</span></li>
            <li>${App.ICON.star('ico-tiny')}<span>Every four catches the fish get quicker and the gold zone gets narrower.</span></li>
          </ul>
          <div class="fsh-actions">
            <button class="btn primary fsh-action-btn" id="btn-start" type="button">Start fishing <kbd>space</kbd></button>
            <button class="btn ghost fsh-action-btn" id="btn-how" type="button">How to play</button>
          </div>
        </div>`;
      els.deck.querySelector('#btn-start').addEventListener('click', startGame);
      els.deck.querySelector('#btn-how').addEventListener('click', () => setHelpOpen(true));
      return;
    }

    if (ph === 'choose') {
      const f = state.fish;
      const isNew = !(store.caught[f.id] > 0);
      els.canvasHint.hidden = true;
      els.deck.innerHTML = `
        <div class="fsh-note-card">
          <div class="fsh-note-head">
            <h2 class="fsh-note-title">
              ${esc(f.name)}
              <span class="fsh-rarity fsh-rarity-${f.rarity}">${FISHING.rarities[f.rarity].label}</span>
              ${isNew ? '<span class="fsh-new-tag">New!</span>' : ''}
            </h2>
            <span class="fsh-pts-pill">Base +${f.pts} pts</span>
          </div>
          <p class="fsh-clue">“${esc(f.clue)}”</p>
          <div class="fsh-timer-row">
            <span id="timer-sec">${fmtSec(chooseMs)}s</span>
          </div>
          <p class="fsh-timer-text" id="timer-text">Choose a bait before it loses interest</p>
          <div class="fsh-meter-bar" role="progressbar" aria-label="Time to choose bait" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" id="timer-bar">
            <div class="fsh-meter-fill" id="timer-fill"></div>
          </div>
          <div class="fsh-bait-row" role="group" aria-label="Choose a bait">
            ${BAITS.map((b, i) => `
              <button class="fsh-bait" type="button" data-bait="${b.id}" style="--c:${b.color};--cd:${b.dark}" aria-label="${esc(b.name)}, ${esc(b.hint)} (key ${i + 1})">
                <span class="fsh-bait-tub" aria-hidden="true"><span class="fsh-bait-dot"></span></span>
                <span class="fsh-bait-name">${esc(b.name)}</span>
                <span class="fsh-bait-hint">${esc(b.hint)}</span>
                <kbd aria-hidden="true">${i + 1}</kbd>
              </button>`).join('')}
          </div>
        </div>`;
      els.deck.querySelectorAll('.fsh-bait').forEach(btn => {
        btn.addEventListener('click', () => chooseBait(btn.dataset.bait));
      });
      return;
    }

    if (ph === 'cast') {
      const bait = BAIT_BY_ID[state.chosen];
      els.canvasHint.hidden = false;
      els.canvasHint.textContent = 'Tap the water or press Space to cast!';
      els.deck.innerHTML = `
        <div class="fsh-note-card">
          <div class="fsh-note-head">
            <h2 class="fsh-note-title">Cast the ${esc(bait.name.toLowerCase())}!</h2>
            <span class="fsh-pts-pill">Right bait!</span>
          </div>
          <p class="fsh-subcopy">Tap <b>Cast line</b>, tap the lake, or press <b>Space</b> (or hold &amp; release) when the needle hits the golden sweet spot.</p>
          <div class="fsh-cast-wrap">
            <div class="fsh-meter-row">
              <span>Cast power</span>
              <span id="cast-pct">50%</span>
            </div>
            <div class="fsh-cast-track" id="cast-track" role="button" tabindex="0" aria-label="Cast power meter — tap or press Space to cast">
              <div class="fsh-cast-sweet" aria-hidden="true"></div>
              <div class="fsh-cast-fill" id="cast-fill"></div>
              <div class="fsh-cast-needle" id="cast-needle"></div>
            </div>
            <div class="fsh-cast-ends"><span>gentle</span><span>sweet cast</span><span>far</span></div>
          </div>
          <div class="fsh-actions">
            <button class="btn primary fsh-action-btn" id="btn-cast" type="button">Cast line <kbd>space</kbd></button>
          </div>
        </div>`;
      const castBtn = els.deck.querySelector('#btn-cast');
      const castTrack = els.deck.querySelector('#cast-track');
      castBtn.addEventListener('pointerdown', onCastControlDown);
      castBtn.addEventListener('click', () => { if (!castHoldActive) releaseCast(); });
      castTrack.addEventListener('pointerdown', onCastControlDown);
      castTrack.addEventListener('keydown', (ev) => {
        if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); releaseCast(); }
      });
      return;
    }

    if (ph === 'strike') {
      const bait = BAIT_BY_ID[state.chosen];
      els.canvasHint.hidden = false;
      els.canvasHint.textContent = 'Tap the water, track, or Space when the star is in the gold!';
      els.deck.innerHTML = `
        <div class="fsh-note-card">
          <div class="fsh-note-head">
            <h2 class="fsh-note-title">Strike!</h2>
          </div>
          <div class="fsh-timer-row">
            <span class="fsh-pts-pill" id="strike-timer">${fmtSec(strikeMs)}s left</span>
          </div>
          <p class="fsh-subcopy">Something is nibbling on the <b>${esc(bait.name.toLowerCase())}</b> — strike when the star enters the gold zone! Closer to the centre bar scores a <b>Perfect Strike (+10)</b>.</p>
          <div class="fsh-tension-wrap">
            <div class="fsh-meter-row">
              <span>Bite tension</span>
              <span id="tension-label">Nibbling…</span>
            </div>
            <div class="fsh-tension-bar" aria-hidden="true">
              <div class="fsh-tension-fill" id="tension-fill"></div>
            </div>
          </div>
          <div class="fsh-strike-track" id="strike-track" role="button" tabindex="0" aria-label="Strike timing track — tap or press Space when the star is in the gold">
            <div class="fsh-strike-zone" id="strike-zone">
              <span class="fsh-strike-bullseye" aria-hidden="true"></span>
            </div>
            <div class="fsh-strike-star" id="strike-star">${App.ICON.starSolid()}</div>
          </div>
          <div class="fsh-strike-ends"><span>too early</span><span>perfect</span><span>too late</span></div>
          <div class="fsh-actions">
            <button class="btn primary fsh-action-btn" id="btn-strike" type="button">Strike! <kbd>space</kbd></button>
          </div>
        </div>`;
      const z = els.deck.querySelector('#strike-zone');
      z.style.left = (6 + (zone.c - zone.w / 2) * 88) + '%';
      z.style.width = (zone.w * 88) + '%';
      els.deck.querySelector('#strike-star').style.left = '6%';
      const sBtn = els.deck.querySelector('#btn-strike');
      const sTrack = els.deck.querySelector('#strike-track');
      sBtn.addEventListener('pointerdown', (ev) => { ev.preventDefault(); strike(); });
      sBtn.addEventListener('click', strike);
      sTrack.addEventListener('pointerdown', (ev) => { ev.preventDefault(); strike(); });
      sTrack.addEventListener('keydown', (ev) => {
        if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); strike(); }
      });
      return;
    }

    if (ph === 'result') {
      const r = state.last;
      els.canvasHint.hidden = true;
      const chips = r.ok ? [
        `<span class="fsh-chip">${esc(r.fish.name)} +${r.fish.pts}</span>`,
        `<span class="fsh-chip ${r.perfect ? 'is-gold' : ''}">${r.perfect ? '★ Perfect strike +10' : 'Good timing +5'}</span>`,
        r.streakBonus ? `<span class="fsh-chip is-pink">Streak +${r.streakBonus}</span>` : '',
        r.leveledUp ? `<span class="fsh-chip is-blue">Level ${state.level}!</span>` : '',
      ].filter(Boolean).join('') : '';

      els.deck.innerHTML = `
        <div class="fsh-note-card">
          <div class="fsh-res-grid">
            <div class="fsh-res-art ${r.ok ? 'is-caught' : ''}">
              ${r.ok ? fishSVG(r.fish, 'res') : bobberSVG()}
            </div>
            <div>
              <div class="fsh-note-head">
                <h2 class="fsh-note-title">
                  ${r.ok ? `Caught! +${r.gained}` : 'It got away'}
                  ${r.ok && r.firstEver ? '<span class="fsh-new-tag">New in creel!</span>' : ''}
                </h2>
                ${r.ok ? `<span class="fsh-rarity fsh-rarity-${r.fish.rarity}">${FISHING.rarities[r.fish.rarity].label}</span>` : ''}
              </div>
              <p class="fsh-clue" style="margin:5px 0 4px">${esc(r.msg)}</p>
              <p class="fsh-subcopy" style="margin-top:2px">${esc(r.detail)}</p>
              ${chips ? `<div class="fsh-breakdown">${chips}</div>` : ''}
              ${r.ok && r.friend ? `<div class="fsh-kayl-reward">${App.ICON.heart('ico-tiny')} +${r.friend} friendship with <a href="character.html?id=kayl">Kayl</a> · ${state.earnedToday} of ${FRIEND_DAILY_CAP} today</div>` : ''}
            </div>
          </div>
          <div class="fsh-actions">
            <button class="btn primary fsh-action-btn" id="btn-next" type="button">${state.lives > 0 ? 'Next cast' : 'See how you did'} <kbd>space</kbd></button>
            <a class="btn ghost fsh-action-btn" href="town.html?place=fisherhouse">Back to the pier</a>
          </div>
        </div>`;
      els.deck.querySelector('#btn-next').addEventListener('click', nextRound);
      return;
    }

    /* phase === 'over' — satisfying end-of-run reveal */
    els.canvasHint.hidden = true;
    const heroFish = (state.bestCatch && FISH_BY_ID[state.bestCatch.id]) || FISH_BY_ID['lullaby-ray'];
    const discovered = Object.keys(store.caught).filter(id => store.caught[id] > 0).length;

    // Group catches from this run for the basket strip
    const runMap = {};
    (state.runCatches || []).forEach(c => {
      runMap[c.id] = (runMap[c.id] || 0) + 1;
    });
    const basketHTML = Object.keys(runMap).map(id => {
      const f = FISH_BY_ID[id];
      if (!f) return '';
      return `<span class="fsh-basket-chip"><span class="fsh-basket-dot" style="background:${f.body}"></span>${esc(f.name)} ×${runMap[id]}</span>`;
    }).join('');

    els.deck.innerHTML = `
      <div class="fsh-note-card fsh-over">
        ${state.newBest && state.score > 0 ? '<div class="fsh-over-badge">✦ New Personal Best ✦</div>' : ''}
        <div class="fsh-over-trophy">${fishSVG(heroFish, 'over')}</div>
        <h2 class="fsh-note-title" style="justify-content:center">The fish stop biting</h2>
        <div class="fsh-over-score" id="fsh-over-score">${reducedMotion ? state.score : 0} pts</div>
        <p class="fsh-over-line">“${esc(overLine())}”</p>
        <div class="fsh-over-stats">
          <div class="fsh-over-stat"><span>All-time best</span><b>${store.best}</b></div>
          <div class="fsh-over-stat"><span>Fish landed</span><b>${state.caught}</b></div>
          <div class="fsh-over-stat"><span>Best streak</span><b>${state.bestStreak}×</b></div>
          <div class="fsh-over-stat"><span>Top catch</span><b>${state.bestCatch ? esc(state.bestCatch.name) : '—'}</b></div>
          <div class="fsh-over-stat"><span>Kayl today</span><b>+${state.earnedToday} / ${FRIEND_DAILY_CAP}</b></div>
          <div class="fsh-over-stat"><span>Creel filled</span><b>${discovered} / ${FISH.length}</b></div>
        </div>
        ${basketHTML ? `<div class="fsh-basket" aria-label="Fish landed this session">${basketHTML}</div>` : ''}
        <div class="fsh-actions is-center">
          <button class="btn primary fsh-action-btn" id="btn-again" type="button">Fish again <kbd>space</kbd></button>
          <a class="btn ghost fsh-action-btn" href="character.html?id=kayl">Go and tell Kayl</a>
          <a class="btn ghost fsh-action-btn" href="town.html?place=fisherhouse">Back to the pier</a>
        </div>
      </div>`;

    els.deck.querySelector('#btn-again').addEventListener('click', startGame);

    // Satisfying score count-up reveal
    if (!reducedMotion && state.score > 0) {
      const scoreEl = els.deck.querySelector('#fsh-over-score');
      const startT = performance.now();
      const dur = Math.min(950, 380 + state.score * 4);
      const tickCount = (now) => {
        const u = clamp((now - startT) / dur, 0, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        if (scoreEl) scoreEl.textContent = `${Math.round(state.score * eased)} pts`;
        if (u < 1) overAnimRaf = requestAnimationFrame(tickCount);
      };
      overAnimRaf = requestAnimationFrame(tickCount);
    }
  }

  function overLine() {
    if (state.caught === 0) return 'not a single fish… Kayl says it is the weather.';
    if (state.newBest && state.score > 0) return 'a new best — Kayl will be telling this one for weeks.';
    if (state.caught >= 6) return "a proper afternoon's catch.";
    return 'not bad for a slow afternoon.';
  }

  /* ---------------- game rules & flow ---------------- */
  function loseLife() {
    state.lives = Math.max(0, state.lives - 1);
    state.streak = 0;
  }

  function pickFish() {
    const prev = state.fish && state.fish.id;
    const weights = Object.entries(FISHING.rarities || {})
      .map(([k, r]) => [k, Number(r && r.weight) || 0])
      .filter(([, w]) => w > 0);
    const totalWeight = weights.reduce((sum, [, w]) => sum + w, 0) || 100;
    for (let i = 0; i < 16; i++) {
      const roll = Math.random() * totalWeight;
      let acc = 0, rar = weights[0] ? weights[0][0] : 'common';
      for (const [k, w] of weights) { acc += w; if (roll < acc) { rar = k; break; } }
      const pool = FISH.filter(f => f.rarity === rar && f.id !== prev);
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    }
    return FISH[0];
  }

  function startGame() {
    if (state.phase !== 'idle' && state.phase !== 'over') return;
    const pill = document.getElementById('game-over-pill');
    if (pill) pill.remove();
    const t = todayStr();
    if (store.day !== t) { store.day = t; store.friendDay = 0; }
    Object.assign(state, {
      score: 0,
      streak: 0,
      bestStreak: 0,
      lives: 3,
      level: 1,
      caught: 0,
      earnedToday: store.friendDay || 0,
      fish: null,
      chosen: null,
      castPower: 0.8,
      sweetCast: false,
      last: null,
      newBest: false,
      bestCatch: null,
      runCatches: [],
    });
    SFX.bait();
    beginRound();
  }

  function beginRound() {
    state.fish = pickFish();
    state.chosen = null;
    state.sweetCast = false;
    castLaunching = false;
    castHoldActive = false;
    zone.c = 0.24 + Math.random() * 0.52;
    zone.w = Math.max(0.17, 0.32 - (state.level - 1) * 0.012);
    speed = Math.min(1.35, 0.62 + (state.level - 1) * 0.09);
    chooseMs = Math.max(7000, 15000 - (state.level - 1) * 700);
    strikeMs = Math.max(3400, 5200 - (state.level - 1) * 250);

    state.phase = 'choose';
    phaseStart = performance.now();
    phaseGuardUntil = phaseStart + 140;
    lastTickSec = -1;

    scene.bobVisible = false;
    scene.flight = null;
    scene.rodTarget = 0;
    scene.tension = 0;
    scene.fishMood = 'swim';
    spawnRipple(0.58, 0.56, 36);

    renderDeck();
    announce(`${state.fish.name}, ${FISHING.rarities[state.fish.rarity].label}. ${state.fish.clue}`);
  }

  function chooseBait(id) {
    if (state.phase !== 'choose' || !BAIT_BY_ID[id]) return;
    const f = state.fish;
    if (id !== f.bait) {
      SFX.miss();
      addShake(6);
      spawnPopup(0.58, 0.44, 'Wrong bait!', '#FFD6D9', DARK_OUT, 1);
      scene.fleeX = 0;
      scene.bobX = 0.54;
      scene.bobVisible = true;
      scene.bobY = scene.h * 0.44 + 14;
      scene.bobBaitColor = BAIT_BY_ID[id].color;
      state.last = {
        ok: false,
        fish: f,
        msg: `The ${f.name.toLowerCase()} sniffs the ${BAIT_BY_ID[id].name.toLowerCase()}, sulks, and swims off.`,
        detail: `It only wanted the ${BAIT_BY_ID[f.bait].name.toLowerCase()}.`,
      };
      loseLife();
      state.phase = 'result';
      phaseGuardUntil = performance.now() + 240;
      renderDeck();
      popTile(els.tileLives);
      announce(`Wrong bait. ${state.last.detail} ${state.lives} bobbers left.`);
      return;
    }

    SFX.bait();
    state.chosen = id;
    state.phase = 'cast';
    castLaunching = false;
    castHoldActive = false;
    castPos = 0.2;
    phaseStart = performance.now();
    phaseGuardUntil = phaseStart + 150;
    scene.rodTarget = -0.45;
    scene.bobBaitColor = BAIT_BY_ID[id].color;
    renderDeck();
    announce(`Right bait! Cast your ${BAIT_BY_ID[id].name} line.`);
  }

  /* ---------------- cast controls (supports both quick tap & hold-release) ---------------- */
  function onCastControlDown(ev) {
    if (state.phase !== 'cast' || castLaunching) return;
    if (performance.now() < phaseGuardUntil) return;
    ev.preventDefault();
    castHoldActive = true;
    castHoldStart = performance.now();
  }

  function onViewportPointerDown(ev) {
    if (helpOpen) return;
    if (state.phase === 'cast' && !castLaunching) {
      onCastControlDown(ev);
    } else if (state.phase === 'strike') {
      ev.preventDefault();
      strike();
    }
  }

  function onGlobalPointerUp() {
    if (!castHoldActive) return;
    castHoldActive = false;
    if (state.phase === 'cast' && !castLaunching) {
      releaseCast();
    }
  }

  function releaseCast() {
    if (state.phase !== 'cast' || castLaunching) return;
    if (performance.now() < phaseGuardUntil) return;
    castLaunching = true;
    castHoldActive = false;

    const power = clamp(castPos, 0.12, 1);
    const sweet = power >= 0.70 && power <= 0.92;
    state.castPower = power;
    state.sweetCast = sweet;

    const castBtn = els.deck.querySelector('#btn-cast');
    if (castBtn) castBtn.disabled = true;

    SFX.cast(power);
    scene.rodTarget = 0.55;
    scene.bobVisible = true;
    const pierW = Math.min(136, scene.w * 0.25);
    const startNx = (pierW * 0.34 + Math.min(130, scene.w * 0.22)) / scene.w;
    const startY = scene.h * 0.44 - 64;
    const endNx = clamp(0.42 + power * 0.40, 0.40, 0.84);
    const endY = scene.h * 0.44 + 12;

    scene.flight = {
      t: 0,
      dur: reducedMotion ? 0.08 : 0.42,
      sx: startNx,
      sy: startY,
      ex: endNx,
      ey: endY,
      arcH: reducedMotion ? 10 : (46 + power * 34),
      power,
      sweet,
    };
  }

  function enterStrikePhase() {
    if (state.phase !== 'cast') return;
    state.phase = 'strike';
    castLaunching = false;
    phaseStart = performance.now();
    phaseGuardUntil = phaseStart + 90;
    lastTickSec = -1;
    markerPos = 0;
    scene.tension = 0.22;
    scene.nextNibbleAt = performance.now() + 340;
    renderDeck();
    announce('Something is nibbling! Strike when the star is in the gold.');
  }

  function miss(msg) {
    const f = state.fish;
    SFX.miss();
    addShake(7);
    scene.rodTarget = -0.2;
    scene.bobVy = -90;
    scene.fleeX = 0;
    spawnRipple(scene.bobX, (scene.h * 0.44 + 12) / scene.h, 46);
    spawnPopup(scene.bobX, 0.36, 'Got away!', '#FFD6D9', DARK_OUT, 1);

    state.last = {
      ok: false,
      fish: f,
      msg,
      detail: `It wanted the ${BAIT_BY_ID[f.bait].name.toLowerCase()}, and the star wanted a steadier hand.`,
    };
    loseLife();
    state.phase = 'result';
    phaseGuardUntil = performance.now() + 240;
    renderDeck();
    popTile(els.tileLives);
    announce(`${msg} ${state.lives} bobbers remaining.`);
  }

  function strike() {
    if (state.phase !== 'strike') return;
    if (performance.now() < phaseGuardUntil) return;
    const f = state.fish;
    const acc = 1 - Math.abs(markerPos - zone.c) / (zone.w / 2);
    if (acc < 0) {
      miss(markerPos < zone.c
        ? 'Too early — you yanked the rod and it darted off.'
        : 'Too late — it slipped off the hook.');
      return;
    }

    const perfect = acc >= 0.55;
    const streakBonus = Math.min(state.streak * 2, 10);
    const gained = f.pts + (perfect ? 10 : 5) + streakBonus;
    const prevLevel = state.level;

    state.score += gained;
    state.streak += 1;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.caught += 1;
    state.level = 1 + Math.floor(state.caught / 4);
    const leveledUp = state.level > prevLevel;

    // Best catch tracking (run & persistent store)
    if (!state.bestCatch || gained > state.bestCatch.pts) {
      state.bestCatch = { id: f.id, name: f.name, pts: gained, rarity: f.rarity };
    }
    if (!store.bestCatch || gained > store.bestCatch.pts) {
      store.bestCatch = { id: f.id, name: f.name, pts: gained, rarity: f.rarity };
    }
    state.runCatches.push({ id: f.id, rarity: f.rarity, gained, perfect });

    const firstEver = !(store.caught[f.id] > 0);
    store.caught[f.id] = (store.caught[f.id] || 0) + 1;

    // Exact Kayl friendship & 5-plays/day hook (unchanged)
    let friend = 0;
    const t = todayStr();
    if (store.day !== t) { store.day = t; store.friendDay = 0; }
    if (store.friendDay < FRIEND_DAILY_CAP) {
      friend = Math.min(FRIEND_PER_CATCH, FRIEND_DAILY_CAP - store.friendDay);
      store.friendDay += friend;
      App.setMeter('kayl', 'friendship', App.getMeter('kayl', 'friendship') + friend);
      App.trackPlay('kayl');
      state.earnedToday = store.friendDay;
    }
    saveStore();
    renderCreel();

    // Juicy audio & canvas celebration
    scene.rodTarget = -0.62;
    scene.bobVisible = false;
    scene.leapT = 0;
    const splashX = scene.bobX || 0.58;
    const waterY = (scene.h * 0.44 + 12) / scene.h;
    spawnSplash(splashX, waterY, perfect ? 28 : 20, perfect ? 1.25 : 0.95);
    spawnRipple(splashX, waterY, 74);
    spawnRipple(splashX, waterY, 44);
    if (perfect || f.rarity === 'rare' || f.rarity === 'legendary') {
      const spCount = f.rarity === 'legendary' ? 32 : f.rarity === 'rare' ? 22 : 14;
      const spColor = f.rarity === 'legendary' ? '#FFE885' : f.rarity === 'rare' ? '#FFE885' : '#FBE098';
      spawnSparkles(splashX, waterY - 0.12, spCount, spColor);
      if (f.rarity === 'legendary') {
        spawnSparkles(splashX, waterY - 0.2, 14, '#E8C6FF');
        spawnPopup(0.5, 0.28, '★ Legendary Catch! ★', '#FFE885', DARK_OUT, 1.2);
      }
    }
    addShake(f.rarity === 'legendary' ? 7.5 : perfect ? 6 : 3.5);
    spawnPopup(splashX, waterY - 0.14, `+${gained}${perfect ? ' ★' : ''}`, perfect ? '#FFE680' : '#FFF8EC', DARK_OUT, perfect ? 1.18 : 1);
    if (state.streak >= 2) {
      spawnPopup(splashX, waterY - 0.28, `${state.streak}× Streak!`, '#F9D3DD', DARK_OUT, 0.9);
    }
    if (leveledUp) {
      spawnPopup(0.5, 0.22, `Level ${state.level}!`, '#CFE6F7', DARK_OUT, 1.15);
    }

    SFX.splash(true);
    if (perfect) SFX.catchPerfect();
    else SFX.catchGood();
    if (f.rarity === 'legendary') SFX.catchLegendary();
    else if (f.rarity === 'rare') SFX.catchRare();
    if (leveledUp) SFX.levelUp();

    state.last = {
      ok: true,
      fish: f,
      gained,
      friend,
      perfect,
      streakBonus,
      firstEver,
      leveledUp,
      msg: perfect ? 'A perfect strike!' : 'Got it!',
      detail: `${f.name} (+${f.pts})${perfect ? ' · perfect strike (+10)' : ' · good timing (+5)'}${streakBonus ? ` · streak (+${streakBonus})` : ''} = ${gained} points.`,
    };
    state.phase = 'result';
    phaseGuardUntil = performance.now() + 240;
    renderDeck();
    popTile(els.tileScore);
    if (state.streak >= 2) popTile(els.tileStreak);
    if (leveledUp) popTile(els.tileLevel);
    announce(`Caught ${f.name} for ${gained} points! ${perfect ? 'Perfect strike! ' : ''}Total score ${state.score}.`);
  }

  function nextRound() {
    if (state.phase !== 'result') return;
    if (performance.now() < phaseGuardUntil) return;
    if (state.lives <= 0) { endGame(); return; }
    beginRound();
  }

  function endGame() {
    if (state.score > store.best) {
      store.best = state.score;
      state.newBest = true;
    }
    saveStore();
    state.phase = 'over';
    scene.bobVisible = false;
    scene.rodTarget = 0;
    SFX.over();
    if (state.newBest && state.score > 0) {
      spawnSparkles(0.54, 0.38, 22, '#FFE885');
    }
    renderDeck();
    renderCreel();
    announce(`Session finished. Final score ${state.score}, ${state.caught} fish landed.`);
  }

  /* ---------------- unified 60fps requestAnimationFrame loop ---------------- */
  function tick(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    scene.time += dt;

    if (!helpOpen) {
      if (state.phase === 'choose') {
        const left = chooseMs - (now - phaseStart);
        const pct = clamp((left / chooseMs) * 100, 0, 100);
        const fill = els.deck.querySelector('#timer-fill');
        const bar = els.deck.querySelector('#timer-bar');
        const sec = els.deck.querySelector('#timer-sec');
        if (fill) {
          fill.style.width = pct + '%';
          fill.classList.toggle('is-urgent', left < 3200);
        }
        if (bar) bar.setAttribute('aria-valuenow', String(Math.round(pct)));
        if (sec) sec.textContent = `${fmtSec(left)}s`;

        // Gentle tick in final 2 seconds
        const wholeSec = Math.ceil(left / 1000);
        if (left > 0 && left <= 2500 && wholeSec !== lastTickSec) {
          lastTickSec = wholeSec;
          SFX.tick();
        }
        if (left <= 0) {
          miss('It got bored waiting and drifted away.');
        }
      } else if (state.phase === 'cast' && !castLaunching) {
        if (castHoldActive && (now - castHoldStart) > 180) {
          // Hold-and-release mode: smoothly sweeps from 0 up and bounces
          castPos = tri(((now - castHoldStart) / 950) * 1.15);
        } else {
          // Auto-oscillating cast power gauge
          castPos = tri(((now - phaseStart) / 1000) * 1.15);
        }
        scene.rodTarget = -0.22 - castPos * 0.55;
        const pct = Math.round(castPos * 100);
        const fill = els.deck.querySelector('#cast-fill');
        const needle = els.deck.querySelector('#cast-needle');
        const lbl = els.deck.querySelector('#cast-pct');
        if (fill) fill.style.width = pct + '%';
        if (needle) needle.style.left = pct + '%';
        if (lbl) lbl.textContent = (castPos >= 0.70 && castPos <= 0.92) ? `${pct}% · Sweet!` : `${pct}%`;
      } else if (state.phase === 'strike') {
        const elapsed = now - phaseStart;
        const left = strikeMs - elapsed;
        const p = tri((elapsed / 1000) * speed);
        markerPos = p;

        // Periodic bobber nibble physics
        if (now >= scene.nextNibbleAt) {
          const urgency = 1 - clamp(left / strikeMs, 0, 1);
          scene.bobVy = 125 + urgency * 95;
          scene.bobVa = (Math.random() - 0.5) * 8;
          scene.rodTarget = 0.42 + urgency * 0.32;
          spawnRipple(scene.bobX, (scene.h * 0.44 + 12) / scene.h, 36 + urgency * 20);
          spawnSplash(scene.bobX, (scene.h * 0.44 + 12) / scene.h, 5, 0.48);
          SFX.nibble();
          scene.nextNibbleAt = now + (480 + Math.random() * 440) * (1 - urgency * 0.35);
        } else {
          scene.rodTarget = lerp(scene.rodTarget, 0.22, dt * 4);
        }

        // Bite tension rises with remaining time & nibble splashes
        const timeRatio = clamp(elapsed / strikeMs, 0, 1);
        const pulse = Math.abs(Math.sin(elapsed / 160)) * 0.16;
        scene.tension = clamp(0.18 + timeRatio * 0.72 + pulse, 0, 1);

        const star = els.deck.querySelector('#strike-star');
        const txt = els.deck.querySelector('#strike-timer');
        const tFill = els.deck.querySelector('#tension-fill');
        const tLbl = els.deck.querySelector('#tension-label');
        const inZone = Math.abs(markerPos - zone.c) <= zone.w / 2;

        if (star) {
          star.style.left = (6 + p * 88) + '%';
          star.classList.toggle('in-zone', inZone);
        }
        if (txt) txt.textContent = `${fmtSec(left)}s left`;
        if (tFill) tFill.style.width = Math.round(scene.tension * 100) + '%';
        if (tLbl) {
          tLbl.textContent = inZone
            ? 'In the gold — strike!'
            : scene.tension > 0.72
              ? 'Pulling hard!'
              : 'Nibbling…';
        }

        if (left <= 0) {
          miss('You hesitated — it slipped off the hook.');
        }
      }
    }

    updatePhysics(dt);
    drawScene(dt);
    raf = requestAnimationFrame(tick);
  }

  /* ---------------- creel collection ---------------- */
  function renderCreel() {
    let discovered = 0;
    $creel.innerHTML = FISH.map((f, i) => {
      const n = store.caught[f.id] || 0;
      if (n > 0) {
        discovered++;
        return `<div class="creel-item is-known is-${f.rarity}">
          <div class="creel-art">${fishSVG(f, 'creel' + i)}</div>
          <b class="creel-name">${esc(f.name)}</b>
          <span class="creel-meta">${FISHING.rarities[f.rarity].label} · caught ×${n}</span>
        </div>`;
      }
      return `<div class="creel-item is-unknown">
        <div class="creel-art silhouette">${fishSVG(f, 'creel' + i)}</div>
        <b class="creel-name">? ? ?</b>
        <span class="creel-meta">${FISHING.rarities[f.rarity].label} · not caught yet</span>
      </div>`;
    }).join('');
    if ($creelCount) $creelCount.textContent = `Discovered: ${discovered} / ${FISH.length}`;
    if ($best) $best.textContent = store.best > 0 ? `Best score: ${store.best}` : 'No score yet';
  }

  /* ---------------- keyboard controls ---------------- */
  document.addEventListener('keydown', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (ev.key === 'Escape' && helpOpen) {
      ev.preventDefault();
      setHelpOpen(false);
      return;
    }
    if (ev.key === 'h' || ev.key === 'H' || ev.key === '?') {
      ev.preventDefault();
      setHelpOpen(!helpOpen);
      return;
    }
    if (ev.key === 'm' || ev.key === 'M') {
      ev.preventDefault();
      toggleMuteUI();
      return;
    }
    if (helpOpen) return;

    if (ev.key >= '1' && ev.key <= '9') {
      const idx = Number(ev.key) - 1;
      if (state.phase === 'choose' && BAITS[idx]) {
        ev.preventDefault();
        chooseBait(BAITS[idx].id);
      }
      return;
    }
    if (ev.key === ' ' || ev.key === 'Enter') {
      if (state.phase === 'cast') { ev.preventDefault(); releaseCast(); }
      else if (state.phase === 'strike') { ev.preventDefault(); strike(); }
      else if (state.phase === 'result') { ev.preventDefault(); nextRound(); }
      else if (state.phase === 'idle' || state.phase === 'over') { ev.preventDefault(); startGame(); }
    }
  });

  /* ---------------- boot + mid-run save & resume ---------------- */
  mountShell();

  const savedRun = App.gameLoad(SAVE_KEY);
  let resumed = false;
  if (
    savedRun &&
    typeof savedRun.score === 'number' &&
    savedRun.lives > 0 &&
    ['choose', 'cast', 'strike', 'result'].includes(savedRun.phase)
  ) {
    Object.assign(state, {
      score: savedRun.score,
      streak: savedRun.streak || 0,
      bestStreak: savedRun.bestStreak || savedRun.streak || 0,
      lives: savedRun.lives,
      level: savedRun.level || 1,
      caught: savedRun.caught || 0,
      earnedToday: Math.max(savedRun.earnedToday || 0, store.friendDay || 0),
      bestCatch: savedRun.bestCatch || null,
      runCatches: Array.isArray(savedRun.runCatches) ? savedRun.runCatches : [],
      fish: null,
      chosen: null,
      last: null,
      newBest: false,
      phase: 'idle',
    });
    resumed = true;
  }

  App.gameTrack(SAVE_KEY, state);
  renderDeck();
  renderCreel();

  if (resumed) {
    beginRound();
    App.gameOver(SAVE_KEY);
  }

  // Start the continuous 60fps canvas & gameplay loop
  raf = requestAnimationFrame(tick);
})();
