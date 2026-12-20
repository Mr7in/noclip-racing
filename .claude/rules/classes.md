---
paths:
  - "src/pi.js"
  - "src/pi-data.js"
  - "src/pi.css"
  - "scripts/pi/**"
---

# Car classes and the performance index (20 Dec 2026)

Scope and Martin's decisions: project doc `claude/autoklassid-pi-skoop.md`.

- Every car has an index (PI, at most four digits) and a class: D under 650, C 650, B 800, A 1000, S 1200, R 1450 and up
  (`CLASSES`, src/pi.js). Always shown together as one badge, `piBadge( car, pi )` (src/pi.css): the letter alone would be
  mistaken for the insurance class B0..B10 (boonus.js has its own `CLASSES` and `classOf`: main.js imports ours as
  `PI_CLASSES`, `piClass`).
- **The number comes from the game's physics, never from the paper figures** (horsepower per tonne missed by hundreds of points).
  scripts/pi/measure.mjs drives each car in Jolt with the arcade model (flat out from a standstill, the most side grip at
  four speeds, braking); scripts/pi/build.mjs puts that round a reference lap (eight straights of 120..1000 m, corners of
  12..90 m) and writes src/pi-data.js. PI = 500 + 51.64 x (112.29 - lap). The constants are fixed, so a new car moves nobody.
  No nitro, no Roadster thrusters.
- **A new car, or a change to the handling or a car's data: run `node scripts/pi/build.mjs`.** `npm test` measures again
  (`--check`) and fails on a missing car or a drift over 12 points.
- Shown: garage (every card, the car's name with the "?" that opens `openPiInfo`), all board tables (`carCell`; a phone shows the
  badge without the car's name), the Live linn list, the name tag over a live driver, the results head. Not on ghosts or the HUD
  (Martin's pick).
- Boards: `times.pi` and `scores.pi`, the index the result was driven with. The columns are added on first use
  (`piColumns`; on purpose no migration file). An older row counts as its car's factory index (`PI_OF`). GET /api/board?id=
  takes `&cls=D..R`: each driver's best in that class, ranked in it. `cleanPi` lets an index through only from the factory
  figure to 250 over it. The filter row is on the Edetabelid page (`classFilter`, not on bk., patrol, courier, polt boards).
- Worker test: scripts/pi/board-test.mjs (its head says what it needs).
- **Tuning parts (20 Dec 2026)**: wings and aero parts change the car's data (tuning.md, stage 4); their points per car are
  src/pi-parts.js (scripts/pi/parts.mjs), and main.js `tunedPi` is sent with results (account.js `usePi`) and shown on the
  garage badge. A change to the handling: run parts.mjs again too.
- **When engine parts come**: `stockPi( car )` in account.js submit / score becomes the tuned index; piBadge in the garage, the
  results and the live tag take it too (live.js must send it); and times / scores need the class in their primary key, because
  (user, track, car) keeps one row per car: a tuned time would replace the factory car's time in the lower class. Measure
  tuned cars with measure.mjs on a changed spec.
- Checked: headless Chrome, 1600 x 900 and a phone, with a local worker. Not checked: a real phone, a pad on the filter, two live
  players.
