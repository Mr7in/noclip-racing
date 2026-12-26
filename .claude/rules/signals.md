---
paths:
  - "src/signals*.js"
  - "src/signals-data.json"
  - "src/signals-own.json"
  - "src/signals-atlas.json"
  - "public/signals/**"
  - "scripts/signals/**"
---

# Traffic lights and lane signs of the real junctions (Martin, 25 Dec 2026)

His ask: every light and every sign over the lanes (white board, black arrows) as it really is at that junction. He confirmed the plan and an exception
from the freeze (map-constitution.md section 1): measured before and after, a rise over 2 % does not go live. Pilot: Kristiine, Haabersti, Ülemiste
(Tartu mnt / Järvevana tee / Peterburi tee), Järvevana tee / Pärnu mnt, Sõpruse pst / Tammsaare tee. Then the arterials, then the rest.

## What stands where
- `src/signals-data.json`: a junction = centre `c`, reach `r` (inside it the map's own guessed poles, prop 2, are left out: `ownSignal` in roads.js),
  `stages` of the lights, `gantries` (fields: head of src/signals-build.js). Every gantry names its photo (`src`) and month (`at`); `guess: 1` = place not settled by a photo.
- One mesh, one material a junction (src/signals.js); lamps are lit in the shader from the clock (`lamp` attribute), nothing is uploaded as lights change.
  The clock is `Date.now()`: all players see the same light. The real programme of the lights is not known: `stages` is ours, crossing directions never green together.
- **Every post can be driven down** (26 Dec 2026, src/signals-fall.js, `TOUGH`): a pole from 4.2 m/s, a mast with an arm 8.5, a portal 11 (x sqrt(1400 / mass)); slower and it is a wall. What is hit turns over the
  line through its feet as one stiff frame, so a portal goes down with both posts; its lamps go out; it lies until the junction is out of sight. `fall-test.mjs` (npm test).
- `Object.assign( p, { it, ... } )` in signals.js `build`: without `it` every rebuild left the old posts behind as invisible walls (found by ramming one in the browser, 26 Dec).
- **Heads that look another way**: a gantry's `side: [ [ post, turn, 'ped:<group>' | 'sig:<lens>:<group>', y, aside ] ]`. Groups that end in `p` are people; `check.mjs` fails when they walk while the cars they cross have green.
- Sign faces: scripts/signals/atlas.py (+ boards-2.py) draws public/signals/signs.webp. Words, numbers and arrows are read off the photo, never invented.

## How a junction is made (scripts/signals, in this order)
1. A row in D1 `mly_jobs` (random 32 hex id, box, end time) and the same in `.cache/sig/jobs.json`; `fetch.py` takes Mapillary's images and features.
   Mapillary answers 500 on boxes with much in them: small boxes, `from=` a date, `n=` a smaller count.
2. `scripts/paint/fetch-ortho.sh .cache/ortho E0 N0 E1 N1`, `plan.py` (the whole junction), `zoom.py` (28..34 px a metre). **A post's foot is where its shadow starts**, not
   where its top is: tops lean up to 3 m in the photo. This is good to about 0.3 m; Mapillary's own points are 2..5 m off and only say what is there.
3. `face.py` (photos that look at one gantry as its drivers do), then crops: what hangs on it, at which part of the beam.
4. `check.mjs` (npm test), `feet.py` (no foot on bare asphalt: move it up to 1.7 m to the game's kerb, else a small hand island), `shots.py` (game beside photo).
5. The judge of "does it match" is another model, not the builder.
- Google Street View / Maps is not a source for an agent (Google's terms); Martin looks there himself.

## The rest of the city (25 and 26 Dec 2026): 424 junctions, 1744 portals and poles, made by scripts
- Data: `public/signals/city.json` (fetched after start, not in the bundle), cells of junctions within 170 m = one mesh each; faces in `city-<n>.webp` (1024 wide, one atlas a cell, loaded
  when near). `src/signals-own.json`: circles where the map's guessed poles go, and `stay` = the poles in them that no photo replaces (807 of 2801: still a guess).
- Order (scripts/signals, everything between in `.cache/sig`): `clusters.py`, `light-fetch.py` / `lane-fetch.py`, `solve.py`, `gather.py`, `assemble.py` (what hangs where, in the drivers' frame), a person
  or model reads every portal's photo into `labels.txt` + `labels-boards.txt` (`closeup.py` cuts the boards large), `layout.py` (portals, masts, poles), `place.py sun`, `place.py place`,
  `place.py place weak`, `place.py lone`, `heads.py` (lone poles by the shadow of the lamps themselves), `sides.py` (what else hangs on the post), `city.py`. Never edit city.json by hand: fix the label or the script and run city.py.
- **Where a portal stands** = its shadow in the 10 cm orthophoto: the photos put it 3..4 m short (GPS). The sun is one value a flight strip (east - west, about 1 km wide). The score also
  wants feet off the asphalt, within 1.4 m of a kerb, and what hangs over the asphalt. `look-placed.py` draws it for the eye. Score under 4 = `guess: 1` (466 of 1744).
- A foot on the asphalt goes to the kerb, at most 4.4 m; else the portal is left out (21), a pole too (70). **The base map has nearly every island**: of the ~130 poles first left out as "no island there" most were put wrong by `lone`, and heads.py
  found their kerb. 14 islands were really missing (`sig-j...` in src/hand-islands.json, traced on the photo). Look at the photo with the map's kerbs over it before you call an island missing.
- The five junctions by hand get their pedestrians' lights from Mapillary's own points (two or more within 3.2 m of a post); their side heads for cars are not built.
- Light groups: one per road axis (within 38 deg), a left arrow its own stage after it. The real programme is not known.
- `shots-city.py`: the game beside the photo, 24 m before the portal. A board's words come from the syntax `boards.py` draws; a new face = a name there.

## Left
- The wires, lane detectors and street name plates on the posts are not built.
- Painted arrows within 60 m before a board say what the board says (scripts/paint/junction-lay.py `arrows`); lanes under a sign with words only are not checked.
- The place of Ülemiste's board mast west of the junction and the side the ramp pole at Järvevana faces are guesses.

## The lights mean something: gates (26 Dec 2026): scripts/signals/gates.py, src/road-rules.js
- Martin: a red light driven past puts the insurance up; achievements for red, for waiting and going on green, for amber ("foor oli ju roosa").
- `python3 scripts/signals/gates.py` -> public/signals/gates.json: a line over the lanes of every approach, **run it after city.py and after new road paint** (872 gates of 429 junctions: 447 on the painted stop line,
  348 a metre before the first post, 31 found back over the crossed street because only the heads behind it were read; 61 approaches have no lanes of ours and no gate). Slip lanes whose boards carry no light are left out.
  It reads the chunks' own pieces: `citydata.ways()` joins ways of two map builds that share a number.
- src/road-rules.js `RoadRules`: the car's middle crosses the line; `lightAt` is the shader's clock in JS (**change both together**); red with amber is red, blinking green is green. Judged 6 m on, or where round light and
  arrow differ once it is clear which way the car turned. The map's plain poles (prop 2) count by their own clock, on the right of the lanes, 9 m wide.
- The real programme of the lights is still not known, so nobody was "really" red there. Runs and stunt areas are neutral, as for the rest of the insurance.
