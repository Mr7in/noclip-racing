---
paths:
  - "src/signals*.js"
  - "src/signals-data.json"
  - "src/signals-atlas.json"
  - "public/signals/**"
  - "scripts/signals/**"
---

# Traffic lights and lane signs of the real junctions (Martin, 25 Dec 2026)

His ask: every light and every sign over the lanes (white board, black arrows) as it really is at that junction. He confirmed the plan and an exception
from the freeze (map-constitution.md section 1): measured before and after, a rise over 2 % does not go live. Pilot: Kristiine, Haabersti, Ülemiste
(Tartu mnt / Järvevana tee / Peterburi tee), Järvevana tee / Pärnu mnt, Sõpruse pst / Tammsaare tee. Then the arterials, then the rest (about 300 lit junctions).

## What stands where
- `src/signals-data.json`: a junction = centre `c`, reach `r` (inside it the map's own guessed poles, prop 2, are left out: `ownSignal` in roads.js),
  `stages` of the lights, `gantries` (fields: head of src/signals-build.js). Every gantry names its photo (`src`) and month (`at`); `guess: 1` = place not settled by a photo.
- One mesh, one material a junction (src/signals.js); lamps are lit in the shader from the clock (`lamp` attribute), nothing is uploaded as lights change.
  The clock is `Date.now()`: all players see the same light. The real programme of the lights is not known: `stages` is ours, crossing directions never green together.
- A portal's posts stop the car; a lone pole falls.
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

## Left
- Pedestrians' own small lights, the wires, lane detectors and street name plates on the posts are not built.
- Painted arrows on the asphalt come from the paint plan and do not agree with the boards everywhere (Järvevana tee, Kristiine): road-paint.md's work.
- The place of Ülemiste's board mast west of the junction and the side the ramp pole at Järvevana faces are guesses.
