---
paths:
  - src/laane.js
  - src/logo-towns.json
  - scripts/poi/town-*.py
  - scripts/models/build-an12.mjs
---

# The west filled in: Keila church, the An-12, the Vääna-Jõesuu bridge, the towns' tokens (20 Dec 2026)
- Martin: washes, chargers and eating places in Keila and Paldiski; no Tallinn tokens there but ten of the town's own emblem each, ten open a car
  (Keila: Opel Omega 3000, Paldiski: Saab 900 Turbo; no Russian cars); the church tower seen from far; "the plane in the forest" with a part crate in it;
  the bridge: a car gets beside it, not over it; Laulasmaa Spa as a viewpoint. The gymkhana places of the west he names himself. Project doc: claude/laane-sisu-keila-paldiski-margid.md.
- **Tokens**: src/poi-data.json `towns` (0..9 Keila, 10..19 Paldiski) are appended to `game.data.tokens` as 100..119; badges.js `TOWNS`, `townOfToken`, `tlnCount`,
  `townCount`. Same store (`tokens2`) and server kind (`token`, k < 512). **Never use `found.tokens.size` or `data.tokens.length` for the Tallinn count**: `tlnCount` / `TLN_N`.
  Names: the kind is "Linnamärk" (kinds.js, xp.js), one token is "Linnamärk: <town>" (career.js `labelOf`); never "Tallinna märk" for a token whose town was not checked (Martin, 20 Dec 2026).
  Places: scripts/poi/town-tokens.py; a way's points can jump between two pieces (a token landed 5 m under a field), and the height must be read in the game
  (W.ground): more than 4 m off and it can never be picked up. Emblems: scripts/poi/town-logos.py -> src/logo-towns.json, drawn by logo.js `townParts`.
- DISTRICTS got Keila and Paldiski at the END (boards `bk.d.<n>` go by the index; worker PATROL_DISTRICTS has the same names).
- **Keila church** (`CH`): OSM outline, 49 m; shapes read off photographs on Commons (reference only, none is in the game). Drawn to 4.3 km with pakri.js `HAZE`, so the light tiers see
  the tower too. At 1.7 km it is about 15 pixels: real size, not enlarged. The far sides nobody photographed are guessed.
- **An-12** (`AN`): the real one is an An-12A, "82 red" (airhistory.net); the model is mgg8's An-12BP (CC0) with its number and stars off, the rear doors cut open
  (build-an12.mjs OPEN), hi 62 000 / lo 9 000 triangles. Ramp and hold: `HOLD`, W.ground gives the floor only to a wheel already at its level (yRef). The crate there has `up: 1`
  (src/crates.js): only a car on the hold's floor gets it. That the real aircraft's ramp is open is made up.
- **Bridge**: `vaanasild` of src/landmarks.js since 23 Dec 2026 (scripts/landmarks/song.py `vaana`). The wooden one of 20 Dec was wrong: the real one (1989, Jaan Linno) hangs on
  stays from one 10.7 m pylon of two tubes with blue plates, deck 32.8 x 2 m, stays at 6, 12 and 21 m, ramp down to the beach. Sizes: visitharku.com. `deckGone` still drops the map's concrete deck;
  the box in `setSolid` keeps cars off.
- **River water**: the map gives a river one level over its whole length; the Vääna river's water lay at 6.96 m over the beach. roads.js buildWater takes the chunk's own median
  where the two differ by more than 1.5 m (0.5 m made a step in the Pirita river). Not round Keila juga.
- Left out, not known: Lidl Keila's and Lõunasadam's chargers (no exact place), Laulasmaa's and Keila Elmo's (no brand in OSM). Outside the play area: Rummu, Padise, the Vasalemma track.
- The spa, the manors, the harbours and Paldiski's church are the map's own buildings; only viewpoints were added there.
