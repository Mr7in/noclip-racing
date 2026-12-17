---
paths:
  - "src/virugate.js"
---

# Viru gate

## The two round towers at the head of Viru tänav (Kaardipatrull mxmdvche, 17 Dec 2026)
- Martin: "viru tänava algus on teistsugune, vaata pilte ja tee järgi". The city's building model has nothing at the Viru gate:
  the square ran straight into Viru tänav. src/virugate.js builds the two towers (pale limestone walls with loopholes, red tile
  cones, a finial), measured on the 1 m lidar sheet 588542: north (576.0, 5.3) r 2.9, eaves 11 m, apex 16 m over the square
  (7.0 m); south (573.4, 20.0) r 3.0, 10.5 / 15 m. Solid (BVH wrapped into world.closest / raycast like maarjamae.js); `clearAt`
  keeps lamps, benches and trees out (main.js placeClear). Viru tänav (8.8 m clear between them) and the 2.4 m path south of the
  south tower stay free.
- Checked: the mark's camera and two views along Viru tänav, a car driven at each tower stops 5.2 m from its centre, a car down
  the street passes, npm test, vite build.
- Not built: the flower stalls (red-roofed row along the terrace wall south-east of the gate, x 580..644, z ~19..24; the game has
  the terrace wall only) and the third roofed tower behind the south one under the trees (x ~573, z 25..34).
