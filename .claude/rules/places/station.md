---
paths:
  - "scripts/landmarks/station.py"
  - "scripts/landmarks/bj-tracks.json"
  - "scripts/landmarks/bj-ground.json"
---

# Balti jaam: the building, the pavilion, the hotel, the yard (Martin, 26 Dec 2026)

"ehita välja ka Balti jaamahoone, nii see vana kui uus. Ja see nii-öelda kogu rongi ehita välja oma aladega." Read as: old = the main building (1870 walls inside the one of 1967), new = the suburban trains' pavilion and
the hotel of 2005. The burnt station of 1870 itself is not built.
- **Frame**: `F( s, t, h )`: s along the front (heading 33), t towards Toompuiestee. Platforms use town3.py's `BJ` (33.23 degrees), 0.2 degrees off. Plan: the photo model's roofs and the 2023 orthophoto turned into the frame.
- `baltijaam`: canopies on posts along the first track and round the west end (they were solid walls: a car can now drive under them), TALLINN in slab letters on the roof's west edge (it stood on the canopy before), the glass
  gangway to the hotel (the map had it as a solid block to the ground: a car can pass under), the bus stops' roof on Toompuiestee, the clock to the east. `pavil`: the white shell over glass. `shnelli`: the hotel.
- `l2317`: the steam engine in the car park, place off the orthophoto, looks general for its class.
- `jaamaala`: ballast over the yard and between the platforms, where the map had a lawn. It leaves the tracks' beds free: run it again after scripts/rail/build.py changes rail.bin. bj-tracks.json: OSM's rails; bj-ground.json: 1 m lidar on a 10 m grid.
- The platforms' lamps lean by turns, as on photographs (town3.py `perroonid`).
- **Pictures of rails**: in the menu's state (scripts/blog/shots.py) the scenery stands still and src/railway.js never builds its beds: the yard looks like a lawn without tracks. `INIT` must call `__game.railway.update` (40 ms steps, WAIT=45).
- Guesses: the wall behind the pavilion's west posts, doors and boards under the canopies, posters, the hotel's ground floor, which way the engine faces, the number of posts.
