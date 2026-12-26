---
paths:
  - "src/way-moves.json"
  - "scripts/bridges/dsm-section.py"
  - "scripts/bridges/phys-drive.py"
  - "scripts/paint/hand-hatch.json"
  - "scripts/structures/**"
---
# The viaduct constitution: how a viaduct and its ramps are built

Martin, 24 Dec 2026, after two rounds on Haabersti's east ramps: "the joint throws the car into the air, one cannot drive there; look at the
pictures and at Mapillary's onboard photos, what the on-ramp and its barriers are like; there should be a constitution for how viaducts are built
at all. Traffic signs so that cars do not drive into the barriers, and the road markings, are all missing: build them."
A viaduct is compared with the real one and repaired. Each article has its measure; a viaduct is done when all hold.

## Sources, in this order
1. The 1 m lidar surface (DSM, `scripts/bridges/dsm-section.py`): the only one with a ramp and a deck on it at their real width. The 1 m bare
   ground (the game's own heights) is flat under a ramp that stands on a structure.
2. Mapillary (CC BY-SA): what a driver sees: railings, kerbs, lines, signs. The photo robot's pairs are in D1 (`robot_shots`, `pic` = photo left,
   game right; scripts/photo/README.md): `select img, target, x, z, h from robot_shots where x between .. and z between ..`. New photos need a
   signed-in robot session (`tallinn.racing/?robot`), which a cloud session does not have.
3. The Maa-amet orthophoto (`kaart.maaamet.ee/wms/fotokaart`, EESTIFOTO, 8 px a metre): noses, gores, chevrons.
4. Pictures Martin takes himself.
Not a source for an agent: Google Street View and Maps (Google's terms; claude/robotite-plaan-v2.md).

## Articles
1. **Width.** A ramp's carriageway is the real one between its kerbs, not the map's lane (OSM: one lane = 3.4 m). DSM sections every 25..30 m:
   the raised run is the ramp between its railings; the carriageway is that less 0.4 m a side.
2. **Axis.** The way's line lies in the middle of the raised run within 0.5 m. Where it drifts it is moved (way-moves.json `p`).
3. **Deck and ramp are one road.** At the joint the ramp's two faces meet the deck's two parapets, to 0.1 m. Measure the deck's slab against its
   own line first (`ext` = left, right): a slab 1 m to one side of the line means the ramp's line goes there too. **A ramp widened round its old
   line puts the deck's parapet end in its lane** (Haabersti, 24 Dec: 0.85 m inside, the car drove into it).
4. **Walls begin at the nose** and are as low as the ramp is there (way-moves.json `nose`). No wall begins a metre high, no ramp has an open edge.
5. **The edge is a kerb and a steel railing.** The wall ends 15 cm over the asphalt as a slanted kerb; on it a galvanised railing, posts every
   2 m, a hand rail and two rails, 0.95 m (`mats.brail`, one quad a segment). No concrete parapet on a ramp. A deck in `STEEL_DECKS` has the same
   railing on a 0.28 m kerb.
6. **Between its walls a street is street.** The raster (whole metre cells) is filled to the walls (`bankAt`, `lim`), and the wall holds the car
   0.3 m inside its own line, at the kerb. Else a wheel in the last 0.7 m before the wall stands by turns on the street and on the ground beside
   or under it, the box under the wheel jumps and the car is thrown a metre up.
7. **Nothing bare beside it.** Between a ramp's wall and the next carriageway lies what the photo shows, never ragged ground. A gap says article
   1 or 4 is broken; do not fill it with a rule of its own.
8. **Paint.** A solid edge line each side of ramp and deck, 0.45 m inside the kerb (hand-hatch.json `edge`); chevrons in the gore where a lane
   leaves for the ramp or joins from it (`tip`, `back` for a merge), where the orthophoto has them.
9. **Signs.** Where a railing's end stands between lanes that part, a blue disc says which side to pass (props 34 either side, 35 right;
   roads.js `HAND_SIGNS`). Signs that a photo shows go up as the photo shows them; these two kinds go up by rule.
10. **Cost.** Draw calls and triangles are counted at the place itself, gate.py with `PLACES` set to a point beside the ramp, on a build of main
    and one of the change. A point on the ramp is no measure when the change moves the car or the camera there (see below).
11. **Driven off the middle.** `phys-drive.py` over every lane on and under it: 0 stuck, fell, off, air. Then `WAYS=<ramp ids> EDGE=-1.6` (a line
    1.6 m in from each edge) at `SPEED=20`: no flight that the centre line does not have. `WHY=1` says what touched the car before a flight.
12. **The builder does not grade the look.** Pictures from Martin's angle, from the driver's seat and from above go to Martin or Gemini.

## Haabersti, the east ramps (24 Dec 2026)
- Ways 16171 (up) and 16426 (down), decks 16146 / 16353, the link lanes 16425 (to the up-ramp) and 16428 (from the down-ramp).
- DSM: the ramps are 6..7 m wide from their first metre; the decks' slabs lie 2.05 m left / 4.25 m right (16146) and 3.75 / 2.25 (16353) of the
  map's line. The map had 3.4 m lanes between walls, walls only from 0.9 m up.
- way-moves.json: 16171 `w` 5.3, its line 1.1 m to the right at the joint (0 at the nose); 16426 `w` 5.0, 0.75 m to the left at the joint;
  both `wide` (a ghost takes the wider half width) and `nose`. The deck ways are not moved: the lane line jogs at the joint, the surface does not.
- roads.js: `bank` walls (723 segments, 5.1 km map-wide) end at the kerb with the railing; `hold` 0.3 m; `bankAt` / `lim` in the raster.
- Paint: edge lines on both ramps and both decks, chevrons in the exit gore (x -5008..-4978) and the merge gore (x -5014..-5001).
- Signs: 34 at the up-ramp's north railing end, 35 at its south one.
- Measured: phys-drive -5268,1544,200: 24 drives through, 0 stuck / fell / off / air, 18 bumps of 0.1..0.27 m, all in the junction under the decks
  (as before). 2716,1356,150 (Ülemiste's walled ramps): 55 drives, 0 air. upright.py 2.1 m2. npm test.
- Cost beside the ramp (-5050,1392), against main 068e2c59: tier 0 291 -> 290 calls, 469 658 -> 470 332 triangles (+0.14 %); tier 4 331 -> 328,
  +0.1 %. On the ramp the gate reads +5.3 % on tier 0, but the car it places across the ramp is turned along it by the old walls in main and not
  in the change: the camera looks 44 degrees elsewhere (measured), so that number compares two views.

## Haabersti, the west ramp and the two-way deck (25 Dec 2026; Martin from his phone: "siin liitekoht on ikka katki")
- What his picture showed, going up the west ramp (way 16212) to the two-way deck (16422): a double middle line running aslant up the ramp
  and a Y of lines at the crest, a dark block at the crest's left. Three causes, all three article 3:
  - **The map tapers a ramp to the deck's carriageway** (`w[11][4]`, 6.8 m here) while the deck's slab is 9.8 m between its railings. The ramp's
    walls stood 1.5..2 m inside the deck's railings. way-moves.json **`w0`** = the ramp's width at its first point (9.4 = slab less 0.4).
    A sideways move of the joint to the slab's middle was tried and taken out: deck and ramp lines are one straight line, the move bent it 0.26 m.
  - **A footway on a kerb on the deck, nothing on the ramp**: the kerb's end stood in the ramp's lane. Inside `STEEL_DECKS` a deck's sides are
    asphalt shoulder up to the kerb with the railing (the real guard rail with a footway behind it is not modelled: Left).
  - **The paint of two map ways that meet**: the plan's lines for the ramp (double, curved with the taper) and for the deck (dashes) did not
    meet. hand-hatch.json: `haabersti-west-ramp` and `haabersti-deck-16422` lay a solid middle line and edge lines at 3.4 m through the joint as
    one line (Mapillary 1068519948426654, 1025439480297291); `clear` takes the plan's lines out.
- **Where two one-way decks leave a two-way deck** each deck's own edge lines cross the other's lane (a Y across the road at -5339,1594). The
  inner lines begin where they cross each other (`haabersti-apex-middle` leads the middle line there), the outer lines are joined to the two-way
  deck's edge lines over 12 m (`haabersti-apex-nw`, `-se`). **An `edge` entry removes hand edge lines lying wholly within its reach, other
  entries' too**: an entry that only clears (`off: []`, `haabersti-deck-16422-clear`) stays before the entries whose lines lie near it.
- **A ramp's walls go down to its foot** (article 4 at the other end): the build's walls ended 25 m before the foot, where the ramp still stood
  0.75 m over the ground: from there the carriageway fell 0.5 m to both sides within its own width (bumps of 0.1..0.25 m in the edge drives).
  `nose` on 16212: walls and railing to where it is 0.12 m up; the lidar's plateau is level, 10 m wide, down to -5500,1748.
- Measured after: surface level from wall to wall 8 m either side of the joint, 16.14 -> 16.05 across it; `WAYS=16212,16422 EDGE=-1.6` at 20 m/s
  6 runs through, nothing at the joint; -5268,1544,200: 24 through, 0 air. Still there: bumps of 0.12 m at -5480,1725 (where the old walls end)
  and flights of 0.5 s on the one-way deck 16146 driven the wrong way a metre off its line (no step in its surface: the kerb, see below).

## What throws a car, learnt here
- **The deck's raster ended inside the parapet** (25 Dec 2026, the biggest one, on every bridge): whole metre cells, the last one up to a metre short of the
  parapet, which stops the body and not the outer wheels. A wheel past it stood on the street 6..9 m below: the car rolled 60 degrees against the parapet, flew and stuck.
  Only edge drives see it. `deckRim` (road-profile.js, called by `driveY`): a cell's width round a car deck carries a wheel at the deck's level. Physics only.
  Before -> after, stuck / air: 13285,-5283 10 / 60 -> 0 / 0; 10062,3172 6 / 13 -> 0 / 0; -5462,13555 2 / 13 -> 0 / 0; 2133,8967 2 / 6 -> 0 / 0.
- **A footway mapped as a bridge of its own took the car deck's outer lane** (25 Dec 2026): OSM draws the footway beside a road bridge as a second bridge; its cells won
  there (nearer axis) and it is eased down to the bank at its ends, so the lane's edge dropped 0.6..2.1 m at the deck's end. `footBeside` (road-profile.js): where there
  is a car deck it always carries the car (ChatGPT's review: a 3 m limit missed Pärnu mnt, 6.5 m), and a ground street up to 3 m over the footway's cells does. -25087,4950 fell 5 / air 12 -> 0 / 0; -13102,31564 air 9 -> 0; -11339,6487 air 9 -> 1. Physics only: the drawn
  footway still sags beside the deck there (scripts/levels/foot-levels.py is its tool).
- A parapet's end inside the lane (article 3). The centre line drive did not see it: article 11.
- The raster's edge before a wall (article 6): on main, 0.4 m off the middle of the old ramp gave a flight of 0.2..1.4 s every 10..20 m.
- Still open, and not this place's: with the rest fixed a car that scrapes along a railing at speed still hops now and then (0.2..0.5 s). No wheel
  ground step and often no collision in that step; `vehicle.resolve` + `sim.write` on a contact, or the suspension's bump stop, are the suspects.
  It is the handling's work (handling.md), every wall in the game has it.
  **Found 26 Dec 2026** (Kristiine's ramp): world.groundNormal took the drop past the parapet for a slope and stood the wheel's pad on end; fixed there, places/kristiine.md.
- The dev server of a worktree whose node_modules is a link: vite refuses the physics wasm ("outside of Vite serving allow list"), the car
  stands still and phys-drive reports every drive stuck. Start vite with a config that sets `server.fs.strict` false.

## An edge is a wall (26 Dec 2026; Martin: "the car hits the edge and is thrown on its side, at T1 and on every viaduct; it should be like driving into a wall")
- **The cause, for the whole game**: `world.groundNormal` took the heights 1 m either side of a wheel. Within a metre of an edge one of them was the ground 3..20 m below:
  the plate under the wheel leant 60 degrees and more and threw the car over, mostly before it touched the wall. Now `groundUp` (road-profile.js): a side that lies
  behind a wall or railing (`world.walled`) is another level and does not count. **With no wall there nothing changed**: a kicker's lip keeps the old mean, or every jump
  gets a quarter lower (measured) and the boards with it. This was also the open "hop when scraping along a railing" above.
- **A widened ramp lost its railing on one side** (wayMoves): the wall's `room` went below 0, and below 0 means abutment: no railing drawn, none in the physics. Clamped to 0.3.
- **`w0`: the walls' ends at the joint** stood at the build's taper, 1.1 m inside the lane behind the deck. They are set to `w0` / 2 + 0.4 now.
- **A thin wall pushes to the car's side** (`barrier( p, n, from )`), not to the side of each ball: a car that met a wall's end was held from both sides and stood across it.
- (The same day's Kristiine fix, a drop over 1.2 m is no slope, was found in parallel and is replaced by `groundUp`: it also caught lips without a wall.)
- Measures: `node scripts/t1/ram.mjs [car]` (Node, 2 808 hits on T1's walls: 1 944 over 30 degrees -> 0) and `scripts/bridges/ram.py "x,z,r"` (the real map, before and
  after in one page): Haabersti 720 hits, worst 22 degrees; 13285,-5283 and 10062,3172 none over 35. New ramps and decks: run ram.py as well as phys-drive.py.
- Left: at the west ramp's joint the north-west kerb has teeth of asphalt over it for about 8 m (look only). Ülemiste 2716,1356 (8 of 528) and Pärnu mnt -542,3747 (8 of 168): the traced ones leave the road where it has no railing and go down a real bank. The
  Scania (8.5 m) does not fit into T1's spirals at all: put down there it stands in the walls and is thrown.

## Tried and dropped
- Filling strips of bare hard ground under 3 m wide near walled streets (ground-gaps.js): closed the teeth at the nose, laid 3 200 triangles in
  nine chunks on slits nobody saw. Articles 1 and 4 closed the teeth without it.
- Widening a ramp round its old line (the first version of today): article 3.

## Left at Haabersti
- The decks' lane (3.4 m) is not in the middle of its slab and the deck ways' lines are not moved (article 2 for the decks): paint and traffic
  follow the old line there.
- The real two-way deck has a guard rail at the carriageway's edge and a footway behind it; the game has a shoulder and one railing.
- Driven the wrong way on a one-way deck, a metre off its line, the car hops for half a second at three places (16146: -5228,1507, -5207,1493,
  -5180,1475); the surface has no step there. Not found yet.
- The gores' chevrons are placed off the orthophoto to a few metres, between the game's own lane edges.
- No photo of the noses' real signs: the two discs stand by rule.
