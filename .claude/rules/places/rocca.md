---
paths:
  - "src/rocca-data.json"
  - "scripts/rocca/**"
---

# Rocca al Mare keskus after its photos (22 Dec 2026, night)
- Martin: "you build Rocca al Mare keskus". Third centre by mall-law.md. `python3 scripts/rocca/build.py` (numpy) -> src/rocca-data.json; it
  takes the place of the `rocca` site of malls-data.json in malls.js. facade.py: the skin, photo sources in its head.
- **Known by**: the three boxes over the doors, pink (Selver), blue (middle), green (Coop), each with a display and a pale panel with two
  bending bands; the 150 m of dark mesh with ROCCA AL MARE in letters 4.4 m high; the east corner with CCC / GYM! / H&M on a white
  frame, the upright COOP and the round drum.
- **Two directions**: the shops along the car park stand at -24.84 degrees (frame u, v; the front wall v -973.4, the mesh -970.9), the 2008
  part with the roof car park is square to the map. All outlines are drawn by hand off the 10 cm photo of April 2023, heights from
  the 1 m lidar: roofs 15.75 / 14.8 / 16.9, deck 18.8, plant houses 22..26, boxes' tops 21.1 / 19.8 / 18.4.
- **The houses on the roof are real this time**: on 5 Dec Martin had lidar junk on the deck taken out, and the real ones went with it.
  Back are those both the photo and the lidar show: plant houses south, south-east and east, the glass house over the stairs, two stair houses.
- Bays on the deck: rows run north to south, 18.2 m apart (`bayw` of a deck block: pitch and one row's x), cross aisles plain. The brownish
  strips in the aisles are the map's own roof ways, not ours.
- The ramp is the lidar's of 5 Dec; its last points were lifted 5 cm to the deck's surface.
- **Estimated / not seen**: where exactly the names between the blue box and the step (Hemtex ... MaryMaris) hang, their order is from the
  sign maker's photos; colours of the west and back walls; the east side's wall and windows (only a night photo of its south
  end); GYM!'s second sign on the panels; faces and today's names of the totem (photo of 2022, Prisma replaced by Coop); the doors on the deck.
- Left off, on a photo but not in the centre's list on 22 Dec 2026: Guess, Lee, Mohito, Gerry Weber.
- Cost: the house 21 draws -> 9, 4 641 -> about 4 280 triangles. Gate at Rocca, tier 0, both builds loaded for 79 s, twice each: 244 -> 239
  calls, 504 092 -> 503 029 triangles; tier 4: 339 -> 334 calls, triangles level (+0.1 %, traffic). (Measured too early the place reads 217 or
  239 on one build: its last cells come after 50 s. Load both builds equally long.)
- Checked: drive-check (street -> ramp -> deck, no wall touched), npm test, pictures from the photos' viewpoints. Not checked: a drive by
  hand, a real GPU, a phone.
