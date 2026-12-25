---
paths:
  - "src/quality.js"
  - "src/place-rules.js"
  - "src/*-rules.js"
  - "src/pacing.js"
  - "src/reveal.js"
  - "src/pool.js"
  - "src/idle.js"
  - "src/carshadow.js"
  - "src/bench.js"
  - "src/build-loops.js"
  - "src/far-streets.js"
  - "src/ladder.js"
  - "src/bench.css"
  - "scripts/perf/**"
  - "src/bake.js"
  - "src/street-batch.js"
  - "scripts/bake/**"
  - "src/depth-warm.js"
  - "src/tex-bytes.js"
  - "src/bench-probe.js"
  - "src/citycars.js"
---

# Graphics tiers, frame pacing, loading, stalls

## Phones: the light render path (5 Dec 2026)
- Martin on a phone: counter at 64 FPS, picture stuttering and the resolution sinking to mush. Telemetry: touch had 3 % of frames
  over 33 ms (desktop 0.02..0.08 %). Causes: a 90/120 Hz screen running unevenly at ~64, and the resolution scaler reading loading
  hitches as GPU load.
- `lite` (main.js, = detail 2 "Kerge", the phone default): `present()` draws straight to the canvas, no half-float target with 4x
  MSAA, no post pass. The materials' own tone curve does it: renderer ACESFilmic at exposure 0.6 equals the post pass's ACES
  (three multiplies by exposure / 0.6; into a render target three applies none, so desktop is unchanged). The summer grade and
  vignette are desktop only. Every custom ShaderMaterial must end with `#include <tonemapping_fragment>` and
  `#include <colorspace_fragment>` or it draws too dark on phones. `warmUp` compiles for the target actually used.
- Phones default to the 60 FPS cap (`fpsv` moved them once). The scaler judges the median frame of 1.5 s, floor 0.9 on touch.
- Lite: instanced meshes cast no shadows, facades 512 px and one pack at a time, load slices max 2 ms.
- fps event: a = 99th percentile frame ms, b = longest frame ms + 'L' when lite ran.

## Adaptive graphics: five tiers and a governor (5 Dec 2026, night)
- Martin's laptop (Intel UHD 630) ran the full look at 16 FPS. Measured there in the Claude desktop app's browser (frame time
  with a `gl.readPixels` after each frame, groups switched off one by one): at 819 x 614 a frame still took 58..71 ms, so it was
  not the pixels. 2.5 M triangles a frame: picket fences 0.8 M (120 triangles a metre), far tree crowns 0.5 M, the shadow pass
  0.9 M, near tree models 0.3 M. That chip does about 23 ms per million triangles.
- src/quality.js: `TIERS` 0 Mini, 1 Madal, 2 Kerge (the old phone path), 3 Kõrge (look pass with 2x MSAA), 4 Täis (the old desktop).
  A tier sets: look pass or straight to canvas, pixel budget and resolution range, shadow map (none on 0), draw radii, fog,
  fence and tree-crown detail, street furniture distance, near tree models, parked cars, city cars, photo facades.
  `guessTier( gpuName() )` picks the start from the chip's name (Intel HD / UHD 1, Iris Xe 2, a real graphics card 4, phones 2,
  software 0); the tier a device settled on is stored (`gfxtier`) and is where it starts next time.
- `Governor` (called from `frameStats`): median frame of 1.5 s windows while driving. Down a tier when the resolution scaler is
  on the tier's floor and 60 is still not held (two windows; at once under 36). Up: after 30 steady seconds at full resolution
  (12 s when the screen runs well over 60) the upper tier is tried outside races; when it does not hold, back, and that is the
  device's ceiling for a week (`gfxceil`). Phones never go above Kerge by themselves. Lowest tier, lowest resolution and under
  42: an even 30 (`governor.cap`, used by the frame limiter in `loop`).
- Settings > Graafika: Auto (shows the tier in use, "Auto · Madal") or one of the five by hand (`S.gfx`, store `gfx`; `S.detail` is
  the tier in use). `setTier( v, why )` applies it live; `applyDetail()` is the one place a tier's values reach the modules.
- Detail by distance, on every tier: roads.js `propLod` (pickets only within one chunk of the car, a post and a board beyond:
  props.js `fenceLow`; furniture hidden beyond `propRing`), world.js `treeLod` (three-lump crowns near, a 20-triangle blob
  beyond; `crownLow`). Both only swap the geometry of the chunk's instanced mesh, nothing is rebuilt. Every prop mesh carries
  `userData.prop` (its type).
- The canvas' own MSAA is fixed when the page loads (`aa` of the start tier); a tier change by hand to or from the two low tiers
  takes full effect on that after a reload.
- Events: `tier` (a = tier or `cap30`, b = down / up / back / hand), daily snapshot `gfx` and `gpu`.
- A new heavy thing in the world must get a tier knob in `TIERS` and `applyDetail`, not a check of `isTouch` or `lite`.

## Asphalt patches and tyre marks (5 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/streets.md, .claude/rules/look.md. -->
- Loading on a weak chip (5 Dec, night; the laptop held 60 on Mini but dipped while driving): once the triangles were gone the
  frame was bound by the CPU side of the draw calls (505 a frame at Kristiine, render JS 10 ms) and by uploads: a chunk entering
  the scene uploaded all its buffers on one frame (43 geometries + 5 textures = a 36 ms stall there). src/reveal.js:
  `stagger( obj )` keeps new meshes out of every camera (layer mask 0) and `tickReveal( bytes )` lets them in by a byte budget
  a frame (main.js loop: 12 MB/s on tiers 0..2, 40 on 3..4, everything at once behind the loading screen). World ground,
  buildings, trees, street chunks, facades and fuel stations go through it; anything new that streams in while driving should too.
  `bake( group )` merges a group's static meshes per material (fuel stations: 268 meshes -> 124 around Kristiine). Do not bake
  a group whose parts move or are looked up later; mark a part `userData.live` to keep it out.
- Shaders before a mesh shows (6 Dec 2026, night): reveal.js holds a staggered mesh whose material (uuid + version, instanced,
  shadow flags) it has not seen and compiles it with `setWarm` (main.js: renderer.compileAsync for the target in use) before
  letting it in, so a new kind of material never compiles on the frame it first appears. The world's job queue rests 45 / 90 ms
  after a job that ran over 12 ms while driving and logs every job over 20 ms in `world.slow` (name, ms).
- Instance pools (6 Dec 2026, night; src/pool.js): on the tiers Kõrge and Täis the far trees (3 kinds + the low crown) share one
  InstancedMesh per kind per 1 km block (world.js `treePools`, `setPoolTrees`) and street furniture per kind per 2 km block
  (roads.js `propPools`, `poolProps`, type 2 signals stay per chunk for their lens colours). A chunk holds a `View` of slots
  (setMatrixAt etc. work as before; `flush()` once a frame sends the changed range). Measured at the Kristiine start, Täis:
  672 -> about 500 draw calls a frame (trees 144 -> 32). On the low tiers the old per-chunk meshes stay: there the block pools
  drew the trees behind the camera too, +30 % triangles (620 k -> 808 k on Mini), which costs a weak chip more than the calls.
  `python3 scripts/perf/drawcalls.py [start | x,z,yaw]` (vite preview on :4173, TIER=0..4) prints the draw calls of a frame by
  scene branch, main and shadow pass apart, and the triangles.
- Viewpoint pillars are drawn within 2.5 km only (modes.js): all 15 were 45 draw calls everywhere.
- Measuring on Martin's laptop from a cloud session: the Claude app's browser pane runs the live site on the same Intel chip.
  While it is hidden its frame rate means nothing (30 with a scene, 1 idle); wrap `renderer.render` and time it with a
  `gl.readPixels` after the frame, and wrap requestAnimationFrame for the loop's JS time. Always bind (`R.render.bind( R )`),
  and navigate the pane away afterwards: left open it shares the GPU with Martin's own test and spoils his numbers.

## Trips across the map, stalls, the tier governor (7 Dec 2026, evening)
- Martin: after a long drive, a trip from the big map to another place dropped to ~30 FPS, then the game stood still for about
  three minutes, sometimes came back; the pad kept shaking. NOT reproduced as a minutes-long stall on a visible page: a
  software-rendered 43 km drive and 30 trips ran clean. What was found on the way and fixed is below; the `stall` event will
  say where the time goes if it happens again.
- During a trip (`spawning`) the scenery is asked for at the destination only (trySpawn). The loop used to ask for it again
  at the place the car left, every frame (fuel, malls, viaducts, city cars, raceway, shop signs ...).
- Shader programs outlive a trip: world.js `disposeLater( material )` (20 s, then `sweepMaterials` a few a frame). The chunks'
  ground / building materials and the facade materials used to be disposed at once; with every chunk of the old place gone the
  programs were deleted and compiled again at the new place (7..8 programs a trip, 60..200 ms each on Windows).
- Collision trees: world.js `bvh( g, c )` is a queue, nearest chunk first, chunks unloaded while waiting are dropped; a worker
  that fails or is silent for 6 s is replaced and that tree is built through the job queue. Never chain synchronous
  `computeBoundsTree()` calls: the old chain built every waiting tree in one go once the worker had failed.
- A paused frame returns before trySpawn. A trip that starts under the pause menu takes the pause off (spawnAt); under a
  results screen (it sets `paused` itself) the trip goes on (the paused branch of the loop calls trySpawn).
- A drift session ends when the car is taken away from the map (`teleport`): it used to run on, count 20 s "out of the area"
  and stop the game with its results screen at the new place. Stopping for a second in any drift area starts one.
- The pad: car.js `rumbleStop()` on spawnAt, pause, the map, the results screen, blur and a hidden page; `rumble()` caps an
  effect at 400 ms and drops NaN.
- Governor (quality.js): two slow windows before a tier goes down (one under 36 FPS used to be enough: a loading hitch);
  `settle( 6 )` and the resolution scaler held 4 s after every trip; `floor` = one tier under the chip's guess, never lower by
  itself (Martin's RTX 4060 had settled on Kerge; Kõrge -> Kerge compiles ~56 programs in one frame). `gfxv` 1 made every
  device forget its stored tier and ceiling once.
- pool.js `flush()` joins the new range to one not uploaded yet (it replaced it: instances changed while a page was not drawn
  never reached the card). skids.js never lets the update range list pass 256.
- `stall` event (main.js `stage()` / `stallReport`): a frame over 1.5 s or such a gap between frames while the page is
  visible. a = slowest stage and ms (input, spawn, physics, world, game, stream, car, audio, render, hud) or `gap` (between
  frames: the job queue, promises, the browser), b = "<s since the last trip>s t<tier> g<geometries> x<textures> p<programs>
  j<jobs> h<heap MB>", n = ms, v = minutes driven. Eight a session at most. Look there first when Martin reports a freeze.
- Measuring: the Claude app's browser pane misleads when hidden: its Web Workers ran ~100 x slower (the collision trees never
  came, every trip waited out its 20 s), timers are throttled (three's compileAsync polls with one) and GL calls blocked for
  minutes. Numbers from it are only good for single synchronous calls. Headless here: `npx vite preview --config <proxy config>`,
  Chrome with swiftshader, `__game.loadBudget = 400`, `__game.teleport( E, N )`; a no-op `renderer.render` on 59 of 60 frames
  makes a 43 km drive (vehicle.place every few frames) take four minutes.
- Left as it is: fuel stations, malls, viaducts, signs and raceway pieces are built once and only hidden when far (about 150 MB
  after 43 km); the Ülemiste car meet is 48 full cars = 2 257 meshes, built in one frame when the car comes within 700 m.

## Engine performance pass (8 Dec 2026)
- Martin: the desktop (RTX 4060, 5120 x 1440, 240 Hz, no VRR) dropped to ~40 FPS and judders; asked for the best practices of
  three.js browser games. Audit (project doc `claude/joudlusaudit-2026-12-08.md`): the GPU took 5..7 ms a frame, the JS 9..10 ms,
  73 % of it inside `renderer.render` (draw calls); the shadow pass was ~180 calls and 1.8 M triangles every frame; facade photo
  pages were 20..35 ms uploads on the frame they appeared; an unlimited frame rate on a fixed 240 Hz screen showed frames of 2, 3
  and 4 refreshes in turn.
- Frame pacing (src/pacing.js `Pacer`, main.js `pacer`): the frame limit's default is 'auto' (`fpsv` 2 moved every device onto it
  once): draw on every n-th refresh, counted in refreshes, not milliseconds. The refresh rate is measured from the gaps after
  skipped refreshes; n starts where the rate is near 144 or under (240 Hz: 120; 165 Hz: every refresh), goes up when over 2 % of the
  drawn frames in 2 s miss their slot, down after 6 s with the frame's work (the longer of JS and GPU time) under 72 % of the
  shorter slot. Never below ~60 by itself (the graphics tier is the thing to change). Settings > Kaadrilimiit: Auto · 120, none,
  120, 60. `node` sim of the rules: see the session of 8 Dec (240 Hz at 5 / 9.5 / 14 ms frames -> 120 / 80 / 60, even).
- GPU clock (`GpuTimer`, EXT_disjoint_timer_query_webgl2 round `present()`): the resolution scaler follows the GPU's time against
  the pacer's slot (down over 88 %, up under 55 % scaled by the pixel step), not the frame time: a frame slow because of draw calls
  no longer makes the picture soft. Without the extension (Safari, Firefox, most phones) the old rule runs. The governor counts a
  CPU-bound frame as "at the resolution floor" (quality.js `p.cpu`). Täis px 8.3 M (a 5120 x 1440 screen at its own resolution
  when the GPU has room), Kõrge 5 M. The canvas has its own MSAA only on the light tiers (the full look draws into lookRT).
- Kept shadow map (main.js `shadowCache`, `updateShadows`): `sun.shadow.autoUpdate = false`; drawn again when the car moved 6 m,
  after 0.75 s, or 0.12 s after new scenery came in (tagNew, `tickReveal` returns how many meshes it let in, a tier change). The
  box is placed (placeSun) only then, so static shadows never crawl. The player's car is NOT in the map (it would stay behind as
  a ghost): src/carshadow.js projects the car (all opaque meshes merged, positions only, one draw call) along the sun onto the
  plane under it (the car's own up), black at 0.42 with the stencil so overlapping parts do not stack; the soft blob stays. Needs
  `stencil: true` on the renderer and `stencilBuffer: true` on lookRT. Anything else that MOVES and casts a shadow must not be
  in the kept map either (castShadow false + `userData.sh = 1`).
- Facade photo pages go to the GPU a strip a frame (src/upload.js `uploadGradually`): texStorage2D with all levels, strips of
  ~2.2 MB with UNPACK_SKIP_ROWS (WebGL 2 sub-rectangle of the ImageBitmap, 1..3 ms a strip), then generateMipmap (1 ms on the GPU),
  handed to the material as a THREE.ExternalTexture. Never crop or resize an ImageBitmap with createImageBitmap on the way:
  that runs on the main thread (a 1024 resize was 16 ms). three.js does not delete a texture it did not make: free it with
  `freeTexture` (facades.js drop). A page takes ~9 frames to arrive.
- (22 Dec 2026) upload.js set UNPACK_FLIP_Y_WEBGL with raw gl.pixelStorei; three.js (0.187) caches these switches in renderer.state, so
  the next canvas texture went up unflipped (Circle K's signs upside down at Kristiine, by load order). Always `renderer.state.pixelStorei`;
  scripts/upload-state-test.mjs (npm test) refuses the raw call.
- reveal.js `bake( grp, { colors: true, detail: r } )`: parts whose materials differ only in colour share one material per kind
  (colour in the vertices, `MAT_SHARED` across groups); parts smaller than r are baked apart and marked `userData.detail`.
  fuel.js shows a station's detail parts within `DETAIL` (130 m) only.
- roads.js `propLod`: manhole covers, tram rails and sleepers are left out beyond the first ring of chunks (not the kerb material:
  deck edges and parapets use it). Furniture pools stay at 2 km blocks: 1 km blocks were 57 draw calls instead of 21.
- Täis draws the far deciduous crowns as the low crown beyond the first ring (`crown` 1). Loading slices are a fifth of the frame
  (`share`). Tyre smoke: a puff is at most 0.2 x its distance from the camera across, and fades out within 2..6.5 m of it.
- Lookups the car makes 120 times a second go through 8 m grids per chunk (world.js `cellGrid`, `CELL`): world.treesNear (trees)
  and roads.near (street furniture, made again when a chunk's prop list grows). Going through every tree and prop of nine chunks
  was ~10 % of the frame's JS. drawTacho draws at most 60 times a second.
- Loading between the frames (src/idle.js, 8 Dec 2026, afternoon; Martin: "a gram better, still judders"): while driving, the
  world's job queue (`onIdle` in world.js), the street chunk builder (roads.js `work( until )`) and the facade photo strips
  (`nextIdle`) run in a message task right after a drawn frame, until 1.2 ms before the next frame the pacer will draw
  (main.js calls `idleSlot( pacer.lastDraw, pacer.n * pacer.vs )`). In the frame they get no slice unless `starved()` (no idle
  time of 2 ms for 250 ms); spawning, the menu and `__game.loadBudget` still load inside the frame at full speed. New loading
  work goes the same way: never into the frame while driving.
- Fourth pass (8 Dec 2026, evening): the kept shadow map is drawn again after a step that grows with speed (0.6 s of
  driving, 6..24 m, at most 45 % of the box's half width; at 144 km/h it had been seven times a second), after 1 s, up to three
  frames later when a frame let new meshes in, and for new meshes only when one casts a shadow inside its box (`inShadowBox`;
  far chunks and trees coming in at speed kept it redrawing). New meshes come in at 8 MB/s (tiers 0..2) or 24 MB/s (3..4) and at most 16 a frame
  (`tickReveal( bytes, most )`). Shop signs, raceway pieces (kerbs, rails, signs, street furniture), paddock cars and city
  cars, mall buildings, city limit signs and fuel station shop fronts are built in idle time (`nextIdle`) and staggered
  (`stagger`): none of them builds or compiles a shader inside the frame any more (two unstaggered MeshBasic boards compiled
  their program mid-drive on Mustamäe tee). Anything new added to the scene while driving: `stagger` it.
- The base map's footways (types 5, 6), squares (1) and islands (2) are drawn at 7.3 cm with paving / walk at polygon offset
  -5.5, over the OSM asphalt (strips 6.8..6.9 cm, junction hulls `jp` 7.1 cm): the hulls reached over islands and dark asphalt
  showed through the light paving (Martin, 8 Dec 2026; ~1 000 m2 of overlap round the Kristiine start). Paint (7.6..7.9) stays on top.
- Fifth pass (9 Dec 2026, Martin: "steady 40..50 at max graphics on the RTX 4060"). Two bugs, both found by timing his own GPU:
  (1) lookRT had `stencilBuffer: true` (car shadow, 8 Dec) and three.js resolves depth AND stencil out of a multisampled
  target by default: the stencil blit made the scene pass ~34 ms instead of ~7 ms at 4096 x 1152. lookRT now has
  `resolveDepthBuffer: false, resolveStencilBuffer: false` (the post pass reads only the colour). Any new multisampled
  target: set both false unless the depth is read later. (2) GpuTimer collected results only in end() and refused new queries
  with five waiting: after one hitch it froze on its last value for the session (telemetry g29.8 / g37.2 for an hour), so the
  pacer saw 37 ms of work and held 60 or 30, and the resolution sat on its floor. It now collects every frame, drops queries
  unanswered for 30 frames and `last` / `ok` use only values from the last 1.5 s. The resolution scaler's slot is never under
  12.5 ms: sharpness is not traded for more than 80 FPS. Measured after: frame GPU ~12 ms parked, p50 12.5 / p90 15 driving
  (was 30..50), frame JS p50 7 ms.
- Measuring in the hidden desktop-app pane when rAF does not run at all: load the game in a same-origin iframe from a light page
  (navigate to /favicon.ico, replace the document, add the iframe) and patch the iframe's requestAnimationFrame from a
  MessageChannel busy loop while its document is still `loading`; then pump frames yourself. Never nest a TIME_ELAPSED query
  inside the game's own (present() is wrapped by GpuTimer): time whole frames or isolated renders into your own target.
- Telemetry: the `fps` event's b carries ` p<pacer FPS> g<GPU median ms> r<pixel ratio>`.
- Measuring in Martin's desktop app pane (hidden: rAF means nothing): replace requestAnimationFrame with a MessageChannel pump at
  60 Hz, wrap renderer.render and the modules' update / animate to time them, and time the GPU with the timer query around one
  render into a WebGLRenderTarget of the screen's size. Per-frame `renderer.info.memory` deltas show uploads (a new texture = a spike).

## Frame rate after the visual target (11 Dec 2026)
- Martin: after steps A..C, 45 FPS flat out on the highway (Sõpruse pst), never under 60 is the rule. Telemetry (his session
  11:49): GPU median 6.4..8.1 ms at r1.00, pacer 60, average 52, p99 33 ms: not the GPU, the frames that overran were CPU/loading.
- idle.js resolved every waiting `nextIdle()` promise in one go (resolving takes no time, so the deadline check never
  stopped it) and all their continuations (shop signs, raceway pieces, mall blocks, shop fronts, facade strips) ran in the
  microtasks after the task, past the deadline into the next frame. Now one promise a task, the next task checks the clock;
  the rAF fallback waits 300 ms. Do not batch-resolve again.
- Wheel tracks (`wearAlong`): sampled every 8 m with one height read a sample (it was 3 m and two reads per edge: chunk build
  +15 %), and hidden beyond the first ring like rails and manhole covers (transparent, one sorted draw call a chunk).
- Ground shader: the blade and dry-patch fetches only for lawn / meadow (`textureGrad` with the derivatives taken before the
  branch); they ran for every ground pixel, twice where classes meet.
- The fps event's b now ends with ` t<tier> j<median frame JS ms> <3 biggest stages with avg ms> i<idle loading ms a drawn
  frame> o<idle tasks that ran past the next frame>`. Read it first when the frame rate drops: stage names as in `stage()`.
- Second pass the same day (Martin, Porsche on Vanalinna ring, under 40): his fps event said j19.2 ms frame JS, of which
  `stream` 11.6 and `render` 6.9, GPU 7 ms. The loading had fallen into the frame and stayed there: `starved()` (no 2 ms of idle
  for 250 ms) gave it a full slice in the frame, which pushed the frame past its slot, which left no idle time. And the world's
  job pump runs on every screen refresh, so on a 240 Hz screen drawing every 4th it took its slice four times a frame. Now the
  in-frame slice comes only out of the room left in the slot (`room`: slot x 0.8 minus the last drawn frame's JS, at least
  0.4 ms), the pump spends one allowance a drawn frame (`world.frameAllow`), and the ground re-shaping (`sinkStep`) also runs
  between frames. Headless at Vanalinna ring: stream 2.9 -> 1.2 ms a frame, frame JS p50 17.3 -> 14.5 (software renderer).
- Stages are finer now: `reveal` (tickReveal, shadow tags), `stream` (world / roads loading and animate), `scenery` (the
  update() of fuel, malls, raceway, shop signs ... ), `knock`. Their averages go out in their own event `fpsx` once a minute
  (a = 'j<frame JS p50> i<idle ms> o<late idle tasks>', b = five biggest stages, 3-letter names): the fps event's b is cut at
  60 characters. `window.__spent` is the live tally (test tools).
- Streets missing ahead (11 Dec 2026, evening, Martin's phone at 215 km/h on Mustamäe tee by Kullo: grey ground, no streets):
  the `room` rule above left a phone at its limit ~0.2 ms of loading a frame. roads.js `missing( x, z, vx, vz )` = 2 when the
  street chunk under the car (or 70 m round it, or 1 s ahead) is not built, 1 when one 2..3 s ahead is not; main.js then gives
  the loading `share x miss` in the frame whatever the frame costs (a chunk missing 20 s stops counting). roads.js `work` builds
  the nearest waiting chunk first (the queue was in terrain-arrival order). Keep both: a dropped frame beats driving on grey.
- Promises and workers take turns between frames (11 Dec 2026, evening, same report on the desktop: fpsx `i0.5`): idle.js served a
  waiting `nextIdle()` promise first and ran the workers (street builder, world jobs) only when none waited; every facade photo
  strip awaits nextIdle, so at speed one always waited and the streets got ~0.5 ms a frame. Now one promise, then the workers,
  task by task (`turn`). Never let promises block the workers again.
- Measuring trap: with `__game.loadBudget = 400` the road builder's `tick()` never yields, so per-step times are meaningless;
  compare whole chunk times. The desktop app pane's timer queries read ~33 ms for any scene (shared / throttled GPU): use them
  only for differences, and better not at all.

## A drop caught where it happens: `dip` / `dipx` (14 Dec 2026)
- Martin: 34 FPS out of nowhere by Tulika / Sõle after three or four Polt deliveries. His own telemetry had it: GPU 9.3 ms,
  frame JS 16..17 ms, of which the `reveal` stage 9.4..10.5 ms (ordinarily 0.5..1.3). Earlier sessions the same evening show
  `rev` at 4..8 ms for a minute or two and back down. The cause is NOT found yet: the minute's events said how slow and
  which stage, not where, nor which half of the stage, nor how much was waiting.
- So: the old `reveal` stage is two stages now, `tag` (tagShadows once a second / tagNew: a walk over the streamed groups'
  children) and `reveal` (tickReveal only). In fpsx they read `tag` and `rev`.
- main.js `dipFrame`: five seconds of driving under 80 % of the rate aimed for (60, or the governor's 30) send two events,
  at most six pairs a session, a minute apart, none within 8 s of a trip across the map:
  `dip` a = `<x>,<z> <km/h> <mode>` (mode = the run's type, `polt`, `polt-pickup` or `free`), b = `j<frame JS avg> g<GPU>
  p<pacer> t<tier> c<draw calls> k<triangles / 1000>` (scene pass, `drawn` in presentNow); `dipx` a = five biggest stages,
  b = `q<reveal queue> h<held for a shader> w<shaders compiling> s<streamed chunks> m<meshes in the scene> g<geometries>
  x<textures> p<programs> H<heap MB>`; n = FPS, v = minutes driven / seconds since the last trip.
  World metres to L-EST97: E = x + 542000, N = 6589000 - z.
- When the next one comes in, read `dipx` first: `tag` high = too many children in a streamed group (something piles up);
  `rev` high with a large `q` or `h` = the queue (array shift / unshift on a long list, or meshes held for a shader that
  never finishes); `w` stuck above 0 = compileAsync not resolving.
- Checked headless (software renderer, local build + live map): the pair fires, stage split reads `tag` / `rev`.


## The first dip caught: meshes held for a shader went round for ever (14 Dec 2026, midday)
- Martin, R34, 39 FPS: dipx `rev15.0 ren5.6 ... | q0 h307 w0`, 17 min after the last trip, heap 1.28 GB. The `dip` half of the
  pair never arrived: the dataset is sampled (`_sample_interval` 3 on that flush), so a pair can lose a half.
- Cause (reproduced in node with reveal.js alone): a held mesh came back when its key was known, but `keyOf` was taken again
  and had changed (a material's version climbing, or the shadow flags tagShadows sets), so it was held and compiled again. Each
  `compileAsync` walks the WHOLE scene for its lights (three's `compile`), once per new key a frame. Old code, 300 meshes, one
  material whose version climbs: 121 warms in 120 frames and 150 meshes never shown; new code: 2 warms, all shown.
- Now: a mesh is warmed once (`userData.rw`, reset by `stagger`); the second time it is let in and three compiles whatever is
  left on first draw. At most `WARMS` (4) new compiles a frame. Held meshes that were unloaded are dropped. The release step is
  one pass, not splice + unshift per mesh.
- `dip` is one data point now: `track( name, a, b, n, v, c )` sends c as blob10 (worker, up to 160 chars) with the stages and
  `q h w W r s m g x p H T` (W = compiles started, r = meshes let in whose key had changed, both since the previous dip).
  `r` above 0 says some material keeps changing its version: find it before it costs a recompile on every draw.
- Query: `SELECT blob2, blob3, blob10, double1 FROM tallinn_racing_events WHERE blob1 = 'dip'`.

## First menu and first garage: shaders compiled ahead (15 Dec 2026)
- Martin: the menu's and the garage's first load are slow. Analytics `stall` events on his desktop: `render` frames of 1.8 .. 3.5 s
  5 .. 10 s after the start (the first menu frames) and 1.9 .. 2.6 s later on (the garage's first frame: its spot light, rim light
  and floor mirror make every car material a new program). Boot median from `start` events: 8.5 s, p90 16.7 s (3 days, 25 starts).
- finishLoading: the loading screen waits for `warmUp( scene )` (compileAsync, at most 4 s) before it goes.
- `warmShowroom` (1.5 s after the loading screen): the player's car built for the turntable into showCache, textures sent,
  the show scene compiled in the background (`compileShow`: for lookRT, and on the light path also the mirror's own target).
  warmGarage used to compile for the screen while the garage draws into lookRT (every warmed program was compiled again on
  first use): it uses compileShow now. Headless: the garage's first frame went from ~27 new programs to 5.
- Not measured on a real GPU: the app's browser pane was hidden (timers and rAF throttled). Watch the `stall` events.

## Benchmark: one fixed drive, the board of devices (15 Dec 2026)
- Martin (15 Dec 2026): the game makes no money; the goal is the biggest tech demo a browser can carry and a performance demo
  on a phone, a mid laptop and a gaming PC. Plan: project doc `claude/mootor-2-ja-benchmark-skoop.md` (benchmark, engine pass,
  WebGPU trial, an Ultra tier where post-processing is allowed). **Every engine or look change from now on is shown with the
  benchmark's numbers before and after.**
- src/bench.js `Bench`: 90 s from Kristiine down Sõpruse pst to Mustamäe (src/bench-route.json, made by
  `node scripts/perf/bench-route.mjs` from scripts/jolt-route/sopruse.json: corners rounded, a point every 4 m), 8 s up to 130 km/h,
  then held. The car is not driven: `bench.drive` puts it on the route by the clock (place = time), so every device sees the
  same streets at the same second. 5 s standing at the start first (`settle`), so the trip's loading is not in the numbers.
- While `bench.on` (main.js, "benchmark"): the level is locked (governor `auto()` false), the resolution is held at the level's
  best for the screen (frameStats), the frame limit is off (`pacer.setLimit( 0 )`), the camera is Taga; `game.update`,
  `career.update`, boonusTick, `telemetry.frame` and `dipFrame` do not run. Pause, the map, a hidden tab = `benchStop()`.
  `benchRestore` puts the player's level, limit and camera back and stands the car on its wheels.
- The result: avg (frames / seconds), low (the 1 % low: the rate of the slowest 1 % of frames), p99, median frame JS and GPU
  ms, the scene pass's average draw calls and triangles, frames over 100 ms. Points (`points`, the same sum in
  worker/index.js `benchPoints`): (0.75 avg + 0.25 low) x the level's weight (0.35, 0.5, 0.65, 0.85, 1) x sqrt( megapixels /
  1920x1080 ) x 100; 60 FPS on Täis at 1080p = 6000. A browser cannot draw faster than the screen refreshes: a result at the
  refresh rate says "try a higher level" on the card. Change the route, the speed or the sum = raise `BENCH_VER` (bench.js and
  the worker): the board starts afresh.
- Menu: Sõida > Võistlused > Jõudlustest (`RACE.bench`, a tab in buildEvTabs, rows = the five levels in evItems, `openBench`:
  the route on the map, the board of devices in the middle via `o.table`, "Käivita test" = `benchStart( tier )`). The result
  card is `#bench-res` (it holds the game like the results screen; navRoot and setPaused know it). `https://tallinn.racing/?bench=1`
  opens the page. The best per level stays in store `bench`. Event `bench` (start / stop / done with the numbers in blob10).
- **Martin's own tool for now** (15 Dec 2026, an hour after it went live: "only I see it, no other user"): the panel, the tab, the
  page, `?bench=1` and `benchStart` exist only when `benchOpen()` (main.js): the signed-in account is in the worker's ROBOT_USERS
  (`devRobot`), or the host is localhost (test tools). POST and GET /api/bench ask for the same account (`robotUser`, 403
  otherwise). Do not open it to players without his word.
- Nothing is sent from a software renderer, localhost or `?notrack` (`benchQuiet`): Claude's cloud sessions stay off the board.
- Test hooks: `__game.benchStart( tier )`, `__game.bench` (state, n). Headless (software renderer) a run is 2..3 FPS and still
  ends after 90 s, the car on Sõpruse pst's own carriageway the whole way (checked 15 Dec 2026, Mini).
- Not measured yet: any real device. Martin's three (desktop, laptop, phone) are the first rows the board needs.
- The end (Martin, 15 Dec 2026, after his first run: the car just stopped and nothing said whether it was over): at 90 s the
  numbers are taken, the bar turns green and says VALMIS while the car brakes to a stand for 2.5 s (`end` state, not measured),
  then `benchDone` stands the car, opens the menu on the benchmark's page (that level's row) and puts the result card over it
  (Vaata edetabelit, Uuesti, Kopeeri tulemus, Sulge; ESC closes the card). The page shows the last run (store `benchLast`).
  An error while showing the result still lands on the page (track `bench err`). A stop (ESC, map, hidden tab) leaves the car
  on the road with the toast "Jõudlustest katkestatud".

## Mootor 2.0, step 1: draw calls (16 Dec 2026, night)
- Martin's benchmark baseline (15 Dec): RTX 4060 Täis 5120x1305: 126 FPS, 1 % low 57, 762 draw calls, frame JS 7 ms; phone Adreno
  722 Kerge: 44 FPS, 1 % low 21, 490 draw calls, frame JS 20 ms (the phone is held back by the CPU). Plan and numbers: project doc
  `claude/mootor-2-ja-benchmark-skoop.md`.
- Probe (headless, renderBufferDirect wrapped, calls grouped by the scene child and its first group, per frame of the main
  camera): the light pillars (beacons.js) were ~240 of ~470 calls a frame on Täis: every pillar within 1.5 / 2.5 km drew beam,
  disc and ring with culling off, and three.js draws a transparent DoubleSide material in two passes. Now culled, one pass
  (`forceSinglePass`) and the ground disc / ring only within 350 m (`FLOOR`): 12..19 calls. Frame totals on the route:
  Täis ~470..525 -> 243..345, Kerge -> 202..306.
- Car: a wheel well's half disc is in the liner's geometry (one call a well); the detailed steering wheel behind closed glass
  only from Kõrge up (was Kerge up). Täis car 62 -> 58 calls, Kerge 50.
- What is left on the route, per frame on Täis: street chunk surfaces (textured Lambert, `rv rw`) 30..52, the pooled furniture /
  trees (`pooled`) 19..41 with ~1..1.4 M triangles, the car body's 22 parts (one per material, already baked), fuel stations 17..82
  and malls ~56 when close, far city 8.

## Benchmark: hitches and every run kept (16 Dec 2026)
- After step 1 the phone went 44 -> 59 FPS (frame JS 20 -> 14 ms, 490 -> 253 calls), but the 1 % low stayed low everywhere
  (phone 24, laptop UHD Mini 12 with 9 frames over 100 ms, desktop 57 of 126) and nothing said why.
- bench.js `frame` now gets the frame's own account (main.js `BF`: ms per loop stage, idle.js busy ms `idleStats.all`, shadow
  maps drawn, shaders warmed and meshes let in `revealPeek`, heap). A gap over 1.6 x the run's fastest pace + 2 ms is a hitch,
  blamed on the frame before it: the biggest stage when its JS was over the pace, else `idle`, `gpu`, `gc` (heap fell 8 MB), `?`.
  Result: hitN, hitS (hitches on a shadow map frame), why { cause: ms over the pace }, hit = the twelve longest
  [ s, gap, JS, idle, GPU, cause, top stages, flags S / W<n> / L<n> ]. One line of it on the result card.
- Worker: table `bench_run` keeps EVERY run (the board's `bench` keeps a device's best only, so a slower run after a change
  never showed) with the hitch list as JSON in `hit`. `select * from bench_run order by at desc`.
- Headless (software renderer) every one of the twelve longest frames on Kerge drew the shadow map; that proves nothing for
  a real card. Read Martin's runs before changing the shadows. Test tools: never leave `__game.loadBudget` set when measuring
  (400 ms of loading inside a frame reads as `stream` hitches).
- Martin's three runs with the first hitch list (16 Dec, 09:31..09:35; `bench_run` ids 1..3): the shadow map is NOT it (desktop
  118 of the hitches on a shadow frame, none of the twelve longest; phone 34 of 570). Phone Kerge 61 FPS, 1 % low 23: the long
  frames are 45..60 ms INSIDE the render stage's JS (ren53, ren58, ren44; few or no meshes let in), once `aud30.8`, twice a
  gap with W4 and ordinary JS. Laptop UHD Mini: gaps of 85..145 ms with 9..18 ms of JS and ~18 ms GPU, half with L1..L5.
  Desktop Täis: gaps of 28..43 ms with 8..14 ms JS and 6..10 ms GPU. So on the PCs the time is outside the game's JS.
  That first list took the run's fastest gap as the usual one (4.3 ms at 240 Hz: 4952 "hitches", every cause `render`); now the
  usual gap is the median of the last 240 (`typ`). Desktop read 107 FPS / low 43 against 126 / 57 the evening before, with
  433 calls against 762: unexplained (other car, other load, or the list's own cost; it now does its sorting only for a row
  that makes the twelve).
- Second version, same day: flags T / G / P (textures, geometries, programs new on the card that frame), the reflection pass
  as its own stage `env`, and `loaf`: the browser's Long Animation Frame entries (over 50 ms): [ s, ms, script ms, style +
  layout ms, longest script's invoker ].

## Hitches, what the second list said (16 Dec 2026, 10:01; `bench_run` ids 4, 5)
- Desktop Täis, Fabia: 141.6 FPS (the best so far; the 107 an hour before was not the engine), frame JS 4.8 ms, 501 calls, 1 %
  low 40.5. 114 hitches of ~12 700 frames, nearly all `?`: gaps of 36..46 ms (one of 140) around frames with 4..5 ms of JS and
  6..7 ms GPU; the browser's own long-frame entry for the 140 ms one has 6 ms of script and no layout. Outside the game's
  code; what, is not known (the GPU process, the compositor, another program). Two frames had 34..37 ms inside `render` with
  one new geometry (L1G1, L3G2).
- Phone Kerge: 57 FPS, 1 % low 13.7, 13 frames over 100 ms, and ALL twelve longest lie between 47.9 and 51.2 s of the run
  (Sõpruse pst by the fuel station at about -1800, 2600): every stage of the loop long at once (render 40..80 ms, the audio
  stage 30..50 ms, stream 24..30 ms), W4 on a third of them. Headless on Kerge the drive compiles 28 new programs (the fuel
  station's baked materials, a parked game car's paint) and calls the warm-up 355 times.
- Done on that: phones start ONE shader compile at a time (reveal.js `setWarmLimit( 1, 1 )`, main.js by `isTouch`; elsewhere
  four a frame as before). Not proven to be the cause: the next phone run says (flag `x<n>` = the frame's yardstick sum took
  n times its usual, so the whole thread was slow; `progs`, `warms` = the run's totals; `cal` = the yardstick's usual ms).
- Also measured headless (Kerge, 40 s of the drive, sampling heap profiler): 21 MB of garbage a second, 8.4 of it the street
  chunk builder (roads.js buildSteps: polygon, mesh, strip, buildProps, put), 2.7 world.js sinkStep (computeVertexNormals,
  visGround); the heap runs 350..450 MB. A candidate for the phone's long frames (GC), untouched so far.

## Mootor 2.0, step 2: loading in shorter steps, less garbage (16 Dec 2026, late morning)
- Phone after "one compile at a time" (`bench_run` 6): 58 FPS, 1 % low 23, no frame over 100 ms (13 before), longest 80 ms
  (166), the three seconds by the fuel station gone. One run against one. No `x` flag: single frames now, among them
  `str33..35` (a builder step far past its slice).
- How a builder step is timed (test build only, /tmp script: every bare `yield;` in roads.js gives its line number and
  work() records each next()'s ms; headless Kerge on the benchmark's drive): the longest steps were buildProps (one call,
  up to 42 ms, mean 10.6), the ground section before the first rasteriser yield (32 ms), the surfaces' setup loops (20 ms),
  buildWater (20 ms, rare). Now buildProps is a generator (yields every 16 props, every 16 panels and per type) and the
  other sections check the clock between their loops. Longest step after: ~20 ms, a different one each run (the box is noisy).
- Builder's p / uv / i are growing typed arrays (`Grow`, with an array's push and length) and mesh() hands them over without
  a second copy; world.sample keeps its tile key string while the tile is the same (it made a string per height lookup),
  the harbour lookups too. Garbage on the drive (sampling heap profiler, 40 s): 21.7 -> 18.5 MB a second. Still there:
  world `pump` 3.9 (aoSkirt, PlaneGeometry, makeBuildings), sinkStep 2.8 (computeVertexNormals, visGround), the builder's
  rasterisers (arrays of [ x, y ] pairs: `cell()`), render 1.8.

## Mootor 2.0, step 3: draws that drew nothing (16 Dec 2026)
- A probe that names every draw by its material (16 Dec, the benchmark route): on Mini 23 of about 270 draws a frame had no
  instance or no triangle in them, on Täis 9. three.js sets the program and uniforms up before it finds the count is 0.
  - tree models (foliage.js `write`): a species with no tree near the car is `visible = false` (Mini has no tree models at
    all: 21 draws a frame for nothing);
  - car models (car.js `noTris`): a part the GLB has no triangles for is hidden at load (the 22B has two, one transparent
    and so drawn twice);
  - brake and reversing glows: hidden while their opacity is 0 (8 draws a frame), after each has been drawn once so the
    shader is compiled with the car; `forceSinglePass` (additive, no depth written);
  - the four wheel wells are one mesh in the body's frame.
  The player's car: 58 -> 47 draws on Täis, 50 -> 39 on Mini (headless, same build otherwise).
- **Street surfaces were looked at and left.** A chunk draws one mesh a material (asphalt, parking, walk, paving, kerb,
  mark: about 7 chunks of each on Täis, 4.5 on Mini), and they are separate materials because each layer has its own
  polygon offset and render order. Folding them into one needs real height steps instead of polygon offset on every
  street of the map: a job of its own with a z-fighting risk, for at most 20 draws a frame. iron / rail / sleeper / wear
  are already hidden beyond the first ring (8 and 11 Dec).
- Martin's laptop (Intel UHD, Mini, 1352 x 665, 15 Dec): 48 FPS, JS 10.6 ms + GPU 16.8 ms, 295 draws, 0.33 M triangles. The
  JS side is mostly `render` (the cost of submitting draws), so fewer draws help it twice. Not measured again after this step.
- Testing: the probe's "SH" label means the shadow pass only where the tier has a shadow map (Mini has none, there it is
  the main pass).

## The menu while the city loads (20 Dec 2026, afternoon)
- **Superseded on 23 Dec 2026 by "The menu first, the city later" (end of this file): no city is drawn behind the first menu.**
- Martin: the first menu came up but could not be navigated, the 3D city loading behind it. Cause: the loading screen leaves when the
  ground round the car stands, and the menu then gave the rest 14 + 10 ms in every frame, let every new mesh and shader in at
  once, and the parked cars' models (creased normals, 24 models) were one block of 0.6 .. 0.9 s 2.5 s after the start.
- Now (main.js, "the city behind the menu", `city`): the menu loads between the frames (idle.js) like a drive, nothing for 40 ms after a
  key or a click, and a 7 ms slice in the frame only after 0.8 s without keys or mouse. Until `cityBusy()` is false the menu
  stands on the loading screen's picture, blurred (`#menuwall`), with the city drawn behind it on every fifth frame and meshes let in
  by bytes; then it fades to the finished city, drawn on every second frame. `warmShowroom` waits for that too.
- A drive started before the city is whole: `startGame` puts up the loading screen where the car stands (`spawning.whole`, at most
  8 s) unless what was started is a trip itself.
- src/crease-worker.js: the parked cars' normals in a worker, same functions and result as before.
- **The street builder and the world's chunks are still built on the game's thread, in slices.** They read heights, masks and each other's
  rasters all the time; a worker for them is a project of its own.
- Headless, GPU work stubbed, 2 cores, a key every 0.15 s: longest block 831 .. 963 ms -> about 130 ms, slowest key 719 .. 956 ms -> about 115 ms;
  untouched, the city is whole as soon as before (8.7 and 9.4 s after the loading screen). Uploads and shaders on a real card: not
  measured. Watch the `stall` events.

## The street builder's long steps, again; why it is not in a Web Worker (21 Dec 2026, evening)
- Martin asked whether compiling / building "on the user's side" would end the stutter. Everything already runs there; what
  holds a frame is main-thread work. Measured (headless, Kerge, the benchmark's 90 s drive, CPU profiler at 0.5 ms, the scene
  drawn one frame in ten so the loop has idle time as on a real card): street builder 8.3 s of the 89 (93 ms a second),
  sinkStep 1.1 s, world pump 0.5 s, GC 0.5 s with four pauses of 19..31 ms.
- What counts for a hitch is the longest stretch the builder keeps the thread, not its total. Before: 33 stretches over 16 ms,
  the longest 69 ms. Sections that never looked at the clock: the pavement triangle loops (`d.sw` / `d.swa`: classing by
  piece, then laying, thousands of triangles), relay.js `lips` (every laid triangle searched at 0.5 m), three `ribbonMask`
  calls in a row, deck-gaps.js `deckGaps`, relay's wall test, and lane-cap.js `capUnder` whose `( t & 8191 ) === 0` with t
  stepping by 3 looked every 8192 triangles. Now each hands the frame back on `tick()` (`lipsSteps`, `deckGapsSteps`; the
  plain functions remain for the tests). After: 3 stretches over 16 ms, the longest 21 ms, same box. Left: one big
  `Builder.polygon` area (21 ms), the inline loops at buildSteps' ground section.
- Same picture: 27 chunks at three places (Kristiine, the Pärnu mnt viaduct 135,1772, Laagna's cutting 3317,137) hashed
  mesh by mesh, old code against new at the same slice: no difference. (Old code built whole against old code built in
  slices differs in the fourth decimal of 7 chunks: the order neighbours arrive in, not this change.)
- **A Web Worker for the builder is a rebuild of the map model, not a move.** buildSteps (2 750 lines) reads the world's
  heights (smoothAt, heightSmooth, height, harbour, masks), its neighbours' built chunks (seams, forks, rim seeds) and the
  hooks main.js wires from about 25 place modules (roads.own / bare / hidden / over / level / clearAt / asphaltAt: football,
  Vabaduse, ski jump, Pakri, the kart tracks, the airport, fuel ...), each made with ( world, scene ), and leaves some 30
  fields on the chunk for the physics and the ground (adj, mask, deck, tun, corr ...). A worker would need the world's
  heights and every one of those modules in a scene-less form, build every chunk itself (neighbours live with it), and post
  buffers and fields back. Baking the meshes into the map instead would end fixing the map in code (each roads.js fix =
  a full rebake). Order if it is done: (1) place modules' predicates split from their meshes, (2) builder output as plain
  buffers + fields, mesh made by a thin main-side step, (3) model in the worker. Tools for measuring: project doc
  `claude/ehitus-pealoimest-valja-skoop.md`.

## Garbage, and shaders that compiled on the frame after all (22 Dec 2026)
- Garbage: scripts/perf/profile-drive.py with ALLOC=1 and alloc-read.py. 40 MB a second (18.5 on 16 Dec), now 31..33: src/lean.js (`vertexNormals`,
  `gridGeometry`, `chunkKey`: the same results as three's and plain code), roads.js `_fx` / `_fy` in a typed array, no Math.hypot or Map walks in what is asked
  thousands of times. **The GC pauses did not get shorter** (three alternating pairs: longest 46..59 ms before, 40..67 after): the long ones follow the
  size of what is kept, not of what is thrown away. Half of the rest is buildSteps, too big a function for V8 to optimise.
- What did hold the frame, at the same places every run: 70..150 ms in setProgram, 3..4 times in 90 s. (1) reveal.js marked every material let in behind
  the loading screen as known, drawn or not, so its next mesh down the road was not warmed. (2) `known` outlived a change of tier (now `forgetWarm` in
  applyDetail). (3) A warmed program's first use still waits for the driver's uniform list, seven programs at once for a city car: `askPrograms` asks in the
  idle time before the mesh is let in. (4) `renderer.debug.checkShaderErrors` is off except on localhost. Worst shader frame 100..143 ms -> 27..29 in two
  runs of three (88 in the third, after the run's end). Check: scripts/perf/late-shaders.py must print no compile.
- Fuel stations are built and merged in two idle turns, viaducts in one; structures.js `onStreet` skips streets by their box.
- The whole-thread count of long stretches did not change clearly on this software renderer (noise of 30 % between runs). Real devices decide.
- Same picture: 27 chunks hashed; four have two states that the OLD code too flips between from run to run (arrival order).

## Streets missing under the car on a phone: the builder's loops, the order, the time (22 Dec 2026)

Martin's phone, benchmark drive: no hitches, but he often drove on ground whose street was not built yet. The map work of 16..21 Dec had made a chunk 3.7 times
dearer (phone emulation, x2 throttle, ms a chunk: 16 Dec 202, 19 Dec 419, 21 Dec 724), not the hitch work of 21..22 Dec.

- **A loop over a chunk's cells goes into `src/build-loops.js` (or a module function), never straight into `buildSteps`.** V8 never optimises that generator, so a
  loop written in it runs several times slower. Moved: gapRow, scanFill, relaxUp / relaxDown, markKind, dropCaps, carryRow, topCells. `growMask` lets the ground
  grids skip 20 ribbon questions a node. 289 -> 239 ms a chunk on average of three alternating runs.
- **The order is by arrival** (`roads.turnOf`): seconds until the car is on the chunk if it goes on as now, counted from when the chunk could be ready (`took`).
- **At speed the way ahead is asked for one chunk past the radius** (roads.update).
- **`world.streetsDue`**: while a street on the way is missing the world's jobs get 30 % of the time between the frames, the streets the rest.
- Emulated drive, share of it with no street under the car: x2 throttle 66 % -> 1..5 %, x3 35 % after. Swiftshader draws at 20..30 FPS, so a real phone does better.
- Tools: `scripts/perf/builder-bench.py` (ms a chunk, CPU profile, `HASH=` every mesh as hashes to prove a rewrite changes nothing; alternate old and new, the
  box is +-30 %). A few chunks differ run to run with the order their neighbours were built in (2032_2392, 2006_2376, 2019_2383): run such a place alone.

## Plain streets past the built ones: src/far-streets.js (22 Dec 2026)

Martin's phone after the fix above: smooth, but "the street appears on the placeholder like a slap, quite near". A light tier builds streets one 250 m chunk round
the car while its haze ends at 850 m, so every street came up in plain sight; and the ground's class map has light paving slabs under the city's streets, so a light
road turned dark at once. Emulated phone drive, no asphalt in the picture 100 / 200 / 300 m ahead: 35 / 84 / 99 % of the time before, 0 / 0 / 0 after (x3 throttle too).

- `roads.far`: chunks from the build radius out to `farR` (the world's radius), data only. They move to `roads.chunks` when they are to be built, so everything that
  walks `chunks` (and the tools' "every chunk has its group") still sees only chunks that get built.
- `roads.preview( c )`: ribbons of the asphalt car ways and decks at their own width and height, the planned paint; about 4 ms. Built before any full chunk, not through
  reveal.js (it waited there behind whole chunks). `farClass`: a copy of the class map with asphalt under carriageways, yards and car ways.
- Taken away in `animate` once the built group is in the scene AND wholly let in (`c.group` is set a few steps before the group is added: without `parent` there was a gap).
- `roads.near` is taken (another module's function): the wider ring of keys is `roads.ring`.
- Cost: +15 draw calls of 331 on Mini with the paint (over the gate's 3 %), so tiers 0 and 1 have no paint there (`farPaint`); triangles +0.8 %.
- Still pop in with the built chunk: kerbs, lamps, fences, signs.

## Trees flickered when a street chunk came in: World.refreshTrees (22 Dec 2026)

Martin's phone, after the plain streets: "the street is fine now, but the trees flicker". When a street chunk is built `cullTrees` takes the trees off its lanes and
sets their feet on the final ground. It threw the chunk's trees away and built them again, and on the tiers without tree pools (0..2) the new mesh waited in
reveal.js behind the whole street chunk: every tree of the chunk was gone for 0.1..8 s (emulated drive: 24..35 times in 90 s, right beside the car too). An old fault;
the street-first order of the same day made the gaps longer. Now the instances are rewritten in place. A mesh that is in the picture is never replaced through `stagger`.
Checked: the rewritten matrices and colours equal those of a rebuild.

## The load ladder: src/ladder.js (22 Dec 2026)
- Martin, 22 Dec 2026, after reading how linnaring.com keeps its picture smooth (project doc `claude/linnaring-com-tehnikaanaluus.md`):
  build its three cheap ideas (the frame stretched sharply and the streaks: `.claude/rules/look.md`; this one is its `hold`).
- In a heavy place the game sets costly things aside one at a time and takes them back when there is room. It acts before the
  slower rules: pacer (2 s of late frames), resolution scaler (1.5 s, GPU only), governor (3 s, a whole tier, shaders compile).
  Judged in main.js beside `pacer.cost` on the same number (the longer of the frame's JS and the GPU's time) against the 60 FPS
  frame (33 ms under `governor.cap`): down a rung when the median of a second is over 92 % or a sixth of the frames are over
  it; up after `calm` seconds with nine in ten under 70 %. A rung given back and needed again within 12 s doubles `calm`
  (8..120 s), a minute without a step halves it. Not while a trip loads, in the menu, paused, or in the benchmark.
  Without the GPU's clock (Safari, Firefox, most phones; `blind`) the window's pace counts too: under 57 drawn frames a second
  is over, and no rung is given back while it is. (The first version counted every gap over 1.25 slots as that frame's work:
  Martin's 72 Hz phone at 62 FPS lost `cars` and `trees` within minutes, event `hold` 22 Dec 15:08, each missed refresh being 28 ms.)
- Rungs (main.js `ladder`, lightest loss first): `shadow` (the kept map drawn again after 1.8x the step and wait:
  `shadowCache.slow`), `env` (a side of the reflection cube half as often: `carEnv.slow`), `cars` (half the tier's city cars;
  the ones standing stay until the car leaves them), `trees` (detailed tree models 0.7x as far, 0.6x as many).
  **A rung must cost nothing to take or give back**: no geometry rebuilt, no shader compiled, no target resized. `applyDetail`
  calls `ladder.clear( true )` first, so a tier change starts from the tier's own values.
- Event `hold`: a = rung, b = `on` / `off` + ` j<median work ms>`. `__game.ladder` (`step`, `taken`, `calm`).
  `node scripts/ladder-test.mjs` runs the rules on made-up frames (in `npm test`).
- **Not measured on real hardware.** Whether the four rungs buy enough is unknown until the `hold` events are read; smoke and
  photo facades were left out (setMax empties the puffs, a smaller radius frees and reloads textures).
- Found on the way: `dt` in `frame()` had no floor. `last` is set from performance.now() after a pause, a trip or a results
  screen, and the next animation frame's own time can lie before it; a negative dt ran the pedals' ramps backwards (headless,
  after a 5 s step on the main thread: throttle 55, brake 69, nitro 34 by themselves). dt is now at least 1 ms.

## A long session that starts to stutter; the paused game drew at full rate (22 Dec 2026, evening)
- Martin, desktop, 25 min session with some twenty minutes paused: runs well at first, "after a while it starts to stutter
  properly ... does the browser's memory fill up?". **Cause not found.** His session's four `fps` events show no trend
  (p99 21, 21, 29, 17 ms; longest 100, 54, 79, 58; GPU median 6..10 ms; scaler at 1.00, so the stretch never ran; no `hold`).
- Headless on live, Kerge (`/tmp` scripts, not in the repo): standing 2 min, paused 10 min, and two benchmark laps: JS heap
  365 MB, geometries, textures, programs, scene objects and DOM nodes all stand still. So no leak in what three.js and the
  heap count there; Täis on a real card (photo facades at 400 m, VRAM at 5120x1440 with MSAA), audio and the live city are untested.
- A paused frame drew the whole scene at the pacer's rate (120 a second on his screen). Now ten a second (`pauseDrawT`).
- Event `mem` every two minutes (see main.js beside `ladder`): read it by session to see what grows before a slow stretch.
- A `stall` event's `h` on his desktop: 768 MB 15 s into a session and 1006 MB 4 s into the benchmark's; headless Kerge is 365.
- Martin, 19:54: the stutter began AFTER the pause ended. Headless on live with sound running (Mini, 14 min paused): the frame's
  JS before / after the pause p95 12.3 / 11.2 ms, longest 21 / 21 ms, heap 370 / 370 MB, nothing grew. Not reproduced. What is
  left is on a real card at Täis: twenty minutes of full-rate drawing while paused (heat, now ten frames a second), or the GPU
  clock / pacer after a long pause. Next: his same test on the new version, then the session's `mem` and `fps` events.

## Street chunks this device has built come from its cache: src/bake.js (22 Dec 2026, night)
- Martin, after Trollvei 84 (everything precomputed): "can the device do more ahead, offline?" Trial first (branch `claude/proov-webgpu-kupsetus`, project doc
  `claude/proov-webgpu-ja-kupsetus-2026-12-22.md`): 88 % of a street chunk's time is the middle of `Roads.buildSteps`, the part that computes the surfaces.
  From the server a baked chunk is 0.8..1 MB gzipped (the map is 15 times smaller), so the bake is kept **on the device**: the first build of a chunk
  writes what the middle left into the browser's Cache storage, the next one (same map, same build) skips the middle. He said yes to this the same evening.
- `buildSteps`: the block `middle: { ... }` is skipped by `break middle` when `c.baked` is there. **What the end of the function needs must be declared before
  that block** (B, g, ras, LV, N, ox, oz), and a new field the middle sets on the chunk goes into `FIELDS` in bake.js. A helper that leaves something on a
  Builder for its mesh (lane-cap.js `B.up`: the normals read it) is kept by itself (every own field but OWN). The middle's only effects outside the chunk are
  `W.setMask` and `W.groundMat`: `apply` repeats them; a new one must be repeated there too.
- Asked in `enqueue`, once, when a chunk is first to be built (not for the far ring: a bake is 3 MB in memory). The version (`__BAKE_VER__`, vite.config.js)
  is the map's version and a hash of src/, public/*.json and public/paint: any change starts the cache afresh and deletes the old one. 120 chunks at most on a
  device with 4 GB or less, 600 otherwise, about 1 MB each. Any failure turns it off for the session. `?nobake` turns it off; `__game.roads.bakeStore`.
- Check: `python3 scripts/bake/cache-check.py` (dev server and a browser, so not in `npm test`): at three places every builder mesh and field of a chunk
  from the cache hashes as the one built. The meshes that do differ (MeshLambertMaterial) differ between two loads without the cache too: `NOBAKE=1`.
- Measured (software renderer, Kerge, the benchmark's drive, scripts/perf/profile-drive.py with `USERDIR`): buildSteps 4.6 s of the 90 without the cache,
  4.8 s on the first drive (the bake is written), 2.9 s on a later one with 48 of 61 chunks from the cache. A chunk from the cache still costs about half
  on this route: the end of buildSteps (furniture, parked cars, the ground's dip and resink). The longest frames did not move in these runs. Real devices decide;
  event `mem` carries `b<from cache>/<built>/<errors>`.
- Draw calls, counted the same evening (scripts/perf/drawcalls.py, start and Sõpruse pst): street surfaces are 34..56 of 220..373 on Mini and 99..133 of
  277..485 on Täis. The trial's page (305 -> 13) drew streets only and out to 1200 m; in the game the surfaces are a sixth to a third of a frame's calls.

## Street surfaces in one draw call a material: src/street-batch.js (22 Dec 2026, late night)
- Martin said yes knowing the count: street surfaces are a mesh a material a chunk, 34..56 of a frame's 220..373 calls on Mini and 99..133 of 277..485 on Täis.
  Now each of ten materials (asphalt, kerb, paving, walk, parking, mark, gravel, cobble, sand, turf) has one three.js BatchedMesh and a chunk's mesh is copied
  into it. **The chunk's own mesh stays in its group, hidden** (`visible` false, `userData.bt`): tools, rays and the cache check read chunks as before.
  Not batched: iron, rail, sleeper, wear (hidden past the first ring by propLod), tunnels, walls.
- The batch draws with a twin of the material (clone + the same `onBeforeCompile`, `customProgramCacheKey` and `userData`): a material shared by batched and
  plain meshes would change its program back and forth within a frame. **A change to a street material after the first chunk is built must be made on the
  twin too** (`roads.batch.b[ k ].bm.material`); today nothing changes them.
- Room: BatchedMesh only appends and its `optimize()` moves and uploads the whole buffer, so `Room` (free ranges, best fit, split and joined) gives the room
  out and `put` sets three's private `_nextVertexStart` / `_nextIndexStart` before `addGeometry`. **Tied to three r187: read BatchedMesh.addGeometry again
  before raising three.** Size: slots x the mean chunk x 1.3 (`KEYS`), 25 slots at radius 1 and 40 at radius 2 (the chunks that stand built at once, measured:
  25 and 34). A mesh that finds no room, or whose attributes do not fit, is shown as a plain mesh as before (`n.plain`). No repack, no stall.
- `roads.setBatch( on, slots )` from applyDetail: **on from Kõrge up** (tiers 3..5); `?batch=1` / `?batch=0` by hand. Not on the light tiers yet: no real phone
  has run it (WEBGL_multi_draw and two more textures a material; where the extension is missing three draws the parts in a loop), and the room is 1.6 MB a
  slot in memory and again on the card (40 MB at radius 1, 64 MB at radius 2) on top of the chunks' own arrays. Turn it on there after Martin's phone and
  laptop runs with `?batch=1`.
- A new chunk's meshes are copied three a frame or 600 kB (`tick`, from roads.animate); the plain street of far-streets.js stays until they are in (`c.bq`).
- Measured (software renderer, Täis, scripts/perf/shots.py at its 16 places, `QS='&batch=0'` against `&batch=1`): draw calls 4947 -> 4107 in sum (-17 %;
  Sõpruse 402 -> 299, Kadriorg 319 -> 242, Pirita 188 -> 188), triangles 3..14 % fewer (each part is culled by its own box). The pictures: 0.04..2.4 % of
  pixels differ, in leaves, windows, the car's plate and the paving's random texture; streets, kerbs, paint and shadows on them the same (two looked at side
  by side). A drive of twelve places with two changes of level: 485 meshes copied in, none left plain, no error, every batched mesh hidden.
- **Not measured: frame time.** On the software renderer it says nothing; Martin's desktop benchmark (Täis) before and after is the number.

## A small freeze as a yellow pillar came up: the station, not the pillar? (22 Dec 2026, late)
- Martin felt a hitch when a fuel station's pillar appeared. Headless: the pillar added 3 draw calls and no program. The station is built within 600 m,
  often at the same moment; merging its parts (`bake`) was one block, 4.8 ms median and 14.4 longest of 24 stations. Now reveal.js `bakeIdle` hands the
  frame back every 2 ms (longest 3.3, same box); `bake` itself is unchanged for the others. **The cause on his machine is not proven.**

## The menu first, the city later (23 Dec 2026, night)
- Martin: the first boot and getting to drive take very long and the menu hangs while the 3D world loads behind it. Of two scoped ways (project doc
  `claude/esimene-boot-skoop.md`) he chose this one. Before: `start` median 10 s on desktop and phone (7 days, 40 starts); 8 of 23 desktop sessions had one
  `render` frame of 1.5 .. 2.2 s in the first seconds: shaders and textures of the city drawn behind the menu.
- Now: boot() opens the menu (`loaded`) as soon as World.init and Game.load are in, on the loading screen's picture. Until the first drive `frame` stops at
  `menuWork`: **nothing of the city is drawn behind the first menu**; it is built between the frames, nothing for 60 ms after a key. `spawning.bg` = the first
  placing of the car behind the menu, it has no trip screen and must not touch loadScreen (the "press any key" gate may be up).
- The first drive (`city.first`, trySpawn) waits behind the loading screen for physics, the car's own model, the built city (`whole`, 8 s at most), the shaders
  (`warmUp`, 4 s at most), then `city.show` = 8 frames from the real camera with dt 1 ms, so the uploads land there (`firstShown`). After it all is as before,
  the menu included (the live city behind it).
- What the start does without comes in `cityArrived`: the other cars' models (`loadCars`, car.js), parked cars, amb.mp3 and world.mp3. A new big file for the
  whole game belongs there too, not at module load.
- vite.config.js `early-data` puts preload links for World.init's and Game.load's files into index.html. A file they stop asking for must leave that list.
- **public/city and public/models are asked for with a version (src/ver.js `cityUrl`, `modelUrl`) and kept a week** (public/_headers). Never fetch from them
  with a bare address: it would keep an old file for a week. three.js loaders get it by themselves once ver.js is loaded.
- The garage opened before its warm-up shows the car's picture for at most 5 s (`showroomReady`), textures go to the card one a turn.
- Event `first`: a = car, b = `whole` / `part` (the city was built when Sõida was pressed), n = ms from the press to the wheel, v = seconds since the page opened.
  `start` (n) is now the seconds until the menu.
- Headless, 50 Mbit/s, 40 ms, draw calls stubbed, old and new build side by side: menu 13.3 -> 4.5 s; Sõida pressed 1 s later: at the wheel after 17.4 -> 15.3 s;
  pressed 12 s later: 0.1 -> 1.6 s behind the screen. With real drawing the longest block (2.9 s, software renderer) lies behind the screen. Real devices: not measured.

## The places' rules apart from their meshes: src/place-rules.js (24 Dec 2026)

Step 1 of taking the street builder off the main thread ("why it is not in a Web Worker" above; Martin said yes on 24 Dec). The builder asked about 25 place
modules whose answers were closures made beside their meshes, with ( world, scene ). Now:

- **`src/place-rules.js` is the one module the builder, the world, walls.js and raceway.js are wired from** (`ROAD_RULES`: clearAt, asphaltAt, own, over,
  goneWay, overSW, bare, hidden, level; `treeClear`, `noRail`, `wallGoneCity`, `wallGone`, the lists for DROP_WAYS, DROP_DECKS, LOW_RAIL). It answers from
  data alone: no scene, no mesh, no page. main.js only assigns it.
- **Every place keeps its rules in `<place>-rules.js`** and its class reads the same file, so the picture and the builder cannot disagree. A rules file may
  import JSON, other rules files and three's maths (CatmullRomCurve3); never the place's own class file, roads.js, world.js, reveal.js, flags.js, a canvas.
  **A new place that tells the builder anything puts that into a rules file and adds it to place-rules.js**, not into main.js.
- The tracks: `src/kart-rules.js` `kartRules( D, level )` is the lap's raster and its five answers; `src/track-rules.js` makes one per track and hands the
  same object to the class (`kartTrack( D, O, K )`). Jaanimäe and Vasalemma add their own (the joker, the gravel, the site's grid) in their rules files:
  a class that answers more than its lap's rules must say so there (the sample below found exactly that).
- The airport's paving mask was stroked on a canvas at the first question. It is a file now, `src/airport-mask.json` (run lengths, 23 KB, Chrome's fill),
  read by airport-rules.js. airport.js `canvasMask` still draws it and a dev server compares the two; `python3 scripts/airport/mask.py` after a change of
  airport-data.json.
- `node scripts/place-rules-test.mjs` (in `npm test`): bundles place-rules.js, fails if its graph reaches a module that has a rules file of its own or
  names the page, loads it in Node and asks a dozen places.
- Proof that nothing changed: every hook sampled in the running game before (0.5 m grid over the 10 196 blocks of 16 m where any rule says yes, found
  on a 4 m grid over the whole map; 10.4 million points a hook) and the new module asked the same in Node: no difference. builder-bench.py HASH at 13
  places (63 chunks; the old code twice: stable): see the project doc `claude/ehitus-pealoimest-valja-skoop.md` for the result of the run.
- How the files were made: the top-level statements a rule needs (scope analysis), moved verbatim; the class file imports back what it still uses.
- Not done: steps 2 (builder output as plain buffers and fields) and 3 (the model in the worker). The world's heights and the neighbours' chunks are
  the next things the builder reads that a worker does not have.

## The long benchmark drive: Läbi linna (24 Dec 2026)
- Martin (24 Dec 2026, about to run the three devices): Sõpruse pst alone has too little in it; he wants a longer drive through the city with the sea,
  far views, many houses, the light pillars, "so that we test everything".
- bench.js `BENCH_ROUTES`: `sopruse` (ver 1, 90 s, as before) and `city` (ver 2, 290 s, 10.3 km): Pirita tee from under the Maarjamäe memorial along the bay,
  Narva mnt at Russalka, Reidi tee, Ahtri, Mere pst, Viru väljak, Narva mnt, Maneeži, Gonsiori, Estonia pst, Vabaduse väljak, Kaarli pst, Luise, Endla,
  Kristiine, Sõpruse pst to Tammsaare tee. Same speed and mechanics (place = time, 130 km/h). `bench.setRoute( id )`, `bench.begin( tier, id )`,
  `benchStart( tier, id )`, `openBench( tier, id )`; the route array is `bench.P` (`bench.R` is the result).
- The route: `node scripts/perf/bench-city.mjs` writes src/bench-city.json (route + sections). Routed by src/nav-route.js through named streets (`VIA`),
  a two-way street 1.6 m right of its centre, jogs of under 6 m with a turn in them dropped, corners rounded, a point every 4 m. `CITY=1` checks it against
  the game's own carriageways: 0 of 2 595 points past an edge. Put a via point INSIDE its street, not at a junction (the snap took Narva mnt for Reidi tee
  and the router went round by Petrooleumi), and the last one is snapped by the way the drive arrives (it made a U-turn on Sõpruse pst otherwise).
- **Stretches**: the long drive's result has `sec`: [ name, avg FPS, 1 % low, longest frame ms, draw calls, k triangles ] for Pirita tee, Reidi tee, Sadam ja
  Viru, Kesklinn, Vabaduse väljak, Endla, Kristiine, Sõpruse pst. On the result card (the lowest 1 % low in yellow), in "Kopeeri tulemus", and in
  `bench_run.hit` as `sec` (the JSON may be 6 kB now). `select id, dev, tier, avg, low, p99, json_extract(hit, '$.sec') from bench_run where ver = 2 order by at desc`.
- Each drive has its own board and its own saved results: the version is the board (worker `BENCH_VERS = [ 1, 2 ]`; stores `bench` / `benchLast` for the
  short one, `bench2` / `benchLast2` for the long). The menu lists the long drive first (keys `bench:c<tier>`), then the short one (`bench:<tier>`).
- **The performance floor still reads ver 1 only** (/api/perf/floor): the freeze's yardstick did not move. Whether the long drive becomes the floor is
  Martin's to say once its numbers are in.
- Checked headless (software renderer, Mini): the whole 290 s, the car on the carriageway at five places (the sea on the right on Pirita tee, the centre's
  houses), `end` at 10 314 m, the card with eight stretches. Not checked: any real device, the board with a real run, a phone's memory over 10 km.


## The graphics context was lost on the desktop (24 Dec 2026, afternoon; cause not found)
- Martin's desktop (RTX 4060, Täis, 5120 x 1305), the long benchmark, twice (13:38 and 17:06): a white picture with the HUD over it, "240 FPS".
  His earlier run that day (11:18, bench_run 20) was whole; the laptop and the phone ran the same build at 14:13 without it.
- What the events say (Analytics Engine, sessions 095ti7lk and u45hysgb): after `bench start` only `fps` rows of 240 with no `ren` in the frame's
  parts, and `mem` rows of `g26 t20` (26 geometries, 20 textures: the renderer's counts start again after a restored context). No `error` row. So the
  context went and three.js stopped drawing. This is read off the events, nobody saw the browser's message.
- A guess, not checked: Chrome's GPU watchdog. The morning run had one frame of 8.1 s on Pirita tee with five programs linked in it (`T1G10P5`) and
  2.3 and 2.2 s more; a longer one of those ends the GPU process. Went live between the whole run and the broken ones: Sketchfab boats on the upper
  levels (e8e5c687), highway shoulders and paint (068e2c59), Haabersti's ramps, the place constitution with Vabaduse (bdda9a11).
- Not reproduced: headless (swiftshader) at Täis draws Pirita tee and Vabaduse whole.
- Now (main.js, by the renderer): `webglcontextlost` writes the event `gl | lost | <bench state, metres, level, size, programs, geometries, textures>`,
  shows a notice and reloads the page once; a second loss within two minutes leaves the notice with a button.
- Next: which programs link on the frame at Täis in the first 30 s of Läbi linna (they are not warmed), and warm them behind the loading screen.

## The board shows every run of your own (24 Dec 2026, evening)
- Martin: "mul pole õrna aimu, kas see skoor 19243 on hea või halb, ja kõik mu eelmised testid, ma siin edetabelis ei näe neid". The board had one
  row a device (table `bench`, its best); every run was in `bench_run` all along (23 rows since 15 Dec).
- `GET /api/bench/runs?ver=[&pid=]` (ROBOT_USERS): the runs of this browser's pid and of every pid with a board row under the account, one drive
  (`ver`), all levels. main.js `benchBoard` lists them under the devices as "Sinu sõidud": this level's first, newest first, p99 and frames over
  100 ms, and the change in points from the run before on the same device and level. Checked headless with his six rows of Läbi linna (the
  endpoint's SQL run on D1 by hand); not seen in his browser.
- His desktop's third run of Läbi linna (bench_run 23, 20:27): 134 FPS, 1 % low 26.2, p99 18.6 ms, 10 frames over 100 ms, 19 243 p (the morning's:
  73, 6.3, 35.8, 18, 10 070; that one ran with the screen at 80 Hz, so its average is capped, the lows and p99 compare). The context was not lost.
  Longest frames: 1.14 s at 6.5 s and 0.97 s at 16.4 s (programs linked in the frame), 0.5 s at 75 s, 0.4 s four times.

## No shader linked on a drawn frame: scripts/perf/shaders.py (24 Dec 2026, night)
- Martin's desktop run of Läbi linna still had frames of 1.14, 0.97, 0.5 and four of 0.4 s, all with programs linked in them (`P1`..`P4` in the
  run's `hit` rows). `scripts/perf/shaders.py` drives a benchmark route at a level (TIER, ROUTE, SECS) and lists every program made inside
  renderer.render() rather than in a warm-up, with the material, its variant flags and the mesh's owner. Headless, so no times: names and counts.
- Before (whole drive, Täis): 15. Seven of the concert at Lauluväljak (13 to 30 s: his 16.4 to 18.3 s frames), two of the harbours' quay kit,
  Silja and Isabella and the cones at Vanasadam (his 56.9 and 75.2 s), one of the workshops, two of the shadow pass (his 200.5 s). After: 0.
- **The five places** filled their groups without stagger(): now `staggerAdds( group )` (reveal.js) where the group is made.
- **The shadow pass** has its own programs, which compile() never makes: three.js draws a caster with one depth material whose map, alpha test
  and side it sets from the caster's material, so each of plain / instanced, one side / both, with / without a cut-out is a program, linked when the
  first such caster comes into the sun's box. main.js `warmDepth()`: eight specks (one point three times) covering the eight stand in the scene for
  the first four shadow maps after a level is set, behind the loading screen. Four, not one: the first map after shadows come on is drawn with the
  frame before's light counts (no shadow), a different program from every later map's.
- The tool's own trap: a program's key holds the text of the material's onBeforeCompile, so a wrapper round it makes every program look new. The
  wrapper answers toString() with the original's text.
- Not checked: his desktop. What a headless run cannot show: how long a warm-up itself takes there, and programs of other levels and routes.
  Places off the benchmark's route are not covered: 30 of the 49 place modules still add without stagger.

## The other places, and what a shadow program really is (25 Dec 2026, night)
- Martin: yes to the places off the benchmark's route. `staggerAdds()` now also in airport, bussipark, kristiine, structures, tabasalu, kopli,
  quarry-works, live, zootrain, ships, fleet, garage-ramps, crates, ground-paint, drone, drag, jaanimae and vasalemma (their own ground).
  Left as they were: the effects made once at the start (smoke, skids, tyre scatter, car shadow, tree cards, the wash drops, knock, filmer, the
  replay and lens quads).
- `TOUR=places.json python3 scripts/perf/shaders.py`: the car is put at each `[name, x, z]` in turn, the level pinned (`__tr.pinTier`; left to
  itself the governor drops the level in the headless browser and every program is linked anew, which reads as 60 offenders at one place).
  60 places (the 35 viewpoints, places.py's list, a dozen by map coordinates), about 30 minutes.
- **Programs linked on a drawn frame over the 60 places, Täis: 20 before the shadow fix below, 10 after** (8 of them at two places). A clean
  "before everything" tour was not run: the first one had the level drop in it. Tabasalu alone was 26 at the low level.
- **A shadow program, corrected.** Casters that cut nothing out share ONE depth material. three.js sets its `map` and `side` from every caster,
  but picks its program anew only when the kind of object changes (plain, instanced, instanced with colours, batched, skinned), with whatever
  map and side are set at that moment. The key also holds whether the geometry has normals. So the variants are kind x texture x side, and which
  ones get linked depends on the order casters happen to be drawn in. The first specks (eight, no normals, cut-out for "texture") matched none
  of the real ones. Now 17, with normals, the kinds alternating so each speck is a change of kind: 32 depth programs stand ready after a level
  is set. A caster with a cut-out (map and alphaTest) gets a depth material of its own: two specks for those.
- What still links on a frame (not fixed):
  - Kristiine keskus (`[malls]`), five MeshStandard programs, and an instanced Lambert with an emissive map straight under the scene. The
    malls do use stagger: most likely a texture arrives after the warm-up and the material gains a map, which is another program. Not looked into.
  - The concert: its screen's Lambert when the video's emissive map comes on, and the skinned dancers' two depth programs (no skinned speck).
  - `[ulemisteLot]` one MeshStandard (flat shaded) seen from T1; one ShaderMaterial under the scene at Järve keskus.
- Not checked: any real device. The bus depot and Kopli did not build at the tour's coordinates in the test browser, so they were not exercised.

## The leftovers put right (25 Dec 2026, morning; Martin: "tee kõik leiud korda")
- **Most of the ten were the tool's doing.** It set the level after the game had started at Mini, and a new level is new programs for every
  material: what stood out of view at the start linked when the car was first turned to it (Kristiine keskus's six, Järve's one). The tool
  now warms the scene after it sets the level, as a device that starts at that level has from its first drive (`__tr.warmScene`).
  The same thing is real when the governor or the player changes the level in a game: `applyDetail` now calls `warmUp( scene )`, so what is
  loaded but out of view is made off the frame. What is in view still links on the next frame, as a change of level always did.
- The tool says why a program was linked: whether its material ever went through a warm-up (`tried`), which mesh carries it (`mesh`: its
  reveal flags, shadow flags, the material's version) and, in /tmp-style analysis, which field of the key differs from the nearest program.
- Fixed in the game:
  - malls.js, farcity.js and ulemiste-lot.js make their group with `staggerAdds` (what other modules hang there later came in unwarmed).
  - The concert's screen: the video texture is another program than the still's. The film's material is a clone, the mesh goes through
    stagger again (`userData.rw = undefined` first, or reveal lets it straight in as warmed once).
  - Shadow programs: skinned casters (the dancers) and plain meshes whose geometry has no normals have specks now too (33 in all).
  - Tyre marks (skids.js): the first block is made in the constructor. It used to be made at the first skid, its program linked on that frame.
- **60 places at Täis: 2 linked on a frame** (20, then 10 before). The tyre marks were one (fixed after the tour). The other is not explained:
  at Muuga sadam a flat-shaded Lambert with vertex colours straight under the scene, 39 054 vertices, that did go through the warm-up. The long
  drive: 0 again.
- Checked in the test browser: the bus depot and Kopli build and come in whole at their own centres (14 and 12 meshes, none held); Tabasalu's
  1180 meshes come in 16 a frame (main.js `tickReveal`'s limit while driving): about 1.2 s at 60 FPS, begun 650 m away.
- Not checked: any real device; effects that are first made in play other than the tyre marks (wash-show.js and carshadow.js add outside
  their constructors).

## Chrome blocks the page after a second loss: src/gl-guard.js (25 Dec 2026)
- Martin's desktop lost the context three times in 15 minutes of ordinary driving (12:46, 12:53, 13:01 UTC; Täis, 5120 x 1305). After the
  second the reload ended in a black page: "Web page caused context loss and was blocked", `new WebGLRenderer` threw, nothing was shown.
- Reproduced in Chrome by killing its GPU process (`--type=gpu-process`) twice: after the second loss the page gets no context. **A reload
  the page makes itself, from a timer or from a button's click, or a link, does not lift the block; F5 does at once; it runs out in ~115 s.**
- Now `glWait()`: a notice that says F5, a try every 5 s, a reload when a context is given (three in ten minutes at most). Checked with the
  built game: both losses, back in the game after 112 s without a key. Events `gl | blocked`, `gl | none`, `gl | back`.
- `gl | lost` carries blob10: place, km/h, the GPU's ms, the last gap over 250 ms and how long before, replay / menu / hidden / nofocus, compiles
  going, the browser's words. `error` carries the column and the whole message (a null read at main.js 680..1459 came twice today, not found).
- Why the context went: the next section.

## Out of memory: the photo pages, now packed as BC1 (25 Dec 2026)
- Two of Martin's Chrome crash files (chrome://crashes, 2 s before each `gl | lost`): the graphics process, `D3D11 create texture2d`,
  CheckOutOfMemory, "Device removed reason: S_OK". So no driver reset (Windows' System log is empty at those minutes too): **out of memory**.
  The process held 5.3 and 6.0 GB, 199 and 227 of its blocks between 8 and 64 MB.
- What fills it: the photo pages of the houses, 2048 px wide RGBA with mip levels, 11..22 MB each. Counted from all 1933 packs: within reach at Täis
  up to **208 pages, 3.25 GB** (chunk 2008_2383, the old town's edge), half of the chunks over 0.7 GB; Ultra 4.1 GB. That the blocks in the crash
  files are these pages is read off their number and size, not proven one by one.
- An earlier count here said 0.55 GB and "not memory": it was made on the dev server, where the photo packs do not load. **Measure memory on a build
  through scripts/perf/serve.mjs, which passes /api on.**
- Now (upload.js `uploadPacked`, bc1.js, bc1-worker.js): a page is decoded and packed as BC1 with its levels in two workers and goes up in one go.
  1.9 MB a page instead of 17; the worst place about 0.4 GB. PSNR 38..39 dB on real pages, no difference seen at Vabaduse väljak.
  About 0.2 s a page in the worker here; three times as many pages came in in the same time. Light levels, chips without S3TC (phones) and
  any failure go the old way. `?nobc` is the old way for A/B. `mem` and `gl | lost` carry `f<pages>/<MB>`.
- Not checked: a real graphics card, his desktop, Safari / Firefox.

## The stops of 0.1..1.3 s on the desktop: what they really were (25 Dec 2026; Martin: "sellele sa pead kindlasti lahenduse leidma")
Martin's fifth desktop run of Läbi linna (RTX 4060, Täis, 133 FPS on average): the picture still stood for a moment "quite steadily". The run's
hitch list said `render SP1` (1310, 402, 292 ms) and `?` (670, 494, 117, 107, 98, 83, 73 ms: a few ms of script, the rest outside the game's code).
**The test browser has no graphics card and showed none of this. What settled it was measuring in the game's own page on that desktop** (the
Claude desktop app's browser pane runs tallinn.racing on his card: `ANGLE (NVIDIA GeForce RTX 4060 Direct3D11)`; `window.__game` gives the
renderer and scene; a test mesh in a scene of its own, each step followed by a `readPixels` that waits for the graphics process).

What that card does, measured:
| step | time |
|---|---|
| a new program, compiled ahead (`compileAsync`), until ready | 30..100 ms, off the frame; six at once: 55 ms |
| the same program not compiled ahead (first use on a frame) | 50..75 ms of JS on that frame |
| its uniforms and attributes asked (`askPrograms`) | 0.1..0.4 ms |
| the first draw of a ready program | 1..35 ms (nothing special) |
| **a 2D canvas into an sRGB texture** (three.js `CanvasTexture`) | **1024 x 1024: 107 ms, 2048 x 2048: 300 ms, 1024 x 4096: 450 ms; JS sees 0.5 ms** |
| the same canvas into a plain RGBA8 texture | 1 ms |
| a decoded picture file (`ImageBitmap`) into an sRGB texture, 2048 x 2048 | 6 ms of JS + 2 ms |
| 4096 x 4096 of bytes | 300 ms whatever the source |

So, in the order of what they cost:
1. **Canvas textures** (`?` hitches). For an sRGB texture Chrome cannot copy a canvas on the card; the graphics process reads it back and stands
   meanwhile. 154 such uploads and 49 megapixels in one drive (scripts' own count), the big ones the shop boards: one canvas of 1024 x up to 4096
   a cell, ten cells in the centre. **src/tex-bytes.js** (on Direct3D renderers; `?texbytes` forces it in the test browser): every canvas the
   game makes off the page is a processor canvas (`willReadFrequently`), and a canvas bound for an sRGB texture is sent as bytes. A fresh
   1024 x 4096 canvas texture's first frame on his card: 13..24 ms of JS + 8..18 ms, was 0.5 + 450. Same texels (checked on the card with flip-Y
   and premultiply both ways). **Rule: a texture's picture is a file (placeTex) or a processor canvas, never a card canvas; nothing over
   2048 x 2048 goes up while driving.**
2. **The shadow pass's programs** (`render SP1`). The warm-up of 24 Dec never worked on a real start: its specks left after four shadow maps had
   been *asked for*, and behind the menu and the loading screen an asked map is not drawn. **src/depth-warm.js** (its head has the whole story):
   the same programs are first compiled off the frame, as MeshDepthMaterials set up the way three.js sets its shared one, under a bound target
   and with an empty scene as the target scene (the shadow pass draws with no scene: fog is in a program's key), the scene's lights handed in;
   then specks are cast into three maps that are really drawn (`onBeforeShadow` counts). Kinds: a seed list from his card plus every kind the
   device has ever linked (localStorage `depthKinds2`), the tree cards' custom depth material in every side and with or without normals.
   `scripts/perf/depth-warm.py` (a player's own start, 40 s of the long drive): 0 depth programs made on a drawn frame, was 26.
3. **Programs thrown away and made again.** three.js deletes a program when its last material is disposed. The game's own parked cars come and
   go five at a time: 94 programs were made in one long drive, 68 of them for the second time or more. Every program now counts one use more
   than it has (main.js, at the renderer): none is deleted in a session. 26 made in the same drive after it.
4. **The street cars' first time.** `cityCars.warmSet()` builds one light copy of each of the twelve street cars, main.js draws them small under
   the ground before the camera through the frames the first loading screen still covers (`warmCars`, `carWarmTick`; the screen waits up to 7 s
   for them, `?carwarm=` for tools), then throws them away: their programs stay (3). Not on touch devices or under Kerge.
5. **The post pass's program** was first linked on the first drawn frame of a drive (the menu is not drawn through it): `warmPost()`.
6. The parked cars' batched mesh and their shadow patches go through `stagger` (their program was linked on a frame 15 s into the first drive).

**What a run tells now (src/bench-probe.js; Martin: measure the momentary frame rate, not the average).** While a run is on the probe keeps:
`tl` frames and the longest gap of every second (the card's chart: grey line, red bars); `hx` every gap over 50 ms with the frame's JS, cause and
flags, MB of textures and buffers sent in the half second before, MB the JS heap fell by (a garbage collection), the programs made in the gap,
the meshes let into the picture on that frame (`reveal.js setOnLet`) and the longest piece of loading that ran in the gap; `links` every program
made (r: on a drawn frame, w: warmed); `lf` the long tasks' scripts over 30 ms with the function's place in the built file; `idle` the longest
pieces of work that followed a wait for idle time (`idle.js idleTrace`: who waited, how long its next piece ran). The card lists the ten longest
stops with what each was. The worker keeps up to 60 000 characters of it in `bench_run.hit`.

Tools and how the causes were found, for the next time:
- `scripts/perf/depth-warm.py`: programs made on a drawn frame from the page's first moment, the car warm-up's sequence.
- A drive in the test browser with the scene drawn only every 12th..20th time runs at speed (4000 frames in 290 s): the game's own code, the
  uploads and the programs made are the same as on a device, only the card's time is missing. That is how the city cars' programs (made again
  at 102, 110, 122 ... 274 s) and the canvases were counted. The seconds matched Martin's hitches (274.7, 281.7 s).
- `idleTrace` in the dev build names every long piece by its caller (`askPrograms` was 1 s in the test browser, which links there; 0.4 ms on a card).

Not done, known:
- A canvas texture of 4 megapixels is still 13..24 ms of JS on the frame it is first drawn (reading its pixels, sending them). Shop boards should
  go up in strips like the facade pages (upload.js), or be several smaller textures.
- Only Direct3D was measured. Whether other systems read a canvas back for an sRGB texture is not known; the fix is off there.
- First programs of places met in play (the concert's nine, two for a shopping centre's lifted walls, the ships' two) are compiled ahead but
  were not timed on a card after these changes. The next desktop run's card says which stops are left.
- Checked in the test browser: tests, build, the card, the same view with and without the canvas fix (pictures equal but for the random number
  plate), five changes of level (no error).

**On his card after the build (the same evening, production, through the app's browser pane).** The pane was hidden, so its animation frames did
not come at all; the page was written again with a `requestAnimationFrame` that a 6 ms timer also serves (fetch `/`, a script put first in the
head, `document.write`), and the long drive was started by hand as `benchStart` does it (`bench.begin( 4, 'city' )`, `startGame( { bench: true } )`,
`game.goTo( bench.start ... )`; the pane is not signed in, nothing is sent). 1024 x 768, Täis.
- The fix is on there: the canvas and upload calls are the patched ones, programs are kept.
- **Not one program was made on a drawn frame** in the first drive and 90 s of the long one (14 made ahead: the concert's, the ships').
- The same first 30 s driven a second time in that session: 78..136 frames in every second, the longest gap of each second 16..79 ms.
- The first time, straight after the level was set from Kõrge to Täis by hand, three stretches of several seconds had frames of 0.2..0.5 s
  (3.7..10 s, 20..29 s, 33..39 s), cause `gpu`, a few MB sent, no program made on a frame. **Not explained.** The likeliest reading: a change of
  level makes all 250 programs anew, and the graphics process was still compiling them (a compile "off the frame" is off the page's thread, not
  off the graphics process). Martin's own runs start at the saved level and do not have this; his next run's card will show whether anything like
  it is left. The pane's own state (hidden, frames from a timer) may be part of it.
- The benchmark stopped by itself there after 30..90 s (the pause menu comes up when the pane loses the app's focus). Good for half-minute checks.

