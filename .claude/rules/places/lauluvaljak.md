---
paths:
  - "src/lauluvaljak.js"
  - "src/lauluvaljak-data.json"
  - "scripts/lauluvaljak/**"
  - "scripts/landmarks/song.py"
---

# Tallinna lauluväljak

## A new stage from nothing (23 Dec 2026): scripts/landmarks/song.py
- Martin: the old one was "a dumpling". It was the lidar's roof lifted off the map, smoothed; the arch was not an arch. **It is gone** (class, textures, build.py). Models
  `laululava`, `tuletorn`, `raaditorn` of src/landmarks.js now; `src/lauluvaljak.js` keeps only CUTS (flagged `lm`, or the map's cut goes through our model too),
  `clearAt` and `asphaltAt`.
- **What the thing is**: a sheet hung between two arches, a saddle. Front: a steel tube 2 m thick, span 73 m, leaning out over the field, nothing under it. Rear: a white beam on
  the back wall's piers. The sheet sags from front to back (t ^ 1.95 between the arches fits the lidar). Under it the stand, 42 steps of 0.87 m, six stairs, four ways in at the foot, a double
  one at step 24. Both arches end in one concrete foot that runs down to the ground behind. Side walls of limestone with a white beam on them lead to the towers.
- Axes: s along the chord between the feet (+ south), m towards the field, origin 3755.5, -924 (`P( s, m, y )`). All curves are parabolas fitted to the 1 m lidar.
- Check for faces one sees from behind: rays from outside against the baked triangles (0.08 % of 22 600, all at the ground line).
- The fire tower: 42 m, limestone shaft, stair with white landings on the south side, fire bowl, and the Estonian flag on its mast (Martin). The radio tower: three floors of band
  windows to the field, four balconies at the south-east end, three masts.
- Guesses: the back rooms' ground floor windows, the radio tower's yard side.

- The stage built on the square before the stand, the audience of cars on the lawn and the album played there are `src/concert.js`: places/concert.md.

## Rules that stay from 6 Dec 2026
- **Circuits use only roads and paths that really exist on the map** (Martin, 6 Dec 2026). A first "Lauluväljaku ring" laid new
  asphalt over the field and the squares behind the arch; he had it removed the same morning. Never lay a circuit over grass. There is
  no closed loop of public car roads round the grounds (Narva mnt and Pirita tee meet only at Russalka, Mäe is a dead end), so Martin
  chose a lap on the grounds' own paths and squares.
- "Lauluväljaku ring" (id `lauluvaljak`, 781 m, `by`): `python3 scripts/lauluvaljak/lap.py Tallinn.osm.gz` routes it on OSM's paved
  footways / paths / service ways inside the grounds (gravel, wood, steps out; every node once) through `VIA` (north promenade start,
  east curve, south edge, past the stage's south foot, the square behind the arch), rounds the corners (Chaikin x3, at most ~4 m off
  a path's centre, only on squares) and writes `lap` into src/lauluvaljak-data.json (run it after build.py, which rewrites the file).
  No ground or surface hooks: the paths keep their own surface and height. Added only: the start gantry and painted line / grid
  (`edges( i )` reads the path's width from world.surface), tyre stacks on the grass outside tight corners, flags beside the start.
  `python3 scripts/lauluvaljak/check.py` (vite on :5173): every 0.5 m on a path (no grass), widths (narrowest 3.8 m on the field's
  south-west edge path, squares up to 24 m), steps, solids and trees on the line. 6 Dec: 0 grass, 0 solid, 0 trees, step 0.11 m.
- The grounds' paths and squares are all one asphalt (`asphaltAt`, roads.asphaltAt): the base map drew them as light raised
  footways and paving beside the OSM paths' dark asphalt, a second lighter layer showing through (Martin, 6 Dec).
