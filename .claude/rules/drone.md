---
paths:
  - "src/drone.js"
  - "src/drone-core.js"
  - "src/drone-lens.js"
  - "scripts/drone-test.mjs"
---

# The drone: flown from the car, takes pictures, follows the car (23 Dec 2026)
- Martin: a minigame "kasuta drooni": a limited range, a limited battery, it takes pictures, a "follow me" mode in which it flies
  after the car, "the same mechanics as in Ghost Recon Wildlands". Project doc `claude/droon.md`.
- **Three files.** `src/drone-core.js`: plain numbers, no three.js (the flight, battery, range, follow, the way home, the photo test,
  the list of landmarks `TARGETS`); node flies it in `scripts/drone-test.mjs` (in npm test). `src/drone.js` `Drone`: the model (two
  draws: body, rotor discs; in the scene only while it is up), its camera, the buzz and the shutter (oscillators on `audio.master`, **no
  sound files**), the screen `#drone`. main.js "the drone": `droneKey`, `droneFollow`, `droneView`, `droneShot`, `droneOff`,
  `droneKeyDown`, `dronePad`, `droneInput`, `droneFrame`.
- **Modes** (`s.mode`): `dock` on the roof (charges, 40 s from empty), `pilot` flown by hand while the car stands held (`IDLE_IN`),
  `follow` after the driven car, `home` on its own way back (through anything; how it lands: the last section).
  T (action `drone`, rebindable; no pad button is free, the pause menu's "Droon" is the pad's and the phone's way) takes off: from a
  standing car into `pilot`, from a moving one (over 2.5 m/s) straight into `follow`. T again, B, Esc: home.
- **Free roam only**: `droneFree`. A run, a viewpoint's shot, a wash, a workshop card, a trip, the replay, photo mode and the menu put
  it on the car at once (`droneOff`). Not built: filming a run with it.
- **Limits** (drone-core.js): `RANGE` 300 m from the car in a straight line (static over the picture from 90 %, by hand it cannot be
  flown past it; after the car it can fall behind: 1.5 s past the range = "Levi kadus", home), `CEIL` 120 m over the ground under it
  (the EU's open category), `BATT_SECS` 210 s in a hover (flat out about 140 s, chasing a fast car less), warning at 20 %, empty = home,
  no take-off under 15 %. Speeds: 61 km/h by hand, 97 with Shift / L3, up to 166 after the car.
- **The world streams round the car, not the drone**, so the range is also what keeps the drone over loaded scenery. Do not raise
  `RANGE` past what the car's own view loads without checking the far end from the air.
- **Walls**: one `world.raycast` a frame along the step; by hand it stops 0.7 m short, after the car it climbs over. `world.ground`
  is the floor. It does not collide with landmarks or cars that are not in `world.nearMeshes`.
- **Follow**: `ang` (0 = behind the way the car travels, so a slide shows), `elev`, `fd` 5..45 m. The look-around inputs (right stick,
  right mouse button, a swipe: `orbitBy`) orbit it, the wheel sets the distance. C / RB (action `cam`) swaps the drone's picture and
  the car's own camera with the drone in the sky. `cockpitView` is off while the drone's picture is on. When the picture ends the
  driving camera starts straight behind the car (`droneCam`, as after a viewpoint's shot).
- **Controls by hand**: WASD, mouse (pointer lock; a click takes the mouse, the next clicks are the shutter; arrows turn too), E / Space
  up, Q down, Shift faster, wheel zoom (field of view 24..74), Enter picture, F follow, T / Esc back. Pad: sticks, RT / LT up / down,
  LB / RB zoom, A picture, X follow, B back. While following the pad drives: D-pad down = picture, X while standing = take it in hand.
  Phone: a stick, two buttons, a swipe looks. `droneKeyDown` takes the whole keyboard by hand (E and Q shift no gears).
- **The picture** (`droneShot`): saved as photo mode saves (`savePicture`: download, or the share sheet on a phone), counts for the
  viewpoint photos too. A landmark counts when `inFrame` (in front, inside the middle three quarters, at least 9 % of the frame's
  height, within 480 m or its own `far`) and nothing stands between (a ray, stopped short of the landmark's own walls). New one:
  150 XP, "MAAMÄRK PILDIL", store `drone1` (ids), board `drone.fotod` (worker `SCORE_BOARDS`, the count). `drone.n` counts every picture.
  Both keys are in cloudsave.js. **A new landmark in src/landmarks-data.json: add its row to `TARGETS`** (name, x, z, r, h).
- **Menu**: discipline `drone` (RACE, RACE_PICK, EV_CATS, MODE_PAGE, DISC_IMG `k/drone`, kinds.js `drone` pale cyan), one card
  "Maamärgid pildile", Alusta = free roam and the drone up (`droneWant`). The words: "levi" for the signal (i18n has `Signaal` = horn).
- **The screen**: by hand the whole frame (corners, cross, battery, levi, height, speed, count, keys), the driving HUD hidden
  (`body.drone-pilot`); following: a strip at the bottom centre (top on a phone) and the driving HUD stays.
- public/menu/k/drone.webp is a frame of the game from a software renderer (this session has no GPU): Martin may send a better one.
- Checked (headless Chrome, software GL, the real map): take-off, flying, follow from standing, car view, recall, a picture of Raekoda
  counted and saved, Oleviste from 460 m, the menu pages at 1440 x 810, the phone layout at 844 x 390. **Not checked: a real GPU, a real
  phone's touch, a pad by hand, pointer lock by hand, the buzz by ear, a signed-in score on the live board.**

## The lens: depth of field, a long zoom, looking up and down inverted (23 Dec 2026, afternoon)
- Martin, after his first flight: the camera lens' depth of field, a telephoto ("more zoom"), up and down inverted.
- **Zoom**: `FOV` 4..74 degrees (was 24..74): 15 x the picture it takes off with. The screen shows it ("Suum 4,7x"). The look's speed
  already goes with the field of view. The photo test is unchanged (a landmark still has to be within 480 m or its `far`).
- **Depth of field**: `src/drone-lens.js` `DroneLens`, only while the drone's picture is on, never on the light tiers (no post pass),
  off with Seaded > "Kauguse hägu (Ultra, droon)" (`S.dof` 0). A soft copy at a quarter of the size (box + two Gauss rounds) mixed in
  by `coc = K x min( |1 - focus / z|, 1.5 )`, `K = lensK( fov, follow )` = 0.2 by hand, 0.4 after the car, x ( 60 / fov ) ^ 1.6: at the
  wide end the distance is a touch soft, on the long lens everything off the focus is thrown out. The saved picture has it too.
- **Focus** (main.js `droneFrame`, `droneFocus`): after the car the car; by hand a ray six times a second through the middle of the
  picture, then four points round it; sky and anything past 600 m leave the focus where it was. Eased over about a fifth of a second.
- **Depth for it**: Ultra's look target has its depth texture. The other tiers' is multisampled with `resolveDepthBuffer: false`
  (the note at `lookRT`: the stencil's blit cost 40 ms at 5120 x 1440); while the lens is on `lensDepth` gives it `droneLens.depth` and
  resolves the depth only (never the stencil), and takes both away when the drone's picture ends. **Its cost on a real GPU at
  Martin's 5120 x 1440 is not measured**: if the drone's picture drops frames there, that resolve is the first suspect.
- With the lens on, Ultra's own distance softness is off for the frame (`ultra.dof = 0`), the lens does it.
- **Inverted look**: `droneInv` (store `droneInv`, default on, in cloudsave): mouse, right stick, arrows and a swipe tip the camera the
  other way. I swaps it while flying by hand. E / Q (climb, sink) are not inverted: he may have meant those, ask if he says it is wrong.
- Checked headless (software GL): follow at a middle tier and on Ultra (car sharp, the square behind it soft), a roof in focus at
  4,7x with the town behind it out, 17x on the sky holds the last focus, the frame is normal again after landing.
  **Not checked: a real GPU's frame time with the depth resolve, MSAA edges through the lens, the feel of the inverted mouse.**

## Second flight: sharp far away, static that blinds, motors, a real landing (23 Dec 2026, evening)
- Martin: at full zoom the distance stayed blurred; past the range the picture must go until one sees nothing; more of the propellers by ear and
  the motors must tear up with the throttle, up or down; it landed too fast, it should come in buzzing, sink slowly on to the roof and vanish quietly.
- **Autofocus on the GPU** (`DroneLens.mFocus`): the rays through the near streets never hit the far city, so the focus stayed near. Now one pixel
  (ping-pong, float) holds the focus distance read off the drawn frame's depth in the middle of the picture; sky = 3 km. By hand main.js passes
  `droneFocus = 0` = autofocus, after the car the car's distance as before. No read-back, no `world.raycast` for it any more.
- The blur falls off with the focus distance (`45 / f`, none from 350 m on) and has a dead zone of 5 % round the focus; `LENS.pow` 1.6 -> 1.3.
- Also blurred there: the sky dome's painted skyline had edges a fixed angle wide; they are a pixel wide now (`fwidth`). The haze's near edge moves
  out with the zoom (`droneFog`, put back when the drone's picture ends or the tier sets the haze). The far city is plain blocks: sharp, not detailed.
- **Static** (`noise( s )`, `Drone.static`): from 90 % of the range (270 m; was 70 %, Martin 25 Dec 2026: 210 m was too early), everything at 300 m; a 320 x 180 canvas at 25 pictures a second, and a hiss. By
  hand it flies on to `PAST` (345 m) blind and has `LOST_SECS` 3.5 s to turn back, then it comes home by itself (`home:sig`).
- **Motors** (`s.rpm`, 1 = hover; class `Buzz`): the stick counts at once: up +0.6, down +0.32 with the motors hunting, forward +0.26, with Shift +0.5.
  Four detuned motors, a low-pass that opens with rpm, the wash as band noise. Louder: 0.17 through its own picture (was 0.035), 0.42 beside it.
- **Landing** (`s.land`): `fly` (brakes at 7 m/s² to a point 2.6 m over the roof), `down` (1 m/s, 0.45 over the last 0.7 m), `rest` (2.2 s: rotors run
  down, the last 0.9 s it fades), then dock. All against the moving car; dock by force only after 40 s. The roof's height is one ray down on the
  car's model at take-off and at the turn home (`o.roof`).
- Checked headless: npm test (soft touch, a car at 50 km/h, blind and back in time), pictures at 252 / 280 / 302 m, Oleviste at 16x, Tornimäe's blocks at
  1.4 km, the landing on the 22B. **Not checked: the sound by ear, a real GPU's frame rate, the landing on every car.**

## Black specks that flickered along the horizon while it follows (23 Dec 2026, late afternoon)
- Martin: in follow me black artefacts appear at about the horizon's height and flicker. Reproduced headless on Täis (4x MSAA) at Laagna tee:
  500..600 black pixels in the horizon's band of a 1920 x 540 frame, some of them smeared into dark blots by the lens.
- **Not the lens' own fault: negative colours in the frame.** Under MSAA a pixel is shaded at its centre also when the centre is outside a
  thin triangle seen edge-on, and the varyings are extrapolated. src/ao.js's band (`vO` far outside 0..1) then had an alpha in the
  thousands and the blend wrote -1000 and worse; vertex-coloured materials (parked cars, street props) gave -1 .. -60. Far ground-level
  slivers sit at the horizon from the drone's height, and following the car's focus is near, so the horizon gets the soft copy.
- Fixed in three places: ao.js clamps `vO` and its alpha; src/aerial.js swaps three's `opaque_fragment` so no built-in material writes
  below zero; drone-lens.js's box and mix passes clamp their input at zero. After: 0..3 near-black pixels in the same frames, none negative
  in 25 scanned frames. **A new ShaderMaterial that blends by a varying: clamp the varying.**
- How it was found: /?notrack headless, the scene drawn again into an own 4x target, read back as half floats, then one material hidden
  at a time with a 5 px scissor round the bad pixel. **Not checked: a real GPU.**
