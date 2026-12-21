---
paths:
  - "src/map.js"
  - "src/map2d.js"
  - "src/map2d-worker.js"
  - "scripts/map2d/**"
  - "public/map2d/**"
---

# The 2D map: minimap, big map, intro maps

## The game's own map style: Asfalt, dark and light (19 Dec 2026)
- Martin: the maps should lose the Maa-amet look without losing detail, in a dark and a light mode. Out of four styles drawn
  from the game's data (artifact "Tallinn Racing: kaardistiili 4 varianti": Asfalt, Joonis, Linnaplaan, Neoon) he picked
  **1, Asfalt**: neutral ground, the street hierarchy by lightness, main roads (way kind 1) in the game's yellow.
- **No outside tiles any more.** src/map.js keeps the old L-EST tile grid, zoom levels, cache and parent-tile stand-in, but a
  tile's picture comes from src/map2d.js `renderTile` (256 px, `THEMES.dark` / `.light`), drawn in a worker
  (src/map2d-worker.js, OffscreenCanvas -> ImageBitmap) so a new tile costs the game no frame. Without OffscreenCanvas the same
  code runs on the main thread, one tile every 30 ms. Requests wait in `pending` and go out four at a time, the latest draw's
  first, nearest the centre first; a tile nobody drew for 4 s is dropped.
- Data: `python3 scripts/map2d/build.py` -> public/map2d (about 10 min on two cores, 40 MB, 1 163 files; in git like
  public/ground). **Run it again after every new map version** (it reads public/city). Three levels, Int16 streams
  (format at the head of build.py, read by map2d.js `parse`):
  `d_<px>_<py>.bin` per km2 in 250 m buckets (zoom 11..15: streets, base map surfaces, building roofs in six height steps,
  trees, rails, water, house numbers), `m_<X>_<Y>.bin` per 4 km (zoom 9..10: no paths, buildings from 60 m2), `o.bin`
  (zoom 5..8: main streets and streets, rails, water). A feature is written into every bucket its box touches, so a tile is
  drawn from the buckets under it alone (plus a 10..30 m margin for trees and stroke widths).
- Building outlines are the union of the roof triangles of the chunk's building mesh; the height step is the mesh's height
  inside the outline's box / 5 m. A 250 m bucket with more than 500 trees gets a canopy outline instead of single trees
  (forests would be megabytes of dots). The sea is the terrain model under -0.2 m plus public/sea-shallows.json; lakes and
  rivers are the chunks' `wt`.
- Text is not in the tiles (it would be cut at tile edges): map.js draws the street names over them from city/streets.json
  (one label at the middle of each named line, longest first, with a simple collision test) and, closer than 1.5 px/m, the house
  numbers a zoom 14+ tile sends back with its picture.
- Theme: `setMapTheme` / `mapTheme` (map.js), one for all maps, store `mapth`, the half-disc button `#bm-th` on the big map.
  A theme change empties the tile cache. Event `map-theme`.
- What the 2D map does not have: the runtime fixes roads.js applies to chunks (hand widths, way moves, hand islands), the
  hand-built places (lauluväljak, stunt park, harbours' quays), bridges as such. Add them in build.py if one is missed.
- Seen headless at 1280 x 720 and 390 x 844: minimap, big map at four zooms, both themes. **Not seen on a real phone; the
  main-thread path (no OffscreenCanvas) was not run.**
- src/devmap.js (tallinn.racing/map/dev) still uses the Maa-amet photo: fault marks are judged against the real picture.

## Smooth minimap, the red arrow, cards on the markers (20 Dec 2026, afternoon)
- Martin: the minimap stutters; his own arrow is as yellow as the main roads; a marker should say what it is under the cursor or
  the crosshair.
- Measured on the benchmark's drive at 130 km/h (45 s, headless): 39 redraws, 5 of them (8 at 2x pixels) with blown-up stand-in
  tiles; now 12 and none. A redraw's JS was never the cost (under 5 ms), the picture jumping was.
- renderMinimap: the canvas is 240 % of the frame (index.html `#mapframe canvas`), drawn again after 35 % of the frame's width; its
  centre is rounded to the map's own pixels, so two pictures in a row lie exactly over each other; `prefetchTiles` (map.js) keeps the
  9 x 9 tiles round the car (7 x 7 on touch) drawn, behind whatever a map on screen waits for; a new tile redraws the minimap only when
  its last picture was `partial`; it follows `vehicle.vpos`. `miniStamp` = what can turn grey or vanish (found places, badges,
  crates): add a new kind of marker's count there, or it stays up to 70 px of driving out of date.
- The whole map as tiles would be ~500 MB of pictures: not kept. The data under them (public/map2d) is cached a day (_headers).
- You are red with a white edge on every map: `ME_COL` in map.js, `#minicar` and the legend's `i.me` in index.html. All three together.
- `TileMap.hit( px, py )` finds the marker under a point over draw()'s own layers: **a new layer of markers goes into both**.
  main.js `bigHover` / `hoverText` fill the card `#bm-hover`; `hov.by` is 'mouse', or 'cross' (the middle of the map) after the pad,
  the arrow keys or a finger moved the map. A marker needs `name` (the mark functions give it).
- Seen headless at 1280 x 720 (both themes, every kind of marker) and 390 x 844. Not on a real phone or with a real pad.

## Service markers: one shape and glyph each (21 Dec 2026)
- Martin: on the minimap food places and workshops could not be told apart (small, tan vs orange discs). `drawPoi( ctx, kind, x, y,
  scale, done )` in src/map.js draws every service marker: fuel a yellow square with a pump, charging a green square with a bolt,
  wash a blue drop with waves, workshop a dark hexagon (nut) with an amber edge and a spanner, food a red-orange disc with fork and
  knife, part crates a magenta strapped box (was the fuel stations' yellow). A dark halo under the white edge reads on both themes.
  Grey when visited, the shape stays. `mini.ico` (1.5 on touch, 1.25 else) and `big.ico` (1.2) scale them. The big map's legend
  draws its swatches with drawPoi (main.js poiSwatch), so a new service kind goes into POI_COL, drawPoi and LG_ROWS.
- kinds.js colours follow: charge #22e07a, wash #2f9bff, food #ff4a1c, shop #b8c2d0 (steel in the menus; the map's nut is dark).
