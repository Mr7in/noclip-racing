---
paths:
  - "scripts/stores/**"
  - "src/chain-kit.js"
  - "src/trolleys.js"
  - "src/trolley-scatter.js"
  - "src/stores-data.json"
---

# Food and builders' stores (Martin, 24 Dec 2026)

"All the bigger centres and shops in Tallinn, Keila and on our map: built out, the right name on them, the car parks right, and the places
where trolleys go back. People drive there a lot, so they must be recognisable."

151 houses, one look per chain: Selver, Coop, Maxima, Lidl, Rimi, Grossi, Bauhof, K-Rauta, Bauhaus, Depo, Espak, Decora, Ehituse ABC,
Magaziin, and one plain look for smaller shopping centres. 127 trolley shelters at 97 of them.

## How it hangs together
- `src/stores-data.json` (scripts/stores/build.py) has the masses, the front wall, the door, the trolley bays. `src/chain-kit.js` is the look:
  `CHAINS` (colours, recipe) and `LOOKS` (a centre somebody has a photo of). `STORES` joins the sites of src/malls.js; roofs, visibility,
  collision and the name atlas are malls.js's own.
- Names are plain lettering in the chain's colour, never a drawn logo (mall-law.md, 6).
- A store **replaces** the plain box of the same id in malls-data.json. `GONE` in malls.js also drops a box with nothing in its place: Arsenal
  keskus is an old red brick factory and the map's photo walls show it better.
- Shops on the ground floor of flats and offices are not sites: photo wall and the board of shopsigns.js.
- `src/trolleys.js`: pipe frame, clear walls, a blue board "KÄRUD", nested trolleys; two draws a store, seen within 170 m. It stands in stalls
  taken out of public/park, square to the row and open to the aisle; `onShelter` keeps street furniture off it.
- Draw cost: roofs and plinths are merged into the body (`d.store` in mall-kit.js). Keep it so: the freeze of map-constitution.md holds.
  Names and lit panels only within 380 m, nothing behind the fog's end (malls.js `update`). Gate, 24 Dec 2026: Tähesaju -24 calls, Tondi -15,
  Ülemiste level, Mustamäe +12 (tier 0) and +15 (tier 4), inside `ALLOW`; triangles at Tähesaju on tier 4 +6.5 %.

## Order of the scripts
`sites.py` → `plan.py` → `fetch.py` → `lots.py` → `lots-rule.py` → `shelters.py` → `shelters.py cut` → `build.py` → (`photo-check.mjs` with `JSON=`)
→ `photocut.py` → `build.py`. Then `node scripts/stores/check.mjs` (in npm test).
- **After every `scripts/parking/plan-parking.py` run: `lots.py`, `lots-rule.py`, `shelters.py cut` again**, or parked cars stand in the shelters.
- What a person read off a photo is in `hand.py` (FRONT, DOOR, BAYS, LOW, LABEL, SKIP ...), never in the output file.
- The map's own LOD house stands outside a 0.7 m cut (Bauhaus): cuts are 2.4 m, less the neighbours. An OSM `building=roof` porch is
  a house of its own (Sikupilli's grey cube): `roofs` in plan.py cuts it.
- `shell-check.mjs` (in npm test) finds what is left of the map's own block before a front wall; `JSON=scripts/stores/shellcut.json` writes those
  porches as cuts, then `build.py` again. `ALL=1` lists houses built against a store too: those stay.
- Pictures: wait until the chunk is loaded (30 s on a software renderer); until then the far city's plain block stands there and looks like a fault.
- `photo-check.mjs` still lists places at stores; those left were judged to be the house next door.

## What is measured and what is a guess
- Measured: outlines (OSM), roof heights (1 m lidar), 22 shelters (OSM), 38 shelters and most stalls (10 cm photo).
- Guess: 67 shelters stand by rule; 87 stores have no mapped door, so the front is the long wall before the car park; houses newer than the 2023 flight have a
  height by chain (`guess`: Keila keskus, Lidl Keila, Linnamäe, Mustamäe tee, Vesiveski ...); lots-rule.py's 292 stalls (Keila keskus and others).
- Looked at, not copied: ERR (Sikupilli Coop and its trolley house 2026, Depo 2020/21, Selver 2025, Maxima 2018/20, Bauhof 2013/18, Lidl 2021),
  Merko (Bauhaus 2017), Rimi Peterburi (ERR), keilakeskus.ee, tabasalukeskus.ee, the chains' own sites for colours.
- Järve is a landmark now (places/jarve.md). Not photo-true yet: Lasnamäe Centrum, Magistral, Mustamäe Keskus, Sikupilli, Viimsi (plain look, right name). The second Depo
  (Lasnamäe) opens in spring 2027. Prisma became Coop in autumn 2026.

## The shelters break (Martin, 24 Dec 2026)
- "One must be able to drive through them so that the trolleys fly apart": a line of trolleys flies at 4 km/h, the whole frame comes down at
  14 km/h (`crash` on the post, vehicle.js, beside the tyre stacks); slower, the frame is a wall. A shelter takes 10 % of the speed, a line 4 %.
- What broke leaves the store's merged mesh (its corners collapse) and flies on in `src/trolley-scatter.js`: two shared InstancedMeshes, 160 trolleys
  and 144 pieces, not drawn until something is broken. A trolley on its wheels rolls on, the car kicks what lies about. They do not meet walls.
- `mend()`: whole again once the car is 300 m from the store (Ülemiste 450 m). Ülemiste's own shelters are the same ones now (ulemiste-lot.js).
- Achievements 202..205 (group Lammutustööd): trolleys, shelters, most trolleys in 10 s, shelters of different chains. `scripts/stores/trolley-test.mjs` in npm test.
