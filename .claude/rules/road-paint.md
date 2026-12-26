---
paths:
  - "src/paint.js"
  - "scripts/paint/**"
  - "public/paint/**"
---

# Road paint plan

## Road paint: one plan for the whole map (Dec 2026, replaces both the pixel trace and the paint computed in roads.js)
- Martin: lines must be straight, never on top of each other, no zigzags, and feel like real Tallinn. Tracing the photo pixel by
  pixel gave squiggles; computing per OSM way gave side steps at every joint. Now `scripts/paint/plan-paint.py` plans all paint once:
  - axes.py: painted pieces (mark > 0) are joined into chains (straight on through junctions) and get a smooth axis (penalised fit
    on third differences, then stretches straight within 20 cm made exactly straight).
  - strip.py: the 10 cm orthophoto unrolled along the axis (u along, v across). detect.py reads it row by row: a lane line is a
    row position fitted over tens of metres (constant, one slope, or pieces of 30 m and more) plus solid / dashed stretches
    (dash patterns snapped to 1/4, 3/4, x/6, x/8, x/12 m); zebras and stop lines are columns. Cars are masked.
  - The line is drawn again from those numbers along the smooth axis: the photo says where, the axis gives the shape.
  - Where the photo shows nothing (trees, worn paint) or a car queue hides the road, lanes are computed from the piece (same rules
    as before: lanes by width, 3.6 m cap) on the same axis; computed lines stop where another painted chain crosses, solid for 20 m before.
  - Tidying (v3, 4 Dec): (1) the photo is not read in tunnels or under a bridge deck 2.5 m or more above (`hidden`), lanes there
    are computed; (2) every line belongs to one carriageway: where it lies on another parallel chain's carriageway that is nearer
    in half widths, it is cut (that chain reads it itself); (3) lines stop at the map's junction boxes (`jb`), a one-axis box lets
    lines along its axis run on; (4) no two parallel lines within MINLAT = 2.5 m across the road (a computed line needs 3.1 m
    beside a photo line): the better one stays (photo first, then length x strength). v2 only dropped lines within 0.3 m and had
    198 of 1 340 km of line lying 0.5 .. 1.7 m beside another one (old paint, rails, the neighbour carriageway's line read twice).
    Check with a script that samples every line and counts parallel neighbours within 1.7 m: now under 1 km.
  - Map crossings (OSM `x`) are added where the photo has no zebra within 9 m.
- Photo sheets: all 410 km squares with painted roads have a 10 cm sheet (also outside Tallinn; `scripts/paint/fetch-ortho.sh`,
  11 GB, 15 min). Run: `OF=<sheets> J=2 python3 scripts/paint/plan-paint.py` (17 min, needs public/city and 7 GB of memory: run nothing heavy beside it), writes
  public/paint/q_<Ekm>_<Nkm>.json + index.json (447 packs, about 6 MB). Preview without the game:
  `DEBUG=out.jpg python3 scripts/paint/plan-paint.py E N SIZE` (plan over the photo, and out-g.jpg as the game would paint it).
- src/paint.js loads the packs; roads.js draws `l` (polyline, dash on / period / phase so dashes carry on across chunks, flags:
  1 double, 2 / 4 kerb on the left / right), `q` (quads) and `a` (arrows [ x, z, yaw x 1000, m ] in the middle of their lane) and, when the index exists, draws no computed lane lines, `ml`, zebras, stop lines or arrows at all.
- Arrows: the map's turn-lane arrows (`ar`) moved to the middle between the planned lines (or line and kerb) and turned along the
  axis; dropped when no lane fits, on a line, on a zebra or within 4 m of another (about 1 500 kept).
- Wheel tracks beside the lines (`wear`) are gone since 5 Dec 2026 night, see "Asphalt patches and tyre marks".
- Clear photo, no paint = no paint (Martin, 7 Dec 2026): computed lanes only where the photo cannot tell (tree crowns, deep shadow,
  car queues, a deck or tunnel above, no sheet). Per 10 cm column the share of grey asphalt pixels (sat < 60, grey > 45, no car)
  over 10 m decides `clr`; a clear stretch where the detector found no lines is left bare, unless a 20 m row profile still shows
  faint worn paint (peak / median >= 3.3 and peak >= 0.02, `FAINT`): then the lanes are computed as before. Computed bits under
  40 m with no photo lines beside them (a lone car on a bare road) are dropped. `COMPUTE_ALL=1` restores the old behaviour.
- Bridge decks are never read from the photo: it is not a true orthophoto, a deck 8..12 m up leans 1..3 m off its place with the
  parapets' shadows on it, and lines read off it came out skewed and broken (Ülemiste). On a deck the lanes are computed along
  the deck's own axis. Computed deck / tunnel lines carry flag 16 / 32; roads.js draws them on that level first (`ORD`).
- roads.js paint heights: every piece (dash, line, zebra stripe, stall line, arrow) keeps to one level (`yAtL`, `reset()` per
  piece): a stripe at a deck's edge used to take one corner from the deck and three from the street below and hung as a blade.
- Lines carried across under a bridge (7 Dec 2026, Martin at Pärnu mnt over Järvevana tee: edge and median lines bent under the
  bridge): a photo line that stops where the photo cannot see (deck above, its shadow, trees, cars; not a clear bare stretch and
  not the chain's own deck) is joined to the next photo line of its chain within 90 m when they lie 0.7 m apart at most across the
  axis and the join leaves and meets them in their own directions (4 deg); no computed lanes are added over a joined gap.
- Not planned yet: paint on streets OSM calls unmarked.
- Parked cars traced in the Dec pilot (Mustamäe tee box) live in scripts/paint/cars/p_*.json and are copied into the packs (`c`).
- Since map 2026-12-05a every car piece carries its way id (index 12); in the maps before it was null.
- Game from above for checks: scripts/paint/topview.py (slow: software WebGL, minutes a picture).

## Map crossings on pieces wider than their lanes (13 Dec 2026)
- Martin's mark at (-2585, 2075), "the zebra is too long": a map crossing (OSM `x`, added where the photo shows no zebra) is laid
  across the piece's full width, and a one-lane slip road is 12.5 m "wide" where it opens into its junction (the base map's
  carriageway width), so the stripes ran 7 m on into the main road. The real crossing there is ~5 m (10 cm photo).
- `python3 scripts/paint/trim-crossings.py` (6 s, `DRY=1` counts; works on public/paint in place, needs public/city): a map
  crossing on a piece wider than lanes x 3.5 + 4 m with one end at a kerb (raised pavement, island, footway or off the road) and
  the other in open asphalt keeps only lanes x 3.5 + 1.5 m from the kerb. First run: 161 such crossings in the packs, 46 trimmed,
  243 stripes gone. Both ends at a kerb = left alone (the road is drawn that wide). Run it after plan-paint.py and fix-crossings.py.
- The same over-wide pieces are behind other marks of that day (lanes that do not match, a lane that narrows and widens): the
  width is the base map's carriageway with bays, mouths and lay-bys in it, the lanes come from OSM. Not solved.

## Zebras that were tree shadows (Kaardipatrull, 15 Dec 2026)
- Martin's mark mxnake0g (Telliskivi, -777, -234): four zebras in 60 m, none real. The 2023 sheets are April photos with bare
  trees: trunk and branch shadows lie across a street as even dark bars and the sunlit asphalt between them passed `zebras()`.
- `python3 scripts/paint/check-zebras.py` (OF = 10 cm sheets, SHEETS = packs, DRY=1, VERB=1; in place on public/paint) reads
  every photo zebra (3+ parallel stripes; the map's own 4 x 0.5 m crossings are left alone) off the photo again: paint stripes
  line up row after row along their length (column profile std / mean std along the stripes >= 1.1; branch shadows 0.2..1.0,
  paint 1.14..4.4), or the box's 90th percentile is 40+ over the median and 28+ over the 90th percentile of the lanes past the
  stripes' ends (white paint in shadow, skew crossings). A crossing that fails goes; a map (OSM) crossing with no zebra left
  within 9 m is then laid as plan-paint.py does. Whole map: 2 665 photo zebras, 1 133 dropped, 702 map crossings laid.
  Spot checks: about 1 in 14 drops was a real zebra (a white car on it), most of those got the map's crossing back.
- Run it after plan-paint.py (before trim-crossings.py). Batch: download sheets per 24 packs, run, delete (11 GB otherwise).
  Better at the source: the same test inside detect.py `zebras()` at the next plan-paint run.

## Zebras that were one lane line (Kaardipatrull, 15 Dec 2026, morning)
- Martin's mark mxnalspd (Kristiine, -1472, 346): nine stripes across a lane where the photo has one bus bay's dashed edge and
  bare tree shadows. The old test passed it (the line runs along the stripes, so rows line up and the box is bright).
- check-zebras.py `stripes()`: per row, pixels 12+ over the 1.5 m median across; a column is paint in 40 % of rows; bands of
  20 cm+ are counted. One band, or two with 5+ stripes drawn, is not a zebra. Shadowed real zebras keep their bands (a first try
  with one threshold per box dropped 15 real zebras half in building shadow). Applied on 22 sheets (538..544, 6586..6589): 384
  photo zebras, 9 dropped, all 9 checked on the photo as fakes (cars, a bus, a bridge rail, shadows, one lane line). Other sheets
  at the next run (needs their 10 cm sheets).
- A dropped zebra now lays back only the map crossing it stood in for (within 12 m). Before, every bare map crossing in the
  250 m cell was laid; that may be where some doubled crossings came from (Kristiine ristmik, mxnal6gz).

## The west was never checked: 930 zebras that were tree shadows (Martin, 20 Dec 2026)
- "The whole road from the Arvo Pärt Centre to Lohusalu harbour is full of crossings" (about -30000, 5200): pine trunk shadows on the April
  photo. The west's paint (19 Dec) was planned and merged without check-zebras.py. **Any newly planned area needs it before it ships.**
- `OF=<sheets> MAPPED=1 NOTIN=scripts/area-2026-12-05.json SHEETS=<western packs> python3 scripts/paint/check-zebras.py`. The photo test alone kept
  174, of which only 30 were paint, so `MAPPED=1` also asks for a map (OSM) crossing within 5 m (every real zebra lay within 2 m) or
  bars across the road (rumble bars, real). Loose stripes go unless by a map crossing or kept bars; `REAL` lists the ones seen to be real.
- 960 photo zebras: 30 kept (15 zebras, 15 sets of rumble bars; all looked at on the photo), 930 dropped, 4 map crossings laid, ~440
  loose stripes dropped. Do not use MAPPED in Tallinn: there the photo has real zebras OSM does not.
- A quad may carry a ninth number (hand-hatch.json); check-zebras.py reads the first eight.

## One-way carriageways with no paint (Kaardipatrull, 15 Dec 2026, evening)
- Martin's mark mxnawsov (Haabersti, Paldiski mnt, -5155, 1486): "jooned puudu". Both 3-lane main carriageways of Paldiski mnt
  are one-way ways with no width or lanes in OSM (3.3 .. 3.5 m in the map), and plan-paint.py left out every piece under 4.6 m:
  no lines at all, although the photo has them. Map-wide 1 300 such marked pieces, ~70 km (most outside the 10 cm sheets).
- plan-paint.py `_measured_hw`: a marked one-way main road piece (kind 1, ground, 60 m+, nearly straight) under 4.6 m takes the
  base map's carriageway around its axis (median of the farther edge, 4.6 .. 13 m) when that is 5.5 m+ wide, and is planned
  like any other; such a piece gets no computed lanes (`lane_lines` returns none: only what the photo shows). Slip roads and
  loops are left out on purpose: there the wide strip read kerbs and islands as lines (tried, Ülemiste-Kadaka loop).
- The packs were not re-planned (the planner has moved on since they were made: ~1 km of line per sheet would change, and
  check-zebras / trim-crossings would be undone). `scripts/paint/add-wide-lines.py` only adds the new plan's lines that lie on
  a widened carriageway and keep MINLAT (2.5 m) from every line already in the pack: 23 pieces, 13 packs, 50 lines, 1.3 km.
  Steps are in its header (LISTW, OUT). Checked: plan over the photo on 5 sheets (lines on the photo's dashes), game picture
  before / after at the mark (new dashes on both carriageways), npm test.
- Still open: streets OSM calls unmarked but painted (the service road beside it, way 16676, has a dashed centre on the photo).

## Lane lines the packs lost beside painted lines (Kaardipatrull, 15 Dec 2026, night)
- Martin's mark mxnamom5 (Sõle tn, -1952, -500): a 2 + 2 street, the photo has a dashed lane line in both halves, the pack had
  the NE half's dashes only on its last 60 m. Today's plan-paint.py reads the whole line (faint paint), the packs are older.
- `scripts/paint/add-lane-lines.py <fresh plan dir>` (steps in its header): from a fresh plan it takes the stretches (30 m+)
  that lie 2.5 m+ from every pack line and run 2.4 .. 4.2 m beside a pack line in the same direction, i.e. a missing lane line
  on a carriageway already painted. Candidates are not all right (kerbs, parking lane edges, tree-shaded streets where lanes
  were computed): write LIST, check each over the photo, run again with ONLY=<kept list>. Photo score tests (paint contrast,
  grey on both sides) did not separate good from bad; check by eye.
- First run, sheets 538..544 x 6586..6589: 35 candidates, 10 kept (0.84 km), list in scripts/paint/lane-lines-2026-12-15.json.
  Other sheets not done yet.
- Hand line (marks mxlvb06a / mxlvb6cc, -1007,2008, 15 Dec 2026, late night): the east half's lane line started 14 m late and
  was 3 m on / 1 m off; the photo has 3 m on / 3 m off from s 88 (where the parking lane with bay ticks ends). Neither the
  fresh plan nor add-lane-lines.py found it (the lane line is a continuation of a line the pack already has). Line 6 of chunk
  540750_6586750 in q_540_6586.json was replaced by one read off the photo (dash centres found as bright blobs, 0.12 m,
  300 / 600, phase 0). Checked over the photo (every dash on a painted dash) and from the mark's camera. A rebuilt sheet
  would lose it; plan-paint's own reading there is the old line.
- Tartu mnt by Ülemiste lake / Kangru (marks mxm0sngg, mxm0se52, mxm0rpuh, 16 Dec 2026): the packs' lines there crossed lanes
  diagonally and wandered across the median bar strip. A fresh plan (`OF=<sheets> OUT=<dir> python3 scripts/paint/plan-paint.py
  545500 6584750 546500 6586250`, 16 s) lies straight on the photo; only `l` of 9 chunks along the road was swapped in
  (545500_6585750, 545750_6585500, 545750_6585750, 545500_6586000, 546000_6584750, 546000_6585000/250/500, 546250_6585000),
  `q` (zebras after check-zebras / trim-crossings) and `a` kept. 546250_6584750 was left old: the fresh plan has no lines on
  the north-east carriageway there. Checked: old / new over the photo, the marks' cameras before / after.

## Crossings by hand: zebras the photo does not have (Kaardipatrull, 16 Dec 2026)
- Marks mxmdj7zh (-1288,1166, "siin ei ole ülekäigurada") and mxnal6gz (Kristiine junction, Sõpruse pst / Endla, -1323,448):
  both zebras were the map's own OSM crossings, laid where the photo has no zebra within 9 m. At the yard mouth the 2023 photo
  has no paint at all; at Kristiine every crossing is a signal crossing marked by two dashed edge lines, the packs had 10 zebras.
- `scripts/paint/hand-crossings.json` + `python3 scripts/paint/hand-crossings.py` (DRY=1): each entry takes the zebra nearest to
  `at` (stripes chained within 2.2 m) out of its pack; "edges" puts two dashed edge lines (0.4 m, 0.4 / 1.0 m) at the stripes'
  ends in its place. Running it again changes nothing; after a rebuilt sheet run it again.
- The edge lines follow the old zebra, which was the OSM node, not the photo: some sit up to ~1 m off the real dash rows and
  cover only the carriageway the zebra covered. Map-wide rule (OSM crossing at traffic signals = edges, not a zebra) not done:
  the packs do not keep the crossing's tags. Checked: both marks' cameras after (zebras gone, dashed edges), npm test.

## Hatched medians by hand (Kaardipatrull, 16 Dec 2026, evening)
- Martin's mark mxlvsvkc (Mustamäe, -2539,2001, "sõidurajad ei vasta päriselule"): the photo has 2 + 2 lanes with a 1.4 m
  hatched median (solid edges, stripes every 3 m) for 111 m north of the junction; the pack had the band's two edges as dashed
  lane lines, so the game showed one more lane. The pack format has no hatched area and plan-paint does not read one.
- `scripts/paint/hand-hatch.json` + `python3 scripts/paint/hand-hatch.py` (DRY=1): each band (centre line a -> b, width,
  stripe period, skew) cuts every pack line out of the band (remainders of 6 m+ keep their dash phase) and draws two solid
  12 cm edge lines (flag 64) and 0.5 m stripe quads; a second run gives the same packs, a rebuilt sheet needs it run again.
  Band read off the photo unrolled along the road (edges from the column profile, period and skew from the stripe
  autocorrelation). Checked: plan over the photo, the mark's camera and a top view after, npm test.
- Same run, mark mxlvv12d (-3288,2080, "two lanes, then suddenly three"): vale, the photo has the third lane from the same
  junction (a short-dash turn lane line).
- Chevrons and hatched shoulders (Kaardipatrull mxm0l4lu, 16 Dec 2026, evening: the motorway exit at 8012,9271, "jooned"):
  the photo has six chevrons in the gore between the two branches and a hatched band on the right branch's outer side (thin
  solid lane line, stripes every ~2.7 m at ~30 degrees to the road, out to the edge); the game had a bare gore and the lane line
  as dashes, so the branch read as two lanes. hand-hatch.json takes two more kinds of entry: `tip` / `l` / `r` / `apex`
  (a gore: apexes on the centre line, arms at 45 degrees to `inset` m inside the edges; no edge lines, the game's own kerbs
  or edge lines stand there) and `left` / `right` / `line_n` / `ang` (a band beside a lane line: dashed pack lines lying on
  `left` go, the line is drawn solid, stripes run from it to `right`). Their quads carry a ninth number (64 / 65) so a second
  run finds them; roads.js reads only the first eight. Where the game's carriageway is narrower than the real one, take
  `right` from the game (kerb rays less 0.3 m), not the photo, or the stripes lie on the verge. Checked: the mark's camera and
  top views after, a second run gives the same pack, npm test. The gore's north part (z 9183..9228) has a base map island
  (area type 2) that the 2023 photo does not show: left alone, the base map may be newer than the photo.
- Merge gores (Kaardipatrull mxm0j6o4, 16 Dec 2026, night: the motorway on- and off-ramps at -3640,13505, "kiirtee peale ja
  mahasõidud on valesti"): the photo has chevrons in both gores (six in the on-ramp's, pointing downstream: their apex is the
  far end; eight in the exit's), the game had both bare. A `tip` entry takes `back: 1` for a merge: the arms run from the apex
  back towards the tip. The on-ramp's tip and corners are the game's own edge lines (its tip lies ~3 m west of the photo's), the
  exit's are the photo's (within 0.5 m of the game's lines). Checked: the mark's camera and top views of both gores, a second run
  gives the same packs, npm test. The game's guard rail starts in both gores ~15 m before the photo's (left alone).

## Paint lies 2 cm over the asphalt (map health flat, 22 Dec 2026)
- Paint (`B.mark`) was laid 7.6..7.9 cm over the ground and the asphalt at 6.8..7.1 cm, but the paint takes its height off the
  street rasters (`yAtL`) while the asphalt is drawn on its own grids (ribbons, GRID4, junction hulls), up to 2 cm off them: the
  paint sank under the asphalt in patches (detector 4: asphalt / paint 280 -> 23 m2 in 12 squares). All paint lifts +1.9 cm now
  (lines 0.097, areas and zebras 0.098, stop line rects 0.095; arrows stay at 0.1). invariants.mjs 41 keeps paint 2 cm over
  the highest asphalt lift: a new asphalt layer higher than 7.5 cm needs the paint raised with it.

## Highways by the rule (23 Dec 2026)
- Out of town a marked road is no longer painted by the photo alone: `.claude/rules/road-classes.md` (plan-paint.py `highway()`,
  `HWY_ONLY=1`, merge-highways.py, flags 128 / 256, the measure scripts/health/road-paint.py). "Clear photo, no paint = no paint"
  holds in town and on small streets only.
- plan-paint.py keeps only `w`, `jb`, `ar`, `x`, `sl`, `gc` and the carriageway areas of each chunk in memory, and writes
  index.json only when it plans the whole map into public/paint itself.
- topview.py: the camera stands 100 m up (from 900 m the game drew only sky).
- (24 Dec 2026) hand-hatch.json `edge` / `off` / `deck` / `clear`: solid lines along a way the packs have none for (a ramp or deck moved or widened by hand); flag 64 + 128. See viaducts.md article 8.

## The lit junctions read again (Martin, 26 Dec 2026): scripts/paint/junction-zebras.py, junction-lay.py
- Why: plan-paint.py unrolls the photo along a way's axis; at a junction it lost crossings on slip roads, laid others 1..5 m off or twice, and put the map's crossing where the photo has only two dashed edges.
- `junction-zebras.py find [names]` (15 min for 429 junctions, two cores) turns the photo itself: stripes in 36 headings and four pitches, crossings askew (`k`), in two rows of short stripes, stop lines across
  the lights' approach, pairs of dashed edges -> `.cache/sig/paint.json`. A stripe must be lighter in the photo's own light (`white`), end near a kerb (`real`) and lie on the carriageway.
- `junction-lay.py sheet out.jpg names` draws what would go down (magenta crossing, green stop line, orange dashed edges) and what old paint stays (cyan), numbered. **Every junction was looked at**; what
  the eye struck out is `junction-paint-no.json`. Numbers change when `find` runs again: look again then.
- `BASE=<ref before the first run> python3 scripts/paint/junction-lay.py` lays it: 1189 crossings, 489 stop lines, 79 dashed crossings, 475 old bars turned into rows of dashes, lane lines cut where they ran through a crossing, 23 arrows set to
  what the board over the lane says. Old paint stays where the photo cannot tell (a bus on it, deep shade); an old crossing on clean bare asphalt goes.
- The old plan drew the dashed edge of a crossing for bicycles as solid stop bars: `squares()` asks the photo for a period of 0.64..1.36 m along each old bar and lays dashes there.
- A dashed line must end for the old walk in roads.js too (a residual of 1e-17 hung the game): `stuck`/`free` nudge the phase or cut the line in two, `scripts/paint/dash-check.mjs` (npm test) walks all.
- Judged by another model, 16 junctions not used for tuning, before `squares()`: crossings 47 of 54 right (5 off, 2 missing, 1 invented), stop lines 28 of 41 (11 missing, 10 invented, 7 of those the
  bars that are dashes now). Known faults: deep shade (j317), a zebra on bare asphalt (j003), over an island (j349), dashed stop lines (j101, j197).
- The phase of a wave from an FFT term is minus its angle: with the sign wrong every stripe lay in a gap, half a metre off, and it looked right in the pictures.

## Streets in town by the rule (26 Dec 2026)
- town.py + merge-town.py replaced every lane, centre and edge line of the marked streets in town: road-classes.md, "Class S by the rule". "Clear photo, no paint = no
  paint" now holds only for streets OSM calls unmarked.
