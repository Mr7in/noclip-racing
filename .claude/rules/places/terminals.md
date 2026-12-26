---
paths:
  - "scripts/landmarks/terminals.py"
  - "scripts/facades/**"
  - "src/photo-own.json"
  - "src/facades.js"
  - "src/cruise*"
---

# One house, one drawing; the A-terminal (Martin, 26 Dec 2026)

"I still see quite a lot of places where the 3D model and the photo on it conflict. We should draw out the public buildings: the A-terminal, shops, all such. It is ugly to look at."

## The rule
- **A house the game draws itself has neither the map's photo nor the map's plain block any more.** The photo model is another model than ours: it stands up to 4 m off, so a cut along our
  outline left canopies, fronts and end walls hanging before the drawn house. On 26 Dec 2026 that was so at 80 of 286 drawn houses (photo, plain block or both).
- `WRITE=1 node scripts/facades/doubles.mjs` finds the map's houses that are ours and writes them, triangle by triangle, to src/photo-own.json; facades.js folds the photo away, world.js leaves the block
  out (it is solid too). Houses next door are other pieces of the mesh and stay whole. **Run it after every new or moved site, store or landmark, and after a map build** (`--stale` in npm test fails otherwise).
- It keeps a map house that reaches more than 4 m past our outline: something there was not drawn by us. `node scripts/facades/doubles.mjs` lists those ("stays"); the ones worth a look: euroopamaja, margareeta,
  linnahall, purje, w26908368 (Järve), w26893702 / w424601612, w232060060, w323756189, w215351369.
- The airport is left out on purpose (`KEEP`): its terminal is the photo.
- Judge with the photos on: `node scripts/perf/serve.mjs <build> 4190`, `URL=http://127.0.0.1:4190/ python3 scripts/bridges/view.py`.

## A-terminal: scripts/landmarks/terminals.py
- Landmark `aterminal`, from nothing, in the building's frame (heading 295.3). Plan, heights, windows and lettering are measured on the photo model (elev.py square on, 24 px a metre).
  It took the place of the box `a-terminal` in malls-data.json. The port's office beside it (Sadama 25) is the map's photo house again.
- 3222 triangles; against the box 8..10 draws less and +0.1..0.6 % triangles in view (tiers 0 and 4).
- **Guesses**: the three street doors, how deep the ground floor stands back, the round stair towers' depth, the panes' division, the roof's plant. Left out: the covered slope from the second house to the ship, blurred signs under the canopy.
- No photograph from the street was found; the sources are aerial. The new terminal (planned from 2028) is not built.

## Kruiisiterminal: landmark `kruiis`, src/cruise.json, src/cruise.js, src/cruise-rules.js
- Its outline, roof promenade (9.3 m), hole and great stair come from the 1 m lidar and the 2023 orthophoto: src/cruise.json, read by the builder and by the game, so the picture and the ground agree.
- **A car drives up the great stair, along the promenade and under it.** Checked with the real car: stair up and down, the whole promenade, the quay below. `LM.floor` marks a landmark with a floor: src/landmarks.js leaves
  what faces up there out of the solid and ends its walls 0.7 m lower. The stair's lowest 4 m of side wall is a detail, a car starting up straddles both sides.
- The map's footbridge decks inside the outline go (`deckGone`), and so must their posts (`DROP_PIERS`): unseen, they stopped a car on the promenade.
- Not solved, the same before: a car wedges on the map's narrow footbridges at both ends (e.g. 1251,-1170 and 1540,-1387).
- Guesses: the hall's inside, benches, lamps, the playground's balls.

## D-terminal: landmarks `dterminal` and `dpark` (its car park)
- Frame heading 21. Heights and plan off the photo model, looks after news photographs of 2020 and 2022 (looked at only). Names are plain type, no logo is drawn. The ground floor to the quay is open: one drives under it.
- Guesses: the screen's grid spacing, the inside of the ground floor, the car park's mesh, the columns' places. Left out: the long gangways past their first span, the car park's inside (not drivable), the sloping way on its side.
- Draws against the boxes: -2 % at both terminals, triangles +0.2 % at most (tiers 0 and 4).

## Nautica: landmark `nautica` (26 Dec 2026)
- It took the place of the mall site. Three silver ends of folded triangular cassettes (`folds`: two tilted triangles a cell on the flat wall, no texture), blue-framed windows cut into them (`cut`), a dark box between with
  the blue canopy. Plan and fronts off the photo model square on (headings 45, 135, 225, 315), looks after the architect's and ERR's photographs of 2017.
- Names: only shops that hang there in the photographs and stand on nautica.ee/en/shops on 26 Dec 2026. H&M, Rimi, Jysk, Deichmann, Sportsdirect, Südameapteek, Olympic Casino.
- `L.named = 1` keeps OSM's shop boards off a landmark whose fronts carry their own names (src/shopsigns.js `onNamed`): Nautica, D-terminal, Kruiisiterminal.
- Not seen: the north-west wall behind the hostel and the yard on the street side (plain). Guess: door leaves, window divisions, the size of a cassette. Left out: the N mark, the sign pylon at the crossing.
- Draws -4.3 % / -2.3 %, triangles +0.3 % / 0 % (tiers 0 and 4).

## Looked over the same day
Euroopa maja, Paks Margareeta, Linnahall, Pirita purjekeskus: from one or two sides each, no photo wall over the drawn house. Nothing changed there.

## Next, still plain boxes with a name
The car dealers (Järve keskus is done: places/jarve.md) (Auto Bassadone x2, Audi, Auto 100, Inchcape, Viking Motors, Moller, Veho, Eurost). They have no double walls, only a plain look.
