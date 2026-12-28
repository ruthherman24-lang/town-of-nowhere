/* ============================================================
   PETS — daily presents & the gift box in your room
   · Talking to animals is a power the MC gets later (from Astra),
     but pets already keep friendship / hate meters that stop at ±50.
   · Once a pet likes you (friendship ≥ 25) it sometimes brings a
     present — once per real day. The present is an object or money
     (never more than $5).
   · Presents go in a box in your room, each with the pet's name
     attached.
   ============================================================ */
(() => {
  const METERS = 'town-of-nowhere-meters-v1';
  const WALLET = 'town-of-nowhere-wallet-v1';
  const BOX = 'town-of-nowhere-gift-box-v1';
  const DAYKEY = 'town-of-nowhere-pet-gift-day-v1';
  const ABILITY = 'town-of-nowhere-animal-ability-v1';   // set when Astra's power lets you talk to animals (later episode); Rosie then gives you the box
  const BOX_OPEN = 'town-of-nowhere-pet-box-open-v1';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const today = () => new Date().toISOString().slice(0, 10);

  const readMeters = () => { try { return JSON.parse(localStorage.getItem(METERS) || '{}') || {}; } catch (e) { return {}; } };
  const getMeter = (id, k) => { const m = readMeters(); return (m[id] && m[id][k]) || 0; };
  const getWallet = () => Math.max(0, parseInt(localStorage.getItem(WALLET) || '0', 10) || 0);
  const readBox = () => { try { return JSON.parse(localStorage.getItem(BOX) || '[]') || []; } catch (e) { return []; } };
  const saveBox = (b) => { try { localStorage.setItem(BOX, JSON.stringify(b)); } catch (e) {} };

  // trinkets Ruth drew: three per pet type, each attached to the pet that owns it
  const PET_TRINKET = {
    sunny: 'bunny', spooky: 'bat', lucky: 'bat2', opium: 'moth', sweetbell: 'chihuahua',
    tapioca: 'goose', mimi: 'mouse', sharlby: 'fish', star: 'cat', loony: 'cat2',
    goldie: 'dog', voidy: 'cat3', wizard: 'owl', trevor: 'ferret2'
  };
  const TRINKET_TEXT = {
    bunny: 'a bunny trinket', cat: 'a cat trinket', cat2: 'a cat trinket', cat3: 'a cat trinket',
    ferret: 'a ferret trinket', fish: 'a fish trinket', dog: 'a retriever trinket',
    chihuahua: 'a chihuahua trinket', goose: 'a goose trinket', mouse: 'a mouse trinket',
    owl: 'an owl trinket', moth: 'a moth trinket', bat: 'a bat trinket', bat2: 'a bat trinket', ferret2: 'a ferret trinket'
  };
  const trinketOf = (p) => (p && PET_TRINKET[p.id]) || null;

  const OBJECTS = [
    'a smooth river stone with a paw print pressed into it',
    'a blue feather, still soft',
    'a tiny acorn with a smiley drawn on',
    'a ribbon bow, slightly chewed',
    'a pressed four-leaf clover',
    'a shell you can hear the lake in',
    'a red button, warm from someone\'s pocket',
    'a marble that changes colour when you shake it',
    'a dried wildflower in a folded paper',
    'a little bell from an old collar',
    'a pearl from the lake shore'
  ];

  const pets = () => (typeof PETS !== 'undefined' ? PETS : []);
  const petById = (id) => pets().find(p => p.id === id) || null;

  function rollGift() {
    const day = today();
    let rec = null;
    try { rec = JSON.parse(localStorage.getItem(DAYKEY) || 'null'); } catch (e) {}
    if (rec && rec.day === day) return rec;           // already handled today

    const liked = pets().filter(p => getMeter(p.id, 'friendship') >= 25);
    let out = { day, done: true, pet: null, gift: null };
    if (liked.length) {
      // deterministic pick + 65 % chance so it is a "sometimes"
      const seedNum = parseInt(day.replace(/-/g, ''), 10);
      const p = liked[seedNum % liked.length];
      const roll = Math.floor(Math.random() * 100);
      if (roll < 60) {
        const money = 1 + ((seedNum + 7) % 5);     // 1 … 5
        const tk = trinketOf(p);
        const pick = (seedNum + 3) % 10;
        if (p.id === 'daedalus') out = { day, done: true, pet: p.id, gift: { type: 'money', amount: money } };   // Daedalus only ever brings money
        else if (tk && pick < 5) out = { day, done: true, pet: p.id, gift: { type: 'trinket', key: tk, text: TRINKET_TEXT[tk] || 'a little trinket' } };
        else if (pick < 8) out = { day, done: true, pet: p.id, gift: { type: 'object', text: OBJECTS[(seedNum + 3) % OBJECTS.length] } };
        else out = { day, done: true, pet: p.id, gift: { type: 'money', amount: money } };
      }
    }
    try { localStorage.setItem(DAYKEY, JSON.stringify(out)); } catch (e) {}
    return out;
  }

  function applyGift(rec) {
    if (!rec || !rec.gift || rec.applied) return;
    if (rec.gift.type === 'money') {
      const v = Math.min(5, Math.max(1, rec.gift.amount | 0));
      try { localStorage.setItem(WALLET, String(getWallet() + v)); } catch (e) {}
    }
    const box = readBox();
    box.push({ pet: rec.pet, type: rec.gift.type, key: rec.gift.key || null, text: rec.gift.type === 'money' ? ('$' + Math.min(5, Math.max(1, rec.gift.amount | 0))) : rec.gift.text, day: rec.day });
    saveBox(box);
    rec.applied = true;
    try { localStorage.setItem(DAYKEY, JSON.stringify(rec)); } catch (e) {}
  }

  /* ---------- the cute note pop-up ---------- */
  function showNote(rec) {
    const p = petById(rec.pet);
    if (!p) return;
    const giftLine = rec.gift.type === 'money'
      ? `It brought you <b>$${Math.min(5, Math.max(1, rec.gift.amount | 0))}</b> — dropped it right on your step.`
      : rec.gift.type === 'trinket'
        ? `It brought you <b>${esc(rec.gift.text)}</b>. <img class="pet-note-trinket" src="assets/pets/trinket-${esc(rec.gift.key)}.png?v=1" alt="trinkets">`
        : `It brought you <b>${esc(rec.gift.text)}</b>.`;
    const wrap = document.createElement('div');
    wrap.className = 'pet-note-back';
    wrap.innerHTML = `
      <aside class="pet-note" role="dialog" aria-label="A present from ${esc(p.name)}">
        <span class="pet-note-tape"></span>
        <img class="pet-note-face" src="${esc(p.face || p.art || '')}" alt="${esc(p.name)}">
        <p class="hand pet-note-kicker">a little note was under your door…</p>
        <h3>${esc(p.name)} came by</h3>
        <p>Your pet friend ${esc(p.name)} the ${esc(p.species.toLowerCase())} left something for you. ${giftLine}</p>
        <p class="pet-note-box">put it in the box in your room →</p>
        <button class="btn primary" type="button" id="pet-note-ok">Thank you, ${esc(p.name)}</button>
      </aside>`;
    document.body.appendChild(wrap);
    const close = () => { applyGift(rec); wrap.remove(); renderBox(); };
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    $('#pet-note-ok', wrap).addEventListener('click', close);
  }

  /* ---------- the box in your room ---------- */
  const hasAbility = () => { try { return localStorage.getItem(ABILITY) === '1'; } catch (e) { return false; } };
  const isOpen = () => { try { return localStorage.getItem(BOX_OPEN) === '1'; } catch (e) { return false; } };
  const setOpen = (v) => { try { localStorage.setItem(BOX_OPEN, v ? '1' : '0'); } catch (e) {} };

  function renderBox() {
    const host = document.getElementById('gift-box');
    if (!host) return;
    if (!hasAbility()) { host.style.display = 'none'; host.innerHTML = ''; return; }
    host.style.display = '';
    const box = readBox();
    const open = isOpen();
    // unlockable collectables: every trinket type, locked until the pet brings it
    const owned = new Set(readBox().filter(g => g.key).map(g => g.key));
    const colKeys = Array.from(new Set(Object.values(PET_TRINKET))).filter(k => k !== 'ferret');
    const petOf = (k) => { const id = Object.keys(PET_TRINKET).find(id => PET_TRINKET[id] === k); return petById(id) || null; };
    const collected = colKeys.filter(k => owned.has(k)).length;
    host.innerHTML = `
      <h2>The pet box</h2>
      <p class="sec-note">Rosie gave you this box when the animals started talking to you — everything they bring you goes inside, with the name of the pet who left it</p>
      <div class="giftbox-wrap${open ? ' is-open' : ''}">
        <button class="giftbox-btn" type="button" id="giftbox-toggle" aria-expanded="${open}" aria-label="${open ? 'Close the pet box' : 'Open the pet box'}">
          <img class="giftbox-img giftbox-closed" src="assets/pets/giftbox-closed.png?v=1" alt="a closed cream and gold gift box with a sleeping bunny on the lid">
          <img class="giftbox-img giftbox-open" src="assets/pets/giftbox-open.png?v=1" alt="the same gift box open, showing the presents inside">
          <span class="hand giftbox-hint">${open ? 'click the box to close it' : 'click the box to open it'}</span>
        </button>
        <div class="giftbox-panel">
          ${box.length ? `<ul class="pet-box-list">${box.slice().reverse().map(g => {
            const p = petById(g.pet);
            return `<li class="pet-gift card stitched">
              <span class="pet-gift-tag">from ${esc(p ? p.name : g.pet)}</span>
              ${g.key ? `<img class="pet-gift-art" src="assets/pets/trinket-${esc(g.key)}.png?v=1" alt="a ${esc(g.key)} trinket">` : ''}
              <span class="pet-gift-what">${esc(g.text)}</span>
              <span class="pet-gift-day">${esc(g.day)}</span>
            </li>`;
          }).join('')}</ul>` : `<p class="hand giftbox-empty">empty for now — be kind to the pets and one of them will leave you something.</p>`}
        </div>
      </div>
      <div class="trinket-shelf">
        <p class="hand trinket-shelf-title">trinket collection · ${collected} of ${colKeys.length} collected</p>
        <ul class="trinket-grid">
          ${colKeys.map(k => {
            const got = owned.has(k);
            const pp = petOf(k);
            return `<li class="trinket-card${got ? ' is-got' : ' is-locked'}">
              <img src="assets/pets/trinket-${esc(k)}.png?v=1" alt="${got ? esc(TRINKET_TEXT[k] || k) : 'a trinket you have not found yet'}">
              <span class="trinket-name">${got ? esc(TRINKET_TEXT[k] || k) : '? ? ?'}</span>
              ${pp ? `<span class="trinket-pet"><img src="${esc(pp.face || pp.art)}?v=146" alt="${esc(pp.name)}"><span class="trinket-from">${got ? 'from ' : 'comes from '}${esc(pp.name)}</span></span>` : ''}
            </li>`;
          }).join('')}
        </ul>
      </div>`;
    const btn = $('#giftbox-toggle', host);
    if (btn) btn.addEventListener('click', () => {
      const wrap = host.querySelector('.giftbox-wrap');
      const nowOpen = !wrap.classList.contains('is-open');
      setOpen(nowOpen);
      renderBox();
    });
  }

  /* called by the later episode when Astra unlocks the power */
  window.PetBox = {
    unlocked: hasAbility,
    unlock() {
      try { localStorage.setItem(ABILITY, '1'); } catch (e) {}
      renderBox();
      // Rosie hands you the box
      const wrap = document.createElement('div');
      wrap.className = 'pet-note-back';
      wrap.innerHTML = `<aside class="pet-note" role="dialog" aria-label="A gift from Rosie">
        <span class="pet-note-tape"></span>
        <img class="pet-note-boxart" src="assets/pets/giftbox-closed.png?v=1" alt="the gift box Rosie gave you">
        <p class="hand pet-note-kicker">from rosie's flower shop…</p>
        <h3>Rosie gave you a box</h3>
        <p>“If the animals are going to talk to you, you'll need somewhere to keep what they bring. Here — a box of your own.”</p>
        <p class="pet-note-box">it now sits in your room — click it to open it</p>
        <button class="btn primary" type="button" id="pet-note-ok">Thank you, Rosie</button>
      </aside>`;
      document.body.appendChild(wrap);
      wrap.querySelector('#pet-note-ok').addEventListener('click', () => wrap.remove());
    },
    lock() { try { localStorage.removeItem(ABILITY); localStorage.removeItem(BOX_OPEN); } catch (e) {} renderBox(); }
  };

  function boot() {
    if (!document.getElementById('gift-box')) {
      const main = document.querySelector('main.page');
      if (main) {
        const sec = document.createElement('section');
        sec.className = 'home-section';
        sec.id = 'gift-box';
        const hero = main.querySelector('.home-hero');
        if (hero && hero.parentNode === main) main.insertBefore(sec, hero.nextSibling);
        else main.appendChild(sec);   // right under "You live in Nowhere now" 
      }
    }
    renderBox();
    if (!hasAbility()) return;        // gifts only arrive once you can talk to animals
    let rec = null;
    try { rec = JSON.parse(localStorage.getItem(DAYKEY) || 'null'); } catch (e) {}
    if (rec && rec.day === today()) { if (!rec.applied && rec.gift) applyGift(rec); return; }
    rec = rollGift();
    if (rec && rec.gift) showNote(rec);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
