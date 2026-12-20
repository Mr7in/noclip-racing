---
paths:
  - src/pakri.js
  - src/pakri-data.json
  - scripts/pakri/**
---

# Pakri cape: the lighthouse, the klint, the houses, 26 wind turbines (20 Dec 2026)
- Martin: "ehita välja Paldiski tuletorni koht", the houses right, "vana bunker panga peal", the viewpoint shot from far out at sea, and the turbines
  ("väga oluline landmark"). src/pakri.js. Sources: OSM (outlines, turbines), 2023 orthophoto (kaart.maaamet.ee WMS EESTIFOTO), 1 m lidar, photographs on Commons 2011..2025.
- **The klint**: scripts/pakri/build-pakri.py (what it needs is in its head) -> public/pakri/klint.bin (16 000 triangles, 900 slabs, the heights of our cells) and
  src/pakri-data.json (`own`: rows of 1 m cells; `turb`). From 39 180 W round the tip to z 6760. Cells the simplified mesh does not cover whole stay the world's (else sea shows through the lawn). It takes 11 m of the top because the 5 m terrain sinks
  towards an edge over about that far; 5.2 m clear of every street's centre line. W.ground follows the lidar in our cells and runs into the world's ground over 3 m; `rim()` lays
  the mesh's inland edge on the drawn ground once the streets of that square are in. walls.js drops the klint's lidar walls there (`wallGone`), their ground correction stays.
- The rock is coloured in the shader by height (limestone, green glauconite, dark shale, pale sandstone, rubble where it is not steep). rockTex: G = beds, B = rubble.
- **The lighthouse** (OSM centre, ground 25.1 m, 52.4 m to the vane): profile read off photographs, the paint flaked off on the south-west as in 2025, red on the north-east.
- **The "bunker" on the edge is the stump of the old lighthouse of 1760** (8.6 m, lidar). The border guards' observation bunker that was a viewing platform fell into
  the sea in January 2024 (ERR): not built. The Soviet fire control tower (12.2 m, lidar) stands in the woods at -39632,6216.
- **Turbines**: 8 Nordex N90 (hub 80 m, OSM), 18 GE 2.5-100 (rotor 100 m; the hub, 85 m, is an ASSUMPTION). Two instanced draws, the rotors turn in the vertex shader.
  They and the lighthouse have a haze of their own (`farSeen`): the light tiers' fog ends at 560 m and would hide them; only their foot goes into it.
- `SHOT`: a viewpoint with its own camera (game.shots[ name ], modes.js `cine.shot`, main.js updateCamera). The fog is pushed out for its length and the light pillars hide.
- The yard's drives (ways 1003298, 1004451, 1012971) are dropped, gravel instead (surface 3), so a trip to the viewpoint lands on Majaka tee, 55 m from the pillar.
- Not right or not known: the mast is 36 m by eye (the photo is blurred there), the houses' window places are from three photographs, the sides nobody photographed are guessed.
