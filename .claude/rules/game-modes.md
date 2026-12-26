---
paths:
  - "src/replay.js"
  - "src/filmer.js"
  - "src/modes.js"
  - "src/street-jumps.json"
  - "src/vigur.js"
  - "src/career.js"
  - "src/courier.js"
  - "src/driftscore.js"
  - "src/driftzones-data.json"
  - "src/xp.js"
  - "src/speedcams.js"
  - "scripts/speedcams/**"
  - "src/boonus.js"
  - "src/road-rules.js"
  - "scripts/boonus/**"
  - "src/map.js"
  - "scripts/drift/**"
  - "scripts/courier/**"
---

# Drift areas, career, courier, ghosts

## Drift areas: the timed drift mode (6 Dec 2026, night)
- Martin: every round drift zone is gone from the city (Haabersti ring, Viru ring, Kristiine ristmik, Terminali plats, the airport
  apron, the Ülemiste / Rocca al Mare circles). The drift mode is now a session: drive into a drift area, 3-2-1, then four minutes
  (`DRIFT_SECS` in modes.js) to score as much as you can inside it. Leaderboard per area: `zone.dz.<id>` (the worker takes any
  `zone.*` board; the old `zone.<name>` boards stay in the database but are not listed). Local bests: store `dz1`.
- Ten areas, real outlines (not circles): `python3 scripts/drift/osm-all.py Tallinn.osm.gz all.pkl` (every tagged way in world
  metres, 25 s), then `python3 scripts/drift/build-zones.py all.pkl [plot folder]` -> src/driftzones-data.json ({ id, name, rings
  (outer + holes, even-odd), start [ x, z, yaw ], area }). With a plot folder it draws each area over OSM into it (scripts/drift/plot.py). Areas: Lilleküla stadium's triangular car park (P4, way 736839243), Rocca al Mare's whole
  retail ground up to Paldiski mnt and Mõisa tee (roof car park included), Ülemiste keskus with the multi-storey car park and the
  roads round it (Tartu mnt left out), Õismäe ring (the roundabout by Haabersti loomakliinik) and its arms, Tondi ringid (the
  Tondiringid lap + Tondi tänav's roads + the Selver car parks), the whole Pärnu mnt / Järvevana tee interchange, Vanasadam (A to D
  terminal, cruise mole, Admirali sild), Lennusadam, the Kopli peninsula tip from Eesti Mereakadeemia, IKEA + Kurna Park.
- Start: in free roam, stopping (3 km/h or less) for 1 s inside an area starts the session where the car is (not under a fuel roof,
  not during a viewpoint shot); after a session the area re-arms once the car leaves it or passes 25 km/h. From Sõida > Drift the
  car is put on the area's `start`. The car is held (handbrake) through the countdown like a race start.
- Scoring: the normal combo (src/driftscore.js). Only combos banked inside the area add to the session; leaving the area kills the
  running combo; more than 20 s outside ends the session (`DRIFT_AWAY`). Ending from the pause menu banks and shows results.
  Results screen (hub.js `show`, kind 'drift'): points, combos, biggest combo, delta to the personal best.
- **Start only at the pillar or from the menu (Martin, 13 Dec 2026; replaces "stop anywhere in the area" above).** Spawning from the
  map into an area started a session at once, which he found disturbing. Now the car must stop within `DRIFT_PAD` (7 m; the stunt
  park's own `pad` 14 m) of the area's pink pillar (`Z.start`). main.js `teleport()` sets `dzArmed` and `sjArmed` false, so landing
  on a drift or ski jump pillar starts nothing until the car has driven off it. Rule for every mode: menu or pillar, never a spawn.
- poi.js `driftZones()` / `inZone( Z, x, z )`; the maps draw the outlines (map.js, `{ rings, name, E, N, r }`).
- **No pink areas on the game's maps (Martin, 19 Dec 2026).** The minimap and the big map show only the drift start (the pink disc
  in `events`). map.js draws an outline only for `zoneNow` (the area whose session is running: main.js sets it on both maps,
  leaving the area kills the combo, so the edge has to show then) or with `zoneAll` (the menu's intro map).

## Vigursõit: the gymkhana courses (13 Dec 2026)
- Martin: gymkhana is neither drift nor a time trial on a circuit, so it is its own discipline, "Vigursõit" (EN stays "Gymkhana";
  kind `gym`, turquoise). Real gymkhana is timed with cone penalties, so it stays a time discipline, not points.
- Rules (modes.js `circuit`, tracks with `gym: true`): one run, not laps. Gates in order as before. Past the finish line `r.box` is
  set and the clock runs on until the car's centre stands still (under 0.9 m/s) in the stop box (vigur.js `STOP`, `inStop`); then the
  time is saved like a lap and `onFinish( { kind: 'gym' } )` opens the results (main.js `circuitResult`, with `cones`). A cone is
  +1 s (main.js `airport.onCone`), shown big: `game.pop( '+1 s', 'pen' )`, #pop.pen in index.html. No reverse direction.
- (14 Dec 2026) a fourth: `vigur-harku`, Karjääri vigursõit in the Harku stunt park (places/stuntpark.md); its tyre stacks are not
  penalised like cones (they are raceway stacks and fly).
- (18 Dec 2026, late) the depot course is the first that is not a loop (`open: true`, board `vigur-bussipark2`): start and finish apart, see places/bussipark.md.
- (22 Dec 2026, evening) a seventh: `vigur-kopli`, Kopli vigursõit in BLRT's yard (places/kopli.md): through a hall, a jump off the quay onto a
  bulk carrier's deck and off it again. Its deck gates need no `deck`: the site's ground hook answers the deck when no height is asked.
- (22 Dec 2026) a sixth: `vigur-kristiine2`, Kristiine vigursõit from the centre's roof down the ramp to the covered floor and over the bridge (second layout)
  (places/kristiine.md). `deck: true`: a course on a deck above the ground starts and resets on the gate's own height.
- (18 Dec 2026) a fifth: `vigur-bussipark`, Bussipargi vigursõit in TLT's Kadaka tee depot (places/bussipark.md): parked buses to
  jump over on trailer ramps (`own` kickers, drawn by the site), circle and drive an eight round, the wash hall to drive through.
- Three courses, new board ids because the courses and the rules changed (old boards stay in the database, unlisted): `vigur-tll`
  (airport south apron, was `kymkaana`), `vigur-terminal` (was `terminal`), `vigur-sadam` (was `sadam-laev`).
- What a course is drawn with (src/vigur.js `buildVigur`, called from airport.js `buildCourse` and vanasadam.js `buildCourse`):
  turquoise chevrons along the whole driving line (also on Silja's car deck: he could not tell what to do on board), a painted word
  before each element (stretched like road paint), an inflatable pillar in every full circle and in the ship's U-turn, a kicker
  (0.55 m, `kicker()`; the sites' ground hooks add `kickAt`) under an inflatable arch, the yellow stop box. Three draw calls a course.
  Pillars and arch legs are solid (`posts` in the site's treesNear, `kind: 'plastic'` for the hit sound, vehicle.js).
- Elements so far: slalom, 180, 360, figure eight (airport south: two pillars, one each way), jump, stop box. Not built: foam block
  walls to drive through, a reversing garage, drift gates.
- Airport south apron, the start (Martin, 13 Dec 2026, night: no chevrons at the start, tiny cones). Two faults, both older than the
  course: (1) `await ... W.loadTerrain( a, b ).promise` waited for nothing (loadTerrain returns the promise itself), so the paving
  was built on the coarse 50 m heights, up to 0.6 m above the ground the car, the cones and the paint stand on; the same line was in
  skijump, stuntpark, tabasalu, lauluvaljak and vabaduse and is fixed in all six. (2) the map's own paved area (roads.js, 5..6 cm up)
  lies under part of that apron at the concrete's height: airport `hY` is now smoothAt + 4 cm, and `polygon()` cuts an edge while
  the ground at its middle is over 1.5 cm off the chord. Find such things with a top-down list of every surface under a point.
- Checked with headless Chrome: scripted run through every gate and into the box on all three (the results open), pictures of
  each element. Not driven by hand: the kickers' feel, the pillars' bounce.
- (17 Dec 2026, Martin) **The south apron's kicker did nothing**: the map's own paved area (roads.js driveY) lies under it and the
  airport ground hook asked the streets first, so the car drove through it. airport.js `hook` now asks `kickAt( KICKS )` before the
  streets (probed: 0.55 m at the lip, the terminal kicker too). **Slalom gates**: the slalom was easy to cheat, the gates every 36 m
  (12 m wide) let a straight line through the cones pass. gymkhanaTracks now puts one gate per slalom cone (`D.slalom`), square to
  the driving line where it passes the cone, `SL_OUT` 6 m out on that side, width 8 (catch = w/2 + 1.5 ends 0.5 m past the cone's
  centre); the regular gates within 6 path points of one are dropped. Off-line positions go to modes.js as `T.gxz` (per gate
  [x, z] or null). Checked: a straight line stops at the first slalom gate, the real line passes all. New boards `vigur-tll2`,
  `vigur-terminal2` (the old ones held cheated times; menu pictures copied).

## The career: districts, next goal, onboarding and the new modes (7 Dec 2026)
- From Martin's gamification audit ("too many mini challenges, the player is lost"; doc "Tallinn Racing: gamification audit"
  in his Claude Docs). src/career.js `Career` (main.js `career`, `__game.career`). XP stays the one bar: nothing here is a new currency.
- Districts: every collectible and event belongs to the nearest DISTRICTS centre (badges.js); `districts()` gives the checklist per
  district (badges, viewpoints, fuel stations, food places, circuits, sprints, drift areas), 100 % = 500 XP + a title
  (`titleOfDistrict`). Shown on the career page (hub.js, `.cr-dist`) and as "KRISTIINE 40 %" on the big map (map.js reads `label`).
- Next goal (#goal, top left under the fuel chip): `pickGoal()` 3 x a second: courier delivery, else the onboarding step, else the
  nearest open item weighted to the district the car is in and to quick finds. Minimap: a yellow diamond (`mini.goal`). Near an event
  start the prompt (#cprompt) offers it: Enter, pad D-pad down (after the car unlock notice), or a tap.
- Onboarding (`onb` 0..4, 99 done): a new player starts with the tank at 20 % at Kristiine: fill up, a badge, a viewpoint, a sprint,
  food. Players from before (store `played`) skip it.
- Cars for new players: badges.js `setNewPlayer` adds `EARLY` (porsche 2, evo 3, zx 4, cuda 6) to XP_UNLOCKS; the starters are
  career.js `STARTERS`. Decided once per device in store `starter` ('legacy' when the device had played before 7 Dec 2026).
- Food ("Kõht tühi"): from public/shopsigns.json (chains by style 13 / 14 / 22 and names, kebab / döner / burger / grill, Staap,
  Räägupesa), key = 10 m grid cell (`keyOf`, < 2^24). Stop (4 km/h) within 16 m for 1.4 s after driving 60 m (the start is beside
  food places). Synced through /api/found `more.food` (kind 'food'), photos as `more.photo`.
- Courier: offered after an order; a customer 0.8..2.6 km away among the shop fronts; time limit 1.45 x straight distance / 12 m/s
  + 25 s; a jump over 0.45 s costs 25 % care; pays CAREER_XP.courier x care. Local count in store `cour`.
- Street records: city/streets.json chains of one name joined end to end, 700 m .. 6 km, the 220 longest; boards `st.<slug>.a|b`
  (both ways). Starts when the car passes an end heading along at 15 km/h; shown after 150 m; ends 3 s off the street, 25 s without
  progress. The worker mails the old holder (email.js 'beaten', at most one a day, rate key `beaten:<user>`).
  **Where to drive (Martin, 13 Dec 2026):** he could not tell where a street record ends. Nothing new is drawn in the city for it (he
  turned down start lines and finish pillars: the city is full of pillars and their labels already, keep the look clean; an
  invisible start is fine). Once the panel shows (`R.shown`, 150 m in) `missionTarget()` returns the street's far end, so the
  minimap arrow (#mm-goal, sprint colour) rides the edge towards the finish and stands on it once it is on the map; the panel's
  first line carries "finišini 1,3 km" (distance left along the street).
- Daily drive: sprint and car (one of STARTERS) from a hash of the date, 3 tries, board `daily.<yyyymmdd>`; the player's own car
  comes back when the run is over. Thursday 18..23 local: XP x 2 around the Ülemiste drift area (`xp.mult`).
- Mission arrow and goal pillar (Martin, 7 Dec 2026: at the onboarding sprint he had no idea what to do): `missionTarget()` = a
  sprint's finish (during the run), the courier's customer, an onboarding step; never circuits, drift sessions or plain free roam.
  main.js renderMinimap draws #mm-goal: a pulsing yellow arrow on the minimap's edge pointing at it with the distance, standing over
  the target once it is on the map. Game.goalPillar: a beam at onboarding steps and Polt's orders only (22 Dec 2026, menu-design.md). The start prompt carries what the event is (`EV_HELP`), a sprint says once at
  its start that the arrow shows the finish.
- Account card (#acprompt): once per reason (time, car, district, session 3), never in a race or a menu.
- Progress reset by hand (Martin's account, 7 Dec 2026): insert into `resets` (user_id, at = ms) and delete the user's `xp` and
  `found` rows; GET /api/me answers `reset`, main.js `checkReset` wipes the device's progress keys (PROGRESS, best.*, ghost.*)
  once and reloads as a new player. Leaderboard times stay.
- Paint: scripts/models/split-paint.mjs split every repaintable car's paint into `paint` (outer skin), `paint_inner` (seen from no
  side: follows the body colour at 60 %, the Fiesta's stays dark grey) and `exhaust` (steel, near DEFS exhaust points). Run it after a
  model is rebuilt, then `npm run cars:lod`. The Fiesta's livery shader draws Tänak's 8 on both doors and the roof (LIV_* defines).
- Sponsor words off the Delta (Martini) and 205 T16 (Camel) textures: scripts/models/livery (README there).

## Courier: homes and offices, stars, the bag (9 Dec 2026)
- Martin: food goes from a food place to a home, a block of flats or an office, never to another food place; the food cools
  about twice as fast; every jump, hit, hard stop, kerb and drift spoils it; each delivery is marked 1.0..5.0 stars, the courier
  rating is the average of the last 20 (store `courR`), the best rating from the 10th delivery on goes to the board `courier`
  (worker SCORE_BOARDS 1..5, local best `courBest`), XP x stars / 5. A cancelled order (60 s late) counts as 1 star.
- Customers: `python3 scripts/street/osm-load.py Tallinn.osm.gz osm.pkl`, then `python3 scripts/courier/build-addresses.py osm.pkl`
  -> public/courier-addr.json (addressed OSM buildings in the play area: houses, flats, offices; the delivery point is the nearest
  car road point; 1.7 MB, 0.6 MB gzipped, loaded when the first order is offered). Picked 45 % homes, 35 % flats, 20 % offices.
- src/courier.js: menus per chain (the bag), 100 lines of what happens in it (tied to the knock and to a food in the bag), the
  star losses per knock (`LOSS`), the cold (`COLD`, `HOT`, `LATE_S`). career.js `courierStep` detects the knocks: landing after
  0.35 s in the air, `vehicle.impact` rising (not 'ground'), speed lost faster than 8.5 m/s2 over 0.4 s, a vertical kick over
  1.1 m/s on the wheels, a slide over 0.38 rad held 0.7 s; each kind has its cool-down. Thresholds were set without playing.
- Music: a drive no longer starts a new song (startGame); the menu's song plays on.

## Polt: the courier firm, a game inside the game (13 Dec 2026)
- Martin: he always got a very poor score, so the difficulty comes down a little; the courier gets a made-up brand in the manner of
  the food apps, used all over the mode; the order has to match the place (no burger from a kebab place, no fries from a pizza
  place); the delivery addresses must not be in courtyards (a big or a small street, a real place a courier would stop); its own
  leaderboards, challenges and rewards. The reward car is the Golf R32 at Polt Pro (cars.md, 14 Dec 2026).
- Sõida page (14 Dec 2026, Martin: "Polt should be on the Sõida page too"): a Polt tile after the disciplines (main.js buildEvTabs)
  opens the firm's page (`openPolt`: text, level, rating, the food places on the map); start puts the car by the nearest food
  place and `career.startShiftAt` makes its order the goal.
- Brand (courier.js `POLT`, `poltLogo()`): "Polt" (Estonian for a bolt), slogan "Keerame kohale.", the courier's orange (kinds.js).
  The wordmark is HTML: `<span class="polt">p<i></i>lt</span>`, the `i` a hex bolt head (index.html `.polt`). It is in the offer, the
  order ticket (#ctask), the pops, the goal card, the career pillar, the leaderboard group and the Polt card (hub.js, `.polt-card`).
- Menus (courier.js `menuOf`): the four chains have their own; other places go by their name: kebab / döner / shaurma = kebab,
  dürüm, cola, dip; pizza = pizza, cola, dip; burger = burger, fries, cola, dip; grill = shashlik, fries, cola, dip; a name with two
  of these sends out either. Tags P (pizza) and G (shashlik) have their own lines; R is a dürüm now (it was a burrito).
- Easier (courier.js `LOSS`, `TOL`, `LIMIT`, `HOT`, `COLD`): losses about two thirds, a knock has to be bigger to count (air 0.5 s,
  impact 0.3, braking 11 m/s2, kick 1.7 m/s, slide 0.5 rad for 1 s), the time limit d x 1.45 / 16 + 22 s (was / 20 + 15), hot for
  the first half. Still set without playing: ask Martin how the stars come out before touching them again.
- Addresses (scripts/courier/build-addresses.py): the stop is on a named street only, never a `service` way; the street of the
  address itself within 70 m of the building's edge, else any named street within 28 m, else the building is left out
  (53 653 customers, 58 092 before).
- The shift (career.js `delivered`, `nextOrder`, `endShift`): 3.5 s after a delivery Polt offers the next order from one of the
  three nearest food places 150 m .. 2.5 km away (offer kind 'pickup'); taken, `this.pickup` is the goal (pillar, minimap arrow)
  and stopping there starts the delivery without a second prompt. The shift ends 240 s after a delivery with no order on board,
  or with a cancelled order. Pay (`pay`): 2.50 EUR + 0.90 EUR / km + a tip by the stars (3 / 1.50 / 0.50), times 1 + 10 % for
  every delivery in a row at 4.5 stars or more (up to +50 %).
- Levels (`LEVELS`, by deliveries; the top two also need the rating): Proovipäev, Kuller 3, Kiirkuller 10, Polt Pro 25 (4.0),
  Polt Legend 50 (4.5); each pays XP once (store `polt.lvl`). The day's challenge (`DAYS`, one a day by the date, +200 XP).
- Polt's own page on Sõida and polt.fyi (14 Dec 2026): see menu-design.md "Leaderboards: podium, your row, mode landing pages, Polt's page".
- Big map (14 Dec 2026, Martin: the minimap had the address and arrow, the big map nothing): `openMap` sets `big.goal` from
  `career.missionTarget()` (the customer, the food place to pick up from, a sprint's finish) or the career goal, drawn bigger with
  a ring and its label (the address or the food place); a far goal opens the map zoomed out to show the car and the goal.
- **By road (19 Dec 2026):** the order's time limit and pay go by the navigator's route length, the route shows on the maps
  with a turn card: nav.md "In the game".
- Store `polt`: { eur, best, lvl, d: { day, p, done } } (in PROGRESS). Boards: `courier` (the rating, as before), `polt.shift` (the
  best shift's pay) and `polt.eur` (earned in all); worker SCORE_BOARDS and isScoreBoard know `polt.`.

## Ghosts: race other players (multiplayer stage 1, 10 Dec 2026)
- Plan and Martin's decisions: project doc `claude/multiplayer-skoop.md` (stage 2 is the live city on a Durable Object).
- One ghost at a time (Martin). modes.js `rivalMode`: 'rival' (default since `rivalv` 1: the player just above you), 'top', 'own',
  'off'; `ghostPick` { track, u } races one player picked off the event's board (rows of players with a ghost are buttons,
  "sõida tema vastu") or from a challenge link `/?ghost=<board>~<user>` (main.js `openDare`, `shareDare`, button #in-dare).
- The ghost wears the car and the colour the time was driven in (ghosts.paint, migration 0008; main.js `makeGhostCar( id, paint )`
  finds the paint materials by giving them a colour nothing else has). A name tag sprite rides over it (`ghostTag`).
- Live gap (`ghostGap`): the time the ghost passed the recorded point nearest the car against the run's clock; shown in the HUD
  line (+ behind, orange; − ahead, green) and at every gate while racing someone else.
- Live timing (14 Dec 2026, Martin: "nagu racing mängudes"): the gap is also a big delta pill under the timer in #mode
  (`.delta`, green with − when ahead, red with + when behind, hundredths). `ghostGap` projects the car onto the recorded
  segment either side of the nearest point, so the delta moves smoothly instead of in 0.1 s steps.
- New bests need their recording (Martin): POST /api/times takes `data` (the run's base64 Float32 recording) and `paint`; a time
  that would be the player's new best on a lap or sprint board is refused without a recording that passes `ghostOk` (length
  against the time, no jumps over 90 m or more than five over 12 m, average speed under 95 m/s); the ghost is kept with it.
  Street records and daily boards need none. /api/sync answers `need` (new bests without a recording) and the game sends them
  again with the ghost stored on the device. POST /api/ghost is a no-op left for old pages. Times already on the boards stay.
- GET /api/ghost?track=[&u=name|&rival=1] and GET /api/ghosts?track= (names). A local test of the worker: node:sqlite as D1
  (session `tokens.hash` = sha256 hex of the token) and a Map as R2.

## Boonusklass: clean driving in every mode (14 Dec 2026)
- Martin: a score for how cleanly the player drives, named after the insurance bonus-malus class (M3 .. B0 start .. B10), each class
  with a monthly premium (95 .. 40 .. 7 EUR) so it reads to young players too. Titles: B10 "Eeskujulik juht", M3 "Kaskofirma
  õudusunenägu". Scope doc: claude/boonusklass-skoop.md. Speeding never costs (speed cameras give XP).
- src/boonus.js `Boonus`: +0.5 per 100 m on a carriageway on the right side over 20 km/h, x the clean streak multiplier (1 / 1.5 at
  2 km / 2 at 5 km / 3 at 10 km); a hit costs base x (dv / 10)^1.5 within 0.3..3 (dv = vehicle.impact x 15; bases by `hitKind`:
  building 40, rail 5, post / shelter / bench 15, tree / parked car / roof 25); the wrong side and lawn / raised pavement drain per
  metre after 1 s. Class = points per km over the last 50 km (B0 until 5 km). Any incident ends the streak, also in neutral areas
  (drift sessions, gymkhana, ski jump, Harku: main.js `bkNeutral`), where no points move. In circuits and sprints the lane side is
  not tested. Clean km are worth 1.5 x XP (`xp.mult`). Store key `bk`.
- Lane test: roads.js `laneAt( x, z, y, hx, hz )` on the chunk's car way pieces (right-hand traffic, two-way ways 6 m and wider,
  0.8 m past the centre is wrong; one-way: against the piece). OSM oneway=-1 is not in the chunks: such ways would read backwards.
  Checked on the real map: `python3 scripts/boonus/lane-check.py "x,z" ...` (dev server on 5173); Kesklinn, Kristiine, Lasnamäe
  52/53 two-way and 45/45 one-way pieces right.
- **Changed 25 Dec 2026, see "The insurance scale" below:** the class no longer comes from the 50 km average, and a scale is on screen.
- Nothing stayed on screen while driving (Martin: "B7 · 13 €/kuus · 4,2 km" was too confusing): a hit shows in the XP feed in red
  (`xpPenalty`, "−16 POST"), a class change in the centre with the premium change. The card is on the career page (hub.js `bk-card`):
  class, title, "Kindlustuse kuumakse: 13 €", streaks, this week's km.
- Boards (worker SCORE_BOARDS, kept out of the overall standings): `bk.w.<yyyyww>` the week's class (needs 25 km in the week),
  `bk.seeria` longest streak in km, `bk.d.<district index>` cleanest driver per district (5 km there). Week and district boards
  hold the latest value, not the best (`SET_BOARD`, `setScore`: one row per player). Value (rate + 50) x 10. Sent every 3 min.
- Not done: the courier's care bonus from a clean streak, the premium change on the results screen.

## Airport runway: four kickers (14 Dec 2026)
- Martin: the one kicker near the runway's east end was too long a drive away; about three more along the whole runway. airport.js
  `RAMPS`: x 4330 / 5130 / 5950 (1.6 / 1.9 / 2.2 m high, 24..28 m long, lip 8..9 deg) and the old big one (`RAMP`, 6880, the plane
  past it). `rampH` takes all of them, `buildOneRamp` builds each, yellow landing lines after each (numbers every 50 m on the small
  ones). `runUp( dist = 380, k = 0 )` starts before the first one; `rd` is still the big one's frame (the menu marker).
- A car meets them at 170..230 km/h. Measured headless: with a 14 deg lip at 180 km/h it flew 136 m, 11 m up, and the landing
  bottomed the car (body contact > 6.75 m/s: impact 1, a crash), so the new lips are flat: at 183 km/h 77 m and 3.9 m up, landed;
  at 202 km/h 110 m, landed.

## XP curve, slower (15 Dec 2026)
- Martin: the cars opened too fast and a level meant nothing. xp.js: TOP 90 000 (was 30 000), exponent 1.7 (was 1.6): level 2
  ~294 XP (about ten minutes), level 5 ~3 100, level 30 ~30 hours. A car opened under the old curve stays open on that device:
  store `xpkeep` = levelOfV1( total ) taken once, carOpen uses max( level, xpkeep ). A player on a new device starts from the new
  curve (the server keeps no floor).

## Street jumps: crests on real streets with their own record (Kaardipatrull mxn0bvhe, 17 Dec 2026)
- Martin: "tee ristmik korda ja lisa siis hüppe challenge" at Pidu / Seljaku in Nõmme (-4455, 5626). The crossing is a real crest:
  Pidu climbs 6.7 m from the north (17788, up to 17 %) and drops 12..15 % to the south (17856, 981). The map had the junction 1.2 m
  under the crest in a pit (fixed in src/way-levels.json, see streets.md "Way heights"), now the car flies 35..55 m.
- `src/street-jumps.json`: { id, name, where, x, z (the crest), ax, az (the street's axis, either way counts), r, start [ x, z, yaw ],
  rise }. modes.js `streetJumpAt` tags a take-off within r of the crest, moving along the axis (35 degrees), outside timed runs;
  `streetResult` measures crest to landing, keeps the record in store `sjs1` and sends board `jump.street.<id>` (worker SCORE_BOARDS
  1..400 m). main.js: a row in the jump events (intro, START at the run-up), board names, the score sync; beacons.js: a white
  jump pillar at the run-up's start (stopping in it does nothing, the jump counts whenever the crest is driven over).
- Checked by driving the physics in the page (vehicle.update + game.jumps at 120 Hz from the run-up at 60..140 km/h, both ways):
  35..58 m, 1.3..1.6 s in the air, lands upright; the pop and the record work. A new street jump: add a row, test it the same way.

## Replay: the last 25 seconds again (19 Dec 2026, step 1)
- Martin's idea (18 Dec), the council's decision (ChatGPT, Gemini, Grok, Claude; Second Brain event 29) and the scope: project doc
  `claude/replay-skoop.md`. Step 1 is the framed view only; **nothing is encoded**. A phone's own screen recording of the view is
  the clip. Step 2 (frame-stepped WebCodecs MP4, sound from the recorded rpm, share sheet) is built only after Martin has looked at
  step 1 on his iPhone and it looks at least as good as live play.
- src/replay.js `ReplayBuffer`: a ring of car transforms 30 times a second, 25 s (`REPLAY_SECS`; a slow device samples less often and
  still keeps 20 s): position, quaternion, steer, rpm, speed, throttle, slide, the four suspension lengths, the front and rear wheels'
  turned angle, the rear tyres' smoke. **Never inputs**: the physics is not the same on two devices. A car that moved 40 m in one
  sample (a trip, a reset) or another car starts a new film. main.js records after the car stage of every driven frame (`rbuf.record`).
- The film is played like photo mode holds the game: `frame()` returns into `replayFrame` before anything streams or updates, so
  what the car drove past stays loaded and only the player's car moves (the body, the wheels, its shadow, tyre smoke). The live
  city's cars and a ghost stand still. Other players' cars are not in the film.
- Three cameras, all within 8 m of the car (`replayCamera`): `chase` (behind the way the car travels, so a slide shows), `low`
  (behind a rear wheel at 0.4 m), `side` (7 m beside it, on the side that has room). A building between pulls the camera in
  (`world.raycast`, as the driving camera). **No free camera**: it would film scenery that is not loaded.
- Speeds 1 / 0.5 / 0.25. The bar (#replay): play, the seek line over the whole film, speed, camera, frame, close; it fades after
  2.6 s of untouched play so a screen recording is clean. Keys: K opens (controls.js `replay`), Space plays, C camera, S speed,
  F frame, arrows wind, Esc / K close. Pad: A, X, Y, LB / RB, stick or D-pad, B / Start.
- The frame (`frameSize`, main.js `fitView`): full window, 9:16 or 16:9 inside it (kept in `rpFrame`). The canvas itself gets that
  size (`viewW` / `viewH`: `presentNow`, `setPR` and the resize handler use them), black round it.
- The mark (`ReplayMark`): "TALLINN RACING" and `tallinn.racing/c/<code>` drawn as a quad over the finished frame, in the canvas,
  not in the page (step 2's export needs it there).
- The link: `clipCode( x, z, yaw, car index )` = 36 bits in base 36 (4 m, 16 headings, the car's row in `CAR_SPECS`: **never reorder
  `CAR_SPECS`**, old links would name another car). The worker sends `/c/<code>` on as `/?c=<code>` (wrangler `run_worker_first`);
  the game starts the visitor at the place, facing that way, in that car when it is open to them. Event `clip-link` (code, referrer host).
- Big moments (`replayWatch`): a jump of 1.1 s or 18 m, a slide held 3.5 s. Each puts a mark in the film (the film opens 5 s before
  the last one, else on the last 8 s) and, in free roam only, offers "Vaata kordust" at the top for 17 s (Martin, 20 Dec 2026; 7 s was too short to reach the key; a run that starts takes it away) (#rp-offer, at most once in
  45 s). Never during a run: the pause menu's "Kordus" is there.
- Events: `replay` `offer` (kind), `open` (pause | offer | key + kind), `cam`, `frame`. The council's stop rule, 30 days from the day
  it went live: at least 5 % of sessions with an `offer` also have an `open`, and `clip-link` brings at least 50 new sessions.
- **Second pass the same night** (Martin tried it on his computer, 19 Dec, 00:49): two more cameras. `tv` ("Tele"): stands at the
  roadside where the car will be in 1.8 s (9 m off the line, 2.4 m up, a place that sees the car now and then), turns and zooms
  with the car, moves on when the car is 45 m past or a house has been between for a third of a second; alternate sides. `free`
  ("Vaba"): the photo mode's orbit, by dragging, the right stick, the wheel / triggers / Q E, 3.2..30 m (the "no free camera" of
  the council meant a flying one; this one cannot leave the car).
- The cameras fixed to the car (`low`, `side`) no longer trail: a look that trailed sat 2 m behind at 110 km/h and the side camera
  showed the tail. `side` in a tall frame stands 12.5 m off so the whole car is in the middle.
- **Wheels in slow motion** (Martin: "ülioluline"): the film keeps each sample's wheel speed, not an angle; `wheelRate` turns the
  rim at that speed slowed with the film and never over 30 rad/s on screen, so at 0.25 and 0.5 the spokes are seen going round.
- **Sound**: in slow motion the engine voice gets the revs times the speed (lower and slower), the tyres and wind the car's speed
  times it. A film that stands is silent and is given at least 0.2 throttle: the voice worklet answers a lift with afterfire that
  the page plays past the mute (that was the exhaust banging on pause). The old-recordings engine setting does not follow the
  film's revs (audio.update reads the live car there).
- **The clip: "Jaga"** (19 Dec, 01:23, Martin: "peaks olema lihtsalt share nupp"; this is step 2 in its simple form, he passed
  step 1 on his computer). main.js `replayRecStart`: MediaRecorder on `canvasEl.captureStream( 60 )` plus the game's sound
  (`audio.comp` into a MediaStreamDestination: engine, tyres, music), in real time, from the cut's start `P.a` to its end `P.b`
  (25 s of film at most: the whole of it), at the camera, frame and speed that are set (a 0.25 clip of 10 s of film takes 40 s). mp4 (H.264 +
  AAC) where the browser records it, else webm. The pixel ratio goes up for the filming so the short side is 720 px or more.
  The mark is in the canvas, so it is in the clip; the bar is the page, so it is not. Then the panel #rp-done: the clip playing,
  "Jaga" = `navigator.share( { files } )` (its own tap: a share needs a fresh gesture), "Laadi alla", "Tagasi". Where
  `canShare( files )` is false only the download shows. Events `replay` `rec`, `clip` (type, MB), `share`, `shared`, `save`, `share-no`.
  Not built: frame-stepped WebCodecs export (a slow device drops frames in a real-time clip).
  Seen headless: an 8 s mp4 comes out and plays. **Not tried: the share sheet on a phone, the sound in the clip.**
- **The mark shows `tallinn.racing` only** (Martin, 19 Dec, 01:42); the clip's link `https://tallinn.racing/c/<code>` is the text of the share ("Proovi ise samas kohas: ..."), where it can be tapped. A downloaded clip carries no link.
- **The cut** (19 Dec, 11:24, Martin: the player should pick where the clip starts and ends on the timeline). #rp-tl replaced the
  range input: the whole film, two handles (`P.a`, `P.b`; replay.js `clipCut`, at least 0.5 s apart), white ticks at the big
  moments, the playhead. Dragging a handle shows the frame it stands on; play goes round inside the cut; anywhere else on the line
  winds the film, and outside the cut the film stands. Keys I / O and D-pad up / down put the start / end where the film stands;
  arrows step 0.1 s while it stands. It opens cut from 5 s before to 3 s after the last big moment. The seconds at the right are the
  finished clip's length (0.25 makes it four times longer). "Jaga" films exactly the cut. Event `replay` `cut` (first cut of a film).
- **The bar on a phone is one row of buttons, always** (same message: one button fell to a second row and broke the UI). Upright:
  the timeline on its own row, six buttons under it that share the width (`body.nrw`), "Sulge" is a cross, "Täisekraan" reads
  "Terve". On its side: all in one row. A new button must be checked at 320 px. A bar that has faded takes no taps
  (`.idle` pointer-events none): the first tap only brings it back.
- **The doubled car in `tv`** (22 Dec 2026, Martin's photo): the place is taken 1.8 s ahead, "too far" was a flat 90 m, so from
  about 170 km/h the camera took a new place on the other side of the road every frame. A place now holds 1.2 s (`TV_HOLD`),
  "too far" counts from its distance when taken, and nothing changes while the film stands. Also: places are level with the ground
  under the car, not with the car (a high jump had none); `side` looks at the car again (its look sat behind a `//`);
  the streaks of speed (lookfx.js) are put out when the film opens. replay-test.mjs drives all four cameras at 0..300 km/h.
- **The film opens in `phone`, held upright** (Martin, 23 Dec 2026, afternoon): `replayOpen` sets `cam: 'phone'` (was `chase`), and
  the hold is stored as `rpPhone2` (was `rpPhone`), so everyone starts upright once; V still turns it and that choice is kept.
- **Two more cameras, `track` ("Rajal") and `phone` ("Telefon")** (23 Dec 2026, Martin). The cameras that stand at the roadside
  (`tv`, `track`, `phone`) share replay.js `STANDS` + `standAt`: how far ahead, how far off the line, when to move on.
  `replayCamera`'s last argument is now `film( s )`, the car s seconds on. main.js `replayTrees` keeps them out of crowns (the
  world's ray knows houses only; petrol pumps and canopies still get in the way).
  - `track`: 3.2 s ahead, kept until the car is 110 m past; the lens holds the car's size (down to 2.2 deg), opens fast, closes slowly.
  - `phone`: seen through a bystander's eyes. replay.js `phoneView` moves head and phone (pure, tested), src/filmer.js has the
    driver figure standing (`Driver.stand`, arms by `Driver.reach`), the phone and its screen. The screen is the scene drawn again
    from the phone's lens, **30 times a second**, always in the phone's own 9:16 frame (on its side it turns with the lens). Light
    look: drawn into a corner of the canvas and copied, because a target of its own would compile every shader again.
    V / the small phone button / the pad's Back turns the phone (`rpPhone`, event `replay` `phone`). near is 0.06 in this view only.
  - The light pillars are out of the picture while a replay is open (`Beacons.hide`): a long lens looked straight through one.
  - Pictures: `python3 scripts/replay-shots.py OUT tier WxH cams km/h frame`; the hands alone: scripts/cockpit/filmer.html.
    Seen headless on tiers 0, 2, 3, 4 and at 320 px. **Not measured: the frame rate of `phone` on a real phone.**
- Test: `node scripts/replay-test.mjs` (in `npm test`). Seen in a headless browser at 960 x 540 and 390 x 844: all three cameras,
  both frames, the bar. **Not seen on a real phone or with a pad.**

## Car football in A. Le Coq Arena (19 Dec 2026)
- Run type `fb` (modes.js `startFootball`, `fbRun`, `fbGoal`, `endFootball`), board `fb.alecoq`, discipline `fb` on Sõida: see places/football.md.

## Boonusklass: a country road's shoulder is not a pavement (20 Dec 2026)
- Martin: driving at the edge of a big road out of town still cost points as "Kõnnitee" after the kerbs and footways there were taken away.
  `laneAt` (roads.js) called every cell of no road class (s = 0, the grass and gravel verge) off. Outside the town (`inTown`, the Tallinn
  signs' hull + 120 m) a way's reach is now its half width + 0.3 + 2.5 m: the verge counts as the road, `off` only for a raised mapped
  footway (`up`). Inside the town nothing changed. Checked with a cross-section probe on Paldiski mnt (-28153, 11387): off from 3.9 m
  to 6.4 m off the axis of a 7 m road.

## The map's teleport is for free roam only (20 Dec 2026)
- Martin: with a Polt order on board a click on the big map put him at the customer. main.js `tripLock()` says why not (or ''):
  any `game.run` / `game.cine`, or `career.onOrder` (an order taken, on the way to the food place or with the food). The click, tap,
  Enter and pad A go through `mapTrip()`; `teleport()` itself has no lock, the robots and check scripts call it. **A new mode that
  is not a `game.run` adds itself to `tripLock()`.** Opening the map, the navigator and its right click work as before.
- The main menu was the same hole (a place or viewpoint near the customer). `career.jumped( x, z )`, called by `game.goTo`,
  `goPlace` and `teleport`, drops the order and the shift and ends a street record on any move over 60 m. "Tagasi teele" does not.
- A street record is not a lock: it starts by itself in free roam, so the trip just ends it.
- Pause menu: `#p-stop` reads "Loobu tellimusest" with an order on and no run (`career.dropOrder`): the shift ends; with the food
  on board the order is marked 1 star (Martin's yes, 20 Dec 2026), the button says "(1 ★)"; before that it is free. A menu jump is the same.
- Checked headless (900 x 560): free roam, sprint, circuit, vigursõit, stair run, drift, ski jump, football, both halves of an order,
  a menu jump, a street record. Not with a real pad or phone.

## Speed cameras: the real ones, on the maps too (23 Dec 2026)
- Martin: the cameras along the highways were missing. The cabins of the west stood as furniture (OSM, prop 4), but the game's list came from the first map's game.json (12), so they flashed nobody, and no map showed any camera.
- src/speedcams.json <- `python3 scripts/speedcams/build.py` from the Transport Administration's register (Tarktee layer `tram/speed_cameras`, address in the script; km, limit, measuring direction), place from OSM where it has the
  cabin. Check of the directions: every cabin comes out on the right-hand side of the traffic it measures. Twice a year fetch the register again (cabins move) and rebuild.
- src/speedcams.js: `applyCams` (poi.js) keeps the old twelve at their index (players' best speeds are stored by it) and appends 18; `camProps` (roads.js, as a chunk loads) puts one cabin, turned to the traffic, in place of the map's copies.
- Maps: kind `cam` (white box with a lens), legend row, hover card with the limit and your best. Test: invariants.mjs 47.
- Only real cameras (Martin, 23 Dec 2026, evening): 7..11 were made up and 1, 6 are not in the register: switched off (`OFF`, the slots stay so no index moves); five OSM cabins the register lacks are not built (`NOT_CAMS`).
  Where OSM and the register are over 8 m apart the register is right (orthophoto: Hingu, Tutermaa). In the register but outside the play area: Saku (330 m),
  Saustinõmme (530 m), Jaanika (1.4 km), Harju 4 and 5.

## The insurance scale and the XP bar in the feed (25 Dec 2026)
- Martin: +XP lines had no context (how much do I have), the same for the insurance hits: a scale that empties when he wrecks and fills
  when he drives well; and the worst class came too easily (a few crashes in the first 5 km gave M3).
- src/boonus.js: one scale `level` 0..100 (new driver 25 = B0), classes are its bands (`BAND`, M3 under 4). A cost of n points takes a share,
  x exp( -n / LOSS ), so it never falls off a cliff; 100 clean metres give `FILL_100` x streak multiplier, double below B0. Tested: a hard post
  every km settles at M1, one every 300 m at M2, three crashes at the start stay B0, 20 km on the wrong side is M3. Tuning: LOSS, FILL_100, BAND.
  Store `bk`: `q` the scale, `km`; an old save (`win`) becomes the middle of its class. The week's and district boards still hold points per km,
  with the M classes' limits widened (`AT` -45 / -25 / -10).
- HUD: `#bkchip` under the fuel chip (scale + monthly premium, hidden on neutral ground), `#fdmeters` over the feed: the level's bar on every
  labelled gain, the insurance scale on every hit and while the wrong side drains it. main.js `meterMove`, `xpShow`, `bkShow`, `bkPaint`.
  A penalty line reads "−3 % POST": per cent of the whole scale.

## The insurance scale is a scale with a needle; offences (26 Dec 2026)
- Martin: an empty red bar said nothing; he wants the red end, the amber and the green all there and himself moving between them.
- `.bkscale` (index.html): three fixed colours, `needleAt( level )` (boonus.js) puts the needle, a third each for M classes, B0..B2, B3 and better; a new driver stands in the amber. "kallis" / "odav" under the ends (not on phones:
  the goal card is there). `needleMove` in main.js; the same scale in the feed and on the career card. `meterMove` is only the XP bar's now.
- The premium moves with the scale (`premiumAt`, a class's table value in the middle of its band), so every offence shows euros: "+4,0 € PUNANE TULI". The class and its boards are as they were.
- `Boonus.offence( 'red' | 'ban' )`: 40 and 30 points (a post at 36 km/h is 15), ends the clean streak. Called by `offence()` in main.js from src/road-rules.js (signals.md, street-furniture.md). Amber costs nothing.
  A Polt courier may drive past "no vehicles", not past "no entry".

## Speeding and the insurance (26 Dec 2026)
- Replaces "speeding costs nothing" of 14 Dec. boonus.js: `SPEED_PER_M` by km/h over (up to 20: 1 point per 100 m, 40: 2, 60: 3.2, more: 4.5; the wrong side is 5), clean metres within a known limit fill the scale
  `OBEY` 1.5 x as fast, over 20 too fast ends the clean streak. A stretch of speeding shows as one line when it ends ("+3,2 € KIIRUSE ÜLETAMINE"), the needle moves while it lasts. In a 20 or 30 zone clean metres count from 9 km/h.
- HUD: the sign on the dial (`drawLimit`), the speed amber past the limit and red past the margin. Test: scripts/limits-test.mjs. Data and signs: street-furniture.md.
