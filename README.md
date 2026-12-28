# The Town of Nowhere

A cozy little storybook game about a strange, friendly town and the people (and pets) who live in it.

It started as a just-for-fun project inspired by a doll game I love playing with my sister — the kind where you make a character, wander around a town, befriend people, unlock their rooms, and invent your own little stories along the way. This is our own version of that feeling: an AI-generated storybook town, a cast of 42 residents, small everyday mini-games, and lots of little secrets to find.

Shoutout to my girlies: Alex, Charida, Dorcas, Anja, Sabrina and Mais. I love you so much.

## Play

- **Online:** <https://ruthherman24-lang.github.io/town-of-nowhere/>
- **Offline:** open `index.html` in a browser. There is no build step and nothing to install.

If you prefer a local server:

```bash
cd town-of-nowhere
python3 -m http.server 8088
# then open http://localhost:8088/
```

Your progress is saved in your browser (`localStorage`), so it stays on the device and browser you play on. There are no accounts and no server.

## What you can do

- **Explore the town map.** Every place has a pin you can click, with paintings, residents who might be hanging around, and small things to do.
- **Meet the residents.** Each character has a profile with a portrait, likes, job, home, pets, and a little story.
- **Build relationships.** Characters have **Friendship**, **Love**, and **Hate** meters that run from −100% to +100%. They change through games and episode choices — not by dragging a slider.
- **Unlock rooms.** Get a character's friendship above +50% and their room opens up, with its own description and details.
- **Play mini-games.** Help at the pharmacy, cook souls in the Underworld, brew a potion in the forbidden section, sort flowers, deliver mail, make bubble tea, solve a police lineup, go fishing, and more — each one earns a little money and friendship.
- **Collect and customize.** Pick a face for your character, keep a cork board of things you find, and adopt a daily routine around town.
- **Follow the story.** Episode 1, *The Bus That Stops Nowhere*, is playable with choices that affect relationships. More episodes are in progress.
- **Visit the pets.** All the town's cats, dogs, owls, ferrets, robots, and other companions have their own page.

## Pages at a glance

| Page | What's there |
| --- | --- |
| `index.html` | Your apartment: your room, stats, who's around town, and your face picker |
| `town.html` | The clickable town map and a list of every place |
| `characters.html` | Everyone in town, sorted into Girls / Boys / Other / Activators |
| `character.html?id=astra` | A character's profile, meters, pets, and room status |
| `room.html?id=astra` | A character's room, unlocked once friendship is above +50% |
| `episodes.html` | The story player (Episode 1 is playable) |
| `pets.html` | The pets of Nowhere |
| `fishing.html` | The fishing mini-game at the pier |
| Many other `.html` pages | Mini-games and locations, reached from the map and character profiles |

## How the relationships work

- **Girls, Boys, and Other** are datable and have **Love**, **Hate**, and **Friendship** meters.
- **Activators** are not datable and have only a **Friendship** meter.
- Every meter runs from **−100% to +100%**, starts at **0**, and moves independently.
- Meters can't be edited by hand. They only change through mini-games and episode choices.
- **Friendship above +50%** unlocks a character's room. **Love above +50%** means they listen to you more.
- Some games give a small bonus the fifth time you play them in a day.

## For developers

This is a static site: plain HTML, CSS, and JavaScript with no framework, build step, or dependencies. Everything is meant to be easy to edit by hand.

### Project layout

```
*.html               pages for the town, characters, story, pets, and each mini-game
css/style.css        all styling (cream dotted paper, terracotta outlines, candy pills)
js/data.js           the main data file: characters, places, pets, fishing data
js/app.js            shared rendering, characters, meters, storage, music widget
js/place.js          place pages (art, visiting residents, "Look around")
js/mg.js             shared engine for the smaller mini-games
js/<game>.js         individual mini-game logic
assets/              map, room art, portraits, cutouts, pets, fonts, illustrations
_cutouts_new/        local cutout-refresh scratch folder (not needed to run the site)
```

### Adding a character

Add an object to `CHARACTERS` in `js/data.js`:

```js
{
  id: 'nova', name: 'Nova', cat: 'girls',   // girls | boys | other | activators
  age: 21, birthday: '1 May', sign: 'Taurus',
  job: 'Night baker', lives: 'bubble-tea',
  soul: ['#7B5EA7', '#F6C453'],             // main colour + optional sparkle colour
  ability: '…', about: '…',
  room: { desc: '…', filter: 'hue-rotate(200deg)', notes: ['…', '…'] },
  pal: {
    skin: '#F3D3BF', hair: '#3E2A4F', hairStyle: 'long',
    fringe: 'parted', eyes: '#7B5EA7', outfit: '#7B5EA7'
  }
}
```

Portrait options: `hairStyle` = `long | bob | bun | short`, `fringe` = `full | parted | curtain`.
Counts, tabs, map pop-ups, mini maps, and rooms update automatically.

### Adding a place

Add an entry to `SPOTS` in `js/data.js` with `x` / `y` percentages on the map,
a `kind` (`home | shop | civic | wild | landmark`), a description, and a
`residents` list. It appears as a pin and in the list below the map.

### Mini-games

There are individual games for the bigger locations (Wendy's pharmacy, Chef Remy's
kitchen, Sebastian's potion, the Town Hall ledger, the bistro, the mail round, the
flower shop, the forbidden section, Ken's paperwork, the boutique, bubble tea, the
police station, and fishing). The rest of the cast shares a small engine in
`js/mg.js` with four round types: `choice`, `sequence`, `timing`, and `hunt`.
`MG.debug()` returns the current round state for testing.

### Notes

- Cast and locations are inspired by our dolls and character sheets. All artwork is AI-generated.
- Character portraits are generated SVGs, so new characters automatically get a
  consistent look in the page style.
- Room interiors are tinted placeholders using the "My Room" collage; swap in real
  room art later if you like.
- The music widget only loads a YouTube embed when the player turns the tune on.
- `_cutouts_new/` is a local working folder for rebuilding transparent cutout art.
  It is not referenced by the site and is excluded from the public repository.
