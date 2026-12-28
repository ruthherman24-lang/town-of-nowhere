# The Town of Nowhere — website

A Sweet Amoris–style storybook site built from the hand-drawn plan in
`TOWN OF NOWHEREWEBSITE.pdf` (pages 1–2) and the three reference images
(`5203.jpg` map, `5213.jpg` "My Room" collage, `5170.jpg` meter style).

## Run it

Open `index.html` in a browser — that's it. No build step, no dependencies,
fonts and images are local.

To serve it on your machine or phone instead:

```bash
cd ~/town-of-nowhere
python3 -m http.server 8088
# then http://localhost:8088/
```

## Pages (the four tabs from the plan)

| Page | File | What's on it |
| --- | --- | --- |
| My Apartment | `index.html` | Your room ("My Room" collage), stats, who is around town today, how the metres work |
| The Town | `town.html` | The knitted map with a clickable pin on every place, kind filters, pop-up cards, and a list of every place underneath ("each name can be clicked") |
| My Episode | `episodes.html` | A window inside the page — episode list placeholder + a small dialogue preview (built to be finished later) |
| Characters | `characters.html` | Tabs Girls / Boys / Other / Activators with counts, card grid, unlock badges |
| Character profile | `character.html?id=astra` | Portrait with 3 expression "pics", soul flame, age / birthday / sign / job / lives-at, metres, room gate, mini map |
| Room | `room.html?id=astra` | Opens only when friendship is above +50%, otherwise shows the lock and progress |
| Wendy's pharmacy (Doctor's Office) | `doctor.html` | Opium the butterfly lies about every jar — do the opposite to pick the 3 medicine jars, grind 6× in the pestle, bottle it, collect $69 at the Town Hall → give it to Wendy: right = +3% friendship, wrong = “maybe next time, dear” + 2% hate that fades to 0 after 30 min (localStorage `town-of-nowhere-hate-decay-v1`, enforced by app.js) |
| Chef Remy's kitchen (Underworld) | `kitchen.html` | Soul-colour cooking: match each soul's two colours from the jars; wrong jar ×3 = soul lost; Zapada's breath frosts jars for 3 s and freezes the pot on souls 3 & 6 (warm it in 6 s); 8 souls → $35, Remy +2%, Zapada +1% if none lost |
| Sebastian's potion (Library — forbidden section) | `potion.html` | Follow the recipe (3 ingredients → curse → stir ×3 → bottle → cap); wrong = BOOM, start over; right = $14 + 3% Sebastian + "don't breathe a word to Orion" → Town Hall, you tell Orion everything → illustration of Orion smacking Sebastian's head |
| The Town Hall ledger (Town Hall, Orion) | `ledger.html` | 15 papers → File it / Shred it / Gossip, every 5th paper a "who is this rumour about?" guess → $40 via Orion → +2% Orion, bonus secret for a perfect desk |
| Barista for a day (Flynn's Tavern / the bistro) | `bistro.html` | Flynn's hard day: order shown 5 s → write it down from memory → right earns a $2 tip if you're nice, wrong costs that customer 1% friendship; 41 customers → $30 via Orion → Flynn +2% friendship |
| Corey's mail round (Lighthouse) | `mail.html` | 42 letters: envelope → stamp → right mailbox → $56 via Orion gossip → Corey thanks you (+1% friendship) |
| Rosie's flower shop (Flower Shop) | `flower.html` | Sort 12 scattered flowers into rose/tulip/daisy baskets → build the customer's exact bouquet → pick a vase in the Antique Shop → deliver to the right address → $20 via Orion gossip → Rosie compliments you (+3% friendship) |
| The forbidden section (Library, Blake's night mission) | `forbidden.html` | Hold RUN while Talia sleeps (2–3 s), release & crouch when awake (4 s) × 4 piles → find the humming book → Blake pays $100 at the Triplets Mansion and +3% Blake friendship |
| Ken's paperwork (Town Hall) | `ken.html` | Sign 10 papers → stamp each with the right stamp → file in the right tray → $45 via Orion gossip → tell Ken: praise + +2% friendship |
| Tailor an outfit (Beauty Boutique) | `boutique.html` | Barbie's minigame: order docket → fabric → measurements → 3 seam timing clicks → detail + gemstone → ship to the right address → collect $50 + gossip from Orion at the Town Hall → tell Barbie (+3% friendship, snarky compliment) |
| Make your own bubble tea (Bubble Tea shop) | `bubble-tea-menu.html` | Normal cup $15 (1 tea + 1 boba) or double-flavour cup $20 (2 teas + 2 bobas); every flavour has its own effect, the cup's effect is saved as 'how you feel now' (`town-of-nowhere-tea-effect-v1`) |
| Bubble tea rush (Bubble Tea shop) | `bubble-tea.html` | Maggie's minigame: match each customer's exact tea + boba; wrong = +1 hate with them (free remake → back to 0); perfect shift = Maggie +1 love, +3 friendship, −1 hate |
| Catch the criminal (police station) | `police.html` | Jake's memory minigame: 30 s with the suspect's photo, then a 6-man lineup where five are wrong in exactly one feature. Win: +5 friendship (3 catches/day) and a polaroid of you and Jake |
| Pets of Nowhere | `pets.html` | Every pet (and Vanessa's robot helper) in town with a drawing, owner link and home — reached from the Characters page, the footer, or any profile's Pets field |
| Fishing minigame | `fishing.html` | Bait-picking + strike-timing game at the Fisherhouse — reached from the Fisherhouse pop-up on the map, from Kayl's profile, or directly |

## The rules from the plan, as built

- **Girls, Boys, Other** are datable: they have **Love, Hate and Friendship** metres.
- **Activators** are not datable: they only have a **Friendship** metre.
- Every metre goes from **−100% to +100%**, starts at **0**, and moves **independently**
  (loving someone more does not make you hate them less).
- Metres are dragged with the gold star (or keyboard arrows, Home / End, `0`).
  They are saved in `localStorage`.
- **Friendship above +50%** unlocks the character's room (`room.html?id=…`) and shows
  a "room unlocked" badge. Love above +50% shows "listens to you more".
- Every place on the map can be clicked; every name in a pop-up can be clicked.

## Fishing minigame (`fishing.html`)

- Reachable from the **Fisherhouse pop-up** on the town map ("Play: Fishing at the pier") and from **Kayl's profile**.
- Each round a fish swims up with a clue. Pick one of **three baits** — `Berry Dough`, `Honey Corn`, `Glow-worms` — the
  one that fish bites. Wrong bait costs a bobber; right bait starts the bite.
- Then **strike**: a star sweeps along a track, tap/click/Space when it is inside the gold zone. Closer to the centre
  scores more (perfect +10, good +5). Miss the zone or dither and it slips off.
- 3 bobbers per session. Every 4 catches = level up (faster sweep, smaller gold zone, less think-time).
- Score = fish value (10/15/30 by rarity) + timing bonus + streak bonus (2 per streak, max 10).
- Each catch gives **+2 friendship with Kayl**, capped at +10 per day (moves the real meter, so the +50% room rule applies).
- **Creel** collection (9 species, unknown ones show as `???`) and **best score** persist in localStorage.
- Keyboard: `1`/`2`/`3` pick bait, `Space`/`Enter` strikes and advances.
- Fish, baits, clues and rarity weights live in `FISHING` at the end of `js/data.js`; game logic in `js/fishing.js`;
  styles in the "FISHING AT THE PIER" section of `css/style.css`.

## Files

```
index.html · town.html · episodes.html · characters.html · character.html · room.html · fishing.html · pets.html
css/style.css        all styling (cream dotted paper, terracotta outlines, candy pills)
js/data.js           ← the only file you edit to add characters, places or fish
js/app.js            rendering, portraits, soul flames, metres, modal, storage
js/fishing.js        the fishing minigame (bait choice, strike timing, score, creel)
js/pets.js           pet illustrations + the Pets of Nowhere page (data in PETS, js/data.js)
js/police.js         'Catch the criminal' minigame at the police station (mugshot SVG faces, 30 s study timer, lineup, reward photo)
js/bubbletea.js      'Bubble tea rush' minigame at the Bubble Tea shop (deterministic favourite blends, tea+boba picker, hate/forgive flow, Maggie's perfect-shift reward)
js/boutique.js       'Tailor an outfit' minigame at the Beauty Boutique (docket spec, fabric/cut/detail/gem/address checks, sewing timing, Barbie friendship)
js/orion.js          Shared Town Hall payout: 3 random gossip lines from 72 + reaction buttons, then Orion pays the minigame's amount (boutique $50, bubble tea $15, police $70, doctor $69, Ken's paperwork $45) and +1% Orion friendship; wallet in localStorage 'town-of-nowhere-wallet-v1'
js/doctor.js         'Wendy's pharmacy' minigame (inverted butterfly clues, pestle grind, vial result, timed hate decay)
js/bubbleteamenu.js  'Make your own cup' menu at the Bubble Tea shop ($15 / $20, flavour effects, wallet spend via Orion.addWallet)
js/place.js          place.html — visit any pin: custom painting (assets/places) or map crop, plus character cutouts (assets/cutouts, webp, hip-cropped) standing in painted places; appearance chance = FREQUENTS top 3–4 per place (data.js), everyone else 3–10% deterministic (activators stay out of the fountain; nobody drops by my-house); round 'Look around' button re-rolls
assets/map.jpg       the map (from 5203.jpg)
assets/room.jpg      the "My Room" collage (from 5213.jpg)
assets/faces/        66 player avatars, f01–f66.jpg (360×360). Faces 2–7 are Ruth's six office/plaid portraits; the original 60 faces shifted down to f08–f66. Saved pick: localStorage town-of-nowhere-face-v2 (auto-migrates v1: 1 stays 1, 2–60 → 8–66).
assets/meters-ref.jpg the metre style reference (5170.jpg)
assets/fonts/        Fraunces, Nunito, Caveat (woff2, self-hosted)
assets/favicon.svg
```

## Adding / editing things

**A character** — add an object to `CHARACTERS` in `js/data.js`:

```js
{
  id:'nova', name:'Nova', cat:'girls',      // girls | boys | other | activators
  age:21, birthday:'1 May', sign:'Taurus',
  job:'Night baker', lives:'bubble-tea',     // any id from SPOTS
  soul:['#7B5EA7', '#F6C453'],               // main colour + sparkles (2nd optional)
  ability:'…', about:'…',
  room:{ desc:'…', filter:'hue-rotate(200deg)', notes:['…','…'] },
  pal:{ skin:'#F3D3BF', hair:'#3E2A4F', hairStyle:'long', fringe:'parted', eyes:'#7B5EA7', outfit:'#7B5EA7' }
}
```

Portrait options: `hairStyle` = `long | bob | bun | short`, `fringe` = `full | parted | curtain`.
Counts, tabs, map pop-ups, the mini map and the rooms all update by themselves.

**A place** — add an entry to `SPOTS` in `js/data.js` with `x` / `y` percentages
of the map image, a `kind` (`home | shop | civic | wild | landmark`), a description
and a `residents` list. It appears as a pin on the map and in the list below it.

## Notes

- Cast comes from Ruth's character sheets (`Characters.pdf`, 42 characters). Girls / Boys are datable;
  Other (titans, gods, dragons, unicorn, deer) and Activators (students, wise ones) are undatable and only
  have a friendship meter. Zodiac signs are calculated from the birthday.
- Character portraits are generated SVGs (no image files), so every new character
  gets a consistent face in the page style. Non-human characters (bear, skeleton, unicorn, deer, dragon)
  have their own creature portraits.
- Room interiors are a tinted placeholder using the "My Room" collage — swap in real
  room art later by replacing `assets/room.jpg` per character (see `room.filter`).
- The episodes page is deliberately a placeholder, shaped like a window inside the page.
js/kenpapers.js      "Ken's paperwork" minigame at the Town Hall (sign 10, stamp, file; +2% Ken friendship)
js/forbidden.js      'The forbidden section' sneak minigame (Talia sleep/awake cycles, hold-to-run, humming book, Blake $100 + 3%)
js/flower.js         "Rosie's flower shop" minigame (sorting, bouquet order, vase pick, delivery, $20, +3% Rosie)
js/mail.js          "Corey's mail round" minigame (42 letters, envelope/stamp/box, $56, +1% Corey)
js/bistro.js        "Barista for a day" minigame (5 s order, 41 customers, $2 tips, $30, -1% on wrong)
js/ledger.js       "The Town Hall ledger" minigame (Orion: 15 papers + 3 who-is-it guesses, $40, +2% Orion)
js/potion.js        "Sebastian's potion" minigame (recipe steps, explosion retry, $14, +3% Sebastian, Orion smack illustration)
assets/illustrations/orion-smack.jpg  generated illustration (Orion smacks Sebastian)
js/kitchen.js       "Chef Remy's kitchen" minigame (soul colours + Zapada frost, $35, +2% Remy, +1% Zapada)

## The rest of the cast — shared engine games (`js/mg.js`)

Fourteen small games for everyone who didn't have one, all built on one engine (`js/mg.js`): each page is just a JSON config passed to `MG.start('#gm-root', {...})`. Round types: `choice` (with optional timer / `shoo` overlay / `ferret` hint-removal), `sequence` (with optional `freeze` tiles), `timing` (moving marker + green zone, `speed` = % per second) and `hunt` (odd cell that keeps moving). `MG.debug()` returns round state for tests.

| Page | Game | Who / where | Reward |
|---|---|---|---|
| `antique.html` | The appraiser's eye | Violette + Angel · Antique Shop | $22, +2% Violette, +2% Angel |
| `vanessa.html` | Bug hunt | Vanessa (+Daedalus) · Vanessa's House | $18, +2% Vanessa |
| `nyx.html` | Silent steps | Nyx · Forest | $20, +2% Nyx |
| `talia.html` | The right shelf | Talia (+Mimi) · Library | $16, +2% Talia |
| `tulips.html` | Tulip rows | Nina + Kaylyn · Nina's House | $15, +2% Nina, +2% Kaylyn |
| `hallpass.html` | Hall pass | Linette + Anika · School | $14, +2% Linette, +2% Anika |
| `recess.html` | The bucket drop | Jason + Chris + Jin · School | $12, +2% Jason, +1% Chris, +1% Jin |
| `quiz.html` | Magical science | Sirius + Prof Figg · School | $20, +2% each |
| `detective.html` | The missing rose | Poe + Oliver · Police | $25, +2% each |
| `openmic.html` | Open mic | Anthony · Flynn's Tavern | $16, +2% Anthony |
| `possie.html` | Baking with Mittens | Miss Possie · Vanessa's House | $15, +2% Miss Possie |
| `gulls.html` | The gulls' answer | Old Man of the Sea · Beach | $10, +2% Old Man |
| `roots.html` | Roots & songs | Icy + Quinn + Iris · Ancient Tree | $18, +1% each |
| `cubs.html` | The cubs' riddles | Astra, Doey, Leto, Otel, Artemis, Apollo · Ancient Ruins | $12, +1% each |

js/mg.js           shared minigame engine (choice / sequence / timing / hunt rounds, payouts, friendship)

## Meters (read-only by hand)

Meters can no longer be dragged or reset: the slider handlers in `js/app.js` are gone (`bindMeters()` is a no-op, no `#reset-char`, no `#reset-all` in the footer) and the tracks render as `role="img"`. They only change through `App.setMeter`, which is called by:

- **every minigame** (see the tables above), and
- **episode choices** — `episodes.html` + `js/episodes.js`: Episode 1 “The Bus That Stops Nowhere” is playable; each choice point has a right answer (friendship +3) and a wrong one (friendship −1/−2 or hate +2), with the change shown in a chip and listed on the end screen. Episodes 2–3 show “in progress”.

### Pet portrait on character profiles

All 42 profiles share the same header: `.profile-head` is a flex row with the identity block (pills, name, alias, job) on the left and — when the character owns a pet — a **round pet portrait** on the right, in the blank space above the Soul card (matching Ruth's mockup): 128 px circular `assets/pets/<id>-face.jpg` image, pet name and species, linking to `pets.html#pet-<id>`. Two pets (Ken: Star + Loony) show two circles. Characters without pets skip the portrait entirely; Sharlby (no sheet yet) shows a round “S”.

### Episode scene: crown + standing characters

- **Crown**: the episode player has a banner at the top (`#ep-crown`) showing the painting of the place you are currently in, with “you are in <Place>” — it stays there through the dialogue and only changes when the episode walks to a new place.
- **Scene**: below the crown, dialogue beats show the place painting full-width with the speaker standing in it as their **cutout figure** (same body cutout used on the place pages: `assets/cutouts/<id>.webp`, full-body `-full.webp` for activators, 84 % / 96 % of scene height), a place tag linking to `place.html`, and the dialogue bubble underneath. Walking beats pan the painting with “walking to <Place>…” and no figure.

### Playing a game 5 times in a day → +2 love

`App.trackPlay(charId)` (app.js, localStorage `town-of-nowhere-gameplays-v1`) counts completed plays per character per day. The 5th play of the day, once per character, adds **+2% love** and shows a toast. Every minigame calls it at its reward step (fishing, police, bubble tea, Ken, boutique, doctor, forbidden, flower, mail, bistro, ledger, potion, kitchen, and the MG engine via `reward.lead`). Only characters with a love meter (datable, not taken) receive the bonus — married / non-datable characters (Flynn, Orion, Nina, Anthony, Remy…) simply have their plays counted.
