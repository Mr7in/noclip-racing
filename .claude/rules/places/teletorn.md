---
paths:
  - "src/teletorn.js"
  - "src/teletorn-tower.js"
---
# The TV tower: the tower, its yard, the entrance

## The ramp, the gallery and the roof from the lidar (map health find 8293,-3992, 18 Dec 2026)
- The game had flat paving and lawn before the tower. Really a concrete ramp climbs from the square (24.6 m) to the tower's foot (29 m) between parapets, a gallery at
  ground level runs beside it under concrete beams, and east of that lies a building under a grass roof (29.6 m at the gallery, down to the lawn by the east road).
- `src/teletorn.js`, built as tammsaare-ramp.js: edges as lines over z off the 2023 photo, heights off the 1 m lidar (`rampY`, `roofY`, `ROOF`), world.ground / surface hook, walls and
  beams solid (BVH), the world's ground masked under it (`maskCells` -> malls.addMask), `ownAt` / `clearAt` in main.js (base map paving out, no trees or lamps).
- The paved ring round the tower (way 34474) stays free: the roof ends in a curved wall 29.4 m from the tower's axis (`RR`).
- scripts/terrain/zones.json `set` 24.6 at 8297,-4008: the 5 m terrain model kept a 2 m heap there.
- Checked: ground along the ramp, the roof and the gallery (no step), steps.py 0, boxes 16_-8 179 -> 12 and 16_-9 0, pictures. Not driven with physics. The gallery's glass and the doors are not built.

## The tower itself and its yard (Martin, 20 Dec 2026)
- The map had a brown prism 75 m wide. src/teletorn-tower.js: `buildTower` (seen from 4 km, `teletorn.tall`; its `fine` mesh, railings, bars, dishes, round windows, only within 800 m) and
  `buildPlace` (near, in `teletorn.group`). `CUTS` takes the map's blocks away (world.js), farcity.js lays the tower's far cells flat, `SHOT` is the viewpoint's camera (game.shots.Teletorn).
- Heights over the foot (24 m): concrete shaft r 7.6 -> 4.1 m (teletorn.ee: 15.2 m across at the foot, 8.2 m at 140 m), neck rings 150..159, bowl 158..168, view floor 170, open terrace 175 (`DECK`, drivable width
  `WALK` 11.7..16.8 m), red steel 178..193, mast to 314 with its bands read off an air photograph.
- The bowl's radius is 17 m: 16.2 from its shadow on the 2023 orthophoto, 17.3 from the air photograph. The tower's site says 38 m across; no photograph bears it out.
- The podium: r 25.2 round 8307,-3940, roof 35 m (1 m lidar). The old notes' 26.4 round 8309,-3939 (`C`, `RT`) is still what the ramp is cut to.
- From the 2023 photo: coolers, ducts and dishes on the podium, the technical house with its red steel frame, the garage row, two stores, the caged coolers, the concrete cable duct on posts, the playground's
  pads and dome, three banners. The wall by the square carries TALLINNA TELETORN (Commons photo).
- ASSUMED: the podium's outer wall (two glazed floors between pale pillars: only seen from inside on photographs), the duct's legs, the sides of the outbuildings.
- Solid: podium, shaft to 90 m, outbuildings, duct. Nothing up on the podium's roof or the terrace can be driven on yet: that comes with the minigame Martin picks (project doc claude/teletorn.md).
- Cost: about 36 000 triangles and 8 draws beside the tower. Checked: npm test, build, rays against the solids, pictures on tiers 0 and 4. Not driven, frame rate not measured on a device.
