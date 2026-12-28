/* ============================================================
   ORION'S GOSSIP & PAY — shared by every minigame payout
   Three gossip lines (with a reaction button each), then Orion
   laughs, says "See ya later, peasant", pays the money and
   his friendship grows 1%.
   ============================================================ */
window.Orion = (() => {
  const WALLET = 'town-of-nowhere-wallet-v1';
  function getWallet() { try { return Math.max(0, parseInt(localStorage.getItem(WALLET) || '0', 10) || 0); } catch (e) { return 0; } }
  function addWallet(n) { const v = Math.max(0, getWallet() + n); try { localStorage.setItem(WALLET, String(v)); } catch (e) {} return v; }

  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  const GOSSIP = [
    'The fisherman Kayl has been seen talking to that glowing fish again. In public.',
    'The mayor took the afternoon off to stare at his cat tree. He owns no cat.',
    'Your neighbour Nyx has a wolf. I have met the wolf. The wolf is more polite than most peasants.',
    'The teacher drinks coffee out of a mug the size of a small boat. I respect the commitment.',
    'I sold the mayor a black hole. It is in his pocket. He does not know it is in his pocket.',
    'The detective asked me questions. I answered none of them and he wrote everything down.',
    'My husband has been brewing something green. Do not drink the green thing.',
    'Sirius fell asleep in the middle of a lesson and let the class mark itself. Everyone got top marks. Even the chair.',
    'Rosie sold the same bouquet three times yesterday. She has a gift, and the gift is confidence.',
    'Violette\'s mirror screamed again on Tuesday. She told it to hush, and it hushed.',
    'Angel knew what I was going to say before I said it. I find that rude, and also convenient.',
    'Vanessa built a robot, and now the robot beats her at her own games. She calls this research.',
    'Wendy\'s waiting room smells of mint and a warning. I could not tell which was which.',
    'Barbara told a customer she looked brave for wearing that. The customer thanked her. Peasants.',
    'Maggie\'s goose chased the postman down the high street. The postman is Corey. Corey did not run. Corey has seen worse.',
    'Talia keeps an entire floor of books that bite. I asked to borrow one. She said no. Correctly.',
    'Nina was spotted smiling at nothing again. Quinn says that is simply what happiness does to a face.',
    'Kaylyn dragged a compliment out so long that the person left before it arrived.',
    'Linette has a memory palace. I have been inside it. There is a very tidy hallway and an enormous amount of pink.',
    'Anika has filled the back room of the lighthouse with gears. Nobody knows what she is building. She does.',
    'Ken has been shining a bit brighter than usual. It is the cat. It is always the cat.',
    'Jake walked the whole beat with one photo in his pocket and no criminal to go with it.',
    'Blake tried to hold a town meeting and fell asleep before the minutes were read. They were his own minutes.',
    'Poe fined a man for sneezing in the square. The man was me. I paid. I respect a rule.',
    'Flynn put the apron on and the whole tavern started behaving. Nobody knows how he does it.',
    'Kayl\'s brother Anthony played the same chord all evening. The whole bistro was in a mood about it.',
    'Ollie has solved every case in town except what to do on a Sunday.',
    'Corey knows what is in everyone\'s parcels. He has never once told. It is infuriating.',
    'The Old Man of the Sea told the gulls a secret. The gulls will not shut up about it.',
    'Miss Possie baked a cake for the pigeons, and now the pigeons have a schedule.',
    'Prof Figg caught a student using magic to skip class. He gave them extra class. It is working.',
    'Jin hypnotised the school bell into ringing late. The whole class thanked him. So did the teacher.',
    'Chris won the school spelling bee by writing his answers in the air with a stick.',
    'Jason put a frog in the teacher\'s desk. The frog is now the class mascot. The teacher approves.',
    'Astra charged a toll on his own corner for an afternoon. People paid. It was a very good afternoon.',
    'Doey has been practising not screaming. It has not gone well. The cave has heard things.',
    'Leto ate a spellbook by accident and spent the rest of the day glowing on the steps.',
    'Otel froze the soup at the ruins again. Artemis says it is soup ice cream now.',
    'Artemis tried to breathe fire and got a puff of cold air. Apollo has not stopped laughing.',
    'Apollo chewed through the library rope. Nobody has worked out where it went.',
    'Icy has been standing at the tree with her eyes closed. It is either magic or patience.',
    'Quinn says her sister\'s hands of magic are the second-brightest thing about her. The first is her temper.',
    'Iris is at Mermaid Lake. She has been at Mermaid Lake for a hundred years. She is doing fine.',
    'The mermaids do not actually live at Mermaid Lake. They live in the river behind it. It is a naming issue.',
    'Someone has been stealing coins from the fountain. The mayor says it is the wind. The wind says it is the mayor.',
    'Barbie\'s chihuahua sat on the counter all morning judging customers. Best sales day of the month.',
    'Rosie\'s bunny got into the tulip display. Nobody had the heart to report the tulips missing.',
    'Vanessa\'s robot has started leaving drawings on the fridge. Nobody taught it to draw.',
    'A ghost story appeared on the school blackboard overnight. The handwriting belongs to the class clown. He was absent.',
    'The doctor\'s office has no waiting room chairs. Wendy says standing is better for the soul.',
    'The librarian has started charging a fine for books read too slowly. It is one of her fines.',
    'The police station kettle has been on for nine years and never boiled over. That is either magic or fear.',
    'The tavern\'s sign creaks in the wind. The wind is currently being argued with by the sign.',
    'Someone painted the lighthouse blue in the night. It was already blue. She says it is bluer.',
    'The library tower has a window that does not open on Sundays. Nobody has asked why. I asked. It did not answer.',
    'Maggie\'s bubble tea has a secret ingredient. I tried it. It was tea. I am still angry about it.',
    'There is a rumour the fountain grants wishes. I wished for it to stop talking about wishes. No luck so far.',
    'The flower shop\'s flowers never arrive on a delivery. They just appear. I choose not to ask.',
    'The police are looking for a criminal, and the criminal is looking for a photographer. Everyone is having a bad week.',
    'Anika\'s scythe is polished and very sharp. Nobody speaks about the scythe. It is not that kind of topic.',
    'The school seating chart has a favourite. You can tell by the chairs.',
    'A dog has learned to order bubble tea. It is a small dog. It pays in coins. Somebody gave it coins.',
    'Ivy has not come to tea once this year. I keep inviting her. I keep being charming at her.',
    'An old man is asleep in a cave in the mountains and has been for two thousand years. I sent a very strong letter.',
    'The mayor is apparently the mayor of everything, including the weather. It rained on my laundry. I have written to him.',
    'Someone put a tiny hat on the fountain statue. Nobody has removed it. It has been a week.',
    'There is a rumour the bank hands out a second fortune if you ask nicely enough. I have been asking for years.',
    'The school bell is not working properly. It rings for lessons, for lunch, and for the pleasure of ringing.',
    'Someone has been leaving little piles of acorns on the library doorstep. The mice are either guilty or very organised.',
    'The old mill has a ghost. It has a very nice voice and sings all the wrong words.',
    'Remy\'s kitchen sends up smells that have made two people faint and one propose.',
    'Zapada has been asleep under the snow for so long the snow has started charging rent.',
  ];

  function pickGossips(n) {
    const pool = GOSSIP.slice();
    for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
    return pool.slice(0, n);
  }

  function flow(root, opts) {
    const amount = opts.amount || 0;
    const doneLabel = opts.doneLabel || 'Done';
    const lines = pickGossips(3);
    let idx = 0;

    function renderGossip() {
      root.innerHTML = `
        <div class="bq-stage bq-react">
          <div class="bq-scene">
            <div class="bq-face">${App.portrait(CHAR_BY_ID.orion, { variant: 'happy' }) || ''}</div>
            <div class="bq-dialogue">
              <span class="rel-badge soon">Town Hall · the bank · gossip ${idx + 1} of 3</span>
              <h2 class="section-title">Orion leans over the counter.</h2>
              <p class="about">"The peasant brings a bill. Very well — first, the news."</p>
              <p class="hand bq-gossip">"${esc(lines[idx])}"</p>
              <div class="bq-reactions" role="group" aria-label="Your reaction">
                <button class="bq-opt" type="button" data-r="Ooh I see.">Ooh I see.</button>
                <button class="bq-opt" type="button" data-r="Damn did they?">Damn did they?</button>
                <button class="bq-opt" type="button" data-r="PARDON?!">PARDON?!</button>
              </div>
              <p class="hand bq-echo" id="orion-echo"></p>
            </div>
          </div>
        </div>`;
      root.querySelectorAll('.bq-reactions .bq-opt').forEach(b => b.addEventListener('click', () => {
        const echo = root.querySelector('#orion-echo');
        if (echo) echo.textContent = `You: “${b.dataset.r}” — Orion's eyes gleam.`;
        root.querySelectorAll('.bq-reactions .bq-opt').forEach(x => { x.disabled = true; x.classList.toggle('is-on', x === b); });
        setTimeout(() => {
          if (idx < lines.length - 1) { idx++; renderGossip(); }
          else renderPay();
        }, 550);
      }));
    }

    function renderPay() {
      const before = getWallet();
      const after = addWallet(amount);
      const fBefore = App.getMeter('orion', 'friendship');
      App.setMeter('orion', 'friendship', fBefore + 1);
      const fAfter = App.getMeter('orion', 'friendship');
      root.innerHTML = `
        <div class="bq-stage bq-react">
          <div class="bq-scene">
            <div class="bq-face">${App.portrait(CHAR_BY_ID.orion, { variant: 'happy' }) || ''}</div>
            <div class="bq-dialogue">
              <span class="rel-badge soon">paid</span>
              <h2 class="section-title">Orion laughs and slides the $${amount} across.</h2>
              <p class="about">"See ya later, peasant," he says, counting the coins once more for the pleasure of the sound. Your purse: <b>$${before} → $${after}</b>.</p>
              <p class="about"><b>+1% friendship with Orion</b> (${fBefore > 0 ? '+' : ''}${fBefore}% → ${fAfter > 0 ? '+' : ''}${fAfter}%).</p>
              <div class="btn-row">
                <button class="btn primary" type="button" id="orion-done">${esc(doneLabel)}</button>
              </div>
            </div>
          </div>
        </div>`;
      root.querySelector('#orion-done').addEventListener('click', () => { if (typeof opts.onDone === 'function') opts.onDone(); });
    }

    renderGossip();
  }

  return { GOSSIP, getWallet, addWallet, flow };
})();
