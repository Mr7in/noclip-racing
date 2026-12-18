---
paths:
  - "src/football.js"
  - "src/ball.js"
  - "src/football-data.json"
  - "scripts/football/**"
  - "scripts/football-test.mjs"
---

# Football: the city's pitches, A. Le Coq Arena, the ball

## Pitches with lines and goals, the arena and car football (19 Dec 2026)
- Martin: every football pitch gets its lines and goals; A. Le Coq Arena gets a drawn-out pitch, a way in, and a game "like Rocket
  League": a ball a little bigger than a car with real physics, the stands as walls, started from a small light pillar; others can
  join in the live city. His decisions (project doc `claude/jalgpall-a-le-coq-skoop.md`): alone = goals in 2 minutes, with others
  team against team and every goal a point for its scorer; the ball may fly out over the stands and then comes back to the centre
  spot; every other pitch has a ball too; a ball that wanders off beyond a radius round its pitch comes back to the centre; **the
  ball's engine must take 64 players in one room.**
- Data: `python3 scripts/drift/osm-all.py Tallinn.osm.gz all.pkl`, `python3 scripts/football/osm.py all.pkl pitches.json` (leisure=pitch
  with sport soccer / five-a-side / futsal, an outline that fills its own rectangle, 22..125 m: 114), then
  `python3 scripts/football/measure.py pitches.json CACHE [sheet folder]` -> src/football-data.json. measure.py reads the 12.5 cm
  photo (WMS) of each: paint = 10 %+ brighter than the 1.6 m round it, nearly grey, on green; the axis is turned +-4 deg until the
  paint piles into the sharpest lines; touchlines = the two strongest lines across; goal lines = lines along that hold 85 % of a
  full-width line's paint (a penalty area's line holds 60 %); a goal line and a halfway line alone are mirrored (the other goal
  line in a stand's shadow: the arena). 70 measured (`m` 1), the rest keep the OSM rectangle 5 % in. `c` = the photo's median
  colour inside. Look at the sheets (pink = measured, yellow = not) after a run.
- src/football.js `PITCHES`: only pitches green on the photo. `m` 1: a turf sheet in the photo's colour, the markings (outer lines
  measured, inner ones by the Laws scaled: full from 88 m, scaled 50..88 m, small-sided below), goals (7.32 x 2.44, 5 x 2, 3 x 2).
  `m` 0: goals and a ball only (the real field has no paint either). Built within 420 m once the streets there are in, dropped
  past 900 m; five draw calls a pitch (turf, paint, net, frame, ball). Goal posts stop a car (world.treesNear hook).
- **The arena** (`ARENA`, frame s along the pitch + = south, v across + = west): 105 x 68 m on the measured centre and axis, the
  floor flat at 11.7 m. Stands from the 1 m lidar surface (sheet 587541): the roof's inner edge 38.5 / 59 m from the centre at
  ~22 m, outer 63 / 82 m at ~20 m, corners closed -> two octagons (`INNER` stand fronts, `OUTER` facade). The map's own block is
  cut (`CUTS` in world.js), the world's ground masked, no trees or furniture (`clearAt`), no base map surfaces (`ownAt`). Solid for
  the car: the stand fronts to 14 m and the facade (BVH via world.closest / raycast). Drawn: boards, seats (a texture; **the
  seats' real colour was not checked**), back wall, roof (the only shadow caster), facade, striped grass.
- **The way in is the north-east corner** (edge 0: 6.4 m wide, 4.6 m high, the floor eased from the pitch's level to the street's).
  Which corner the real service gate is in could not be read off the photo (the roof covers it): ask Martin / look at street
  photos before moving it. `clearAt` also clears 32 m in front of it: the map's fence stood across the way (the car stuck in it).
- **The ball** (src/ball.js, no DOM): radius 0.9 m, 120 Hz fixed step, gravity, drag, ground from any ground function, rolling
  resistance, `env.shape` (the arena: boards 1.1 m, the stands as a 0.52 slope a ball rolls back down, back wall, roof underside,
  the way in; landing on top of the roof = out), goal frames as capsules, buildings through world.closest, cars as boxes with the
  velocity of the touched point. A car is not pushed back by the ball. `state()` / `apply()` (13 numbers), `owner`, `seq` are
  for stage 3. `node scripts/football-test.mjs` (in `npm test`): bounces, rolling, a car's hit, a wall, a post, the state, and
  64 cars round the ball at under 0.01 ms a frame.
- football.js `step( dt, vehicle, others )` (main.js, every driven frame): a goal = the ball's centre crossing a goal line between
  the posts under the bar (`onGoal`), the ball held in the net 2.2 s and put back on the spot; out = `outR` past the pitch's half
  length (75 m at the arena, 45 m or 0.6 x length elsewhere), 12 m under the pitch, or on the arena's roof.
- **The game** (modes.js `startFootball`, run type `fb`, `FB_SECS` 120): from the pillar (`football.pillar`, behind the south goal
  line; stop in it 0.8 s, armed again 9 m away; kind `fb`, lime, 42 % wide and 18.5 m high so it stays under the roof: Martin does
  not want more pillars over the city) or from Sõida > Jalgpall. Both goals count. 15 s outside the arena ends it. Record store
  `fb1`, board `fb.alecoq` (worker SCORE_BOARDS 1..120), results screen kind `fb` (hub.js `F`). On any other pitch a goal is only
  a pop.
- Sõida: discipline `fb` "Jalgpall" (EV_CATS, RACE, evCatalog: the arena and "Linna väljakud"), pictures public/menu/k/fb.webp and
  t/fb.alecoq.webp (the game's own frame from a software renderer at 1074 px: shoot again on a real GPU).
- Checked in headless Chrome: the arena inside and out, the drive in through the gate under power, a hit ball, a goal counted and
  the ball back on the spot, a ball sent up the stands rolling back down, the clock ending and the results. `npm test`, vite build.
- **Not done (stage 3, live city):** other players' cars do not move anyone's ball and every player sees a ball of their own.
  Plan: the client that touched the ball last simulates it (`owner`, `seq`), a new message type in worker/live.js `LiveRoom`
  (today only 24-byte car states pass), teams (Kodu / Külalised) and the score kept by the room. Cars still do not collide.
- Not done: a ball's sound, the car feeling the ball, pitches on asphalt or sand, nets that stop a ball from behind,
  real fences round pitches, the three low corner roofs of the arena (drawn at the sides' height), the attached south building.
