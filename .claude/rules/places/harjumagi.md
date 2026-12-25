---
paths:
  - "src/harjumagi.js"
  - "src/harjumagi-data.json"
  - "scripts/harjumagi/**"
---

# Harjumägi (the Ingeri bastion)

## The hill's ground and the bastion's three faces from the lidar (Martin, 23 Dec 2026: "Harjumägi")
- Before: the 5 m terrain plus walls.js (find-walls / build-walls) had the bastion as a hill with patchy 1 m ground and wall pieces along its west and south-west faces; the
  north-east face over the car park (8..11 m of limestone) was a bank with a low wall. Now `src/harjumagi.js` (started from src/maarjamae.js, same hooks) lays the hill.
- `python3 scripts/harjumagi/build.py <dem_1m_geotiff sheet 63843>` (bare ground, no trees: scripts/walls/fetch-dtm.py's sheets) -> src/harjumagi-data.json: 1 m cells inside
  `HULL` (by hand: south of Komandandi tee, west of the Victory Column's terrace) where the lidar is 0.6 m+ off the game's raw terrain, grown 3 m; `faces` = the three face
  lines (steepest drop on the lidar; the north-east one is OSM city_wall 48719924); `paths` = OSM footways / paths / steps (scripts/harjumagi/ways.json); `k` = no tree,
  prop or paved area of the map (ground moved 1.5 m+, or by a face).
- **A slanting face on a 1 m grid is a staircase** (first try: voxel blocks with grass tops). So build.py snaps the cells within 3.2 m of a face to the level 4 m inside
  (rampart) or 4 m outside (foot), the step 0.7 m inside the line, and harjumagi.js stands a limestone wall on the line (0.85 m out, 1.45 m in, parapet 0.55 m over the
  rampart, solid), a square pier on the two salient corners, and does not draw the grid's own faces there (`onFace`). Other steps of the grid are earth banks.
- **The base map's paved areas are not `roads.own`'s business but `roads.over`'s**: the car park's paving, whose outline reaches over the wall line, climbed the face as a
  saw-toothed dark sheet until `over` (main.js `roads.over`) took the `k` cells out. The foot within 12 m of a face is ours too (the old bank), drawn as grass: the real
  car park has a verge at the wall.
- walls.js: the map's wall segments on our cells go (`wallGone` through `setWallGoneCity`); their ground correction stays in the terrain and is masked under our cells.
- Paths: ribbons 2.4 m wide on our ground (cells of them were a 1 m zigzag). Trees of the map stay except on `k` cells; they stand at the map's heights (up to 1.5 m off).
- src/vabaduse.js `BASTION` is now only the low piece from the court to x 147.5 (the wedge at 22.3 m).
- Checked: W.ground on a 0.5 m raster over the box (no NaN; top 37.0, rim 31.3, foot 19.4 against the lidar's 37, 31, 19.5), pictures of the north-east and south-west
  faces and from above (headless, by the builder). **Not done:** the west face looked at close, driven with the physics, FPS on a device, the draw count there (about
  9 000 cells = 18 000 triangles more within 600 m; not a layer tiers 0 and 2 leave out), an independent judge, pictures beside photos.
- Open: the top's plaza, kiosks and benches are
  the map's; the tennis courts and the west of the hull untouched; the north slope to Komandandi tee is only as good as its cells (no wall line there).

## Seen through and driven into (Martin, 25 Dec 2026: "Harjumäe bastionid paistavad läbi, korralik no-clip")
- buildGround left out every step over 1.2 m within 14 m of a face ("a spike of the old bank"), on BOTH sides and past the walls' ends, drawn and solid alike. So beside
  the north-east end (144.7,350.8) one looked and drove into the hill, and behind the wall's top (x 88..110, z 366..380, a 5 m deep sunken way on the lidar) the sea showed.
- Now: left out only outside, at the foot (`depthIn` < 0) and 6 m+ from an open end (`endRoom`); `SOFT` cells (3..20 m behind a face) join up over steps to 4 m, in the drawn
  ground and in `lidarAt` alike; a wing wall turns into the hill at each open end (at the north-east end north, where the high cells' edge runs).
- Checked: rays at every 1.1 m+ step of W.ground over the hill and the terrace: 902 without a solid -> 539 (the rest are banks behind the walls and map walls elsewhere in the box);
  driven with the physics at 54 km/h at the wall's end, the low wall and the high wall: it stops at each. Not done: a real device.
