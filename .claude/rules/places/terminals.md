---
paths:
  - "scripts/landmarks/terminals.py"
  - "scripts/facades/**"
  - "src/photo-own.json"
  - "src/facades.js"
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

## Next, still plain boxes with a name
D-terminal (rebuilt 2020), Kruiisiterminal (2021), then Nautica and the car dealers.
