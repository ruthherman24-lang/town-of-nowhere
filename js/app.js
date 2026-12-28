/* ============================================================
   THE TOWN OF NOWHERE — shared site logic
   No framework, no build step. Every page calls App.init().
   ============================================================ */

const ZODIAC = {
  Aries:'♈', Taurus:'♉', Gemini:'♊', Cancer:'♋', Leo:'♌', Virgo:'♍',
  Libra:'♎', Scorpio:'♏', Sagittarius:'♐', Capricorn:'♑', Aquarius:'♒', Pisces:'♓',
};

const App = (() => {
  /* ---------------- tiny helpers ---------------- */
  const IMG_V = '147'; /* cache-buster for portraits, cutouts, rooms */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const params = new URLSearchParams(location.search);

  /* ---------------- local players: one save per person on this device ---------------- */
  const PROFILES_KEY = 'town-profiles-v1';
  const PROFILE_CUR = 'town-profile-current';
  const raw = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, rem: Storage.prototype.removeItem, key: Storage.prototype.key };
  let PREFIX = '';
  (function bootPlayers() {
    let list = null;
    try { list = JSON.parse(raw.get.call(localStorage, PROFILES_KEY) || 'null'); } catch (e) { list = null; }
    if (!list || !list.length) {
      list = [{ id: 'p1', name: 'you' }];
      const old = [];
      for (let i = 0; i < localStorage.length; i++) { const k = raw.key.call(localStorage, i); if (k && k.indexOf('town-profile') !== 0) old.push(k); }
      old.forEach(k => { try { raw.set.call(localStorage, 'p1:' + k, raw.get.call(localStorage, k)); raw.rem.call(localStorage, k); } catch (e) {} });
      raw.set.call(localStorage, PROFILES_KEY, JSON.stringify(list));
      raw.set.call(localStorage, PROFILE_CUR, 'p1');
    }
    let cur = raw.get.call(localStorage, PROFILE_CUR);
    if (!list.some(p => p.id === cur)) { cur = list[0].id; raw.set.call(localStorage, PROFILE_CUR, cur); }
    PREFIX = cur + ':';
    const fix = (key) => (String(key).indexOf('town-profile') === 0 ? String(key) : PREFIX + key);
    Storage.prototype.getItem = function (key) { return raw.get.call(this, fix(key)); };
    Storage.prototype.setItem = function (key, val) { return raw.set.call(this, fix(key), val); };
    Storage.prototype.removeItem = function (key) { return raw.rem.call(this, fix(key)); };
  })();
  const profileList = () => { try { return JSON.parse(raw.get.call(localStorage, PROFILES_KEY) || '[]') || []; } catch (e) { return []; } };
  const profileSaveList = (l) => raw.set.call(localStorage, PROFILES_KEY, JSON.stringify(l));
  function profileCurrent() { const cur = raw.get.call(localStorage, PROFILE_CUR); return profileList().find(p => p.id === cur) || profileList()[0] || { id: 'p1', name: 'you' }; }
  function profileAdd(name) { const l = profileList(); const id = 'p' + Date.now().toString(36); l.push({ id, name: String(name || '').trim().slice(0, 24) || 'player' }); profileSaveList(l); return id; }
  function profileSwitch(id) { raw.set.call(localStorage, PROFILE_CUR, id); location.reload(); }
  function profileRemove(id) {
    const l = profileList(); if (l.length <= 1) return;
    const pre = id + ':', kill = [];
    for (let i = 0; i < localStorage.length; i++) { const k = raw.key.call(localStorage, i); if (k && k.indexOf(pre) === 0) kill.push(k); }
    kill.forEach(k => raw.rem.call(localStorage, k));
    const rest = l.filter(p => p.id !== id); profileSaveList(rest);
    if (raw.get.call(localStorage, PROFILE_CUR) === id) raw.set.call(localStorage, PROFILE_CUR, rest[0].id);
    location.reload();
  }
  function openPlayersModal() {
    const list = profileList(), cur = profileCurrent();
    openModal(`
      <div class="players-card">
      <button class="modal-close" type="button" aria-label="Close">✕</button>
      <h2 class="section-title" id="modal-title">Who is playing?</h2>
      <p class="about">Everyone on this device gets their own save — meters, purse, face, unlocked rooms and game progress. Switching keeps every player's progress.</p>
      <div class="pl-list">
        ${list.map(p => `<div class="pl-row${p.id === cur.id ? ' is-on' : ''}">
          <span class="pl-name">${esc(p.name)}</span>
          ${p.id === cur.id ? '<span class="pill">playing now</span>' : `<button class="btn primary pl-switch" type="button" data-id="${p.id}">play as ${esc(p.name)}</button>`}
          ${list.length > 1 ? `<button class="btn ghost pl-remove" type="button" data-id="${p.id}" title="delete this player and their save">remove</button>` : ''}
        </div>`).join('')}
      </div>
      <div class="pl-new">
        <input class="pl-input" id="pl-new-name" maxlength="24" placeholder="name of a new player" aria-label="New player name">
        <button class="btn primary" id="pl-add" type="button">Add player</button>
      </div>
      <p class="bq-meta">Adding a player switches straight to them — the page reloads once and their save starts empty.</p>
      </div>`);
    document.querySelectorAll('.pl-switch').forEach(b => b.addEventListener('click', () => profileSwitch(b.dataset.id)));
    document.querySelectorAll('.pl-remove').forEach(b => b.addEventListener('click', () => { if (confirm('Delete this player and everything they saved?')) profileRemove(b.dataset.id); }));
    const add = () => { const inp = document.getElementById('pl-new-name'); const v = inp ? inp.value : ''; if (!v.trim()) { inp && inp.focus(); return; } profileSwitch(profileAdd(v)); };
    document.getElementById('pl-add').addEventListener('click', add);
    document.getElementById('pl-new-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  }

  /* ---------------- saved game progress (any minigame can pick up where it stopped) ---------------- */
  const GAME_PREFIX = 'town-game-v1:';
  function gameSave(key, state) { try { localStorage.setItem(GAME_PREFIX + key, JSON.stringify(state)); } catch (e) {} }
  function gameLoad(key) { try { const s = localStorage.getItem(GAME_PREFIX + key); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function gameClear(key) { try { localStorage.removeItem(GAME_PREFIX + key); } catch (e) {} }
  function gameTrack(key, state) {
    let last = '';
    try { last = JSON.stringify(state); gameSave(key, state); } catch (e) { return; }
    setInterval(() => { let j; try { j = JSON.stringify(state); } catch (e) { return; } if (j !== last) { last = j; gameSave(key, state); } }, 350);
  }
  function gameOver(key) { /* a small "start this game over" pill while a resumed game is on screen */
    if (document.getElementById('game-over-pill')) return;
    const b = document.createElement('button');
    b.id = 'game-over-pill'; b.type = 'button'; b.className = 'game-over-pill';
    b.textContent = '↺ start this game over';
    b.title = 'Throw away the saved progress of this game and begin again';
    b.addEventListener('click', () => { gameClear(key); location.reload(); });
    document.body.appendChild(b);
  }

  /* ---------------- storage (meters) ---------------- */
  const KEY = 'town-of-nowhere-meters-v1';
  let memStore = null;
  function readStore() {
    if (memStore) return memStore;
    try {
      memStore = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    } catch (e) { memStore = {}; }
    return memStore;
  }
  function writeStore(s) {
    memStore = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* file:// or private mode */ }
  }
  function getMeter(id, key) {
    const s = readStore()[id];
    return s && typeof s[key] === 'number' ? s[key] : 0;
  }
  function setMeter(id, key, value) {
    const s = readStore();
    s[id] = s[id] || {};
    // pets only go to 50 both ways
    const isPet = (typeof PETS !== 'undefined') && PETS.some(p => p.id === id);
    const lim = isPet ? 50 : 100;
    s[id][key] = clamp(Math.round(value), -lim, lim);
    writeStore(s);
    if (s[id][key] === 0) { delete s[id][key]; }
    document.dispatchEvent(new CustomEvent('nowhere:meters', { detail: { id, key, value: s[id][key] || 0 } }));
  }
  const HATE_DECAY_KEY = 'town-of-nowhere-hate-decay-v1';
  const HATE_DECAY_USED_KEY = 'town-of-nowhere-hate-decay-used-v1';
  function hateDecayUntil(id) {
    try { const m = JSON.parse(localStorage.getItem(HATE_DECAY_KEY) || '{}') || {}; return m[id] || 0; } catch (e) { return 0; }
  }
  function applyHateDecay() {
    try {
      const m = JSON.parse(localStorage.getItem(HATE_DECAY_KEY) || '{}') || {};
      let changed = false;
      Object.keys(m).forEach(id => {
        if (Date.now() >= m[id]) { delete m[id]; changed = true; setMeter(id, 'hate', 0); localStorage.setItem(HATE_DECAY_USED_KEY, '1'); }
      });
      if (changed) localStorage.setItem(HATE_DECAY_KEY, JSON.stringify(m));
    } catch (e) {}
  }
  /* ---------------- your face: saved in My Apartment, shown as your profile ---------------- */
  const FACE_KEY = 'town-of-nowhere-face-v2';
  const LEGACY_FACE_KEY = 'town-of-nowhere-face-v1';
  function getFace() {
    let raw = localStorage.getItem(FACE_KEY);
    if (!raw) {
      // Migrate saved face from before the 6 new faces were inserted at 2–7:
      // old 1 stays 1, old 2–60 shift down to 8–66.
      const oldV = parseInt(localStorage.getItem(LEGACY_FACE_KEY) || '', 10);
      if (oldV >= 1 && oldV <= 60) {
        const mapped = oldV === 1 ? 1 : oldV + 6;
        localStorage.setItem(FACE_KEY, String(mapped));
        return mapped;
      }
      return null;
    }
    const v = parseInt(raw, 10);
    return (v >= 1 && v <= FACES.length) ? v : null;
  }
  function faceSrc(n) { const f = FACES[(n || 1) - 1]; return (typeof f === 'string' ? f : f.src) + '?v=' + IMG_V; }
  function getFaceGender() {
    if (typeof FACES === 'undefined' || !Array.isArray(FACES) || typeof getFace !== 'function') return null;
    let n = null;
    try { n = getFace(); } catch (e) { return null; }
    if (!n) return null;
    const f = FACES[n - 1];
    return (f && (f.who === 'girl' || f.who === 'boy')) ? f.who : null;
  }
  function youPronouns() {
    if (getFaceGender() === 'boy') {
      return { subject: 'he', object: 'him', possessive: 'his', possessivePronoun: 'his', s: 's', girl: 'boy', grandson: 'grandson' };
    }
    return { subject: 'she', object: 'her', possessive: 'her', possessivePronoun: 'hers', s: 's', girl: 'girl', grandson: 'granddaughter' };
  }

  /* ---------------- playing a game 5 times in a day = +2 love ---------------- */
  const PLAYS_KEY = 'town-of-nowhere-gameplays-v1';
  const dayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  let toastTimer = null;
  function toast(msg) {
    let el = document.getElementById('app-toast');
    if (!el) { el = document.createElement('div'); el.id = 'app-toast'; el.className = 'app-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 5000);
  }
  function trackPlay(id) {
    if (!id || typeof CHAR_BY_ID === 'undefined' || !CHAR_BY_ID[id]) return null;
    const c = CHAR_BY_ID[id];
    let store = {};
    try { store = JSON.parse(localStorage.getItem(PLAYS_KEY) || '{}') || {}; } catch (e) { store = {}; }
    if (store.day !== dayStr()) store = { day: dayStr(), counts: {}, awarded: {} };
    store.counts = store.counts || {}; store.awarded = store.awarded || {};
    store.counts[id] = (store.counts[id] || 0) + 1;
    const canLove = meterKeys(c).includes('love');
    let awarded = false;
    if (store.counts[id] >= 5 && !store.awarded[id] && canLove) {
      store.awarded[id] = true;
      setMeter(id, 'love', getMeter(id, 'love') + 2);
      awarded = true;
      toast(`${esc(c.name)}’s game played 5 times today — <b>+2% love</b> with ${esc(c.name)}!`);
    }
    localStorage.setItem(PLAYS_KEY, JSON.stringify(store));
    return { count: store.counts[id], awarded, canLove };
  }

  function resetMeters(id) {
    const s = readStore();
    if (id) delete s[id];
    else { memStore = {}; writeStore({}); relMem = {}; try { localStorage.removeItem(RKEY); } catch (e) {} }
    if (!id) document.dispatchEvent(new CustomEvent('nowhere:relations', { detail: {} }));
    document.dispatchEvent(new CustomEvent('nowhere:meters', { detail: {} }));
  }
  /* ---------------- storage (relationships) ---------------- */
  const RKEY = 'town-of-nowhere-relationships-v1';
  const MAX_PARTNERS = 2;
  let relMem = null;
  function readRel() {
    if (relMem) return relMem;
    try { relMem = JSON.parse(localStorage.getItem(RKEY) || '{}') || {}; } catch (e) { relMem = {}; }
    return relMem;
  }
  function writeRel(r) {
    relMem = r;
    try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch (e) { /* ignore */ }
    document.dispatchEvent(new CustomEvent('nowhere:relations', { detail: {} }));
  }
  const relOf = (id) => readRel()[id] || null;
  const isDating = (id) => readRel()[id] === 'dating';
  const partnerIds = () => Object.keys(readRel()).filter(id => readRel()[id] === 'dating');
  function setRel(id, state) {
    const r = readRel();
    if (state) r[id] = state; else delete r[id];
    writeRel(r);
  }
  function unlockedCount() {
    return CHARACTERS.filter(c => c.room && getMeter(c.id, 'friendship') > 50).length;
  }
  function isUnlocked(c) { return !!c.room && getMeter(c.id, 'friendship') > 50; }

  /* ---------------- icons ---------------- */
  const ICON = {
    star: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6c1 6.5 3.4 8.9 10.4 10.4C15.4 13.5 13 15.9 12 22.4 11 15.9 8.6 13.5 1.6 12 8.6 10.5 11 8.1 12 1.6Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
    starSolid: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.2c1 6.9 3.5 9.4 10.8 10.8C15.5 13.4 13 15.9 12 22.8 11 15.9 8.5 13.4 1.2 12 8.5 10.6 11 8.1 12 1.2Z" fill="#F3C24D" stroke="#7A2E24" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
    heart: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21S3 15.2 3 8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.8C21 15.2 12 21 12 21Z" fill="currentColor"/></svg>`,
    cloud: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 18h11a4 4 0 0 0 .4-8 6 6 0 0 0-11.3-1.2A4.6 4.6 0 0 0 6.5 18Z" fill="currentColor"/></svg>`,
    diamond: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 21 9l-9 12.5L3 9Z" fill="currentColor"/></svg>`,
    paw: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="5.4" cy="10.6" rx="2.2" ry="2.9" fill="currentColor"/><ellipse cx="9.9" cy="6.6" rx="2.2" ry="3.1" fill="currentColor"/><ellipse cx="14.6" cy="6.6" rx="2.2" ry="3.1" fill="currentColor"/><ellipse cx="18.6" cy="10.6" rx="2.2" ry="2.9" fill="currentColor"/><path d="M12 12.4c3.1 0 6.5 2.6 6.5 5.3 0 1.9-1.7 3-4 2.6-1.5-.3-2.5-.3-5 0-2.3.4-4-.7-4-2.6 0-2.7 3.4-5.3 6.5-5.3Z" fill="currentColor"/></svg>`,
    people: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4" fill="currentColor"/><path d="M2.5 19.5c0-3.6 2.9-5.8 6.5-5.8s6.5 2.2 6.5 5.8v.8h-13z" fill="currentColor"/><circle cx="16.6" cy="9.4" r="2.8" fill="currentColor"/><path d="M15.3 13.9c3.4-.4 6.2 1.7 6.2 5v1.4h-4.3v-.8c0-1.7-.7-3.2-2-4.5.1-.4.1-.8.1-1.1z" fill="currentColor"/></svg>`,
    bunny: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="8.4" cy="5.4" rx="2.2" ry="4.4" transform="rotate(-10 8.4 5.4)" fill="currentColor"/><ellipse cx="15.6" cy="5.4" rx="2.2" ry="4.4" transform="rotate(10 15.6 5.4)" fill="currentColor"/><ellipse cx="12" cy="15.2" rx="6.6" ry="6" fill="currentColor"/><circle cx="9.7" cy="13.7" r="1.15" fill="#FFF9EF"/><circle cx="14.3" cy="13.7" r="1.15" fill="#FFF9EF"/><path d="M12 15.4l-1.25 1.5h2.5z" fill="#FFF9EF"/></svg>`,
    bunnySil: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="8.3" cy="7.1" rx="2.35" ry="5.35" transform="rotate(-16 8.3 7.1)" fill="currentColor"/><ellipse cx="15.7" cy="7.1" rx="2.35" ry="5.35" transform="rotate(16 15.7 7.1)" fill="currentColor"/><ellipse cx="12" cy="16.2" rx="6.3" ry="5.1" fill="currentColor"/></svg>`,
    lock: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="3" fill="currentColor"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>`,
    arrow: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    fish: (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 12c0 3-2.7 5-5.8 5-3.4 0-6-2.2-6-5s2.6-5 6-5c3.1 0 5.8 2 5.8 5Z" fill="currentColor"/><path d="M14.2 12 21.5 8v8L14.2 12Z" fill="currentColor"/><circle cx="6.4" cy="10.6" r="1.1" fill="#FFF9EF"/></svg>`,
  };

  /* ---------------- soul wisp (star + ribbons, in the soul colours) ---------------- */
  function lighten(hex, amt = 0.55) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.round(c + (255 - c) * amt).toString(16).padStart(2, '0');
    return `#${f(r)}${f(g)}${f(b)}`;
  }

  /* ---------------- soul helpers ---------------- */
  function soulHexes(c) { return (c.soul || []).map(s => s[1]).filter(h => h && h !== 'rainbow'); }
  function isRainbow(c) { return (c.soul || []).some(s => s[1] === 'rainbow'); }
  function soulMain(c) { const h = soulHexes(c); return h[0] || '#E4DACB'; }
  function soulSpark(c) { const h = soulHexes(c); return h[1] || (h[0] ? lighten(h[0], .55) : (isRainbow(c) ? '#7FB3D9' : '#EFE6D8')); }

  function shade(hex, amt = 0.35) {
    if (!hex || hex === 'rainbow' || hex[0] !== '#') return '#5A4A44';
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const t = [46, 30, 26];
    const f = (c, i) => Math.round(c + (t[i] - c) * amt).toString(16).padStart(2, '0');
    return `#${f(r, 0)}${f(g, 1)}${f(b, 2)}`;
  }

  /* ---------------- the profile card wears the character's soul colour ---------------- */
  function mixHex(a, b, t) {
    if (!a || a[0] !== '#' || !b || b[0] !== '#') return a || b;
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (sh) => {
      const ca = (pa >> sh) & 255, cb = (pb >> sh) & 255;
      return Math.round(ca + (cb - ca) * t).toString(16).padStart(2, '0');
    };
    return `#${ch(16)}${ch(8)}${ch(0)}`;
  }
  function hexLum(hex) {
    if (!hex || hex[0] !== '#') return 1;
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  }
  function contrast(a, b) { const la = hexLum(a), lb = hexLum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
  function darkenTo(hex, target) {
    let out = hex;
    for (let k = 1; k <= 20; k++) { out = mixHex(hex, '#160D12', k / 20); if (hexLum(out) <= target) break; }
    return out;
  }
  function soulTheme(c) {
    const CREAM = '#FFFDF8';
    const DARK_INK = '#33201A', LIGHT_INK = '#FFF9EF';
    const rainbow = isRainbow(c);
    const hexes = soulHexes(c);
    const base = (!rainbow && hexes[0] && hexes[0][0] === '#') ? hexes[0] : null;
    if (!base) {
      return { vars: `--pw-bg1:#FFF7E8;--pw-bg2:#FFEDDF;--pw-ink:${DARK_INK};--pw-sub:#6B4A3E;--pw-tile:rgba(255,255,255,.62);--pw-line:#7A2E24;`, rainbow };
    }
    const L0 = hexLum(base);
    const light1 = mixHex(base, CREAM, 0.34), light2 = mixHex(base, CREAM, 0.56);
    const lightOk = L0 >= 0.12 && contrast(DARK_INK, light2) >= 5;
    if (lightOk) {
      return { vars: `--pw-bg1:${light1};--pw-bg2:${light2};--pw-ink:${DARK_INK};--pw-sub:${mixHex(base, '#2A1A14', 0.78)};--pw-tile:rgba(255,255,255,.58);--pw-tileline:${mixHex(base, '#7A2E24', 0.42)};--pw-line:${mixHex(base, '#7A2E24', 0.55)};`, rainbow };
    }
    /* a very dark soul -> a deep card with light text, dark enough to keep it readable */
    const bg1 = hexLum(base) <= 0.16 ? base : darkenTo(base, 0.12);
    let t = 0.16;
    while (t > 0 && contrast(LIGHT_INK, mixHex(bg1, CREAM, t)) < 4.6) t -= 0.02;
    const bg2 = mixHex(bg1, CREAM, Math.max(0, t));
    return { vars: `--pw-bg1:${bg1};--pw-bg2:${bg2};--pw-ink:${LIGHT_INK};--pw-sub:rgba(255,249,239,.84);--pw-tile:rgba(255,255,255,.15);--pw-tileline:rgba(255,255,255,.32);--pw-line:${mixHex(base, '#FFF9EF', 0.35)};`, rainbow };
  }

  function flame(c, cls = '') {
    const rainbow = isRainbow(c);
    const hexes = soulHexes(c);
    const a = hexes[0] || '#E9E1D4';
    const b = hexes[1] || (rainbow ? '#7FB3D9' : lighten(a, .55));
    const empty = !!c.soulless || (!hexes.length && !rainbow);
    return `<span class="flame soul-wisp ${cls}${empty ? ' is-empty' : ''}${rainbow ? ' is-rainbow' : ''}" style="--wisp-a:${a}; --wisp-b:${b}" aria-hidden="true"><i class="wisp-glow"></i><i class="wisp-ink"></i><i class="wisp-spark"></i></span>`;
  }

  /* ---------------- portraits (generated SVG) ---------------- */
  const HAIR = {
    long: (h) => `<path d="M58 112C50 52 82 32 110 32s60 20 52 80c2 48 14 88 6 114h-20c8-30 2-68 2-108H70c0 40-6 78 2 108H52c-8-26 4-66 6-114Z" fill="${h}"/>`,
    bob: (h) => `<path d="M56 116c-4-60 26-78 54-78s58 18 54 78c2 24 2 42-10 52l-10-10c8-18 4-38 4-50H72c0 12-4 32 4 50l-10 10c-12-10-12-28-10-52Z" fill="${h}"/>`,
    bun: (h) => `<circle cx="110" cy="32" r="22" fill="${h}"/><path d="M60 112c-4-54 24-70 50-70s54 16 50 70h-10c-4-28-20-42-40-42s-36 14-40 42Z" fill="${h}"/>`,
    short: (h) => `<path d="M62 110c-4-54 24-68 48-68s52 14 48 68l-12-12c-14-20-58-20-72 0Z" fill="${h}"/>`,
  };
  const FRINGE = {
    full: (h) => `<path d="M64 106c6-44 28-58 46-58s40 14 46 58c-12-22-28-20-46-14-18-6-34-8-46 14Z" fill="${h}"/>`,
    parted: (h) => `<path d="M64 108c2-46 28-62 48-62s44 16 44 62c-8-24-20-36-38-40-14 12-36 18-54 40Z" fill="${h}"/>`,
    curtain: (h) => `<path d="M62 110c0-46 26-64 48-64s48 18 48 64c-8-24-20-36-30-40-6 12-12 18-18 20-6-2-12-8-18-20-10 4-22 16-30 40Z" fill="${h}"/>`,
  };

  const SKINS = ['#F7D7C4', '#F3D3BF', '#EFC3A8', '#E8B894', '#D9A57F', '#FBE3D3', '#D9BFA0', '#F2C6A8'];
  const HAIRS = ['#3E2A4F', '#5B3A29', '#2E2A2A', '#B4623A', '#D9A441', '#C9C4BC', '#8A4B2A', '#3E4A55', '#A8556B', '#4A3A2E', '#7A4A2A'];
  function hashId(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function autoPal(c) {
    const h = hashId(c.id), main = soulMain(c);
    const masculine = c.cat === 'boys' || ['jin', 'chris', 'jason', 'prof-figg', 'old-man'].includes(c.id);
    const styles = masculine ? ['short', 'short', 'bob'] : ['long', 'bob', 'bun', 'long', 'short'];
    const fr = masculine ? ['parted', 'curtain', 'full'] : ['full', 'parted', 'curtain'];
    return {
      skin: SKINS[h % SKINS.length], hair: HAIRS[(h >>> 3) % HAIRS.length],
      hairStyle: styles[(h >>> 6) % styles.length], fringe: fr[(h >>> 9) % fr.length],
      eyes: shade(main, .3), outfit: isRainbow(c) ? '#E86A8E' : main,
    };
  }

  function portrait(c, opts = {}) {
    if (c.imgs && c.imgs.length) {
      const v = opts.variant || 'calm';
      const order = { calm: 0, happy: 1, wink: 2, school: 3 };
      const idx = Math.min(order[v] === undefined ? 0 : order[v], c.imgs.length - 1);
      return `<img class="portrait-img" src="${c.imgs[idx]}?v=${IMG_V}" alt="${esc(c.name)}" decoding="async">`;
    }
    if (c.creature) return creaturePortrait(c, opts);
    const variant = opts.variant || 'calm';
    const p = c.pal || autoPal(c);
    const soulA = soulMain(c), soulB = soulSpark(c);
    const gid = `pt-${c.id}-${variant}`;
    const hairBack = HAIR[p.hairStyle] ? HAIR[p.hairStyle](p.hair) : HAIR.long(p.hair);
    const fringe = FRINGE[p.fringe] ? FRINGE[p.fringe](p.hair) : FRINGE.full(p.hair);
    const outline = '#7A2E24';

    let eyes;
    const eye = (cx) => `<ellipse cx="${cx}" cy="112" rx="8" ry="9.5" fill="#FFFDF8"/><circle cx="${cx}" cy="113" r="5" fill="${p.eyes}"/><circle cx="${cx - 1.8}" cy="110.5" r="1.9" fill="#FFF"/>`;
    const arc = (cx) => `<path d="M${cx - 8} 113 Q${cx} 103 ${cx + 8} 113" fill="none" stroke="${outline}" stroke-width="3.4" stroke-linecap="round"/>`;
    if (variant === 'happy') eyes = arc(92) + arc(128);
    else if (variant === 'wink') eyes = eye(92) + arc(128);
    else eyes = eye(92) + eye(128);

    let mouth;
    if (variant === 'happy') mouth = `<path d="M100 138 Q110 152 120 138 Z" fill="#C95A6E" stroke="${outline}" stroke-width="2.6" stroke-linejoin="round"/>`;
    else if (variant === 'wink') mouth = `<path d="M101 139 Q112 148 121 136" fill="none" stroke="${outline}" stroke-width="3.2" stroke-linecap="round"/>`;
    else mouth = `<path d="M103 138 Q110 144 117 138" fill="none" stroke="${outline}" stroke-width="3.2" stroke-linecap="round"/>`;

    const blush = `<ellipse cx="78" cy="131" rx="9" ry="5" fill="#EE8FA1" opacity="${variant === 'calm' ? .38 : .55}"/><ellipse cx="142" cy="131" rx="9" ry="5" fill="#EE8FA1" opacity="${variant === 'calm' ? .38 : .55}"/>`;

    return `
<svg class="portrait-svg" viewBox="0 0 220 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Portrait of ${esc(c.name)}">
  <defs>
    <linearGradient id="${gid}-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${lighten(soulA, .78)}"/><stop offset="100%" stop-color="${lighten(soulB, .72)}"/>
    </linearGradient>
    <clipPath id="${gid}-clip"><rect width="220" height="240" rx="18"/></clipPath>
  </defs>
  <g clip-path="url(#${gid}-clip)">
    <rect width="220" height="240" rx="18" fill="url(#${gid}-bg)"/>
    <g fill="${soulB}" opacity=".7">
      <path d="M30 44c.9 5.8 3.2 8 9 9-5.8 1-8 3.2-9 9-1-5.8-3.2-8-9-9 5.8-1 8-3.2 9-9Z"/>
      <path d="M188 172c.7 4.4 2.4 6 6.8 6.8-4.4.7-6 2.4-6.8 6.8-.7-4.4-2.4-6-6.8-6.8 4.4-.7 6-2.4 6.8-6.8Z"/>
      <path d="M192 34c.5 3.2 1.8 4.5 5 5.2-3.2.7-4.5 2-5 5.2-.5-3.2-1.8-4.5-5-5.2 3.2-.7 4.5-2 5-5.2Z"/>
    </g>
    <circle cx="110" cy="240" r="150" fill="${soulA}" opacity=".10"/>
    <g stroke="${outline}" stroke-width="3.2" stroke-linejoin="round">
      <g transform="translate(0,-9)">
        ${hairBack.replace('/>', ` stroke="${outline}" stroke-width="3.2" stroke-linejoin="round"/>`)}
        <path d="M82 66 Q102 46 126 46" fill="none" stroke="${lighten(p.hair, .4)}" stroke-width="6" stroke-linecap="round" opacity=".4"/>
      </g>
      <path d="M14 240c2-34 36-54 82-62h28c46 8 80 28 82 62Z" fill="${p.outfit}"/>
      <path d="M97 142h26v36c0 8-26 8-26 0Z" fill="${p.skin}"/>
      <path d="M96 180l14 12 14-12-6-6-8 8-8-8Z" fill="#FFF9EF" stroke-width="2.4"/>
      <ellipse cx="68" cy="112" rx="8" ry="11" fill="${p.skin}"/>
      <ellipse cx="152" cy="112" rx="8" ry="11" fill="${p.skin}"/>
      <ellipse cx="110" cy="104" rx="45" ry="53" fill="${p.skin}"/>
      <g transform="translate(0,-9)">
        ${fringe.replace('/>', ` stroke="${outline}" stroke-width="3.2" stroke-linejoin="round"/>`)}
      </g>
    </g>
    ${blush}
    <g>
      <path d="M82 100q10-5 20 0" fill="none" stroke="${outline}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
      <path d="M118 100q10-5 20 0" fill="none" stroke="${outline}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
    </g>
    ${eyes}
    <path d="M110 121v7" stroke="${outline}" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
    ${mouth}
  </g>
</svg>`;
  }

  /* ---------------- creature portraits (gods, dragons, unicorn…) ---------------- */
  function creaturePortrait(c, opts = {}) {
    const variant = opts.variant || 'calm';
    const gid = `cr-${c.id}-${variant}`;
    const body = c.bodyHex || (isRainbow(c) ? '#FFF7EC' : soulMain(c));
    const spark = soulSpark(c);
    const light = lighten(body, .45), dark = shade(body, .28);
    const O = '#7A2E24';
    const eye = (cx, cy, r = 6.5) => variant === 'happy'
      ? `<path d="M${cx - r} ${cy} Q${cx} ${cy - r * 1.5} ${cx + r} ${cy}" fill="none" stroke="${O}" stroke-width="3.6"/>`
      : (variant === 'wink' && cx > 110)
        ? `<path d="M${cx - r} ${cy} Q${cx} ${cy - r * 1.5} ${cx + r} ${cy}" fill="none" stroke="${O}" stroke-width="3.6"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${O}"/>`;
    let art = '';

    if (c.creature === 'skeleton') {
      art = `
        <path d="M18 240c4-32 42-52 92-56 50 4 88 24 92 56Z" fill="#7A4E66"/>
        <ellipse cx="110" cy="114" rx="46" ry="52" fill="#F6EFE2"/>
        <path d="M86 152h48v18c0 8-10 12-24 12s-24-4-24-12Z" fill="#F6EFE2"/>
        <path d="M78 52c-10-26 18-38 32-38s42 12 32 38Z" fill="#FFFDF8"/>
        <rect x="76" y="46" width="68" height="17" rx="8" fill="#FFFDF8"/>
        <circle cx="90" cy="112" r="15" fill="${O}"/><circle cx="130" cy="112" r="15" fill="${O}"/>
        <circle cx="90" cy="114" r="5" fill="${spark}"/><circle cx="130" cy="114" r="5" fill="${spark}"/>
        <path d="M110 128l-9 15h18Z" fill="${O}"/>
        <path d="M92 162v12M102 162v12M112 162v12M122 162v12M132 162v12" stroke-width="2.2"/>
      `;
    } else if (c.creature === 'bear') {
      art = `
        <circle cx="64" cy="88" r="23" fill="${body}"/><circle cx="156" cy="88" r="23" fill="${body}"/>
        <circle cx="64" cy="88" r="11" fill="${light}"/><circle cx="156" cy="88" r="11" fill="${light}"/>
        <ellipse cx="110" cy="132" rx="56" ry="55" fill="${body}"/>
        <ellipse cx="110" cy="156" rx="30" ry="22" fill="#FFFDF8"/>
        <ellipse cx="110" cy="146" rx="12" ry="8.5" fill="${O}"/>
        <path d="M110 154v8M98 168q12 9 24 0" fill="none" stroke-width="3"/>
        ${eye(84, 120)}${eye(136, 120)}
        <path d="M62 96q48-26 96 0-48-12-96 0Z" fill="#DCEEF6" stroke-width="3"/>
      `;
    } else if (c.creature === 'unicorn') {
      art = `
        <g fill="none" stroke-width="7.5" stroke-linecap="round">
          <path d="M66 102c-12 30-8 54 2 72" stroke="#E86A8E"/>
          <path d="M74 112c-8 26-4 44 4 62" stroke="#F2A541"/>
          <path d="M82 122c-5 20-2 34 4 48" stroke="#4E9A5A"/>
        </g>
        <path d="M66 78l-20-28 36 14Z" fill="${body}"/><path d="M154 78l20-28-36 14Z" fill="${body}"/>
        <path d="M98 66 110 8l12 58Z" fill="${spark}"/>
        <ellipse cx="110" cy="130" rx="49" ry="53" fill="${body}"/>
        <ellipse cx="110" cy="156" rx="28" ry="20" fill="#FFFDF8"/>
        <ellipse cx="101" cy="148" rx="4" ry="5" fill="${O}"/><ellipse cx="119" cy="148" rx="4" ry="5" fill="${O}"/>
        <path d="M98 166q12 8 24 0" fill="none" stroke-width="3"/>
        ${eye(85, 122)}${eye(135, 122)}
      `;
    } else if (c.creature === 'deer') {
      art = `
        <g fill="none" stroke-width="5.5" stroke-linecap="round">
          <path d="M84 72C76 54 66 46 54 42M76 56l-16-2M74 62l-14 10"/>
          <path d="M136 72c8-18 18-26 30-30M144 56l16-2M146 62l14 10"/>
        </g>
        <path d="M76 78l-26-8 14 28Z" fill="${body}"/><path d="M144 78l26-8-14 28Z" fill="${body}"/>
        <ellipse cx="110" cy="126" rx="46" ry="50" fill="${body}"/>
        <ellipse cx="110" cy="152" rx="24" ry="18" fill="#FFFDF8"/>
        <ellipse cx="110" cy="142" rx="9" ry="7" fill="${O}"/>
        <path d="M94 160q16 18 32 0-16 6-32 0Z" fill="${O}"/>
        ${eye(88, 114)}${eye(132, 114)}
        <g fill="#FFFDF8" opacity=".65"><circle cx="110" cy="96" r="3.6"/><circle cx="96" cy="104" r="2.6"/><circle cx="124" cy="104" r="2.6"/></g>
      `;
    } else { /* dragon */
      art = `
        <path d="M40 206c-22-26-18-60 6-72 4 20 12 34 26 44Z" fill="${dark}"/>
        <path d="M180 206c22-26 18-60-6-72-4 20-12 34-26 44Z" fill="${dark}"/>
        <path d="M80 74 62 28l36 26Z" fill="${spark}"/><path d="M140 74l18-46-36 26Z" fill="${spark}"/>
        <ellipse cx="110" cy="132" rx="52" ry="52" fill="${body}"/>
        <ellipse cx="110" cy="158" rx="32" ry="22" fill="${light}"/>
        ${eye(85, 118, 7)}${eye(135, 118, 7)}
        <ellipse cx="99" cy="153" rx="3.6" ry="4.6" fill="${O}"/><ellipse cx="121" cy="153" rx="3.6" ry="4.6" fill="${O}"/>
        <path d="M96 168q14 10 28 0" fill="none" stroke-width="3.2"/>
      `;
    }

    return `
<svg class="portrait-svg" viewBox="0 0 220 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Portrait of ${esc(c.name)}">
  <defs>
    <linearGradient id="${gid}-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${lighten(spark, .62)}"/><stop offset="100%" stop-color="${lighten(body, .6)}"/>
    </linearGradient>
    <clipPath id="${gid}-clip"><rect width="220" height="240" rx="18"/></clipPath>
  </defs>
  <g clip-path="url(#${gid}-clip)">
    <rect width="220" height="240" rx="18" fill="url(#${gid}-bg)"/>
    <g fill="${spark}" opacity=".65">
      <path d="M30 44c.9 5.8 3.2 8 9 9-5.8 1-8 3.2-9 9-1-5.8-3.2-8-9-9 5.8-1 8-3.2 9-9Z"/>
      <path d="M190 172c.7 4.4 2.4 6 6.8 6.8-4.4.7-6 2.4-6.8 6.8-.7-4.4-2.4-6-6.8-6.8 4.4-.7 6-2.4 6.8-6.8Z"/>
      <path d="M192 34c.5 3.2 1.8 4.5 5 5.2-3.2.7-4.5 2-5 5.2-.5-3.2-1.8-4.5-5-5.2 3.2-.7 4.5-2 5-5.2Z"/>
    </g>
    <circle cx="110" cy="240" r="150" fill="${body}" opacity=".10"/>
    <g stroke="${O}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">${art}</g>
  </g>
</svg>`;
  }

  /* ---------------- meters ---------------- */
  const METER_DEFS = {
    love: { label: 'Love', icon: 'heart', fill: '#EE8FA1', aria: 'Love meter' },
    hate: { label: 'Hate', icon: 'cloud', fill: '#B49EE0', aria: 'Hate meter' },
    friendship: { label: 'Friendship', icon: 'diamond', fill: '#7FB6DC', aria: 'Friendship meter' },
  };
  const meterKeys = (c) => (c.cat === 'activators' || c.cat === 'other' || c.taken) ? ['hate', 'friendship'] : ['love', 'hate', 'friendship'];

  function meterHTML(c, key) {
    const def = METER_DEFS[key];
    const v = getMeter(c.id, key);
    const pct = (v + 100) / 2;
    const left = Math.min(pct, 50), width = Math.abs(pct - 50);
    return `
    <div class="meter meter-${key}" data-char="${c.id}" data-key="${key}">
      <div class="meter-head">
        <span class="meter-name">${ICON[def.icon]('ico-meter')} ${def.label}</span>
        <span class="meter-val" data-val>${v > 0 ? '+' : ''}${v}%</span>
      </div>
      <div class="meter-track" role="img" aria-label="${def.aria} for ${esc(c.name)}: ${v}%" data-track>
        <div class="meter-zero"></div>
        <div class="meter-fill" data-fill style="left:${left}%;width:${width}%;background:${def.fill}"></div>
        <div class="meter-star" data-star style="left:${pct}%">${ICON.starSolid()}</div>
      </div>
      <div class="meter-ends"><span>−100</span><span>0</span><span>+100</span></div>
    </div>`;
  }

  function paintMeter(el, v) {
    const key = el.dataset.key, ch = CHAR_BY_ID[el.dataset.char], def = METER_DEFS[key];
    const pct = (v + 100) / 2, left = Math.min(pct, 50), width = Math.abs(pct - 50);
    $('[data-val]', el).textContent = (v > 0 ? '+' : '') + v + '%';
    const track = $('[data-track]', el);
    const lbl = (METER_DEFS[key] || {}).aria || 'Meter';
    const ch2 = ch ? ` for ${ch.name}` : '';
    track.setAttribute('aria-label', `${lbl}${ch2}: ${v}%`);
    const fill = $('[data-fill]', el);
    fill.style.left = left + '%'; fill.style.width = width + '%';
    if (key === 'hate' && v > 0) { fill.style.opacity = '1'; }
    $('[data-star]', el).style.left = pct + '%';
    el.classList.toggle('is-positive', v > 0);
    el.classList.toggle('is-negative', v < 0);
  }

  /* Meters are read-only by hand: they only move through minigames and episode choices. */
  function bindMeters() { /* intentionally empty */ }

  /* ---------------- header ---------------- */
  let headerCleanup = null;
  function mountHeader(active) {
    const el = $('#site-header');
    if (!el) return;
    if (headerCleanup) { headerCleanup(); headerCleanup = null; }
    el.classList.remove('is-open');
    const tabs = [
      { id: 'apartment', href: 'index.html', label: 'My Apartment', icon: 'heart' },
      { id: 'town', href: 'town.html', label: 'The Town', icon: 'star' },
      { id: 'episodes', href: 'episodes.html', label: 'My Episode', icon: 'cloud' },
      { id: 'characters', href: 'characters.html', label: 'Characters', icon: 'bunnySil' },
      { id: 'pets', href: 'pets.html', label: 'Pets', icon: 'paw' },
    ];
    el.innerHTML = `
      <div class="head-inner">
        <a class="brand" href="index.html" aria-label="The Town of Nowhere — home">
          <span class="brand-mark${getFace() ? ' has-face' : ''}">${getFace() ? `<img class="brand-face" src="${faceSrc(getFace())}" alt="your face">` : ICON.star('ico-brand')}</span>
          <span class="brand-text">
            <span class="brand-title">The Town of Nowhere</span>
            <span class="brand-sub">a little storybook</span>
          </span>
        </a>
        <button class="nav-toggle" id="nav-toggle" type="button" aria-expanded="false" aria-controls="head-drawer" aria-label="Open menu">
          <span class="nav-toggle-ico" aria-hidden="true">☰</span>
          <span class="nav-toggle-label">Menu</span>
        </button>
        <div class="head-drawer" id="head-drawer">
          <nav class="tabs" aria-label="Main">
            ${tabs.map(t => `<a class="tab ${t.id === active ? 'is-active' : ''}" href="${t.href}"${t.id === active ? ' aria-current="page"' : ''}>${ICON[t.icon]('ico-tab')}<span>${t.label}</span></a>`).join('')}
          </nav>
          <button class="player-chip" id="player-chip" type="button" title="Switch player — everyone on this device keeps their own save"><span class="pc-mark" aria-hidden="true">✦</span><span class="pc-label">playing as <b>${esc(profileCurrent().name)}</b></span></button>
        </div>
      </div>`;
    const toggle = $('#nav-toggle', el);
    const toggleIco = toggle ? $('.nav-toggle-ico', toggle) : null;
    const toggleLbl = toggle ? $('.nav-toggle-label', toggle) : null;
    const setOpen = (open, restoreFocus) => {
      const next = !!open;
      el.classList.toggle('is-open', next);
      if (toggle) {
        toggle.setAttribute('aria-expanded', next ? 'true' : 'false');
        toggle.setAttribute('aria-label', next ? 'Close menu' : 'Open menu');
        if (toggleIco) toggleIco.textContent = next ? '✕' : '☰';
        if (toggleLbl) toggleLbl.textContent = next ? 'Close' : 'Menu';
        if (!next && restoreFocus) toggle.focus();
      }
    };
    if (toggle) {
      toggle.addEventListener('click', () => setOpen(!el.classList.contains('is-open')));
    }
    const onDocClick = (ev) => {
      if (el.classList.contains('is-open') && !el.contains(ev.target)) setOpen(false);
    };
    const onDocKey = (ev) => {
      if (ev.key === 'Escape' && el.classList.contains('is-open')) setOpen(false, true);
    };
    const mq = window.matchMedia ? window.matchMedia('(min-width: 641px)') : null;
    const onMq = (ev) => { if (ev.matches && el.classList.contains('is-open')) setOpen(false); };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKey);
    if (mq && mq.addEventListener) mq.addEventListener('change', onMq);

    const pc = $('#player-chip', el);
    if (pc) pc.addEventListener('click', () => { setOpen(false); openPlayersModal(); });
    const badge = $('.tab[href="characters.html"]', el);
    const updateBadge = () => {
      if (!badge) return;
      const n = unlockedCount();
      const old = $('.tab-badge', badge);
      if (old) old.remove();
      if (n > 0) badge.insertAdjacentHTML('beforeend', `<span class="tab-badge" title="${n} room${n === 1 ? '' : 's'} unlocked">${n}</span>`);
    };
    updateBadge();
    document.addEventListener('nowhere:meters', updateBadge);

    headerCleanup = () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onDocKey);
      document.removeEventListener('nowhere:meters', updateBadge);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onMq);
    };
  }

  function mountFooter() {
    const el = $('#site-footer');
    if (!el) return;
    el.innerHTML = `
      <div class="foot-inner">
        <p><span class="hand">The Town of Nowhere</span> — a storybook in progress. Every name is a door.</p>
        <span class="foot-links"><a class="link-btn" href="pets.html">Pets of Nowhere</a> · <span class="hand-sub">meters move only in games &amp; episodes</span></span>
      </div>`;

  }

  /* ---------------- map crops (centred on a spot) ---------------- */
  function positionCrops(root = document) {
    $$('.place-crop:not(.is-art), .where-crop', root).forEach(el => {
      const x = parseFloat(el.dataset.x), y = parseFloat(el.dataset.y);
      const zoom = parseFloat(el.dataset.zoom || '4');
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const iw = w * zoom, ih = iw * (2048 / 1536);
      el.style.backgroundSize = `${iw}px ${ih}px`;
      el.style.backgroundPosition = `${w / 2 - (x / 100) * iw}px ${h / 2 - (y / 100) * ih}px`;
    });
  }
  window.addEventListener('resize', () => positionCrops());

  /* ---------------- modal ---------------- */
  let modalOpen = false;
  function ensureModal() {
    let m = $('#modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'modal';
      m.className = 'modal';
      m.hidden = true;
      m.innerHTML = `<div class="modal-backdrop" data-close></div><div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modal-title"></div>`;
      document.body.appendChild(m);
      m.addEventListener('click', (ev) => { if (ev.target.closest('[data-close]')) closeModal(); });
      document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && modalOpen) closeModal(); });
    }
    return m;
  }
  function openModal(html) {
    const m = ensureModal();
    $('.modal-box', m).innerHTML = html;
    m.hidden = false;
    document.body.classList.add('modal-open');
    modalOpen = true;
    const close = $('.modal-close', m);
    if (close) close.addEventListener('click', closeModal);
    positionCrops(m);
    const focusable = m.querySelector('button, a[href], [tabindex]');
    focusable && focusable.focus();
  }
  function closeModal() {
    const m = $('#modal');
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove('modal-open');
    modalOpen = false;
    $$('.pin.is-active').forEach(p => p.classList.remove('is-active'));
  }

  /* ---------------- shared snippets ---------------- */
  function miniPortrait(c, cls = '') {
    return `<span class="mini-portrait ${cls}" style="--ring:${soulMain(c)}">${portrait(c)}</span>`;
  }
  function catPill(c) {
    const label = c.cat === 'activators' ? 'Activator' : (c.cat === 'other' ? 'Other' : c.cat === 'boys' ? 'Boy' : 'Girl');
    const datable = (c.cat === 'girls' || c.cat === 'boys') && !c.taken;
    const group = (c.group && c.group.toLowerCase() !== label.toLowerCase()) ? `<span class="pill pill-group">${esc(c.group)}</span>` : '';
    return `${group}<span class="pill pill-${c.cat}">${label}${datable ? ' · datable' : (c.taken ? ' · taken' : ' · undatable')}</span>`;
  }
  function placeLink(spotId) {
    const s = SPOT_BY_ID[spotId];
    return s ? `<a class="text-link" href="town.html?place=${s.id}">${esc(s.name)}</a>` : '—';
  }
  function spotOf(c) { return SPOT_BY_ID[c.lives] || SPOT_BY_ID[c.works] || null; }
  function roomOf(c) {
    if (c.room) return Object.assign({ img: 'assets/room.jpg', filter: 'none', credit: false, notes: [] }, c.room);
    return {
      img: 'assets/room.jpg',
      desc: `Nobody has described ${c.name}'s room yet — but the door is open now, and the decorator is on the way.`,
      filter: `hue-rotate(${hashId(c.id) % 360}deg) saturate(1.05)`,
      notes: ['Room details are still being written.'],
      credit: true,
    };
  }
  const MONTHS = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
  const ZOD_CUTS = [[120, 'Aquarius'], [219, 'Pisces'], [320, 'Aries'], [420, 'Taurus'], [521, 'Gemini'], [621, 'Cancer'], [723, 'Leo'], [823, 'Virgo'], [923, 'Libra'], [1023, 'Scorpio'], [1122, 'Sagittarius'], [1222, 'Capricorn']];
  function zodiacFor(birthday) {
    const m = String(birthday || '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)$/);
    if (!m || !MONTHS[m[2]]) return null;
    const md = MONTHS[m[2]] * 100 + (+m[1]);
    let sign = 'Capricorn';
    for (const [cut, s] of ZOD_CUTS) { if (md >= cut) sign = s; }
    return sign;
  }

  /* ============================================================
     PAGE: MY APARTMENT
     ============================================================ */
  function initFacePicker() {
    const grid = $('#face-grid');
    if (!grid) return;
    let saved = getFace();
    let sel = saved || 1;
    let editing = !saved;   // once a face is picked, the grid stays hidden until "Change face"
    const paint = () => {
      const btn = (f) => {
        const n = f.n;
        return `<button class="face-btn${n === sel ? ' is-sel' : ''}${n === saved ? ' is-saved' : ''}" type="button" data-i="${n}" aria-label="${f.who === 'girl' ? 'Girl' : 'Boy'} face ${n}" aria-pressed="${n === sel}">
          <img src="${faceSrc(n)}" alt="">${n === saved ? '<span class="face-tick">✓</span>' : ''}
        </button>`;
      };
      const group = (who, label) => {
        const list = FACES.filter(f => f.who === who);
        return `<span class="face-group-title">${label} <i>${list.length}</i></span>${list.map(btn).join('')}`;
      };
      grid.innerHTML = group('girl', 'girls') + group('boy', 'boys');
      const collapsed = !!saved && !editing;
      grid.style.display = collapsed ? 'none' : '';
      const saveBtnEl = $('#face-save');
      if (saveBtnEl) saveBtnEl.hidden = collapsed;
      const chg = $('#face-change');
      if (chg) chg.hidden = !collapsed;
      const av = $('#face-avatar');
      if (av) av.innerHTML = `<img src="${faceSrc(sel)}" alt="the face you picked">`;
      const note = $('#face-note');
      if (note) note.textContent = saved
        ? (saved === sel ? `saved — this is you now (face ${saved}).` : `your saved face is ${saved} — press save to make face ${sel} your profile.`)
        : 'you have not saved a face yet.';
    };
    grid.addEventListener('click', (ev) => {
      const b = ev.target.closest('.face-btn');
      if (!b) return;
      sel = parseInt(b.dataset.i, 10);
      paint();
    });
    const changeBtn = $('#face-change');
    if (changeBtn) changeBtn.addEventListener('click', () => { editing = true; paint(); });
    const saveBtn = $('#face-save');
    if (saveBtn) saveBtn.addEventListener('click', () => {
      localStorage.setItem(FACE_KEY, String(sel));
      saved = sel;
      editing = false;
      toast('Face saved — this is you now ✧');
      mountHeader('apartment');
      paint();
    });
    paint();
  }

  const CORK_KEY = 'town-of-nowhere-welcome-basket';
  function initCorkBoard() {
    const sec = $('#cork-section'), board = $('#cork-board');
    if (!sec || !board) return;
    let unlocked = false;
    try { unlocked = localStorage.getItem(CORK_KEY) === '1'; } catch (e) {}
    sec.hidden = false;
    if (!unlocked) {
      board.innerHTML = `<div class="cork-empty">
        <span class="cork-pin" aria-hidden="true"></span>
        <p class="hand">nothing pinned yet —<br>little things you pick up around town end up here.</p>
      </div>`;
      return;
    }
    board.innerHTML = `<button type="button" class="cork-item" id="cork-welcome" aria-label="Welcome basket illustration — open it bigger">
      <span class="cork-pin" aria-hidden="true"></span>
      <img src="assets/illustrations/welcome-basket.jpg?v=1" alt="Rosie, Nina and Ken on the porch at dusk, bringing a welcome basket">
      <span class="cork-cap hand">Welcome basket — Rosie, Nina &amp; Ken</span>
    </button>`;
    board.querySelector('#cork-welcome').addEventListener('click', () => {
      App.openModal(`<div class="art-modal">
        <button class="modal-close" type="button" aria-label="Close">✕</button>
        <figure class="art-lightbox">
          <img src="assets/illustrations/welcome-basket.jpg?v=1" alt="Rosie, Nina and Ken on the porch at dusk, bringing a welcome basket">
          <figcaption class="hand">A welcome basket — Rosie, Nina and Ken, late in the evening</figcaption>
        </figure>
      </div>`);
    });
  }
  function initApartment() {
    initFacePicker();
    initCorkBoard();
    // "spotted around town today" — deterministic daily pick, so it feels alive but doesn't shuffle on refresh
    const now = new Date();
    const day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    const pool = CHARACTERS.slice();
    const picks = [];
    for (let i = 0; i < 3; i++) {
      let idx = (day * 7 + i * 8 + 3) % pool.length;
      while (picks.includes(pool[idx])) idx = (idx + 1) % pool.length;
      picks.push(pool[idx]);
    }
    const wrap = $('#around-list');
    wrap.innerHTML = picks.map(c => {
      const s = spotOf(c);
      return `
      <a class="around-card card" href="character.html?id=${c.id}">
        ${miniPortrait(c)}
        <span class="around-text">
          <span class="around-name">${esc(c.name)}</span>
          <span class="around-where">${s ? 'at ' + esc(s.name) : 'somewhere in town'}</span>
        </span>
        ${ICON.arrow('ico-arrow')}
      </a>`;
    }).join('');

    const unlockedEl = $('#stat-rooms');
    const setStats = () => {
      unlockedEl.textContent = unlockedCount();
      $('#stat-people').textContent = CHARACTERS.length;
      $('#stat-places').textContent = SPOTS.length;
    };
    setStats();
    document.addEventListener('nowhere:meters', setStats);
  }

  /* ============================================================
     PAGE: THE TOWN
     ============================================================ */
  function pinHTML(s) {
    return `<button class="pin pin-${s.kind}" style="left:${s.x}%;top:${s.y}%" data-spot="${s.id}" aria-label="${esc(s.name)} — open details">
      <span class="pin-dot">${ICON.star('ico-pin')}</span>
      <span class="pin-label">${esc(s.name)}</span>
    </button>`;
  }

  function placeModal(s) {
    const faces = (s.residents || []).map(r => {
      const c = CHAR_BY_ID[r.id];
      if (!c) return '';
      const unlocked = isUnlocked(c);
      const label = unlocked ? `${c.name} — room unlocked` : c.name;
      return `<a class="place-face" href="character.html?id=${c.id}" aria-label="${esc(label)}" title="${esc(label)}">
        ${miniPortrait(c)}
        ${unlocked ? '<span class="place-face-unlocked" aria-hidden="true">✦</span>' : ''}
      </a>`;
    }).join('');

    const gameList = s.games || (s.game ? [s.game] : []);
    let footerHTML = '';
    if (s.player) {
      footerHTML = `
      <div class="place-actions is-player">
        <div class="place-games">
          <a class="btn primary place-btn place-game-btn" href="index.html"><span>Go to my apartment</span></a>
        </div>
        <div class="place-enter">
          <a class="btn ghost place-btn place-enter-btn" href="place.html?id=${s.id}"><span>Enter</span>${ICON.arrow('ico-arrow')}</a>
        </div>
      </div>`;
    } else {
      const gamesHTML = gameList.length
        ? `<div class="place-games">${gameList.map(g => {
            const short = String(g.label || '').replace(/^Play:\s*/i, '');
            return `<a class="btn primary place-btn place-game-btn" href="${g.href}" aria-label="${esc(g.label)}" title="${esc(g.label)}">${ICON.fish('ico-arrow')}<span>${esc(short)}</span></a>`;
          }).join('')}</div>`
        : '';
      footerHTML = `
      <div class="place-actions${gameList.length ? ' has-games' : ' no-games'}">
        ${gamesHTML}
        <div class="place-enter">
          <a class="btn ghost place-btn place-enter-btn" href="place.html?id=${s.id}"><span>Enter</span>${ICON.arrow('ico-arrow')}</a>
        </div>
      </div>`;
    }

    return `
    <article class="place-card">
      <button class="modal-close" type="button" aria-label="Close">✕</button>
      ${(() => {
        const art = s.art || (s.arts && s.arts[0]) || (s.player ? 'assets/room.jpg' : '');
        return art
          ? `<div class="place-crop is-art" style="background-image:url('${art}?v=${IMG_V}')">`
          : `<div class="place-crop" data-x="${s.x}" data-y="${s.y}" data-zoom="4.4" style="background-image:url('assets/map.jpg')">`;
      })()}
        <span class="place-kind" style="background:${KINDS[s.kind].color}">${KINDS[s.kind].label}</span>
      </div>
      <div class="place-body">
        <h2 id="modal-title" class="place-title">${esc(s.name)}</h2>
        <p class="place-desc">${esc(s.desc)}</p>
        ${faces ? `<div class="place-faces">${faces}</div>` : ''}
        ${footerHTML}
      </div>
    </article>`;
  }

  function initTown() {
    const mapWrap = $('#map-wrap');
    mapWrap.innerHTML = `
      <div class="map-frame">
        <div class="map-surface">
          <img class="map-img" src="assets/map.jpg" alt="Illustrated map of the Town of Nowhere, knitted style, showing houses, shops, the river, the lake, the lighthouse and the forest." width="1536" height="2048">
          <div class="pins">${SPOTS.map(pinHTML).join('')}</div>
        </div>
      </div>`;

    /* desktop/tablet: atlas window — pan/zoom map with mini-map + side rail (Ruth's pick: idea #6) */
    if (!document.getElementById('atlas-controls')) {
      mapWrap.insertAdjacentHTML('beforeend', `
        <div class="atlas-ui" id="atlas-controls">
          <span class="atlas-label">atlas window — drag to explore</span>
          <div class="atlas-btns" role="group" aria-label="Map zoom">
            <button class="atlas-btn" type="button" data-atlas="in" aria-label="Zoom in">+</button>
            <button class="atlas-btn" type="button" data-atlas="out" aria-label="Zoom out">−</button>
            <button class="atlas-btn" type="button" data-atlas="fit" aria-label="Fit whole map">⤢</button>
          </div>
          <div class="atlas-mini" aria-hidden="true">
            <img src="assets/map.jpg" alt="">
            <i id="atlas-mini-rect"></i>
          </div>
        </div>`);
      const frame = mapWrap.querySelector('.map-frame');
      const miniRect = document.getElementById('atlas-mini-rect');
      /* put the thumbnail inside the 'Every place in town' section: list scrolls above it, thumbnail sits at the bottom */
      const miniBox = mapWrap.querySelector('.atlas-mini');
      const dirCardEl = document.querySelector('main.page .dir-card');
      if (miniBox && dirCardEl) {
        const dirGridEl = dirCardEl.querySelector('.dir-grid');
        let scrollWrap = dirCardEl.querySelector('.dir-scroll');
        if (!scrollWrap) {
          scrollWrap = document.createElement('div');
          scrollWrap.className = 'dir-scroll';
          const titleEl = dirCardEl.querySelector('.section-title');
          const leadEl = dirCardEl.querySelector('.mini-lead');
          const firstEl = titleEl || dirCardEl.firstChild;
          dirCardEl.insertBefore(scrollWrap, firstEl);
          if (titleEl) scrollWrap.appendChild(titleEl);
          if (leadEl) scrollWrap.appendChild(leadEl);
          if (dirGridEl) scrollWrap.appendChild(dirGridEl);
        }
        dirCardEl.appendChild(miniBox);
        miniBox.classList.add('in-dir');
        miniBox.insertAdjacentHTML('afterend', '<p class="atlas-mini-cap">mini-map — pink box = your view</p>');
      }
      const atlas = { s: 1, tx: 0, ty: 0, init: false };
      const ATLAS_MIN = 1, ATLAS_MAX = 3.4;
      const isAtlas = () => window.matchMedia('(min-width: 641px)').matches;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      const applyAtlas = () => {
        if (!isAtlas()) { frame.style.transform = ''; return; }
        const vw = mapWrap.clientWidth, vh = mapWrap.clientHeight;
        const mw = frame.offsetWidth, mh = frame.offsetHeight;
        if (!mw || !mh) return;
        if (!atlas.init) {
          atlas.s = clamp(Math.max(vw / mw, vh / mh), ATLAS_MIN, ATLAS_MAX);
          atlas.tx = 0; atlas.ty = 0; atlas.init = true;
        }
        const maxTx = Math.max(0, (mw * atlas.s - vw) / 2);
        const maxTy = Math.max(0, (mh * atlas.s - vh) / 2);
        atlas.tx = clamp(atlas.tx, -maxTx, maxTx);
        atlas.ty = clamp(atlas.ty, -maxTy, maxTy);
        frame.style.transform = `translate(-50%, -50%) translate(${atlas.tx}px, ${atlas.ty}px) scale(${atlas.s})`;
        if (miniRect) {
          const sw = mw * atlas.s, sh = mh * atlas.s;
          const left = (vw - sw) / 2 + atlas.tx;
          const top = (vh - sh) / 2 + atlas.ty;
          const u0 = clamp(-left / sw, 0, 1), u1 = clamp((vw - left) / sw, 0, 1);
          const v0 = clamp(-top / sh, 0, 1), v1 = clamp((vh - top) / sh, 0, 1);
          miniRect.style.left = (u0 * 100) + '%';
          miniRect.style.top = (v0 * 100) + '%';
          miniRect.style.width = ((u1 - u0) * 100) + '%';
          miniRect.style.height = ((v1 - v0) * 100) + '%';
        }
      };
      const zoomBy = (f) => { atlas.s = clamp(atlas.s * f, ATLAS_MIN, ATLAS_MAX); applyAtlas(); };
      mapWrap.querySelectorAll('[data-atlas]').forEach(b => b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const k = b.dataset.atlas;
        if (k === 'in') zoomBy(1.22);
        else if (k === 'out') zoomBy(1 / 1.22);
        else { atlas.s = 1; atlas.tx = 0; atlas.ty = 0; applyAtlas(); }
      }));
      let drag = null, dragged = false;
      mapWrap.addEventListener('pointerdown', (ev) => {
        if (!isAtlas() || ev.target.closest('.atlas-ui')) return;
        drag = { x: ev.clientX, y: ev.clientY, tx: atlas.tx, ty: atlas.ty };
        dragged = false;
      });
      window.addEventListener('pointermove', (ev) => {
        if (!drag) return;
        const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
        if (!dragged && Math.abs(dx) + Math.abs(dy) > 6) { dragged = true; mapWrap.classList.add('is-dragging'); }
        if (!dragged) return;
        atlas.tx = drag.tx + dx; atlas.ty = drag.ty + dy;
        applyAtlas();
      });
      window.addEventListener('pointerup', () => {
        if (!drag) return;
        drag = null;
        mapWrap.classList.remove('is-dragging');
        if (dragged) { mapWrap.dataset.justDragged = '1'; setTimeout(() => { delete mapWrap.dataset.justDragged; }, 0); }
      });
      mapWrap.addEventListener('click', (ev) => {
        if (mapWrap.dataset.justDragged) { ev.stopPropagation(); ev.preventDefault(); }
      }, true);
      window.addEventListener('resize', applyAtlas);
      applyAtlas();
    }

    const filterBar = $('#filters');
    const filters = [
      { id: 'all', label: 'Everything' },
      { id: 'home', label: 'Homes' },
      { id: 'shop', label: 'Shops' },
      { id: 'civic', label: 'Town buildings' },
      { id: 'wild', label: 'Wild places' },
      { id: 'landmark', label: 'Landmarks' },
    ];
    const SPARK_D = 'M32 32 L43 12 Q50 5 57 12 L68 32 L88 43 Q95 50 88 57 L68 68 L57 88 Q50 95 43 88 L32 68 L12 57 Q5 50 12 43 Z';
    filterBar.innerHTML = filters.map((f, i) => `<button class="chip spark-chip spark-pos-${i} ${i === 0 ? 'is-on' : ''}" type="button" data-filter="${f.id}"><svg class="spark-svg" viewBox="0 0 100 100" aria-hidden="true"><path class="spark-shape" d="${SPARK_D}" vector-effect="non-scaling-stroke"></path></svg><span class="chip-label">${f.label}</span></button>`).join('');
    filterBar.addEventListener('click', (ev) => {
      const b = ev.target.closest('.chip'); if (!b) return;
      $$('.chip', filterBar).forEach(x => x.classList.toggle('is-on', x === b));
      const f = b.dataset.filter;
      mapWrap.dataset.filter = f;
      $$('.dir-item', $('#places-dir')).forEach(el => el.classList.toggle('is-dim', !(f === 'all' || el.dataset.kind === f)));
    });

    const open = (id) => {
      const s = SPOT_BY_ID[id];
      if (!s) return;
      $$('.pin', mapWrap).forEach(p => p.classList.toggle('is-active', p.dataset.spot === id));
      openModal(placeModal(s));
      try { history.replaceState(null, '', `town.html?place=${id}`); } catch (e) { /* file:// */ }
    };
    mapWrap.addEventListener('click', (ev) => {
      const pin = ev.target.closest('.pin');
      if (pin) open(pin.dataset.spot);
    });

    // index below the map — "each name can be clicked"
    const groups = ['home', 'shop', 'civic', 'landmark', 'wild'];
    $('#places-dir').innerHTML = groups.map(k => {
      const list = SPOTS.filter(s => s.kind === k);
      return `<div class="dir-group">
        <h3 class="dir-title" style="--k:${KINDS[k].color}"><span class="dir-dot"></span>${KINDS[k].label}<span class="dir-count">${list.length}</span></h3>
        <div class="dir-items">${list.map(s => `<button class="dir-item" type="button" data-kind="${s.kind}" data-spot="${s.id}"><span class="dir-dot" style="background:${KINDS[s.kind].color}"></span>${esc(s.name)}</button>`).join('')}</div>
      </div>`;
    }).join('');
    $('#places-dir').addEventListener('click', (ev) => {
      const b = ev.target.closest('.dir-item'); if (b) open(b.dataset.spot);
    });

    const wanted = params.get('place');
    if (wanted && SPOT_BY_ID[wanted]) setTimeout(() => open(wanted), 150);
  }

  /* ============================================================
     PAGE: CHARACTERS
     ============================================================ */
  function initCharacters() {
    const listEl = $('#char-list');
    const tabsEl = $('#cat-tabs');
    const blurbEl = $('#cat-blurb');
    let current = params.get('cat') && CATEGORIES[params.get('cat')] ? params.get('cat') : 'girls';

    function count(cat) { return CHARACTERS.filter(c => c.cat === cat).length; }

    const catOrder = ['boys', 'girls', 'other', 'activators']
      .filter(k => CATEGORIES[k])
      .concat(Object.keys(CATEGORIES).filter(k => !['boys', 'girls', 'other', 'activators'].includes(k)));

    const SPARK_PATH = 'M32 32 L43 12 Q50 5 57 12 L68 32 L88 43 Q95 50 88 57 L68 68 L57 88 Q50 95 43 88 L32 68 L12 57 Q5 50 12 43 Z';

    function renderTabs() {
      tabsEl.innerHTML = catOrder.map(cat => `
        <button class="cat-tab cat-tab--${cat} ${cat === current ? 'is-active' : ''}" type="button" role="tab" aria-selected="${cat === current}" data-cat="${cat}">
          <svg class="cat-spark-svg" viewBox="0 0 100 100" aria-hidden="true"><path class="spark-shape" d="${SPARK_PATH}" vector-effect="non-scaling-stroke"></path></svg>
          <span class="cat-txt"><span class="cat-label">${CATEGORIES[cat].label}</span><span class="cat-count">${count(cat)}</span></span>
        </button>`).join('');
    }

    function card(c) {
      const s = spotOf(c);
      const unlocked = isUnlocked(c);
      const fv = getMeter(c.id, 'friendship');
      const lv = (c.cat === 'other' || c.cat === 'activators' || c.taken) ? null : getMeter(c.id, 'love');
      const chips = (c.soul || []).map(([name, hex]) => hex === 'rainbow'
        ? `<i class="rb" title="${esc(name)}"></i>`
        : `<i style="background:${hex}" title="${esc(name)}"></i>`).join('');
      return `
      <a class="char-card card" href="character.html?id=${c.id}">
        <div class="char-portrait">
          ${portrait(c)}
          ${unlocked ? `<span class="room-flag">${ICON.star()} room unlocked</span>` : ''}
          ${c.group ? `<span class="group-chip">${esc(c.group)}</span>` : ''}
          ${chips ? `<span class="soul-chip" title="Soul colours">${chips}</span>` : ''}
        </div>
        <div class="char-body">
          <h3 class="char-name">${esc(c.name)}${isDating(c.id) ? ' <span class="rel-chip">♡ dating</span>' : ''}</h3>
          <p class="char-job">${esc(c.job)}</p>
          <p class="char-where">${ICON.star('ico-tiny')} ${esc(s ? s.name : 'No place on the map yet')}</p>
          <div class="char-meters">
            <span class="mini-meter"><b>${c.taken ? 'with ' + esc(c.taken) : ICON.heart('ico-tiny') + ' ' + (lv === null ? '—' : (lv > 0 ? '+' : '') + lv + '%')}</b></span>
            <span class="mini-meter"><b>${ICON.diamond('ico-tiny')} ${fv > 0 ? '+' : ''}${fv}%</b></span>
          </div>
        </div>
      </a>`;
    }

    function render() {
      renderTabs();
      blurbEl.textContent = CATEGORIES[current].blurb;
      listEl.innerHTML = CHARACTERS.filter(c => c.cat === current).map(card).join('');
      $$('.cat-tab', tabsEl).forEach(b => b.addEventListener('click', () => {
        current = b.dataset.cat; render();
        try { history.replaceState(null, '', `characters.html?cat=${current}`); } catch (e) { /* file:// */ }
      }));
    }
    render();
  }

  /* ============================================================
     PAGE: CHARACTER PROFILE
     ============================================================ */
  function initCharacter() {
    const root = $('#profile');
    const c = CHAR_BY_ID[params.get('id')];
    if (!c) {
      root.innerHTML = `<div class="empty card"><h1>A name nobody knows</h1><p class="hand">This character has wandered off the map.</p><a class="btn primary" href="characters.html">Back to all characters</a></div>`;
      return;
    }
    document.title = `${c.name} — The Town of Nowhere`;
    const homeSpot = SPOT_BY_ID[c.lives] || null;
    const workSpot = SPOT_BY_ID[c.works] || null;
    const s = homeSpot || workSpot;
    const sign = zodiacFor(c.birthday);
    const hasAbility = c.ability && c.ability !== '—' && c.ability !== '?';
    const allVariants = [['calm', 'calm'], ['happy', 'happy'], ['wink', 'wink'], ['school', 'school']];
    const variants = ((c.imgs && c.imgs.length) ? allVariants.slice(0, Math.min(4, c.imgs.length)) : allVariants.slice(0, 3))
      .map(([v, label], i) => [v, (c.variantLabels && c.variantLabels[i]) || label]);

    root.innerHTML = `
      <div class="crumbs"><a href="characters.html?cat=${c.cat}">← All ${CATEGORIES[c.cat].label.toLowerCase()}</a></div>

      <section class="profile-top">
        <div class="portrait-col card stitched">
          <div class="portrait-big" id="portrait-big">${portrait(c, { variant: 'calm' })}</div>
          <div class="thumb-row" role="group" aria-label="Portrait expressions">
            ${variants.map(([v, label], i) => `<button class="thumb ${i === 0 ? 'is-on' : ''}" type="button" data-variant="${v}" aria-label="${label} expression">${portrait(c, { variant: v })}<span>${label}</span></button>`).join('')}
          </div>
          <p class="hand thumb-note">different pics — tap to change the face</p>
          ${c.full ? `<figure class="full-body" id="full-body">
            <img src="${c.full}?v=${IMG_V}" alt="${esc(c.name)}, full body">
            <figcaption class="hand">the full ${esc(c.name)}</figcaption>
          </figure>` : ''}
        </div>

        <div class="profile-main">
          <div class="profile-head">
            <div class="profile-id">
              ${catPill(c)}
              <span class="pill pill-rel" id="rel-pill"${isDating(c.id) ? '' : ' hidden'}>♡ dating you</span>
              <h1 class="profile-name">${esc(c.name)}</h1>
              ${c.alias ? `<p class="profile-alias">also called “${esc(c.alias)}”</p>` : ''}
              <p class="profile-job">${esc(c.job)}</p>
            </div>
            ${(() => {
              const mine = (typeof PETS !== 'undefined' ? PETS.filter(p => p.owner === c.id) : []);
              if (!mine.length) return '';
              return `<div class="pet-portrait-head" aria-label="Pets">${mine.map(p => `<a class="pet-bubble" href="pets.html#pet-${p.id}" title="Meet ${esc(p.name)}">
                <span class="pet-bubble-img">${p.face ? `<img src="${p.face}?v=${IMG_V}" alt="${esc(p.name)}, ${esc(p.species)}">` : `<span class="pet-bubble-fallback">${esc(p.name.slice(0, 1))}</span>`}</span>
                <span class="pet-bubble-name">${esc(p.name)}</span>
                <span class="pet-bubble-species">${esc(p.species)}</span>
              </a>`).join('')}</div>`;
            })()}
          </div>
          ${(() => { const th = soulTheme(c); return `<div class="profile-window card stitched${th.rainbow ? ' is-rainbow-soul' : ''}" id="profile-window" style="${th.vars}">`; })()}
            <div class="pw-soul">
              <div class="pw-wisp" aria-hidden="true">${flame(c)}</div>
              <div class="pw-soul-side">
                <div class="soul-swatches">
                  ${(c.soul || []).map(([name, hex], i) => `<span class="swatch"><i ${hex === 'rainbow' ? 'class="rb"' : `style="background:${hex}"`}></i><b>${i === 0 ? 'Main' : (i === 1 ? 'Sparkles' : 'Around it')}</b> ${esc(name)}</span>`).join('')}
                  ${(c.soul && c.soul.length) ? '' : (c.soulless ? '<span class="swatch is-none"><i></i><b>No soul</b></span>' : '<span class="swatch is-none"><i></i><b>—</b> no colour written down yet</span>')}
                </div>
                ${c.soulless ? '<p class="soul-none">Has no soul.</p>' : ''}
                ${hasAbility ? `<p class="ability"><span class="pw-ability-label">Actual ability</span>“${esc(c.ability)}”</p>` : ''}
              </div>
            </div>
            <p class="about">${esc(c.about)}</p>
            <dl class="facts">
              <div><dt>Age</dt><dd>${esc(c.age)}</dd></div>
              <div><dt>Birthday</dt><dd>${esc(c.birthday)}</dd></div>
              <div><dt>Sign</dt><dd>${sign ? `<span class="zodiac">${ZODIAC[sign]}</span> ${sign}` : '—'}</dd></div>
              <div><dt>Job</dt><dd>${esc(c.job)}</dd></div>
              ${homeSpot ? `<div><dt>Lives at</dt><dd>${placeLink(c.lives)}</dd></div>` : ''}
              ${workSpot && c.works !== c.lives ? `<div><dt>Works at</dt><dd>${placeLink(c.works)}</dd></div>` : ''}
              ${(() => {
                const mine = (typeof PETS !== 'undefined' ? PETS.filter(p => p.owner === c.id) : []);
                if (mine.length) return `<div><dt>Pets</dt><dd>${mine.map(p => `<a class="text-link" href="pets.html#pet-${p.id}">${esc(p.name)}</a>`).join(', ')}</dd></div>`;
                return c.pets ? `<div><dt>Pets</dt><dd><a class="text-link" href="pets.html">${esc(c.pets)}</a></dd></div>` : '';
              })()}
            </dl>
            ${c.people ? `<p class="people-line"><b>People</b> ${esc(c.people)}</p>` : ''}
            ${c.hangouts ? `<p class="hangout-line">${ICON.star('ico-tiny')} ${esc(c.hangouts)}</p>` : ''}
            ${(() => { const gs = c.plays || (c.play ? [c.play] : []); return gs.length ? `<div class="btn-row" style="margin-top:14px">${gs.map(g => `<a class="btn primary" href="${g.href}">${ICON.fish('ico-arrow')} ${esc(g.label)}</a>`).join('')}</div>` : ''; })()}
          </div>
        </div>
      </section>

      <section class="card stitched meters-card">
        <div class="card-head">
          <h2 class="section-title">${ICON.star('ico-title')} Meters</h2>
        </div>
        <p class="hand meters-note">All meters start at 0 and can go to +100% or −100%. They move independently — loving someone more doesn't mean hating them less.
        <span class="hand-sub">(You can't drag them any more: they only move when you play a minigame or answer a question in an episode — right answers lift a meter, wrong ones lower it. Play someone's game five times in one day and their love goes up 2%.)</span></p>
        <div class="meters" id="meter-list">
          ${meterKeys(c).map(k => meterHTML(c, k)).join('')}
        </div>
        <div class="meter-status" id="meter-status"></div>
        <p class="mood-line hand" id="mood-line" hidden></p>
        ${c.taken ? `<p class="pop-note meter-only-note">${esc(c.name)} is with ${esc(c.taken)} — no love meter, but hate and friendship still count.</p>` : ((c.cat === 'activators' || c.cat === 'other') ? `<p class="pop-note meter-only-note">${esc(c.name)} can't be dated — no love meter, but hate and friendship still count.</p>` : '')}
      </section>

      <section class="card stitched rel-card" id="rel-card" hidden></section>

      <section class="card stitched room-card" id="room-card"></section>

      ${s ? `<section class="card stitched where-card">
        <div class="where-text">
          <h2 class="section-title">${ICON.star('ico-title')} On the map</h2>
          <p class="mini-lead">${esc(s.name)}</p>
          <p class="about">${esc(s.desc)}</p>
          <a class="btn ghost" href="town.html?place=${s.id}">See the place on the town map ${ICON.arrow('ico-arrow')}</a>
        </div>
        <div class="where-crop" data-x="${s.x}" data-y="${s.y}" data-zoom="3.6" style="background-image:url('assets/map.jpg')"></div>
      </section>` : `<section class="card stitched where-missing">
        <h2 class="section-title">${ICON.star('ico-title')} On the map</h2>
        <p class="mini-lead">No place on the map yet</p>
        <p class="about">${esc(c.hangouts || 'No home has been written down for ' + c.name + ' yet.')}</p>
        <a class="btn ghost" href="town.html">Open the town map ${ICON.arrow('ico-arrow')}</a>
      </section>`}
    `;

    // portrait expression switcher (the full body now sits right below, no click needed)
    let currentVariant = 'calm';
    $$('.thumb', root).forEach(btn => btn.addEventListener('click', () => {
      $$('.thumb', root).forEach(b => b.classList.toggle('is-on', b === btn));
      currentVariant = btn.dataset.variant;
      const pb = $('#portrait-big');
      if (pb) pb.innerHTML = portrait(c, { variant: currentVariant });
    }));

    function refreshStatus() {
      const f = getMeter(c.id, 'friendship');
      const l = (c.cat === 'activators' || c.cat === 'other' || c.taken) ? null : getMeter(c.id, 'love');
      const h = getMeter(c.id, 'hate');
      const bits = [];
      if (!c.room) bits.push(`<span class="status-tag">No room to unlock yet</span>`);
      else if (f > 50) bits.push(`<span class="status-tag ok">${ICON.star('ico-tiny')} ${esc(c.name)}'s room is unlocked</span>`);
      else { const need = 50 - Math.max(f, 0); bits.push(`<span class="status-tag">${ICON.lock('ico-tiny')} Friendship +50% unlocks the room <em>(${need > 0 ? need + '% to go' : 'almost there'})</em></span>`); }
      if (l !== null && l > 50) bits.push(`<span class="status-tag ok">${ICON.heart('ico-tiny')} Listens to you more</span>`);
      if (l !== null && l < -50) bits.push(`<span class="status-tag bad">${ICON.cloud('ico-tiny')} Avoids you</span>`);
      if (h > 50) bits.push(`<span class="status-tag bad">${ICON.cloud('ico-tiny')} Turns mean</span>`);
      const fadeUntil = hateDecayUntil(c.id);
      if (fadeUntil > Date.now()) { const mins = Math.max(1, Math.ceil((fadeUntil - Date.now()) / 60000)); bits.push(`<span class="status-tag">${ICON.cloud('ico-tiny')} Hate fades back to 0% in ${mins} min</span>`); }
      $('#meter-status').innerHTML = bits.join('');

      // room card
      const unlocked = f > 50;
      const prog = clamp(f, 0, 100);
      const rcEl = $('#room-card');
      rcEl.style.display = c.room ? '' : 'none';
      rcEl.innerHTML = !c.room ? '' : unlocked
        ? `<div class="room-unlocked">
             <div class="room-text">
               <span class="pill pill-free">✧ Room unlocked</span>
               <h2 class="section-title">${esc(c.name)}'s room</h2>
               <p class="about">${esc(roomOf(c).desc)}</p>
               <a class="btn primary" href="room.html?id=${c.id}">Visit the room ${ICON.arrow('ico-arrow')}</a>
             </div>
             <div class="room-crop" style="filter:${roomOf(c).filter}"><img src="${roomOf(c).img}" alt=""></div>
           </div>`
        : `<div class="room-locked">
             <div class="lock-badge">${ICON.lock('ico-lock')}</div>
             <div class="room-text">
               <h2 class="section-title">${esc(c.name)}'s room</h2>
               <p class="about">Rooms open when friendship passes +50%. Right now ${esc(c.name)} is at <b>${f > 0 ? '+' : ''}${f}%</b>.</p>
               <div class="prog"><div class="prog-fill" style="width:${prog}%"></div><span class="prog-mark" style="left:50%"></span></div>
               <p class="hand">a door only opens from the inside… or at +50%</p>
             </div>
           </div>`;

      // mood line when hate passes +50%
      const moodEl = $('#mood-line');
      if (moodEl) {
        if (h > 50) {
          moodEl.hidden = false;
          moodEl.textContent = (typeof MEAN !== 'undefined' && MEAN[c.id]) ? MEAN[c.id] : `${c.name} turns their back on you.`;
        } else { moodEl.hidden = true; moodEl.textContent = ''; }
      }

      // relationship card (love over +80% / dating)
      const relEl = $('#rel-card');
      const canLove = !c.taken && (c.cat === 'girls' || c.cat === 'boys');
      const lv = canLove ? getMeter(c.id, 'love') : null;
      const relState = relOf(c.id);
      const partners = partnerIds();
      const partnerNames = partners.map(id => (CHAR_BY_ID[id] || {}).name).filter(Boolean);
      if (!canLove || (relState !== 'dating' && (lv === null || lv <= 80))) {
        relEl.hidden = true; relEl.innerHTML = '';
      } else {
        relEl.hidden = false;
        if (relState === 'dating') {
          relEl.innerHTML = `
            <div class="rel-inner">
              <span class="rel-badge">${ICON.heart('ico-tiny')} relationship badge · dating</span>
              <h2 class="section-title">${esc(c.name)} &amp; you</h2>
              <p class="about">${esc(c.name)} is your partner — love is at <b>${lv > 0 ? '+' : ''}${lv}%</b>. You can date <b>two people at a time</b>: right now you are with ${partnerNames.map(esc).join(' and ')}.</p>
              <div class="btn-row"><button class="btn ghost" type="button" id="rel-break">Break up</button></div>
            </div>`;
          $('#rel-break').addEventListener('click', () => { setRel(c.id, null); refreshStatus(); });
        } else {
          const declined = relState === 'declined';
          relEl.innerHTML = `
            <div class="rel-inner">
              <span class="rel-badge soon">${ICON.heart('ico-tiny')} love over +80%</span>
              <h2 class="section-title">${esc(c.name)} is in love with you</h2>
              <p class="about">${declined ? `You denied it — but ${esc(c.name)} has not stopped hoping.` : `${esc(c.name)} wants to be with you. You can deny it, or say yes — but you can only date two people at a time.`}${partners.length >= MAX_PARTNERS ? ` <b>You are already with ${partnerNames.map(esc).join(' and ')}.</b>` : ''}</p>
              <div class="btn-row">
                <button class="btn primary" type="button" id="rel-yes">${declined ? 'Say yes after all' : 'Be a couple'}</button>
                ${declined ? '' : '<button class="btn ghost" type="button" id="rel-no">Deny it</button>'}
              </div>
              <p class="hand rel-msg" id="rel-msg" hidden></p>
            </div>`;
          const msg = $('#rel-msg');
          const yes = $('#rel-yes');
          if (yes) yes.addEventListener('click', () => {
            if (partnerIds().length >= MAX_PARTNERS) {
              msg.hidden = false;
              msg.textContent = `You can only date two people at a time — you're already with ${partnerNames.map(esc).join(' and ')}.`;
              return;
            }
            setRel(c.id, 'dating'); refreshStatus();
          });
          const no = $('#rel-no');
          if (no) no.addEventListener('click', () => { setRel(c.id, 'declined'); refreshStatus(); });
        }
      }
      const rpEl = $('#rel-pill');
      if (rpEl) rpEl.hidden = relState !== 'dating';
    }

    refreshStatus();
    positionCrops(root);
    document.addEventListener('nowhere:meters', refreshStatus);
    document.addEventListener('nowhere:relations', refreshStatus);
  }

  /* ============================================================
     PAGE: ROOM (gated)
     ============================================================ */
  function initRoom() {
    const root = $('#room-page');
    const c = CHAR_BY_ID[params.get('id')];
    if (!c) { location.replace('characters.html'); return; }
    if (!c.room) {
      root.innerHTML = `
        <div class="crumbs"><a href="character.html?id=${c.id}">← Back to ${esc(c.name)}</a></div>
        <div class="card stitched locked-page">
          <h1 class="section-title">${esc(c.name)} doesn't have a room</h1>
          <p class="about">Not everyone in Nowhere has a door that opens — ${esc(c.name)} lives somewhere you can't visit yet.</p>
          <a class="btn primary" href="character.html?id=${c.id}">Back to ${esc(c.name)}'s profile</a>
        </div>`;
      return;
    }
    document.title = `${c.name}'s room — The Town of Nowhere`;
    const f = getMeter(c.id, 'friendship');
    const rm = roomOf(c);
    if (f <= 50) {
      const prog = clamp(f, 0, 100);
      root.innerHTML = `
        <div class="crumbs"><a href="character.html?id=${c.id}">← Back to ${esc(c.name)}</a></div>
        <div class="card stitched locked-page">
          <div class="lock-badge big">${ICON.lock('ico-lock')}</div>
          <h1 class="section-title">${esc(c.name)}'s room is still locked</h1>
          <p class="about">Friendship has to pass <b>+50%</b> before ${esc(c.name)} lets you in. You are at <b>${f > 0 ? '+' : ''}${f}%</b>.</p>
          <div class="prog"><div class="prog-fill" style="width:${prog}%"></div><span class="prog-mark" style="left:50%"></span></div>
          <p class="hand">go back and move the friendship star a little further</p>
          <a class="btn primary" href="character.html?id=${c.id}">Back to ${esc(c.name)}'s profile</a>
        </div>`;
      return;
    }
    root.innerHTML = `
      <div class="crumbs"><a href="character.html?id=${c.id}">← Back to ${esc(c.name)}</a></div>
      <header class="room-head">
        <span class="pill pill-free">✧ Room unlocked · friendship ${f > 0 ? '+' : ''}${f}%</span>
        <h1 class="room-title">${esc(c.name)}'s room</h1>
        <p class="room-sub">${esc(rm.desc)}</p>
      </header>
      <div class="room-view card stitched">
        <div class="room-art" style="filter:${rm.filter}"><img src="${rm.img}" alt="Illustration of ${esc(c.name)}'s room"></div>
        <div class="room-side">
          <div class="room-soul">${flame(c, 'flame-sm')}</div>
          <h2 class="section-title">Things you notice</h2>
          <ul class="notice-list">
            ${rm.notes.slice(0, 3).map(n => `<li>${ICON.star('ico-tiny')} ${esc(n)}</li>`).join('')}
          </ul>
          ${rm.credit ? `<p class="hand room-credit">placeholder room art — ${esc(c.name)}'s real room is still being decorated</p>` : ''}
        </div>
      </div>`;
  }

  /* ---------------- boot ---------------- */
  /* ---------------- minigame pages wear the painting of their place ---------------- */
  function applyPlaceBg() {
    const b = document.body;
    const pid = b.getAttribute('data-place');
    let url = b.getAttribute('data-bg') || '';
    if (!url && pid && typeof SPOTS !== 'undefined') {
      const sp = SPOTS.find(s => s.id === pid);
      if (sp) url = sp.art || (sp.arts && sp.arts[0]) || '';
    }
    if (!url) return;
    b.classList.add('has-place-bg');
    /* absolute URL: a CSS var inside style.css would resolve against /css/ */
    b.style.setProperty('--place-art', `url("${new URL(url, location.href).href}?v=${IMG_V}")`);
  }

  /* ---------------- the town tune: plays in the background on every page ---------------- */
  const MUSIC_KEY = 'town-of-nowhere-music-v1';
  const MUSIC_START_KEY = 'town-of-nowhere-music-start';
  const MUSIC_VIDEO = '27ziQuZFBHk';
  function mountMusic() {
    if (document.getElementById('music-widget')) return;
    const wasOn = localStorage.getItem(MUSIC_KEY) === '1';
    const el = document.createElement('div');
    el.id = 'music-widget';
    el.className = 'music-widget';
    el.innerHTML = `
      <a class="music-now" id="music-now" href="https://youtu.be/${MUSIC_VIDEO}" target="_blank" rel="noopener" hidden>♪ Wayfarer’s Town — Francis Bonin Music ↗</a>
      <button class="music-btn" id="music-toggle" type="button" aria-pressed="false" aria-label="Play the town tune" title="Play the town tune"><span class="music-ico" aria-hidden="true">♪</span><span class="music-label">play the town tune</span></button>
      <iframe class="music-frame" id="music-frame" src="" title="Town tune: Wayfarer’s Town — Francis Bonin Music" allow="autoplay; encrypted-media" tabindex="-1" aria-hidden="true"></iframe>`;
    document.body.appendChild(el);
    const btn = el.querySelector('#music-toggle');
    const btnIco = btn.querySelector('.music-ico');
    const btnLabel = btn.querySelector('.music-label');
    const setMusicBtn = (ico, label, aria) => {
      if (btnIco) btnIco.textContent = ico;
      if (btnLabel) btnLabel.textContent = label;
      btn.setAttribute('aria-label', aria);
      btn.setAttribute('title', aria);
    };
    const now = el.querySelector('#music-now');
    const frame = el.querySelector('#music-frame');
    const load = (offset) => {
      frame.src = `https://www.youtube.com/embed/${MUSIC_VIDEO}?autoplay=1&rel=0&modestbranding=1&playsinline=1${offset ? '&start=' + offset : ''}`;
    };
    const start = (offset) => {
      load(offset || 0);
      setMusicBtn('♫', 'town tune on — tap to stop', 'Stop the town tune');
      btn.setAttribute('aria-pressed', 'true');
      now.hidden = false;
    };
    const stop = () => {
      frame.src = '';
      setMusicBtn('♪', 'play the town tune', 'Play the town tune');
      btn.setAttribute('aria-pressed', 'false');
      now.hidden = true;
      localStorage.setItem(MUSIC_KEY, '0');
    };
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') { stop(); return; }
      localStorage.setItem(MUSIC_KEY, '1');
      localStorage.setItem(MUSIC_START_KEY, String(Date.now()));
      start(0);
    });
    if (wasOn) {
      // pick the tune up where it left off, so it feels like one long background song
      const startedAt = Number(localStorage.getItem(MUSIC_START_KEY) || Date.now());
      let elapsed = Math.floor((Date.now() - startedAt) / 1000);
      if (!isFinite(elapsed) || elapsed < 0 || elapsed > 3550) { elapsed = 0; localStorage.setItem(MUSIC_START_KEY, String(Date.now())); }
      start(elapsed);
    }
  }

  function init() {
    applyHateDecay();
    applyPlaceBg();
    mountMusic();
    const page = document.body.dataset.page;
    mountHeader(page);
    mountFooter();
    if (page === 'apartment') initApartment();
    if (page === 'town') initTown();
    if (page === 'characters') initCharacters();
    if (page === 'character') initCharacter();
    if (page === 'room') initRoom();
  }

  return { init, portrait, flame, miniPortrait, openModal, closeModal, placeModal, isUnlocked, getMeter, setMeter, trackPlay, toast, getFace, getFaceGender, youPronouns, unlockedCount, ICON, $, $$, relOf, isDating, partnerIds, setRel, MAX_PARTNERS,
           profileCurrent, profileList, openPlayersModal, gameSave, gameLoad, gameClear, gameTrack, gameOver };
})();

// expose App on window too — minigames written as IIFEs read window.App (App is a lexical const otherwise)
window.App = App;

document.addEventListener('DOMContentLoaded', App.init);
