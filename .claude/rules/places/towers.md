---
paths:
  - "src/skyline.js"
  - "src/skyline-data.js"
  - "scripts/landmarks/towers.py"
  - "scripts/skyline-test.mjs"
---

# Tallinn's marks: Oleviste's helm, the power station's chimney, and how the spires and the TV tower are seen from kilometres away (Martin, 26 Dec 2026)

## The skyline: src/skyline.js
- Martin: Oleviste must be right "ja paistma välja kaugele", the TV tower "nagu väga kaugelt". Before: a landmark was drawn to 4 km (700 m on the light tiers), then the sky's table drew a grey shape from 3.8 km. At 4 km from
  Maarjamäe nothing stood there; at 6 km from Russalka the TV tower was paler than the sky; on the light tiers nothing between 700 m and 3.8 km.
- Now one mesh (12 marks, 2 144 triangles, **one draw**) with the real outline and colours (`MARKS` in skyline-data.js). It draws a mark **whenever its own model is not drawn**: too far (2.8 km from Kõrge up, 700 m below), or not loaded yet
  (`shown` in main.js asks landmarks.shows / teletorn.tall). Everything is done in the vertex shader:
  - what lies past the far plane is pulled in along the line of sight (same size on the screen);
  - nothing gets thinner than about a pixel, it fades instead (the TV tower's mast at 6 km);
  - the round earth lowers it, and `blocks` (in the horizon's worker, with every new table) says what stands highest on the way (its top and distance, not an angle: an angle went stale when a drone climbed and cut the TV tower in half): a hill or a wood hides the foot, not the spire;
  - haze: the models' own to 2.8 km, thinner after it (exp( -d / 14 km )). On the light tiers what the haze has eaten round it is left out (`skLow`).
- `cap`: the far blocks (25 m cells) and the horizon's table (50 m cells) had a pale box tens of metres wide where a tower stands (most of all at the chimney). Those cells are now no higher than the roofs round them.
- **A new mark**: a row in `MARKS` with the landmark's id, x, z, r; `foot` = metres over the sea where the haze of the ground starts. `node scripts/skyline-test.mjs` (npm test).
- A light tier's drone has its far plane at some 600 m: a mark further off is the skyline's there too, its own model stands behind the plane.

## Oleviste's helm (towers.py `helm`)
- The map's block had half a spire. Drawn anew: eight sides, 12 heights (the photo model is thinner than photographs high up: photographs win), and on each side its own patches of green and brown copper, read off
  `elev.py` at 269, 314 ... 224 and checked against photographs from Toompea and Lai. West and south are brown with a green band at 103..108 m; north and east are green above 95 m and dark below.
- The nave's roof is grey now (aerial photo); on photographs of 2008 it is green.
- Guess: the hatches' exact places above 100 m, the aerials' number.

## The chimney (towers.py `korsten`)
- Brick, round, 1948. Top 93 m over the sea = 90 m over the yard (the lidar model); kultuurikatel.ee's 102.5 m is from the foundation. Widths off the photo model, steel bands every 1.6 m and two galleries off a photograph.
- New material `brick` (kind 14 in landmarks.js and build.py).
