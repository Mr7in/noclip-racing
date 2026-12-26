---
paths:
  - "src/streak*.js"
  - "src/streak.css"
  - "src/car-look.js"
  - "scripts/icons/looks.*"
  - "scripts/streak-test.mjs"
  - "migrations/0025_streak.sql"
---

# The daily streak (Martin, 26 Dec 2026)

Martin: 30 days on signing in, every milestone opens a car that is NEW to the game; the soft rule; the first thing seen on the front page; it has to
bring the player back every day; the 1.99 EUR pack opens these cars too.

- **Rules: `src/streak-core.js`**, one file for the worker, the game and the test (`node scripts/streak-test.mjs`, in npm test). A day = Tallinn's date.
  Two days off in hand; a longer gap falls back to the last milestone and fills them again; `hi` (furthest day ever) opens the cars, so an opened car stays.
  100 XP a day, 300 on every 7th day and on milestones. 30 days once per account; a new season is not built.
- **The server counts** (`POST /api/streak`, table `streaks`, made on first use and in migrations/0025). `fresh: true` goes to one call only (tried with three
  at once): only that one gives XP and the card. The XP itself is the client's ledger, as every other XP. A hand reset (table `resets`) starts it over.
- Cars: day 3 `m3e46`, 7 `stratos`, 14 `rx7`, 21 `lmgt3`, 30 `gt40`. `car: null` in `MILES` = a surprise car (drawn as ?); everybody whose `hi` is past it has the car the day it is put in.
- Screen: `src/streak.js`. Strip `#hub-streak` = first row of Avaleht; card in `#signask`, once a day, only when the menu's home is open with nothing over it
  (after "press any key" and the sign-in's own welcome), never in a drive. Enter on a fresh menu still drives: the first-focus line in main.js skips the strip.
  A guest sees the strip and gets the sign-in card from it.
- Garage: group `streak` (main.js `groupOf`), lock text, bar. `badges.js` `streakOpen` is the lock; `account.paid` goes past it like for all but the secret cars.
- Not done: a view of its own in Karjaar (the card opens from the strip at any time), a reminder by mail or push.
- Looked at in headless Chrome on 26 Dec: guest, day 3 / 5 / 7 / 8 / 9, a fall back, upright and sideways phone. Not on a real phone, not with a pad, the sound not heard.

## No empty days: a gift on each of the other 25 (Martin, 26 Dec 2026, later)
- Martin: every day gives something (XP, a rim, a colour, a livery or decal for every car); the milestones are cars. Then: **do not give parts the game
  already has, find new wheels on Sketchfab**. So no engine parts in it: 10 wheels, 6 paints, 5 wraps, 4 stickers, the XP as before.
- **`src/streak-gifts.js`** `GIFTS` = day -> [ kind, id ] (no DOM; the test checks that each of 30 days has a car or a gift and that the gift exists). Open from `hi`
  like the cars (`giftOpen`), never stored as won; the paid pack does not open them. A day walked again after a fall back pays 300 XP in the gift's place (`dup`).
- **Looks: `src/car-look.js`**. Paint, wrap, sticker are one shader patch on the car's body materials, drawn from the body-frame position: no UVs, every car.
  `S.look[ car ]` = 'gold.topo.gull' (store `look`, on the account's save), `car.setLook( code )`, main.js `fitLook`. **Before `dirt.attach`**: the dirt's lines wrap
  round it (its roughness / metal lines moved to `normal_fragment_begin` for this). A car that never had a look keeps its plain shader. `BODY_MATS`: cars whose
  body has no `paint` material; `KEEP`: glass and grilles drawn into the picture that must not take the colour. A new car: look at it with
  `python3 scripts/icons/looks.py sheet out.jpg <car> "gold..,.est.gull"`. Not on the fire engine and the ambulance (`NO_LOOK`).
- Others see it in the Live city (`lk` in worker/live.js, format checked, ownership not); ghosts, the light far copies' wraps and replays of others do not show it.
- **Wheels**: public/models/wheels2.glb (1 MB, fetched only when one is wanted), `f: 2` in wheels-data.json, `SET=2 node build-wheels.mjs`. CC BY 4.0, own names.
- Tiles: public/looks.webp (`looks.py tiles`, LOOK_KINDS' order), public/wheels.webp (`wheels.py tiles`). **The CSS sizes count the tiles** (1500 %, 2600 % in streak.css,
  menu-v4.css, shopcard.css): change them with the lists.
- Garage: Varv page (now shown for fixed-livery cars too, looks only), Veljed page. Locked ones can be looked at on the car (`glPeek`).
- Checked headless: cards of days 1, 5, 8, 9, 12, 13, upright and sideways phone, the garage, a drive in gold; every car on sheets. Not: a real GPU, a pad, a second player in the Live city.

