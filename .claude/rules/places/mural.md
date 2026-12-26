---
paths:
  - "src/mural.js"
  - "src/mural-art.js"
  - "public/tex/mural/**"
---

# The big wall at Ülemiste City: Kalevipoeg with a laptop (Martin, 26 Dec 2026)

- **Where**: the south side of the old factory hall between Suur-Sõjamäe and Sepapaja, over the car park. Photo model: x 3767.8..3983.4, z 1559.0..1556.8, ground 44, edge 68.1 m, so 215 x 24 m.
  That the real painting is on this side is read off its size (214 x 24 m, ERR; the north side is 35 m high), the car park before it and the view from the airport. No photo was compared.
- **What hangs there in real life is SBoy's "Ülemiste Vanake järvekontoris" (Oct 2026). It is his work: the game does not copy it**, and this picture must not be brought nearer to it. It was made
  without looking at his. If he and Mainor Ülemiste give leave and a file, the file can take this one's place.
- **The picture**: src/mural-art.js, drawn in metres: a bog at sunrise, Kalevipoeg cross-legged with a laptop, his sword, the hedgehog with the planks, cranes, a boardwalk. The bake: `python3 scripts/places/bake-tex.py`
  (one texture, the west half above the east half: 3072 x 1240, light levels 1536 x 620). The painter is not in the build.
- **In the game**: one mesh, 4 triangles, one draw. 0.6 m before the wall, because the photo wall is pulled 0.45 m; it starts at 46.3 m, over the cars. Built from 750 m, seen to 1500 m, freed past 2600 m.
- The map constitution's freeze was on (`/api/perf/floor` ok: false): Martin asked for this one himself. Budget gate (`ONLY="Ülemiste seinamaal"` places.py): passed. Not checked on a real GPU.
- Not in the game: Von Bomb's "Ülemiste tüdruk" on the end of the same hall (another artist's work, the same rule).
