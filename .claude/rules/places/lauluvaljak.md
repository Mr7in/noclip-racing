---
paths:
  - "src/lauluvaljak.js"
  - "src/lauluvaljak-data.json"
  - "scripts/lauluvaljak/**"
---

# Tallinna lauluväljak

## Tallinna lauluväljak: the song stage and its tower (6 Dec 2026)
- Martin asked for the Song Festival Grounds in detail. The Sketchfab model he pointed at (jmihelson, 1f4c4067...) is NOT
  downloadable: it served as the look reference only (white shell, wooden ceiling, light grey choir rows, slim tower). Everything is
  built from measured data: `python3 scripts/lauluvaljak/build.py <folder with the DSM sheets 589545, 590545, 589546, 590546
  (+589544, 590544)>` -> src/lauluvaljak-data.json (shell height grid above the ground, rim, back curve, legs, tower, stair tower).
  Heights are stored above the ground (the ground under the stage is a Laplace fill of the open ground round it), so the game lays
  them on world.height().
- src/lauluvaljak.js: the shell is the OSM outline (way 779419887) triangulated and lifted to the lidar roof (smoothed, sigma 1.7;
  within 6 m of the open front the roof rises straight to the rim: the lidar's last metres mix the roof with the stage floor, OSM's lip
  lies 2..3 m beyond the lidar's), sheet roof on top, wooden ceiling under it, the rounded rim along the front running down to the two
  feet, the two legs (lobes) closed to the ground, the back wall with a glazed band. Choir stand: 22 level rows between the lip and the
  back curve, aisles every 8th strip, held 2.4 m under the shell at the tips. Fire tower (OSM 551329613, lidar 41 m): piers, landings,
  glazed lookout, fire bowl. The white stair tower at the south foot (lidar box) and the beam from the shell's north tip to the tower
  (lidar about 7 m up). The map's blocks of the stage and tower are cut away (`CUTS`, prisms, world.js passages); trees and street
  furniture inside them are cleared (`clearAt` as world.treeClear and roads.clearAt).
- Collision: one BVH mesh (`solidGeo`: back wall, legs, low roof, rim near the ground, the first stand rows, towers, beam columns),
  hooked into world.closest / raycast like the shopping centres.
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
- route.py / build-tracks.mjs take `ONLY=id,id`: route and rebuild just those circuits, every other entry of tracks-data.json stays.
- Pictures: view.py at "3775,-925,75,100,10,10" (the stage from the field) and "3755,-920,130,250,20,10" (from behind).
- Second pass (6 Dec 2026, Martin: the arch must be drawn very well, a music event will be held there). Look reference: the
  photogrammetry model on Sketchfab (jmihelson, 1f4c4067..., viewable in the built-in browser's embed, not downloadable).
  The roof is no longer the raw lidar: `this.roofAt( u, s )` is a smooth surface between the back eave (backPoly, Chaikin) and
  the rim (lip between the two corners), he + ( hr - he ) * s ^ p with p fitted per strip to the lidar (16.6 m at the back,
  30.4 m at the rim). Under it the golden pine ceiling (boards along the shell, emissive map so it reads in the shade) with
  battens. The back is the curved glass front of the backstage block: limestone ground floor with windows, white band,
  two storeys of glazing in mullions and transoms, a pillar every 5.6 m, the eave's white fascia. The rim is a big rounded
  white beam. The lobes at the ends stay lidar, smoothed (ten passes), as open shells (white underside, walls only where
  they come under 2.6 m). The stand: 30 light rows, four tunnel mouths and the conductor's box. The fire tower is limestone
  piers round a glazed stair; the stair block at the south foot is a white frame with glass (its map block is cut now);
  the north wing's back wall to the tower is limestone with a white coping (it was a beam on two columns).
- The grounds' paths and squares are all one asphalt (`asphaltAt`, roads.asphaltAt): the base map drew them as light raised
  footways and paving beside the OSM paths' dark asphalt, a second lighter layer showing through (Martin, 6 Dec).
