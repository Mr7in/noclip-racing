# Map sweep: the robot drivers

Stage 1 of the "agent army" (Martin, 9 Dec 2026): scripts find what is broken, at no token cost; agents only fix.

    npx vite --port 5173 &                      # needs public/city (node scripts/fetch-city.mjs)
    python3 scripts/sweep/sweep.py              # whole map, ~1 000 tiles of 750 m, about 1.5 h on 2 cores
    node scripts/sweep/report.mjs               # clusters -> .cache/sweep/issues.json, summary.json, report.html

Each tile is saved on its own (.cache/sweep/tiles), so a stopped run continues; `FORCE=1` runs everything again,
`python3 scripts/sweep/sweep.py x,z ...` runs only the tiles holding those game points (check a fix with that).

What the probe (probe.js, inside the game page, rendering off) does per tile: rolls every car road (kinds 1..3) at 0.5 m on
world.ground() and the street hooks, and drops the car with the real physics at 6 random road points for 2.5 s.

| type | meaning |
|---|---|
| fell | the car falls through the ground |
| water | water under a car road |
| hole | a deck's surface missing or 0.6 m off |
| flip / launch / stuck | physics drop: car on its roof, in the air 0.35 s, moved under 1.2 m |
| solid | building, wall, pier or parapet on the centre line at bumper height |
| narrow | the same in the outer lanes |
| step | the surface breaks (second difference over 0.5 m > 8 cm) |
| seam | a step on a 250 m chunk edge: two chunks disagree on the height |
| crest | a car leaves the road below 140 km/h (arterials) or 105 km/h (streets); value = that speed |
| dip | the road bends up hard (bottoming) |
| tilt | the carriageway leans more than 8 % across |
| low | headroom under 3.2 m |
| grass | lawn under a car road's centre |
| load | a chunk never finished building |

Score = type weight x road kind (arterial 1.6, street 1, service 0.35) x size. `clean` in summary.json is the share of road
not covered by a cluster scoring 1 or more: the number to push towards 90 % and beyond.

Known false finds: narrow / solid on service roads that run along a wall in OSM (yards, garage mouths) score low on purpose;
crest values next to a deck end can be the probe reading the ramp. Look at a cluster before fixing it:
`python3 scripts/bridges/view.py PREFIX "x,z,40,40,20"`.
## Sprint 2 quality dashboard

With the packed city and paint files present, run:

    node scripts/paint/paint-audit.mjs --check > paint-review.json
    python3 scripts/sweep/bridge-check.py
    node scripts/sweep/quality-test.mjs
    node scripts/sweep/quality-audit.mjs --scan
    node scripts/sweep/quality-dashboard.mjs

Open .cache/sweep/quality/dashboard.html. The map-regression CI artifact contains the report and machine-readable findings. Filter by category, severity or coordinates. Select a paint pair and load the Maa- ja Ruumiamet WMS orthophoto with its two polygon outlines. A failed photo request is explicitly unavailable. The screenshot for the three near-identical marking pairs in chunk 534750_6588000 is in evidence/534750_6588000-ortho.jpg (WMS EESTIFOTO, 18 Dec 2026, BBOX centred at E 534751.57 N 6588167.79, 20 m square). The retained polygons are the first three; the removed copies differ by at most 5 cm in each coordinate and cover the same paint. No other paint is removed.

The sweep applies packed deck extension and matching walkfix indices. It detects pavement triangle centroids and boundary edges intruding into nominal ground-road footprints, plus junction height disagreement. It does not evaluate arbitrary client overrides or prove that a pavement boundary became a physical kerb. Zero-area triangles are counted rather than reported as road defects. The bridge sweep is supplemented by a nearest-segment check, not an automatic bridge repair. Muuga way 36160 has an explicit DROP_WAYS runtime override noted in the report. Intersection and sidewalk candidates require rendered screenshots, aerial images and drive tests before geometry edits. Do not equate candidate count with confirmed defects.

The junction fallback now checks level before suppressing kerbs or fallback lines. A ground road keeps its kerb when the only disc at that position belongs to a bridge or tunnel.
