---
paths:
  - "scripts/prepare-city.mjs"
  - "scripts/pack-city.mjs"
  - "scripts/city.json"
  - "scripts/city-add/**"
  - "scripts/area*.json"
  - "scripts/health/score.mjs"
  - "scripts/perf/gate.py"
---

# The map constitution (Martin, 22 Dec 2026)

What "the map matches real life" means, how it is measured, and the rules every map change and every map expansion follows.
Decided with the council (ChatGPT, Gemini, Grok, Claude; run `cmxyv16n8qy4s`, Second Brain event 69). The full record with Martin's
answers is the project doc `claude/kaardi-pohiseadus-noukogu-2026-12-22.md`. This file is the short binding form.
It applies to every agent (AGENTS.md points here).

## 1. The freeze: 60 FPS first
- **No new map detail while a contract device misses the floor.** New detail = anything that adds triangles, draw calls, textures
  or work per frame on any tier. Fixes that add none (heights, jumps, holes, overlapping surfaces, wrong widths, wrong paint
  in an existing plan) go on.
- The floor: on the benchmark drive (src/bench.js, 90 s) the **p99 frame is at most 16.7 ms and no frame is over 100 ms** on
  each contract device at its level: laptop Intel UHD 630 on Mini (tier 0), phone on Kerge (tier 2), desktop RTX 4060 on Täis (tier 4).
- The number is public: https://tallinn.racing/api/perf/floor (the newest run of each device from `bench_run`). `ok: true` lifts the freeze.
- Where it stood on 22 Dec 2026: laptop p99 36.2 ms (run of 16 Dec), phone 33.6 ms, desktop 17.0 ms (12.6 on 16 Dec). All three miss.
- When detail returns, it comes as **its own layer that tiers 0 and 2 do not load** unless the floor still holds with it.

## 2. Success: four numbers and one map
| Number | What it says | How | Whole when |
|---|---|---|---|
| Feels | faults a wheel meets per 100 lane km | `scripts/health/score.mjs` (lanes.py, holes.py), real physics on the worst places | 0 jumps, 0 holes |
| Sees | broken-looking places per 100 km driven | the game counts while it drives on a real GPU (facades still boxes, things that appear too near, surfaces that flicker); only suspect moments go to another model as still pictures | under 1 |
| Matches | share of sampled places that agree with the real street | a game frame from the place and heading of a Mapillary photo, judged by another model, class by class | city 90 % and rising |
| Runs | the floor of section 1; live city with 64 bots, no ghost cars | `/api/perf/floor`, the bot test | `ok: true`, 0 ghosts |

- One map for Martin: every km² green, yellow or red from these four. The city is whole when every square is green.
- **The builder never grades its own work.** A number that an agent can raise by changing the detector, dropping a road or
  leaving a photo unasked is not a result. Judges of "Sees" and "Matches" are a different model than the one that built the thing.
- A measure is valid only while it finds at least 80 % of the faults Martin has marked by hand (Kaardipatrull). A fault he sees
  in a green square is a fault of the measure: it becomes a new detector, not one patch.
- "Sees" and "Matches" are **not built yet** (22 Dec 2026). Until they are, nobody claims the map looks right or matches reality.

## 3. Cost
- No video to a model. Tier 1: the game's own counters, free. Tier 2: at most 100 still pictures a night. Tier 3: 50 random
  places a week against Mapillary.
- The council's spend is capped at 20 EUR a month in the `noclip-council` worker (`MAX_EUR_PER_MONTH`, estimate on high default
  prices). At the cap the calls are refused: work that needs a judge waits for the next month, it does not find another way.
- Scheduled map runs (fixer, night measurer) are **paused by Martin (22 Dec 2026)**. Do not turn them on without his word.

## 4. Classes, in Martin's order
Levels: L0 left out on purpose, L1 drivable and plausible, L2 shape measured against a source, L3 every object from an
independent source, L4 a landmark built by hand.

1. **A Carriageway**: widths, lane counts, turn lanes, road paint, kerbs, islands, surfaces. Source: orthophoto 10 cm, the city base map, OSM for rules. City target L3.
2. **B Levels**: bridges, viaducts (deck, rails, piers), tunnels, foot tunnels and bridges, retaining and noise walls. Source: lidar, orthophoto, hand data. L2, junctions L4.
3. **C Traffic control**: signs, lights, portal and direction signs **with their text and distances**, street name signs, stops. Source: Mapillary, OSM, the road register. A direction sign counts only when text and km agree with the real one.
4. **F Buildings**: footprint, height, roof, facade, passages; landmarks and monuments by hand. Source: LOD2, facade photos, OSM.
5. Then E parking, D street furniture, G nature, H infrastructure, I services.

- An object with no verified source **may be a plausible guess** (Martin). Mark it as a guess in the data so a real source
  replaces it later; it counts as L1, never as L3.
- A place rebuilt after the lidar flight (2023) keeps its last good state and gets the verdict `stale`. Nobody guesses its shape.
- No detector, no automatic fix. Signs, furniture and parking lines are inserted by an agent only after the detector's precision
  is shown on a check set labelled by another model. Mapillary finds are candidates (three views or more, never inside a carriageway).

## 5. Every expansion
- Order: Harjumaa to its end, then neighbouring counties one at a time (Martin). How dense the countryside is drawn is decided
  after Harjumaa, with the measured size and cost.
- A new area goes live through the same stages: pinned sources with their dates, build, hand fixes rebound, detectors, the
  perf gate and the floor, then live. No square goes live with a hard gate red.
- **Hand fixes are keyed by place** (class, position, heading), not by a way id: ids change with every build. A hand fix that
  no longer finds its target fails the build; it is never dropped in silence.
- Source of truth on a conflict. Carriageway shape: base map, orthophoto, ETAK, then OSM. Connections and rules: OSM. Height:
  fresh lidar; a hand deck beats a computed one; the Land Board's bridge block gives the extent only, never the deck's shape.
  Buildings: LOD2. Water and land cover: ETAK.

## 6. Who does what
- Claude builds, fixes, holds the one lease and merges. Gemini judges pictures (Sees, Matches, the check sets).
  ChatGPT writes detectors and tests the builder does not see and reviews Claude's map changes. Grok keeps the list of what was
  rebuilt after 2023 (roadworks, new junctions) and gets background work only: it timed out twice in the council.

## Not done yet (22 Dec 2026)
- The floor on all three devices. The laptop's last run is from 16 Dec, before a week of map and engine work: it needs a fresh one.
- Sees, Matches, the green / yellow / red map, the km² certificate in D1, the 64 bot test.
- Hand fixes rebound by place as a hard gate (the west already takes `at`, `len` in way-tunnels.json; the old area is by id).
- Nothing calls Mapillary yet. The token is the worker secret `MAPILLARY_TOKEN` of `tallinn-racing`.
