---
paths:
  - "src/jarve.js"
  - "src/jarve-data.json"
  - "scripts/landmarks/jarve.py"
---
# Järve keskus: the whole house and the car park under it (26 Dec 2026)

- Two landmarks from `scripts/landmarks/jarve.py`: `jarve` (the house: Selver's yellow end with its tower, the dark front, the orange end, Aatrium, the back and the inner
  yard) and `jarvepark` (floor 0: 239 places, columns, lamps). Frame `JF`, heading 27: s along the front's normal towards the big car park, t along the front.
- **The outline, floor (40.5) and ceiling (43.2) are in `src/jarve-data.json`**, read by the baker and the game alike. `src/jarve.js`: the ground for the car, the holes in the
  world's ground under the house, the parked cars (`roads.parked.extra`: a sixth value is the height, the model may be its place in the list).
- One drives through: ramp from the big car park (`jarve-keskus` in garage-ramps.json, now `open`, no door) and the inner yard's way in the west. The ramp's end line is slanted:
  the garage floor reaches 1.6 m into its foot (`inGarage`), or a car fell between the two floors.
- **`L.whole = 1`** (build.py, landmarks.js `open`): the map has a building passage there and cut a slot through floor, ceiling and house. Use it for a landmark with its own way through.
- The store `w26908368` is gone from stores-data.json; its trolley shelters are `lots` there (by hand, build.py keeps them; chain-kit.js `LOTS`).
- Names: plain letters in the brands' colours, no drawn logos (mall-law.md, article 6). Only shops on the centre's own list of 26 Dec 2026.
- Guesses: the rows and columns inside, the west mouth's width and its wall, the LIDL board, small windows at the back. Measured: outline and heights (1 m surface model, 10 cm photo of
  April 2023), the ramp's foot (lidar).
