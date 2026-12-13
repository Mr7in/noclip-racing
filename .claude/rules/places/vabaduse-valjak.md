---
paths:
  - "src/vabaduse.js"
---

# Vabaduse väljak

## Vabaduse väljak (7 Dec 2026)
- Martin: the square, the Victory Column, Harjumägi's terrace, the glass hall and bus stop, Jaani kirik, the flags on Vabaduse väljak 10
  and Harju tänav's mouth done properly, plus a viewpoint in the middle ("Vabaduse väljak", the 20th view, index 19, looks at the column).
- src/vabaduse.js, all hand data in the file (OSM ways, the 1 m lidar sheet 588542, the 10 cm orthophoto 588542 of 2023; game x = E - 542000,
  z = 6589000 - N, so the orthophoto's pixel / 10 is the game coordinate). Jaani kirik is built from OSM's building:parts (hall 12 m walls and a
  19.5 m ridge, the nave's clerestory to 24, transept, apse, tower 29 m + spire to 48, buttresses, pinnacles); its map block is cut (CUTS).
- The terrace (21.35), the stairs (21 steps, a straight ramp in physics), the stair well of the passage (14.5) and the car park ramp in its trench
  (19.0 -> 13.4) lay their own ground: `ownY` hooks world.ground / surface, the world's ground is masked there (Malls.addMask: other places can
  add 1 m cells), the base map's pieces there are not drawn (roads.own), the OSM stair "bridge" structure is skipped (structures.js).
  Walls are built from both sides' heights (`wall()`), with a glass railing where the drop is over 1 m; all solid (closest / raycast hooks).
- The square's cover is one canvas texture over the whole place (16 px a metre: slabs, the dark band of the old bastion's outline, the strip of
  setts, the steps down to the glass hall) on a 1 m grid laid on the street surface. The banner is a texture too (Ukraine 10.2 m, Estonia
  15.3 m, 12.6 m high, 0.7 m in front of the facade so the photo facade's own blurry banner stays behind it).
