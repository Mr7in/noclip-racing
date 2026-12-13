---
paths:
  - "src/skijump.js"
  - "src/skijump-profile.js"
  - "scripts/skijump/**"
---

# Nõmme ski jump

## Nõmme ski jump: the K50 hill and the jump challenge (9 Dec 2026)
- Martin: build the Nõmme (Mustamäe) ski jump in full detail, an orange light pillar at the bottom puts the car on top of the tower,
  the car jumps down the hill, the jump is measured along the hill, meter lines on the landing hill. src/skijump.js + src/skijump-profile.js.
- Measured, not guessed: the axis (E 538045 N 6583536, towards N 37.6 E) and the inrun from the 1 m lidar surface model (sheet 583538:
  start deck 94.6 m, 31 deg, the edge at 62.3 m, s = 73 m from the back of the tower), the landing hill = the real Mustamäe slope from the
  1 m lidar terrain (`dem_1m_geotiff` sheet 63832), averaged over 12 m across, baked into skijump-profile.js (`HILL`, every metre).
  Game frame: s along the axis, v to its right (`sv`, `at` in skijump.js). K-point 50 m, HS 60 m, as the real hill.
- Built: the start deck (flat, rounded over a 15 m crest), the inrun (31 deg straight, R 75.7 arc, 10 m table at 10.5 deg: 6 m flung the
  car's nose down off the edge), parapets (solid), the steel tower and trestle, the stair beside the inrun, the start hut (its roof is
  5 m over the deck, higher than the real 3.1 m, so the chase camera rides under it) with a start light (red while held, green on go),
  the landing hill in green matting with a line every 5 m (K red, HS blue), painted numbers and boards every 10 m, side nets (solid),
  the judges' tower, four light masts, the scoreboard at the outrun (shows the last jump), flags. The map's lidar blocks of the old
  jump are cut away (`CUTS` -> world.js passages). The world's ground is masked on the hill (malls.addMask) and the hill is drawn with
  the world's own ground material per chunk (`world.groundMat`), blending into the forest floor from |v| 12 to 22 m.
- Physics hooks: world.ground / surface; `world.plane( x, z )` (new, read by jolt-vehicle.js tyreGround: the wheel's ground points
  are taken against this slope; without it the uphill points held the wheel 0.4 m off a 31 deg ramp); `world.airUp( x, z )` (new,
  read by drive.js in the air: the levelling eases the car parallel to the hill 6 m ahead, strength `k` 3, instead of level). Both are
  null everywhere else, so nothing else changed. Never let `plane` cross the take-off edge (a 2 m step read as a slope of 2 kicked
  the rear wheels into the air).
- The challenge (modes.js): `startSkiJump()` (run type 'skijump', goTo with `exact`: main.js spawnAt skips the search for open asphalt),
  3-2-1 held on the deck, the jump is judged by jumps() as any jump; a take-off from the table (`fromTable`) is measured with
  `distance()` (hill distance from the edge, down to 0.5 m) and goes to `skiResult`: local best in store `sj1`, board `jump.nomme`
  (worker SCORE_BOARDS 5..200), the scoreboard. Bounces after the result are not judged. The pillar (orange `vm.orange`, `jumpPillar`)
  stands at the outrun right of the axis (s 196, v 17): stop in it 0.8 s; armed again 12 m away. Sõida > Hüpped > Nõmme suusahüppemägi.
- The structure as it really is (9 Dec 2026, Martin: "there is no scaffold, it is a solid concrete tower"; photos: Tallinn city 2022,
  kaupokalda.com drone 2022 / 2026): three concrete pylons (`PIERS`: the tower under the start deck ~33 m, a second at s 26, a short
  pier at s 50; weathered warm grey board-formed concrete, `pylonTex`), the inrun a steel girder of two green Warren trusses under
  the deck (`buildTruss`), open railings (the car still meets a solid 1.05 m face), the graffiti-covered concrete base from the last
  pier to the edge, a small glazed start cabin beside the lane on the stair side with a radio mast and the Estonian flag on top
  (no roof over the lane any more). The lattice tower and trestle of the first version are gone.
- What a car does (`node scripts/skijump/sim.mjs [cars] [throttle=1]`, the profile in Node, flat across): flat out from the top 100..150 km/h
  at the edge and 75..90 m, past the hill's end (d 80, s 146) onto the flat outrun, where hard landings fail (HIT / BODY); 60 % throttle
  65..78 m. In the game (rally, keys flat out): 128 km/h, 83.0 m, landed. Throttle is the style: more = further but harder.
