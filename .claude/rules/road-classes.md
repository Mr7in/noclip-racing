---
paths:
  - "scripts/paint/plan-paint.py"
  - "scripts/paint/merge-highways.py"
  - "scripts/paint/town.py"
  - "scripts/paint/merge-town.py"
  - "scripts/health/road-paint.py"
  - "scripts/islands/**"
  - "src/islands-off.json"
  - "src/hwy-widths.json"
  - "src/hwy-pockets.json"
---

# Road classes: the constitution's chapter on roads (Martin, 23 Dec 2026)

Martin, with a Mapillary photo of Paldiski mnt at Harku beside the game: "look what an Estonian highway looks like, what its
paint is, that there is no pavement at its edge. All highways, their roundabouts and junctions are to be put right by that
logic, and a constitution made by which every future highway and road is built." This file is that chapter. It belongs to
`.claude/rules/map-constitution.md` (class A, carriageway) and binds every agent and every expansion.

## 1. The rule comes first, the source checks it
- **A road is laid by its class. The photo and the map only move, confirm or correct what the class lays; they never decide whether
  a class line exists.** Before this, paint was laid where the photo's detector found it and nowhere else on a clear photo
  ("clear photo, no paint = no paint", 7 Dec 2026): a pale, sun-bleached highway lost its lines for hundreds of metres, a line
  began anywhere, a deck was painted off its approaches. That older rule still holds **in town and on small streets** (class S below).
- What a source may do to a class line: move it sideways to where the paint really lies; say where the centre is solid, dashed or
  double; add lines the class does not have (a turn pocket, a painted median).
- A class line with no source behind it is a **guess**: flag 256 on the pack line (constitution, section 4: a guess is L1, a real
  source replaces it later).
- **A line never lies off the asphalt the game draws.** The photo's edge line can stand half a metre past the map's asphalt (ETAK's
  edge, the way's axis): the line is pulled in to 0.35 m inside the drawn asphalt (`asphalt_reach`), never drawn on the verge.

## 2. The classes
`hwy` is set per piece in plan-paint.py `_out_of_town` (out of town = outside the hull of Tallinn's limit signs + 120 m, as roads.js `inTown`).

| Class | Which ways | Cross-section the game lays | Paint by the rule |
|---|---|---|---|
| H1 highway | kind 1 (motorway .. secondary), marked, asphalt, out of town; two-way | lanes, a paved shoulder (ETAK's traffic area, drawn as asphalt), gravel verge 2.5 m (`VERGE`), ditch and grass. **No kerb, no footway at the edge**; a cycle track only where OSM maps one, apart from the road | a solid edge line each side, a centre line over the whole length: dashed 3 m on / 9 m off where nothing says otherwise, solid or double where the photo shows it, solid for 20 m before a crossing painted road |
| H1d divided highway | the same, one carriageway a way (one-way) | as H1, a median instead of the centre | both edge lines; lane lines 3 / 9 m between lanes; a one-lane arm round a junction island has its two edge lines 3.5 m apart at least |
| H2 marked side road | kind 2 (tertiary and below), marked, out of town | as mapped | as H1 only where the photo shows paint on a tenth of the run, or there is no photo; under 6 m wide no edge lines by the rule. Shown bare by a clear photo, it stays bare |
| S1 main street | kind 1, marked, in town | the base map's carriageway, kerbs, footways | an edge line each side, a centre line on a two-way street, lane lines between the lanes the map knows, all over the whole length; the photo says where, solid or dashed |
| S2 street | kind 2, marked, in town | the same | centre and lane lines by the rule; an edge line on a side only where the photo shows one along 30 % of it |
| S3 unmarked street, slip lane | kind 2 with no marking tag, 5.8 m+; one-way 3 .. 4.6 m | the same | only what the photo shows: a centre line seen on 35 % of it, edge lines on a slip lane. Else bare: small streets have no paint |
| G gravel, track | `surf` set | no paint, ever | none |

- Widths: the lines of H1 are **read** (10 cm orthophoto; here the edge lines lie 7.0 .. 7.6 m apart, i.e. 3.5 .. 3.75 m lanes),
  not taken from a table. EVS 614:2022 (the Estonian road marking standard) is paywalled and was not read: the 3 / 9 m dash
  and the 15 cm edge line are what the photos show on these roads, not a quotation of the standard. Replace them if someone reads it.
- Decks and tunnels: a highway's lines cross its own bridge at the offsets they have on the approaches (level flag 16 / 32). The
  photo is still not read on a deck (it is not a true orthophoto), so the lines are carried across, not computed apart.
- Junction mouths: lines stop at the map's junction boxes (`jb`) and where another painted road crosses (a highway counts 1.2 m
  wider there: its edge line and shoulder lie past the map width).

## 3. How it is built
- `scripts/paint/plan-paint.py` `highway()`: per chain, per run of highway pieces. The photo is read 2 m past the map's half
  width (the map width is the lanes; the edge lines stand at or past it and were never seen before). The photo's line pieces are
  joined into **tracks** (one painted line each: same offset within 0.6 m, gaps to 600 m). A track is structural with 50 m or 6 %
  of the run seen. Edge = the structural track nearest the lanes' edge on each side (another one beside it is the asphalt's rim,
  dropped). Edge lines are solid over the whole run, between and past their tracks at the track's distance from the lanes' edge.
  Inner tracks run through their own gaps with a regular pattern (per metre solid / dashed / warning, majority over 60 m, no
  stretch under 36 m). Where a two-way run still has no centre: the neighbours' offsets carried on, else the middle between the
  two edge lines, dashed 3 / 9. Lines of one chain laid here are exempt from the 2.5 m rule (a painted median is two lines 1 m apart).
- Highway lines carry flag 128 in the pack (256 with it when a guess). roads.js ignores both.
- `HWY_ONLY=1` plans the highway chains alone; `scripts/paint/merge-highways.py <dir>` swaps only the highways' corridors in
  public/paint (the town's hand work in the packs stays). Then `python3 scripts/paint/hand-hatch.py`: the gores laid by hand lie on highways.
- `NO_HWY=1` gives the old planner.

## 4. The measure
- `python3 scripts/health/road-paint.py [--json f] [--list N]` (16 s, no browser): of the marked kind 1 and 2 road out of town,
  outside junction boxes, the share with both edge lines, with a centre, **whole** (all of them), the bare kilometres, and
  **breaks** (a line missing for 15 m+ between two places that have it) per 100 km.
- Before (23 Dec 2026, 612 km): whole 7.1 %, both edges 11.2 %, centre 65.5 %, bare 135 km, 1 002 breaks (164 per 100 km).
- After the first merge (24 Dec 2026, 1 084 highway runs planned over 642 photo sheets, 890 km of old line swapped for 16 320 line
  pieces in 763 packs): whole 69.6 %, both edges 76.5 %, centre 88.2 %, bare 17 km, 470 breaks (77 per 100 km). What is left:
  H2 roads a clear photo shows bare (by the rule), one-edge stretches where the drawn asphalt has no room, breaks at junction
  boxes the detector does not know. Cost: paint triangles of a changed chunk +22 in the median, +1 200 at most (the whole map's
  paint 672 000 -> 808 000). The perf gate's three places are in town and read nothing of this; no GPU run was made.
- The detector was written by the builder the same night. By the constitution that is not a verdict: ChatGPT is to review it
  or write its own, and "Matches" (a Mapillary frame against the game) is still the only proof that a road looks like the real one.

## 5. Every new road and every expansion
1. Classify first (`hwy`), then plan with the rule, then check-zebras.py (out of town with `MAPPED=1`), then road-paint.py: a new
   area ships with whole >= 95 % on H1 and 0 lines off the asphalt, or it does not ship.
2. No footway is drawn at a highway's edge unless OSM maps it as its own way; a paved band beside the lanes is shoulder.
3. A hand fix on a highway (a hatched median, a gore) is an entry in hand-hatch.json keyed by place; it is laid again after
   every merge.

## Second pass, after Martin drove it (24 Dec 2026, 01:32: "the direction is right; the lines make odd jogs, past the Hüüru bridge they draw together, paving along the road and in the junctions' corners")
- Every line `highway()` lays is smoothed across the road over 40 m (`lay`): where two readings of the photo met 0.6 m apart the line had a step.
- `asphalt_reach`: a deck has no ground class under it, so its reach was the bare half width and the edge lines drew in on and after
  every bridge; the approaches' reach is carried across. The reach is the least over 80 m, tapered over 60 m (the drawn asphalt's ragged
  edge pulled the line in and out). A one-lane arm keeps 2.1 m a side. The half width itself is smoothed over 60 m.
- roads.js, out of town: (1) a kind-1 way's `sidewalk` tag counts like no tag: the kerb and its 2.35 m paving band stand only where a
  footway is mapped within reach (`walkBy`); Hüüru's main road had a pavement on a kerb at the lanes' edge on both sides. (2) `useClass` and the
  raised pavements (`shSeg`): a two-way kind-1 way with no sidewalk tag reaches 14 m (was 4) for paving -> asphalt, a marked two-way kind-2 way
  6 m; both only where no footway or cycleway is mapped within 4 m of the cell. Not checked at Viimsi's centre (the reason the wide reach was
  kept off two-way roads on 13 Dec): look there first if pavements are missing.
- Measure after: whole 69.5 %, breaks 428. Checked: four oblique views along Paldiski mnt at Hüüru before and after (bands gone, lines parallel
  through the bridge and the junction).

## Junctions by the rule (24 Dec 2026, morning; Martin: "at junctions the paint is all wrong, the islands are not done")
- A **T** of the plan (plan-paint.py `TEES`): a painted chain that ends on another chain's axis, 12 m+ from that chain's own ends and
  across it (under 53 deg from square does not count: where a divided road's carriageways part is no T). Two such ends within 14 m
  from opposite sides are a crossroads (`x`): there the through road's lines stop as before.
- Through road at a T (`tee_adjust`): its centre and lane lines and its far edge line run on through the junction (they used to stop
  15 m before and after it); its near edge line is dashed 1 m on / 1 m off across the mouth (line type `t` 5, never cut again).
- Ending road: its lines stop where it first meets any other chain's carriageway, walking back from its end (`stop`, `rad`): its end
  node can lie on the far carriageway of a divided road (Hüüru), and a road that bends in beside the through road used to paint on
  along its lanes. Before that point a **give-way row**: triangles 0.5 x 0.7 m every 0.7 m across the approach lane (the right half of a
  two-way road, all of a one-way one that runs towards the junction), tips towards the driver.
- **Painted islands** (`islands()`): where the inner edge lines of two chains run 1 .. 9 m apart, facing each other, with no chain's
  carriageway between them, the gap is hatched: a 0.4 m stripe every 3 m, skewed. The real island there is often raised; this is the guess.
- Triangles and stripes are quads with a ninth number 66 in the packs; merge-highways.py swaps exactly those.
- Checked at Hüüru (Paldiski mnt / the Vääna road) from above beside the 10 cm photo: the give-way row sits where the photo has it, the
  hatched island where the photo has its hatching, the side road's lines stop at its mouth. Not laid: stop lines, turn arrows by
  rule, roundabouts' own paint. The map's raised paving islands that the photo does not show are still drawn.

## Not done (23 Dec 2026)
- Roundabouts and junction islands out of town are painted as far as the chains go (edge lines round the arms); give-way
  triangles, hatched islands and turn arrows are not laid by rule.
- A painted double centre with no track (pale road) comes out as one dashed line in its middle.
- Towns out of Tallinn (Keila, Saue, Maardu, Paldiski) count as "out of town": their main streets get highway paint. Needs the
  settlements' own limits (OSM `place` polygons or the place signs of 19 Dec).
- The light paving band still drawn beside some two-way highways more than 4 m from the lanes (roads.js `useClass`, the 4 m reach).
- City streets: done 26 Dec 2026, see "Class S by the rule".

## The road is wider than its lanes; lines meet; turn pockets (Martin, 24 Dec 2026, morning)
Martin drove Hüüru again: "the road still narrows in a couple of places, at the bridge the lines run together, and the wide asphalt in a
junction's corners are lanes too, for turning off the main road and onto it; there are thousands of such places".
- **Why it narrowed.** The map's way width is the lanes only. The edge line stood at the lane's edge and `asphalt_reach` pulled it in
  wherever the drawn asphalt was a little narrower, so the line wandered with the mesh. The rule now is the real one: an Estonian highway
  has a paved shoulder outside its edge line.
- **`HWY_SHOULDER` (src/roads.js, 2.0 m) and `SHOULDER` (plan-paint.py) are one number in two files, keep them equal.** `wayWidths`
  widens every marked ground asphalt way out of town: kind 1 by 2.0 m (1 m a side), kind 2 by 1.0 m; the way gets `wide`, its pavement
  cut follows. The planner counts on that asphalt (`reach` is at least the map half width plus the shoulder less 0.3) so the edge line
  keeps its own place and the shoulder lies outside it. Decks and tunnels keep their width.
- **`join_edges`.** Two chains' edge lines that end within 14 m of each other, 0.12 .. 2.2 m apart sideways and running the same way are
  brought to their middle over 40 m: the step at a bridge's end or where the map cut the road into two ways.
- **Turn pockets (`pockets` in `highway()`).** Where the drawn asphalt runs 3 m+ past the edge line for 25 .. 180 m on the ground beside
  a junction box (45 m), the edge line is dashed 1 m / 1 m along it and a solid line runs along the pocket's outer edge, tapered to the
  edge line over 15 m at both ends. A bay away from any junction (bus stop, lay-by) keeps its solid edge.
- **Not done:** arrows in a pocket, a pocket the map did not draw as asphalt (the photo shows one, the mesh does not), a left-turn lane
  in the middle of the road (the centre lines are still read from the photo there).

## Islands the map raised; arrows in a turn pocket (24 Dec 2026, evening)
- **Islands that are only paint.** The base map's traffic islands come in as raised paving on a kerb (`sw`), often with OSM's paved
  area (`a`, type 1 / 2) over the same place. Out of town many are a hatched patch of the lanes' own asphalt (Hüüru: a 52 m2 sett strip
  between the carriageways where the photo has hatching). `python3 scripts/islands/find.py` (10 min, needs the photo sheets) takes
  every piece of raised pavement of 4 .. 900 m2 that stands in a marked road's own width or has carriageways passing on two sides
  (2 444 candidates), reads the 10 cm photo under it and beside it in the lanes, and lists it in `src/islands-off.json` when its
  surface, white paint apart, is the lanes' asphalt: lightness within 6 (Lab L, 0..255), colour within 5, even (std 10 at most), 400 m2
  at most. 343 islands. `.cache/islands/sheet-NN.jpg` shows every candidate with its numbers, sorted by lightness: look there
  before changing a threshold. Darker pieces (grass verge) and paler ones (concrete, a real island) stay.
- **The game** (roads.js `ISL_OFF`, `islOff`, `islTris`, `islArea`): a listed piece and its kerb are not built, the paved area with the
  point in it is not drawn, the ground class under it is asphalt. **The planner** (`swmask`, `dropped`): the place counts as paved and
  not raised, so `islands()` hatches it. Order after a new list: find.py, then the plan, then merge-highways.py.
- **Arrows in a turn pocket** (`pockets`): a pocket that leads to its junction (the junction box lies in the last 40 % of it as
  traffic runs: right-hand traffic on a two-way road, the way's own direction on a one-way one) gets right-turn arrows 22 m and 47 m
  before the junction, in the middle between the dashed edge and the outer line, where the pocket is 2.6 m+ wide. A pocket after its
  junction (the lane for joining) gets none. None on the left of the traffic (that "pocket" is the gap to the other carriageway), none
  within 6 m of a hatched island's stripe, none within 9 m of an arrow of the map. In the packs they carry m + 64; merge-highways.py
  swaps exactly those. arrowShape reads only bits 1, 2, 4.
  merge-highways.py keeps an arrow only with its pair 15 .. 35 m away: a pocket with room for the near arrow alone (under 62 m) is
  mostly a bus bay beside a junction (seen at 521525, 6576539: "BUS" on the photo). 84 arrows on the map, 876 rule quads (453 stripes).
- Checked from above beside the photo: Hüüru (the sett strip is gone, the hatching lies where the photo has it) and four listed
  islands picked at random (no paving left in the road). The arrows were too small to judge in those pictures: not checked by eye.
- **Not done:** the dashed edge and outer line of a "pocket" on the median side of a one-way carriageway are still laid; left-turn
  lanes in the road's middle; an island with trees' shadow over it in the photo (uneven) stays raised.

## The photo's asphalt: widths, side asphalt, bridges (Martin, 25 Dec 2026)
Martin at the Hüüru bridge and the Kiia junction: "narrow places like this, find and mend them on the whole map; the turn pocket is
missing altogether". Both were the map, not the paint: a way's width is OSM lanes x 3.4 m (three real lanes drawn as two, an axis
0.6 m off the road's middle), and asphalt the base map did not draw (a turn pocket, a third lane, a bay) was not in the game at all.
- **`python3 scripts/paint/photo-reach.py`** (35 min, needs the photo sheets; a box as four numbers for a trial, then it prints and
  writes nothing into src). Along every marked road out of town (kind 1, 2; 738 km of chains) a section a metre: outward from the
  lanes while the 10 cm photo looks like the lanes' own asphalt (Lab lightness within 18 or 2.5 sd, colour within 6; white paint
  counted in), until a metre holds one such sample at most. 14 m = open (a mouth, a yard), not used.
- **`src/hwy-widths.json`** (654 pieces): a piece whose asphalt is wider than the game draws it on BOTH sides (25th percentile a side,
  1.0 m+ over the map; a bridge 0.4 m+) gets a new map width = the photo's width less the shoulder. A bridge between two approaches is
  as wide as the narrower of them (a railing's shadow hides its own edge). Key: the piece's ends in decimetres, floor( v * 10 + 0.5 ),
  the same line in roads.js `wayWidths` and in plan-paint.py: the map's way ids are not unique.
- **`src/hwy-pockets.json`** (3 673 polygons, 99 ha, 1.2 MB; simplified to 0.2 m): asphalt 0.8 m+ past the drawn road on one side for
  20 m+ (80th percentile 1.5 m+), not on a bridge. roads.js `hwyPockets` lays each as an asphalt yard (area type 0) in the chunk of
  its first point. Twelve picked at random were all real asphalt on the photo (turn lanes, hatched middles, third lanes).
- **`.cache/reach/reach.npz`** for the planner (`photo_reach`): the edge lines may stand as far as the photo's asphalt (6 m past the
  lanes at most) and `pockets()` finds a pocket on the photo's asphalt too. Not in git: run photo-reach.py before a plan.
- **Bridges** (`HWY_DECK`, 1.0 m): a bridge of a marked road out of town is drawn half a metre a side wider, so its approaches' edge
  lines (0.2 m past the map's width) run on over it on asphalt. Tunnels keep their width.
- Order: photo-reach.py, islands/find.py if the list is to change, the plan (two parts, then tidy), merge-highways.py, hand-hatch.py.
- **The frame**, counted with the perf gate's own counter at two places out of town (gate.py with PLACES Hüüru -11400,6570 and Kiia
  -13800,8600, dev server): Hüüru tier 0 calls 169 -> 165, triangles +0.3 %, tier 4 +0.1 %; Kiia tier 0 calls 107 -> 109, triangles
  +2.8 %, tier 4 +0.4 %. Inside the allowance; the gate's three places in town do not see this change. Not run on a real device.
  hwy-pockets.json adds 1.2 MB (before gzip) to the bundle.
- Checked by eye from above beside the photo and along the road: the Hüüru bridge and junction, Kiia. At Kiia the photo has no lane of
  its own for turning, only a wider rounded corner: that is drawn now, no pocket is painted there.
- **Not done:** the axis itself stays where the map has it (the wider side is side asphalt, the lanes are not re-centred); lanes are
  still read from the photo within 2 m of the map's width, so a third lane the map does not know gets no line of its own everywhere.

## Class S by the rule: the streets in town (Martin, 26 Dec 2026)
Martin: "the highways are about right now, but in town the line at the road's edge is still missing, and the dashed line in the middle or
between the lanes. Put all the road paint inside the settlement right by those rules."
- **Why it was broken.** detect.py took a line only where single 20 m windows passed fixed thresholds and never looked nearer than 0.7 m to
  the kerb: a street's paint came out as fragments (a lane line for 40 m, nothing for 80, an edge on one side, a line on the verge).
- **`scripts/paint/town.py`** (`TOWN=1` in plan-paint.py): the row profile of the unrolled photo is kept for the whole street and a painted
  line is the best path through it (dynamic programming): cars, crowns and a deck above cost nothing, a jump sideways costs a lot. The
  class then lays its lines and the paths say where. The dash is read per line in stretches of 80 m (ten patterns).
  - The carriageway each side of the axis is the map's half width, more where the base map's carriageway is wider for 80 m+ (Laagna tee's
    third lanes), never past the middle between two carriageways that touch: there both chains find the one line between them.
  - An edge line leaves and comes in no steeper than 1 : 20. No line within 2 m of an edge line.
  - Hatching in town only where the photo has bars in the gap (`hatched`), quads with 67 as ninth number; bars between touching carriageways.
- **Flags**: town lines carry 512 (256 with it when a guess). merge-highways.py takes out only 128 / 66, merge-town.py only 512 / 67.
- **Run** (20 min for the plan): `TOWN=1 PART=k/2 PARTS=<d>` twice, `TOWN=1 PARTS=<d> OUT=<o>`, `merge-town.py <o>`, `hand-hatch.py`.
  Zebras, stop lines and the lit junctions' dashed crossings stay; new lines are cut at them; arrows move to the middle of their new lane.
- **Seen on the photo**: edge lines along 91 % of the main streets' sides, 65 % of the marked smaller streets' (kerb stones are pale too: part of
  that is kerb, not paint). That is why a main street gets both edges everywhere.
- **The frame** (gate.py's counter, tier 0, same server, old packs and new): Ülemiste +0.4 % triangles, Tammsaare tee +1.6 %, Laagna tee +0.7 %, draw calls the
  same. Edge lines in town carry both kerb flags (6): no worn film beside them, those strips alone cost another 2 .. 5 %.
- **The count** (`scripts/health/town-paint.py public/paint`, away from junction boxes): marked streets in town with a centre or lane line 84 % -> 97 %, bare 18 km -> 1 km;
  31 km of streets OSM calls unmarked got the lines the photo shows. By the builder's own script: no verdict.
- **Not done:** roundabouts' own arrow bands; hatched nibs before a turn lane (only gaps between two carriageways are hatched); interchange ramps the map draws
  beside their real place (Loo) keep lines off the photo's; stop lines and crossings were not read again.
