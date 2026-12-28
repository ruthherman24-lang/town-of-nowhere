/* ============================================================
   MAKE YOUR OWN BUBBLE TEA — Maggie's shop menu
   Normal cup: 1 tea + 1 boba — $15
   Double cup: 2 teas + 2 bobas — $20
   Every flavour has its own effect; the cup's effect is the
   combination of what's in it (saved as "how you feel now").
   ============================================================ */
(() => {
  const root = document.getElementById('tm-game');
  if (!root) return;
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  const TEAS = [
    { n: 'Classic black', i: '🫖', fx: 'steady hands' },
    { n: 'Jasmine green', i: '🍃', fx: 'calm nerves' },
    { n: 'Oolong', i: '🍂', fx: 'warm and awake' },
    { n: 'Taro milk', i: '🍠', fx: 'dreamy' },
    { n: 'Thai milk', i: '🧡', fx: 'brave tongue' },
    { n: 'Matcha', i: '🍵', fx: 'a clear head' },
    { n: 'Peach green', i: '🍑', fx: 'sweet mood' },
    { n: 'Lychee green', i: '🌿', fx: 'light on your feet' },
    { n: 'Honey milk', i: '🍯', fx: 'a soothed throat' },
    { n: 'Strawberry milk', i: '🍓', fx: 'fluttering heart' },
    { n: 'Brown sugar milk', i: '🍮', fx: 'molasses-slow time' },
    { n: 'Rose milk', i: '🌹', fx: 'romantic thoughts' },
  ];
  const BOBAS = [
    { n: 'Tapioca pearls', i: '⚫', fx: 'chewy comfort' },
    { n: 'Brown sugar pearls', i: '🟤', fx: 'a sugar rush' },
    { n: 'Popping mango', i: '🟡', fx: 'fizzy surprises' },
    { n: 'Lychee jelly', i: '⚪', fx: 'cool sweet jelly' },
    { n: 'Red bean', i: '🔴', fx: 'old-fashioned warmth' },
    { n: 'Grass jelly', i: '🟩', fx: 'cool as a pond' },
    { n: 'Coffee jelly', i: '🟫', fx: 'extra awake' },
    { n: 'Aloe vera', i: '🟢', fx: 'soothed edges' },
    { n: 'Rainbow pearls', i: '🌈', fx: 'a little luck' },
    { n: 'Cheese foam', i: '🧀', fx: 'rich contentment' },
    { n: 'Mini mochi', i: '🍡', fx: 'a soft landing' },
    { n: 'Crystal boba', i: '💎', fx: 'a sparkling mood' },
  ];

  const EFFECT_KEY = 'town-of-nowhere-tea-effect-v1';
  const PRICE = { normal: 15, double: 20 };

  function loadEffect() { try { return JSON.parse(localStorage.getItem(EFFECT_KEY) || 'null'); } catch (e) { return null; } }
  function saveEffect(obj) { try { localStorage.setItem(EFFECT_KEY, JSON.stringify(obj)); } catch (e) {} }

  const state = { mode: 'normal', teas: [], bobas: [], notice: '', result: null };

  function max() { return state.mode === 'double' ? 2 : 1; }
  function price() { return PRICE[state.mode]; }
  function money() { return window.Orion ? Orion.getWallet() : 0; }

  function currentEffectLine() {
    const e = loadEffect();
    if (!e || !e.fx || !e.fx.length) return '';
    return `You are currently feeling: <b>${esc(e.fx.join(' + '))}</b> — from ${esc(e.teas.join(' + '))} with ${esc(e.bobas.join(' + '))}.`;
  }

  function render() {
    const m = max();
    const chosenTeaFx = state.teas.map(t => TEAS[t].fx);
    const chosenBobaFx = state.bobas.map(b => BOBAS[b].fx);
    const allFx = [...chosenTeaFx, ...chosenBobaFx];
    const canBuy = state.teas.length === m && state.bobas.length === m && money() >= price();

    root.innerHTML = `
      <div class="tm-stage">
        <p class="tm-wallet">Your purse: <b>$${money()}</b>${currentEffectLine() ? ` · ${currentEffectLine()}` : ''}</p>
        <div class="tm-modes">
          <button class="tm-mode ${state.mode === 'normal' ? 'is-on' : ''}" type="button" data-mode="normal">
            <span class="tm-mode-title">Normal cup · $15</span>
            <span class="tm-mode-sub">1 tea + 1 boba</span>
          </button>
          <button class="tm-mode ${state.mode === 'double' ? 'is-on' : ''}" type="button" data-mode="double">
            <span class="tm-mode-title">Double-flavour cup · $20</span>
            <span class="tm-mode-sub">2 teas + 2 bobas</span>
          </button>
        </div>

        <div class="tm-picks">
          <div class="tm-group">
            <h2 class="mini-title sm">Tea — pick ${m}</h2>
            <div class="tm-options" id="tm-teas">
              ${TEAS.map((t, i) => `<button class="tm-opt ${state.teas.includes(i) ? 'is-on' : ''}" type="button" data-i="${i}" data-kind="tea"><span class="tm-ico">${t.i}</span><span class="tm-name">${esc(t.n)}</span><span class="tm-fx">${esc(t.fx)}</span></button>`).join('')}
            </div>
          </div>
          <div class="tm-group">
            <h2 class="mini-title sm">Boba — pick ${m}</h2>
            <div class="tm-options" id="tm-bobas">
              ${BOBAS.map((b, i) => `<button class="tm-opt ${state.bobas.includes(i) ? 'is-on' : ''}" type="button" data-i="${i}" data-kind="boba"><span class="tm-ico">${b.i}</span><span class="tm-name">${esc(b.n)}</span><span class="tm-fx">${esc(b.fx)}</span></button>`).join('')}
            </div>
          </div>
        </div>

        <div class="tm-checkout">
          <p class="tm-summary" id="tm-summary">${allFx.length ? `Your cup: ${esc([...state.teas.map(t => TEAS[t].n), ...state.bobas.map(b => BOBAS[b].n)].join(' + '))} — effect: <b>${esc(allFx.join(' + '))}</b>` : 'Pick your tea and boba.'}</p>
          <div class="tm-buy-row">
            <span class="tm-price">$${price()}</span>
            <button class="btn primary" type="button" id="tm-buy" ${canBuy ? '' : 'disabled'}>${canBuy ? 'Buy and sip' : money() < price() ? `Not enough — need $${price() - money()} more` : 'Pick all your flavours'}</button>
          </div>
        </div>
        <p class="bq-msg" id="tm-msg">${esc(state.notice)}</p>

        ${state.result ? `
        <div class="tm-result">
          <span class="rel-badge">your cup</span>
          <h2 class="section-title">${esc(state.result.name)}</h2>
          <p class="tm-cup-line">${esc(state.result.teas.join(' + '))} <span>with</span> ${esc(state.result.bobas.join(' + '))}</p>
          <p class="about">Effect: <b>${esc(state.result.fx.join(' + '))}</b>. ${esc(state.result.blurb)}</p>
          <p class="bq-meta">Paid $${state.result.price} · purse now $${money()}</p>
        </div>` : ''}
      </div>`;

    root.querySelectorAll('.tm-mode').forEach(b => b.addEventListener('click', () => {
      const mode = b.dataset.mode;
      if (mode === state.mode) return;
      state.mode = mode;
      const cap = max();
      state.teas = state.teas.slice(0, cap);
      state.bobas = state.bobas.slice(0, cap);
      state.notice = '';
      state.result = null;
      render();
    }));

    const pick = (kind, i) => {
      const arrName = kind === 'tea' ? 'teas' : 'bobas';
      const arr = state[arrName];
      state.notice = '';
      if (arr.includes(i)) state[arrName] = arr.filter(x => x !== i);
      else if (arr.length < max()) state[arrName] = [...arr, i];
      else state.notice = kind === 'tea' ? `Only ${max()} tea${max() > 1 ? 's' : ''} in this cup — switch to the $20 double-flavour cup, or untick one.` : `Only ${max()} boba${max() > 1 ? 's' : ''} in this cup — switch to the $20 double-flavour cup, or untick one.`;
      state.result = null;
      render();
    };
    root.querySelectorAll('#tm-teas .tm-opt').forEach(b => b.addEventListener('click', () => pick('tea', +b.dataset.i)));
    root.querySelectorAll('#tm-bobas .tm-opt').forEach(b => b.addEventListener('click', () => pick('boba', +b.dataset.i)));

    const buy = root.querySelector('#tm-buy');
    if (buy) buy.addEventListener('click', () => {
      if (state.teas.length !== max() || state.bobas.length !== max()) return;
      const cost = price();
      if (money() < cost) { state.notice = `You need $${cost - money()} more — earn it in the rush shift, or at the boutiques.`; render(); return; }
      Orion.addWallet(-cost);
      const teas = state.teas.map(t => TEAS[t].n), bobas = state.bobas.map(b => BOBAS[b].n);
      const fx = [...state.teas.map(t => TEAS[t].fx), ...state.bobas.map(b => BOBAS[b].fx)];
      const blurb = state.mode === 'double'
        ? 'Two flavours, one cup — Maggie layers them without spilling a drop.'
        : 'Maggie shakes it, seals it, hands it over.';
      const name = state.mode === 'double' ? 'Your double-flavour bubble tea' : 'Your bubble tea';
      const res = { name, teas, bobas, fx, blurb, price: cost };
      state.result = res;
      state.notice = '';
      saveEffect({ teas, bobas, fx, price: cost, at: Date.now() });
      render();
    });
  }

  render();
})();
