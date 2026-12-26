---
paths:
  - "src/nomme-*.js"
  - "src/nomme-*.json"
  - "src/road-bank.*"
  - "scripts/nomme/**"
  - "scripts/landmarks/nomme.py"
---

# Nõmme mägi, sild, memorial and market (Martin, 26 Dec 2026)

Martin: the climb from TalTech to Nõmme's centre exactly as it is, "very cool fast bends"; holes there threw the car into the forest. His picks: up to the Pärnu mnt
junction, the bridge red, a car may drive onto the market and the stalls fly (the hall is shut and solid), four achievements. Project doc: `claude/nomme-magi-sild-ja-turg.md`.

## The hill (Ehitajate tee, OSM way 12907)
- **What threw the car off:** the pedestrian tunnel at (-3360, 5200) had a broken grass lid: pits up to 6 m deep on both sides, right behind the kerb. The road also stood
  up to 0.7 m off its height, was level across, and had no railings. The lane-step detector cannot see a pit beside the lanes.
- `scripts/nomme/hill.py` reads the 1 m bare ground: the way's heights (`way-levels.json`, `hand-rows.json`), its lean across (`src/road-bank.json`), and six sheets of ground beside
  it (`nomme-hill-data.json`): footway, kerb, slope. `src/nomme-hill.js` draws them, with stairs, the tunnel's sides and the pipe railings.
- `src/road-bank.js`: a street that leans. The lean goes on **last, just before the mesh** (roads.js `LEAN`): put on earlier, lane-cap and relay level it out again and leave shards at the edge.
  Another street: add a row of axis points to `road-bank.json`.
- `hand-tunnels.json` `"lid": 0`: no grass lid. `crisp.py` mode `"dtm"`: a zone's ground straight from the bare ground, without the 2 m smoothing; `ONLY=<word>` builds some zones only.
- `guardrail.js build( ..., tube = true )`: a two-pipe railing that holds a car as a crash barrier does.
- Driven with the real physics at 60, 90 and 120 km/h both ways, and with the wheel let go in the bends: no flight, never under the road, the railing always holds.

## Bridge, memorial, hall, market: landmarks from `scripts/landmarks/nomme.py`
- Market frame: a along the hall from its north corner at the street, b into the market (`P( a, b )`, both in the script and in `nomme-turg-rules.js`). Sizes: 1 m lidar and 2023 orthophoto.
- **Glehn's memorial is a figure of our own.** The real one (2011) is living sculptors' work: do not make ours more like it. The kiosks' boards say what is sold, no firm's name;
  OSM's shop boards are left out inside the market (shopsigns.js).
- The bridge is drivable: `deckAt` in the rules file is the ground, and **the deck is not in the solid body** (`L.det`): body spheres stuck to it. A deck 3 m wide needs its own
  `groundNormal` too: the world's takes heights 1 m either side and falls off the edge (the wheels then stand on a tilted pad and the car does not move).
- `src/nomme-turg.js`: 64 stalls and six thujas that break (posts with `crash`, pieces in trolley-scatter.js, mended from 300 m away), paving, five jets. `showLoose( on, who )` keeps count
  of who needs the loose pieces, so the stores do not hide the market's.
- Guesses: which kiosk is which colour and what it sells; the roof posts stand in the middle of a roof, not at its edges, so that a car gets through; the stone with Nõmme's flag is left out.

## Achievements 221..224 and Polt
Stalls; memorial, bridge and market on one day; drift laps round the fountain (`fountain()`: 40 % of a lap sideways, since the alley by the café is 3 m wide); orders from the market.
The market is a food place of career.js (`TURG`) with its own menu in courier.js.

## Edges and cost
- Two sheets of the hill meet: the finer one's end row takes the neighbour's heights (rules file), and every rim has an apron of earth a metre out (`flap`, wound to face up, or it is black).
  Without them the sky shows through cracks. The map's own ground is left out under the sheets, so the loading screen waits (`pending`, both modules).
- The six sheets are merged by material (27 draws became 8). Frame count beside main, 26 Dec 2026: on the hill, tier 0, 157 to 179 calls and 241k to 271k triangles; at the market 220 to 229 and
  492k to 512k (Kristiine, the gate's own place: 266 and 671k). On the hill that is over the gate's 3 %, taken knowingly: it stays far under the heavy places. Not measured on a real phone.
- Pictures of it need a wait of a minute on a cloud machine: the hill builds in idle steps.
