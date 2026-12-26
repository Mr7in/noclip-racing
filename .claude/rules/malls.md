---
paths:
  - "src/malls.js"
  - "src/malls-data.json"
  - "scripts/malls/**"
  - "src/airport-deck.json"
  - "scripts/airport/**"
---

# Shopping centres and big stores

**A centre's look (facade, names, doors) follows `.claude/rules/mall-law.md`; read it before building or changing one.**

## Shopping centres and big stores (5 Dec 2026)
- src/malls.js builds Kristiine, Rocca al Mare, Mustika and Ülemiste by hand (Nautica: places/terminals.md) from measured data, plus about 75 other big
  stores (hypermarkets, DIY, furniture, smaller centres) outside the city centre. Data: `python3 scripts/malls/build-malls.py <osm.pkl>
  <dsm folder>` -> src/malls-data.json (osm.pkl from scripts/parking/osm.py; DSM = the 1 m `ndsm_abs_1m_geotiff` sheets around each site,
  absolute heights = game y). Hand settings per centre are in `SITES` (deck hint points, the mapped ramp's way id, portal of the
  underground car park, anchor shops, where the name goes); the other stores are found by OSM tags (`KINDS`, 2 500 m2 and more, not in
  `CENTRE`, not flats). A store with no lidar under it is skipped (the map's block stays).
- Masses: scripts/malls/massing.py cuts the OSM outline into roof terraces from the lidar (peaks of the height histogram, small things
  on a roof folded in). The map's own blocks and photo walls are cut away by convex prisms (`CUTS`, form [ 'P', top, x, z, ... ] in
  src/passages.js; passageCaps skips them).
- Walls: plinth or glazed shop front (where the outside within 8 m is a car park or a street, `f` per edge), cladding, fascia band, a
  parapet; entrances (glass bay + canopy) on long fronts. Names are plain lettering on boards in the chain's colours (`BRAND`), never logos.
- Driving: ground() asks `groundAt`: every deck, garage slab, underground floor and ramp under the point plus the ground itself are
  candidates; the highest at most 0.45 m above yRef wins (a car on one garage level is never lifted to the next), else the lowest.
  The ground does not count over a ramp going down or, for a car below it, over an underground floor. surface() says asphalt there,
  closest()/raycast() know walls, parapets and columns, roads.ceiling() the slab over the car (camera).
- Car parks: roof decks with a ramp measured along the mapped ramp (Kristiine 18.6 + a roof ramp to the 21.8 deck, Rocca al Mare 18.8;
  the ramp's foot is the lidar grade carried back to the ground, no stretch over 14 %, the top turns onto the deck, the terrace gets a
  slot where the ramp still climbs inside the outline); Ülemiste's multi-storey car park (since 26 Dec 2026 with its real
  ramp, places/ulemiste.md; top deck 54.4 m measured, 4 levels); underground car parks (Mustika, Ülemiste) through a portal in the wall and a ramp down inside the
  building, the ground over the ramp hidden with the world's ground mask (joined with the streets' own mask in `applyMask`).
- `node scripts/malls/drive-check.mjs` (in npm test) drives every ramp up and down and the garage to its top deck on the ground hook:
  no step over 0.25 m. Run it after every rebuild of malls-data.json.

## Tondi: Selver and K-Rauta built out (5 Dec 2026, night)
- Martin: "the Tondi area must look good" (Tammsaare tee / Tondi junction: Neste, Olerex, Tondi Selver, K-Rauta, Tammsaare ärikeskus).
  The two big stores were plain photo blocks because OSM gives neither building a name, so the store rule of build-malls.py
  never saw them. They are hand entries in `SITES` now (`tondi-selver` way 26888591, `tondi-krauta` relation 1214786 with
  `holes`: the timber yard is the hole of its outline). Neste, Olerex and the ärikeskus (photo glass towers) were fine as they stood.
- build-malls.py: `ONLY=id,id` builds just those sites and puts them into the published malls-data.json (needs only their lidar
  sheets: here 584540 and 585540; `pip install rasterio scipy`). `style.sign` sets the name board's colour apart from the band
  (Selver red, K-Rauta blue). A board's terrace is the one 1.2 m inside its wall; malls.js judges a board's facing by its bottom
  edge (a board on a low entrance block showed its black back).
- A big store that looks like a blurred photo block: check that OSM names it; if not, add it to SITES with ONLY.

## Tallinn Airport's departures deck (map health scan, 18 Dec 2026)
- Find 3353,2100: the lidar has a flat deck at 44.8 (car park in four fingers, the kerb in front of the terminal, a ramp at each
  end). The map had every street of it on the ground (39) and drew deck and terminal as one solid house with a photo roof,
  the parked cars as lumps on it.
- `python3 scripts/airport/deck.py` -> src/airport-deck.json: one more site of malls.js (pushed into DATA.sites), outline by hand off
  the 2023 photo and the 1 m lidar. `open` block = openDeck: slab, parapets (`n` per edge: 1 none, 2 the terminal's glass front to
  `house`), columns clear of the streets under it, painted rows, the canopy. Ramp kind `bank` = buildBank: solid ground between
  walls, strips across. Ramp.at fills the wedge outside a bend for `bank` (a wide ramp dropped 0.8 m there).
- The map's house is cut off at x 3359 by one prism (`cut`). `deckClear` keeps the map's lamps, signs and trees off the deck and ramps.
- The south ramp starts at 2360, above the slip road into the lower level. That slip road stays 1.5 m under the lidar (the real
  garage has a middle level, not built).
- Checked: box 6_4 554 -> 236 m2, share within 0.3 m 0.787; both ramps in seven lanes, the deck and the streets under it on the ground hook (steps
  under 0.25 m, no wall in the way); drive-check 3330,2220,170 0 / 0 / 0; malls/drive-check; pictures before / after; npm test.
  walls/check.py shows 3.4 m 'steps' where the lower street ends in the ramp's end wall (2115, 2335): it asks the ground 3 m up.

## Kristiine keskus is its own site (22 Dec 2026)
- The `kristiine` site of malls-data.json is replaced when malls.js loads by the one in src/kristiine-data.json
  (scripts/kristiine/build.py), with its own extras (src/kristiine.js): see places/kristiine.md. build-malls.py still cuts its
  own Kristiine; nothing reads it. drive-check.mjs loads KR and the real `kristiineExtras` for its wall walk.
