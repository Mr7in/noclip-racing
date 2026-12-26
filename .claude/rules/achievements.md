---
paths:
  - "src/achieve*.js"
  - "src/achieve.css"
  - "scripts/achieve-test.mjs"
---

# Achievements (20 Dec 2026)

Martin: 200 funny achievements, bronze / silver / gold, all on show from the start with what to do. His picks: no XP and no parts; a
silver opens the icon as an emblem shape, a gold its name as a title; a tab of its own in Karjäär ("Saavutused"); others see three
picked badges on the player page and "x % of players have it"; icons in one colour, the tier is the metal. Project doc:
`claude/achievementid-skoop.md`.

- `src/achieve-list.js`: one line each (number, source, tiers, unit, names and texts in both languages). **The number is the key** in the
  save, on the server, for the icon and for the emblem shape: never renumber or reuse; new ones at the end, then ICON line, `GROUPS`,
  worker `ACH_N` and the number of shapes (`< 252`) in `emblemOk`. `npm test` (scripts/achieve-test.mjs) checks that they agree and that something counts each source.
- `src/achievements.js`: counters (`ev( kind, data )` from hooks, `tick` every frame, about 3 µs; `half` twice a second for places) and `derive` (values
  the game keeps anyway). Tiers never go down. Hooks: `vehicle.onFell( post, kind )`, `game.onAch`, `xp.on.event`, `career.c.ach`, `football.onOut`,
  `achEv` in main.js. A knocked thing's own counter is its `what` (cones, tape, yield, stopsign). Every call from the game is wrapped: counting must never stop a frame.
- One body meets a post with several spheres in a step: `down` counts each thing once. `x.wet`: one sinking until the car stands dry.
- "Night" (24, 59, 127) is the player's own clock, 22..6: the city is always noon.
- Kept: store `ach` and `achs` (in the account's save, SLOW keys). The tiers, pins and title also go to table `achievements`
  (POST /api/ach: the best of every device comes back). GET /api/ach: how many players hold each tier, kept 15 min. GET /api/player has `ach`.
- The notice (`#achn`) is a slim row at the top, held back during a run, more than three at once are one line.
- Not possible to reach yet: gold of 165 and 166 (wheels and wings still waiting for track records and Live city events).
- 201 `gig` (23 Dec 2026): a whole song at the concert at Lauluväljak (src/concert.js `on.heard`), the first one added after the 200.
- 202..205 (24 Dec 2026): trolleys and trolley shelters (stores.md); they sit in the first group by GROUPS' second run of numbers.
- 206..211 (25 Dec 2026): fuel use (parking-fuel.md, "Consumption"), counted in `fuel()`; second run of numbers of the service group.
- 234..240 (26 Dec 2026): speed limits kept and broken, a yard at 90, limit signs knocked down (`signs()`, src/speed-limits.js); they continue the last group's second run.
- 230..233 (26 Dec 2026): red, amber, waited for green, a forbidden way (src/road-rules.js); second run of numbers of the last group.
- 225..229 (26 Dec 2026): the Open Air Museum (places/evm.md), counted in `half()`, on a hit and on a full circle; they continue the map group's second run (221..229).
- 221..224 (26 Dec 2026): Nõmme (places/nomme.md); second run of numbers of the map group.
- 212..220 (26 Dec 2026): the railway (places/railway.md, "Against the train"), a group of their own, case 'rail'.
- 241..259 (26 Dec 2026): street furniture and fences by kind (street-furniture.md), a group of their own; counted in `ev( 'fell' )` by `what` or, for the map's props, by type (`TYPE_KIND`). A bollard counts as a post too.
- Thresholds were set without playing: tune them in the list. Raising one never takes a medal back.

## The notice on phones (21 Dec 2026)
- Martin: on a phone the notice came in the middle of the screen (hudSlot puts it below the minimap, 162 px down) and hid the road.
  On `body.touch` it is now a thin strip on the top edge (achieve.css, `body.touch #achn`): badge 2 rem, one line in landscape,
  left of the minimap in portrait, no third line, 3.5 s. While it shows `body.achn-on` hides #mode, #street and #xpchip: it stands
  in for the top HUD and they come back after. Desktop is unchanged (topSlot()).

## The notice says what was done (23 Dec 2026)
- Martin: the name alone gave no context; he wants how many of what, as a small animated progress. Under the name: the number counts up with its
  words ("30 ootekoda rammitud"), then three segments: tiers had, the one just reached filling in its metal, the start of the next; right, the next tier's number.
- The words are `src/achieve-done.js`, one line per achievement (`one~many`, `!` = a whole sentence for one-offs). **A new achievement needs a line there too**; `npm test` checks.
- The number is driven by `tick` (text written only when it changes), the bars are CSS transforms; width is measured once per notice. `prefers-reduced-motion`: no counting.
- Phones: two rows and a 3 px bar, about 50 px high in landscape; the next tier's number goes when it does not fit, in portrait always. More than three at once is still one line without it.
