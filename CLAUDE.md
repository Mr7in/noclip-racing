# Tallinn Racing: notes for Claude

This file is the short core that loads in every session. Everything else lives in `.claude/rules/`, one file per topic.
Each rule file names the paths it belongs to and loads by itself when a matching file is read or edited.

## How these notes are organised
- **Before a task, find its topic in the table below.** If the work does not touch one of a rule's own paths (for example
  a change only in `src/main.js` or `src/world.js`, which every topic uses and no rule is tied to), read the rule file by
  hand first. Section names quoted in the code and in other notes ("see ...") are listed in the last column.
- **New notes go into the matching rule file**, under a dated `##` heading as before, not into this file. Add a new rule
  file (with `paths:` in its frontmatter) for a new topic and a row for it here.
- Keep this file under 200 lines: only what every task needs (sounds, deploy limits, the look) stays here.
- Project docs named `claude/<name>.md` in these notes are in the claude.ai Project, not in the repo.

| Rule file | Loads when you touch | Sections |
|---|---|---|
| `.claude/rules/handling.md` | `src/drive.js`, `src/vehicle.js`, `src/jolt-vehicle.js`, `src/carsetup.js` ... | Handling: two driving models behind one switch (6 Dec 2026, night); Controls, nitro, clutch, wheelspin, camera lean (11 Dec 2026); Launch control at a race start (14 Dec 2026) |
| `.claude/rules/cars.md` | `src/car.js`, `src/badges.js`, `src/secret.js`, `src/cockpit.js` ... | Tallinn badges unlock cars (Dec 2026); Car models: what went wrong on 4 Dec and how they are built now (5 Dec 2026); XP cars (Dec 2026); The Hemi 'Cuda (9 Dec 2026; replaced the crosskart); Plates, brake / reversing lamps, wheels in the arches (9 Dec 2026); Secret cars: the Batmobile (11 Dec 2026); Cockpit view (11 Dec 2026); Estonian rally cars: Virves' Fabia, Tänak's i20 (13 Dec 2026); Marko Asmer's F1 car: BMW Sauber F1.08 (13 Dec 2026); Every car's own instrument cluster, the seat (14 Dec 2026); Polt's courier car: VW Golf R32 Mk4 (14 Dec 2026); Hyundai's electric N cars: Ioniq 5 N NPX1, N Vision 74 (19 Dec 2026) |
| `.claude/rules/tuning.md` | `src/wheels.js`, `src/tuning.js`, `src/spoilers.js`, `src/crates.js`, `src/workshops.js`, `scripts/workshops/**`, `scripts/models/build-wheels.mjs`, `scripts/icons/wheels.*` ... | Stage 1: the wheel shop and stance in the garage (19 Dec 2026); Stage 2: spoilers and part crates (19 Dec 2026); Stage 3: car repair workshops on the map (19 Dec 2026); Stage 4: locks that read, car-wide wings, the toolbox crate, aero parts, forty workshops (20 Dec 2026) |
| `.claude/rules/classes.md` | `src/pi.js`, `src/pi-data.js`, `src/pi.css`, `scripts/pi/**` | Car classes and the performance index (20 Dec 2026): run `node scripts/pi/build.mjs` after a new car or a handling change |
| `.claude/rules/audio.md` | `src/engine-voices.js`, `public/engine-worklet.js`, `public/grain-worklet.js`, `scripts/audio/**` ... | Forest stage, road barriers, trees, engine synth (6 Dec 2026, night); Engine voice, second pass: what was wrong with the recordings and what plays now (9 Dec 2026) |
| `.claude/rules/streets.md` | `src/roads.js`, `scripts/prepare-extra.mjs`, `scripts/tar/**`, `scripts/etak/**` ... | Streets: lanes, paint, surfaces (Nov 2026); Carriageways inside Tallinn: the city's base map (Dec 2026); Drawn ground, pavements, fuel stations (Dec 2026); Junctions, paint and street furniture (Dec 2026); Big roads out of town: shoulders, not footways (12 Dec 2026); Asphalt patches and tyre marks (5 Dec 2026, night); Way heights re-read off the lidar (16 Dec 2026); Ways the map drew narrower than the road: hand widths (16 Dec 2026); The floor's last cell before a cutting wall (16 Dec 2026); Junction hulls and joint caps lie on the streets (16 Dec 2026); A wide street's end lay level over the street it meets (18 Dec 2026); Vehicles and tree crowns read into a street's height (18 Dec 2026); Footways on another level: tunnels and footbridges (16 Dec 2026, night); Hand islands and lawns: a roundabout the map drew as one asphalt blob (17 Dec 2026); Base map footways below the street: no street level for the ground (17 Dec 2026, evening); A whole interchange the map laid under the lidar: Peetri (18 Dec 2026); Ways drawn beside their real place: way-moves (18 Dec 2026); Two ways drawn over each other at different heights: overlaps.py (18 Dec 2026); Yard lanes off their own ground at a street's edge: lane-ends.py (18 Dec 2026); Streets on the 1 m bare ground: bare-ways.py and even-ways.py (19 Dec 2026); Streets lying over each other run into one surface: src/forks.js (19 Dec 2026); Chunk seams: one surface from both sides (19 Dec 2026); A deck's end under a street; what was tried for the drawn lips (19 Dec 2026); The base map's carriageway lies on a grid: src/area-grid.js, src/ribbons.js (19 Dec 2026); Other surfaces off the lanes: src/relay.js (19 Dec 2026); Two builds, one number: way-ids.js; tram beds over a chunk seam: tram-decks.js (19 Dec 2026); Dark wedges on level asphalt; open ground between walled streets: src/flat-normals.js, src/ground-gaps.js (19 Dec 2026); No laid surface over a lane: src/lane-cap.js (20 Dec 2026); The ground stays under a street to its kerb: src/ground-dip.js (20 Dec 2026); The asphalt's edge on the drawn ground is straight: src/class-cells.js (20 Dec 2026) |
| `.claude/rules/road-paint.md` | `src/paint.js`, `scripts/paint/**`, `public/paint/**` | Road paint: one plan for the whole map (Dec 2026, replaces both the pixel trace and the paint computed in roads.js) |
| `.claude/rules/bridges-walls.md` | `scripts/bridges/**`, `scripts/walls/**`, `src/walls.js`, `src/structures.js` ... | Bridges and viaducts (Dec 2026); Vertical walls: bastions, retaining walls, quarry faces, cliffs (8 Dec 2026); Gaps in walls closed from the lidar (15 Dec 2026); Railway bridges by hand: Rohu tn under the tracks (16 Dec 2026); Inside a tunnel: lit wall panels, lamp rows, no slits (16 Dec 2026); Level crossings the map built as bridges (17 Dec 2026); Hand tunnels (18 Dec 2026); A hand tunnel under an embankment: cover (18 Dec 2026); Sunk ramps into underground garages (18 Dec 2026); Streets under a motorway the map has on the ground: way-tunnels (18 Dec 2026); Eleven more sunk garage ramps, found from the bare ground (19 Dec 2026); A wall's ground correction lifts only streets whose own height is wrong (19 Dec 2026); The west: railway viaducts and the klint (19 Dec 2026, night); A deck's floor is whole: src/deck-gaps.js (20 Dec 2026) |
| `.claude/rules/map-build.md` | `scripts/prepare-city.mjs`, `scripts/prepare-names.mjs`, `scripts/prepare-structures.mjs`, `scripts/pack-city.mjs` ... | Map: built by hand, not on deploy (Dec 2026); Map 2026-12-05a: pavements along streets, parking and stop signs (Dec 2026); Map sweep: robot drivers find what is broken (9 Dec 2026); Robot 4 in the game: /?robot (11 Dec 2026); Map faults marked by hand (11 Dec 2026); Map health, framework 2: D1, lane kilometres, one lease (19 Dec 2026); West expansion: Keila, the coast to Paldiski, Laitse (19 Dec 2026; map 2026-12-19a); Ground images of the first frame were 30..40 m off (19 Dec 2026, night); West: viewpoints and the Paldiski mnt sprint (19 Dec 2026, night) |
| `.claude/rules/parking-fuel.md` | `src/fuel.js`, `src/fuel-kit.js`, `src/fuel-kristiine.js`, `src/fuel-stations.js` ... | Car parks and fuel stations (5 Dec 2026); Fuel stations as a game (5 Dec 2026); The Circle K at Kristiine and the station review (5 Dec 2026); Every station to the Kristiine standard, which way cars drive, unmanned stations (5 Dec 2026, evening); Stations the map has no roof for (5 Dec 2026, night); Places no parked car may stand: src/nopark.js (19 Dec 2026); Stations in the west (19 Dec 2026, night) |
| `.claude/rules/nav.md` | `src/nav.js`, `src/nav-route.js`, `src/nav-worker.js`, `scripts/nav/**`, `public/nav/**` | Navigation: routes by the real traffic rules (19 Dec 2026, stage 1); In the game: stages 2..4; Checks in the game |
| `.claude/rules/map2d.md` | `src/map.js`, `src/map2d.js`, `src/map2d-worker.js`, `scripts/map2d/**` | The game's own map style: Asfalt, dark and light (19 Dec 2026) |
| `.claude/rules/carwash.md` | `src/wash.js`, `src/dirt.js`, `src/wash-data.json`, `scripts/wash/**` | Dirt on the car, car washes (18 Dec 2026) |
| `.claude/rules/charging.md` | `src/charge.js`, `src/charge-stations.js`, `src/charge-data.json`, `scripts/charge/**` | The battery and Tallinn's charging stations (19 Dec 2026) |
| `.claude/rules/malls.md` | `src/malls.js`, `src/malls-data.json`, `scripts/malls/**`, `scripts/airport/**` | Shopping centres and big stores (5 Dec 2026); Tondi: Selver and K-Rauta built out (5 Dec 2026, night); Tallinn Airport's departures deck (18 Dec 2026) |
| `.claude/rules/circuits.md` | `scripts/tracks/**`, `scripts/cuttings/**`, `src/raceway.js`, `src/raceway-data.json` ... | Circuits: the rules (Martin, 5 Dec 2026); Track atlas: finding new circuits (11 Dec 2026); Extra circuits without a map build (Dec 2026); Laagna tee's rock cutting, circuits dressed as race tracks, flags (5 Dec 2026); Circuits, second pass: what was broken and the rules that came out of it (5 Dec 2026, evening); Tondiringid (second layout, 9 Dec 2026; the first one of 6 Dec is gone); Forest stage, road barriers, trees, engine synth (6 Dec 2026, night); Tyre walls and the kart track's way in (9 Dec 2026); Cutting walls read off tree crowns (17 Dec 2026); Cutting walls in front of a bus stop pocket (17 Dec 2026, evening); Õismäe kardirada (19 Dec 2026); LaitseRallyPark: the ring and the twin track; src/kart-track.js (19 Dec 2026) |
| `.claude/rules/street-furniture.md` | `scripts/street/**`, `src/guardrail.js`, `src/shopsigns.js`, `src/signs.js` ... | Fuel brands, city limit signs, ground tones (Dec 2026); Forest stage, road barriers, trees, engine synth (6 Dec 2026, night); Street furniture, zebras, flags, crash barriers that give (7 Dec 2026); Shop boards do not lie over each other (16 Dec 2026); Traffic lights OSM maps where there are none (17 Dec 2026); Place signs at the first houses (19 Dec 2026, night) |
| `.claude/rules/menu-design.md` | `src/ui.css`, `src/ui-v2.css`, `src/menu.css`, `src/hub.js` ... | Design system and the menu (Dec 2026); Light pillars and the kind colours (9 Dec 2026); One loading screen: 17 pictures, 50 hints (20 Dec 2026); The loading screen runs in its own process (20 Dec 2026, late morning); Võistlused: seven panels; picture corners (20 Dec 2026) |
| `.claude/rules/game-modes.md` | `src/replay.js`, `src/modes.js`, `src/career.js`, `src/courier.js`, `src/driftscore.js` ... | Drift areas: the timed drift mode (6 Dec 2026, night); Vigursõit: the gymkhana courses (13 Dec 2026); The career: districts, next goal, onboarding and the new modes (7 Dec 2026); Courier: homes and offices, stars, the bag (9 Dec 2026); Polt: the courier firm, a game inside the game (13 Dec 2026); Ghosts: race other players (multiplayer stage 1, 10 Dec 2026); Street jumps: crests on real streets with their own record (17 Dec 2026); Replay: the last 20 seconds again (19 Dec 2026, step 1) |
| `.claude/rules/performance.md` | `src/quality.js`, `src/pacing.js`, `src/reveal.js`, `src/pool.js`, `src/bench.js` ... | Phones: the light render path (5 Dec 2026); Adaptive graphics: five tiers and a governor (5 Dec 2026, night); Asphalt patches and tyre marks (5 Dec 2026, night); Trips across the map, stalls, the tier governor (7 Dec 2026, evening); Engine performance pass (8 Dec 2026); Frame rate after the visual target (11 Dec 2026); Benchmark: one fixed drive, the board of devices (15 Dec 2026); Mootor 2.0, step 3: draws that drew nothing (16 Dec 2026) |
| `.claude/rules/look.md` | `src/ao.js`, `src/foliage.js`, `src/farcity.js`, `scripts/far/**` ... | Asphalt patches and tyre marks (5 Dec 2026, night); Forest stage, road barriers, trees, engine synth (6 Dec 2026, night); Grounding band round buildings (7 Dec 2026, night); Visual upgrade, first pass: tree cards and leaf shadows (8 Dec 2026, evening); Visual target, step A: exposure, asphalt, grass (11 Dec 2026); Visual upgrade, stages 0..4: reflections, asphalt sheen, cloud shadows, contact shade (12 Dec 2026); The far city: land and blocks to the horizon (14 Dec 2026); Ultra: the level above Täis (16 Dec 2026); Photo facades in motion: the pull, the order, the dissolve (16 Dec 2026) |
| `.claude/rules/backend.md` | `worker/**`, `migrations/**`, `src/account.js`, `src/telemetry.js` ... | Analytics (Dec 2026); Accounts: Google sign-in and the sign-in form (5 Dec 2026, night); Paid unlock: the full garage (13 Dec 2026); Discipline standings: GET /api/group (14 Dec 2026); Live city: other drivers in Tallinn (multiplayer stage 2, 14 Dec 2026); The account's save: settings, garage and progress on every device (19 Dec 2026) |
| `.claude/rules/places/lauluvaljak.md` | `src/lauluvaljak.js`, `src/lauluvaljak-data.json`, `scripts/lauluvaljak/**` | Tallinna lauluväljak: the song stage and its tower (6 Dec 2026) |
| `.claude/rules/places/harbours.md` | `src/harbour.js`, `src/vanasadam.js`, `src/silja.js`, `scripts/harbour/**` ... | Harbours: water at the quays, Vanasadam (6 Dec 2026); Harbours, second pass: flat quays, straight edges, Silja's car deck, yard paint (6 Dec 2026, afternoon) |
| `.claude/rules/places/vabaduse-valjak.md` | `src/vabaduse.js` | Vabaduse väljak (7 Dec 2026); The Harjumägi stairs north of the terrace (16 Dec 2026, night) |
| `.claude/rules/places/skijump.md` | `src/skijump.js`, `src/skijump-profile.js`, `scripts/skijump/**` | Nõmme ski jump: the K50 hill and the jump challenge (9 Dec 2026) |
| `.claude/rules/places/stuntpark.md` | `src/stuntpark.js`, `src/stuntpark-data.json`, `scripts/stuntpark/**` | Harku stuntpark (9 Dec 2026) |
| `.claude/rules/places/maarjamae.md` | `src/maarjamae.js`, `src/maarjamae-data.json`, `scripts/maarjamae/**` | The stands, the wedge and the walls from the lidar (Kaardipatrull mxn9ttet, 17 Dec 2026) |
| `.claude/rules/places/virugate.md` | `src/virugate.js` | The two round towers at the head of Viru tänav (Kaardipatrull mxmdvche, 17 Dec 2026) |
| `.claude/rules/places/tammsaare-ramp.md` | `src/tammsaare-ramp.js` | The footbridge's spiral ramp (Kaardipatrull mxjky4q9, 17 Dec 2026) |
| `.claude/rules/places/teletorn.md` | `src/teletorn.js` | The TV tower's entrance: ramp, gallery, grass roof (18 Dec 2026) |
| `.claude/rules/places/bussipark.md` | `src/bussipark.js`, `src/bussipark-course.js`, `scripts/bussipark/**`, `scripts/models/build-bus.mjs` | The depot and Bussipargi vigursõit (18 Dec 2026) |
| `.claude/rules/places/football.md` | `src/football.js`, `src/ball.js`, `src/football-data.json`, `scripts/football/**` | Pitches with lines and goals, the arena and car football (19 Dec 2026) |
| `.claude/rules/places/keilajuga.md` | `src/keilajuga.js` | Keila juga, the waterfall at Keila-Joa (19 Dec 2026) |
| `.claude/rules/places/pakri.md` | `src/pakri.js`, `src/pakri-data.json`, `scripts/pakri/**` | Pakri cape: the lighthouse, the klint, the houses, 26 wind turbines (20 Dec 2026) |

## Other AI agents (always; Martin, 18 Dec 2026)
- **You are the integrator.** ChatGPT / Codex, Grok, Cursor agents and Gemini work on this repo too, through Martin's GitHub account, as
  contributors: branches `codex/`, `chatgpt/`, `grok/`, `cursor/`, `gemini/`, pull requests only. Their rules are `AGENTS.md`; keep it
  and this section in step. Only you merge, deploy and change the protected files listed there.
- **At the start of a session** look at the open pull requests and at open issues titled "Unreviewed merge" (a pull request
  that reached main without the `boss-ok` label, raised by .github/workflows/agent-guard.yml). Review those first: AGENTS.md,
  "How the integrator reviews". Claims and "ready for review" notes are events of project `tallinn-racing` in noclip-brain.
- Before you merge: Agent guard green, the Perf gate table read (it only warns), then the label `boss-ok`, then merge. Your own direct pushes to main go
  on as before; `git pull --rebase` first, their merges land between yours.
- The guard is scripts/agents/guard.mjs (`node scripts/agents/guard-test.mjs` after changing it), the perf gate
  scripts/perf/gate.py (`ALLOW`: 3 % over main on tier 0, 5 % on tier 4, median frame at three places).
- **60 FPS on every device is Martin's hard rule for everyone**, you included: run the gate's two commands on a change
  that draws (see the head of gate.py) when the bench is too slow to run.

## Sounds (always)
- **The engine a player hears is the engine voice** (public/engine-worklet.js + src/engine-voices.js, see "Engine voice, second
  pass" at the end). A new car needs its entry in `VOICES`: the real layout and firing order, turbo or not, the blow-off kind,
  how readily it bangs. `npm test` fails without one (`CHECK=1 node scripts/audio/engine-render.mjs`). The recorded loops below are
  only the old-recordings setting and the fallback where there is no AudioWorklet; still build them for a new car.
- **Every time a car is added to `CAR_SPECS` (src/vehicle.js), find its engine sound in the same change:**
  `npm run sounds` (scripts/audio/find_sounds.py). It searches Openverse (falls back to Freesound, Openverse's
  audio source, when Openverse rate-limits), picks the best recordings, cuts pitch-flattened loops and repacks
  public/audio. Put good search terms and the cylinder count in scripts/audio/cars.json first
  (most specific first, e.g. "volvo 850 t5r", "volvo 850", "inline 5 engine"). Check the QA picture in
  .cache/audio/<id>-qa.png. If nothing fits, the car borrows a similar engine (`like`), say so to Martin.
- `npm test` fails when a car has no engine sound; the build only warns.
- New effects: add the source to scripts/audio/sources.json and a cut to scripts/audio/fx.json, then `npm run sounds:pack`.
  CREDITS.md is updated by the packer. Prefer CC0, then CC BY.
- Keep files few and small: all effects live in one sprite (public/audio/fx.mp3), one MP3 per car, plus audio.json.
  Never add loose sound files to public/. Masters (WAV) live in scripts/audio/masters, not in public.

## Limits (Cloudflare free plan)
- At most 20 000 files per deploy (about 4 000 used since the map is packed) and 25 MiB per file. Pack, don't add files.
- Deploy: push to `main`; Cloudflare Workers Builds deploys tallinn.racing. Never deploy to Vercel.

## Look: summer noon (Dec 2026)
- The game is set on a summer day at noon, always (Martin, 12 Dec 2026: no time-of-day logic or wording at all): `SUN_DIR` about 53 deg up from the south, white sun 2.5,
  shadows 0.8, blue-sky hemisphere light, deep blue sky with fair-weather clouds and a thin haze band, summer colour grade
  in the post pass (main.js). Street lamps have no glow; car headlamps only glint.
- Wheel wells: every car gets a dark liner over each wheel and a half disc on its inner side (car.js `well`), so arches
  read dark instead of showing sky or street through the body.
- Far trees (world.js): broadleaf crowns are three lumps with a darker underside, conifers three stacked cones (spruce),
  summer greens per species (`SUMMER`, same pick as the near model in foliage.js). Near models follow Tallinn's mix:
  limes (hornbeam model) and maples (plane model) first, then birch, oak, poplar.
- Street details: blue crossing signs (prop 13) at zebras without lights, speed limit signs (props 23..29 = 30..90 km/h)
  where the OSM `maxspeed` changes along a street (untagged = 50), manhole covers and kerb gratings (roads.js, `iron`).
