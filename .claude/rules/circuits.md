---
paths:
  - "scripts/tracks/**"
  - "scripts/cuttings/**"
  - "src/raceway.js"
  - "src/raceway-data.json"
  - "src/tracks-data.json"
  - "src/cuttings-data.json"
  - "src/gates.js"
  - "src/jaanimae.js"
  - "src/jaanimae-data.json"
  - "src/site-ground.js"
  - "src/kart-track.js"
  - "src/poi.js"
  - "src/racingline.js"
  - "src/knock.js"
  - "src/flags.js"
  - "src/tabasalu.js"
  - "src/tabasalu-layout.js"
  - "src/oismae-kart.js"
  - "src/oismae-kart-data.json"
  - "src/tyrescatter.js"
  - "scripts/scatter-test.mjs"
---

# Circuits: rules, routing, dressing, kart track

## Circuits: the rules (Martin, 5 Dec 2026)
- Circuits taken out (Martin, 11 Dec 2026): Vanalinna ring, Pirita rannatee, Mustamäe ring, Lasnamäe kanal, Nõmme metsaring,
  Rannamõisa pankrannik, Õismäe ring and Lauluväljaku ring are gone as circuits and modes, and so is everything that dressed
  them (kerbs, tyre walls, flags, boards, gantries, rubber line; their raceway-data.json sites and dress.py SITES). The streets
  there are plain city again. The map's own four still sit in public/city/game.json: src/poi.js `DROP_TRACKS` filters them out
  (and the others, by id and name) until the next map build, where prepare-extra no longer makes them. The Lauluväljak
  grounds stay (stage, tower, paths) without the lap's gantry, grid, tyres and flags. Left: Linnaring 2006 / 2007, Tondiringid,
  Kloostrimetsa ring, the Tabasalu kart track and the gymkhana courses. Do not bring any of the eight back without asking him.
- A circuit drives as traffic does: with the one-way streets, on its own carriageway of a dual road, only turns a car may make.
  Never route a lap, forward or reverse, against a one-way carriageway; the reverse lap is routed on its own, it is not the
  forward lap backwards.
- No gate in or right at a bend: every checkpoint and the start / finish stand on a straight. src/gates.js `straightGates`
  moves a gate that lands in a bend (the lap turns 8 degrees or more within 30 m) to the nearest straight stretch; src/poi.js
  runs it over every city circuit when the game data loads (the map's own and the routed overlay; not the kart track, the gymkhana courses or circuits laid by hand, `by` in
  tracks-data.json: the Linnaring layouts keep a gate on each U-turn on purpose).
- New circuits join the other city circuits in the list (poi.js puts them ahead of the kart track and the gymkhana courses),
  never at the end of it.
- `node scripts/tracks/check-tracks.mjs` (needs public/city) checks every lap both ways: metres against a one-way
  carriageway, metres outside every carriageway, gates on a bend before and after the move. Run it after every new circuit
  and every new map; it must exit 0. A circuit Martin has not been told about should also be driven once before it ships:
  Toompea ring passed the route checks and was still broken to drive; it was deleted on 5 Dec 2026.

## Track atlas: finding new circuits (11 Dec 2026)
- Martin cannot trace a lap on the map, so new circuits are picked from a generated atlas (artifact "Raja-atlas", project doc
  `claude/raja-atlas.md`). scripts/tracks/atlas: `load.py Tallinn.osm.gz net.pkl` (car ways with lanes / width / surface, turn
  restrictions, base map), `generate.py net.pkl cands.pkl 50` (laps through 3..4 anchor junctions, legal turns only, no street
  piece twice, no yards / living streets / unpaved, the reverse routed on its own; scored for long straights, fast corners,
  technical stretches and chicanes; ~25 min on 2 cores), `export.py net.pkl cands.pkl <dir> 16` (base.json + cands.json for the
  page, a start 250 m before the end of the longest straight, T1..Tn numbered from it). Needs `ROOT=<repo>` and pyproj, shapely.
- A lap Martin picks is then built the normal way (route.py CIRCUITS with the atlas lap's streets as `prefer`, build-tracks,
  dress.py, checks): the atlas is the choice, not the build. Widths in it are guesses from OSM lanes.
- Martin, 11 Dec 2026: laps never cross. generate.py drops a lap that passes a node twice or whose line is not simple (also over or
  under itself on a bridge); export.py picks only laps that stay 25 m or more from every other pick and never come within 35 m of
  the circuits that stay (Linnaring 2006 / 2007, Tondiringid, Kloostrimetsa tee).

## Extra circuits without a map build (Dec 2026)
- Nõmme metsaring, Rannamõisa pankrannik and Linnaring 2006 / 2007 are an overlay (Toompea ring was deleted on 5 Dec 2026):
  src/tracks-data.json, appended in src/poi.js `applyPoi` to the map's own tracks (ids not in the map win nothing: the map's own wins).
- The routed three, from OSM: `python3 scripts/tracks/osm_graph.py Tallinn.osm.gz graph.pkl`, then `python3 scripts/tracks/route.py graph.pkl routes.json`
  (CIRCUITS: via points, optional street pin, `prefer`, `k` penalty, `rvia` when the reverse must take other streets; routing obeys oneway,
  turn restrictions, no U-turns), then `node scripts/tracks/build-tracks.mjs routes.json` snaps every point onto the published road pieces
  in public/city (direction-aware, 18 m, height continuity), resamples at 5 m and puts a gate about every 350 m. It keeps the
  entries it did not build (`by`).
- Linnaring 2006 (Smuuli tee) and Linnaring 2007 (Laagna tee) are laid by hand from Martin's drawings of the street race:
  `python3 scripts/tracks/linnaring.py` (needs public/city only). They replaced the routed "Lasnamäe Linnaring" (id `linnaring`,
  5 Dec 2026: Martin called it rubbish). 2006 runs forward the way the race ran, against today's one-way direction; its reverse is
  the legal way round. 2007 runs between the two paved crossovers of Laagna tee's median, found in the map's own surfaces.
- Gates (Martin, 5 Dec): never in a bend, and one stands ON every U-turn so the turn cannot be cut. `gws` (per gate, 0 = default)
  gives such a gate its own width: modes.js draws it that wide and counts a pass only within width / 2 + 1.5 m of its middle.
  linnaring.py fails when a plain gate stands in a bend of 4 degrees or more.
- Rebuild after a new map version (pieces move): run build-tracks and linnaring.py again; build-tracks prints the points off the
  road, linnaring.py stops when a road or a crossover is gone.
- Leaderboards take any track id, so new circuits need no worker change.

## Laagna tee's rock cutting, circuits dressed as race tracks, flags (5 Dec 2026)
- Laagna tee runs in a channel cut into limestone; the map build knows no such walls, so the shoulder was asphalt climbing a bank
  ("the outer lanes are tilted and run into the wall"). `python3 scripts/cuttings/laagna.py <folder for lidar sheets> [debug.png x0 z0 x1 z1]`
  follows both carriageways through the published map, reads the foot and top of the rock off the 1 m lidar surface model
  cross-section by cross-section (a wall, not a bank: the rise happens within 4 m), keeps walls off every other street (slip
  roads), brings a run's ends down over 24 m, and writes src/cuttings-data.json (per chunk, 12 numbers a segment: the map's `rw`
  8 + shoulder width and rock top at both ends). Run it again after every new map, then dress.py.
- roads.js lays those segments after the chunk's own `rw` (`CUT`, `CUT0`, `SH`): same ground shaping, mask and solid wall as the
  map's retaining walls, drawn as limestone (`TEX.pae`, builder `pae`, own texture coordinates along and up: `Builder.vu`) with
  the concrete shoulder (`verge`) from the rock to under the lanes. Things learnt the hard way: (1) a street up beside the cutting
  has a map wall whose outside band reaches down onto the floor: the cutting's floor cells win (`seedRW` cleared); (2) the base
  map's surfaces and raised pavements run from the floor over the edge: a triangle with corners on both sides of a cutting wall
  is left out (`cutSide`); (3) heights read from the rasters blend between cells, so within 2.2 m of the foot the floor height
  comes from the wall segment (`cutY`); (4) stairs down to a bus stop are in the street raster half way up: within the shoulder
  they count as floor. Still rough: the Smuuli tee interchange (x 5100..5500) and bus stop pockets.
- Circuits are finished better than the city round them (Martin): `python3 scripts/tracks/dress.py` plans from a lap line in
  tracks-data.json where the asphalt ends on both sides and lays kerbs (inside of every corner, turn-in and exit), tyre walls
  and catch fences outside, boards, braking boards, marshal posts at the gates, the start gantry, line and grid, flags, and per
  site (`SITES`, read off the orthophoto) the paddock, transporters and a grandstand -> src/raceway-data.json, built by
  src/raceway.js in pieces of 220 m. Nothing ever stands on a carriageway (`free()`; the script fails when a gantry leg would):
  everything stays up in free roam and the streets stay open. A new circuit: add it to SITES (side, metres along the lap from
  the start, metres beyond the edge) and look at the plan over the photo before shipping. A paddock is optional, the kerbs are not.
- A corner the automatic pass gets wrong is dressed by hand: `hand` in a site's SITES entry (dress.py `handCorner`): `clear` (x, z, r:
  auto kerbs, tyres and fences there are dropped), `island` (kerb along a median island's edge), `apex` (two straight edges joined
  round a tip), `line` (one straight kerb along an edge). First use: Linnaring 2006, Narva mnt / Smuuli tee (Martin, 6 Dec 2026,
  drew the racing line: turn-in at the island's end, apex round the grass triangle, straight exit kerb, no tyres in Smuuli's mouth).
- Real circuit rules as best practice, not law (Martin, 10 Dec 2026; project docs `claude/parisrajad-fia-reeglid.md`,
  `claude/radade-fia-audit-2026-12-10.md`): `python3 scripts/tracks/fia-audit.py [id ...]` measures every circuit against FIA's
  numbers (corner >= 45 deg at R < 300 m, start >= 250 m before T1, straights, kerbs, braking boards, marshal posts <= 500 m,
  boards >= 3 m off the asphalt). It is a guide: a circuit where a real race ran keeps its start (`HIST`: Kloostrimetsa is the
  historic ring, the Linnaring layouts are Martin's drawings). Advertising boards stand only along a paddock (3.2 m out, the
  paddock's side; none without tents, none on a forest stage); the kart track at Tabasalu keeps its own boards.
- Every circuit is dressed (10 Dec 2026; since 11 Dec only Kloostrimetsa, the Linnaring layouts and Tondiringid are left). dress.py also: keeps
  everything out of houses (scripts/tracks/buildings.py: 1 m footprints read off the map's own building meshes, pk_c),
  adds marshal posts where two stand over 480 m apart, gives FIA corners (45 deg, R < 300 m) the 14-degree pass misses
  braking boards and an apex kerb, lays the rubber every 4 m on laps over 3 km (raceway-data.json is in the bundle),
  and takes `ONLY=id,id` (DEBUG=1 prints the corners). Nõmme's start went back 160 m (build-tracks.mjs `BACK`: the first
  corner at least 250 m after the line). drive-view.py reads the map's own laps from public/city/game.json too.
- Kerbs stand on the carriageway's own edge (`KE` in dress.py: car ways and the base map's street / carriageway surfaces, types
  3 and 4), never on or behind the pavement, and their band (0.4 m in .. 1.3 m out) is kept clear of the map's posts (`p` in the
  chunks: lamps, signal poles, signs): Martin, 10 Dec 2026, Sõpruse pst / Koskla. `ED` (over pavements and yards) still places
  tyres, fences, boards and posts. A last pass in dress.py tests every kerb block (also hand corners and island rings) the same
  way and drops what fails; `python3 scripts/tracks/kerb-check.py [site ...]` checks the published data (must print all zeros).
- Kerb heights (Martin, 10 Dec 2026: kerbs lay under the asphalt, the car went through them): raceway.js lays every block on
  the street as the game draws it (`ground()` = world.ground without the kerbs), not on the lap's y (the raster under the
  asphalt): lip 1.2 cm over the asphalt, a flat top 8.5 cm proud, a drop into the verge. The same blocks are in a 2 m grid
  (`kerbBlock`, `kerbY`) and the raceway's world.ground hook lifts the wheels onto them (only within 0.3 m of the surface).
- No catch fences any more (Martin, 10 Dec 2026): their mesh did not read, only rows of bare dark posts did, some on the road.
  dress.py lays none, raceway-data.json has `fences: []` (raceway.js still draws them if a site ever has some).
- Paddock cars are light parked copies (`npm run cars:lod -- celica gryaris fiesta delta pikes`, in LOD_CARS; they load only there).
- src/flags.js: one waving-cloth mesh per site from an atlas. Codes: ee, tln, harku (white over blue, the parish arms on the
  white), lv, lt, fi, se, dk, no, pl, t0..t9. The ten racing teams (`TEAMS`: names, colours, marks) are invented for the game:
  Martin asked for car makers' racing flags, those logos are not drawn here; boards, tents and transporters use the same teams.
  Lasnamäe flies Estonia and Tallinn; Tabasalu (in Harku vald) flies Harku, never Tallinn, then the Baltic and Nordic neighbours
  and Poland, then the teams (tabasalu.js `buildFlagRow`).
- Pictures: `WAIT=40000 python3 scripts/bridges/view.py ...` gives scenery that builds near the car time to appear.

## Circuits, second pass: what was broken and the rules that came out of it (5 Dec 2026, evening)
- Martin drove the first version and called it broken: heaps coming out of the canal wall, patchy overlapping kerbs, a see-through
  seam between the asphalt and the median, boards that stopped the car. Drive every circuit yourself before it ships:
  `python3 scripts/tracks/drive-view.py <track id | tabasalu> PREFIX [step m] [from m] [to m]` (vite on :5173) puts the chase camera
  on the lap line and writes 3 x 2 contact sheets (env CAM="back,up,side", REV=1, WAIT first frame ms, NEXT later frames, 9000).
  A frame taken under about 8 s after a teleport shows ground the streets have not shaped or masked yet (it looks like asphalt
  ramps out of the walls): that is the tool, not the game. Editing any source file reloads the dev page and kills a running drive.
- Asphalt heaps at x = 3250 in the cutting: a surface corner exactly on a chunk's edge was asked of the neighbouring chunk, which
  was not built yet, and got the raw terrain (3 m over the floor). roads.js `at()` now gives such a point to the bordering chunk
  whose ground shaping is done (`c.shaped`). When something stands up in a line at a multiple of 250 m, look there first.
  To find what a stray piece is: view.py prints console lines that start with `VIEW ` (use it from `PRE`), and
  `PRE="g.roads.group.visible=false"` tells the streets from the scenery.
- The cutting: a run of rock ends at full height with a buttress across the shoulder (`cutEnds`; laagna.py no longer tapers the
  ends). The floor is the concrete shoulder plus an asphalt underlay under the whole carriageway to 0.9 m beyond its far edge,
  turned 1.2 m down into the median: the ground is cut away by whole 1 m cells under a carriageway in a cutting, and between
  the asphalt and the first lawn cell one looked through the world. Footpaths (kind 4 and up) and pavement kerbs stop at the rock.
- Laagna's median (10 Dec 2026, clash robot): the picture's ground (`c.vadj`) took no seeds from the cutting's floor, so the
  rock tops heaped the median 1.5..4 m up and the base map's carriageway edges climbed it as grey shards (physics was flat).
  roads.js: a cell beyond a cutting carriageway with the other carriageway within 25 m at floor level is a median cell, seeded
  at the floor (`seedP` 2: used by both spreads, 1 only by the physics one). Laagna lane clash finds 64 -> 8 at x 2650..3200.
- (14 Dec 2026, Kaardipatrull mxnitgnv / mxnitrn5) A gap in the rock where a building stands in the wall line: laagna.py
  cut the wall at the driveways at x 5920 and 5971 (other roads at the floor) and dropped the 18 m between them (runs under
  60 m go), so x 5919..5973 (south side) had no wall and the 5 m terrain and the base map's yard surfaces climbed from the floor
  to the top as green and grey wedges. `python3 scripts/cuttings/facades.py <lidar sheet folder>` (run after laagna.py; reads the
  sheets with PIL) bridges two run ends on one line 5..90 m apart where the lidar rises 3 m+ behind the line along 60 %+ of it
  and no road leaves the floor through the gap (a kind 1 / 2 way, or one more than 1.5 m off the floor): the rock goes 4 m
  behind the measured foot, inside the building, so the facade meets the floor. Two gaps on the map: x 5919..5973 and an 8 m
  one at 3339..3347. The slip road gaps stay open.
- (15 Dec 2026, Kaardipatrull mxmeudja, Smuuli tee north side) A run of rock that stops short of a walls.js face on its own
  line: laagna.py cut the run where the deceleration lane 333 leaves the carriageway (x 5027), and find-walls leaves the
  cutting out, so its limestone face ended at 5011.5: 16 m of grey wedges (terrain and base map surfaces climbing) and a
  buttress across the shoulder between them. facades.py now also joins a cutting run end to a free walls.js end 3..30 m
  along the run's line (3 m sideways, same way round, lidar risen 3 m+ along 60 %, no road crossing the gap) with one
  straight rock segment; roads.js `cutEnds` counts a walls.js end that coincides with a cutting end, so no buttress stands
  at the joint. Six joins on the map (5011, 5268, 5280, 5750, 5752, 6011..6027), all ~16 m. Checked: pictures from the mark's
  camera and at the joins before / after (wedges and buttresses gone at 5011 and 5268; at 5296,-371 in the Smuuli
  interchange a smaller wedge stays at the joint and two walls.js segments there lose their step), walls/check.py 0 steps,
  0 solid, npm test. Left: the walls.js face west of 5011 is drawn lower than the rock (its ground behind is the smoothed
  terrain; lidar top ~40 m).
- Kerbs (dress.py): one need flag per metre and side, joined into runs, eased, resampled at exactly 1 m with an even number
  of blocks; never per corner (two corners' kerbs overlapped). raceway.js draws one profile (`PROF`) along the run.
- Knock-down scenery: src/knock.js. Boards, braking boards, marshal huts and flag poles are built into a `Batch` with an `item`;
  their posts in `treesNear` are `solid: false` with `fell()`, and fallen items are left out of `treesNear`. `tickKnock( dt )`
  runs every frame (main.js). Grandstands, tents, lorries, tyre walls and the gantry stay solid. Tabasalu's boards the same.
  Check: `PRE` calling `p.fell( 1, 0 )` on `window.__tr.raceway.cells` posts, then `window.__tr.tickKnock( 1 )`.
- Racing line: src/racingline.js. dress.py plans it (`rubber`: [ x, z, y, strength ] every 2 m, the lap line smoothed and kept
  1.7 m inside the edges, darker in braking zones and corners); `rubberStrip` draws two soft tyre bands with an alpha texture.
  Keep it faint (strength under 0.5): at full strength it read as a tar stripe. The kart track plans its own (`planLine`).
- The kart track tells the streets where it is (`roads.bare = tabasalu.site`): the map's raised pavements were drawn across it.

## Tondiringid (second layout, 9 Dec 2026; the first one of 6 Dec is gone)
- Martin drew it over the map: Tondi tänav only, out and back. `python3 scripts/tracks/tondiringid.py` (needs public/city) -> id
  `tondiringid2` (new id: the first layout ran through the Selver car park and the Neste, its times stay under `tondiringid`, unlisted).
  Start between the Pöialpoisi and Kajaka roundabouts on the north-east-bound half, over Kajaka, all the way round the Linnu tee
  roundabout, back down Tondi, all the way round the Tondi roundabout by Selver, up again. 1.72 km.
- Where Tondi is one carriageway the lap keeps to its own half (`keepRight`: a quarter of the width right of the middle, from the
  two-way pieces under it). Every roundabout is an anticlockwise arc round its fitted centre (`arcs()`). Gates as drawn: the line,
  Rivi, Tuve (each on both passes), and ON each U-turn on the ring's far side (`gws` 13 / 11). Gates are matched in order (`seq`).
- "Reverse" (`r`): backwards the loop is against traffic on every metre, so `r` is the same legal loop started from the line's
  other half. check-tracks: 0 m wrong way both.
- dress.py SITES `tondiringid2`: two grandstands right of the line (7 m beyond the asphalt, facing the track), tape in front of
  them and along the paddock (`tapes`: (from, to, metres beyond the edge) on the site's side, posts every 4 m), the paddock where the
  first layout had it (sand field beside Tondi between the Tondi and Pöialpoisi roundabouts), `rings` (kerb round every island,
  tyres on it), `loop`: nothing (tyres, fences, tape, boards, flags, posts) may stand between the lap's two passes (medians,
  splitter islands are track), `hand` clear at the house south-east of the Linnu tee roundabout (a tyre wall ran into it:
  dress.py does not know buildings; check against OSM buildings when a new site sits among houses).
- Driven with drive-view.py (60 m frames) and a solids / ground-step pass along both: 0 solids within 1.2 m, worst step 11 cm.

## Forest stage, road barriers, trees, engine synth (6 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/street-furniture.md, .claude/rules/look.md, .claude/rules/audio.md. -->
- Kloostrimetsa ring (since 24 Dec 2026 `kloostrimetsa4` in tracks-data.json, see the last section; before `kloostrimetsa3`, the map's own) is dressed as a
  forest stage (SITES `style: 'forest'`): no kerbs, tyre walls or catch fences; galvanised W-beam (`rails`, solid posts every metre)
  on the outside of corners over 30 deg, red / white curve chevrons (`chev`, knock-down) over 35 deg, braking boards before corners
  over 45 deg, plastic tape on thin red / white posts along both verges 2.4 m beyond the asphalt (`tape`; each post is its own knock
  item and its tape span falls with it), foam pads (red / white, 2 m) round every map tree within 7.5 m of the racing line
  (raceway.js `treePads`, from world.treesNear at build time). Ads only within 160 m of the start, no gantry (legs would stand on
  a street). raceway.js cuts long runs (tape, rails) into its 220 m pieces.

## Tyre walls and the kart track's way in (9 Dec 2026)
- Martin: the point of a tyre wall is that you drive through it and the tyres fly apart. src/tyrescatter.js: every stack (raceway
  sites, Tabasalu) is a soft post (`stackPost`) with collision height `TYRE_H` 1.3 m (the body spheres sit 0.62 m up and
  vehicle.collide skips a post whose top is under them: at 0.6 m the car passed through as if nothing stood there). Under ~10 km/h
  it is a wall; faster the stack's instance is hidden and its 3 (or 5) tyres are thrown into one shared InstancedMesh (384 loose
  tyres, the oldest reused), fly, tumble, bounce on world.ground and settle lying flat for the session. Only moving tyres are
  stepped; nothing is uploaded on frames where none moves. The car loses 3.5 % of its speed per stack. world.fellTree passes
  the car's speed to `fell( dx, dz, speed )`. `node scripts/scatter-test.mjs` throws three stacks at 90 km/h on flat ground.
- **13 Dec 2026 (Martin: "at Tabasalu the tyres were a stone wall; every tyre wall must be one you drive through"):** a stack is
  never a wall any more. The knock rule above asked each body sphere for ~10 km/h straight at the stack. Stacks stand 0.7 m
  apart, so a car going in knocked the one ahead and met its neighbours from the side; those stayed up and wedged it, and a car
  that had stopped beside a wall could not push through at all (measured at Tabasalu in the real game: standing start 0 of 6
  through, 6 km/h 4 of 6, 20 km/h 5 of 6). vehicle.collide now has its own branch for `tr.tyres`: any stack a car moving faster
  than 0.3 m/s touches flies, whatever the angle, and a stack is never resolved as a post. Speed taken per stack: `loss` (3.5 %)
  head on, a quarter of it when brushing along the wall. This is one rule for every stack in the game (raceway sites: both
  Linnaringid, Tondiringid, the stunt park's site; Tabasalu), so a new tyre wall only has to be a `stackPost`. Never give tyres
  a solid post. `node scripts/tyrewall-test.mjs` (part of `npm test`) drives a wall at six speeds and angles.
  Not tyres: the dark collar round the stunt park's concrete drift pillars is part of the pillar and stays solid.
- tabasalu.js `buildTyres` leaves a gap where the two paddock aprons (PAVED[ 1 ], PAVED[ 2 ]) meet the track.

## Cutting walls read off tree crowns (map health scan, 17 Dec 2026)
- Finds 2900,196 and 2963,160 (box 5_0, a park car park 11 m and paving 9.6 m over the lidar, Laagna tee's west end): laagna.py reads
  the rock top off the 1 m DSM, which carries the trees. West of x ~3035 the north carriageway runs on a bank 5..7 m over a wooded
  park, and the crowns along the bank's edge (30..37 m) read as a rock face: roads.js laid a limestone wall and shaped the ground
  behind it to the "rock top", an 11 m plateau over the park with the kindergarten half buried.
- `python3 scripts/cuttings/tree-walls.py x0 z0 x1 z1 [WRITE=1]`: a segment whose rock top stands more than 4 m over the map's own
  5 m terrain (h_*.bin, bare ground) 8..12 m out on either side is clamped to that ground + 0.5 m, and dropped when left under 1 m
  over its floor. Run on 2600,100 .. 3100,450: 29 segments, 24 dropped (x 2700..3018), the run's ends tapered. Run it after
  laagna.py (the better fix is the same test inside laagna.py, or reading the 1 m DTM there instead of the DSM).
- Map-wide the test also flags single segments at 4246,-132 and 5855,-480 (find 5851,-488, a footway on the "cliff top" over a real
  ramp) and the shallow east end (x 6476..6827, tops 2.3..3.3 m over the ground): not changed, look at each with the photo first.
- Lock: 5_0 bad 243 -> 62, 6_0 609 -> 609; walls/check.py 2908,258 17 -> 7 steps (solid 16 -> 16); pictures before / after; npm test.

## Cutting walls in front of a bus stop pocket (map health scan, 17 Dec 2026, evening)
- Find 5851,-488 (box 11_-1, a footway 5.7 m over the lidar, Laagna tee's north side): at the bus stop pocket (x 5811..5891) the real
  rock stands 14..25 m beyond the carriageway's edge, but laagna.py looks for the foot only up to ~11 m out and took the shelter,
  the stairs and the hedge (1.5 m+ on the floor) for it, so the wall ran through the pocket and the footway, the shelter (half in
  the rock) and the grass lay on the "cliff top".
- `python3 scripts/cuttings/recessed.py <lidar sheet folder> x0 z0 x1 z1 [WRITE=1]` (after laagna.py, facades.py, tree-walls.py): an
  end with a third of the lidar 1..3 m behind it (4 m either way along) within 1.2 m of the floor has no rock there; it moves back
  to the first 3.5 m run within 30 m standing over the floor by 60 % of the rock's height (2 m+ moves only; the shoulder grows by
  as much); an end left standing between two moved ends moves with them. Run on 5780,-520 .. 5960,-440: 4 ends, 7..12.5 m.
- Map-wide (dry run, 2600,-1000 .. 7100,1000) it flags 44 ends, among them the facades.py gaps at 5919 / 5973 (rock deliberately
  inside a building) and the Smuuli interchange: not written, look at each with the photo first.
- roads.js: at a convex joint of two rock segments (the rock turns 10 deg+ away from the floor, `joint`) the inside band goes on
  6 m past the end, over cells no wall's outside holds and no street off the floor's level: the ground there stood up through
  the asphalt in 1 m steps. (Without the street test a drive climbing out of the cutting at 5970,-428 got a 0.25 m step.)
- Lock: 11_-1 1004 -> 831, the other ten Laagna boxes none rose; walls/check.py 5851,-488 18 -> 18 (same steps), 2908,258 7,
  5296,-371 40, 6500,-500 40 unchanged; pictures before / after (shelter on the floor, the wall at the pocket's back); npm test.

## Cutting walls with a slip road behind them (18 Dec 2026, morning)
- walls/check.py showed steps of 1.6..2.3 m ON Laagna tee's slip roads at Smuuli (ways 13157, 444, 448), seen in the game as grey shards across the lane. laagna.py reads a wall's
  top off the rock up to 20 m behind it; where a slip road climbs out between the wall and the rock, the ground behind the wall is the slip road's verge. roads.js raised all
  of it to the rock's top, the road ran in a slot, and the base map's asphalt laid over that ground (which the car drives on) stood over the lane.
- `python3 scripts/cuttings/ramp-walls.py [WRITE=1]` (after laagna, facades, tree-walls, recessed): an end's top comes down to the lowest car way 0.5..15 m behind it.
  33 segments along the whole cutting; most ends are now within 0.5 m of the lidar behind the wall (5336,-430: lidar 35.1, was 39.0, is 35.1).
- Lock: walls/check.py 5553,-440 43 -> 3 steps; 2930,270 7; boxes 11_-1 671 -> 463, 12_-1 345 -> 247, 10_-1 640 -> 558, 12_-2 312 -> 244, 9_-1 25 -> 0, none of ten rose; pictures; npm test.
- Open: the short wall that closes a cutting's end still stands across the grass beside these slip roads.

## The ground between a cutting's rock and a higher street behind it (map health find 6400,-441, 18 Dec 2026, midday)
- Slip road 11073 (steps up to 0.5 m on the lane, grey and pale shards across it): the "rock top" beside it, 42.5 m, was birch crowns; the ground is a 1 : 4 wooded bank
  (36.3 -> 39.2 m, model and photo). tree-walls.py has a `BANK` list for such places (photo + bare ground looked at): 14 segments out, x 6325..6508, the end tapered.
  OVER=0.8 lists walls that stand less than 4 m over the bare ground; look at the photo before adding one.
- The opposite fault along the whole canal (42 wall ends): roads.js laid the ground level at the rock's top up to 26 m back, also where the street behind it runs 1..3 m
  higher: the street stood on a dam, its pavements and junction corners sunk beside it. Now the outside band of a cutting wall climbs from the rock's edge to the first
  street behind it (0.3..4 m higher) and stops 4 m past that street. ramp-walls.py stays the answer for a street LOWER than the rock's top.
- Lock: 13 boxes 4 658 -> 3 701 m2, none rose (12_-1 247 -> 0, 10_-1 558 -> 398, 6_0 537 -> 347); walls/check.py at 9 places: 13 steps gone, none new; pictures; npm test.
- tree-walls.py did not start since the terrain change of this morning (a decorator had landed on the wrong line); fixed.

## Õismäe kardirada (19 Dec 2026)
- The real outdoor kart track at Paldiski mnt 229a, 1:1 (Martin: real shape, own cars, the same race mode as the other circuits, four wheels off = the lap
  does not count). Id `oismae-kart`; it has nothing to do with the street lap `oismae` he removed on 11 Dec. Anticlockwise; forward and reverse.
- `python3 scripts/tracks/oismae-kart.py [overlay.jpg]` -> src/oismae-kart-data.json. Both asphalt edges are the city base map's polygon (tar_maakate layer 47), east of the
  hairpin the photo's rows of tyres. Middle line = as far from one edge as from the other; 698 m (the sports register says 730), 7.1..11.4 m wide. The racing line is the
  least-curvature line inside the edges, and **kerbs lie only where that line touches an edge** (outside at turn-in and exit, inside at the apex). Use this for the next purpose-built track.
- src/oismae-kart.js extends Tabasalu. Every "where on the track" question goes through `lane( x, z )` (0.5 m raster, made on first use near the site): metre of the lap, side, metres past the edge.
  Kerbs are 1 m wide outside the edge, 6 cm at an apex and 4 cm at an exit, and the wheels feel them (`kerbH`).
- modes.js: `T.off( vehicle )` (track limits: `r.bad`, no time, record or XP, the next lap starts clean) and `T.back` (start so many metres back ALONG the lap: a bend lies right behind the line).
- OSM has the rows of tyres as guard rails (streetkit.json) and fence panels: `raceway.noRail` and `roads.clearAt` leave them out within 8 m of the asphalt. No manhole covers on a hidden way.
- Check: `python3 scripts/tracks/kart-drive.py [car ...]` drives laps with the real physics and race mode: clean laps both ways must count, a cut lap must not. 19 Dec: 48.5 s (22B), 49.2 s (M3) by the autopilot.
  Draw cost on tier 0: at most 19 draws, 78 k triangles. Not built: the pits' own furniture, paddock, boards (none without a paddock).

## LaitseRallyPark: the ring and the twin track; src/kart-track.js (19 Dec 2026)
- Martin: build Laitse out very well, with two tracks, "the big ring" and the rallycross track. Ids `laitse-ring` (the competition kart track south of the
  pits, the loop OSM draws: 1.05 km; the park's longest layout is 1 364 m, which OSM does not have as one way) and `laitse-rx` (the twin track north of
  the pits, both lanes once: 2.35 km, under the viaduct and then over it; the park: 2 300 m, 1 170 m asphalt and 1 130 m gravel and milled asphalt).
- **src/kart-track.js** is Õismäe's class made general: `kartTrack( D, O )` returns the class for one data file. src/oismae-kart.js and src/laitse.js are a few
  lines each; main.js keeps them in `KARTS`. A new purpose-built track = a data script + one `kartTrack` call + its id in poi.js `special`.
- `python3 scripts/tracks/laitse.py [overlay.jpg]` (5 min; needs public/city for the terrain under the viaduct). Middle lines are OSM's ways. There is no base
  map polygon and no 10 cm photo out here: the edges are read off the 25 cm orthophoto tiles (TMS level 14), out along the normal until the grass begins
  (saturation over 88; asphalt and gravel stay under 85 in that photo). Surface per metre (`sf`): grey / white is asphalt, yellowish and brown gravel
  (saturation over 40): 663 m of gravel found, the park says 1 130 m with the milled asphalt. Kerbs only on asphalt, never on the viaduct.
- What the data may carry beyond Õismäe's: `sf` (gravel has its own ribbon material, no white edge lines, surface 3 under the tyres), and for a lap that
  crosses itself: `up` (the deck leg, 40 m either side of the crossing: it gets its own raster so the two legs never answer for each other), `yo` (metre,
  height off the 1 m surface model, weight against the game's terrain; both legs), `bridge` (the open span, the metre under it, the clearance 4.6 m).
  `lane( x, z, yRef )` gives the deck unless yRef lies 1.6 m or more under it; world.ground passes the wheel's height, so a car under the viaduct stays there.
- The 5 m terrain smears the embankment into the road under the deck: laitse.py lowers 61 terrain nodes there through public/terrain-crisp.json (its own
  nodes are remembered in .cache/laitse/crisp-own.json and taken out again on the next run). kart-track.js `buildBridge` draws the slab, the parapets and
  concrete faces down to the ground on the ramps.
- **The map draws the park's raceway ways as streets too**, and for the viaduct it sinks its road under the deck by 2.5 m and lifts the one over it.
  `O.level` (both Laitse tracks): roads.js asks `roads.level( x, z )` when it spreads a chunk's ground correction and leaves the ground alone on the
  track and 4 m round it (eased out to 12 m); `barrier()` gives nothing there either. Without it the lap had a 16 % ramp at each end of the height window.
- The deck leg takes its height off the surface model 75 m either side of the crossing (`KU`: both ramps stand on an embankment the 5 m terrain smears),
  the road below 40 m. Between two metres the data's height runs straight (kart-track.js `yOf`): per metre the deck was a staircase, 6 g under a wheel.
  The deck is as wide as the embankment's top in the surface model (12 m), the racing line keeps 2.4 m off its edge, and the parapets on the span are
  posts a car cannot pass (one a metre, at the deck's level only).
- A twin track's legs run side by side: the start gantry's legs step out until they stand on no leg's asphalt (the start straight is both lanes, so the
  gantry spans both; a leg stood in the second lane), and no cone of one leg stays on another's asphalt.
- roads.js `bare`: a ground triangle goes when its middle, a corner or the middle of a side is on the track (a lawn lay over half the road under the deck).
- kart-drive.py follows the lap by the metre it was at, not the nearest point: a lap that crosses itself sent the test driver onto the other leg.
  19 Dec 2026, rally car: ring 1:00.9 (jump 0.4 g), twin track 2:01.4. Left on the twin track: 4..8 g once a lap at metre 2121, where the test
  driver cuts over the end of a kerb (the kerb's outer edge stands 19 cm over the grass, as at Õismäe).
- Flags: Estonia and the teams (no Saue vald flag in flags.js; never Tallinn's). Not built: the pits' furniture, the stand's crowd, boards, the hobby kart track
  as a lap, the park's other layouts (rallycross format 1 160 m, drift, kart), the parapets as something that stops a car.
- Check: `TRACK=laitse-ring python3 scripts/tracks/kart-drive.py` and `TRACK=laitse-rx ...` (vite on :5173).

## Jaanimäe rallirada: the 2007 gravel track with its own ground (20 Dec 2026)
- Martin: build the rally track at Rahula (Saku vald) as on the 2007 photo, clockwise, with the paddock and the ways in, under Ringrajad, no separate circuit. Id `jaanimae`,
  2 032 m (the regulations of 2006 / 2007 say 1 900 m, 100 % gravel), 26 corners, 27 gates. src/jaanimae.js, src/jaanimae-data.json, scripts/tracks/jaanimae.py [overlay.jpg].
- **A place as it was in another year**: Maa-amet's WMS `ajalooline` has the orthophotos by year (here `of2007Harju`; also of2007aero, of2009aero, of2013aero), and the lidar
  of old flights comes by sheet: `andmetyyp=lidar_laz_tava`, `f=572532_2009_tava.laz` (2009, 2013). Ground points of both, put on the game's level over untouched fields.
- **Ground of its own** (src/site-ground.js): a 2 m height grid from the data file in the world's ground material, the world's ground masked under it. `O.site` of kartTrack: the edge of
  the track eases into it over 1.2 m, a strip along both edges draws exactly that. The rim's two outer nodes are the world's own heights, the overlap is two cells and has a skirt
  (without it the sky showed through at a low angle). `D.y` / `D.sl`: the lap's own height and cross fall per metre. The land stays in the scene when the rest is hidden: the hole is there.
- Today's terrain has heaps of soil (to 3.6 m) where the paddock was: the old ground is in public/terrain-crisp.json too. The nodes this script wrote are listed in
  scripts/tracks/jaanimae-crisp.json, so a rerun takes them out first. After `crisp.py build` run jaanimae.py again (and laitse.py).
- world.js `sitePaves` (a place changes a chunk's ground classes before they are drawn: mown field instead of ploughed) and `ownTrees` (trees of a place that clears the map's own).
- Guessed, not known: the start line (the straight by the way in), where the tents stood (the trodden field beside the way in), tyre stacks on the inside of corners, the bus and the cabin.
  From sources: the shape, width and heights, two rows of tyres, the old building, the ways, the 30 km/h limit, the mats under the cars, the notice board by the judges' bus.
- `TRACK=jaanimae python3 scripts/tracks/kart-drive.py`: rally car 1:58.2 forward, 2:02.2 reverse, no crash. It now says where a car got stuck (the bus first stood on the line).

## Vasalemma rallikrossirada: round two quarry lakes, outside the old play area (20 Dec 2026)
- Martin: enlarge the play area so one can drive to Vasalemma, build its rallycross track, put it among the races. Id `vasalemma`, 1 409 m (the plan and the sports register say
  1 380 m), anticlockwise, 676 m asphalt, the rest gravel, 10..13.6 m wide, 10 corners, 16 gates. src/vasalemma.js, src/vasalemma-data.json, scripts/tracks/vasalemma.py [overlay.jpg].
- **The layout is an official one**: Lisa 1 of the championship round of 7 Aug 2021 (https://uus.rally.ee/documents/rk20210807_vasalemma.pdf): start on the causeway between the lakes, which
  stretch is asphalt and which gravel, two jumps, the joker at post 2, seven posts, the service park. Look for such a plan before tracing a track off OSM: OSM's way gives no start.
- Today the causeway and two bends are under water. The line is traced on the 2016 orthophoto (WMS `ajalooline`, of2016aero, a dry year), the heights are the lidar of 2009, 2016, 2020 and
  2024, each flight without what lies under its own year's water level (`WET`). The lakes stand at 21.7 m (scripts/city-add/build.py), the track nowhere under 22.15 m.
- Own ground as at Jaanimäe (src/site-ground.js), but only a band along the track; the lakes' beds and banks go through public/terrain-crisp.json (nodes in scripts/tracks/vasalemma-crisp.json).
- `X.rock` + world.sitePaves: class 14 (limestone dust) where the photo is pale; the map has lawn round the whole quarry.
- The map's own raceway ways lay over the new ribbon as brown patches where they leave it (`covers` hides only a way that lies wholly on the track): build.py cuts them back to its edge. The
  west height profile of the cut way went out of src/way-levels.json (invariants.mjs fails otherwise; a new bare-ways.py run makes it right too).
- The joker is a gravel lane beside the lap (`off()` lets it count); nothing forces a driver through it. No gate lies beside it.
- Guessed: the jumps' shape (0.6 m, no flight has them), where exactly tents, cabin, tower and posts stand.
- **Tyre walls are the real track's** (Martin marked them on the game's big map, 20 Dec 2026): `MARKS` in vasalemma.py are his strokes in map metres
  (the screenshot fitted to the middle line, 0.4 px), each snapped to the track's edge on its side over the stretch it covers; `HINT` keeps the stroke between
  the tight hairpin and the leg beside it on the hairpin. His second pass (yellow) added six more. Red and white; every other row has black tyres among them (`tyreRows` + `D.tp`, src/kart-track.js). Two parallel black lines in test pictures are the teleported car's skid marks.
- `TRACK=vasalemma python3 scripts/tracks/kart-drive.py rally`: 1:06.8 forward, 1:10.7 reverse (flying / standing), no crash, 1.3 s in the air over the jumps in two laps; through the joker 10 s a lap slower.

## Real teams in the paddock: Team-O Racing, EST1 Racing, Stickit (20 Dec 2026, night)
- Martin: add Team-O Racing (team-o.racing), EST1 Racing (est1racing.com) and Stickit (stickit.ee) as teams, next to the invented
  ones, with their trucks. They are `TEAMS` t10..t12 in src/flags.js (`mark: 'logo'`), drawn from their own logo files packed in
  public/ads/team-logos.png (src/team-logos.js: rects, `drawLogo`, `whenLogos`). Canvases that show a team (the flag atlas, the
  raceway's `teams` strips via `teamStrip`) draw at once and again when the sprite has loaded.
- dress.py `TEAMS = 13`: tents and paddock flags cycle through all 13; the transporters take the real teams first (`( 10 + q ) % 13`),
  and so do the stuntpark's two (scripts/stuntpark/plan.py). raceway-data.json and stuntpark-data.json were patched to the same
  numbers by hand (no rebuild needed).
- Vasalemma, Jaanimäe, Tabasalu and Laitse keep their own team lists and numbers.

## The transporters: MAN tractor units with box semi-trailers (21 Dec 2026)
- Martin: the box lorries in the paddocks become real European rigs. The tractor is DevPoly3D's MAN TGX (CC BY, CREDITS.md),
  built by scripts/models/build-trucks.mjs from scripts/models/raw/tr_man_tgx.glb (Martin's "3D Objects" folder) into
  public/models/truck_man.glb, 470 KB: node `tractor` (nose +x, rear axle at 0, real size, the cab's material `paint`) and node `axle`
  (its rear axle, for the trailer). Untextured parts lose their normals and uvs before thinning (split seams kept the simplifier
  out: 37 k triangles stayed 34 k), hubs and rims become plain colours; 17 k triangles for the tractor and one axle.
- Other Sketchfab picks looked at (claude/paddocki-veokid-sketchfab.md): the Volvo FH race truck is a Brazilian Formula Truck full of
  real sponsors' stickers, the Scania R has no wheels and no textures, Artbor's trailer is an open tipper, Jackobsoonly's a 6.7 m
  box. So the semi-trailer is drawn in raceway.js: a box van 8..13.6 m long, cut to its room in the row (`rig( gap )`, the gap
  along the heading to the next transporter, computed when the data is cut into pieces, `v[ 4 ]`), landing legs, side guards,
  mudguards, two or three axles from the model, the team's livery on both sides (`M.sides`, flags.js `teamSide`, 1280 x 256 a team).
- trucks( c ) puts the tractors and the trailer wheels in after the piece is built, one mesh a material (the paint one a team),
  in a THREE.LOD that swaps to the drawn far rig (`c.lorryLo`: cab box, wheel blocks) past 120 m. If the model fails the far rig stays.
- Cost, measured at Linnaring 2007's paddock (three rigs, camera 14 m off): +16 draw calls, +52 k triangles over the far rig
  (415 k against 363 k). Only within 120 m of a paddock; the perf gate's three places have none.
- Which real team stands where: dress.py `lteams` a circuit (by the order the places are found), stuntpark two; each real team at
  three paddocks.

## Hipodroomi Speedway (23 Dec 2026; Martin: "Hipodroomi peale ehita Hipodroomi Speedway")
- An invented track on a real place: 1 000 m, 14 m wide, straights 236 m, bends R 84 banked 8 deg (1.97 m), anticlockwise. The south bend is the trotting track's own; the real north half is a building site by now, the map has a field.
- scripts/tracks/speedway.py -> src/speedway-data.json; class src/speedway.js on kart-track.js (id `speedway`), its infield lawn and grass surface there; wall, fence, banks' backs, stand and pylon = landmark `speedway` (town2.py).
  One 16 m gap in the wall (metres 80..96, town2.py `GAP`), by the grandstand's south end: speedway.js `WAY` lays 9 m of asphalt to it from the street, an arch stands over it. Shut towards the trolley park (Martin, 23 Dec 2026). `sl` = crossfall per metre to the left, so a bank to the left bend is negative.
- Checked: `TRACK=speedway python3 scripts/tracks/kart-drive.py rally`: two laps and one in reverse count (40.2 s flying, driver capped at 108 km/h), nothing hit.

## Kloostrimetsa ring as it was raced; gates as wide as their carriageway (24 Dec 2026)
- Martin: the race crossed Pirita sild on the left half, against today's traffic. The map's lap (`kloostrimetsa3`, still in game.json, dropped in
  poi.js `DROP_TRACKS`) went by the traffic rules over the seaward half and round the median at Rummu tee: 6 262 m. The real one was 6 026 m (1965..2006,
  anticlockwise); `scripts/tracks/kloostrimetsa.py` takes the landward carriageway from the map's own reverse lap: 5 988 m, `kloostrimetsa4`, 26 gates.
  724 m against the one-way on purpose (exception to the rule at the top, like Linnaring 2006). The reverse lap uses the same half and is legal. New id
  because the lap changed: old times stay under `kloostrimetsa3`, unlisted.
- A gate without `gws` counts a pass up to 22 m from its middle: the other half of a dual carriageway passed too. `scripts/tracks/gate-widths.mjs`
  measures the carriageway at every such gate of the street circuits (Kloostrimetsa, Linnaring 2006 / 2007, Tondiringid) and fails when a neighbouring
  carriageway's middle is within reach. Measured widths end in .1, hand-set ones are whole and stay.
- modes.js `missed`: driving past a gate beside it says VÄRAV JÄI VAHELE (only gates with `w`, not vigursõit). R goes back to the last gate.
- dress.py knows no bridge ways (type 1): on Lükati sild it had stood a crash barrier 0.9 m from the lap line. pirita-tape.py clears that bridge too.
- Order after a new map: kloostrimetsa.py (linnaring.py, tondiringid.py), gate-widths.mjs, `ONLY=kloostrimetsa4 dress.py`, pirita-tape.py.
