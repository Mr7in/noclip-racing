---
paths:
  - "src/mall-kit.js"
  - "src/malls.js"
  - "scripts/malls/**"
  - "scripts/kristiine/facade.py"
  - "scripts/rocca/facade.py"
  - "scripts/mustika/facade.py"
  - "scripts/ulemiste/**"
---

# The law of shopping centres (22 Dec 2026)

Martin: "It must look the way the real Kristiine looks. Take the shop signs as they are now, look at the photos. Make some logic
or law for how we build shopping centres, so we do the same with all of Tallinn's." Kristiine is the first and the pattern:
`scripts/kristiine/facade.py` (data), `scripts/kristiine/build.py` (site), `src/mall-kit.js` (drawing).

## The eleven articles
1. **Photos first, every side.** At least one photo of each side before a line of code, the newest first. Find out when the
   facade was last rebuilt; a photo from before that is only good for masses. List what each photo proves (side, year, source)
   in the head of the centre's facade.py. A side without a photo is built plain and named under "Not seen".
2. **Shops from the centre's own list, that day.** A name goes up only if it is on the centre's web page today; the date is in the
   head of the file. On a photo but gone from the list: the board stays, empty. On the list but on no photo: it is not put on
   the outside. The photo decides place, size, colour and order, the list decides whether it is still there.
3. **Measured in the building's own frame.** Origin and angle from the 10 cm photo, heights from the 1 m lidar, `frame = { u, v }`
   along and across the long wall. Nothing is laid out in map x / z (Kristiine's diagonal car park came from that).
4. **Clean masses, then the skin.** Where a front will be read (street side, car park side) the lidar's jagged terraces are
   replaced by clean blocks (`FRONT` in Kristiine's build.py); at the back they stay. Blocks carry collision; the skin only
   where a car can reach it (`hard`).
5. **The three things people know it by.** Name them before building and check them first. Kristiine: the dark box with the gold
   folded canopy, the fins, the wall of 24 boards with the red screens and the white tower. If one of the three is missing the
   centre is not done, however much else is.
6. **Names are type, not logos.** Plain letters in the chain's colour (`NAMES` in mall-kit.js) at the place, size and
   order of the photo. No drawn marks, no traced letter shapes, no pictures of logos.
7. **Doors where the doors are.** From the centre's own plan. Every door on the outside, on a parking deck and in a garage has a
   board that says where it leads; the shop with its own door (Coop, Prisma, Rimi) is named on it.
8. **The way in works.** Street -> ramp -> every deck -> down again without a wall, a hump or a hole; bays square to the house.
   `node scripts/malls/drive-check.mjs`.
9. **It costs nothing.** While the freeze of `map-constitution.md` holds, a new facade goes live only if the centre draws no more calls
   and no more triangles than before, on tier 0 and tier 4 (perf gate at the centre itself, both builds, the same machine). Pay for the
   skin inside the same house: the kit puts every one-colour part of the site into its own two meshes (`B.finish`), the
   lidar's jagged roofs are straightened and near-equal levels joined, faces nobody sees go (column ends, copings of
   plain roofs, backs of slats). Kristiine: the house went from 20 draws to 11 against the first version, and no triangle more than the plain house had. No texture files, no new lights.
10. **Judged side by side.** The game is photographed from the photo's own viewpoint, for each photo of article 1, in the game's
    own light. A difference is fixed or written under "Not seen / estimated". Martin is told what is estimated.
11. **Judged with the photo walls on.** The map's photo walls come from R2 and a local preview answers 404 for them, so no test picture showed
   that one hung over Ülemiste's whole entrance; Martin found it live (22 Dec 2026, 23:35). Before going live: `node
   scripts/malls/photo-check.mjs` must say ok for the centre (leftovers go into `photoCut`, a neighbour's own walls into `photoKeep`), then the
   pictures with `PACKS=dist/api/r2/facades/v1 node scripts/malls/photo-check.mjs` run first, on tier 4, so the packs are there.

## How to write a facade
- `facade` is a list of elements in the site's data; mallFacade() draws it. All take the side they are seen from as `n`; runs
  read left to right from outside. `panels` clad wall with joints; `fins` upright blades (colours, a line of light);
  `grid` a wall of name boards by rows; `sign` one name, with or without a board; `glass` shop glazing with posts; `slats` a
  curved screen; `dots` punched holes in a sheet wall; `slab`, `bar`, `quad`, `floor` for the rest (canopies, towers, posts). Add an element type only when a
  second centre could use it.
- A site with `facade` gets no automatic pink entrances and no roof signs; set the blocks' `f` (shop front per edge) to 0 where
  the facade brings its own, or false shop windows show through.
- `style.lift` 0.2..0.25 for a white house: its shaded sides stay white. `onFacade` keeps OSM's shop boards off a centre with a facade.
- The 10 cm photo leans: roofs stand metres off at their height. Take roofs from the lidar; read far walls off the photo.
- `glow: 1` for lit things and for undersides in full shade (a gold canopy was black without it).
- `sign` options: `big: 2 | 3` for letters some metres high (as many times finer in the atlas), `rot: 1` for a name standing upright.
- A front photographed square on: two or three points of it whose place is known give pixel -> metres along the wall (`solve` in
  scripts/rocca/facade.py); every sign is then placed by its pixels, not by eye.
- Text: one atlas a centre. A long name on a small board gets thin: give it the board's whole width.

## Order (by how often players pass and how known the building is)
| Centre | State |
|---|---|
| Kristiine | done 22 Dec 2026 |
| Ülemiste | done 22 Dec 2026 (places/ulemiste.md) |
| Rocca al Mare | done 22 Dec 2026 (places/rocca.md) |
| Mustika | done 22 Dec 2026 (places/mustika.md) |
| Nautica | done 26 Dec 2026 as a landmark (places/terminals.md) |
| Järve | built out as a landmark with its car park, 26 Dec 2026 (places/jarve.md) |
| Magistral, Lasnamäe Centrum, Mustamäe Keskus | plain common look with the right name, 24 Dec 2026 (stores.md); not photo-true |
| Arsenal | the map's photo walls (an old brick factory) |
| T1 | parking house, spiral ramps and south front done 22 Dec 2026 (places/t1.md); the other fronts are the map's photo walls |
| Kaubamaja | done 24 Dec 2026 as a landmark (places/landmarks.md) |
| Viru, Solaris, Stockmann, Foorum | in the centre, not in malls.js at all: photo facades today |
| Selver, Rimi, Lidl, Maxima, Coop, Grossi, builders' stores | done 24 Dec 2026, one look per chain (stores.md) |
