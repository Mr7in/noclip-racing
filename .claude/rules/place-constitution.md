---
paths:
  - "src/place-tex.js"
  - "src/place-tex.json"
  - "public/tex/**"
  - "scripts/places/**"
  - "scripts/perf/places.py"
  - "src/vabaduse.js"
  - "src/vabaduse-park.js"
---
# The place constitution (Martin, 24 Dec 2026)

**Read it before building or changing any hand-built place** (a square, a mall, a harbour, a track's paddock: anything with its own module).

## Why (24 Dec 2026)
- Martin's long benchmark (Läbi linna, bench_run 18..20) stood still at Vabaduse väljak: 3.9 s on the laptop, 2.6 s on the phone. His ask: is it
  this one place or a pattern, and "võib-olla siit tuleb mingisugune põhiseadus, et kuidas üldse detailsemaid objekte mängu ehitada".
- It was a pattern. The place painted twelve canvases in one task (the paving's 1792 x 1984 px alone 0.3 s), built everything in a few long tasks and
  showed all of it on one frame: 12.4 MP of textures, 12.5 MB of buffers, 5 shader programs at once. Of 49 place modules 19 used `stagger`, 6 the
  shared idle slicer, 10 had a `setTimeout 0` slicer of their own. Analysis: project doc `claude/kohtade-pohiseadus-analuus-2026-12-24.md`.
- Martin confirmed the seven articles ("Ok", 24 Dec 2026), and that the light levels may show a simpler place.

## The seven articles
1. **Nothing goes straight into the scene.** A place's group stays hidden until built and goes in through `stagger( group )` (src/reveal.js): meshes
   are let in a few a frame by their bytes, their shader compiled first.
   A group that is filled over time (a model from the network, a part built when the car is near): `this.group = staggerAdds( new THREE.Group() )`
   where it is made, and everything ever added under it comes in warmed, whoever adds it (reveal.js, 24 Dec 2026, evening).
2. **Build in the shared idle time, in small steps.** `await idleStep( '<place>', () => ... )` (src/idle.js), no timer of your own. A stage that
   takes long is a generator with `yield` between its parts (vabaduse.js `* buildSquare`, `* buildTerrace`; `* buildPark`); the build loop runs
   each part as its own step.
3. **A budget per place**, measured on arrival by scripts/perf/places.py: the place's own meshes first drawn in one frame at most 4 MB of buffers
   and 2.5 MP of textures, its longest build step at most 16 ms (headless, swiftshader, two cores: slower than Martin's phone). One texture at
   most 1 MP on the light levels.
4. **No shader linked on a drawn frame.** A place's own programs are fine when they are warmed ahead (articles 1 and 2 do that);
   `python3 scripts/perf/shaders.py` lists every program linked inside a drawn frame on a benchmark drive, with its owner: the list is empty.
5. **Textures are files, not painted on arrival.** A painter stays in the module for the bake only: `export const BAKE = import.meta.env.DEV ?
   () => ( { 'place/name': painter } ) : null`, the module's name in `MODULES` of scripts/places/bake-tex.py, then `python3 scripts/places/bake-tex.py`
   (the dev server running). The game takes `await placeTex( 'place/name' )` (src/place-tex.js): decoded off the main thread, a big one sent up in
   strips (it cannot repeat), a small one `{ tile: true, repeat: true }` as a plain texture. `placeTex` gives null when the file fails: give the
   material a plain colour for that case. The dev console says so when a painter changed after its file was made (`bakeCheck`).
6. **Detail in layers.** Mini, Madal and Kerge (`placeLite()`) take the half-size files and get the shape and the main surfaces; fine detail from
   Kõrge up.
7. **The gate.** `ONLY="<place>" python3 scripts/perf/places.py` before a place goes live; it exits 1 when the place is over its budget. A new
   place gets a row in `PLACES` with its tag (its name in the DEV handle `window.__tr`). `npm test` runs scripts/places/tex-test.mjs (every
   manifest row has its files, no stray file).

8. **The world's ground under a place goes last** (24 Dec 2026, afternoon). Take ground cells out (`onMask`, malls.addMask) only after the place's
   meshes are all in: `await` until `revealed( group )` (src/reveal.js), then mask. Never at the start of the game or of the build.

## Water showed at Vabaduse väljak (Martin, 24 Dec 2026, after his second long benchmark)
- "Vabaduse väljakul paistis vesi." main.js took the terrace's, the stairs', the well's and the trench's ground cells out when the game started; the
  place used to show whole a moment after its build, so the holes were seldom seen. Built in idle steps and let in by stagger they stood open for
  the whole build, the sea under them. Now vabaduse.js masks at the very end (article 8). Checked headless: before the build the ground is whole,
  after it the stairs, well and trench are as before. Not reproduced on his devices: the cause is the likely one, not a seen one.

## The measuring tool: scripts/perf/places.py
- Drives the car to each place (headless Chrome on the dev server :5173), waits until streets, world and the place itself are built, and prints:
  textures and buffers sent up in all and in the heaviest frame, programs linked, script tasks over 50 ms, the place's own steps
  (`[steps, longest ms, its number, every step's ms]`), and whose meshes were first drawn in the heaviest frame.
- **A place with a tag is judged by its own meshes and steps only.** The frame's total also holds whatever else came into view there. At Vabaduse
  the heaviest frame (14.7 MP, 12.9 MB) is not the square: a parked car's model (43 meshes, 7.6 MB, one 2048 x 2048 texture), the street's own
  chunks (45 meshes, 3.1 MB, 5.1 MP) and shop boards (5 MP) arrive together. That is the next thing to fix, outside the places.
- What it cannot see: a texture sent by `uploadGradually` has no size three.js knows, so it is not in "own MP" (its strips are bounded by upload.js);
  GPU time; real devices. The number that decides stays Martin's benchmark on his three devices.

## Vabaduse väljak as the example (24 Dec 2026)
- Before: 12.4 MP, 12.5 MB, 5 programs in one frame; one task of 0.42 s for the textures; stages of 35..70 ms.
- After: own meshes in one frame at most 18 with 1.0 MB and 0.5 MP; 31 build steps, the longest 8..13 ms; no canvas painted in the game. 16 textures
  in public/tex/vabaduse (19 files, 640 kB), three with half-size copies. Pictures from six camera places look as before (the small textures' noise
  differs a little: their painters now run in another order).
- Not checked: a real GPU. The build now takes about 31 idle turns: half a second at 60 FPS, about 15 s in the headless browser at 10 FPS.

## Martin's second run of Läbi linna (bench_run 21, 22; 24 Dec 2026, 14:00)
| | Vabaduse stretch before | after |
|---|---|---|
| Laptop, Intel UHD, Mini | 25.7 FPS, longest frame 3923 ms | 46.9 FPS, 207 ms |
| Phone, Adreno 722, Kerge | 44 FPS, 2592 ms | 58.4 FPS, 178 ms |

Whole run: laptop avg 45.1 -> 49.4, 1 % low 6.1 -> 8.8, frames over 100 ms 71 -> 54; phone 1 % low 14.2 -> 18. The parked car, street chunks and
shop boards in one frame did not stand the square still on these two. No desktop row came in. Left on the phone at the square: one frame of 177 ms
(161 ms of it script in the frame callback, unnamed).

## staggerAdds in every place (25 Dec 2026)
See performance.md, "The other places, and what a shadow program really is": 23 place modules call it; `TOUR=` mode of scripts/perf/shaders.py is the check.

## The order after Vabaduse (not done)
Parked cars' models and the street's own chunks arriving in one frame; a shader kit compiled behind the loading screen (the desktop's multi-second
compiles on Pirita tee); then Tabasalu (31 MP, 31 MB, 23 programs), T1, Vanasadam and the other places without `stagger`.
