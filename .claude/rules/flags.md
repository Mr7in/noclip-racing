---
paths:
  - src/flags.js
  - scripts/flags/**
  - public/flag-cloth.bin
---

# Flags: one cloth simulation, played back in the shader (Martin, 23 Dec 2026: "every flag in the game must wave as in real wind")
- `node scripts/flags/bake-cloth.mjs` runs a real cloth (17 x 9 threads, gravity, wind pressure by the air's speed against the cloth's own, gusts,
  eddies) and writes public/flag-cloth.bin: two clips of 128 frames at 20 a second that loop, 235 KB. Clip 0 flies from a pole, clip 1 hangs from
  a street lamp's 45 degree staff. Change the wind there (`fly`, `street`), not in the shader. It prints the seam's step: keep it under the largest step.
- src/flags.js makes a position and a normal texture of it; the vertex shader reads two frames and mixes them. No script time a frame. Each flag
  has its own moment of the loop (from its place) and a big one moves slower (root of its size). Without the file flags stand out flat.
- **A new flag**: `buildFlags( [ { x, y, z, h, w, t, code } ] )` brings its pole; `buildCloth( [ { x, z, top, w, t, code } ] )` is the cloth alone for a pole that
  is there. A landmark: `L.flag( x, z, top, w, code )` in scripts/landmarks (goes to landmarks-data.json `flags`). A mall's facade: element `flag`.
  Never bake a flag's cloth into a model. One-colour and shop flags are codes in `PLAIN`.
- An upright banner: `t` higher than 7 : 11 of `w`; it gets longer, its sag does not.
- `rippling( material, w, h, deep )`: a cloth stretched on a wall (Vabaduse väljak 10), shallow waves only.
- A flag that is knocked down (`fl.x` = 0, src/knock.js) lies as its `position` has it.
- All flags stream the same way, `WIND`. Cloth casts no shadow. Cost (tier 0, against the version before): 0..1 % more draws, up to 1.2 % more triangles where measured.
- Codes are cells of one atlas in the order of `CODES`: **a new code goes at the end**. 24 Dec 2026: `maardu` (blue, white, blue 2 : 3 : 2), `viimsi` (blue, the arms in a white frame:
  a silver point down onto a silver wave, the foot black) for the harbours (places/marinas.md).
