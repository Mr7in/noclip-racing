---
paths:
  - "src/teletorn.js"
---
# The TV tower's entrance: ramp, gallery, grass roof

## The ramp, the gallery and the roof from the lidar (map health find 8293,-3992, 18 Dec 2026)
- The game had flat paving and lawn before the tower. Really a concrete ramp climbs from the square (24.6 m) to the tower's foot (29 m) between parapets, a gallery at
  ground level runs beside it under concrete beams, and east of that lies a building under a grass roof (29.6 m at the gallery, down to the lawn by the east road).
- `src/teletorn.js`, built as tammsaare-ramp.js: edges as lines over z off the 2023 photo, heights off the 1 m lidar (`rampY`, `roofY`, `ROOF`), world.ground / surface hook, walls and
  beams solid (BVH), the world's ground masked under it (`maskCells` -> malls.addMask), `ownAt` / `clearAt` in main.js (base map paving out, no trees or lamps).
- The paved ring round the tower (way 34474) stays free: the roof ends in a curved wall 29.4 m from the tower's axis (`RR`).
- scripts/terrain/zones.json `set` 24.6 at 8297,-4008: the 5 m terrain model kept a 2 m heap there.
- Checked: ground along the ramp, the roof and the gallery (no step), steps.py 0, boxes 16_-8 179 -> 12 and 16_-9 0, pictures. Not driven with physics. The gallery's glass and the doors are not built.
