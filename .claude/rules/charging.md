---
paths:
  - "src/charge.js"
  - "src/charge-stations.js"
  - "src/charge-data.json"
  - "scripts/charge/**"
  - "scripts/charge-test.mjs"
---

# Electric cars and chargers

## The battery and Tallinn's charging stations (19 Dec 2026)
Martin: "the Tesla Roadster burns fuel: an electric car should show its battery in per cent, then we can add more electric
cars; and put Tallinn's charging network on the map with the right brands, at fuel stations, shopping centres, car parks".

- **What makes a car electric**: `ev: true` in CAR_SPECS (src/vehicle.js). Nothing else to do for a new one: battery, gauge,
  hints, minimap and the onboarding's first step follow it.
- **Two cells** (modes.js `cells`): the fuel tank (store `tank`) and the battery (store `batt`), each shared by all cars of its
  kind. `game.tank`, `game.empty`, `game.cell` are whichever the driven car uses (`game.ev`). Same burn as the tank (TANK_M,
  about 35 km; races free), same 15 % warning, same 30 km/h reserve. Braking forward puts some back (`REGEN`, main.js
  hands the pedal over as `game.brk`).
- **Charging** (modes.js): stand (3 km/h or less) in a charging stall for 1 s; it fills while the car stands, `chargeSecs( kw )`
  from empty: 22 kW 20 s, 50 kW 12 s, 150 kW 6 s, 300 kW 4 s; leave any time. A new station: `found.charge` (store `charge1`,
  /api/found `more.charge`, table found kind 'charge'), XP 75, a whole network 300, all 1 000. Full: the full tank's +25 % XP
  for 5 minutes. A combustion car gets a hint once; an electric car under a fuel roof is told the nearest charger.
- **Shown**: gauge "Aku" with per cent, green with the plug's kW while charging; the minimap shows what the driven car runs on
  (chargers for an electric car, fuel stations for the others), the big map both; mint squares with a bolt (kinds.js
  `charge`), a switch in the big map's legend; row Laadijad in Sõida > Avastused (index 5), the career page. No pillars of their own.
- **The list**: `python3 scripts/charge/osm.py Tallinn.osm.gz charge-osm.json` (bbbike extract), then
  `SHEETS=dir python3 scripts/charge/charge.py charge-osm.json` writes src/charge-data.json and check sheets over the 10 cm
  orthophoto. 180 stations, 480 stalls. One brand within 45 m is one station. Placement: the parking plan's own stalls nearest
  to the mark (98), else bays laid beside the mark, open end to the nearest way, off lawns (read off the photo), buildings and
  roads; OSM's outline of the bays is followed where it draws one. charge_fix.py: `BRAND`, `DROP`, `SET`.
  Run it again after a new parking plan (stalls are copied, not looked up).
- **Left out**: private and permit-only ones, bicycles, everything inside buildings or underground (49 marks: T1, Viru keskus,
  Porto Franco ...: the game has no such garages) and about 20 public marks with no brand in OSM.
- **Brands as of Dec 2026**: Enefit Volt is now Enefit (energiatarkus.energia.ee); Terminal bought 36 Eleport stations in
  Dec 2025 and OSM already has them as eTerminal (none of the remaining Eleport marks is on Terminal's own list); chargers at
  Olerex are Enefit's or Elektrum's. The brand number is part of the key: add to BRANDS at the end only.
- **Looks** (charge.js `LOOK`): read off photos for Enefit (green), Ignitis ON (black, blue, yellow), Elektrum Drive (white,
  yellow sides), Eleport (silver, black), Terminal's teal; Alexela, Neste, Circle K as on their fuel stations; Lidl blue and
  yellow. LIFF, VOOL, EuroPark, Allego, Elinta: plain, no photo found. Plain lettering, never logos. Green stalls at fast
  stations (50 kW and up), as on the orthophoto at many of them, not checked one by one.
- **Cost**: one merged mesh a station when far, four near (body, small parts, lettering, stall marks; the colours in the vertices,
  one shared material), drawn within 170 m, 110 m on the light tiers (`FAR`, `DETAIL`). Perf gate 19 Dec: 0 to +1 call at the three
  places. Ülemiste on tier 0 swings by about 60 calls between runs with which of the game's own parked cars is in view.
- No parked car in a charging stall: `chargeKeepOut` in parked.js `keepOut`.
- Tests: `node scripts/charge-test.mjs` (in npm test); `python3 scripts/charge/play.py OUT [keys]` plays it in a browser.

- **The west (20 Dec 2026)**: eight more (188): Paldiski Alexela and Elektrum Drive, Klooga-side Enefit, Keila Enefit x3 and Ignitis, Muraste Elektrum. Without an exact place or a brand: left out (see places/laane.md).
