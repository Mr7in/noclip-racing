---
paths:
  - "src/concert.js"
  - "src/concert-data.json"
  - "scripts/concert/**"
  - "public/concert/**"
---

# The concert at Lauluväljak: Lil Pilla Palla, "Pillerkaar"

## The swing at the Open Air Museum is a second, small concert (26 Dec 2026)
- src/kiik.js extends `Concert`: `opt.at`, `opt.reach` (how far it is heard), `perform()` (the singer), `buildLamps()`. Change one, look at both. Notes: places/evm.md.

## The music player shows the stage's song (25 Dec 2026)
- Martin: at the concert the player still showed the car's old song. `gigPlayer()` in main.js, every frame after `concert.update`: from `concert.k` 0.5
  (about 230 m; back under 0.35) every `[data-mp]` player has the stage's song, cover, time line and row (`gigSong`). Previous, play, next, the time line
  and the list's rows are held (`gigHolds()`, a toast), as the stage runs on everyone's clock; the volume works. Leaving gives the car's own song back.
- The car's songs that change unheard beside the stage no longer raise the now-playing card. Check: `python3 scripts/concert/player.py`.

## Second pass: more screens, noses to the stage, own rhythms, the wall (23 Dec 2026, afternoon)
Martin's list after his first drive. Where this differs from the section below, this holds.
- **The wall one could drive through**: the first solid of the stage ended 4 m up, the LED wall at 14 m; a car off the slope or off the choir stand
  higher than that went through it. Cars now meet solid **blocks** (`block()`, `closest` hook): the stage and wings up to the roof, the whole pit behind
  the barrier, screens, towers, audience cars. A point inside a block is answered from its nearest side, so a fast car is pushed out, never through.
  Rays (cameras, the drone) keep the real shapes (`S`). A car cannot stand on the deck: in the air before it there is an unseen wall up to the roof.
  `python3 scripts/concert/drive.py`: 24 runs from every side, up to 400 km/h and 11 m up; `INSIDE` in a row = through. The first version failed at 5 m+.
- **Screens**: eight, 9:16: two on the back wall (5.94 x 10.4 m) beside the cover, two beside the stage, two out on the square (s +-39, m 49, turned in),
  two on the delay towers for the upper lawn. All five clips lie side by side on one film, public/concert/screens.mp4 (1600 x 560, 20 fps, 30 s, 5.3 MB;
  `build.py clips`): one decoder, one texture, one mesh; a screen is a window in uv (`setClips`), every song moves them on by one. screens.webp is the still.
  A new clip: scripts/concert/originals/video-N-*.mp4, `build.py clips`, `CLIPS` and `CLIP_AT` in concert.js.
- **Noses**: every car of parked.glb looks along +z since 26 Dec 2026 (our own fifty, scripts/models/parked); `scripts/concert/faces.py out.png` draws them.
  src/parked.js uses the same file and does not turn them: those two stand backwards in the city's rows too (not touched).
- **Lamps**: in the shader, nothing uploaded a frame. Every car has a rate (half notes, beats, eighths), a place in the bar and a 16-step pattern from its
  seeds, one kind swaps left and right; every flash falls on the song's beat count (`now.b`). The horn's amber flash is still all together.
- **The album's card**: `showAlbum()` in main.js, the car notice's own row (#unlock.album), store `gigCard` (its own key, so players who had the album before the
  card existed see it once), waits for an achievement's notice. The toast is gone. Two loading hints: the concert and the drone (52 now).

## The standing version (23 Dec 2026)
- Martin: an in-game event, Lil Pilla Palla (his own Suno artist) presents the album "Pillerkaar" at Lauluväljak. He chose the standing version first
  (it plays every day), "a low-poly concert under the song arch on a stage built for it, the way concerts are put up there; the audience is on the lawn's
  slope". A dated live night comes after live city (multiplayer scope, "later"). Project doc `claude/lauluvaljaku-kontsert.md`.
- **A layer of its own, tier 3 (Kõrge) and up** (`MIN_TIER`): the floor was `ok: false` that day (map constitution). Below tier 3 nothing is built,
  drawn or solid. **The sound, the album for the player's list, the achievement and the map mark work on every tier**: they draw nothing.
- **Where** (the song stage's own axes, scripts/landmarks/song.py: s along the arch's chord, m to the field): the square before the choir stand is
  paved and level (12.0 m) from m 14 to 56, |s| under 60; the lawn starts at m 58 and climbs to 24 m at m 190, with paths across at m 92, 142, 172 and
  one up the middle from m 100. The deck is m 23.5..38.5, s -14..14 (the stand's own foot ends at m 21); the barrier at m 43.5; the mixing tower at m 78;
  delay towers at s ±33, m 121. The Lauluväljaku ring passes at |s| 59 and more: nothing of the concert is nearer than s ±25 to it on the square.
- **The stage** is a plausible touring rig (a guess, L1), built in code in one merged mesh (22 000 triangles): deck, four truss towers and a trussed roof
  with a black skin rising to the front, back wall, line arrays on the wings, subs, the desk on its riser (its cloth wears the headband; the cake stands on
  it), cabinets, wedges, balloons, paper garlands, the barrier. The back wall shows the album's four covers (public/concert/covers.webp, one a song in
  turn) between light strips (a shader: cells in the cover's three inks, pink, purple, teal). Two upright screens beside the stage play the album's two
  clips (public/concert/screen-N.mp4, 320 x 560, no sound; a `VideoTexture`, started within 420 m). The name over the roof is a canvas in the menu's font.
- **Lil Pilla Palla** is a person since the evening of 23 Dec 2026 (Martin: the first one, five meshes of boxes at 1.5 x life, was "Minecraft"; take
  a human off Sketchfab, a person's real size): public/concert/artist.glb, 1.8 m, one skinned mesh of 19 900 triangles, one picture, 424 KB, fetched
  within 420 m. `node scripts/concert/build-artist.mjs` (raw files and sources in its head; artist-atlas.py paints the picture): the clothes and the
  dance from a scan of a real man (**his head and every mark on the clothes are left out**), the head and the singing arms from a made-up avatar, the
  hair, headband, moustache, brooch and microphone made in the script after the album's pictures. Clips `dance` (hips, legs, spine) and `sing` (neck,
  head, arms) share no bone: the dance's round is locked to 4 (2, 6, 8) beats of the song, the singing runs on its own clock, both slow between songs.
  The picture is also his emissive map (0.5, up on the beat): under the roof the sun does not reach him. The cake stands on the desk only.
- **The audience is cars** (the city has no people): 89 of the everyday parked cars' far models (public/models/parked.glb, loaded a second time here:
  src/parked.js disposes its own) in one `BatchedMesh`, in a fan round the deck's middle, noses to the stage, pitched to the slope. Places:
  `python3 scripts/concert/spots.py` in the running game -> src/concert-data.json ( s, m, angle, model, paint ): only lawn (no path within 3 m), no tree,
  nothing solid, 7 m off the ring, the middle aisle open. Their lamps are one instanced mesh, three groups taking turns on the beat (white at the
  nose, red at the tail); the horn within 260 m makes the whole lawn flash amber and fires the paper (`cheer`, at most every 4 s).
- **The clock**: the songs run on the wall clock in album order with 5 s between, the same second for everyone (`clock()`): a live night needs no new
  code. public/concert/show.json (scripts/concert/build.py) has each song's length, tempo, first beat and its bass 20 times a second; `now.pulse`
  (the beat), `now.bass`, `now.lift` (how full the song is over four seconds) drive the strips, beams, ink plumes, the artist, the lamps and the paper.
- **The sound** comes from the stage: an `Audio` of its own into a low-pass and a gain on the game's limiter. Heard from 760 m (only bass, 260 Hz),
  full at 95 m; the car's own music steps back by `concert.k` (audio.musicTarget). The music setting is its level too; silent in the menu and the
  benchmark. The songs are served without byte ranges, so a song is fetched whole and played from a blob to start in its middle; it is put right
  when it is more than 0.4 s off the clock.
- **For the player**: the first time within 170 m the album's ten songs go into the player's own list (store `gig1`, in the account's save; main.js
  `ALBUM`, covers public/music/art/pillerkaar-N.jpg), with a toast and the now-playing card ("Laval praegu"). A song stood by for 60 % of its length
  within 230 m counts as heard: achievement 201 `gig` (1 / 5 / 10). On the maps: kind `gig`, a purple disc with a note, a legend row.
- **Also there, more of everything drawn**: beams from 16 lamps (one mesh, the swing in the vertex shader; faint at noon, the game has no night), three
  plumes of the cover's ink as smoke (points, all in the shader), paper from two cannons and the roof (240 instanced quads, moved by hand for 7 s after a
  song's start, a lift or the horn), two mirror balls.
- **Solid**: the deck and wings, the screens' scaffolds, the subs, the barrier, the mixing tower, the delay towers and every audience car (boxes in
  one BVH, closest / raycast hooks as the quarry's).
- **Measured** headless on tier 4: from the lawn 214 -> 230 draw calls, 1 809 000 -> 1 861 000 triangles; at the barrier 201 -> 221, + 25 000. Nothing
  is built or fetched beyond 950 m (show.json from 1 350 m), so the gate's three places do not change.
- `python3 scripts/concert/shots.py out_ [tier]` (pictures and the cost), `python3 scripts/concert/play.py` (the sound by distance, the unlock, a song
  heard, the horn, tiers 2 and 0, the map), `python3 scripts/concert/probe.py` (the ground and surfaces in the stage's axes).
- Song no. 6 of the album was not among the files Martin sent: ten songs (1..5, 7..11). A new file: add it to `SONGS` in build.py and `ALBUM` in main.js.
- play.py's "a song heard" step moves the clock by hand; with a 1 s margin it failed twice under the software renderer (no call of `on.heard`), with 1.5 s and the
  clock read the same instant it passes and the trace shows one call. The cause of the two failures was not found: watch the counter in real play.
- The pictures were judged by the builder alone; no game frame was laid beside a photo of a real show there (landmarks rule), no other model looked.
- Not done: a sound for the horn's answer, applause between songs, a dated live night, anything on tiers 0..2 to look at, the Sõida menu has no page
  for it (it is not a mode). Not checked: a real GPU, the sound by ear, a phone's video autoplay, Martin's own drive.
