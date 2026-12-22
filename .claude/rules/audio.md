---
paths:
  - "src/engine-voices.js"
  - "public/engine-worklet.js"
  - "public/grain-worklet.js"
  - "scripts/audio/**"
  - "src/world-sounds.js"
  - "scripts/check-sounds.mjs"
  - "public/audio/**"
---

# Engine voice, effects, ambience

## Forest stage, road barriers, trees, engine synth (6 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/circuits.md, .claude/rules/street-furniture.md, .claude/rules/look.md. -->
- Engine sound (7 Dec 2026; reworked on 9 Dec 2026, see "Engine voice, second pass" at the end. Martin: the oscillator layer was "a wasp", nothing like a real car): the default is now a physical
  model in an AudioWorklet, public/engine-worklet.js (`tr-engine`, class EngineVoice): the crank turns through 720 deg, every
  cylinder fires at its angle in firing order, each firing sends a pressure pulse (sharp rise, blowdown, partly turbulent noise)
  down its bank, per-cylinder header delays (boxer burble), banks ring as damped feedback pipes, silencer resonances, a low-pass
  opened by revs and load plus a mid band (`air`), rasp (uneven clip of the upper band), intake roar, valve ticks, turbo whine
  as narrow-band air chopped by the pulses (never a sine: the old sine whistle was the wasp), blow-off with compressor flutter,
  overrun pops and anti-lag, limiter and shift cuts. Voices per car: src/engine-voices.js (layouts: boxer4, i3..i6, flat6, v6,
  v8flat, v8cross). The recorded loops stay behind Seaded > Heli > Mootorihääl (`S.engsnd`: synth / rec).
  `node scripts/audio/engine-render.mjs [car ...]` renders .cache/engine/<id>.wav (idle, pull, limiter, lift) with levels;
  tonal balance was set against the car's own recorded loops (octave bands, 63 Hz..8 kHz, same rpm): keep within ~5 dB.
- Sound pass (7 Dec 2026, Martin: "real sounds, not synth; one loop on repeat is the worst; design it like a game sound designer"; the
  engine, turbo, blow-off, pops and tyres of this pass were replaced on 9 Dec 2026, see "Engine voice, second pass" at the end):
  - Engine: the real recordings again (default), but read by public/grain-worklet.js (`tr-grain`): 85 ms Hann grains, two
    overlapping, each new grain a random WHOLE number of firing cycles away from the other (the loops are pitch-flattened to a
    whole number of cycles), so grains stay in phase and the material never repeats in order. main.js posts the loops in
    setCar and `{ mix: [ weight, rate, ... ] }` every frame; without AudioWorklet the old looping buffers play.
  - Effects are groups of takes (`bov0..`, `pop0..`, `bang0..`, `crash0..`, `bump0..`, `metal0..`, `glass0..`, `wood0..`,
    `plastic0..`, `splash0..`, `gull0..`, `skid0..2`): `audio.vary( group, vol, spread, { pan, lp, delay, bus } )` never plays
    the same take twice in a row and varies pitch and level. Blow-off = a Peugeot 406 Turbo's HKS valve (Wikimedia Commons,
    CC BY), pops = real backfires and an anti-lag rally car, big bangs for cars with `als` in engine-voices.js, turbo whistle =
    a recorded compressor whistle (`whistle`) pitched by boost. Every new slide picks another squeal recording.
  - Hits say what was hit: vehicle.js `hitKind` (wall, rail, tree, car, glass = bus shelter, wood = bench / fences, plastic =
    bins and trackside boards, metal = poles and signs, ground); `audio.bang( s, kind )` layers the crash body and the material.
  - Space: the car bus (engine, tyres, pops, turbo) feeds two early reflections, one per side, from world.raycast every 0.15 s
    (delay 2 d / 343, duller and quieter with distance) and a generated reverb under a tunnel or deck (roads.ceiling).
  - Ambience (public/audio/amb.mp3, its own sprite, loaded after the start): sea, harbour, forest (a Tallinn forest recording),
    birds, wind in trees, distant city, mixed twice a second from water around (roads.waterLevel on two rings) and trees within
    45 m; gulls as single calls from random sides near water; a water spray loop while the car sinks.
  - Build: `python3 scripts/audio/build_fx.py` (cuts the takes: onsets, tails, steadiest loop stretch; hand cuts in `CUTS`),
    then `python3 scripts/audio/pack.py`. Sources in sources.json (Freesound CC0 / CC BY, Commons CC BY); Commons files are
    fetched on Martin's PC (device shell) and put in .cache/audio as commons-<key>.<ext>.

## Engine voice, second pass: what was wrong with the recordings and what plays now (9 Dec 2026)
- Martin (pad driver, 300ZX): at low revs the engine sounded "like a person saying mull", every car carried a harsh squeal, turbo
  cars had no spool, exhausts did not bang, the blow-off was not a blow-off, and each car should sound like its own engine.
- What the measurements said (spectrograms of scripts/audio/masters and of the game's own output):
  - The recorded loops are a patchwork: for one car, eleven loops of 0.2 to 0.9 s from different clips with different microphones
    and bandwidths, half of them labelled an octave off, some with tyre squeal or music in them (R34). Crossfading them as the revs
    rise is a row of different vowels: that is the "mull". No player can fix that; free recordings of a clean rev sweep per car do
    not exist. So the recordings are no longer the default.
  - The "harsh squeal on every car" was the tyres: three squeal recordings with a 900 Hz tone that came in at four degrees of
    slip. The turbo "whistle" loop was a 40 Hz rumble (no spool at all), the Peugeot blow-off takes a dull whoosh, the pops thuds
    with nothing above 1 kHz.
  - Blow-off and pops only fired when the throttle went from over 0.5 to under 0.15 within one 120 Hz physics step: a key does
    that, a pad's trigger never. drive.js now remembers the last half second (`hiT`, `lifted`, `boostHi`).
- The engine voice (public/engine-worklet.js, the default: `S.engsnd` 'synth', store key `engsnd3` moved everyone onto it once;
  'rec' is "Salvestis" in Seaded > Heli). Against real recordings the 7 Dec version was clean harmonic lines up to 6 kHz with
  nothing between them. Now:
  - cylinders differ (`bias` 0.24, 0.14 on the smooth sixes and the V8; `spread` ms of runner length): the bands between the
    firing harmonics sit 15 to 20 dB under them as on recordings, not 30;
  - the tone stays low and the gas is noise that breathes with the firing: `floor` (rumble down the pipes), `roar` (mids), `hiss`
    (top), plus `mech` and the intake (`intake` noise, `intakeTone` the tract's note on throttle-body engines);
  - turbo: `spin` is the wheel with its own inertia (`spool` s up, 0.75 s down). The whistle is a band of noise (Q 8, never a sine)
    at ( 1000 + 3800 x spin ^ 1.2 ) x `whF` Hz, loud while the wheel gains speed and well under the engine at steady boost (a
    steady narrow band up there is the harsh whistle again), over a rush of air (`whoosh`). Seaded > Heli > Turbohääl
    (`S.turbo`: quiet 0.5, normal 1, loud 1.6);
  - blow-off by `bovType`: 'vta' (pssh), 'chirp' (pssh and a whistle falling from 5.6 kHz x whF: Evo, R34, Supra), 'flutter'
    (bursts starting at `flutF` a second and slowing: the rally cars, 22B, Sierra, 930, F40), 'soft';
  - afterfire: the voice finds the lift itself (throttle over 0.5 within the last 0.5 s, now under 0.12) and an upshift with the
    foot down, and bangs by `pops` x ( sport exhaust 1.9 ) x how high the revs were: one to three shots, then crackle; `als` cars
    bang in runs for 3 s; the limiter pops. A bang = a pressure burst in the pipe (thump at `bangF`) + a crack of noise dying in
    two stages (11 ms, 85 ms), outside the engine's own level so it is loudest with the throttle shut.
  - The voice posts `{ ev: 'pop' | 'bov', k }`; main.js `audio.voiceEvent` fires the flames (`car.pop`) and lays a recorded shot
    (`shot0..3`: real afterfire with its street tail, Freesound 873008, CC BY) over a bang above 0.5. With the voice on, the
    physics' own `bov` / `pop` events are skipped in the loop.
  - The sport exhaust (`sport`): tone 22 % further up, more rasp, pops x 1.9.
- Tyres (main.js `update`): a slide is first a scrub (`scrub`, band noise rising with the slide), the squeal recordings join from
  slide 0.4 (it was 0.13), at half the level, through a 3.4 kHz low-pass.
- Recorded loops are fetched only when they play (`audio.recOn()`): a car change no longer downloads an MP3.
- Tools: `node scripts/audio/engine-render.mjs [car ...]` renders a short drive per car (idle, blips, three gears with shift cuts,
  a lift as a pad does it, half throttle, limiter) into .cache/engine/<id>.wav with levels; `STEADY=rpm,throttle[,s]`, `SPORT=1`,
  `TURBO=x`, `EV=1` (events with times), `CHECK=1` (in npm test). Judge by spectrograms next to a real recording (third-octave
  levels and how peaky the fine spectrum is in 60 to 500 Hz: real 8 to 18 dB, the voice 14 to 17, the 7 Dec version 20 to 25).
  Whole-game capture: a ScriptProcessor on `audio.comp` in headless Chrome (`--autoplay-policy=no-user-gesture-required`), hold
  KeyW, write the samples out; `localStorage tsoit2.starter = "legacy"` opens every car for the test.
- Nobody has listened to this pass before it shipped (a cloud session has no ears): levels of the whistle, the bangs and the
  scrub were set from measurements. When Martin says what is too loud or too thin, the knobs are the keys above.
- Third pass, the same evening (Martin after listening: engine better, but the turbo whistle, the blow-off and the bangs "are
  plainly made with an oscillator; use real clips from the free library"). Now they are recordings (all Freesound) and the
  voice only keeps the time: main.js sends `fx: 0`, the worklet then makes no turbo, blow-off or bang sound and only posts
  `bov` / `pop` (every bang, small ones at most 20 a second). `fx: 1` (the default in the worklet, what engine-render.mjs and
  CHECK use) still renders the made ones.
  - Turbo: `turbo`, a loop cut from a dyno run of a turbo car (496171) above 4.5 kHz, where only the compressor's whistle
    (6.8 kHz) and its air are left. main.js `voiceSet` keeps the turbine (`spin`, `spool` from the car's voice) and pitches the
    loop ( 0.3 + 0.5 x spin ^ 1.2 ) x `whF`, loudest while the wheel gains speed.
  - Blow-off (`voiceEvent`): `bov0..3` are real compressed air let go (a pressure hiss, a short one, a truck's air release, a
    long one): Freesound has no clean car blow-off, and a vent is exactly this. By `bovType`: vta as it is, chirp 1.25 x
    faster, soft slower and low-passed, flutter = `flut0` (the one real compressor flutter there is, from inside a car, kept
    above 1.8 kHz) followed by a few short puffs (`bov1`) dying away.
  - Bangs: over 0.5 a `shot0..5` (real afterfire with its tail: 873008, 385935, 105351), under it a `crk0..3` (the first
    0.13 s of real bangs, played faster and low-passed by strength). Flames for k over 0.25.
  - scripts/audio/fx.json takes `hp` (Hz) now: the cut keeps only what lies above it (pack.py).
  - Still thin: one flutter take, no trumpet-valve recording. Better clips would be Martin's own (as with the first engines).

## A car without a recording stops the last car's loops (17 Dec 2026)
- Martin: the Tesla Roadster played the F1 car's sound. audio.setCar returned early when the new car plays no recording (recOn
  false: an engine voice, or the Roadster's synthesised motors), so the loops of the car before (the F1 car is a clip car,
  always recorded; the Batmobile too) kept playing. setCar now calls `dropCar` then: the loops fade out, the grain player gets
  an empty mix, `this.car` is null.

## Surfaces, scrapes, foliage, debris: src/world-sounds.js (22 Dec 2026, night)
Martin: "more sound: foliage, effects, hits on different surfaces, driving on different materials; a richer world".
- Its own sprite, public/audio/world.mp3 (57 takes, 1.1 MB, loaded after the start): cuts in fx.json with `"sprite": "world"`,
  `python3 scripts/audio/pack.py --world` writes only that file (a full pack drops nothing either, but encodes every engine again).
  `rms` in a cut brings the loops of a family to one loudness.
- Rolling: every wheel counts for its own surface (`shares`), five families in `ROLL` (asphalt, setts, gravel, earth, grass); level,
  speed and low-pass are the knobs there. While they play, the old noise roar is at 0.3 and the single gravel loop is off.
- Stones (`peb`) on gravel and earth and for about 2 s after; suspension (`thp`) from `w.kick` (drive.js, the hardest push of a
  spring since the last frame, m/s; flat asphalt stays under 0.4, a knock is heard from 0.9); a landing after 0.28 s in the air.
- Scrapes: vehicle.js `resolve` leaves `scrapeV` / `scrapeKind`. Metal on rails, cars, posts; stone and metal on walls.
- Foliage: the map has no bush under 4 m, so `world.bushAt` also finds the low branches of spruces and trees under 6.5 m. Hedges and
  stone wall panels used to sound like a wooden fence: `vehicle.hitSound` ('hedge', 'stone', 'tyres') is only for the ear,
  `hitKind` stays what the points, the dirt and the achievements know.
- Meadow insects (`amb_meadow`) where most of the ground around is grass.
- The wall reflections were swapped left and right (`around`: ( cos yaw, - sin yaw ) is the car's left): put right.
- Tests: `node scripts/audio/world-sounds-test.mjs` (npm test), `python3 scripts/audio/play-world.py OUT` drives it in a browser and
  measures. Nobody has listened to it before it shipped: levels are from measurements, Martin's ear decides.
- **A tree is a thud, never clicks (Martin, 23 Dec 2026: "like a rope slapping a flagpole")**: the `wood` takes 0 and 1 and up to four
  `twg` 60 ms apart were bright dry clicks. A tree now plays `trk` (the slam of a real tree), the bodywork through a low-pass, leaves,
  and one low branch on a hard hit; `twg` is pitched down and dulled everywhere. The `wood` takes are left for fences and benches.
