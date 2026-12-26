---
paths:
  - scripts/landmarks/churches.py
  - scripts/landmarks/churches.json
  - scripts/landmarks/elev.py
---

# The churches (Martin, 26 Dec 2026)
- His ask: every church on the map built out, most of all Kaarli kirik, Toomkirik and Niguliste, "et need tornid oleks korrektselt välja ehitatud". A direct order, so built while the
  detail freeze of map-constitution.md was on (the floor said `ok: false`).
- Same builder and runtime as the other landmarks (landmarks.md): `python3 scripts/landmarks/build.py <id>`. `churches.py` holds the specs and the kit: `many` (a body with n flat sides),
  `lantern` (a storey of open arches one sees the sky through), `crossgable`, `gable`, `dome` (`onion=`), `cross` (`orth=`), `vane`, `clock`, `rose`; `simple(...)` makes a small one from a table.
- **Why the towers were wrong**: the map's block (LOD2) has a helm as a lump, lopsided or cut short (Kaarli's spires ended at 71.6 m, really 88), and has no tower at all at Jüri. So `skin( drop=[( axis, heading,
  half width, y )] )` throws away what stands there over y and the tower's top is drawn anew.
- **How it is measured**: `elev.py x z half heading ybottom ytop out.png` draws the photo model square on with the S / y grid the specs use. Heading `a` of each church is in churches.json (rounded to
  0.1 degrees: S is thousands of metres from the origin, so use exactly that number). `ctr( a, S1, S2 )`: the axis seen at S1 from a and at S2 from a + 90.
- The photo model's colours lie: brown helms in it are nearly black on photographs. Colours of Toomkirik, Niguliste, Kaarli, Saha, Randvere, Rannamõisa, Jüri, Paldiski Nikolai and Georgi, Maardu are off photographs.
- A wide `panel` lies up to 0.45 m further out than a narrow window on it (`at( w, h )`): give the window `d=.34` or more, else it is hidden.
- `photo=True` where the block is a lump and the photo model is whole: jaaniseek, kopli, kaitsevae, nevskikabel, pyhavaimukabel.
- `foot` (seen to 4.3 km on the upper levels) only for the tall ones: kaarli, toomkirik, nevski, lasnamae, pyhavaimu, jyri, maardu. src/horizon.js TOWERS has them too; the drone photographs five of them (drone-core.js).
- **Guesses (L1)**: outside the city there is no photo model. psergi, viimsi, viimsivaba, rohuneeme: the shape is measured, the looks and windows are not. Jüri's tower: place from the outline, heights off one photograph
  against the nave's ridge (error of 1..2 m). Sides hidden by trees or neighbours.
- **Left as the map has them**: Püha Katariina (a roofed ruin inside a block), Kolmekäelise Jumalaema, the synagogue (no block), Harkujärve (its block is a lump, no photograph found), Paldiski Panteleimoni, Saue vabakogudus,
  Täis Evangeeliumi, Toompea nelipühi, Keila's small ones, Püha Jüri kabel, Valge kabel, kingdom halls and prayer houses that are plain houses. Jaani kirik is src/vabaduse.js, Keila kirik src/laane.js.
- Wikimedia answers 429 quickly: article pages of et.wikipedia.org with 30 s between requests worked, the search did not.
