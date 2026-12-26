---
paths:
  - "src/fleet.js"
  - "src/fleet-data.json"
  - "scripts/models/fleet/**"
---

# Parked trolleys, Elron trains, Lux Express coaches (23 Dec 2026)
- Martin: "otsi nendele trollidele mingisugune mudel Sketchfabist, et tee need trollid ikkagi ilusad ... mitte highpoly". One file, public/models/fleet.glb (0.57 MB), three real models (CREDITS.md) as outer shells of 7 000
  triangles with a texture atlas each; beyond 42 m a light level (0.4 to 2.4 k). Instanced, solid (boxes), numbers and names are one mesh of boards a site.
- `scripts/models/fleet/build.sh RAWDIR`: prep.py (what shows from outside, by a rasteriser in C) -> simplify.mjs -> kinds.py (liveries: bake.py draws straight views of the real model and repaints them by material) -> pack.mjs. Faces turned inside out
  in the raw file are turned by what the view shows (`dress`). Look at /tmp/f/*1.jpg before packing.
- The paint has 0.2 of its own light (emissiveMap): a graphite coach in its own shade was a black block.
- Places: places.py -> src/fleet-data.json. Elron's numbers and names are real pairs (1311 Riesenberg, 1316 Koit, 1324 Apelsin, 1327 Elektra); which train stands on which track is free. The 18 m trolleys are 12 m ones here.
- 26 Dec 2026: Elron's train is a model of our own (flirt.py, pack-elron.mjs into the same fleet.glb; places/railway.md, "The train"). build.sh would bring the old one back: run pack-elron.mjs after it.
