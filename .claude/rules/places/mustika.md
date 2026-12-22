---
paths:
  - "src/mustika-data.json"
  - "scripts/mustika/**"
---

# Mustika keskus after its photos (22 Dec 2026, night)
- Martin said yes to Mustika as the fourth centre by mall-law.md. `python3 scripts/mustika/build.py` (numpy) -> src/mustika-data.json; it takes the
  place of the `mustika` site of malls-data.json in malls.js. facade.py: the skin, photo sources in its head.
- **Known by**: the two violet screens, the west one with the big pink M, `mustikas` and the hours, the east one with the display; the slatted screen with
  the blue coop over a light band; the orange bauhof on the roof edge. The real M is a ribbon (a logo): ours is a plain letter (law, article 6).
- The house is square to the map within a degree (frame = x, z; `FRONT( x )` is the long front). Heights: lidar roofs 18.1 / 21.9 / 26.6 / 18.4 / 21.5 /
  20.35 / 22.7 / 21.4; the thin screens read too low there and are scaled off the photos (violet 21.9, slats 19.3..25.4).
- **The way down is measured now**: on 5 Dec it was guessed straight through the slanting east wall. The 2023 photo and the lidar show an open ramp along
  that wall (11.05 -> 8.74 m, `mustika` in src/garage-ramps.json, `open` lintel) into the hall's end at z 2938; the `down` ramp goes on inside to the
  old floor (6.58). How it runs inside is a guess (nobody's photo). `portals.y1` 11.0: under the ground's own level, or the ground strip shows in the mouth.
- **The Batmobile (src/secret.js) needs the old floor height and column rows**: `under.p` keeps z 2895..2975 and its longest edge first runs
  east -> west, or a column row lands on the car.
- `near: 9` on the site: OSM shop boards stay off the fronts although the walls stand 3..8 m back under the canopies (malls.js onFacade). Six more
  `cut` prisms take the map's own walls out from under the canopies and off the shops by Gym! and Bauhof's south wall (its photo wall comes up late: look again after a minute, on a build with /api).
- **Estimated / not seen**: Bauhof's side to Tammsaare tee (the photo from above shows orange letters on that roof edge, not their look), the north, west and east
  walls, the garden yard, doors under the grey front, what the display shows, the dark ground floor east of Coop's window pictures, the ramp inside.
- Left off: Pro Kosmeetika's board (gone from the wall by Oct 2026), OlyBet (not in the list), Prisma; JYSK and Euronics of 5 Dec are not here.
- Cost, both builds loaded 80 s, tier 0: car park 350 -> 340 calls, 498 429 -> 497 823 triangles; west 363 -> 356; the ramp 342 -> 338. Tier 4: 437 -> 430,
  458 -> 449, triangles level. (The first tier 0 reading after 35 s said 282 -> 320: too early, as at Rocca.)
- Checked: npm test, drive-check, `URL=... python3 scripts/mustika/drive.py` (the game's physics, street -> ramp -> the Batmobile's aisle and back, no hit), pictures
  from the photos' viewpoints. Not checked: a drive by hand, a real GPU, a phone.
