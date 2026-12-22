---
paths:
  - "src/kopli.js"
  - "src/kopli-course.js"
  - "src/ships.js"
  - "src/ships-data.json"
  - "scripts/kopli/**"
  - "scripts/ships/**"
  - "scripts/models/build-ships.mjs"
---

# The tip of the Kopli peninsula: BLRT's yard, the oil terminal, cargo ships, Kopli vigursõit

## Built out (22 Dec 2026)
- Martin (with a Google Maps picture of the peninsula): "build the peninsula out, with BLRT's area. We have some rail tracks there
  and whatever, it was done a bit wrong. An industrial area: a ship repair or building yard, warehouses, production halls, tanks.
  Find cargo ships on Sketchfab and moor them at the quay, in the other ports too, Paldiski and Maardu, big container ships. And
  between and inside the industrial halls, why not on a ship too, a gymkhana: a jump onto a ship's deck and off it."
  (He said "the tip of the Paldiski peninsula" for the gymkhana in a message about Kopli with Kopli's picture: taken as Kopli.
  "piiripunkt" in the same message is not understood: nothing was built for it.)
- **What was wrong**, measured against the April 2023 10 cm photo (`bash scripts/paint/fetch-ortho.sh <dir> 536 6590 539 6593`):
  the quays were sloping banks with a sawtooth edge, the whole south basin between BLRT and the long pier was land in the 5 m
  terrain model (map health had found it on 20 Dec), the oil terminal at the tip was an empty plain with round pads. The rail
  yard at the tip is real (tank wagon sidings): left as it is.
- **Quays and water**: zone `kopli` of public/harbour.json (places/harbours.md, "One zone at a time"). Kopli is a harbour zone
  now: flat quays, a quay wall and bollards (src/harbour.js), mesh fences.
- **scripts/kopli/probe.py** rasters what the game has (ground height, solids within 1 m, harbour water) at 2 m; `plan.py` draws
  a course over it and the photo. Plan against that, not the photo: the photo's scrap heaps, stacks and cranes are not in the game.
- **src/kopli.js** (class Kopli; two parts built apart, `yard` and `tip`, each when its own street rasters are shaped):
  - `TANKS`: 24 tanks of the oil terminal marked by eye on the photo (the Hough search found a third): 16 white, 4 rust-brown
    with a dome, an open concrete ring, 3 light blue. Heights are estimates off the shadows. Solid.
  - `CRANES`: six portal cranes, one instanced mesh; the legs are posts (treesNear). None stands in the course's lane.
  - `DOCK`: the western of BLRT's two floating docks, a pontoon between two walls, a coaster on its keel blocks (a ship of ships.js
    with `y`). Not solid: it lies 80 m off the quay.
  - the plate hall: the map's block of the blue-roofed hall (117 x 36 m; its rectangle fitted to the probe) is cut away (`CUTS`,
    a prism; world.js `KP_CUTS`) and built with a door 10 x 6.2 m in each gable, columns, two overhead cranes, plate stacks and
    coils along the walls (solid), a lane between two yellow lines. The floor follows the ground (it climbs 0.8 m to the hall's
    middle). A 6 m booth of the scrap yard on the course's line is cut away too.
  - the bulk carrier's decks (`buildDeck`): see the course.
- **Cost**, scripts/kopli/perf.py (draw calls and triangles with the site drawn and hidden, car in the yard looking at the hall):
  phone tier 152 -> 162 calls, 167 000 -> 182 000 triangles. The first build drew every ship as its full model whatever the
  distance with a shadow pass, and a rail of 224 triangles round every tank's roof: +42 000 on the same view.
- Not built: BLRT's second floating dock, the photo's ships at the west mole and the outer pier's far end, the terminal's pipe
  racks and loading gantries, wagons, the scrap heaps, facades of the yard's other halls (they are the map's blocks still).

## Cargo ships: src/ships.js (22 Dec 2026)
- Three Sketchfab models, all CC BY (CREDITS.md), fetched with the Sketchfab MCP into Martin's Downloads\laevad:
  muyayaconcept's general cargo vessel, Gwenael_Herve's bulk carrier, lavawave's container ship.
  `node scripts/models/build-ships.mjs` -> public/models/cargo_ships.glb (226 kB): each one mesh with the colours in the vertices
  (a triangle's colour is its texture at the triangle's middle), bow +x, keel y = 0, metres at a nominal length; the bulk carrier's
  cranes and hatch covers are a part of their own (`bulk_gear`), its railings and small deck fittings are left out.
- `python3 scripts/ships/berths.py` -> src/ships-data.json: a ship is laid alongside a stretch of quay and pushed off it until no
  part of her hull is on land in the harbour raster, plus 1.5 m. 15 ships: Kopli 4, Muuga 6 (two container ships with boxes),
  Paldiski 5 (Lõunasadam 3, Põhjasadam 2). `python3 scripts/harbour/water-map.py x0 z0 x1 z1 out.png` draws the raster to pick
  a stretch from.
- Drawing: a ship is one mesh within 330 m (`HI_R`), a drawn hull of ~150 triangles beyond (`farGeo`), each culled on its own; a
  container ship's boxes are one instanced mesh, drawn with the full model only. No shadow pass. Ports are built within 1.5 km.
- Solid: a prism of the hull up to the deck (world.closest). `own: true` (Kopli's bulk carrier, the dock's coaster): no solid.
- The container ship's model has no deckhouse: `houseGeo` draws one aft.

## Kopli vigursõit: src/kopli-course.js (22 Dec 2026)
- `vigur-kopli`, 650 m, 15 gates, `open` (start on the quay north-west of the hall, finish on the ship quay). Frames: `q( s, d )`
  along the south basin's north quay and inland from its edge, `h( a, c )` the hall, `sh( X, W )` the ship, `ap( t )` t metres
  before the ship ramp's lip on its own line.
- The run: through the hall end to end; a sweep right through 210 degrees; a turn back left round a pillar; 150 m straight
  across the yard with a four-cone slalom, between the two quay houses (8 m from either); the ramp on the quay (`K_ON`, 20 m,
  3.3 m, turned 28 degrees to the water) onto the ship's main deck; round a pillar on her centre line; the ramp off her (`K_OFF`,
  on the deck, 45 degrees to the quay); the stop box.
- **The ship**: the bulk carrier without `bulk_gear`, drawn 204 m long (1.2 x the model) with her main deck 1.65 m over the
  quay (`SHIP.deck` 5.15; the model is sunk to fit). kopli.js lays the deck as a floor (`deckY`: main deck, a 4 m plate, the
  forecastle 0.84 m higher), four hatch covers flush in it, 40 ft boxes two high along the far side (the wall that keeps a
  car aboard), the deckhouse's front and the side to the quay as solids. Nothing solid on the quay side: a car that falls short drops between
  ship and quay and sinks (the usual reset).
- **What the first two layouts taught** (scripts/kopli/drive.py, the autopilot on the game's physics):
  - a bend within 40 m of a ramp's foot and the car leaves the lip sideways: an S-bend 20 m before the foot sent it 13 degrees
    off the ramp's heading and it came down 0.6 m inside the ship's side. The run-up is one straight line now
    (course-check.mjs fails over 0.6 m off it).
  - the rally car leaves that ramp at 69..87 km/h and flies 41..63 m, not the 27 m of a 63 km/h run: at the model's own 170 m
    it landed 16 m before the pillar. Hence the 1.2 x ship.
  - **a closed solid does not hold a car that slides into it sideways.** world.closest answers the nearest surface, so once a body
    sphere's centre is past a face the way out points further in. A wall 0.35 m thin was gone through in one step, a block
    5.7 m deep in two (the careful driver, who brakes hardest on landing, slid into it at 54 km/h, lost a quarter of his speed
    and went on through the boxes into the sea, one run in three). The boxes along the ship's far side are a wall with one
    face now, answered in kopli.js' closest hook: anything up to 9 m past the face is pushed back towards the deck.
- Checks: `node scripts/kopli/course-check.mjs` (npm test: the line through both doors, on the deck between the flights, the
  run-up straight, posts, cones, gates, both ramps aimed at their landings). `python3 scripts/kopli/drive.py` with MU / TOP for
  a careful, a middling and a hard driver. Final layout (650 m): MU 4..7.5 six runs of six done (44..53 s, lips 62..88 and 44..63 km/h, deck
  landings X -29..+1, W 13..2); flat out (MU 9, TOP 45) one of three: the car lands at 87 km/h, bounces and misses the pillar or the ramp.
- **What the last evening taught**:
  - The pilot held full lock in the air (the line lay to one side) and landed with the wheels turned: wheels straight in the air and the lock
    fed back over half a second, as a driver does. Judge a layout only with that pilot.
  - Cars leave the lip about 7 degrees left of the ramp's axis (slope 0.39 in the ship's frame, not 0.53). Moving the deck line onto that track
    made it worse (the pilot slowed for the kink before the lip); the line stays on the axis and the deck gate is wide instead.
  - The deck pillar's gate (`deckGate`) is the whole far side of the deck, 14 m: a 9 m gate on the line failed cars that passed the pillar correctly.
  - The fender pontoon (`PONTOON` in kopli.js, ground hook + a black box): a car leaving the off ramp at 33 km/h sank in the 2 m slot between
    ship and quay; now it drops onto steel at the quay's height.
  - The deck bend is 45 degrees over a 20 m radius from X 30; the first one turned in 12 m where the car comes down and a braking driver spun.
- Not checked: a drive by hand, any car but the rally car (the script's car switch did not take), a real GPU, a phone.
  At 87 km/h the deck landing is hard (once "land on your wheels"). Slower than about 55 km/h at the lip is untested.
