/* ============================================================
   EPISODE 1 — "Meet everyone"
   Ruth's notes for chapter one:
     · Meet everyone → make it a task: visit every place, each for
       a different reason (newcomer errands). Flora told you about
       this town and left you her house; everyone helps you settle in.
     · After you've met everyone you choose who you want to know
       better: only the suitable (datable) characters are shown and
       you pick 2.
     · They take you on a date — a long conversation about moving,
       with replies that move love, hate or friendship.
     · At the end of the date: all good answers for the love meter
       give +5, less depending on the answers, down to −5 minimum.
     · At the end of the episode: a cute letter from a random
       character arrives.
   Progress is saved (App.gameSave) so a half-finished chapter can be
   picked up later; replays never move meters.
   ============================================================ */
window.EP1 = (() => {
  const root = document.getElementById('ep-player');
  const card = document.getElementById('ep-player-card');
  const crownEl = document.getElementById('ep-crown');
  if (!root || !card) return { start() {}, finished: () => false, inProgress: () => false };

  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const nameOf = (id) => (CHAR_BY_ID[id] && CHAR_BY_ID[id].name) || id;
  const spotOf = (id) => SPOT_BY_ID[id];
  const spotArt = (sp) => sp ? (sp.art || (sp.arts && sp.arts[0]) || 'assets/map.jpg') : 'assets/map.jpg';
  const isAct = (id) => { const c = CHAR_BY_ID[id]; return !!(c && c.cat === 'activators'); };
  const cutoutOf = (id) => `assets/cutouts/${id}.webp?v=267`;
  const BODY_BASE = 62.5;
  const HIP = 0.94;
  const FULL_BODY_CAP = 100;
  const figureH = (id) => {
    const scale = (typeof HEIGHTS !== 'undefined' && HEIGHTS[id]) || 1;
    const body = BODY_BASE * scale;
    return Math.round(Math.min(body * HIP, FULL_BODY_CAP) * 10) / 10;
  };
  const rnd = (n) => Math.floor(Math.random() * n);
  const youKit = () => (typeof App !== 'undefined' && typeof App.youPronouns === 'function')
    ? App.youPronouns()
    : { subject: 'she', object: 'her', possessive: 'her', possessivePronoun: 'hers', s: 's', girl: 'girl', grandson: 'granddaughter' };
  const pronounize = (s) => {
    if (!s) return s;
    const k = youKit();
    return String(s).replace(/\{(subject|object|possessive|possessivePronoun|s|girl|grandson)\}/g, (_, key) => k[key]);
  };

  const SAVE = 'ep1';
  const DONE_KEY = 'town-of-nowhere-ep1-done';
  const WELCOME_KEY = 'town-of-nowhere-welcome-basket';
  const WELCOME_FRIENDS = ['rosie', 'nina', 'ken'];
  const WELCOME_ART = 'assets/illustrations/welcome-basket.jpg?v=1';

  /* ---------------- the tour: every place, one errand ---------------- */
  const TOUR = [
    { p: 'my-house',
      text: 'The key turns twice. Flora\'s house smells of lavender and old paper (she used to control earth and nature — the garden still leans toward her old chair), and every drawer has a label in her handwriting. She told you about this town — and then she left you this house. Before anyone here will believe you live in it, you have a whole list of things to do.' },
    { p: 'fountain',
      text: 'You walk down into the square. The fountain is running as if it had been waiting for you. You wash the bus off your face and look at the list: every place in Nowhere, ticked off one by one.' },
    { p: 'town-hall', who: 'orion',
      text: 'First, you have to register as a resident at the Town Hall, or nobody will believe you actually live here.',
      line: 'So. The old lady\'s {grandson}. Name, address, and how much money you brought with you.',
      opts: [
        { t: '“Just the house and a bus ticket, sir.”', ok: true, reply: '“Then you will be needing work.” Orion writes your name down without looking up, and his toad blinks at you.', fx: [['orion', 'friendship', 3]] },
        { t: '“Enough to buy this Town Hall.”', ok: false, reply: 'Orion\'s pen stops. “Peasant,” he says, and writes something shorter than your name.', fx: [['orion', 'hate', 2]] },
      ] },
    { p: 'police', who: 'oliver',
      text: 'The police keep the town\'s address register, so a new house has to be reported in person.',
      line: 'Green shutters, up the hill. Right. I\'ll write that down — if you ever get lost, this is the door to knock on.',
      opts: [
        { t: '“I\'ll try to stay found.”', ok: true, reply: 'Oliver smiles at his ledger. “Most people don\'t bother saying that. Welcome in.”', fx: [['oliver', 'friendship', 3]] },
        { t: '“Why would I get lost?”', ok: false, reply: '“Everyone does, in the first week,” Oliver says, and closes the book.', fx: [['oliver', 'hate', 2]] },
      ] },
    { p: 'doctor', who: 'wendy',
      text: 'New residents have to have a check-up before the town will give them a library card. The town is very strict about this.',
      line: 'Sit. Deep breath. Again. Good — you\'re alive, which is the main thing, coming off a bus like that.',
      opts: [
        { t: '“I haven\'t really slept in a week.”', ok: true, reply: '“Then you\'ll sleep tonight, in your own house.” Wendy writes something gentle on your card.', fx: [['wendy', 'friendship', 3]] },
        { t: '“I\'m not sick. This is a waste of time.”', ok: false, reply: 'Wendy\'s pen keeps moving. “A waste of time is a good afternoon, in my practice.”', fx: [['wendy', 'hate', 2]] },
      ] },
    { p: 'school', who: 'miss-possie',
      text: 'You need the school\'s stamp on your papers before the town will hand you anything else.',
      line: 'The old woman\'s {grandson}! Sit down, dear. We shall say that you finished school beautifully, and that will be that.',
      opts: [
        { t: '“Thank you, Miss Possie.”', ok: true, reply: '“Polite, too.” She stamps it twice, for luck.', fx: [['miss-possie', 'friendship', 3]] },
        { t: '“Do I have to do this?”', ok: false, reply: '“Yes, dear,” says Miss Possie, in a voice that ends the discussion.', fx: [['miss-possie', 'hate', 2]] },
      ] },
    { p: 'library', who: 'talia',
      text: 'With the stamp in hand, you can finally get a library card.',
      line: 'Card. Name. Good. You will be wanting the quiet shelves — not the other ones.',
      opts: [
        { t: '“What\'s on the other shelves?”', ok: true, reply: 'Talia looks at you properly for the first time. “A door,” she says. “A locked one.”', fx: [['talia', 'friendship', 3]] },
        { t: '“I don\'t really read.”', ok: false, reply: 'Talia takes back the card, thinks, and slides it over anyway.', fx: [['talia', 'hate', 2]] },
      ] },
    { p: 'bubble-tea', who: 'maggie',
      text: 'Maggie gives every new arrival a welcome cup. She has decided this is a law.',
      line: 'New face! One welcome cup, on the house. One tea, one pearl, no arguments — that\'s the law of this counter.',
      opts: [
        { t: '“Surprise me.”', ok: true, reply: '“Ooh, a brave one.” Maggie shakes the cup exactly four times and slides it over.', fx: [['maggie', 'friendship', 3]] },
        { t: '“I don\'t drink tea.”', ok: false, reply: 'The whole shop goes quiet. The goose behind the counter honks once, on purpose.', fx: [['maggie', 'hate', 2]] },
      ] },
    { p: 'flower-shop', who: 'rosie',
      text: 'You want flowers for Flora\'s table — she used to control earth and nature, and her kitchen always had flowers on it.',
      line: 'Oh! The house on the hill! She came in every Friday for yellow things. I\'ll make you the same bunch.',
      opts: [
        { t: '“She\'d have liked that.”', ok: true, reply: '“She did,” says Rosie, and picks the yellow ones first.', fx: [['rosie', 'friendship', 3]] },
        { t: '“Anything cheap is fine.”', ok: false, reply: 'Rosie\'s scissors stop mid-stem. “Nothing in here is cheap, to me.”', fx: [['rosie', 'hate', 2]] },
      ] },
    { p: 'flinns-tavern', who: 'flynn',
      text: 'You haven\'t eaten since the bus, and the tavern is the only light on the street.',
      line: 'You\'re the one who took the old house. Sit down — first bowl\'s on me, second one costs a piece of gossip.',
      opts: [
        { t: '“I\'ll trade you a secret.”', ok: true, reply: 'Flynn grins and sets down the bowl. “Now that\'s how you introduce yourself in this town.”', fx: [['flynn', 'friendship', 3]] },
        { t: '“I\'m not hungry.”', ok: false, reply: '“You look hungry,” Flynn says, and goes back to wiping the counter.', fx: [['flynn', 'hate', 2]] },
      ] },
    { p: 'lighthouse', who: 'corey',
      text: 'There\'s a welcome letter waiting for you at the lighthouse — Corey keeps the mail for the whole town.',
      line: 'One letter. It was addressed to “the new one”. Wizard the Wise has been watching it all morning.',
      opts: [
        { t: '“Thank you for keeping it safe.”', ok: true, reply: 'Corey almost smiles. “It was only one letter,” he says, carefully. “But I kept it dry.”', fx: [['corey', 'friendship', 3]] },
        { t: '“You could have brought it up to the house.”', ok: false, reply: 'The owl turns its back on you, which is somehow worse than the man.', fx: [['corey', 'hate', 2]] },
      ] },
    { p: 'fisherhouse', who: 'kayl',
      text: 'You need fish for supper, and everyone says the Fisherhouse sells the freshest in town.',
      line: 'Fresh today. Sharlby says hello, by the way. She\'s usually right about people.',
      opts: [
        { t: '“Tell her hello back.”', ok: true, reply: 'The water in the tank flicks once. “That\'s a yes,” says Kayl.', fx: [['kayl', 'friendship', 3]] },
        { t: '“A fish that talks?”', ok: false, reply: 'Kayl wraps the fish and doesn\'t say another word.', fx: [['kayl', 'hate', 2]] },
      ] },
    { p: 'antique-shop', who: 'violette',
      text: 'The house has chairs but no light that works. The Antique Shop is the only place to buy a lamp.',
      line: 'That lamp is cursed. Everything in here is, a little. Which one do you like?',
      opts: [
        { t: '“I\'ll take the one that hums.”', ok: true, reply: '“Good instincts,” says Violette. “It only hums for people it likes.”', fx: [['violette', 'friendship', 3]] },
        { t: '“It\'s all junk, isn\'t it.”', ok: false, reply: 'Violette puts her hand flat on the counter. “Then take your junk elsewhere.”', fx: [['violette', 'hate', 2]] },
      ] },
    { p: 'beauty-boutique', who: 'barbie',
      text: 'You need something to wear that hasn\'t spent a night on a bus seat.',
      line: 'Ohh, a new figure in town! Hold still — I\'m going to fix that collar whether you like it or not.',
      opts: [
        { t: '“Please do.”', ok: true, reply: 'Barbie turns you to the mirror. “There. Now you look like you belong here.”', fx: [['barbie', 'friendship', 3]] },
        { t: '“Don\'t touch me.”', ok: false, reply: 'Barbie\'s hands fold neatly in front of her. “Then don\'t come in looking like that.”', fx: [['barbie', 'hate', 2]] },
      ] },
    { p: 'triplets-house', who: 'ken',
      text: 'A neighbour asked you to drop a parcel at the triplets\' house on your way past.',
      line: 'A parcel! For us? Sign here. And here. And here — no, that one\'s mine as well.',
      opts: [
        { t: '“You\'re Ken, aren\'t you?”', ok: true, reply: '“That\'s me,” Ken says, and signs your copy twice — once for the mayor, once for the file. “Welcome to Nowhere. Try not to let Orion stamp you into the wrong pile.”', fx: [['ken', 'friendship', 3]] },
        { t: '“Are you always this busy?”', ok: false, reply: 'The door opens a little wider, and the three cats at the bottom of the stairs all look at you.', fx: [['ken', 'hate', 2]] },
      ] },
    { p: 'ninas-house', who: 'nina',
      text: 'Nina left a welcome basket at your door. You bring the empty basket back, because that\'s how it\'s done here.',
      line: 'You brought the basket back! Nobody brings the basket back.',
      opts: [
        { t: '“It was lovely, thank you.”', ok: true, reply: '“I put the bread in the middle so it wouldn\'t go flat,” Nina says, delighted.', fx: [['nina', 'friendship', 3]] },
        { t: '“I don\'t need baskets.”', ok: false, reply: 'Nina takes the basket. “Fine,” she says. “Baskets are only for people who can be helped.”', fx: [['nina', 'hate', 2]] },
      ] },
    { p: 'vanessas-house', who: 'vanessa',
      text: 'Vanessa\'s neighbourly note said she\'d like to meet you. So you knock.',
      line: 'Good — you came. I like people who come when they say they will.',
      opts: [
        { t: '“I said I\'d come.”', ok: true, reply: '“So you did.” Vanessa steps aside to let you in, which is as warm as she gets.', fx: [['vanessa', 'friendship', 3]] },
        { t: '“I nearly didn\'t.”', ok: false, reply: '“Then you shouldn\'t have,” says Vanessa, pleasantly.', fx: [['vanessa', 'hate', 2]] },
      ] },
    { p: 'nyxs-hut', who: 'nyx',
      text: 'Your neighbour says Nyx sells herbs that keep a house warm through autumn.',
      line: 'The old woman bought rosemary from me for thirty years. You\'ll be wanting the same bag, then.',
      opts: [
        { t: '“The same bag, please.”', ok: true, reply: 'Nyx ties it with a dark green thread. “Keep it dry, and it will keep you warm.”', fx: [['nyx', 'friendship', 3]] },
        { t: '“I\'m not her.”', ok: false, reply: '“No,” says Nyx, “you\'re not.” She puts the rosemary back on the shelf.', fx: [['nyx', 'hate', 2]] },
      ] },
    { p: 'forest',
      text: 'You walk into the forest for kindling. The path keeps going a little further than you remember, and you come back out with your arms full and the odd feeling that the trees made room for you.' },
    { p: 'ancient-tree',
      text: 'At the Ancient Tree there is a ribbon tied low to the bark, faded the colour of old tea. Flora\'s name is on it in her own handwriting. You tie your own ribbon beside it.' },
    { p: 'beach', who: 'angel',
      text: 'Everyone in this town walks to the shore on their first evening. So you walk.',
      line: 'It\'s quieter here than the rest of it, isn\'t it? I come when the day has been loud.',
      opts: [
        { t: '“I think I needed this.”', ok: true, reply: '“Then it\'s yours to come back to,” says Angel, and looks out at the water again.', fx: [['angel', 'friendship', 3]] },
        { t: '“I don\'t see what the fuss is about.”', ok: false, reply: '“Nobody fusses,” says Angel. “That\'s the point of it.”', fx: [['angel', 'hate', 2]] },
      ] },
    { p: 'mermaid-lake', who: 'linette',
      text: 'Someone at the shore told you the lake is worth the walk. So you walk.',
      line: 'Careful on the stones. The water\'s cold, and the waterfall doesn\'t stop for anybody.',
      opts: [
        { t: '“It\'s beautiful.”', ok: true, reply: '“It is,” says Linette, pleased. “Not many people stop to say so.”', fx: [['linette', 'friendship', 3]] },
        { t: '“It\'s just water.”', ok: false, reply: 'Linette looks at the lake, then at you, and picks up her basket.', fx: [['linette', 'hate', 2]] },
      ] },
    { p: 'astras-corner',
      text: 'You take the path where the forest thins. The stream runs under a little wooden walkway and purple mushrooms glow along the banks — you knock on the first tree, but nobody answers. Some neighbours in Nowhere you will only meet later on.' },
    { p: 'doeys-cave',
      text: 'Rain comes on fast, and there is a warm light further up the valley — a cave with a door in it. You knock twice. The door stays shut. Whoever lives here isn\'t ready to meet you yet.' },
    { p: 'ancient-ruins',
      text: 'By the time you reach the ruins it is late. Far off, a kitchen window is still glowing — someone there is up — but the path is long and your list is finished. You turn back for home, and leave the ruins for another day.' },
  ];

  /* ---------- extra residents met at the same place (several people per stop) ---------- */
  const VISITORS = {
    'town-hall': [
      { id:'blake', line:"Blake from the town hall is stamping forms at the next desk. \u201cFlora's {grandson}. The whole hall bet on when you'd turn up.\u201d", opts:[ { t:"\u201cTell them I'm punctual and I brought biscuits.\u201d", ok:true, reply:"\u201cHa! I'll put that in your file.\u201d", fx:[['blake','friendship',2]] }, { t:"\u201cGossiping about a stranger already?\u201d", ok:false, reply:"Blake's stamp comes down a little harder than it needs to.", fx:[['blake','hate',2]] } ] },
    ],
    'police': [
      { id:'poe', line:"The chief of police, Poe, looks you over the way he looks over a locked door. \u201cNew face. Don't cause trouble.\u201d", opts:[ { t:"\u201cI'll try to be boring on purpose.\u201d", ok:true, reply:"\u201cBest news I've heard all week.\u201d", fx:[['poe','friendship',2]] }, { t:"\u201cTrouble usually finds me first.\u201d", ok:false, reply:"He writes something down. You don't like the look of it.", fx:[['poe','hate',2]] } ] },
      { id:'jake', line:"Jake is sorting lost things into a box: keys, a toy boat, three odd socks. \u201cAnything you lost on the way in?\u201d", opts:[ { t:"\u201cJust my sense of direction.\u201d", ok:true, reply:"Jake laughs and adds a compass to the box for you.", fx:[['jake','friendship',2]] }, { t:"\u201cOnly my patience.\u201d", ok:false, reply:"Jake puts the lid on the box. Pointedly.", fx:[['jake','hate',2]] } ] },
    ],
    'school': [
      { id:'prof-figg', line:"Prof Figg is drawing stars on a blackboard. \u201cYou know the old stories about this town? People with powers. Magical science, if you ask me.\u201d", opts:[ { t:"\u201cPowers? Like magic? I don't believe a word of it.\u201d", ok:true, reply:"Prof Figg smiles into his beard. \u201cNobody does. At first.\u201d", fx:[] }, { t:"\u201cThat's impossible. Grown-ups telling ghost stories.\u201d", ok:false, reply:"He shrugs good-naturedly. \u201cImpossible is a big word for a newcomer.\u201d", fx:[] } ] },
      { id:'sirius', line:"Sirius is tidying the classroom, a ferret draped round his shoulders. \u201cCareful \u2014 Brush Buddy bites. School rules. Sorry.\u201d", opts:[ { t:"\u201cI like a ferret with opinions.\u201d", ok:true, reply:"\u201cThen you're his favourite already.\u201d", fx:[['sirius','friendship',2]] }, { t:"\u201cThen I'll keep my hands in my pockets.\u201d", ok:false, reply:"He sighs. \u201cStory of his life.\u201d", fx:[['sirius','hate',2]] } ] },
    ],
    'library': [
      { id:'sebastian', line:"Sebastian is shelving a book of curses with the cover turned out of sight. \u201cLibrary rules: don't touch the shelf behind the curtain.\u201d", opts:[ { t:"\u201cI wasn't going to. Curtains are very interesting, though.\u201d", ok:true, reply:"He smirks. \u201cYou'll do fine here.\u201d", fx:[['sebastian','friendship',2]] }, { t:"\u201cYou're not the boss of my reading list.\u201d", ok:false, reply:"His eyes narrow, then he writes something in a ledger.", fx:[['sebastian','hate',2]] } ] },
      { id:'jin', line:"Jin sits by the window with a school book and a mug, watching you come in. \u201cYou're the one who moved into the hill house.\u201d", opts:[ { t:"\u201cGuilty. I brought biscuits.\u201d", ok:true, reply:"\u201cBiscuits work on me. Sit down.\u201d", fx:[['jin','friendship',2]] }, { t:"\u201cI'm the one who doesn't like being watched.\u201d", ok:false, reply:"Jin turns back to the window without another word.", fx:[['jin','hate',2]] } ] },
    ],
    'lighthouse': [
      { id:'anika', line:"Anika is polishing the lamp as you come up the tower. \u201cIt's a long climb. Most people give up at the second floor.\u201d", opts:[ { t:"\u201cA climb is just a lot of steps in a row.\u201d", ok:true, reply:"She laughs. \u201cThat's the spirit.\u201d", fx:[['anika','friendship',2]] }, { t:"\u201cI nearly did, honestly.\u201d", ok:false, reply:"\u201c\u2018Honestly\u2019 is more than most visitors give me.\u201d", fx:[['anika','hate',2]] } ] },
    ],
    'fisherhouse': [
      { id:'anthony', line:"Anthony is mending a net on the porch. \u201cNo fishing from the porch. That's my rule and the fishes'.\u201d", opts:[ { t:"\u201cFair rule. Can I watch instead?\u201d", ok:true, reply:"\u201cWatching's free.\u201d", fx:[['anthony','friendship',2]] }, { t:"\u201cSeems a bit strict for a porch.\u201d", ok:false, reply:"He ties a knot a bit too tight and says nothing.", fx:[['anthony','hate',2]] } ] },
    ],
    'triplets-house': [
      { id:'chris', line:"Chris has the door open before you knock. \u201cYou're the new {girl}! Ken said you'd come. Jason bet against it.\u201d", opts:[ { t:"\u201cI always show up. Tell Jason to pay up.\u201d", ok:true, reply:"Chris yells the news inside. Jason groans.", fx:[['chris','friendship',2]] }, { t:"\u201cWho is Jason?\u201d", ok:false, reply:"Chris's enthusiasm deflates slightly. \u201cRight. Come in, then.\u201d", fx:[['chris','hate',2]] } ] },
      { id:'jason', line:"Jason leans in the doorway with a grin. \u201cYou're here for the tour? Ken's the responsible one. I'm the fun one.\u201d", opts:[ { t:"\u201cProve it, fun one.\u201d", ok:true, reply:"He bows like a stage magician. You can't help smiling.", fx:[['jason','friendship',2]] }, { t:"\u201cI'll be the judge of that.\u201d", ok:false, reply:"\u201cTough crowd,\u201d says Jason.", fx:[['jason','hate',2]] } ] },
    ],
    'ninas-house': [
      { id:'kaylyn', line:"Kaylyn is watering the plants on the step. \u201cI've decided I like you already. I decide fast. Is that a problem?\u201d", opts:[ { t:"\u201cNot at all \u2014 I decide fast too.\u201d", ok:true, reply:"\u201cThen we're going to get on very well.\u201d", fx:[['kaylyn','friendship',2]] }, { t:"\u201cMaybe wait to hear me talk first.\u201d", ok:false, reply:"\u201cSpoken like a true cautious person,\u201d she says.", fx:[['kaylyn','hate',2]] } ] },
    ],
    'beach': [
      { id:'old-man', line:"The Old Man of the Sea is sitting on the sand, watching the waves like he's waiting for a letter. \u201cThe sea's older than this town. Some say I'm older than the sea. Folk round here have gifts, you know. Or had.\u201d", opts:[ { t:"\u201cGifts? Sure. And you're older than the sea. I don't believe it.\u201d", ok:true, reply:"He chuckles. \u201cYou're not the first, {girl}.\u201d", fx:[] }, { t:"\u201cI don't believe in that. Not a single word.\u201d", ok:false, reply:"He nods, unbothered. \u201cBelief comes later. Ask the sea.\u201d", fx:[] } ] },
    ],
  };

  /* ---------------- the date: a long conversation about moving ---------------- */
  const DATE_QS = [
    { q: 'So — why Nowhere? What made you move here?',
      opts: [
        { t: '“My grandma Flora left me her house. I\'m still working out if I deserve it.”', kind: 'love', reply: '“That\'s a real answer. Most people say ‘a change of air’.” They look at you a moment longer than they meant to.' },
        { t: '“A bus brought me. I got off.”', kind: 'friend', reply: '“Ha! Fair. Nowhere is exactly the kind of place a bus can bring you to.”' },
        { t: '“I don\'t have to explain myself to you.”', kind: 'hate', reply: '“No. You don\'t.” They walk a little ahead for a while.' },
      ] },
    { q: 'And the house itself — what is it like to sleep there?',
      opts: [
        { t: '“Her handwriting is in every drawer. I can\'t make myself move any of it.”', kind: 'love', reply: '“Don\'t,” they say, softly. “Not yet. Leave it where she put it.”' },
        { t: '“Cold. The stairs creak. It\'s mine, though.”', kind: 'friend', reply: '“Creaks are good. Quiet houses are the suspicious ones.”' },
        { t: '“It\'s a dump. I\'m going to sell it.”', kind: 'hate', reply: 'Their step slows. “I see.”' },
      ] },
    { q: 'Do you miss the city?',
      opts: [
        { t: '“I miss the noise a little. I think I\'ll miss it less by autumn.”', kind: 'love', reply: '“You\'ll be here in autumn, then,” they say, and smile at the ground.' },
        { t: '“Not yet. It\'s only been a day.”', kind: 'friend', reply: '“Give it a week. It sneaks up on you, missing things.”' },
        { t: '“This town is nothing compared to it.”', kind: 'hate', reply: '“Then I won\'t argue with you.” Their voice is flatter than before.' },
      ] },
    { q: 'What do you want to find here?',
      opts: [
        { t: '“Something to stay for.”', kind: 'love', reply: 'They stop walking altogether. “Nowhere\'s good at that,” they say. “Stay for a while and you\'ll see.”' },
        { t: '“A job, first of all. Then things.”', kind: 'friend', reply: '“Orion\'s always hiring for something. Ledger, bank, errands. He pays in gossip mostly.”' },
        { t: '“A way back out.”', kind: 'hate', reply: '“There\'s one bus,” they say. “It comes on Sundays.”' },
      ] },
    { q: 'Last one — you promise to answer honestly? Will you stay?',
      opts: [
        { t: '“Ask me at the end of the year.”', kind: 'love', reply: '“I\'ll ask you in the year, then,” they say. “I keep my dates.”' },
        { t: '“I\'m still unpacking.”', kind: 'friend', reply: '“Then you\'re not gone yet,” they say, which is answer enough for them.' },
        { t: '“As soon as I can leave.”', kind: 'hate', reply: '“Right.” They walk you back in silence, and the evening is over.' },
      ] },
  ];

  const DATE_SETS = [ DATE_QS, [
    { q: 'What do you do when it rains all evening?',
      opts: [
        { t: '“Sit by the window and listen to it. Best sound there is.”', kind: 'love', reply: '“Then we should do that together sometime,” they say, and mean it.' },
        { t: '“Bake something warm, if I can find the flour.”', kind: 'friend', reply: '“You bake? Nowhere needs more bakers.”' },
        { t: '“Complain. Mostly complain.”', kind: 'hate', reply: '“Ah,” they say, and look back at the rain.' },
      ] },
    { q: 'If you had one whole day with nothing to do, where would you go?',
      opts: [
        { t: '“The lake shore. I could sit there forever.”', kind: 'love', reply: '“I know a rock at the shore that is exactly the right shape for sitting,” they say, pleased.' },
        { t: '“The library. I want to read everything in it.”', kind: 'friend', reply: '“Then ask Talia for the quiet corner. She likes you already.”' },
        { t: '“Nowhere. I would go back to bed.”', kind: 'hate', reply: '“That is one way to spend a day,” they say politely.' },
      ] },
    { q: 'Do you believe the stories about this town? Powers, gods, the tree?',
      opts: [
        { t: '“I don\'t. But I would love to be wrong.”', kind: 'love', reply: '“Being wrong about this town is the best thing that can happen to you,” they say.' },
        { t: '“I keep an open mind. Mostly.”', kind: 'friend', reply: '“Open mind. Good. You\'ll need it here.”' },
        { t: '“Stories are for children.”', kind: 'hate', reply: '“And yet,” they say, “you came here.”' },
      ] },
    { q: 'Tell me one thing about yourself nobody here knows.',
      opts: [
        { t: '“I am scared I will like it here too much.”', kind: 'love', reply: 'They are quiet for a moment. “I hope you do,” they say softly.' },
        { t: '“I am still learning all the names.”', kind: 'friend', reply: '“You\'re doing better than the map suggests,” they laugh.' },
        { t: '“That\'s private.”', kind: 'hate', reply: '“Of course,” they say, and the walk goes quiet.' },
      ] },
  ], [
    { q: 'What\'s the first thing you noticed about me?',
      opts: [
        { t: '“That you were still standing when everyone expected you to run back home.”', kind: 'love', reply: '“Good answer,” they say, and their cheeks colour a little.' },
        { t: '“That you talk to everyone like you\'ve known them for years.”', kind: 'friend', reply: '“Practice,” they laugh.' },
        { t: '“Nothing much, honestly.”', kind: 'hate', reply: '“Honest, at least,” they say, and look away.' },
      ] },
    { q: 'What does your dream house look like?',
      opts: [
        { t: '“A kitchen with one long table so no one ever eats alone.”', kind: 'love', reply: '“That\'s a home,” they say, and mean it.' },
        { t: '“Just a roof that doesn\'t leak and a good chair.”', kind: 'friend', reply: '“Simple. I like simple.”' },
        { t: '“Something away from this town.”', kind: 'hate', reply: 'Their face closes, just slightly. “Then it\'s good I\'m showing you around while I can.”' },
      ] },
    { q: 'What would you say if I asked you to stay in Nowhere forever?',
      opts: [
        { t: '“I think I already decided yes, and I am waiting for someone to notice.”', kind: 'love', reply: 'They stop walking. “I noticed,” they say.' },
        { t: '“Ask me again at the end of the year.”', kind: 'friend', reply: '“I\'ll mark the day,” they say, half a laugh.' },
        { t: '“I\'d ask who is paying for the roof.”', kind: 'hate', reply: '“A practical answer,” they say, less warmly.' },
      ] },
    { q: 'Is there something you would want me to see before the evening ends?',
      opts: [
        { t: '“Whatever you think is worth staying up for.”', kind: 'love', reply: '“I know exactly the place,” they say, and turn towards it.' },
        { t: '“The stars, if they are out.”', kind: 'friend', reply: '“They are, on the east side. Come on.”' },
        { t: '“My own doorstep, actually.”', kind: 'hate', reply: '“Right,” they say. “Of course.”' },
      ] },
  ], [
    { q: 'Do you like it here more than you thought you would?',
      opts: [
        { t: '“More every day. And it\'s been a strange day.”', kind: 'love', reply: '“The best days are strange,” they say, and take a step closer to walk beside you.' },
        { t: '“More than I expected, honestly.”', kind: 'friend', reply: '“Nowhere does that to people.”' },
        { t: '“No. Not even close.”', kind: 'hate', reply: '“Well,” they say. “I suppose it\'s not for everyone.”' },
      ] },
    { q: 'What did you think of the pets of this town?',
      opts: [
        { t: '“I think every one of them is plotting something lovely.”', kind: 'love', reply: '“You\'re going to get along with this town just fine,” they grin.' },
        { t: '“I liked them. Mostly the quiet ones.”', kind: 'friend', reply: '“The quiet ones are the best.”' },
        { t: '“A lot of animals, honestly.”', kind: 'hate', reply: '“That\'s what people say before they fall in love with one,” they say, unimpressed.' },
      ] },
    { q: 'What\'s a thing nobody in this town knows how to do anymore?',
      opts: [
        { t: '“Sit somewhere quiet without talking.”', kind: 'love', reply: '“Then stay a while,” they say, and you both do.' },
        { t: '“Bake bread from scratch, I think.”', kind: 'friend', reply: '“Miss Possie says the same.”' },
        { t: '“You\'re the expert, aren\'t you.”', kind: 'hate', reply: 'They don\'t answer that one.' },
      ] },
    { q: 'Suppose the evening ended right here — would you be sorry?',
      opts: [
        { t: '“Very. I\'d ask for a longer walk.”', kind: 'love', reply: '“Then it\'s a good thing the path goes on,” they say.' },
        { t: '“A little. I\'m enjoying this.”', kind: 'friend', reply: '“So am I,” they say.' },
        { t: '“Not really. Early nights are healthy.”', kind: 'hate', reply: '“Healthy,” they repeat, and look at the sky.' },
      ] },
  ] ];

  const personalQ = (c) => {
    const pet = (typeof PETS !== 'undefined') ? PETS.find(p => p.owner === c.id) : null;
    const job = (c.job || '').toLowerCase();
    if (pet) {
      return { q: `Is it true ${pet.name} the ${pet.species.toLowerCase()} goes almost everywhere with you?`,
        opts: [
          { t: `“I\'d believe that. ${pet.name} sounds like a proper character.”`, kind: 'love', reply: `“Oh, ${pet.name} is more than a character,” they laugh — “and you\'re going to like each other, I can tell.”` },
          { t: '“I haven\'t met them yet. What are they like?”', kind: 'friend', reply: 'They talk about their pet for the next whole minute, and you do not mind one bit.' },
          { t: '“A pet around the house is not really my thing.”', kind: 'hate', reply: 'They talk about something else instead, and not quite so warmly.' },
        ] };
    }
    return { q: `Does everyone in town really call on you when they need ${job || 'a hand'}?`,
      opts: [
        { t: '“Then I know who to ask first next time.”', kind: 'love', reply: '“You\'re welcome any time,” they say, pleased.' },
        { t: '“That sounds like a lot of work.”', kind: 'friend', reply: '“It is,” they laugh. “But someone\'s got to do it.”' },
        { t: '“Must be busy. Not really my problem.”', kind: 'hate', reply: 'Their smile thins. “No. I suppose not.”' },
      ] };
  };

  // shuffle a question's answers (fixed per question) so the good one is never always on top
  function mixOpts(list, key) {
    let order = S.shuf && S.shuf[key];
    if (!order || order.length !== list.length) {
      order = list.map((_, k) => k);
      let seed = hashOf(key) + 17;
      for (let k = order.length - 1; k > 0; k--) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        const r = seed % (k + 1);
        const tmp = order[k]; order[k] = order[r]; order[r] = tmp;
      }
      S.shuf = S.shuf || {};
      S.shuf[key] = order;
    }
    return order.map(k => list[k]);
  }

  function dateQsFor(whoId, dateI) {
    let k = hashOf(whoId + '|' + dateI) % DATE_SETS.length;
    S.dateSets = S.dateSets || [];
    if (dateI === 1 && S.dateSets[0] === k) k = (k + 1) % DATE_SETS.length;   // the second date never repeats the first set
    S.dateSets[dateI] = k;
    const c = CHAR_BY_ID[whoId];
    return [personalQ(c)].concat(DATE_SETS[k]);
  }

  /* ---------------- saved progress ---------------- */
  let S = null;
  let noteOpen = false;
  const inProgress = () => { const s = App.gameLoad(SAVE); return !!(s && s.stage && s.stage !== 'end'); };
  const finished = () => { try { return localStorage.getItem(DONE_KEY) === '1'; } catch (e) { return false; } };

  function freshState(replay) {
    return { stage: 'tour', i: 0, step: 'line', chosen: null, visited: [], picks: [], dateI: 0, q: 0, qstep: 'q', pick: null,
             loveScore: 0, dateEnd: null, results: [], log: [], good: [], letter: null, replay: !!replay };
  }

  function save() { try { App.gameSave(SAVE, S); } catch (e) {} }
  function logFx(fx) {
    (fx || []).forEach(([id, key, d]) => {
      /* the welcome basket counts warm answers even on a replay (meters still untouched) */
      if (key === 'friendship' && d > 0 && WELCOME_FRIENDS.includes(id)) {
        S.good = S.good || [];
        if (!S.good.includes(id)) S.good.push(id);
      }
      if (S.replay) return;
      const before = App.getMeter(id, key);
      App.setMeter(id, key, before + d);
      const after = App.getMeter(id, key);
      S.log.push({ id, key, d, before, after });
    });
  }
  const fxLabel = (d, key) => `${d > 0 ? '+' : ''}${d}% ${key}`;

  /* ---------------- crown + scene ---------------- */
  /* Ruth: no crown banner above the episode card — the scene picture inside the card
     already shows the place, so the strip ("you are in … / see the place →") is hidden. */
  function setCrown() {
    if (!crownEl) return;
    crownEl.style.display = 'none';
    crownEl.innerHTML = '';
    crownEl.style.backgroundImage = '';
  }
  /* phone-only background crop focal overrides (used via CSS var(--ep-pos) at <=640px) */
  const SCENE_POS = {
    'town-hall': '56% 42%',
    'fountain': '56% 44%',
    'police': '46% 42%',
    'library': '54% 46%',
    'ancient-tree': '50% 56%',
  };
  /* the speech bubble sits IN the picture, next to the person you are talking to */
  function scene(placeId, whoId, walk, say, crowdIds) {
    const sp = spotOf(placeId);
    const art = spotArt(sp);
    const who = whoId ? CHAR_BY_ID[whoId] : null;
    let crowd = (crowdIds && crowdIds.length) ? crowdIds.slice() : (whoId ? [whoId] : []);
    if (whoId && crowd.length > 1 && crowd.includes(whoId)) {
      crowd = crowd.filter(id => id !== whoId).concat(whoId);
    }
    const name = sp ? sp.name : 'nowhere';
    const pos = placeId && SCENE_POS[placeId];
    return `
      <div class="ep-scene-stage${walk ? ' is-walk' : ''}"${placeId ? ` data-place="${esc(placeId)}"` : ''}${pos ? ` style="--ep-pos:${pos}"` : ''}>
        <img class="ep-scene-photo" src="${esc(art)}" alt="${esc(name)}">
        ${walk
          ? `<span class="ep-walk-tag"><span class="ep-walk-dots"><i></i><i></i><i></i></span>walking to ${esc(name)}…</span>`
          : `${crowd.length ? `<div class="ep-crowd" data-count="${crowd.length}">${crowd.map(id => { const p = CHAR_BY_ID[id]; return p ? `<figure class="ep-figure${id === whoId ? ' is-speaker' : ''}" style="--h:${figureH(id)}%"><img src="${cutoutOf(id)}" alt="${esc(p.name)}" onerror="this.closest('.ep-figure').style.display='none'"></figure>` : ''; }).join('')}</div>` : ''}
             ${say ? `<div class="ep-say" role="group" aria-label="${esc(say.who)} says">
                 <span class="ep-say-who">${esc(say.who)}</span>
                 <p class="ep-say-text">${esc(say.text)}</p>
               </div>` : ''}
             ${sp ? `<a class="ep-scene-tag" href="place.html?id=${sp.id}">${esc(name)}</a>` : ''}`}
      </div>`;
  }
  const replayNote = () => S.replay ? `<p class="ep-replay-note hand">Replay — you've played chapter one before, so your answers won't move any meters this time.</p>` : '';

  /* ---------------- the first-day list: a collapsible parchment scroll ---------------- */
  function stickyNote() {
    const done = new Set(S.visited);
    const cur = TOUR[S.i] ? TOUR[S.i].p : null;
    return `<aside class="ep-note${noteOpen ? ' is-open' : ' is-rolled'}" aria-label="Your first-day list">
      <span class="ep-note-tape" aria-hidden="true"></span>
      <button class="ep-note-head" type="button" aria-expanded="${noteOpen ? 'true' : 'false'}" aria-controls="ep-note-panel">
        <span class="ep-note-title">to do — meet everyone</span>
        <span class="ep-note-meta">
          <span class="ep-note-prog">${done.size} of ${TOUR.length} done</span>
          <span class="ep-note-cue" aria-hidden="true">${noteOpen ? '▴ roll up' : '▾ tap to unroll'}</span>
        </span>
      </button>
      <div class="ep-note-panel" id="ep-note-panel" aria-hidden="${noteOpen ? 'false' : 'true'}">
        <div class="ep-note-sheet">
          <div class="ep-note-inner">
            <ul class="ep-note-list">
              ${TOUR.map(t => {
                const sp = spotOf(t.p), nm = sp ? sp.name : t.p;
                const isDone = done.has(t.p), isCur = t.p === cur;
                return `<li class="ep-note-item${isDone ? ' is-done' : ''}${isCur ? ' is-now' : ''}">
                  <span class="ep-note-box" aria-hidden="true">${isDone ? '✓' : ''}</span>
                  <span class="ep-note-name">${esc(nm)}</span>
                </li>`;
              }).join('')}
            </ul>
            <p class="ep-note-count">${done.size} of ${TOUR.length} done</p>
          </div>
          <div class="ep-note-foot" aria-hidden="true"></div>
        </div>
      </div>
    </aside>`;
  }

  function wireNoteToggle() {
    const note = root.querySelector('.ep-note');
    const btn = note && note.querySelector('.ep-note-head');
    const panel = note && note.querySelector('.ep-note-panel');
    const cue = note && note.querySelector('.ep-note-cue');
    if (!btn || !panel) return;
    btn.addEventListener('click', () => {
      noteOpen = !noteOpen;
      note.classList.toggle('is-open', noteOpen);
      note.classList.toggle('is-rolled', !noteOpen);
      btn.setAttribute('aria-expanded', noteOpen ? 'true' : 'false');
      panel.setAttribute('aria-hidden', noteOpen ? 'false' : 'true');
      panel.style.maxHeight = noteOpen ? '1200px' : '0px';
      if (cue) cue.textContent = noteOpen ? '▴ roll up' : '▾ tap to unroll';
    });
  }

  /* ---------------- screens ---------------- */
  function render() {
    if (!S) return;
    if (S.stage === 'tour') return renderTour();
    if (S.stage === 'pick') return renderPick();
    if (S.stage === 'date') return renderDate();
    if (S.stage === 'letter') return renderLetter();
    return renderEnd();
  }

  const NEUTRALS = [
    ['“Mhm. I see.”', 'You keep your face polite and your opinion to yourself. Nothing moves between you.'],
    ['“Right… I’ll think about that.”', 'You say it lightly. They let it go, and no meter budges either way.'],
    ['“If you say so.”', 'A shrug from you, a shrug from them. The moment passes.'],
    ['“Interesting.”', 'You keep your voice flat. Nobody moves a step closer or further.']
  ];

  const peopleAt = (stop) => {
    const list = [];
    if (stop.who) list.push({ id: stop.who, line: stop.line, opts: stop.opts || [] });
    (VISITORS[stop.p] || []).forEach(v => list.push(v));
    return list;
  };

  const hashOf = (t) => { let h = 7; for (let k = 0; k < t.length; k++) h = (h * 31 + t.charCodeAt(k)) % 99991; return h; };

  // answers in random order (fixed for that beat), with a neutral answer mixed in,
  // so the good one is never in the same spot twice
  function orderedOpts(person, key) {
    const n = hashOf(key + person.id);
    const base = person.opts.map(o => Object.assign({}, o));
    const nt = NEUTRALS[n % NEUTRALS.length];
    const arr = base.concat([{ t: nt[0], reply: nt[1], fx: [], neutral: true }]);
    let order = S.shuf && S.shuf[key];
    if (!order || order.length !== arr.length) {
      order = arr.map((_, k) => k);
      let seed = n + 13;
      for (let k = order.length - 1; k > 0; k--) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        const r = seed % (k + 1);
        const tmp = order[k]; order[k] = order[r]; order[r] = tmp;
      }
      S.shuf = S.shuf || {};
      S.shuf[key] = order;
    }
    return order.map(k => arr[k]);
  }

  function renderTour() {
    const stop = TOUR[S.i];
    if (!stop) { S.stage = 'pick'; save(); return renderPick(); }
    setCrown(stop.p);
    const sp = spotOf(stop.p);
    const plName = sp ? sp.name : stop.p;
    const people = peopleAt(stop);
    const pi = S.vi || 0;
    const person = people[pi] || null;
    const c = person ? CHAR_BY_ID[person.id] : null;
    const opts = person ? orderedOpts(person, S.i + ':' + pi) : null;
    const showingOpts = !!opts && S.step === 'line';
    const reply = S.step === 'reply' ? S.chosen : null;
    const text = pronounize(reply ? reply.reply : (person ? person.line : stop.text));
    const narrative = !person;
    const lastPerson = pi >= people.length - 1;
    const last = S.i >= TOUR.length - 1 && lastPerson;
    const moreHere = people.length - pi - 1;

    const errandTitle = (person && stop.who) ? 'your errand here' : 'first-day notes';
    const errandText = person ? pronounize(stop.text || '') : text;
    const errandNote = `
              <aside class="ep-errand-sticky ep-sticky-note" aria-label="${esc(errandTitle)}">
                <span class="ep-sticky-tape" aria-hidden="true"></span>
                <span class="ep-sticky-head">${esc(errandTitle)}</span>
                <p class="ep-sticky-text">${esc(errandText)}</p>
              </aside>`;

    root.innerHTML = `
      <div class="bq-stage ep-stage">
        ${replayNote()}
        <div class="ep-tour">
          <div class="ep-tour-main">
            <div class="ep-errand-above">${errandNote}</div>
            ${scene(stop.p, person ? person.id : null, narrative && S.step === 'line', c ? { who: c.name, text } : null, people.map(p => p.id))}
            ${c && reply ? (S.replay
              ? `<div class="ep-fx"><span class="ep-fx-chip is-replay">replay — meters unchanged</span></div>`
              : `<div class="ep-fx">${(reply.fx || []).map(([id, key, d]) => `<span class="ep-fx-chip ${d > 0 ? 'is-up' : 'is-down'}">${esc(nameOf(id))} ${fxLabel(d, key)}</span>`).join(' ')}</div>`) : ''}
            <div class="ep-errand-below">${errandNote}</div>
            ${showingOpts ? `
              <p class="hand ep-prompt">How do you answer?</p>
              <div class="ep-choices" id="ep-choices">
                ${opts.map((o, k) => `<button class="ep-choice" type="button" data-k="${k}">${esc(pronounize(o.t))}</button>`).join('')}
              </div>
              <p class="bq-meta">Answers are shuffled every time — read them before you click.</p>`
            : `<div class="btn-row">
                ${stop.p ? `<a class="btn ghost" href="place.html?id=${stop.p}">See ${esc(plName)}</a>` : ''}
                <button class="btn primary" type="button" id="ep-next">${last ? 'You\'ve met everyone →' : (moreHere > 0 ? `Next person here (${moreHere} more) →` : 'Next place →')}</button>
              </div>`}
          </div>
          ${stickyNote()}
        </div>
      </div>`;

    wireNoteToggle();

    if (showingOpts) {
      root.querySelectorAll('.ep-choice').forEach(b => b.addEventListener('click', () => {
        S.chosen = opts[parseInt(b.dataset.k, 10)];
        logFx(S.chosen.fx);
        S.step = 'reply';
        save(); renderTour();
      }));
      return;
    }
    document.getElementById('ep-next').addEventListener('click', () => {
      if (S.step === 'reply') { S.step = 'line'; S.chosen = null; }
      if (lastPerson) {
        if (!S.visited.includes(stop.p)) S.visited.push(stop.p);
        S.i++; S.vi = 0;
        if (S.i >= TOUR.length) S.stage = 'pick';
      } else {
        S.vi = pi + 1; S.step = 'line'; S.chosen = null;
      }
      save();
      render();
    });
  }

  const suitable = () => CHARACTERS.filter(c => (c.cat === 'girls' || c.cat === 'boys') && !c.taken);

  function renderPick() {
    if (!crownEl) {} else { /* keep the last place picture */ }
    const list = suitable();
    const picked = S.picks || [];
    root.innerHTML = `
      <div class="bq-stage ep-stage">
        <div class="lg-top"><span class="rel-badge soon">chapter one · you've met everyone</span></div>
        ${replayNote()}
        <h2 class="section-title">Who do you want to know better?</h2>
        <p class="about">You've been to every place in Nowhere and met everyone in it. Now the day is yours: choose <b>two</b> people to spend it with. They only listed the ones who'd say yes.</p>
        <p class="hand ep-pick-count">chosen ${picked.length} of 2</p>
        <div class="ep-pick-grid">
          ${list.map(c => `
            <button class="ep-pick${picked.includes(c.id) ? ' is-on' : ''}" type="button" data-id="${c.id}" aria-pressed="${picked.includes(c.id)}">
              <span class="ep-pick-face">${App.miniPortrait(c)}</span>
              <span class="ep-pick-name">${esc(c.name)}</span>
              <span class="ep-pick-sub">${esc(c.job || '')}</span>
            </button>`).join('')}
        </div>
        <p class="bq-meta">Two at a time — that's the rule in Nowhere. A date is a long conversation about moving, and your answers move love, hate or friendship.</p>
        <div class="btn-row">
          <button class="btn primary" type="button" id="ep-go" ${picked.length === 2 ? '' : 'disabled'}>Take them on a date →</button>
        </div>
      </div>`;

    root.querySelectorAll('.ep-pick').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.id;
      if (S.picks.includes(id)) S.picks = S.picks.filter(x => x !== id);
      else if (S.picks.length < 2) S.picks.push(id);
      save(); renderPick();
    }));
    const go = document.getElementById('ep-go');
    if (go) go.addEventListener('click', () => {
      if ((S.picks || []).length !== 2) return;
      S.stage = 'date'; S.dateI = 0; S.q = 0; S.qstep = 'q'; S.pick = null; S.loveScore = 0; S.dateEnd = null;
      save(); renderDate();
    });
  }

  function renderDate() {
    const whoId = S.picks[S.dateI];
    const c = CHAR_BY_ID[whoId];
    if (!c) { S.stage = 'letter'; save(); return renderLetter(); }
    const placeId = (c.lives && SPOT_BY_ID[c.lives]) ? c.lives : (c.works && SPOT_BY_ID[c.works] ? c.works : 'fountain');
    setCrown(placeId);
    const QS = dateQsFor(whoId, S.dateI);
    const Q = QS[S.q];
    if (!Q) return renderDateEnd();
    const dateOpts = mixOpts(Q.opts, 'd:' + whoId + ':' + S.dateI + ':' + S.q);
    const reply = S.qstep === 'reply' ? S.pick : null;

    root.innerHTML = `
      <div class="bq-stage ep-stage">
        <div class="lg-top">
          <span class="rel-badge soon">date ${S.dateI + 1} of 2 · question ${S.q + 1} of ${QS.length}</span>
          <span class="lg-tally">${esc(c.name)}</span>
        </div>
        ${replayNote()}
        ${scene(placeId, whoId, false, { who: c.name, text: reply ? reply.reply : Q.q })}
        ${reply ? (S.replay
          ? `<div class="ep-fx"><span class="ep-fx-chip is-replay">replay — meters unchanged</span></div>`
          : `<div class="ep-fx">${reply.fx.map(([id, key, d]) => `<span class="ep-fx-chip ${d > 0 ? 'is-up' : 'is-down'}">${esc(nameOf(id))} ${fxLabel(d, key)}</span>`).join(' ')}</div>`) : ''}
        ${reply ? `<div class="btn-row"><button class="btn primary" type="button" id="ep-next">${S.q >= QS.length - 1 ? 'Finish the date →' : 'Next question →'}</button></div>` : `
          <p class="hand ep-prompt">What do you reply?</p>
          <div class="ep-choices" id="ep-choices">
            ${dateOpts.map((o, k) => `<button class="ep-choice" type="button" data-k="${k}">${esc(o.t)}</button>`).join('')}
          </div>
          <p class="bq-meta">An open answer warms the love meter, a friendly one lifts friendship — a cold one adds hate.</p>`}
      </div>`;

    if (!reply) {
      root.querySelectorAll('.ep-choice').forEach(b => b.addEventListener('click', () => {
        const o = dateOpts[parseInt(b.dataset.k, 10)];
        const fx = o.kind === 'love' ? [[whoId, 'love', 1]] : o.kind === 'friend' ? [[whoId, 'friendship', 2]] : [[whoId, 'hate', 1]];
        S.pick = { ...o, fx };
        if (o.kind === 'love') S.loveScore = (S.loveScore || 0) + 1;
        else if (o.kind === 'hate') S.loveScore = (S.loveScore || 0) - 1;
        logFx(fx);
        S.qstep = 'reply';
        save(); renderDate();
      }));
      return;
    }
    document.getElementById('ep-next').addEventListener('click', () => {
      S.q++; S.qstep = 'q'; S.pick = null;
      if (S.q >= QS.length) { finishDate(); return; }
      save(); renderDate();
    });
  }

  function finishDate() {
    const whoId = S.picks[S.dateI];
    const raw = Math.max(-5, Math.min(5, S.loveScore || 0));
    const c = CHAR_BY_ID[whoId];
    if (raw !== 0) logFx([[whoId, 'love', raw]]);
    S.dateEnd = { who: whoId, delta: raw, score: S.loveScore || 0 };
    save(); renderDateEnd();
  }

  function renderDateEnd() {
    const whoId = S.picks[S.dateI];
    const c = CHAR_BY_ID[whoId];
    const d = S.dateEnd ? S.dateEnd.delta : 0;
    const placeId = (c.lives && SPOT_BY_ID[c.lives]) ? c.lives : 'fountain';
    setCrown(placeId);
    const lines = d >= 4 ? 'It was one of the good evenings. They walked slower on the way back.'
      : d > 0 ? 'It was a good evening. They laughed more than once, and meant it.'
      : d === 0 ? 'It was an evening. Polite, careful, pleasant enough.'
      : 'The evening thinned out early. They said goodnight at the corner.';
    root.innerHTML = `
      <div class="bq-stage ep-react">
        <div class="lg-top"><span class="rel-badge soon">date ${S.dateI + 1} of 2 · over</span></div>
        ${replayNote()}
        ${scene(placeId, whoId, false, { who: c.name, text: lines })}
        <div class="ep-talk">
          <div class="ep-fx">
            ${S.replay
              ? `<span class="ep-fx-chip is-replay">replay — meters unchanged</span>`
              : `<span class="ep-fx-chip ${d > 0 ? 'is-up' : (d < 0 ? 'is-down' : '')}">${esc(c.name)} love: the end of the date gives ${d > 0 ? '+' : ''}${d}</span>`}
          </div>
        </div>
        <p class="about">${S.replay ? 'On a replay this would change the love meter.' : `Your answers this evening: ${d > 0 ? 'mostly warm' : d < 0 ? 'mostly cold' : 'even'}. All good answers would have given <b>+5</b>, all cold ones <b>−5</b> — the end of a date settles at the lowest it deserves.`}</p>
        <div class="btn-row">
          <button class="btn primary" type="button" id="ep-next">${S.dateI === 0 ? 'Next date →' : 'The end of the day →'}</button>
        </div>
      </div>`;
    document.getElementById('ep-next').addEventListener('click', () => {
      S.results = S.results || [];
      S.results.push(S.dateEnd);
      if (S.dateI === 0) { S.dateI = 1; S.q = 0; S.qstep = 'q'; S.pick = null; S.loveScore = 0; S.dateEnd = null; save(); renderDate(); }
      else { S.stage = 'letter'; save(); renderLetter(); }
    });
  }

  function renderLetter() {
    if (!S.letter) {
      const pool = CHARACTERS.slice();
      const c = pool[rnd(pool.length)];
      const say = (typeof SAY !== 'undefined' && SAY[c.id] && SAY[c.id].length) ? SAY[c.id][rnd(SAY[c.id].length)] : null;
      S.letter = { who: c.id, line: say };
      save();
    }
    const c = CHAR_BY_ID[S.letter.who];
    setCrown('my-house');
    root.innerHTML = `
      <div class="bq-stage ep-react">
        <div class="lg-top"><span class="rel-badge soon">chapter one · a letter</span></div>
        ${replayNote()}
        <h2 class="section-title">There's a letter on your mat.</h2>
        <p class="about">You've met everyone, you've had your two dates, and the day is done. When you come back in, something has been pushed under the door — a small folded letter, sealed with wax.</p>
        <div class="ep-letter">
          <p class="ep-letter-to">Dear you,</p>
          <p class="ep-letter-body">Welcome to Nowhere. I'm glad the bus stopped at the right place for once.</p>
          ${S.letter.line ? `<p class="ep-letter-body">“${esc(S.letter.line)}”</p>` : ''}
          <p class="ep-letter-body">Everyone is talking about the new one in the green-shuttered house, and I am no exception. When the boxes are unpacked, come and find me. I'll put the kettle on.</p>
          <p class="ep-letter-sign">— ${esc(c.name)}</p>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="button" id="ep-end">Finish the episode →</button>
        </div>
      </div>`;
    document.getElementById('ep-end').addEventListener('click', () => { S.stage = 'end'; save(); renderEnd(); });
  }

  const welcomeEarned = () => WELCOME_FRIENDS.every(id => (S.good || []).includes(id) || (S.log || []).some(l => l.id === id && l.key === 'friendship' && l.d > 0));
  function openWelcomeArt() {
    if (typeof App === 'undefined' || !App.openModal) return;
    App.openModal(`<div class="art-modal">
      <button class="modal-close" type="button" aria-label="Close">✕</button>
      <figure class="art-lightbox">
        <img src="${WELCOME_ART}" alt="Rosie, Nina and Ken on the porch at dusk, bringing a welcome basket">
        <figcaption class="hand">A welcome basket — Rosie, Nina and Ken, late in the evening</figcaption>
      </figure>
    </div>`);
  }
  function renderEnd() {
    try { localStorage.setItem(DONE_KEY, '1'); } catch (e) {}
    const welcome = welcomeEarned();
    if (welcome) { try { localStorage.setItem(WELCOME_KEY, '1'); } catch (e) {} }
    const rows = (S.log || []).map(l => `<li><b>${esc(nameOf(l.id))}</b> ${fxLabel(l.d, l.key)} <span class="hand">(${l.before > 0 ? '+' : ''}${l.before}% → ${l.after > 0 ? '+' : ''}${l.after}%)</span></li>`).join('');
    root.innerHTML = `
      <div class="bq-stage ep-react">
        <span class="rel-badge">end of episode one</span>
        <h2 class="section-title">The day ends in the house with the green shutters.</h2>
        <p class="about">${S.replay
          ? 'Replay — you\'ve seen this chapter before, so you can try other answers without anything changing.'
          : "That's chapter one. Your answers and your two dates moved these meters:"}</p>
        ${welcome ? `
        <div class="ep-welcome">
          <p class="about ep-welcome-text">In the late evening someone knocked at your door. When you open it, you see Rosie, Nina and Ken greeting you with a welcome basket.</p>
          <button type="button" class="ep-welcome-art" id="ep-welcome-art" aria-label="Welcome basket illustration — open it bigger">
            <img src="${WELCOME_ART}" alt="Rosie, Nina and Ken on the porch at dusk, bringing a welcome basket">
            <span class="hand ep-welcome-cap">click the picture to see it bigger ✦</span>
          </button>
        </div>` : ''}
        ${S.replay
          ? '<p class="hand">No meter was changed this time — replays never move meters.</p>'
          : (rows ? `<ul class="ep-log">${rows}</ul>` : '<p class="about">Nothing moved this time.</p>')}
        <p class="hand">Meters only move the first time you play an episode, and in the minigames — nobody can drag them by hand.</p>
        <div class="btn-row">
          <button class="btn primary" type="button" id="ep-again">Play the episode again</button>
          <button class="btn ghost" type="button" id="ep-all-chapters">← all chapters</button>
          <a class="btn ghost" href="town.html">Back to the town</a>
        </div>
      </div>`;
    document.getElementById('ep-again').addEventListener('click', () => start(true));
    const welcomeArt = document.getElementById('ep-welcome-art');
    if (welcomeArt) welcomeArt.addEventListener('click', openWelcomeArt);
    const all = document.getElementById('ep-all-chapters');
    if (all) all.addEventListener('click', exitEpisode);
    App.gameClear(SAVE);
    document.dispatchEvent(new CustomEvent('nowhere:ep1'));
  }

  /* the chapter list disappears while you are inside the episode (Ruth) */
  let backBar = null;
  function showBackBar() {
    const view = window.EPISODE_VIEW;
    if (view && view.hideList) view.hideList();
    const ph = document.querySelector('.page-head');
    if (ph) ph.hidden = true;
    if (!backBar) {
      backBar = document.createElement('div');
      backBar.className = 'ep-backbar';
      backBar.innerHTML = '<button class="ep-back" type="button" id="ep-back-chapters">← all chapters</button>';
      card.insertBefore(backBar, root);
      backBar.querySelector('.ep-back').addEventListener('click', exitEpisode);
    }
  }
  function exitEpisode() {
    card.hidden = true;
    const ph = document.querySelector('.page-head');
    if (ph) ph.hidden = false;
    if (window.EPISODE_VIEW) {
      if (window.EPISODE_VIEW.showList) window.EPISODE_VIEW.showList();
      if (window.EPISODE_VIEW.refresh) window.EPISODE_VIEW.refresh();
    }
    document.dispatchEvent(new CustomEvent('nowhere:ep1'));
    const wrap = document.querySelector('.window-wrap');
    if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function start(forceReplay) {
    noteOpen = false;
    if (!forceReplay) {
      const saved = App.gameLoad(SAVE);
      if (saved && saved.stage && saved.stage !== 'end') {
        S = saved; S.replay = !!saved.replay; S.log = saved.log || []; S.good = saved.good || [];
      } else {
        S = freshState(finished());
      }
    } else {
      S = freshState(true);
    }
    card.hidden = false;
    showBackBar();
    setCrown(S.stage === 'tour' ? (TOUR[S.i] || TOUR[0]).p : (S.stage === 'pick' ? 'fountain' : (S.picks && S.picks[0] ? ((CHAR_BY_ID[S.picks[0]].lives) || 'fountain') : 'fountain')));
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    save();
    render();
  }

  return { start, finished, inProgress };
})();
