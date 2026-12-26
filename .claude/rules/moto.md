---
paths:
  - "src/moto.js"
  - "src/moto-look.js"
  - "scripts/moto-test.mjs"
  - "scripts/models/build-moto.mjs"
  - "scripts/icons/moto.*"
---
# Motorcycles

## The first one: KTM 300 EXC, a two-stroke enduro (26 Dec 2026)
Martin, 26 Dec 2026: "Ratas püsib ise püsti. Ehita esimene 2taktiline 300 ktm". Later: city, cruisers, Harleys.
- **One driving model.** A bike is a car spec with `moto: { ... }` (src/vehicle.js): four wheels in two pairs 6 cm apart, on the detailed wheel
  contact (`tyre`). src/moto.js hooks into src/drive.js at a few places; without `spec.moto` nothing changes (`scripts/golden-test.mjs`).
- **It keeps itself up.** The steering asks for a bend, the lean that balances it follows (`leanT`), a torque holds the body there. The lean is real, so
  tyre side forces and wheel heights come from it. It falls only on a hard hit, a bad landing, a flip or a spin (`FALL`), lies about 1.3 s and is
  lifted up by itself. The clock runs on.
- **Controls (Martin, 26 Dec 2026, after his first rides):** the left stick up and down is the rider's weight (`inp.lean`, -1 ahead .. +1 back): a real shift of load,
  with throttle the front comes up as far as he pulls, in the air it turns the bike; it counts less while steering, the thumb wanders. The brake (LT) is the
  front brake only, the handbrake the rear one only. No reverse gear: brake held at a standstill = neutral, idle, both feet on the ground, shove by shove (`motoPedals`, `k.back`).
- **No arcade drift layer on a bike** (drive.js `! mo`): it is made for a car's inertia and threw the bike from side to side at full lock and full throttle until he fell.
  Its own slide control is in `motoHold`: the tail may hang out as far as stick and throttle ask, beyond that it comes back damped. moto-test runs 108 such starts on bumps.
- **The nitro button is the wheelie** (`ctl.wheelie`), there is no nitro. In the air the brake drops the nose and the bars turn it.
- **Look:** src/moto-look.js turns the fork, slides it, swings the arm and poses the rider (the driver figure of cockpit.js) from the wheels' heights
  and the body's attitude alone, so replays, ghosts and other players' bikes need no new data. `MOTO[ id ]` holds the points; pictures of nine poses:
  `npx vite --port 5173`, `python3 scripts/icons/moto.py OUT.jpg`. The hood and the cockpit view are both the rider's eyes; the horizon tips 40 % of the lean.
- **Boards:** the Vanaka trail has a board of its own for motorcycles, `off.vanaka-moto`. Never the 4x4 one: a robot on the bike takes half the Defender's time.
- **Tests:** `node scripts/moto-test.mjs -v` (in `npm test`). drive-test, offroad-test and power-drift-test leave `moto` out: they fail anything that leans.
- **No parts, rims or stance:** `carEngine` (tuning.js) and `open` (car.js DEFS). A new bike must be added to `carEngine`.
- **From memory, no data sheet read:** torque curve, gear ratios, tyre figures, weight split. **Borrowed:** the old-recordings fallback sound is golf2's (Openverse
  answered 429); the voice players hear is its own two-stroke synth (`two1`), not checked by ear.
- **Not checked:** a real phone, a pad, a real graphics card. In the forest at under about 3 m/s it stops in the rocks at 122 m of Vanaka.
- **Model:** "Enduro bike" by Zaborchik (CC BY 4.0), its four-stroke exhaust replaced by our own expansion chamber, cylinder and lamps. The "KTM" models on
  Sketchfab were one mesh under four uploaders, so nobody can say whose it is: not used.
- **Ice (the slippery tracks):** `studs` hold the bike as they hold a car, but the card that lends them is not shown on it (`carTunable` and `carEngine` are
  both false, as for the F1 car), so for now it is on ordinary tyres there and all but undrivable. Open: lend it studs, a studded enduro is a real thing.
