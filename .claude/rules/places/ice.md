---
paths:
  - "src/ice.js"
  - "src/ice-rules.js"
  - "scripts/ice/**"
  - "scripts/ice-test.mjs"
---

# The slippery tracks (libedarajad): Männiku and LaitseRallyPark (26 Dec 2026)
- Martin: find where the slippery tracks are, build them, a gymkhana on each; on ordinary tyres it is so slippery one cannot drive, the player is told to put the studs on, and then there is grip.
- **Which exist.** Two purpose-built ones in the play area: Autosõit's at Karjääri tee 5, Männiku (OSM way 1123436312, opened 2005) and LaitseRallyPark's training ground (OSM way 1105827275).
  Outside the area: Anija (Olevipoeg's natural winter track), Raadi, Aseri. Betooni tn in Lasnamäe was only ever a plan.
- **Sources**: Männiku off the 10 cm photo of April 2023 (`fetch-ortho.sh <dir> 540 6577 541 6579`), Laitse off the WMS photo and the park's dimensioned drawing (laitserallypark.ee, Libedaraja skeem).
- **Not as in the real world**: both are artificial slippery surfaces of about 80 x 20 m (granite slabs at Laitse, no studs allowed). In the game real ice with a snow bank covers the whole driving area; Laitse's real
  surface shows as a darker patch (`patch`). The posts, slalom and signs are ours; the south post at Männiku stands in the circle painted there.
- **Ice** is world.surface code 15 (vehicle.js `ICE`, `GRIP[ 15 ]` 0.11; 8..13 are the off-road trails', 14 divides by seven: lawn to the robot), `STUD_GRIP` 0.4). `spec.studs` comes from main.js `driveSpec`: the car wears the wheel `stud` (Ice Stud). Studs change nothing on any other surface, so no board and no PI moved.
  New code that switches on surface codes: 15 is hard and smooth (no ruts, no dirt, no black marks; a little white spray).
- **The studs are lent** (`studLoan`, `iceTick`): the workshop's card (shopcard.js, `ask`) asks once a visit on the first touch of the ice, and at the count of every run begun without studs. A car change keeps them. They come off 250 m from the place and are never saved; the Ice Stud wheel
  itself is still the An-12's crate. Track objects carry `ice: true`.
- Classes: `IceTrack` on Bussipark (cones, paint, start line). `D.ink` colours chevrons and words on ice, `D.noCone` keeps the lane cones off the bank. The lot must be asphalt (surface 1) at the start or trySpawn puts the car on the next street (Männiku did).
- **Trollipargi vigursõit had no post in its circle**: bussipark.js buildCourse never passed `pillars` on. It does now.
- Checks: `node scripts/ice-test.mjs` (npm test: every car, 50-0 km/h about 65 m on tyres, 21 m on studs), `python3 scripts/ice/drive.py` (robot: Männiku 71 s, Laitse 58 s on studs, 154 s without). Not checked: a drive by hand, a real GPU, a phone.
