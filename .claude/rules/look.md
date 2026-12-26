---
paths:
  - "src/ao.js"
  - "src/glint.js"
  - "src/lookfx.js"
  - "src/ultra.js"
  - "src/foliage.js"
  - "src/treecards.js"
  - "src/carenv.js"
  - "src/streetfx.js"
  - "src/skids.js"
  - "src/tyre-fx.js"
  - "scripts/tyre-fx-test.mjs"
  - "src/smoke.js"
  - "src/facades.js"
  - "src/farcity.js"
  - "src/horizon*.js"
  - "scripts/horizon/**"
  - "scripts/far/**"
---

# Visual upgrade, trees, tyre marks, smoke, grounding

## Asphalt patches and tyre marks (5 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/streets.md, .claude/rules/performance.md. -->
- Ruts on soft ground (6 Dec 2026, night): two more `Skids` with their own colour and width (main.js `ruts` for lawn and grass
  track, dark earth; `ruts2` for gravel, sand, earth and hard ground, a light scuff): every rolling tyre over 2 m/s lays one,
  stronger when it slides; they stay for the session like the rubber marks.
- Tyre marks (src/skids.js, laid in main.js with the wheels): a tyre lays rubber on asphalt, paving and setts when its whole
  print slides (`w.rho` from drive.js over 1.05: locked under braking, spinning, sideways), the rear tyres also whenever the
  car drifts, the driven tyres on a full-throttle start up to 50 km/h (the model holds wheelspin near the peak on a straight, so
  `rho` alone gave a 1 m start line). Strength 0.5 .. 1 from the first metre, less for a tyre with little load; pieces of 0.35 m, square to the print's
  path, soft edges, first piece fades in, last fades out. They stay for the whole session: `skids.lift()` (respawn, teleport,
  restart) only ends the running trails, nothing clears. Ring of 28 blocks x 2 048 pieces (about 20 km of line), each block its
  own mesh with bounds so far marks are culled; blocks are made when first used.
- Tyre marks with a gradient and tyre smoke (7 Dec 2026, Martin: one even black line was too plain; smoke must look real
  and cost nothing). main.js works out the rubbing speed per tyre (along: |omega x 0.31 - speed|, across: speed x |sin slip
  angle|): strength = slide + rubbing speed x load x tyre heat, so a mark darkens and fades along its length; width = tread
  0.23 m going straight, tread x cos + print length 0.17 m x sin when sideways, a bit wider when loaded and slid hard.
  skids.js `mark` is vec4 (strength, across, sideways share, metres along): a locked / spinning print shows tread streaks, a
  sideways one an even smear with a darker leading edge, plus a slow blotchy wander along the trail.
  src/smoke.js: one instanced mesh, one draw call, a ring of puffs written once at birth and moved by the vertex shader from
  the clock (no CPU per puff per frame), hidden when none is alive. Smoke only at fast rubbing (over ~4 m/s, rho over 1) and
  more from a hot tyre. Puffs fade into the street (no hard ground line) and near the camera. Tier knob `smoke` in TIERS
  (60 Mini .. 320 Täis puffs; fewer are drawn bigger). Test without the map: a small page with Skids + Smoke on a plane.
- Trees never pop (7 Dec 2026, Martin: at 200 km/h through a forest the horizon was empty, then balls, then detailed trees
  popped in, the picture flickered). foliage.js `treeFade`: two dissolve bands round the car, set every frame by
  world.js `treeFade` (main loop). Near (r0..r1): a tree's real model and its simple crown share the pixels by an ordered
  dither (same screen pattern, one keeps what the other drops; per-tree offset from the instance origin), r1 kept inside the
  models' pick radius (`Foliage.reach` round `cx, cz`) less the distance driven since the pick. Far (f0..f1): trees dissolve
  in; f1 = the nearest chunk whose trees are not built or were built under 1 s ago (`treeFarTarget`, 4 x a second, less
  speed x 0.3 s and 20 m), growing out at 110 m/s at most, never past the fog. The far crown (`crownLow`) is the same three
  lobes at the lowest detail, so the chunk-ring swap does not change the shape. The crowns' shadow (`hiddenDepth`, mode
  'depth') is cut in the middle of the near band, no dither. Any new tree mesh: `patchHide` (simple) or `patchNear` (model).

## Forest stage, road barriers, trees, engine synth (6 Dec 2026, night)
<!-- This section was split by topic. Its other bullets are in .claude/rules/circuits.md, .claude/rules/street-furniture.md, .claude/rules/audio.md. -->
- Trees: wind sway and leaf / needle flutter (foliage.js `patchWind`, `windTick`; far crowns and the near models); far conifers of
  10 m and more are mostly drawn as Scots pines (world.js `pineAt`: long trunk, a rounded crown in the top quarter, dark green),
  the rest stay spruce cones (`coneAt`).

## Grounding band round buildings (7 Dec 2026, night)
- Martin asked for the next cheap look upgrade that costs neither CPU nor GPU. At noon the shadows are short, so walls looked
  as if they stood on the street. src/ao.js `aoSkirt`: when a chunk's buildings and terrain are in, every wall foot (an
  upright wall triangle whose two lower ends are the lowest points the building has there: the feet follow the terrain, a
  building has no one base height) gets a band on the ground outside the footprint, dark at the wall and fading out over
  `AO_W` (1.7 m), mitred round corners. Outward = the side whose test point is not inside the building's own feet; a wall
  shared by two buildings and a wall standing on a roof terrace (foot over 0.9 m above the ground) get none.
- Drawn after the ground, streets and pavements (renderOrder 5, no depth write, strong polygon offset), lying at
  terrain + 0.16 (over streets and raised pavements), fading out with distance. One draw call a chunk, about 500 triangles a
  chunk, under 1 ms a chunk to build on the job queue. Tier knob `ao` (strength: 0.46 Mini without shadows .. 0.38 Täis);
  `world.setAO( k, far )`, 0 = off.
- 23 Dec 2026: the band's `vO` and alpha are clamped (ao.js). Unclamped, MSAA's extrapolated varying on far slivers gave an alpha in the thousands: black specks along the horizon. See drone.md, the last section.

## Visual upgrade, first pass: tree cards and leaf shadows (8 Dec 2026, evening)
- Scope and order of the whole upgrade: project doc `claude/visuaaliuuendus-skoop.md` (trigger: MBC's Earth engine on X). The
  rule for every step: triangles and draw calls on the light tiers go down or stay, nothing new compiles while driving.
- src/treecards.js `TreeCards`: every far tree is a card with the picture of its own near model. When the tree models are in
  (`world.treesReady`), main.js `cardSetup` draws each species from 8 sides and from above into one atlas (9 x 10 pictures,
  tier knob `cards` = pixels of one picture: 128 x 192 on Mini..Kerge, 192 x 288 on Kõrge / Täis) and world.js `buildCards`
  replaces the three far meshes of a chunk (lumpy crowns, cone crowns, trunks) with one card mesh: 4 triangles a tree (the
  card + a flat top picture that takes over when the camera looks down) instead of 100..170. The card stands as the model
  does (`cardMatrix` = foliage.js `write`: same turn, height, width), so the near dissolve (treeFade) swaps like for like.
  Per instance: instanceColor = ( species row / 16, brightness, ground step under the shadow ). Measured at Sõpruse pst on
  Mini: 800 k -> 539 k triangles a frame, 355 -> 338 draw calls.
- The old crowns (`crownDecid`, `crownLow`, `crownConif`, `treeLod`, tier knob `crown`) only draw until the atlas is ready
  (the first seconds) and if the tree models fail to load.
- Leaf shadows: every card mesh carries a child mesh (`patchFor`, same instance buffers) that lays a soft dappled patch on
  the ground where the crown's shadow falls (sun fixed: `uCast`). It shows only where the tree has no real shadow: outside the
  shadow map's box, everywhere on Mini, and for cards on the tiers whose instanced meshes cast none (`uMode`, the box test
  uses `sun.shadow.matrix`). Tier knob `shade` (darkness, 0 = off). The patch takes its height from world.ground at the
  shadow's place once the chunk's streets are shaped (`cardColor`), so it lies on a road cut below the tree.
- Cards cast into the shadow map on Kõrge / Täis (`world.setCardShadows`, depth material `treecard-depth`: the card turns
  to the sun, the shadow is the tree's outline). They receive none.
- Near models: leaf materials got a little emissive with their own map (light through the crown); their shaded side was
  near black and stood out against the cards.
- A new tree species: add it to `CARD_SPECIES` (the shader's `uDim` array is sized from it) and to SPECIES in foliage.js.
- Phones held upright: the dial stands over the gear buttons (it lay under the steering track and the brake), the new-car
  row follows `hudSlot()` every frame and the next-goal card hides while it is up (`body.ul-on`).
- scripts/bridges/view.py takes `TIER=0..4`.

## Visual target, step A: exposure, asphalt, grass (11 Dec 2026)
- Martin had Gemini (Nano Banana) repaint three live screenshots (Sõpruse pst -3000,4205; Reidi tee 2743,-705; Laagna tee 8550,-1040)
  as the engine could draw them; prompt and the gap list in the project doc `claude/nano-banana-visuaalispekk.md`. Those pictures are
  the visual target; steps B (car reflections, bus stop glass, kerbs) and C (haze, distance, trees, paving) follow.
- Step A, measured region by region against the targets (local preview build, swiftshader, the game's own post frame): post pass
  exposure x 1.22 (renderer.toneMappingExposure 0.6 x 1.22 keeps the light tiers equal), shade tint nearly neutral (asphalt read
  blue), sky zenith 0x2a70cc, horizon / fog 0xb4d0ee. Asphalt tile (roads.js) 1024 px over 8 m: neutral mid grey #686868, aggregate
  stones and binder pits, hairline cracks, two sealed crack lines; ground class 6 re-matched to it. Lawn and meadow (world.js) warmer
  olive, a blade texture (two detail fetches) and wide dry patches (two more at 0.0007 / 0.0023). Asphalt sRGB near the car went
  0.20 -> 0.30 (target 0.28..0.31), lawn (0.24, 0.35, 0.15) -> (0.32..0.34, 0.38, 0.17..0.19) (target 0.30..0.36, 0.33..0.38, 0.18..0.21).
- Steps B and C (same day): every car's paint gets a clear lacquer (car.js: MeshPhysical clearcoat 1, clearcoat roughness <= 0.05,
  roughness <= 0.45; plain standard paint roughness <= 0.3; the models came with 0..1 clearcoat and the Fiesta's was matte).
  Bus shelter glass: props.js parts with glow -1 are glass; MODELS.mat has `alphaToCoverage` and the glass writes alpha 0.55..0.95
  (fresnel) with a dark tint and the sky at glancing angles: see-through on the MSAA tiers, opaque glass on Mini / Madal (every
  other prop part keeps alpha 1; the renderer has no canvas alpha). Haze: fog starts at 240 / 260 m on Kõrge / Täis (was 420 / 450),
  the light tiers keep theirs (their fog hides the draw distance). Paving: slab to slab tone in the paving tile (lighter, darker,
  warmer, cooler) and a per-slab hash in ground class 7.
- Same day, the rest: (1) trees a deeper green: foliage.js multiplies the leaf materials' colour and emissive by `LEAF_DEEP`
  before the far card atlas is drawn from them (treecards.js reads `color` as its tint), so near model and card change together.
  (2) Kerb stones: TEX.kerb (concrete grain, a joint every metre, a lighter edge); the kerb Builder has `alongUV`, so kerb faces
  under 0.3 m high take texture coordinates along the kerb (`wallAlong`); parapets and piers keep the old mapping. (3) Wheel
  tracks: roads.js `wearAlong` lays a strip 0.95 m either side of every painted line of 20 m or more (not on a side with the kerb
  flag 2 / 4), along the whole polyline (under a dashed line's gaps too), material `wearMat`: alpha a bell across the strip
  x 0.22, faded over 15 m at a line's real ends only (an end within 0.6 m of a 250 m chunk edge is no end), a slow wander along.
  This is not the 5 Dec wear (square-ended bands per dash). If it reads as stripes or patches, lower the 0.22 in wearMat.
- Capture the game's real frame (post pass included) in a headless browser: wrap renderer.render, and in the call whose scene is the
  post quad (one mesh, uniform tSrc) take `canvas.toDataURL` right after it. `teleport( E, N )` takes L-EST metres.

## Visual upgrade, stages 0..4: reflections, asphalt sheen, cloud shadows, contact shade (12 Dec 2026)
- From an outside audit of the code (Astra 6.3) checked against the repo; what was taken and what was not, and the stage plan, are
  in the project doc `claude/astra-audit-ja-visuaaliplaan-2026-12-12.md`. Martin: no wet roads; the game has ONE time of day,
  summer noon, and no wording about a clock anywhere (the "05:00" of the page's meta texts and menu header and the "TLN 4:47"
  boards are gone). Do not bring a time of day, night, rain or wet asphalt back without asking him.
- Reference shots: `python3 scripts/perf/shots.py OUT [spot ...]` (TIER=0..4, URL) takes the game's own frame (chase camera, car,
  post pass) at 16 fixed spots and prints the frame's draw calls and triangles; `node scripts/perf/serve.mjs DIR PORT` serves a
  build (`npx vite build --outDir DIR`) with /api passed to the live site, so a "before" and an "after" build run side by side
  (vite allows one of its own commands a project, and an edit reloads a dev page). The baseline of 12 Dec is in
  scripts/perf/baseline/2026-12-12 (pictures on Täis, counts on Mini / Kerge / Täis). Compare like for like: the same WAIT
  (things keep arriving for half a minute: 20 s against 30 s was +15 draw calls) and the tier pinned (the tool sets `S.gfx`).
- Reflections (src/carenv.js `CarEnv`, main.js `carEnv`, `envTex` = its texture: every car, the parked cars and the water read it).
  The map follows the player's car. Mode 1 "proxy" (every tier; the only mode on Mini..Kerge): sky + ground + a ring of how
  high houses and trees stand in 16 directions (4 rays a frame, world.treesNear twice a second), one side of the cube every 8th
  frame and only while the ring changes: 3 + 6 small draw calls then. Mode 2 "scene" (Kõrge, Täis): one side from the real scene
  (layer `REFL` = 3: world ground, houses, photo walls, tree cards; the sky is layer 2; hemi and sun are on REFL too, or the
  lights' state would differ between the two renders and every lit material would be looked up twice a frame), 21..26 draw calls
  a side, filtered on the next frame, at most 60 sides a second. It times itself: over 0.5 ms of JS a drawn frame it runs less
  often, still over at 20 sides a second or one side over 1.2 ms and it falls back to mode 1 for the session. Events `env` cost
  (once a session: ms a frame, ms a side, sides a second) and `env` off. Not measured on real hardware yet: read those events.
- The map has a PMREM's layout (cube 256, six mips, `isPMREMTexture`) so materials keep the program they had. Never call three's
  PMREMGenerator per frame: in this three.js it takes 256 samples a pixel. Here the drawn side is mip-mapped by the card and
  each level of `pm` is 15 (or, the roughest, 32) taps of the source's mip of that size. A scene side is never drawn on a frame
  whose shadow map is due (`busy`): the shadow pass picks its casters by the view camera's layers. While a side is drawn the
  trees' near dissolve band is switched off (`pre` / `post`), so the cards stand in for the near models. The pass also runs in
  the menu, so its shaders are compiled before a drive. Something new that should show in the paint: `layers.enable( REFL )`
  before `stagger()` (which keeps the mask), and keep it to big things: every mesh on the layer is a draw call a side.
- Street light (src/streetfx.js; tier knob `fx` = [ sheen, cloud shade, fine grain ] -> `FX.v`): inside the materials, behind
  uniform branches, no pass, texture or draw call. Sheen: at a shallow angle asphalt mirrors a little sky and glares towards the
  sun, the polish wandering softly over metres; paint a little glossier, paving and setts less; the wheel-track film (`wearMat`)
  turns from dark to sky at a shallow angle. The asphalt's COLOUR is untouched (the 5 Dec rule stands); the first try's
  stronger, smaller pattern read as blotches: keep the noise soft. The drawn ground's asphalt, slabs and concrete classes get
  the same (`fxGK` in the ground shader), so yards and streets agree. Fine grain (Kõrge, Täis): the sheen's normal leans by the
  tile's own light and dark. Cloud shadows (Kerge and up): the sun's part of the light dims by up to 20 % under a slow noise
  field drifting as the sky's clouds do, on ground, streets, kerbs, paint, houses and photo walls (not on trees, furniture
  or cars). Mini has all three at 0. A new lit street material: `fxLit( mat, k )`; inside an onBeforeCompile: `fxPatch( sh, o )`.
- Contact shade, no new draw calls: (1) kerb faces are dark at the foot (`Builder.vu` darkness -> attribute `aDk`, `kerbMat`;
  a kerb mesh without the attribute, the bridge columns, reads 0); (2) the parked cars' soft patch mesh (parked.js `shadows`)
  also carries a small patch at the foot of every lamp, signal, sign, bin, bench and under every bus shelter (`PROP_FOOT`,
  nearest chunks first, 1 400 at most; a knocked-down post loses its patch). Two triangles each: about +1 200 triangles
  around Sõpruse pst. Not done: shade under fuel station and other canopies on Mini (no shadow map there).
- Measured (software renderer, like for like, 30 s wait), main pass draw calls before -> after: Mini Sõpruse pst 369 -> 369,
  Kristiine 401 -> 398, Mustamäe 366 -> 366; Kerge 372 -> 371, 407 -> 404, 369 -> 366. Triangles +0.1..0.4 %.
- Stage 4's far skyline: the sky shader already draws roofs and treetops in the haze all round; Reidi tee and Laagna tee end in
  it, nothing was added.
- Still open from stage 0: Mini at 60 on the laptop in real Chrome, and reading the `fps` / `fpsx` events before and after.

## The far city: land and blocks to the horizon (14 Dec 2026)
- Martin: on a long straight and above all at the viewpoints the distance ended in a pale blue band like sky. Cause: the
  chunks stop at ~0.6..0.9 km (radius 3) and the sky dome showed through below the horizon. Games put a cheap far LOD of the
  whole world beyond the streamed part, under the same haze; that is what src/farcity.js does.
- Data: `python3 scripts/far/build-far.py` (after a map build; needs public/city and public/ground) -> public/far/blocks.bin
  (25 m cells the roofs cover >= 30 %, height = the cell's 80th percentile roof, ~94 000 cells) and public/far/ground.webp
  (the ground images at ~31 m a pixel; sea / plain land outside them). Run it again when the map changes.
- Client: ground every 125 m from the coarse terrain (1 m sunk), blocks with walls only towards lower neighbours, 4 km tiles,
  ~0.73 M triangles + 0.17 M ground. Drawn only where the chunk is not fully loaded (a 32 x 32 mask round the car, sampled per
  pixel), so no overlap and no gap. Tiers Kõrge / Täis only (`farCity.set( q.id >= 3 )`); with it the fog is `FAR_FOG`
  [ 320, 4600 ] instead of the tier's (the light tiers keep their short fog). Not measured on real hardware yet.

## Aerial perspective and wall occlusion (14 Dec 2026)
- From the STRADA analysis (strada-passo-sera.lexn8.chatgpt.site: three.js + WebGL like us; its look comes from one light
  model and one haze function in every shader) and Martin's LFS 0.8D reference (soft pale haze, calm colours). Scope:
  project doc `claude/atmosfaar-ja-kupsetatud-valgus-skoop.md`. Noon stays; no time of day.
- src/aerial.js swaps three's four fog chunks at import (imported first in main.js, before anything compiles), so every
  material with fog gets it: the old smoothstep edge (tiers still hide their draw distance with it) plus an exponential
  haze from the first metre, k = clamp( 1.3 / fogFar, 0.0009, 0.0018 ), thinner with height (exp( -y / 160 ) averaged along
  the ray), near colour a paler grey-blue, far the fog colour, tinted by `aerTint` (lighter / warmer towards the sun's
  azimuth, bluer away). The sky dome applies the same `aerTint` round the horizon, so haze and sky meet without a seam.
  three feeds a material only fogColor / near / far, so there are no uniforms of its own: the strength follows the tier
  through fogFar. `?noaer` turns it off at load for A/B. A new ShaderMaterial with fog must `#include <fog_vertex>` after
  `mvPosition` is set (it writes `vAerRay`), as treecards, farcity, skids and smoke do.
- Plain buildings (world.js buildingMaterial): `WALL_AO` dims sky and bounce light (and the sun by 30 % of it) at a wall's
  foot (0.58 at the base -> 1 at 3.5 m) and low in a tall block (0.84 -> 1 over 70 % of its height, up to 40 m), from aBT;
  not on roofs or passage ceilings. Tier knob `wallAO` (all 1 now; 0 = off; `?nowallao` at load for A/B), a shared uniform: no recompile. Photo facades
  carry their own baked light and are untouched.

## Ultra: the level above Täis (16 Dec 2026)
- Martin, 15 Dec 2026: on Ultra everything is allowed, post-processing too. **The rule "no extra post passes" still holds for
  Mini..Täis.** Ultra is tier 5 in quality.js (`ultra: true`), chosen by hand only (settings, the benchmark): the governor's
  top stays Täis, `guessTier` never answers 5, and it is not offered on touch devices.
- The picture (src/ultra.js, handed the frame in main.js `presentNow`): the look target loses MSAA and gets a depth texture
  (`ultra.depth`, depth + stencil: the car's projected shadow still has its stencil, and there is no multisampled depth to
  resolve, the 40 ms of 9 Dec). Then: ambient occlusion from the depth at half size (12 taps, depth-aware blur), bloom at a
  quarter and an eighth, the usual tone curve and grade (`postFrag( true )`: AO multiplies and bloom adds before the curve),
  FXAA onto the screen. Edges: `ss` 1.3 draws more pixels than the screen has (maxPR), FXAA does the rest.
- Beside the passes the tier has a 4096 shadow map over the same 85 m, tree models to 170 m, bigger tree cards, 8 city cars,
  photo facades to 520 m.
- Strength lives in `ULTRA` (ultra.js) and can be changed live: `__game.ultra.set.aoK = 3`. `__game.ultra.dbg = 1..5` puts
  one target on the screen (frame, AO, bloom 1/4, bloom 1/8, graded). The first values were picked headless on software
  rendering: bloomT 1.0 left the bloom target black on a sunlit street (nothing is that bright before the curve).
- **Not measured on a real GPU yet.** The cost is unknown until Martin runs the benchmark on Ultra; the board's points
  weight for the level is 1.3 (bench.js `TIER_K`, worker `BENCH_K`).
- Testing headless: the chase camera needs about 70 frames to settle after the benchmark clock is moved, and Ultra draws
  under 1 frame a second on SwiftShader. A screenshot taken sooner shows sky or the road from above; that is the camera,
  not the level.

## Photo facades in motion: the pull, the order, the dissolve (16 Dec 2026)
- Martin, 16 Dec 2026: the photo walls and the drawn blocks under them flicker through each other while driving, and at
  speed he sees the blocks first and the photo land on them later. Faults that only show when the picture moves are not
  found from still pictures.
- **The pull is measured off the wall now** (facades.js, `FAC.uPull` = 0.45 m, 1). It was 0.45 m along the line of sight:
  square on that is 0.45 m in front of the drawn wall, down a street (walls seen at 5..15 degrees) only 4..12 cm, so
  wherever the two models differ by more the drawn wall came through, and which won changed as the car moved. Now
  0.45 / cos( wall normal, ray ), at most 60 % of the way to the eye. Shop boards hang 0.55 m out and stay in front.
  **This is geometry, not a measured fix**: headless (software rendering loads four photo chunks in 100 s) the old and
  the new picture could not be told apart. `__game.facades.FAC.uPull.value.set( 0.45, 0 )` is the old behaviour for A/B.
- **Ahead first**: the load queue counts a chunk straight ahead of the car as 45 % nearer and one straight behind as 45 %
  further (it was by distance alone). The radius (`facR`) is unchanged.
- **A page dissolves in** over 0.7 s (`FAC.fade`, a screen-door discard from the first frame it is drawn) instead of
  appearing between two frames.
- **Measured on real devices by the benchmark**: `facades.shown` keeps, per chunk, the seconds from wanted to first drawn
  and the metres from the car then; `facades.summary()` (count, median wait, median distance, how many came in nearer
  than 150 m ahead) goes into the run's `hit.fac` in `bench_run`.
- Not done, the real cure for "block first, photo later": the photo only exists inside `facR` (400 m on Täis) while the
  block is seen to the fog (1250 m). Low-resolution photo packs out to the fog, one atlas and one mesh a square
  kilometre, would make the change happen where it cannot be seen. Packs are 0.03..7.5 MB a chunk today (1 933 chunks).
- Testing: `__game.bench.hold = 49` stops the benchmark's clock at that second of the route (keep `bench.t0` fresh from the
  test or the run ends after 90 s).

## The look pass: the frame stretched sharply, edges, streaks; Ultra's distance (22 Dec 2026)
- From linnaring.com's code (three.js r187, WebGL 2, like us; project doc `claude/linnaring-com-tehnikaanaluus.md`): its smooth
  picture is one merged final pass, a sharp stretch of a smaller frame, streaks of speed and a ladder of things set aside
  (`.claude/rules/performance.md`). Written here from scratch. **All of it is inside the one post pass** (`postFrag`,
  src/lookfx.js `LOOK_GLSL`): no pass, target or draw call more on Kõrge and Täis; the light tiers have no post pass and get none.
- **The canvas keeps the tier's best resolution, only the scene follows the scaler** (main.js `setPR`: `cpr` the canvas' pixel
  ratio, `rs` the scene's share of it; `presentNow` sizes lookRT by `rs`). The pass stretches the frame: Catmull-Rom in five
  filtered reads, sharpened a touch (`lookFx.sharp` 0.35), kept inside the four nearest pixels' range (no rims). Nine reads
  while stretched, one otherwise. Before, the browser stretched the canvas bilinearly and every scaler step resized the canvas.
  Headless, Kõrge at 80 %, Sõpruse pst: the picture's Laplacian variance 128 -> 155, no rims seen. The light tiers and Ultra
  are as before (canvas and scene one size). The scaler's floor on Kõrge and Täis went from 80 % to 72 % (`minPR`): a fifth
  fewer scene pixels pays for the stretch's reads. `?nostretch` is the old behaviour for A/B; `__game.look`, `__game.setPR( v )`.
- **Edges** (`smoothEdge`, `lookFx.aa` 0.75): on Kõrge (two MSAA samples) and on any stretched frame; Täis at full size has its
  four samples and is left alone. Where brightness jumps, two reads along the edge, weighed against bright reads. `?noaa`.
- **Streaks of speed** (`streak`, Seaded > Kiiruseefektid as before, `uRush` still set by the cameras): out of the point the car
  moves towards (eased; a slide moves it), 1.35x at the left and right edges, five reads set off differently in each pixel
  (a white line was five copies of itself), the car's box in the picture left out of both the streak and its reads.
  Strength at the edge is what it was (0.032 light, 0.058 strong, +0.02 with nitro).
- **Ultra only: the distance through a lens** (Seaded > Kauguse hägu (Ultra): off / light / strong, `S.dof`, default light;
  ultra.js `DOF`, three passes at a quarter size for the frame's soft copy, mixed in by depth in the grade, the sky and the
  car's box left sharp). Martin did not like Ultra's haze and bloom on 16 Dec: if this reads as more haze, the default goes to 0.
- **Not measured on a real GPU**: the nine reads of a stretched frame over a full-size canvas, and the four of the edge test on
  Kõrge. Read `fps` events' `g` (GPU ms) and `r` before and after on Martin's desktop; `?nostretch&noaa` is the old cost.

## Marks, smoke and squeal only from a tyre that really slides: src/tyre-fx.js (23 Dec 2026)
- Martin, 23 Dec 2026: marks and smoke came far too easily, every turn at low speed drew lines and made the tyres whine;
  they belong only to a tyre that really slides or a wheel that spins, as in the real world. Measured before: full lock at
  20 km/h drew marks 98 % of the time and squealed 96 % (the old rule read `w.rho`, and past its peak angle a tyre is at
  rho 2..4 in any town corner; the squeal also took the body's slide angle from 3 deg).
- **One rule for all three, `tyreFx( w, out )`:** from how fast the rubber rubs over the street (drive.js `w.sl` along the
  tyre = |omega R - the road's speed under it|, `w.st` across it, m/s) once the whole print slides (rho 0.95..1.3). Squeal
  3.5..11 m/s, marks 4.5..12.5 (grey to black, a running mark carries on a little lower), smoke 7.5..20 (1.5 lower hot).
  The numbers are `FX`. This supersedes the bullets above about rho 1.05, "the rear tyres whenever the car drifts" and
  "the driven tyres on a full-throttle start": no extra terms, do not bring them back. A 195 hp car leaves no start lines,
  a 400 hp one does; ABS braking leaves next to nothing; full lock held at 50 km/h (6 m/s of scrub) is a faint grey trace.
- main.js: the wheels loop calls it for every tyre on the ground (marks and smoke on hard surfaces only), the loudest
  tyre's `squeal` is the `slide` audio.update gets (the body's slide angle is no longer in it) and `audio.rubV` lets a
  wheel spinning on the spot be heard. The replay film has only the slide angle: heard from 8 deg, full by 28.
  `w.slide` (drive.js) is no longer read by the game.
- `node scripts/tyre-fx-test.mjs [cars] [-v]` (in npm test): town corners on full lock at 15 / 25 km/h, half lock at 40, a
  bend at 80, a lane change at 100, a 40 % start, 50 % braking and a 150 km/h cruise must give nothing; a handbrake turn,
  full braking without ABS and a rear-drive donut must give all. Not looked at in the real game by anyone yet.

## The horizon in every view: the sky draws the real map (24 Dec 2026)
- 26 Dec 2026: Oleviste, the other spires, the TV tower and the chimney are no longer in this table: src/skyline.js, places/towers.md. Pakri's lighthouse and turbines still are.
- Martin (23 Dec): the even far city profile works in town, but by the sea and from the drone it does not. Cause: the sky shader painted roofs and
  treetops from random numbers, the same in every direction, at a fixed angle (up to 1.7 deg) over eye level: houses on the open sea, and from
  120 m a band in the air, because the drawn world ends at `camera.far` 4 km. Project doc `claude/horisont-skoop.md`.
- **src/horizon.js** (`HORIZON_GLSL` in the sky dome's shader, no draw call): below the horizon each pixel's ray is followed to the round earth and
  reads one picture of the land (`uHzMap`, 50 m a texel, alpha = ground height x 2); above it the silhouette from a table: 4096 (light tiers 2048)
  directions x 3 rings (to 2.5, 8, 60 km) of [ top over the sea, distance, kind, tone ]. **Top and distance, never an angle**: a climbing camera
  is right at once. A worker (horizon-worker.js, horizon-core.js) makes a new table after 140 m or 30 % of height; it dissolves over 0.7 s.
- Data: `python3 scripts/far/build-horizon.py` -> public/far/horizon.bin (170 KB). Trees from the lidar's single trees, houses from blocks.bin,
  lakes from map2d/o.bin. **Run after a new map version** (after build-far.py and map2d/build.py). Not surveyed: the northern ends of Naissaar and
  Aegna, the Pakri islands (ellipses), woods and fields beyond the tree data in the far south and east.
- Upper tiers: houses in the table only from 3.7 km (the far city draws the nearer), `FAR_FOG` ends at 9 km instead of 4.6 so the last drawn
  kilometre is as strong as the first painted one. `hzKeep( d )` = how much colour is left: nothing further may be clearer than what is nearer.
- Light tiers from the drone: past the haze's end sea and land were a broad pale wall. `skyTo` (main.js) cuts `camera.far` at 70 % of the haze
  once the camera is 10..30 m over the ground, and the sky's map goes on from there. Less is drawn than before. The cut is still a faint line. On the ground
  `camera.far` stays 4 km (Pakri's turbines and the tower are seen from afar). Spires and masts then come from `TOWERS`.
- **Every loop that moves the camera calls `skyTo( dt )`** instead of copying the sky's position (driving, photo mode, replay).
- carenv.js's small sky takes `HZ_NONE`: its camera stands at 0,0,0 and it has a ring of its own.
- Check: `node scripts/horizon-test.mjs`; pictures `scripts/horizon/views.py` (sea, drone, zoom, town; any build, TIER=). **Not measured: a real GPU.**

## What the water mirrors (24 Dec 2026)
- The sea, lakes and rivers mirror `waterEnv` (main.js): the sky alone, made once. Not carEnv: its ring of houses round the car lay over a whole bay as slabs (places/harbours.md).

## Windows that mirror the sky, sun through the leaves: src/glint.js (25 Dec 2026)
- Martin asked which tricks from a list of twelve would better the picture at no price in loading or frame rate. Two were built: fresnel on the
  drawn houses' windows (world.js buildingMaterial) and light through the leaves when looking towards the sun (near models' leaf materials and
  the tree cards, the same formula, so the near dissolve still swaps like for like). In the materials that were there: no pass, texture, draw call
  or program more. Tier knob `glint` = [ windows, leaves ]: 1, 1 on Kõrge, Täis, Ultra; 0 below (the blocks are skipped). `?noglint` at load for
  A/B in the benchmark, `__game.GLINT.v.value.set( w, l )` live.
- **Photo walls are left out, tried and dropped**: glass guessed from the photo (darker than the wall round it, not warm in colour) took dark brick
  and balconies for glass, and on a wall in the shade the mirrored sky is the wall's own tone, so the windows vanished. It would need a real
  window mask for each photo page. So the windows' part shows only where the drawn walls do: outside the photo chunks and beyond `facR`.
- Checked in the test browser at Täis, the same frame off and on: draw calls the same with the scene loaded. **Not measured: a real GPU.**
