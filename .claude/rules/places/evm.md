---
paths:
  - "src/evm-rules.js"
  - "src/evm-data.json"
  - "scripts/evm/**"
  - "scripts/landmarks/evm.py"
---

# Eesti Vabaõhumuuseum (26 Dec 2026)
- Martin: "Majasid ei ole vaja väga detailselt teha, aga see muuseumi territoorium, selle teed peaks tegema korda ja sissesõit ka nagu värava, selle peaks teha detailselt", plus funny
  folk achievements on old Estonian architecture. His order, so it was built with the detail freeze on; cost at the gate and the farms: +2..3 draws, +0..2 % triangles on tier 0, fewer on tier 2.
- **The gate** (landmark `evmvarav`, scripts/landmarks/evm.py `gate`): own axes `E( s, t )`, s along the ticket office's front from its west corner (-5786.5, 646.4), t towards the car park; `gateST` in
  src/evm-rules.js is the same frame. Plan off the 10 cm orthophoto (2023), heights and looks off street photographs of Sept 2026 (looked at, not copied): hipped shingle roof, copper letters,
  posters, bay window, three limestone walls. **The gate's leaves stand open** (in the photos shut) so one can drive in: two openings of 5 m, checked free at 1.25 m from each middle line.
- **The farms** (`evmkesk`, `evmpohi`, `evmlaas`, `evmida`: one landmark reaches 327 m from its middle at most): the map's own blocks with log walls and thatched or shingled roofs, one door and small windows a long side. New
  material kinds in src/landmarks.js: 10 logs, 11 thatch, 12 shingles, 13 weatherboards. **Guesses**: which roof is thatch, every door and window, the two mills' sails (place, size, heading). New and private houses,
  Šveitsi villa and the works yard stay the map's.
- **Paths** (src/evm-data.json from scripts/evm/build.py): OSM's lines, widths read off the orthophoto (scripts/evm/build.py `WIDE`; not visible under trees = 2.2 m), gravel or earth. The map had all 2.4 m wide and the
  untagged ones in paving slabs. `museumWays` changes a chunk's rows as it loads, after every list keyed by counts (walkfix, `ao`); it also turns the yard inside the gate and the walk along the office to paving.
  A footpath has no ghost in the next chunk, so its surface code was 0 for up to 60 m over a seam (grass grip on drawn gravel): `d.mw` fills it here. **The same gap is on every other footpath of the map, not fixed.**
- `clearAt`: no tree within 0.7 m of a path, nothing in the gate. Shop boards of the museum's name are dropped in shopsigns.js.
- Check: `python3 scripts/evm/paths-check.py` (vite running). Known: the path behind Kolu kõrts runs 8 m along the inn's wall (-5657,387), a corner at -5726,229, and a 1.2 m drop at the mill's drain (-5935,203).
- Order: build.py, houses.py (needs `.cache/evm/ground.json`: the terrain at each house, W.heightRaw in the running game), then `python3 build.py evm...` in scripts/landmarks.
- Sutlepa chapel is the churches' landmark (`sutlepa`, scripts/landmarks/churches.py), so it is left out of the farms (houses.py `NOT`).
- Achievements 225..229: `evmkm`, `evmfarms` (24 places, `FARMS`), `evmslow`, `evmlog`, `evmdance`.
- Not checked: a real GPU, a drive by hand.
- Blog: the post waits in scripts/blog/drafts/open-air-museum.md with its pictures (26 Dec had one already): on a free day move it to posts/, the pictures to public/blog/img, set the date, `npm run blog`.
