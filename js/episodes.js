/* ============================================================
   MY EPISODE — the story chapters, with choice points that move
   meters. Right answers lift a meter; wrong answers lower it
   (or add hate). Nothing else on the site can move a meter by
   hand any more — only minigames and these choices.
   ============================================================ */
(() => {
  const listEl = document.getElementById('ep-list');
  const card = document.getElementById('ep-player-card');
  const root = document.getElementById('ep-player');
  if (!listEl || !root) return;
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const nameOf = (id) => (CHAR_BY_ID[id] && CHAR_BY_ID[id].name) || id;
  const spotOf = (id) => (typeof SPOT_BY_ID !== 'undefined' && id) ? SPOT_BY_ID[id] : null;
  const spotArt = (sp) => sp ? (sp.art || (sp.arts && sp.arts[0]) || 'assets/map.jpg') : 'assets/map.jpg';
  const KEY = 'town-of-nowhere-episodes-v1';
  const loadSeen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const markSeen = (id) => { const s = loadSeen(); s[id] = true; localStorage.setItem(KEY, JSON.stringify(s)); };

  const EPISODES = [
    {
      id: 1, title: 'The Bus That Stops Nowhere', sub: 'chapter one — meet everyone, then choose who you want to know better', ready: true,
      beats: [
        { kind: 'place', place: 'fountain', text: 'You step off the bus and the road leads you into a little square. A stone fountain is running in the middle of it, and it seems like everyone in town is looking at you.' },
        { who: 'flynn', place: 'fountain', mood: 'calm', text: 'You picked the right bus. Most people get off a stop early and never find us at all.' },
        { who: 'flynn', place: 'fountain', mood: 'calm', text: 'This is Nowhere. Population: everyone. Nobody here is surprised to see you.', prompt: 'What do you say?',
          options: [
            { label: '“I was looking for somewhere quiet.”', ok: true, mood: 'happy',
              reply: '“Then you came to the right place. Quiet is the one thing Nowhere has plenty of.”',
              fx: [['flynn', 'friendship', 3]] },
            { label: '“Is this even a real town?”', ok: false, mood: 'calm',
              reply: '“It’s a town the way a dream is a night’s sleep. Roughly.” He doesn’t look offended. Much.',
              fx: [['flynn', 'friendship', -2], ['flynn', 'hate', 2]] },
          ] },
        { kind: 'place', place: 'bubble-tea', text: 'You walk on across the square and up the street, past the Bubble Tea shop — and someone comes marching straight out of it.' },
        { who: 'maggie', place: 'bubble-tea', mood: 'calm', text: 'A woman in a bubble tea apron is marching up the street with a white goose under one arm. “That order has been cold for ten minutes!” She stops right in front of you.', prompt: 'What do you do?',
          options: [
            { label: '“I’ll walk it back to the counter with you.”', ok: true, mood: 'happy',
              reply: '“Oh — a useful one! Thank you.” The goose glares at you, but Maggie beams.',
              fx: [['maggie', 'friendship', 3]] },
            { label: '“I’m not getting involved.”', ok: false, mood: 'calm',
              reply: '“Smart,” Maggie says, in a tone that means the opposite. The goose honks once, on purpose.',
              fx: [['maggie', 'hate', 2]] },
          ] },
        { kind: 'place', place: 'fountain', text: 'You walk back down to the square. At the fountain a librarian has taken the bench with a book open on her knee.' },
        { who: 'talia', place: 'fountain', mood: 'calm', text: 'At the fountain a librarian is reading with one finger marking her place. “Quiet in the stacks,” she says to nobody. “I mean — the square.” She glances up at you.', prompt: 'What do you say?',
          options: [
            { label: '“What are you reading?”', ok: true, mood: 'happy',
              reply: '“A book about doors,” Talia says, and turns the cover so you can see it. “It’s… not for everyone.”',
              fx: [['talia', 'friendship', 3]] },
            { label: 'Say nothing and look at the water.', ok: false, mood: 'calm',
              reply: 'Talia goes back to her page. “Hm,” she says, which could be anything.',
              fx: [['talia', 'friendship', -1]] },
          ] },
        { kind: 'place', place: 'town-hall', text: 'Then you walk up the hill towards the Town Hall, whose clock runs four minutes fast — and someone is waiting in the doorway.' },
        { who: 'orion', place: 'town-hall', mood: 'calm', text: 'In the Town Hall doorway a tall wizard with a toad on his shoulder looks you up and down. “A newcomer. Do you have money?”', prompt: 'What do you say?',
          options: [
            { label: '“Not yet — but I intend to earn some.”', ok: true, mood: 'happy',
              reply: 'Orion laughs, and his toad blinks. “Earn it at my bank, then. Or at my desk — I have a ledger that needs a brave soul.”',
              fx: [['orion', 'friendship', 3]] },
            { label: '“That’s none of your business.”', ok: false, mood: 'calm',
              reply: '“Everything in this town is my business,” Orion says. “Peasant.” He writes something down.',
              fx: [['orion', 'hate', 2]] },
          ] },
        { kind: 'place', place: 'flinns-tavern', text: 'The light goes gold. You walk back past the fountain and up to the tavern on the corner, where the windows are already warm.' },
        { who: 'flynn', place: 'flinns-tavern', mood: 'happy', text: 'Not bad for a first afternoon. Come back to the bistro and I’ll pour you something hot.' },
      ],
    },
    { id: 2, title: 'The Fountain at Noon', sub: 'chapter two — everyone in town has an opinion about your wish', ready: false },
    { id: 3, title: 'A Door Left Open', sub: 'chapter three — the first room you are let into', ready: false },
  ];

  /* ---------------- the chapter list is only shown between episodes ---------------- */
  const listWrap = document.querySelector('.window-wrap');
  const listEl2 = listWrap;
  function hideList() { if (listWrap) listWrap.hidden = true; }
  function showList() { if (listWrap) listWrap.hidden = false; }
  window.EPISODE_VIEW = { hideList, showList, refresh: () => renderList() };

  /* ---------------- the list ---------------- */
  function renderList() {
    const seen = loadSeen();
    listEl.innerHTML = EPISODES.map(ep => `
      <div class="ep-row">
        <span class="ep-num">${ep.id}</span>
        <span class="ep-text">
          <span class="ep-title">${esc(ep.title)}</span>
          <span class="ep-sub">${esc(ep.sub)}</span>
        </span>
        ${ep.ready
          ? `<button class="btn primary ep-play" type="button" data-ep="${ep.id}">${(ep.id === 1 && window.EP1) ? (window.EP1.inProgress() ? 'Continue' : (window.EP1.finished() ? 'Play again' : 'Play')) : (seen[ep.id] ? 'Play again' : 'Play')}</button>`
          : '<span class="ep-chip">in progress</span>'}
      </div>`).join('');
    listEl.querySelectorAll('.ep-play').forEach(b => b.addEventListener('click', () => {
      const ep = EPISODES.find(e => e.id === parseInt(b.dataset.ep, 10));
      if (ep.id === 1 && window.EP1) { window.EP1.start(); return; }
      startEpisode(ep);
    }));
  }

  /* ---------------- the player ---------------- */
  let S = null;
  const crownEl = document.getElementById('ep-crown');

  const isActivator = (id) => { const c = CHAR_BY_ID[id]; return !!(c && c.cat === 'activators'); };
  const cutoutOf = (id) => `assets/cutouts/${id}.webp?v=267`;
  const BODY_BASE = 62.5;
  const HIP = 0.94;
  const FULL_BODY_CAP = 100;
  const figureH = (id) => {   // % of the scene's height (shared HEIGHTS ladder in data.js)
    const scale = (typeof HEIGHTS !== 'undefined' && HEIGHTS[id]) || 1;
    const body = BODY_BASE * scale;
    return Math.round(Math.min(body * HIP, FULL_BODY_CAP) * 10) / 10;
  };

  function setCrown(sp) {
    if (!crownEl) return;
    crownEl.style.display = '';
    if (!sp) { crownEl.innerHTML = ''; crownEl.style.backgroundImage = ''; return; }
    crownEl.style.backgroundImage = `url('${spotArt(sp)}')`;
    crownEl.innerHTML = `<span class="ep-crown-tag">you are in ${esc(sp.name)}</span>
      <a class="ep-crown-link" href="place.html?id=${sp.id}">see the place →</a>`;
  }

  function startEpisode(ep) {
    const seen = loadSeen();
    hideList();
    S = { ep, i: 0, step: 'line', chosen: null, log: [], here: null, replay: !!seen[ep.id] };
    card.hidden = false;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    renderBeat();
  }

  function applyFx(fx) {
    (fx || []).forEach(([id, key, d]) => {
      const before = App.getMeter(id, key);
      App.setMeter(id, key, before + d);
      const after = App.getMeter(id, key);
      S.log.push({ id, key, d, before, after });
    });
  }

  function fxText(d, key) {
    const label = key === 'friendship' ? 'friendship' : key;
    return `${d > 0 ? '+' : ''}${d}% ${label}`;
  }

  /* the scene: the place painting + the person you are talking to, standing in it */
  function sceneHTML(beat, opts) {
    const sp = spotOf(S.here);
    const art = spotArt(sp);
    const walk = !!opts.walk;
    const whoId = opts.who || null;
    const who = whoId ? CHAR_BY_ID[whoId] : null;
    const name = sp ? sp.name : 'nowhere';
    return `
      <div class="ep-scene-stage${walk ? ' is-walk' : ''}">
        <img class="ep-scene-photo" src="${esc(art)}" alt="${esc(name)}">
        ${walk
          ? `<span class="ep-walk-tag"><span class="ep-walk-dots"><i></i><i></i><i></i></span>walking to ${esc(name)}…</span>`
          : `${who ? `<div class="ep-crowd"><figure class="ep-figure" style="--h:${figureH(whoId)}%"><img src="${cutoutOf(whoId)}" alt="${esc(who.name)}" onerror="this.closest('.ep-figure').style.display='none'"></figure></div>` : ''}
             ${sp ? `<a class="ep-scene-tag" href="place.html?id=${sp.id}">${esc(name)}</a>` : ''}`}
      </div>`;
  }

  function renderPlaceBeat(beat) {
    const sp = spotOf(beat.place);
    const name = sp ? sp.name : 'nowhere';
    root.innerHTML = `
      <div class="bq-stage ep-stage">
        <div class="lg-top">
          <span class="rel-badge soon">${esc(S.ep.title)} · walking</span>
        </div>
        ${S.replay ? `<p class="ep-replay-note hand">Replay — you've played this chapter before, so your answers won't move any meters this time.</p>` : ''}
        ${sceneHTML(beat, { walk: true })}
        <p class="ep-line">${esc(beat.text)}</p>
        <div class="btn-row">
          ${beat.place ? `<a class="btn ghost" href="place.html?id=${beat.place}">See ${esc(name)}</a>` : ''}
          <button class="btn primary" type="button" id="ep-next">Keep walking →</button>
        </div>
      </div>`;
    document.getElementById('ep-next').addEventListener('click', () => { S.i++; renderBeat(); });
  }

  function renderBeat() {
    const ep = S.ep;
    const beat = ep.beats[S.i];
    if (!beat) { renderEnd(); return; }

    // the crown at the top of the episode only changes when the place changes
    if (beat.place && beat.place !== S.here) { S.here = beat.place; setCrown(spotOf(S.here)); }
    if (!S.here && beat.place) { S.here = beat.place; setCrown(spotOf(S.here)); }

    if (beat.kind === 'place') { renderPlaceBeat(beat); return; }

    const c = CHAR_BY_ID[beat.who];
    const showingOptions = S.step === 'line' && beat.options;
    const reply = S.step === 'reply' ? S.chosen : null;
    const mood = reply ? (reply.mood || 'happy') : (beat.mood || 'calm');
    const text = reply ? reply.reply : beat.text;
    const last = S.i >= ep.beats.length - 1;

    root.innerHTML = `
      <div class="bq-stage ep-stage">
        <div class="lg-top">
          <span class="rel-badge soon">${esc(ep.title)} · beat ${S.i + 1} of ${ep.beats.length}</span>
          ${S.log.length ? `<span class="lg-tally">meters moved: ${S.log.length}</span>` : ''}
        </div>
        ${S.replay ? `<p class="ep-replay-note hand">Replay — you've played this chapter before, so your answers won't move any meters this time.</p>` : ''}
        ${sceneHTML(beat, { who: beat.who })}
        <div class="ep-talk">
          <div class="ep-bubble">
            <span class="ep-who">${esc(c ? c.name : 'Nowhere')}</span>
            <p class="ep-line">${esc(text)}</p>
          </div>
          ${reply ? (S.replay
            ? `<div class="ep-fx"><span class="ep-fx-chip is-replay">replay — meters unchanged</span></div>`
            : `<div class="ep-fx">${(reply.fx || []).map(([id, key, d]) => `<span class="ep-fx-chip ${d > 0 ? 'is-up' : 'is-down'}">${esc(nameOf(id))} ${fxText(d, key)}</span>`).join(' ')}</div>`) : ''}
        </div>
        ${showingOptions ? `
          <p class="hand ep-prompt">${esc(beat.prompt || 'What do you do?')}</p>
          <div class="ep-choices" id="ep-choices">
            ${beat.options.map((o, i) => `<button class="ep-choice" type="button" data-i="${i}">${esc(o.label)}</button>`).join('')}
          </div>
          <p class="bq-meta">Choose carefully — the right answer lifts a meter, the wrong one lowers it.</p>`
        : `<div class="btn-row"><button class="btn primary" type="button" id="ep-next">${last && reply ? 'Finish the episode' : 'Next →'}</button></div>`}
      </div>`;

    if (showingOptions) {
      root.querySelectorAll('.ep-choice').forEach(b => b.addEventListener('click', () => {
        S.chosen = beat.options[parseInt(b.dataset.i, 10)];
        if (!S.replay) applyFx(S.chosen.fx);
        S.step = 'reply';
        renderBeat();
      }));
      return;
    }
    const next = document.getElementById('ep-next');
    if (next) next.addEventListener('click', () => {
      if (S.step === 'reply') {
        S.step = 'line';
        S.chosen = null;
        if (S.i >= ep.beats.length - 1) { renderEnd(); return; }
        S.i++;
      } else {
        S.i++;
      }
      renderBeat();
    });
  }

  function renderEnd() {
    const ep = S.ep;
    markSeen(ep.id);
    const rows = S.log.map(l => `<li><b>${esc(nameOf(l.id))}</b> ${fxText(l.d, l.key)} <span class="hand">(${l.before > 0 ? '+' : ''}${l.before}% → ${l.after > 0 ? '+' : ''}${l.after}%)</span></li>`).join('');
    root.innerHTML = `
      <div class="bq-stage bq-react">
        <span class="rel-badge">end of ${esc(ep.title)}</span>
        <h2 class="section-title">The afternoon ends at the fountain.</h2>
        <p class="about">${S.replay
          ? "Replay — you've seen this chapter before, so you can try the other answers without anything changing."
          : "That's chapter one. Your answers moved these meters:"}</p>
        ${S.replay
          ? '<p class="hand">No meter was changed this time — replays never move meters.</p>'
          : (rows ? `<ul class="ep-log">${rows}</ul>` : '<p class="about">Nothing moved this time.</p>')}
        <p class="hand">Meters only move the first time you play an episode, and in the minigames — nobody can drag them by hand.</p>
        <div class="btn-row">
          <button class="btn primary" type="button" id="ep-again">Play the episode again</button>
          <button class="btn ghost" type="button" id="ep-back-chapters">← all chapters</button>
          <a class="btn ghost" href="town.html">Back to the town</a>
        </div>
      </div>`;
    document.getElementById('ep-again').addEventListener('click', () => startEpisode(ep));
    const bk = document.getElementById('ep-back-chapters');
    if (bk) bk.addEventListener('click', () => { card.hidden = true; if (crownEl) crownEl.style.display = 'none'; showList(); renderList(); if (listWrap) listWrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    renderList();
  }

  document.addEventListener('nowhere:ep1', renderList);   /* episode one finished → refresh the list */
  renderList();
})();
