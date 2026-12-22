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
