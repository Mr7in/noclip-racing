---
paths:
  - "src/ulemiste-data.json"
  - "scripts/ulemiste/**"
---

# Ülemiste keskus after its photos (22 Dec 2026, night)
- Martin: "do Ülemiste" (after Kristiine, by mall-law.md). `python3 scripts/ulemiste/build.py` -> src/ulemiste-data.json, one site of
  src/malls.js in place of malls-data.json's; the facade is scripts/ulemiste/facade.py (every photo source is in its head).
- Known by: the white canopy run out to a tip on three posts over the west plaza, with ÜLEMISTE on the louvred box; the white
  curved walls with swarms of punched holes; on Suur-Sõjamäe the tower, the glass hall with ÜLEMISTE 10-21 and the mesh car park house.
- The house is square to the map: frame = x, z. The outline is OSM's; the heights are the lidar's; the 10 cm photo leans about 4 m north
  at roof height, so **roof positions come from the lidar**, and the photo shows the south walls: Rimi's back door and its red board were read there.
- Masses: 22 clean boxes for 29 lidar terraces (469 corners -> 134). Garage, ramp down and underground floor are 5 Dec's.
- Faults found on the way: (1) a solid block stood in front of the way down into the underground car park (now a roof on two walls);
  (2) the map's own wall stood out beside the entrance as a beige house (one more prism in `cut`); (3) OSM shop boards hung on the outer
  walls (L'Occitane, Hugo ...): shopsigns.js asks malls.js `onFacade` and hangs none on a centre with a facade.
- Kit, new: `dots` (the holes, drawn in the names' atlas, no draw of their own), `tri`; style `lift` (a share of the wall's colour as its own light:
  white north walls read slate blue in the shade), `plinth`, `dark`. `glass` had faced inwards since Kristiine: turned round there too.
- **Not seen / estimated**: the car park house's letters (June 2026 photo too small: ten names that hung there in 2015 and are still open; the rest
  of the places are empty), its east and south sides, the back (loading) side, the east side, Rimi's board (2023), the number and
  spread of the holes, the exact place of the posts' foot. The crest is left out (a logo). The stairs and ramps of the west plaza are not built.
  The expansion with a second main entrance is only planned: nothing of it here.
- Checked: npm test, drive-check (way down, garage to the top deck), pictures of 16 views and four in the game's own camera on tier 4. Gate against main:
  west plaza t0 247 -> 240 calls, t4 379 -> 366; Suur-Sõjamäe t0 343 -> 325, t4 411 -> 393; triangles down everywhere; the house 27 draws -> 11.
  Not checked: a real GPU, a phone, a drive by hand.
- **Live it was not to be seen** (Martin, 22 Dec 2026, 23:35: "that entrance is not in the game, a smooth photo wall"): the photo model carries the
  canopy's edge down as a wall, 16 m in front of the glass. `PHOTO_CUTS` (malls.js, used by facades.js) now takes the photo walls off every
  centre with a facade, 1.5 m wider than the blocks' cuts, plus `photoCut` (canopy, back notch, garage's south side).
- The tower's west side was open: a wall is drawn down to what stands beside the middle of its edge. build.py breaks every edge where a neighbour touches it.

## The car park house, the way down, the east and south sides built again (26 Dec 2026)
- Martin: "the car park house is built all wrong, one drives through its walls; front and railway side are right, the airport side and the Jazz side are not; the house stands on
  the road in places; the way in is beside the wash before the roundabout; the way down is in the wrong place; the ramps are in the wrong place and the wrong way round."
- **Sources** (all of it measured): OSM's indoor ways and kerb areas (712524996 .. 712526570, 1028778852: doors, lanes, which way each goes), the 1 m lidar's surface (the ramp's roof on the top
  deck, the stair tower) and bare ground (the open ramp's floor, 39.7 -> 38.25), the 10 cm photo (rows of bays; leans 5 m north at deck height), elevations of the photo model for every wall and name
  (`scripts/landmarks/elev.py`: heading 90 = seen from the east). Names only of tenants on ulemiste.ee that day.
- **House**: `garages[0]` with `ramp` = `stackPlan` / `buildStack` in malls.js: one two-way ramp in the middle, foot to the street (x 3157.6), top at x 3121.3, the same on every level;
  up on the right lane, round the north side, up again; down the other lane, round the south side. In and out side by side at z 1547.4..1555.6, a low way out at z 1566.9..1571.3.
  It ends at z 1582.9 (it had been 7 m too long). Outer walls solid from the ground. The old scissor plan (`garagePlan`) has no user left.
- **Way down**: open ramp from the roundabout with a bend (`ulemiste` in src/garage-ramps.json, `through`: its end is open), on inside the house as the `down` ramp to x 3187.
  `own` rows there only cut the map's streets, junction patches and props out (the house's inside, the hall over the ramp).
- **Over the road**: a block with `base` stands on posts (the restaurants' end over the loading street, the offices over the loading bays). What is beside it goes down to the ground.
- `W.groundNormal` in malls.js: in a house of this kind floor and ramp give their own slope. The world's way (heights 1 m either side) looked over the ramp's edge and threw the car up 0.2 m.
- The ramp's side walls are solid higher than they look and begin 2 m up: a car climbed them.
- No entry: sign and line of the low door stand in the wall (public/roadsigns.json, roadbans.json; both generators know the house).
- **Checks**: `node scripts/malls/drive-check.mjs` (every wall closed but the doors, both lanes of the bend, under the restaurants); `python3 scripts/ulemiste/drive.py` (the real car: street -> top deck -> out,
  down and up, the loading street, then 80 places of the outer wall at 54 and 160 km/h). Draws +3 at the centre, triangles +0.1 % (tiers 0 and 4).
- **Guesses**: columns, lamps, the look of the doors to the shops, the underground floor's level (35.6) and its ceiling, words on the yellow board (it is there, its lettering cannot be read),
  the stair under the restaurants. Left out: two names on the restaurants' end and one on the east wall that are on no list today, the crest, bays' slant, parked cars inside.
