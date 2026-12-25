---
paths:
  - "src/drive.js"
  - "src/vehicle.js"
  - "src/jolt-vehicle.js"
  - "src/carsetup.js"
  - "src/controls.js"
  - "src/ctlui.js"
  - "src/bodymotion.js"
  - "scripts/drive-test.mjs"
  - "scripts/arcade-test.mjs"
  - "scripts/controls-test.mjs"
  - "src/launch.js"
  - "scripts/launch-test.mjs"
  - "scripts/clutch-test.mjs"
  - "scripts/flip-test.mjs"
  - "scripts/jolt-route/**"
---

# Handling, driving models, controls

## Handling: two driving models behind one switch (6 Dec 2026, night)
- Martin, 6 Dec 2026 night: a new drift-friendly model ("Arkaad", `vehicle.model = 'arcade'`, the default) with a switch to the
  previous one ("Simulatsioon", `'drive'`) so he can compare: Seaded > Juhiabid > Sõidumudel (`S.model`, store `model`). Both run
  in the same driveStep on the same Jolt body; the arcade one swaps the tyre (`tyreArc`), the steering profile and handbrake, and
  adds a drift layer (`AM` in src/drive.js): slide angle capped near 47 deg, its turn rate damped, the stick steers the angle in a
  slide, with the stick let go the slide winds back, on the throttle the path swings to the nose and the car is pushed along it.
  Leaderboard times stay as they are (Martin). Do not remove either model without asking him.
- Arcade model, full control (Martin, 7 Dec 2026: after the handbrake, on the throttle, the car straightened instead of staying
  in a power slide, and the wheel turned against him by itself): the arcade model has NO caster and NO slip-angle window, the
  front wheels point where the stick says (speed curve only). The drift layer's wind-back (`AM.straight`) acts only off the
  throttle for the stick / touch slider; for keys (`inp.analog === false`) it stays as before, so a key driver can still get
  straight. With the stick the wheelspin allowance also stays open while a slide is on (`v.drift` in `ask`). capA 0.72, push 3.2.
  The simulation model is unchanged. Do not bring the automatic counter-steer back into the arcade model.
- Drift hold 75 % weaker on the stick (11 Dec 2026, Martin, pad: handbrake + full lock at speed, the tail came round to ~90 deg and
  was shoved back in line; no power drift, no Scandinavian flick): `AM.stickHold` 0.25 scales the four pulls of the drift layer
  that put the car straight (capK, rateD, carry / carryMax, straight) for the stick and the touch slider. Keys keep them in full
  (without them the keys-flat-out checks spun to 90 deg). Measured, pad, 100 km/h handbrake + lock then throttle: coupe / M3 E36
  55 -> 90 deg (holds 77..83 at 1.5 s, was pulled back to 41), flick at 90 km/h 55 -> 77 deg; fwd / awd a few degrees more.
- Arcade model by drive layout (9 Dec 2026, a player: "four-wheel drive spins far too easily, rear drive too hard, front drive is
  fun now"): `AM.cls` in drive.js. awd: 30 % of `powerLoss` (it was 110 %, more than rear drive), rear side grip x 1.05 (evens
  the class's weaker rear tyres), wheelspin while asking 0.3; rwd: 100 % + 50 % while the driver asks for a slide (`ask`: more with the wheel let go broke the keys-flat-out check), wheelspin 0.55, and up to 1.6 under ~40 km/h on a lot
  of lock (`donut`: the car turns round its nose from a standstill). fwd untouched. Measured (pad, 80 km/h, stick 0.4, full
  throttle, 2.5 s): awd 36..39 deg -> 11..19, rwd 49..55 -> 52..57; keys tap-turn rwd 12..15 -> 18..22.
- At speed (9 Dec 2026, Martin: at 150+ km/h on Sõpruse pst / Mustamäe tee the car never stays straight, micro corrections
  overshoot until it hits a wall). Cause: a stick just past the dead zone at 150 km/h gave a 7 deg slide (coupe), 2.3 x the
  simulation model's heading change. drive.js: (1) `AM.hsExpo` softens small stick inputs from 70 to 140 km/h (`hsKmh`), full
  stick still gives full lock; stick only, keys unchanged. (2) `AM.hsDamp`: yaw beyond what the front wheels ask for
  (kinematic rate vF tan(steer) / wheelbase) is damped on the body while the car is not sliding (fades out 3..7 deg) and the
  handbrake is off. It never turns the wheels (no counter-steer), only takes out yaw the driver did not ask for. Measured at
  150 km/h, coupe: stick 0.3 -> 0.30 g (was 1.66 g + 7 deg slide), stick 0.6 -> a 17 deg slide, full stick unchanged; a stick
  pulse's heading change at 160 km/h 4.2 -> 0.2 deg. arcade-test and fast handbrake drifts at 110 / 140 km/h are unchanged.
- Speed effects (same day, `S.rush` 0 / 1 / 2, Seaded > Kiiruseefektid, default light): the chase camera rolls up to ~2 deg into
  the turn with the side force, the view widens a little more under hard acceleration, the bonnet / bumper views widen with
  speed, and on the look pass (tiers 3..4) the picture's edges streak towards the middle from 90 km/h (`uRush` in postMat:
  four more taps, skipped at 0; the middle stays sharp). Nothing on the light tiers but the camera moves.
- `node scripts/arcade-test.mjs [cars] [model]` prints drift numbers for both (handbrake entry held at ~30 deg on the throttle, a
  power slide and its recovery, steady cornering g). `MODEL=arcade node scripts/drive-test.mjs` runs the full check on the arcade
  model (it passes); the plain run checks the simulation model.
- (5 Dec 2026, superseded by the switch above: one model, the classic and Jolt-tyre models removed.) Tune `DM` for the
  simulation model, `AM` for the arcade one.
- Files: src/vehicle.js = the car's state, `CAR_SPECS`, `ASSIST_PRESETS`, `GRIP` / `DRAG` by surface, the sphere collision
  (`collide`). src/jolt-vehicle.js `JoltSim` = body, suspension rays and wheel pads on Jolt Physics (WASM, MIT). src/drive.js =
  engine, clutch, gearbox logic, differentials, brakes, tyres, steering, aids (`driveStep`, called by `JoltSim.step` at 120 Hz).
  src/carsetup.js = per-car setup (power, final drive, steering lock, ride) with the player's tune laid over it.
- Jolt loads as the page starts (main.js `startPhysics`, three tries) and the loading screen waits for it (`physReady`). Until
  `vehicle.sim` is set `vehicle.update` does nothing: there is no fallback model. Leaderboard times set before 5 Dec were driven
  on the old models.
- Driver aids (`vehicle.assist`; presets easy / medium / pro; everyone's default is `DEFAULT_AID` in vehicle.js + the arcade model since 6 Dec 2026 late: ABS on, every other aid off, automatic box, shown as Kohandatud; `aidv` 4 moved every player onto it once. A signed-in player's model + aids are kept on the account: main.js `prefsSync` / `prefsChanged`, GET / POST /api/prefs, D1 table `prefs` made on first use, migrations/0007): abs, tc, esc
  (0/1/2: damps the turn of a slide), steer (0/1/2: 1 and 2 keep the wheels closer to the tyres' peak angle), brake (25 % less
  rear brake while steering), box (auto / semi / manual). Leaderboard rows carry the preset (`assist` column), shown as a badge.
  The HUD's aid lamps (`v.aids`) fade in driveStep.
- Keys and pad drive the same model now (`ctl.analog` is no longer read by the physics); the steering rate (2.6 rad/s) is what
  makes a key press progressive.
- Exhaust flames: one per tailpipe, positions in `CARS[id].exhaust` (src/car.js), measured on each model (+x = left).
- Automatic clutch: the handbrake presses it on rear / front drive, so the engine revs freely and the turbo stays spooled; letting
  go dumps it. Four-wheel drive opens its centre coupling instead (front drive only while the handbrake is held).
- Jolt has no streets: under each wheel a 1.4 m static box is laid on world.ground() every step and the wheel rays hit it.
  Buildings, trees and walls are the sphere collision (vehicle.collide()) on the state Jolt hands back; building and parapet hits
  push sideways (`wallNormal`), never up into the air.
- Never write the Vehicle state back into Jolt unless the game changed it (`moved()`): rewriting the same state every frame
  made the car bounce at frame rates where some frames take no physics step (144 Hz screens).
- The wheel pads sit at `tyreGround()`: the highest ground point within 90 cm along the tyre's path, lowered 15 cm per
  metre of distance (`RAMP_K`), so kerbs, road edges (the road is 13.5 cm above the off-road ground in physics) and lumps
  in a lawn lift the wheel over a ramp instead of in one blow. Wheels are mounted DROOP (8 cm) higher with 8 cm more travel.
  Tyre forces act at -0.25 m (near the roll centre); roll is damped and held past ~11 deg. Test bumps on real ground: sample
  world.ground() along a line in the browser and drive the profile in Node (a 4 m embankment at 60 km/h is a real jump).
- Anti-roll bars are ours, not Jolt's (forces only while both wheels of the axle touch): Jolt's bar kept pulling with one wheel
  hanging off a road edge and rocked the car over the roof at 90 km/h.
- Jolt gives no tyre force (the callback returns zero), its engine sits in neutral and its brakes are zero. drive.js: a brush tyre
  with a static and a sliding friction value, relaxation, load sensitivity; the numbers are in `DM`. Never name another
  game in the code: the handling is called "the driving model" (Martin, 6 Dec 2026). The tyre temperature model is left out.
- Without traction control a soft limit keeps wheelspin around slip 0.4 x surface grip once the car moves (`DM.spin`): otherwise a
  rear-drive car on full throttle just turns round. The steering never goes further than 1.5 x the tyres' peak angle + a margin
  either side of where the front axle is going (that is also the automatic counter-steer), and turns less with speed
  (1 / 0.65 / 0.45 / 0.1 at 30 / 60 / 90 / 200 km/h).
- Keyboard, throttle always flat (Martin, 5 Dec night: "the car cannot be got straight, it always pulls somewhere"). Two causes,
  both fixed in drive.js: (1) caster: with the steering let go the front wheels turn to where the car is going (body slip beyond
  2 deg, weight 1 - |steer input|); with the wheels held straight a sliding car kept turning for as long as the throttle was down.
  (2) the wheelspin limit follows what the driver asks for (`k.ask`: steering held or handbrake): slip 0.1 (`DM.spinCalm`, near
  the tyre's peak) driven straight, up to 0.4 while steering. drive-test.mjs has the two checks ("keys, flat out"); keep them.
- The wheel is integrated implicitly against the tyre (4 substeps a step); tyre forces on the body are capped at what would stop the
  slip in two steps. Do not make either explicit: the tyre is far stiffer than a 120 Hz step can take.
- Three kinds of car (`DM.cls`, picked by `spec.drive`), by drive layout: rwd = rear LSD 75 Nm / 0.35 / 0.25; fwd = less grip along the tyre,
  stiffer along it, front LSD 0.65 / 0.35, rear open, springs 1.87 / 1.59 Hz; awd = 22 % of the
  torque to the front, rear tyres with less grip than the front ones (1.31 against 1.38), stiff rear differential, springs
  1.96 / 1.79 Hz. `spec.split`, `spec.arb`, `spec.lsd` and the setup's grip / spring / differential values are not used any more
  (left in the data). Also: on the overrun a four-wheel-drive car shares engine braking evenly, and the rear
  brakes are cut by ( rear grip / front grip ) ^ 3, or braking into a corner turned it round (Quattro: 42 deg, now 23).
- `node scripts/drive-test.mjs [carId]` (in npm test and the build): every car, 0-100, top speed, braking, cornering, handbrake
  turn (AWD needs 14 deg: the front wheels keep driving), reverse, full lock across a 4.5 cm kerb and off a 15 cm road edge at
  50 / 90 / 130 km/h without going over, two wheels off a 14 cm road edge at 90 km/h without rocking.
- Real-road check: `python3 scripts/jolt-route/sample-band.py 2000` (vite preview on :4173 and the city in public/city) samples
  world.ground() and surface() in a 24 m band along Sõpruse pst into .cache/band.json (~20 min);
  `node scripts/jolt-route/drive-band.mjs car=evo aid=medium` then drives it in Node with an autopilot, flicks and handbrake
  drifts, and prints wheels off the ground, roll and vertical speed.

- Added 6 Dec 2026 evening (Martin: "ehita ja pane live 3, 4 ja 5"), all our own, tuned in `DM`, measured by drive-test before / after
  (cornering g and 0-100 within 1-3 %):
  - Tyre temperature per wheel (`k.temp`, `w.temp`, `tyreTempGrip`): heated by slip power |Fx x slip speed| + |Fy x vy| / `tHeat`,
    cooled towards 30..65 C (rolling) faster with speed; grip peaks at 85 C, at most 14 % less. Starts at 60, a respawn keeps it.
    A long drift heats the rear tyres to ~140 C (-8 %), a burnout to the floor.
  - Two-stage dampers on top of Jolt's linear one (digressive past 0.1 m/s, rebound 1.2x / bump 0.9x below the knee), progressive
    bump stops in the last 3.5 cm, camber change with body roll (outer wheel tips out, mild grip loss beyond 3 deg off -2 deg).
  - In the air: stick yaws the car (`airYaw`), throttle lifts the nose, brake drops it (`airPitch`), against the levelling torque.
  - `v.load` (clutch torque / peak, smoothed) drives the engine sound's volume and brightness (main.js audio.update).
  - Chase camera (`camFeel`): falls back up to ~0.7 m under acceleration, closes in under braking, dips on vertical knocks
    (kerbs, landings); the high-speed shake is smooth waves, not per-frame noise. Pad and key response were not touched.

## Controls, nitro, clutch, wheelspin, camera lean (11 Dec 2026)
- From a player's feedback via Martin (scope: project doc `claude/juhtimine-kaamera-tagasiside-skoop.md`). Martin decided: nitro
  everywhere (races included, leaderboards untouched), LB is nitro, the old camera lean (out of the turn) is removed.
- Button map: src/controls.js `ACTIONS` (id, label, two keys, one pad button, `hold`). Kept as a diff from the defaults in store
  `ctl`, the cookie `trctl` (1 year) and the account (prefs field `ctl`, main.js prefsNow / prefsSync; the worker's prefs limit is
  4 000 chars). readInput reads held actions with `CTL.keyHeld` / `CTL.padValue`; presses go through `keyAction( id )` from the
  keydown handler and pollPad (`CTL.padPressed`). Menus keep their fixed keys (arrows / WASD, Enter, Esc, Q / E), Esc always
  pauses, Enter / D-pad down take the career's offer, the left stick steers and the right stick looks: not rebindable
  (`RESERVED`, `PAD_RESERVED`, `FIXED`). A new driving action: add it to ACTIONS and read it in readInput or keyAction.
- Default pad (Xbox names, Martin's layout of 11 Dec 2026): A handbrake, B wheelspin, X gear down, Y gear up, LB nitro, RB camera,
  R3 clutch, D-pad up back on the road (was LB), D-pad left / right songs, Back map, Start pause; L3, the horn and music
  play / pause have no pad button by default. Keys: Shift nitro, Z wheelspin, X clutch.
  The cockpit view's seat keys (group 'seat', number pad; 14 Dec 2026) are in cars.md.
- The controls page: src/ctlui.js, mounted in Seaded > Juhtimine (#ctlpage) and the pause menu's "Nupud" (#pctlpage, pauseView
  'ctl'); F1 opens the one that fits (`openControls`). A cell waits for a key or pad button (Esc cancels, Backspace clears,
  8 s timeout); a key another action had is swapped. While a pad cell waits, pollPad hands the pad to `ctlUI.pad( gp )` and nothing
  else reads it. #ctlhint shows nitro / wheelspin / clutch / F1 on the first three drives.
- Controller page (11 Dec 2026, evening; Martin: "a millimetre of trigger is already full throttle", wanted a Kontroller menu with
  pad sensitivity and wheel + pedal support). Seaded > Kontroller (was Juhtimine) and the pause menu's "Kontroller" mount
  src/ctlui.js with three pages: Nupud (as above), Pult, Rool ja pedaalid.
  - The full-throttle bug: `padValue` took max( value, pressed ? 1 : 0 ) and an analog trigger reports `pressed` from ~12 %
    travel. `btnValue` uses the value; `pressed` only counts on a button with no value. Never go back to max( value, pressed ).
  - Pult: `TUNE0` in controls.js (dead zone, full point, curve for gas / brake trigger, the stick's dead zone, full point and
    cubic share, rumble strength; presets Tundlik / Vaikimisi / Tuim), `padGas`, `padBrake`, `padSteer` are what readInput uses.
    Kept in the button diff as `_t` (cookie + account). Live meters on the page: grey = what the trigger reads, yellow = what the
    car gets. car.js `rumble` multiplies by `tuneOf( 'rum' )`.
  - Wheel and pedals: the Gamepad API shows them as non-standard devices. The page's calibration wizard (centre, full left,
    full right, gas, brake, clutch and handbrake optional) stores each axis as ( device id, axis, measured ends ) in store `wheel`
    (this device only, not the account). Pedals are found by the widest range over the step and recorded at rest, so an axis
    that reads 0 until first touched (Logitech on Chrome) still calibrates. `wheelRead()` each frame: steering = wheel angle
    against the in-game lock (`deg` as set in the wheel's driver, `lock` default 540), pedal curves, wheel buttons bound per
    action (`btn`, held + fresh presses). readInput sets `ctl.wheel`; drive.js skips the stick's high-speed softening
    (`hsExpo`) for a wheel. `pickPad()` never takes a wheel device as the pad (pollPad, the menus). No force feedback: browsers
    do not pass it to wheels (WebHID would be per-brand work). Not done: H-pattern shifter (bind paddles to gear up / down).
- drive.js: `inp.spin` (wheelspin): traction control and the soft wheelspin limit let go (`tcT` = 1), `v.spinFree`. `inp.clutch`:
  the clutch is out while held, the engine revs free; let go above 4 000 rpm it engages in 0.06 s (the kick). Automatic / sequential at
  a standstill: brake + throttle = the launch (clutch out, revs up), letting the brake go drops it. Neutral was already gear 0
  in the manual box. `inp.nitro` 0..1: engine torque x ( 1 + NOS_TQ 0.45 ). `node scripts/controls-test.mjs` (in npm test).
- Nitro in main.js (`NOS`, `nitroStep`): a tank of ~3.2 s, only with the throttle over 0.3 and not in reverse; fills slowly with
  time, faster in a drift and in the air; starts full. Blue flame out of every tailpipe (car.js `nitro( k )`), the bov air-release
  take plus a filtered hiss (`audio.nitro`), +7 deg of view and a bit more edge streak. Tacho: blue arc along the dial's bottom /
  a bar under the rev segments; `hudFlags()` shows P, SIDUR and TC OFF. Touch: an N₂O button over the gas pedal. `nitroOff()` on
  pause, menu and map.
- Camera: the chase camera now rolls with the body, so the picture tips into the turn (~1.3 deg at 1 g, side force smoothed),
  Seaded > Kaamera kallutus (`S.tilt`, store `tilt`: Kurvi sisse / Väljas); it no longer depends on the speed effects. New view
  "Lähedal" (CAMS index 5, `near`: 5.9 m back, 1.85 m up, FOV 60); the camera button walks `CAM_ORDER` (Droon, Kaugel, Taga,
  Lähedal, Kapott, Stange) and the view is remembered (store `camv`).
- "Eriti lähedal" (13 Dec 2026, Martin: Lähedal was still too far and backed off at speed): CAMS index 7, 4.5 m back, 1.55 m
  up, `near` + `fixed`. `fixed` = the camera holds its distance: no pull-back with speed or under acceleration, and the view
  widens by 5 deg at most (+3 with nitro) instead of 20. Order now: Droon, Kaugel, Taga, Lähedal, Eriti lähedal, Kapott,
  Salong, Stange. New views go at the end of CAMS (the stored index must stay valid) and into CAM_ORDER where they belong.

## Body motion by car (13 Dec 2026)
- Martin, 13 Dec 2026: the nose lift / dive and the lean stay in full only on the purpose-built rally cars (`RALLY` in
  src/bodymotion.js: celica, gryaris, quattro, pikes, fiesta, fabia, i20); every other car gets 40 % of it (`ROAD_K`), on all
  three Vedrustus settings. The 22B, Evo VI and Delta count as road cars. A new competition rally car is added to `RALLY`.

## Launch control at a race start (14 Dec 2026)
- Martin: through 3-2-1 the player revs the engine; too high = wheelspin on the spot, too low = it bogs, a sweet spot in between,
  with XP "like the acceleration games". src/launch.js (`Launch`, `launchZone`), main.js readInput.
- Only circuits (vigursõit too) and sprints, while `game.run.state === 'count'`: clutch held out (`ctl.clutch`), handbrake on,
  brake 0, nitro 0, the throttle free. Every other hold (drift, ski jump, spawn) cuts the throttle as before.
- The zone: by drive layout, a share of the redline (awd 0.6, fwd 0.46, rwd 0.44) +- 7.5 % of the redline; the F1 car (spec.bite)
  just over its bite point; `spec.launch [ lo, hi ]` overrides. Revs read at LÄKS, smoothed 0.15 s.
- Grades: in the zone "Ideaalne start" (+6 % torque for 1.2 s, 40 XP), up to 1.6 half-widths off "Hea start" (10 XP), above
  it the driven tyres lose up to 55 % of their grip along the road for 0.8..1.8 s and TC / the soft spin limit let go
  (`launchSpin`), below it up to 70 % less torque for 0.6..1.3 s (`launchBog`). drive.js reads `inp.launchSpin / launchBog /
  launchBoost`. XP at most once in 120 s (restarting must not farm). HUD: `#launch` under the count (bar, green zone, needle).
- `node scripts/launch-test.mjs [cars]` (in npm test): every car held idle / under / in / flat out, the zone start must cover
  the most ground in 2.5 s. Measured 14 Dec: coupe 19.0 m in the zone vs 10.9 idle / 11.6 flat out; rally 26.7 vs 10.7 / 19.5.
- The landing pages of Ringrajad, Vigursõit and Sprint say it (MODE_PAGE).

## Keyboard steering, calmer (15 Dec 2026)
- A player found the car twitchy on keys. main.js readInput: a key winds the wheel in at 3.2/s (was 7), back at 7 (was 9), across
  at 8 (was 12), and at speed only so far: full lock to 40 km/h, 55 % from 140 km/h. Handbrake held or a slide on (vehicle.drift >
  0.3) gives full lock. Pad, touch slider and wheel are untouched (analog).

## Keys drift on, rear-drive donuts (16 Dec 2026)
- Martin (keyboard): after the handbrake, let go and on the throttle, the car pulled its nose straight instead of going on in
  a power slide; from a standstill, full lock and full throttle on a rear-drive car, the tail stepped out a little and the
  car came straight again. "Some aid is too strong, take it down; it is too arcade, too easy."
- Causes found (drive.js, arcade model): (1) keys got the drift layer's straightening pulls in full; (2) the automatic box
  changed down on the road speed along the nose, which drops in a slide: it went to first, the revs hit the limiter as the car
  swung back, the rear tyres bit and pulled it straight; (3) at walking pace the clutch slipped at ~3 300 rpm and nothing
  pushed the tail round.
- Now: keys hold like the stick while a steering key is held (`AM.keyHold` 0.25), let go they start at `keyOff` 0.6 and come
  back to the full pull over `keyBack` 1 s (`keyHk`), so the slide carries on a moment and the car still comes straight on its
  own; the angle cap keeps `keyCap` 0.6 on keys (or full lock + throttle went round to 90 deg). Gearbox: in a slide
  (v.drift > 0.2) never down to first; in a slide or a donut it changes up on the road speed, not the spinning tyres.
  Rear drive (`AM.cls.rwd`): ask 0.75, spin 0.75 (were 0.5 / 0.55); donut: `donutK` (walking pace, lock over 0.6, throttle over
  half), clutch bites 2 600 rpm higher (`dBite`), rear side grip x (1 - 0.6 donutK) (`dSide`), and a yaw pull towards 3.2 rad/s
  into the steered side only (`dRate`; gone since 25 Dec 2026, see the last section). Measured: full lock + full throttle from a standstill = a steady donut at ~160 deg/s,
  tail ~85 deg out, in all rear-drive cars (the 'Cuda lifts its nose instead, as before); keys, handbrake at 80 km/h then flat,
  counter-key held: supra holds 39..49 deg for 3 s (was pulled to ~15). Pad changed little (arcade-test).
- drive-test (arcade) has the same two failures as before this change: golf2 0-100 with TC, cuda's key tap at 85 km/h (3.3 s,
  was 3.2 s).

## Thrusters and the jump: the Tesla Roadster (16 Dec 2026)
- **Since 20 Dec 2026 the numbers are the production car's**, see "The Roadster after the real car" below.
- spec `jets` { F, hop } (vehicle.js `roadster`), drive.js `jetStep` (called after the aero drag): `inp.jet` 0..1 pushes F N
  along the car (not through the tyres); `inp.hopGo` (one press) gives the body hop m/s upwards and starts `v.hop`. While it
  flies a spring-damper torque (JUMP.kp / kd, in the body's own inertia) holds it on a target attitude: the heading it took off
  with, level, rolled by an eased 0..2 pi between JUMP.roll 0.12 and 1.2 s (always to the right) with the roll rate fed forward.
  The normal air levelling is off during a hop. On the way down, once the roll is done and below JUMP.low 4.5 m, an upward
  force (at most 3.2 g) brings it to JUMP.land 1.6 m/s at the wheels (`v.jetDown` for the jets and the sound). It ends on three
  wheels or after 6 s; vehicle.place clears it.
- Which nozzles fire (second pass, Martin: "the barrel roll must show the thrusters that roll the car, as on the real one"):
  `v.jetC` (corners FL FR RL RR, pointing down) all at take-off (first 0.18 s) and in the landing burn; during the roll the
  pair on the side the controller's torque lifts (left pair for a positive turn about the nose), then the other pair as it
  stops the roll. `v.jetY` (nose, out sideways): the stick in the air turns the held heading (JUMP.yawRate 1.2 rad/s) and the
  far side's nozzle blows. main.js lays a ground cloud (smoke slot 4) under the down jets within 4 m of the ground.
- main.js: the nitro button and tank drive the thrusters for a `jets` car (`ctl.jet`, no extra torque); `hopTry` (action 'hop':
  J and L3 by default, V is the photo mode; the touch button #tpHop shows for jet cars) costs HOP_COST 0.45 of the tank, on the
  ground only. The tacho calls the tank ÕHK.
- Numbers (Tesla: 0-60 mph 1.9 s on the tyres, under 1 s with the thrusters, 0.81 measured; 0-100 mph 4.2 s; over 370 km/h):
  1 800 Nm to 5 300 rpm then ~1 000 kW, one gear 6.4, grip 1.4, F 36 kN. `node scripts/jets-test.mjs` (in npm test) measures
  2.2 / 0.9 / 4.2 s, 372 km/h, and the jump at 0 and 100 km/h: 4.9 m up, 360 deg, on its wheels after 2.5 s at 2 m/s.
- drive-test: an `ev` car passes the handbrake turn by turning past 100 deg (its front motor pulls the nose round, it hardly
  slides); launch-test: its zone starts at the bite point, so an idle start counts as good as one in the zone.

## The Roadster after the real car (20 Dec 2026)
- Martin: "make the Roadster what it is in real life". It had the 2017 prototype's layout (three motors, four-wheel drive, 2 000 kg).
  What Tesla showed on 15 Oct 2026, in the Rocket version (all ten thrusters): rear drive, a motor per rear wheel, 1 MW, 1 400 Nm,
  8.4 : 1, just under 1 700 kg, 0-60 mph under 1.6 s, with the thrusters under 0.59 s, 338 / over 370 km/h, over 2 g in a bend to 50 mph.
- New in drive.js, for any car that needs them: `direct` (motors on the wheels, no clutch, idle or driveline loss: through the clutch
  an electric motor ran 3 000 rpm ahead of the wheels and lost its flat torque early; the two Hyundais still do), `fans`
  { g, v0, v1, wing, vw, rear } (extra load on the tyres' grip only, not on the springs), `jets.top` (m/s where the thrust ends).
- `rear` 0.66: more and the car pushes wide (0.8: 1.9 g), less and a slide on keys does not end. The fans let go with the handbrake. jets-test.mjs holds the figures.
- Not real: the model's wheelbase 2.85 m (2.825), width 1.91 m (about 2.0) and tyres 0.308 m (0.342 / 0.367): the reduction is scaled.

## Drift tuning sliders (18 Dec 2026)
- Martin (keys, third time): handbrake into a bend, handbrake off, on the throttle, and the nose still pulls straight along the
  car's momentum; he wants it to stay sideways in a power slide and pull itself where the nose points. He asked for sliders to
  find the values himself, "then we hard-code them".
- drive.js `DRIFT0` / `DTUNE` / `driftTune()`: hold (x the yaw pulls rateD, straight, capK), gas (keys: x keyGas, the wind-back
  left on the throttle), spin (keys: a slide that is on keeps the wheelspin allowance open with the key let go; the stick always
  had it), cap (capA, rad), carry (x carry / carryMax), push (x AM.push). At DRIFT0 the model is unchanged. Arcade model only.
- Menu: Seaded > Sõit > Triivi häälestus and the pause menu's Seaded > Sõit (first section), main.js OPTS `dt*`, UI kind
  'tune' (a slider with its own range and step), store `dtune` (this device only, not the account), "Taasta algväärtused".
- `node scripts/drift-tune-test.mjs [cars] ['{"hold":0.3,"gas":0.2,"spin":1}']` prints the slide angle every 0.5 s (80 km/h,
  key + handbrake 0.5 s, then flat; key let go / held), stock against the tune. Stock coupe, key off: 38 deg at 1 s, straight
  by 2.5 s.
- To do once Martin has his values: write them into AM (and the key constants), then remove the sliders or keep them for dev.

## The driving model switch is gone (20 Dec 2026, evening)
- Martin: drop "Sõidumudel" from Seaded > Juhiabid; Arkaad is good and is the only model players get. `S.model` is always
  `'arcade'` (main.js), the option is no longer built into `#maids` / `#paids`, and a `model` saved in the account is ignored.
  The `'drive'` code in drive.js / vehicle.js stays for now; the `OPTS.model` entry is kept but not shown anywhere.

## The pad steers calmer; wheel gaps closed (23 Dec 2026)
- Martin: the pad's steering is too sensitive, too abrupt; he wants to turn it down himself, and full wheel + pedal support. Cause: the
  stick went into `ctl.steer` raw every frame (keys had a rate limit and a speed cut since 15 Dec, the pad had neither).
- controls.js `TUNE0`: `sSen` 0.7 (scales small and middling inputs; x^5 fills up, so a full stick is still full lock), `sLag` 0.07 s
  (`steerLag`, quicker back to and across the middle, half in a slide), `sHs` 0.25 (`speedLock`: lock off from 40 to 140 km/h; none in a
  slide or on the handbrake, or counter-steer would be short). main.js readInput: `padSteerStep`. `STEER_PRESETS` Tundlik (= exactly
  the old feel) / Vaikimisi / Rahulik, apart from the triggers' presets. The meter on the page runs through the same lag.
- Wheel: `axesOf` gives a standard-mapped device's buttons 6 / 7 as axes 106 / 107 (a wheel shown as an Xbox controller has its pedals
  as triggers: the calibration never found them). New: `wCv`, `wDz`, `gMax`, `bMax`. H-pattern: `LEVER` ids g1..g7, gR in
  `wheel.btn`, `wheelRead().lever` (0 between gates, null without one), main.js `leverTo`; semi / manual box only.
- `node scripts/pad-test.mjs` (in npm test). Not tried on a real pad or wheel. Still no force feedback.

## No turning without drive: the donut's yaw pull is gone (25 Dec 2026)
- Martin: clutch held, throttle flat, full lock: a rear-drive car turned round on the spot with its wheels still and no marks. Cause:
  the donut's yaw pull (`AM.cls.rwd.dRate`, 16 Dec) went by the throttle pedal, not by what the tyres did; brake + throttle and
  handbrake + throttle turned it too (430..530 deg in 4 s). Removed. The arcade push along the nose (`Fp`) now goes with `k.clutch`.
- **Never put a yaw torque or a push on the body that goes by the pedal alone**: with the clutch out nothing may move the car.
  `node scripts/clutch-test.mjs` (in npm test) holds it, and that a donut still comes from the spinning tyres.
- Measured: a donut is now 80..150 deg/s (was 130..175, the same in every car); handbrake turns from 50 km/h slide up to 13 deg less;
  0-100 and the PI are the same. powerLoss and the grip cuts still go by `fwdIn` on purpose: by the clutch, the clutch kick was gone.
- It did not cure the spin at speed; the next section does.

## Rear drive holds a power drift (25 Dec 2026, night; Martin approved the proposal)
- Martin (pad and keys): on full throttle the tail is on ice and the front grips like mad. Measured: 1.2 g of side grip in front, 0.25..0.75 g
  behind; from 60 km/h, stick 0.4, throttle flat, eleven of sixteen rear-drive cars went round. The throttle cut the rear grip three times over.
- All in `AM.cls.rwd` (drive.js; each field is explained there), rear drive only: `keep`, `power` / `ask`, `spin` / `spinA`, `front`, `hold` /
  `holdA` (damps only the growth of the angle: no push back, no wheel that turns by itself), `dV` / `dW` / `low` (donut).
  `spec.slide { }` in vehicle.js overrides them for one car: porsche, f40, vandura, nvision74, roadster.
- `node scripts/power-drift-test.mjs` (in npm test): nobody goes round; most cars sit at 26..42 deg, the Roadster up to 47; let go, straight in
  under 2.5 s. `MODEL=arcade drive-test` keeps two misses: golf2 0-100 with TC (old), the Roadster's handbrake turn 100 deg (must be over 100).
- From a standstill with full lock Porsche, F40, F1, Roadster and N Vision gather speed in a widening power slide instead of a tight donut
  (45..60 deg/s); the others 80..117 deg/s.
- PI rebuilt (at most +16, no car changed class), pi-parts too. Not driven by hand; flat asphalt only.

## After the handbrake the slide holds until the driver ends it (26 Dec 2026)
- Martin: handbrake, turn, handbrake off, throttle flat: the car is dragged out of the power drift and drives straight, "like a strong traction control".
  Asked, he said: rear drive (weak and strong), the wheel HELD INTO the bend, the nose is drawn to where the car is going, and it must last
  "until I finish it myself" (lift, or steer out).
- Measured: M3 E30, pad held in: 33 deg fell to 16..19. Cause: `front` 0.4 of the night before; the front tyres gave way so far that nothing
  held the angle. Now `front` 0.15 (porsche 0, f40 0.05), `push` x 1.35 (or the held slide bled its speed).
- Keys: a slide the handbrake started (`k.hbSlide`) keeps its wheelspin and gets no pull straight while the throttle is down, key held or not. It ends on a
  lift or after `keyOut` 0.15 s of the other key. A plain key tap never gets it (drive-test, "keys, flat out").
- The wheelie (cuda, vandura) is off in a slide or with the wheel turned (arcade): the lifted nose put them straight at once.
- power-drift-test holds it: least angle 1..4 s after the handbrake over 20 deg in six entries (60 / 80 / 110 km/h, pad and keys), out in
  under 2 s. Measured 24..44 deg. With the wheel let go on the PAD a weak car still comes straight in 3..4 s (not what he asked about).
- A strong car on a flat throttle needs full opposite lock to come out on the pad; lifting is the quick way (1..1.5 s).
