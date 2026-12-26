---
paths:
  - "scripts/landmarks/dealers*"
  - "src/dealers*"
---
# Car dealers: 25 houses with the brands' names large (Martin, 26 Dec 2026)

Martin: "automargi esindused ... kõik välja ehitada, panna suurelt autode logod peale", then collect a brand's houses to open a car, and bring in Chinese brands (BYD ...).

- `scripts/landmarks/dealers-measure.py` (network) -> `dealers.json`: outline from ETAK by address, roofs off the 1 m surface model cut along straight lines into masses. Then `dealers.py` -> landmarks
  `d-<id>` (`python3 build.py d-elke1 ...`); `python3 dealers.py` writes the point before each door (`at`) into `src/dealers-data.json`. After it `WRITE=1 node scripts/facades/doubles.mjs`.
- `src/dealers-data.json`: name, address, brands of each house, looked up on 26 Dec 2026 (AMTEL's list of dealers, the dealers' own pages, veego.ee). Dealers move often: check before adding a brand.
- `S` in dealers.py: which way the front looks (read off the 10 cm photo), how much of it is glass. `STRIP`: the photo model's old canopy before the front goes. `YARD`: houses newer than the map get their asphalt.
- Names in plain letters on the brand's colours, **no drawn logos** (mall-law.md, article 6).
- Newer than the surface model, height a guess (9.5 m): Amserv (Tuleviku tee 14, opened 1 July 2026), Veho (Läike tee 44), Inchcape Laagri (Pärnu mnt 539). Amserv's front side is a guess too.
- Guesses: glass, cladding colours, pylons, gates; which end of Pärnu mnt 232 is Volvo's and which Omoda / Jaecoo's. Left as they were: Veho's old house at Järvevana tee 11, Viking Motors, Leapmotor (no address
  found), XPENG at Kai 4 (a shop in an office block).
- Perf (26 Dec 2026): draws -5..+0.8 % at Elke, Inchcape and Laagri. Elke's tier 4 triangles once read +13.5 %; two more runs: +0.1 % (what had streamed in differed).
