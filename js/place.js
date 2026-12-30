/* ============================================================
   A PLACE IN NOWHERE — visit every spot on the town map
   Shows the place's painting (a custom illustration, or a crop
   of the town map around it), its description, everything you
   can do — and, on painted places, a few townsfolk standing in
   the scene with a centered "Look around" circle button.

   Who you meet is a dice roll (kept behind the scenes):
     most likely (FREQUENTS, data.js) → that %
     everyone else                   → 3–10% deterministic per place
     activators are LOCKED until they show up in the Story (STORY_ACTIVATORS, data.js)
     nobody drops by my-house
   ============================================================ */
(() => {
  const wrap = document.getElementById('place-wrap');
  if (!wrap) return;
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const q = new URLSearchParams(location.search);
  const id = q.get('id');
  const s = typeof SPOT_BY_ID !== 'undefined' ? SPOT_BY_ID[id] : null;

  const KIND = {
    home: 'a home', shop: 'a shop', civic: 'a town building', wild: 'out in the wild', landmark: 'a landmark',
  };

  if (!s) {
    document.title = 'Not a place — The Town of Nowhere';
    wrap.innerHTML = `
      <div class="page-head"><h1>Nowhere to visit</h1></div>
      <section class="card stitched pa-info">
        <p class="about">There's no place with that name on the map. Head back and pick a pin.</p>
        <div class="btn-row"><a class="btn primary" href="town.html">Back to the map ${App.ICON.arrow('ico-arrow')}</a></div>
      </section>`;
    return;
  }

  document.title = `${s.name} — The Town of Nowhere`;

  // The art: custom painting(s) or the map painted around this spot
  const ZW = 240; // image width as % of frame width (wider crop shows the neighbours)
  const ZH = ZW * (4 / 3) * (4 / 3); // map is 1536x2048, frame is 4:3 → height % of frame height
  const left = 50 - (s.x / 100) * ZW;
  const top = 50 - (s.y / 100) * ZH;

  const arts = s.arts || (s.art ? [s.art] : []);
  const painted = arts.length > 0;
  const isMyHouse = s.id === 'my-house';   /* two floors: downstairs + upstairs, switched by one button */
  const gameList = s.games || (s.game ? [s.game] : []);

  // Deterministic 3–10% fallback chance for non-regulars at a place
  function fallbackChance(placeId, charId) {
    const str = `${placeId}:${charId}`;
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return 3 + (h % 8);
  }

  // ---- who might be standing in the painting right now ----
  function isStoryLocked(c) {
    // activators are locked out of places until their story appearance unlocks them
    if (!c || c.cat !== 'activators') return false;
    const unlocked = typeof STORY_ACTIVATORS !== 'undefined' && Array.isArray(STORY_ACTIVATORS) ? STORY_ACTIVATORS : [];
    return !unlocked.includes(c.id);
  }
  function candidates() {
    if (s.id === 'my-house') return [];
    const map = new Map();
    const add = (cid, p, why) => {
      const c = typeof CHAR_BY_ID !== 'undefined' ? CHAR_BY_ID[cid] : null;
      if (!c || isStoryLocked(c)) return;
      const cur = map.get(cid);
      if (!cur || p > cur.p) map.set(cid, { c, p, why });
    };
    const regs = (typeof FREQUENTS !== 'undefined' && FREQUENTS[s.id]) ? FREQUENTS[s.id] : [];
    const regWhy = s.id === 'fountain' ? 'in the square' : 'regular';
    regs.forEach(([cid, p]) => add(cid, p, regWhy));
    CHARACTERS.forEach(c => {
      if (map.has(c.id)) return;
      if (isStoryLocked(c)) return;
      map.set(c.id, { c, p: fallbackChance(s.id, c.id), why: 'sometimes' });
    });
    return [...map.values()].sort((a, b) => b.p - a.p);
  }
  const cands = candidates();

  // Subtle height differences, smallest → tallest:
  // (activators — titans, gods, unicorn, dragon cubs — are the tallest of all)
  // cubs/twins < other students < Rosie, Vanessa, Violette, Angel, Wendy
  // < most of the girls < Oliver & Kayl < the men < Nyx < Kaylyn < activators
  const HEIGHT = {
    doey: 0.88, leto: 0.88, otel: 0.88, artemis: 0.88, apollo: 0.88, astra: 0.88,
    chris: 0.905, jason: 0.905,
    linette: 0.93, anika: 0.93, anthony: 0.93, jin: 0.93,
    rosie: 0.955, vanessa: 0.955, violette: 0.955, angel: 0.955, wendy: 0.955,
    barbie: 0.98, maggie: 0.98, talia: 0.98, nina: 0.98, quinn: 0.98, icy: 0.98, iris: 0.98, 'miss-possie': 0.98, 'prof-figg': 0.98, zapada: 0.98,
    oliver: 1.005, kayl: 1.005,
    ken: 1.03, jake: 1.03, blake: 1.03, poe: 1.03, flynn: 1.03, corey: 1.03, sirius: 1.03, orion: 1.03, sebastian: 1.03, remy: 1.03, 'old-man': 1.03,
    nyx: 1.055,
    kaylyn: 1.08,
  };
  // Activators (titans, gods & goddesses, the unicorn and the dragon cubs) are all the tallest —
  // and they keep their FULL BODY in the scene instead of the hip crop.
  const ACTIVATOR_SCALE = 1.10;
  const isActivator = (id) => {
    const c = typeof CHAR_BY_ID !== 'undefined' ? CHAR_BY_ID[id] : null;
    return !!(c && c.cat === 'activators');
  };
  // Height = the person's full body height in the scene (% of the frame).
  // Full-body cutouts use it directly; hip-cropped cutouts only show head→hips
  // (≈55% of the body), so their image height is scaled by HIP to keep everyone
  // in the same proportion — a student's head sits lower than a man's, a
  // full-body activator is the tallest of all.
  const BODY_BASE = 140;
  const HIP = 0.55;
  const FULL_BODY_CAP = 92;   // a whole body has to fit in the painting (plus the name above it)
  const heightOf = (id) => {
    const scale = isActivator(id) ? ACTIVATOR_SCALE : (HEIGHT[id] || 1);
    const body = BODY_BASE * scale;
    return Math.round((isActivator(id) ? Math.min(body, FULL_BODY_CAP) : body * HIP) * 10) / 10;
  };
  const SCHOOL_UNIFORM = ['anika', 'linette'];
  const cutoutOf = (id) => {
    if (s.id === 'school' && SCHOOL_UNIFORM.includes(id)) return `assets/cutouts/${id}-school.webp?v=263`;
    return `assets/cutouts/${id}${isActivator(id) ? '-full' : ''}.webp?v=263`;
  };

  function pickWeighted(list, k) {
    const pool = list.slice(), out = [];
    while (out.length < k && pool.length) {
      const total = pool.reduce((a, x) => a + x.p, 0);
      let r = Math.random() * total, idx = 0;
      for (; idx < pool.length; idx++) { r -= pool[idx].p; if (r <= 0) break; }
      if (idx >= pool.length) idx = pool.length - 1;
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }
  function roll() {
    const passed = cands.filter(x => Math.random() * 100 < x.p);
    const r = Math.random();
    const want = r < 0.70 ? 1 : r < 0.93 ? 2 : 3;   // mostly 1, sometimes 2, rarely 3
    return pickWeighted(passed, want);
  }
  function lineFor(id) {
    const raw = (typeof SAY !== 'undefined' && SAY[id]) || ['Hello!'];
    const arr = Array.isArray(raw) ? raw : [raw];
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function figuresHTML(shown) {
    if (!shown.length) return '';
    return shown.map((x, i) => `
      <figure class="pa-figure" style="--rot:${i % 2 ? 1.2 : -1.2}deg; --drop:5%; --h:${heightOf(x.c.id)}%">
        <span class="pa-name">${esc(x.c.name)}</span>
        <img src="${cutoutOf(x.c.id)}" alt="${esc(x.c.name)}" onerror="this.closest('.pa-figure').style.display='none'">
        <span class="pa-bubble">${esc(lineFor(x.c.id))}</span>
      </figure>`).join('');
  }
  const EMPTY_CROWD_HTML = `<span class="pa-crowd-empty">nobody from town is here right now — look around</span>`;
  function renderCrowd() {
    const box = wrap.querySelector('#pa-crowd');
    if (!box) return;
    const shown = roll();
    box.innerHTML = figuresHTML(shown) || EMPTY_CROWD_HTML;
  }

  const LOOK_ICON = `<svg class="pa-look-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.1" fill="currentColor"/></svg>`;

  const firstFigures = painted ? roll() : [];

  wrap.innerHTML = `
    <div class="page-head">
      <h1>${esc(s.name)}</h1>
      <span class="hand">${esc(KIND[s.kind] || 'a place in Nowhere')}</span>
    </div>

    ${s.desc ? `
    <section class="card stitched pa-intro">
      <p class="pa-desc">${esc(s.desc)}</p>
    </section>` : ''}

    <section class="pa-art card stitched">
      <div class="pa-frame${painted ? ' pa-art-img' : ''}">
        ${painted
          ? `<img class="pa-photo" id="pa-photo" src="${esc(arts[0])}" alt="${esc(s.name)}">
             ${isMyHouse ? '' : `<div class="pa-crowd" id="pa-crowd">${figuresHTML(firstFigures) || EMPTY_CROWD_HTML}</div>`}`
          : `<img src="assets/map.jpg" alt="${esc(s.name)} painted on the town map" style="width:${ZW}%; left:${left}%; top:${top}%;"><span class="pa-pin" aria-hidden="true"></span>`}
      </div>
      ${arts.length > 1 && !isMyHouse ? `<div class="pa-thumbs">${arts.map((a, i) => `<button class="pa-thumb${i === 0 ? ' is-on' : ''}" type="button" data-src="${esc(a)}"><img src="${esc(a)}" alt=""></button>`).join('')}</div>` : ''}
      ${isMyHouse && arts.length > 1 ? `<div class="pa-floor-row"><button class="btn primary" type="button" id="pa-floor-btn">Go upstairs</button></div>` : ''}
      <p class="pa-cap hand">${painted ? (isMyHouse ? `${esc(s.name)} — downstairs` : `${esc(s.name)}, painted for the storybook${arts.length > 1 ? ` (${arts.length} paintings — tap one)` : ''}`) : `${esc(s.name)}, as painted on the map of Nowhere`}</p>
    </section>

    ${painted && !isMyHouse ? `
    <div class="pa-look-wrap">
      <button class="pa-look-btn" type="button" id="pa-look-around" aria-label="Look around to see who else is here">
        ${LOOK_ICON}
        <span class="pa-look-label">Look around</span>
      </button>
    </div>` : ''}

    <section class="card stitched pa-info">
      ${gameList.length ? `<div class="btn-row pa-actions">${gameList.map(g => `<a class="btn primary" href="${g.href}">${App.ICON.fish('ico-arrow')} ${esc(g.label)}</a>`).join('')}</div>` : ''}
      <div class="btn-row">
        <a class="btn ghost" href="town.html?place=${s.id}">Show it on the map</a>
        <a class="btn ghost" href="characters.html">Everyone in town ${App.ICON.arrow('ico-arrow')}</a>
      </div>
    </section>`;

  wrap.querySelectorAll('.pa-thumb').forEach(b => b.addEventListener('click', () => {
    const img = wrap.querySelector('#pa-photo');
    if (img) img.src = b.dataset.src;
    wrap.querySelectorAll('.pa-thumb').forEach(x => x.classList.toggle('is-on', x === b));
  }));
  const floorBtn = wrap.querySelector('#pa-floor-btn');
  if (floorBtn) {
    let upstairs = false;
    floorBtn.addEventListener('click', () => {
      upstairs = !upstairs;
      const img = wrap.querySelector('#pa-photo');
      if (img) {
        img.src = arts[upstairs ? 1 : 0];
        img.alt = `${s.name} — ${upstairs ? 'upstairs' : 'downstairs'}`;
      }
      floorBtn.textContent = upstairs ? 'Go downstairs' : 'Go upstairs';
      const cap = wrap.querySelector('.pa-cap');
      if (cap) cap.textContent = `${s.name} — ${upstairs ? 'upstairs' : 'downstairs'}`;
    });
  }
  const lookBtn = wrap.querySelector('#pa-look-around');
  if (lookBtn) {
    lookBtn.addEventListener('click', () => {
      renderCrowd();
      lookBtn.classList.remove('is-pop');
      void lookBtn.offsetWidth;
      lookBtn.classList.add('is-pop');
    });
  }
})();
