---
paths:
  - "src/streak*.js"
  - "src/streak.css"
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
