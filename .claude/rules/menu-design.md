---
paths:
  - "src/ui.css"
  - "src/ui-v2.css"
  - "src/menu.css"
  - "src/hub.js"
  - "src/car-info.js"
  - "src/i18n.js"
  - "src/avatar.js"
  - "src/kinds.js"
  - "src/beacons.js"
  - "index.html"
  - "scripts/avatars-sheet.mjs"
  - "src/phone-hud.js"
  - "src/phone-hud.css"
  - "src/emblem.js"
  - "src/emblem-editor.js"
  - "src/loadscreen.js"
  - "src/profile-page.js"
  - "src/profile.css"
  - "src/loadframe.html"
  - "public/loading/**"
---

# Design system, menu, kind colours

## Design system and the menu (Dec 2026)
- Menu v2 (11 Dec 2026, Martin: "build the new UI and put it live"): the Stitch redesign he picked is laid over the same markup in
  `src/ui-v2.css` (imported after ui.css). Tokens in ui.css `:root` changed with it: amber `--ui-focus` #f5b041 (+ `--ui-focus-hi`),
  cyan `--ui-collect` #00a6e0 (+ `--ui-collect-hi`), surfaces #1d2027 / #272a32 / #32353d with a 1px `--ui-line` outline.
  Type: the game's own fonts stay (Martin, 11 Dec 2026: "use the font we had before"; Alata / Instrument Sans / Red Hat Mono were
  tried for an hour and dropped): Barlow Condensed (`--ui-display`, headings, tabs, buttons, labels), Barlow (`--ui-body`), the
  wordmark in Michroma; `--ui-mono` is Barlow Condensed with tabular figures for every number. menu.css reads the same variables. New pieces: Avaleht's right column
  (`#hub-side`, hub.js `side()`: your car + setup line, career rank), the garage's category tabs (`#g-cat`, Värv / Seadistus,
  store `gcat`) and fleet box (`#gfleet`: count + drive filter chips, `#gcars[data-f]`), the song playing in the hint bar
  (`#hb-song`, updateMiniPlayer), the sliding section pill (`#tabpill`, main.js `placePill`). Motion: a screen enters in 200 ms
  from the side you went (body `data-dir` set in showView), home tiles come in one after another, buttons press to 0.98;
  all off with prefers-reduced-motion. Checked at 1440 x 810, 390 x 844 and 844 x 390.
- Menu v3 (11 Dec 2026, Martin's second Stitch export, "build it, match our game, leave out what has no feature"): still the same
  markup with `src/ui-v2.css` overrides ("Menu v3" blocks at the end). Garage: three category tabs (Värv: colour, own colour,
  plate; Veljed: rims; Seadistus: height, suspension, exhaust; `setGarageCat`, `.gc-off`; badge / fixed-livery cars only show
  Seadistus), a mirror floor (three's `Reflector` under a semi-transparent gradient floor, `showMirror`, 0.6 of the screen, 0.4 on
  phones) and no red ring. Sõida: discipline tiles carry an icon, a kind colour and a short count. Edetabelid: kind-coloured chips,
  two columns of board cards, your best in the head (#lb-best), the nearest rival with "Sõida kummituse vastu" (`raceGhostOn`),
  a driver-aid filter (`lbAid`) and a timing sheet (#, driver + car, aid badge, gap, result). Karjäär: the next XP car in the
  banner, a challenge grid in kind colours (`.cr-pill`: circuits, sprints, daily, drift, jumps, badges, viewpoints, fuel, speed
  cameras, street records, photos, food, courier), districts 4 across. Results: banner (place, title, best lap / total time),
  laps table (`o.lapList` from circuitResult), XP and actions on the right. Pause: floating card + on desktop the music player
  with its list on the right (#p-mp, body.p-open hides the HUD player). Settings: full width, each tab's sections as cards.
  Left out of the export on purpose (no feature): driver / safety ratings, tiers, licence, racing number, liveries and finishes,
  rim models and sizes, caliper colours, lobby / friends / live multiplayer, force feedback and steering lock, map datum,
  ray tracing, sector splits, a HUD tab.
- Tokens and component classes: `src/ui.css` (`--ui-*`, `.ui-btn`, `.ui-tile`, `.ui-bar`, `.ui-car`, `.ui-lv`, `.ui-label`, `.ui-hero`, `.ui-chip`,
  `.ui-stats`, `.ui-rows`). The brand book with the same tokens is the Claude Design System artifact "Tallinn Racing". Build every new
  menu, pause page, overlay and HUD panel from these; do not add new colours or one-off button styles. `src/menu.css` is the older
  layout (races, garage, settings, pause); the block at the end of ui.css keeps it on the same rules until those screens are rebuilt.
- Rules: yellow (`--ui-focus`) is focus, the active tab, the ONE primary action of a screen, and XP. Red (`--ui-accent`) is brand only
  (level badge, logo): never a button, a selected state or an error. Blue (`--ui-collect`) is collectibles. Panels are opaque
  `--ui-surface`, never over the car. No gradients, glows, shadows or blur in new work. No text under 12 px. Pad first: every screen
  works with D-pad + A/B; nothing is hover-only. Locked things say their condition ("Tase 11", "50 märki"), never just "locked".
  No medals or grades for runs (Martin: casual and fun); the exception is the leaderboard podium below (14 Dec 2026). Sizes in rem (fitUI: 1rem = 14 px at 1440 x 810); check 5120 x 1440 and a phone.
- Never name a class `.big` (menu.css has an old `all:unset` rule for it).
- Sections (top bar, `SECTIONS` in main.js): Avaleht (`home`), Sõida (`modes`), Garaaž, Karjäär (`career`), Edetabelid (`boards`);
  settings is the gear. LB / RB and Q / E walk the sections (`cycleSection`), LT / RT and PageUp / PageDown the tabs inside one
  (`cycleTabs`); in the pause menu LB / RB stay its tabs.
- `src/hub.js` (`initHub( c )`, `hub` in main.js): `home()` fills the four tiles (next XP car, next badge car, rival from the boards,
  a track not driven yet), `career()` the profile, `show( o )` the results screen. Every string goes through `t()`; add the English
  to the first line of EN in i18n.js.
- Results screen (`openResults( o )`, #results): after a sprint's finish (Game `onFinish`), and for a circuit when the session is
  ended from the pause menu with at least one lap (`circuitResult`); circuits are endless hot-lapping, so never after each lap.
  It holds the game like the pause menu (`paused = true`, `hub.open`, `body.rs-open` hides the HUD); B / ESC leaves to free roam.
  The XP shown is what the ledger gave since the run began (`hub.runReset` on Game `onRun`, `hub.runGain` from the ledger's gain).
- Menu check without a GPU: `npx vite build && npx vite preview --port 4173`, then Playwright with Chrome
  (`--use-angle=swiftshader --enable-unsafe-swiftshader`), set `__game.loadBudget = 400`, wait for #loading to hide or get the class
  `gate` (then press a key); about 3.5 minutes to load. `__game.showView( id )`, `__game.openResults( o )`, `__game.hub`.
- Garage, one grid (9 Dec 2026, Martin: the cars were hidden in three tabs, and from a drive he had to go Back, Menu, Continue):
  every car is on one grid (#gcars, no group chips), ordered own, XP by level, badges by count (`garageCars`); each card says its
  progression road (`.gtrk`: "Algusest" grey, "XP · tase N" yellow, "Märgid · N" blue). The pad / arrows move on the grid with
  `moveDir` and the card reached shows its car (`_peek`); A / click on the card already picked drives it (`garageGo`). Opened from
  the pause menu or the results screen (`openGarageFromDrive`, `garageFromDrive`): the button reads "Sõida edasi" and it, the
  second A and Back / ESC all go straight back to the street where the car stopped (`startGame( { resume: true } )`, the song plays
  on). `--gch` (the grid's height, a ResizeObserver) keeps #gi and #gthumb above the grid. Phones: one row scrolling sideways.
- Quick car change (9 Dec 2026, Martin): the pause menu has Garaaž right under Jätka; in the garage up from a car card goes
  straight to #g-go (`moveDir`); pad A held 2 s (pressed inside the garage) drives off with the car shown (`garageHold`), #g-go fills while held.
- (Superseded by the grid above.) Garage (stage 2): the strip shows one of three groups (`groupOf`: own, xp, badge; chips #ggroups, LT / RT), cards carry the
  thumbnail public/cars/<id>.webp (every car needs one: `npx vite --port 5199` + `python3 scripts/icons/render.py [id ...]` renders
  the missing ones from the real model, 355 x 198, cropped to the car). The info panel (#gi) is on the right with the one primary
  button; a locked car is compared with the one you drive. `makeShowCar` keeps the last 7 built cars (`showCache`), never shows the
  procedural stand-in (the thumbnail #gthumb stands in while a model loads) and precompiles shaders; `warmGarage` loads the
  neighbours' models, then the rest of the group one at a time while the garage is open.
- After Martin's first play (5 Dec): every car icon is rendered by scripts/icons/render.py at ONE angle (nose to the right); run it
  for all cars after the models change. Locked cars are black and white (colour = yours), no red level square any more: the
  player is an avatar (since 14 Dec 2026 the player's emblem, see "Player emblems" below; the cartoon faces are gone) + name + "Tase N · tiitel". The header has no language switch (Seaded > Üldine > Keel) and no gear icon (Martin read
  it as a sun): a text button "Seaded". Back returns to where a tile, card or the chip took you from (`viewStack`, `{ push: true }`);
  a section tab clears it. Selecting a car in the garage does not rebuild the street car (`carStale`, `syncCar()` on the way
  out): that rebuild was the 1-2 s wait. The badges are called "Tallinna märgid" in the menu (not "TLN-märgid").
- Sõida (stage 3): the disciplines are tiles across the top (#ev-tabs, `buildEvTabs`: free roam first, it starts at once; then
  EV_CATS, each with its progress line), events are cards in a grid with their map line (#ev-list), the detail panel is on the
  right. Gymkhana is its own discipline (`gym`): its cards are tracks with `gym`, keyed 'circuit:<track index>' like circuits,
  so a new circuit or course lands in the right place by itself (`openEvent` switches to `gym` for such a track).
- Directions: `moveDir( dx, dy )` moves the focus to the nearest item in that direction on screen (edge gap first, then how far
  out of line); up / down use it everywhere, left / right after the special cases in `navSide` (option rows cycle, tabs switch,
  garage cards pick). A new grid or row of `.nav` items needs no navigation code.
- The focus box (#focusbox, main.js `trackFocus`, ui.css): a white / dark / yellow frame drawn over everything around the item
  with `.focus`, sliding from item to item. On while the keyboard or pad steers (`navKeys( true )`, body.navkeys), put away by the
  mouse or touch. Everything a player can use must carry `.nav` (form rows too: Enter on a row focuses its field, `fieldKey`
  lets up / down leave a text field). In the top bar left / right only move the frame; A / Enter opens the section. The stick
  and a held D-pad repeat (0.38 s, then every 0.13 s). Do not style focus per component any more: the box is the focus.
- Garage grid arrows (19 Dec 2026, Martin: "the focus box moves completely at random"): the old "up from a card goes to #g-go"
  shortcut (from the one-row strip) is gone. In `moveDir` up / down on a `.gcard` go to the card above / below in the same column
  (also one scrolled out of the list; under a short last row the last card), past the bottom row to #g-go, up from the top row
  to the tabs. Right on #g-go returns to the picked card (`navSide`). Left / right still walk the cars in order and wrap.
  `scrolledOut`: `moveDir` never targets an item scrolled out of sight in a list the focus is not in. Checked on a mock grid
  (4 columns, scrolling panel) with Playwright.
- A on a car card (19 Dec 2026, Martin): `navOk` takes the car (`garagePick`) and moves the frame to #g-go (a locked car: to
  #gl-pay when shown); the next A drives off. A mouse click is as before (a second click on the picked card drives).
  Checked in the built game (vite preview, swiftshader) with the keyboard and a faked standard gamepad
  (`navigator.getGamepads` overridden in an init script): D-pad up / down / left / right on the grid, A, A.
- Still to do (plan in the project doc `claude/menuu-overhaul-skoop.md`): the setup tab for Jolt tuning in the garage, camera
  travel between sections, menu sounds, phone polish, the pause menu on the same components.

## Light pillars and the kind colours (9 Dec 2026)
- Martin: every pillar was yellow or blue and empty, you could not tell a race from a fuel station or a food place. Now one colour
  per kind of place, the same everywhere (src/kinds.js `KINDS`): circuit purple, gymkhana teal, sprint green (also the daily
  drive), drift pink, viewpoint and badge blue, fuel yellow, food and courier orange, visited grey (`DONE_COL`; viewpoints used to
  turn green). Every kind also has its icon (`kindIcon`): colour is never the only cue. `kindCSS()` puts `--k-<kind>` on :root and
  `[data-k=<kind>]` sets `--k`: discipline tiles, event cards, the detail pane's kind line, leaderboard tabs and rows, the
  next-goal card (#goal) use it (ui.css, end). These are the only colours outside the design system tokens; add a new kind there.
- src/beacons.js `Beacons` (game.beacons, built by modes.js setupPoi): a pillar at every viewpoint and every event start (circuits
  and gymkhana at gate 0, sprints at `a`, drift areas at `start`, laid on the ground when the data has no height), drawn within
  1.5 km (viewpoints 2.5 km) and not during a run; the career's goal (`setGoal`, from career.js paintGoal) gets its own pillar in
  its colour only when it is a fuel station, food place or courier customer, otherwise the existing pillar is lit up (`hot`:
  bigger). `BeaconLabels` (#beacons in #hud): HTML labels projected from the pillars, only within 110 m of the car (Martin: labels
  from far away and six at once got in the way of driving), at most 2, goal first then nearest: kind, distance, name and what to do (events: "Sõida ringi, alusta: <key>" + your
  best); they fade out close up and towards their range, step up when they overlap, hide in a run, the menu, the map, pause.
- **Three levels (22 and 23 Dec 2026; replaces the pillar lines above).** `beam` (85 m, thin, a diamond on top): Polt's order, an onboarding step,
  viewpoints and event starts within 800 m (found viewpoints paler). `ring` with a small label and no beam: the everyday places (fuel or chargers,
  food, washes, workshops), the nearest 8 within 300 m, at most 3 of their labels (180 m), words only within 40 m; the football start. The road there:
  fat pillars everywhere ("litters the map"), then nothing at fuel and food ("the map is too empty, the activities stay hidden"). A new kind of
  everyday place goes into beacons.js `placeList`. Marks fade over 0.5 s; one material, one draw call a mark. Test as a player who has found
  everything too: the first version showed Martin (32 of 35 viewpoints) no beam at all.
- The suggestion (career.js `pickGoal`) stays until found or the car has driven `HOLD` 500 m away from it; it used to be the nearest place of every moment.
- Any circuit, gymkhana or sprint start within 45 m offers its start prompt (career.js `eventOffer`), not only the goal's.
- Maps: event starts and viewpoints as kind-coloured discs with a white mark (map.js `events`; big map names them zoomed in);
  the goal diamond and the minimap mission arrow take the goal's colour; drift areas are pink.
- **Big map legend (19 Dec 2026, Martin: "which colour means what").** #bm-legend, bottom left (main.js `mapLegend`, rows `LG_ROWS` /
  `LG_INFO`, colours from kinds.js): open by default on a wide screen, behind the bar's "Legend" button on a phone
  (24 Dec 2026: there it and #bm-nav start folded at every open, one at a time, a tap on the map folds: main.js `mapPanels`). A row with a kind
  is a switch: it hides that kind on the big map and the minimap (`TileMap.off`, one Set shared by both; store `maplg` { open, off }).
  A new kind of marker on the map needs its row here. Event `map-legend` (kind, on / off). The map under the markers is the game's
  own since the same day: map2d.md.

## Phone: event cards and the Polt tile (14 Dec 2026)
- Martin's phone: the Sõida cards ran over each other and the Polt tile opened nothing. Cause 1: `body.touch .ev { min-height }`
  became the grid rows' minimum, so a long list was squeezed into the screen instead of scrolling; `#ev-list` and
  `.md-list > .scroll` now have `grid-auto-rows:max-content` (ui.css). Never rely on the automatic row minimum there.
  On `nrw` a card's name and result each take the full card width. Cause 2: `openPolt` did not call `openDetail()`; on `nrw`
  the detail pane is its own page (`body.detail-open`), so anything that opens it from outside the list must call `openDetail()`.
- Checked with a static mock at 390 px (the three css files + mock cards), not in the game on a phone.

## Descriptions are short points, never a paragraph (14 Dec 2026)
- Martin: the event descriptions were good but far too much text; a player must get it in 2 seconds. Every description in the
  detail pane (`showDetail`, #in-text) is now 3 to 5 short lines: `o.text` holds one point per line (`\n`), drawn as a list with
  the kind's colour as the bullet. Write a new event's text (and a track's `intro`, also in scripts/tracks/*.py) the same way:
  what to do, how it is scored, what costs you; no history, no scenery. The English sits in i18n.js under the same whole string.
- `o.day` (Polt) puts the day's challenge as a card above the points (label + XP, the task, a bar, progress); `o.cta` is the
  start button's own words ("Alusta vahetust"), otherwise "Alusta".
- Checked with a static mock at 390 px and `npx vite build`; not played on a phone.

## Leaderboards: podium, your row, mode landing pages, Polt's page (14 Dec 2026)
- Martin: leaderboards "like in games, eye candy, a chase: I want to be high up". Every board is drawn by main.js `podiumBoard( box, o )`:
  the top three on a podium (2 . 1 . 3, the winner raised, avatar, level, value, car), medal discs and top edges in `--ui-gold`,
  `--ui-silver`, `--ui-bronze` (ui.css :root, used only here and in the badges), then the rows; your own row is always there:
  pinned at the bottom (`.lbpin`, sticky in a scrolling pane) with "⋯ N sõitjat vahel" when you are far down, or an invitation
  row (`.lbinvite`: "Logi sisse" for a guest, otherwise `o.invite` text + button) when you have no place. A social flex: a place
  gives no XP or prize (the door is left open for prizes later). Used by the detail pane (`loadDetailBoard`), the full board
  (`openBoard`: podium above the timing sheet when the aid filter is "Kõik", the sheet goes on from 4th), the overall standings,
  the mode pages and Polt's page.
- Podium badges (`podiumBadges( P )`, `.pbadge`): one chip per board group where a player holds a top three place ("1. koht · Polt",
  "Top 3 · Ringrajad", × count), on the player page and under the name in Karjäär (hub.js via `c.badges`). No XP.
- Mode landing pages (`modeLanding( cat )`, `MODE_PAGE`): the top of every discipline's list on Sõida, `.mlp` in the kind's colour:
  icon, "Mängumood", name, one line, three points, and the discipline's standings on the right (GET /api/group with the
  discipline's boards from `disciplineBoards`: overall points over just those boards; Avastused shows the overall standings).
- Polt's page (`poltLanding`): the Polt tile is a tab of its own now (`evCat` 'polt', `evItems` gives no cards): a recruiting
  banner in courier orange (wordmark, "Otsime kullereid!", "Tule tööle, teeni raha", the pay, the Golf R32 render, the slogan,
  "Alusta vahetust" = `poltGo`: starts at the nearest food place), your courier profile (level, rating, orders, earned, the next
  level and the Golf), the day's challenge, and the boards on tabs (Teenitud kokku first, Reiting, Parim vahetus; `poltTab`).
  On a wide screen the detail pane shows `openPolt( false )` (food places on the map); on a phone the button starts directly.
- polt.fyi (Martin bought the domain): an easter-egg "recruitment" site for Polt, its own Worker `polt-fyi` (source and
  deploy notes in `sites/polt-fyi/`). Deadpan courier recruiting with no mention of a game except one footer line ("Polt on
  väljamõeldud kullerifirma. Vahetused toimuvad tallinn.racing linnas.", Martin agreed: nobody should take it for a real job
  ad); no form, no data collected. Every button goes to `https://tallinn.racing/?polt=1`, which opens Sõida on Polt's page
  (main.js after `openDare`, event `polt-link`).
- polt.fyi, second pass (14 Dec 2026, Martin: less text, cool pictures, Estonian by default): four AI pictures of the Polt Golf
  R32 in Tallinn (Kling, Nano Banana Pro: Viru gate, Laagna tee, Kalamaja, a kebab place by the Old Town) live in `public/polt/`
  (webp, served from tallinn.racing; the page links them there). The page is Estonian whatever the browser says; EN is a switch,
  kept in localStorage `polt.lang`. The buttons send `?polt=1`, with `&lang=et|en` only after the visitor chose (20 Dec 2026); i18n.js takes `?lang=` and keeps it.
- Checked with a static mock (the three css files + the functions above with stubbed data) at 1440 x 810 and 390 x 844;
  the game itself could not load here (no city data in the session), so not seen in the running game.
- Standing rule (Martin, 14 Dec 2026): every game mode, new ones included, gets its landing page on Sõida (a tab in
  #ev-tabs + `modeLanding( cat )`): what it is, what to do, the start button, your numbers and its leaderboard.
- Kaardipatrull's page (`patrolLanding`, evCat 'patrol', `.patrol-page`): hero with the points and "Alusta patrulli" (`patrolGo`),
  your marks / fixed, the city's open / fixed, the districts with "Kontrolli" (`patrolDistricts`), the board on tabs (Kogu linn,
  the district the car is in). The detail pane (`openPatrol( false )`) shows the heat map as a glow on the intro map
  (`introMap.heat`). While patrolling the minimap and the big map draw the heat glow and the check tasks as "?" pins
  (`patrolMapMarks` -> map.js `heat`, `tasks`).

## Player emblems: the avatar and the car sticker (14 Dec 2026)
- Martin: the cartoon faces did not fit the game ("too cartoon"); helmet, race number and duotone portrait options were rejected too.
  He picked a Battlefield 4 style emblem: a tiny MS Paint-like editor where the player builds a picture from simple shapes, and the
  same picture rides on the car as a sticker. 12 shapes, every rainbow colour plus a colour picker, one fixed sticker place.
- src/emblem.js: SHAPES (12; the index is stored, add new ones at the END), SWATCHES (rainbow in two strengths, white, greys,
  black), the format `"s,x,y,k,r,rrggbb,f;..."` (up to 24 layers on a 256 grid; worker `emblemOk` checks the same), `emblemSVG`,
  `defaultEmblem( n )` (a plate, maybe a ring and a stripe, a mark: what a player without their own emblem shows; look them over
  with `node scripts/avatars-sheet.mjs 60 > sheet.svg`), `emblemCanvas` (the sticker texture).
- src/avatar.js: `avatarOf( user )` / `avatarSVG( a )` as before, now emblems. Own emblem: store `emblem` (+ the account,
  main.js `emblemSync` at sign-in: the server's wins, a guest's goes up when the account has none). Other players' come from
  GET /api/emblems?u=a,b,c in batches of 60 (`want`/`flush`); every avatar SVG carries `data-emb` = the lower-case name and is
  swapped in place when the emblem arrives. `onEmblem( f )` tells live.js.
- The editor (src/emblem-editor.js, view `emblem`, #v-emblem; opened from the avatar in Karjäär, `.cr-av` with a "Muuda" tag):
  the square (drag with mouse / touch, wheel turns, Shift + wheel sizes), the layers under it, then Lisa kujund, Värv (swatches +
  "Oma värv" picker), Valitud kujund (sliders Suurus, Pööre, Vasak – parem, Üles – alla with `_side` for the pad; Peegelda,
  Kopeeri, Ette, Taha, Kustuta), and on the right how others see it (avatar, name chip, a car side) with Võta tagasi, Juhuslik,
  Tühjenda and the one primary "Valmis" (= Back). Every change is kept at once (`setOwnEmblem`), the account a second later
  (POST /api/emblem, debounced); the player's car and the garage's cars get the new sticker (`emblemOnCars`).
- Checked: a static mock of the editor at 1440 x 810 and 390 x 844; the sticker on all 27 car models with
  `scripts/icons/emblem-check.py` (needs `npx vite --port 5199`). Not seen in the running game (no city data in the session).

## Short messages at the top centre (14 Dec 2026)
- Martin: the left edge was a mess (street name, XP chip, goal card and the XP feed on top of each other). The toast and the
  XP / Boonusklass feed (#xpfeed) now sit at the top centre, stacked under whatever holds it: the race timer (#mode, via
  `hudSlot()`), the courier prompt, a courier task card at the top on phones, the slim level-up row. `topSlot()` / `feedTop()`
  in main.js; call `feedTop()` whenever something new shows there. At most three feed lines.
- The Boonusklass counts only in free roam and on Polt courier jobs: any `game.run` (circuit, sprint, gymkhana, drift, ski
  jump) and the Harku stunt park are neutral, so no penalty lines show in them.

## Menu v4: picture panels, ultrawide box (14 Dec 2026)
- Martin approved the clickable prototype (Design canvas "Tallinn Racing menüü prototüüp", project doc `claude/menuu-v4-prototuup.md`)
  and said "pane live". Colours and the wordmark are unchanged. Stylised frames from the game live in `public/menu/*.webp`
  (960 x 540, ~30 KB each; Polt uses `/polt/kebab.webp`); `DISC_IMG` / `menuImg` in main.js.
- Avaleht: `#hpanels` (index.html, first in `.hub`), built by `buildHomePanels`, subtitles by `paintHomePanels` (on showView
  'home' and after the live count): Vaba sõit (`#go`), Võistlused (Sõida), Live linn (free roam, the live count as its line),
  Polt (Sõida on Polt's page). Slanted (`skewX(-9deg)`), the one in focus (`.on`, follows hover and the pad's `.focus`) is wider,
  in colour, with the yellow name bar; the rest grey. `#go` and the second big button are hidden (the panels replace them);
  `.hub-side` is hidden; the day's bonus, the place option and the tiles sit in the row under the panels. Phones and short
  screens: the panels stack, all in colour.
- Sõida: every discipline tile has its frame (`.dimg`, last child: buildEvTabs reads children by index), grey until picked,
  hovered or focused; desktop two rows of five, the long line only in the tooltip.
- Ultrawide (aspect over 17:9): `#menu`, `#pause`, `#results` are a 16:9 box in the middle (ui-v2.css), the city fills the sides.
  `menuContent()` frames the garage / home camera inside the menu box (`M` = #menu's rect), so the car stays in the box.
- Checked in the running game (dist + city data proxied from tallinn.racing, Playwright with SwiftShader) at 1440 x 810,
  2560 x 1080 and 390 x 844: home, hover, Sõida, garage. `npm test` cannot run here (no public/city data).
- GT5-style event cards (14 Dec 2026, second pass): a frame shot at every circuit, gymkhana, sprint and drift area start
  (40 m down the track from gate 0 / the sprint's `a` / the area's `start`, in the running game, stylised like the panels)
  in `public/menu/t/<board id>.webp` (480 x 270); `EV_IMG` lists them, a card with one gets `.pic` (map line in white over the
  frame, grey until picked). A NEW circuit, course, sprint or drift area needs its frame shot and added to `EV_IMG`, else its
  card stays the plain map line.
- Mode landing pages carry the discipline's frame as a banner (`.mlp-pic`, the name on it).
- Sign-in asked first (`openSignAsk`, #signask): a guest's "Logi sisse" (top bar, the board's invite rows) opens a card: why
  (XP, cars and records on every device; name and emblem on the boards; seen in the live city), "Jätka Google'iga" in
  Google's own white button style (it clicks #ac-google: the redirect flow stays), "Logi sisse e-postiga" (the account form),
  "Mängi külalisena", and a note on what Google gives us. After any sign-in (Google, a new Google name, e-mail) the same card
  says hello (`openSignAsk( 'welcome' )`): this device's XP, records and cars are on the account now (they merge on their own:
  xp.js adds, syncRecords, emblemSync), the name others see, "Muuda embleemi". Esc / Backspace / a click outside close it.

## Menu v4 live: the prototype's pages (14 Dec 2026)
Martin: the live menu must be "the same as the clickable prototype" (Design canvas "Tallinn Racing menüü prototüüp",
project doc `claude/menuu-v4-prototuup.md`). Layout lives in `src/menu-v4.css` (imported last, overrides ui.css/ui-v2.css/menu.css).
- Tabs: Sõida (home) · Garaaž · Karjäär · Edetabelid. No separate Avaleht tab; `modes` lights the Sõida tab.
- Avaleht: the four slanted panels big (Vaba sõit, Võistlused, Live linn, Polt), one row of four tiles (daily drive or a
  track, next XP car, Polt's challenge, rival). The badge tile is built but hidden (`h-badge`). `.hub-main` / `.hub-side`
  are hidden on desktop; `#go` stays in the DOM because everything starts a drive through it.
- Sõida pages: `#v-modes[data-page]` = `pick` (8 slanted discipline panels + info strip, `buildRacePick`), `mode` (picture
  band `#rhero`, events left, the old detail pane right as board + Alusta), `event` (circuits only: `#evpic` frame + map
  line big left, description, car tile `#in-car`, direction, ghost, board, Alusta right). Ringrajad's `mode` page is the
  GT5 grid with the `#rinfo` bar. Vaba sõit and Live linn are `mode` pages listing PLACES. Breadcrumb `#rcrumb`.
  `showView('modes',{race:cat})` opens a page; Back walks event > mode > pick (`raceBack`).
- Garaaž: car left, one panel right with tabs Autod (the fleet, `#gfleet` moved inside) / Värv / Veljed / Seadistus /
  Embleem (opens the emblem editor). A locked car shows Autod only. `menuContent` frames the car left of the panel.
- Karjäär: emblem + level big + title, three numbers right, the XP road (`.cr4-road`, every XP car on one line), a row of
  three (records, challenges, titles), then Boonusklass, Polt, districts. Old XP strip and records box are `.cr-old` (hidden).
- Edetabelid: chips + boards left, title + one plain table right (no podium on this page; `podiumBoard` checks
  `#v-boards`). Seaded: vertical section list left. Paus: tall card, PAUS big, player right.

## Menu v4 media and the last screens (14 Dec 2026, evening)
- Menu pictures, 19 Dec 2026 (Martin: "pane live kõik 17"): game frames (photo mode, top tier, 1920 x 1080) repainted by Gemini with
  the camera, cars and geography locked; prompts, places and view directions in the project doc `menuu-pildid-gemini-promptid.md`.
  k/ at 1264 x 711, t/ at 960 x 540 for the events that got one (the rest stay 480 x 270). New: k/modes (home, Võistlused), k/polt
  (home and the Polt band; /polt/kebab.webp stays for polt.fyi), t/jump.nomme, t/jump.tll (the runway boards jump.dist / air / h)
  and every jump.harku.* board shows t/zone.dz.harku (`evImgId`). Seven of the 17 have things Gemini made up (text on the
  Peugeot and the ship, decals on the R34, the Volvo's fog lamps): Martin knows, replace the file when a better one comes.
- Before that: menu pictures were frames from the game itself, never AI art (Martin, 14 Dec 2026: the cars must be 100 % the game's
  cars). `public/loading.webp` and `public/menu/k/<mode>.webp` (circuit, sprint, drift, gym, jump, find, patrol, free,
  live) are shot with photo mode at the top tier (local proxy + Playwright, `window.__game.goPlace / photoMode / photo`,
  light pillars hidden), then only graded (contrast, colour, vignette). They feed the home panels, the discipline panels
  and the mode bands (`DISC_IMG`, `RACE`, `HOME_PANELS`); the per-event frames in `public/menu/t` stay for cards, event
  pages, the trip screen and the results (`eventPic( id, kind )`).
- Songs: two shared covers shot in the game (the Impreza's front, the M3 E30's rear) `public/music/art/cover-1.jpg`, `cover-2.jpg`, alternating in `MUSIC` order (`trackArt`); a new
  song needs no art. The old per-song crops are unused.
- First loading screen: the art full bleed, logo and tagline top left, the bar along the foot (inline CSS in index.html,
  it shows before the bundle). Trip screen (`#travel`) = prototype "Laadimine": event picture, kind, name big, a tip.
- Tulemused: event picture dimmed behind, place and time big on the left with laps and board, XP and next car right.
- Ostmine: the garage pay button opens `#buy` (what you get, the price); "Maksa Stripe'iga" starts `account.pay()`,
  a guest gets the sign-in card first.

## Martin's list, 15 Dec 2026
- Focus box (keyboard / pad): takes the item's own shape: its untransformed size, its transform (the home panels' skewX) about
  its centre and its corner radius (main.js trackFocus). It was an upright box round the slanted panels.
- Garage: a drag on the screen's free space turns the car (the v4 garage screen lay over the canvas, so the canvas drag never
  fired); `#v-garage` shows a grab cursor. The ride height is seen on the turntable: main.js `showRide` puts the wheels where the
  game holds them at rest (0.265 + sit in the body frame) plus the drop (never past `lowRoom`) and lowers the whole car with them,
  tyres on the floor. The old shell-only drop (`showRoom`) was 0 for most cars, so nothing moved.
- Songs: every song its own cover again, public/music/art/<song>.jpg, one of the game's cars each (26 songs, 26 cars, the
  Batmobile left out), shot on the garage turntable in software Chrome (script: garage, `__game.turn`, 800 px crop, 512 px with a
  dark vignette). The AI-looking per-song crops are gone. cover-1 / cover-2 are the fallback for a song with no file.
- (Replaced 20 Dec 2026, see "One loading screen" at the end.) Boot screen: public/loading-cars.jpg (the old Volvo 850, Impreza, E30 strip) again as a band across the middle, Martin's
  call (15 Dec 2026). Trips still show public/loading.webp. Menu pictures: Martin sends his own; use those when they come.
- One city: Vaba sõit is gone from the home panels (Live linn first and wide); `race: 'free'` opens Live linn; the setting
  "Teised sõitjad linnas" is gone and store `live` is forced to 1. The Live linn page lists who is in the city now
  (GET /api/live/who via liveCount) and every intro's map carries their dots. Results button "Tagasi linna".
- Boonusklass is shown as "Kindlustuse riskihinnang" / "Insurance Risk Score" (the code and boards keep `bk`, boonus.js).
- The middle dot (U+00B7) is gone from the whole game (Martin: AI slop): " | " between items. Do not bring it back.
- Left / right on the slanted picture panels (home and the race pick, `.hp`): navSide walks them in their order, keys and pad
  alike (15 Dec 2026: they did nothing there, the frame never left the first panel).

## Karjäär and Edetabelid to the prototype (15 Dec 2026)
- Karjäär numbers: kilometres driven, races, time played, counted on this device in main.js `life` (store `life`; km and
  time in the frame loop while driving, races when the results open). Tiles: "Sinu kohad" (your five best places from
  /api/leaders, each opens its board), five challenges (circuits, drift areas, badges, viewpoints, Polt; the other
  counters stay built but hidden, `.cr-x`), a window of seven titles around your level.
- Edetabelid: the left list shows a board's name and your place only; the right pane is the group over the board's name,
  the driver ahead with "Sõida kummituse vastu" (`#lb-rival`), two filter rows (`#lb-filt`: time all / week / today, driver
  aids all / pro / medium / easy, always shown), then one plain table (place, driver, car, result) and your row under a
  dashed line. No podium on this page. The time filter is `GET /api/board?id=..&since=day|week` (worker `rankedSince`:
  each driver's best whose set_at falls in the window).
- No middle dots in UI text (Martin, 15 Dec 2026): use " | ".
## Picture panels follow the pad, the emblem page (15 Dec 2026)
- Martin: with the pad Ringrajad, Sprint and Drift did not grow. The panels (.hp, home and the race pick) also grew on
  `mouseenter`, so a mouse resting over the row took the big panel back whenever the panels moved under it. Now mouseenter does
  nothing while the keys / pad steer (`navOn`), and trackFocus makes the focused .hp the big one every frame (`el._on`). The
  Ringrajad cards' info bar ignores mouseenter the same way.
- Emblem editor: the car side drawing and the "Sama pilt on kleebisena ..." note under "Nii näevad teised" are gone (Martin);
  main.js `carPreview` removed.

## Edetabelid: variant C (Martin's pick, 15 Dec 2026)
Prototype artboard "Edetabel C: tulemuste stend" (Carnado style), picked over A (Dakar timing sheet) and B (Denshattack).
- The disciplines are full-width tabs under the top bar (`#lb-tabs.lbgt`, moved out of the list column).
- Left: the group's name, the boards with a picture (`eventPic`), the name and your place as "12." (never "#12"; the
  same number as in the table, both from the server), a hint "Number paremal on sinu koht".
- Middle: the board's name big, the time chips (all, week, today) beside it, then the table in bands: Poodium (amber),
  Top 10 (blue), Sinu ümbrus (white, when you are below 10th) or Edasi; columns place, driver with level, car, result, title.
- Right (`#lb-side`, boards only, `.lbc`): Tippsõitjad, the top three as medal cards with their car picture, then your card
  (place, result, the driver ahead) with one button: log in, race the ghost ahead, or drive the event.
- Driver aids filter left out (variant C has none). Phones: tabs scroll, the side column is hidden.

## Level, not "tase"; titles only on the career page; Karjäär v5 (15 Dec 2026)
- Martin: the UI says "Level" in Estonian too (t( 'Level' ), t( 'level' ), "Kõrgeim level", "Level %l: veel %n XP",
  "Kulleri level", "Avaneb levelil 19"...). Never "tase" in new text.
- Titles (titleOf) show only on the career page head. Not in the top bar account chip, not on the boards.
- Boards table columns: #, Sõitja, Level, Auto, Tulemus. Always rows and columns.
- Karjäär v5 (hub.js career(), the boards' variant C look): head (emblem, name, Level big, title small, one XP bar; km,
  races, play time right), then three columns: Sinu kohad (left, the boards list's rows: picture, name, place), one
  table in bands (middle: XP autod with Level | Auto | Olek, Märgiautod with Märke | Auto | Olek, Väljakutsed), cards
  right (Järgmine auto medal card, Kindlustuse riskihinnang, Polt). The podium badges row, the XP road, districts,
  titles list and the big Polt card are gone from this page.

## Mode pages in variant C, Live linn as the mockup (15 Dec 2026)
- Martin: every mode page in the boards' variant C style; Live linn like the prototype's LiveLinn artboard (the rooms and the players in them); the start place list took too much room.
- Every discipline page (Ringrajad too: no GT5 grid, no event page any more) is the same: a lower picture band (11.4rem), then the events on the left (20rem, the boards' rows: picture, name and line, your place "12." over the best), the event's board in the middle (`#ev-board` inside `#ev-detail`: kind chip, name, time chips Üldine/Nädal/Täna or, for Polt, its three boards via `o.boards`; the banded table), and on the right the map, the points, the top three cards, your card and the options above Alusta.
- `boardTableC` / `boardSideC` (main.js) draw the table and the side for both Edetabelid (openBoard) and the mode pages (loadDetailBoard). A row with a ghost (KUMMITUS tag) picks that ghost, any other row opens the full board. The table CSS for #v-modes is a copy of the #v-boards lines (menu-v4.css, "Mode pages in variant C").
- An intro without a board (Avastused' rows, jump records) gets `.nob`: the map fills the middle. `o.table( tab, side, filt )` lets a page draw its own middle (Live linn).
- Live linn: rooms on the left from GET /api/live/who `rooms` (Tallinn 1, 2 ... with n/64 and the districts of its drivers), the chosen room's signed-in drivers in the middle (#, Sõitja, Level, Auto, Asukoht = career.districtOf); a row drives you to that driver (live.join(room), game.goTo). The side card says whether others see you and copies the room's invite link (?room=rN). The start place is one button (`#in-place`, cycles "Kus olid" and PLACES), applied only on Liitu linnaga.
- Phones: the pane is a page of its own only when opened (detail-open), one column: map, board, points, cards, sticky Alusta.

## Garage grid on a phone did not scroll (19 Dec 2026)
- Martin's phone: the car grid could not be dragged up or down. ui.css still had the old one-row phone strip (`body.nrw #gcars, body.short #gcars`: `touch-action:pan-x`, `grid-auto-flow:column`) under the v4 grid, and `touch-action` is the intersection with the scrolling parent (pan-y), so no drag was allowed at all. menu-v4.css now sets `touch-action:pan-y; grid-auto-flow:row` on #gcars.
- When a list changes its scroll direction, change its `touch-action` too. A wheel or `scrollTop` test does not see this: send a real touch drag (CDP `Input.dispatchTouchEvent`).
- Checked with a static mock at 390 x 760 and 844 x 390 (swipe 0 px before, 114 px after), not on a real phone.

## Phones, both ways up (19 Dec 2026)
- Martin's phone: the career page drew its blocks over each other. Cause: `.c5-cols` kept the desktop `flex:1 1 auto; min-height:0`
  inside `#career.c5`, which on `nrw` is a column that scrolls, so the three stacked columns were squeezed into one screen.
  **In a page that scrolls on a phone nothing may shrink**: give the stacked blocks and their rows `flex:none` (the same trap as
  `#ev-list` on 14 Dec). The rules are the block "Phones, pass of 19 Dec 2026" at the end of menu-v4.css.
- `body.nrw .panel { max-height:var(--sheet) }` (menu.css) is the garage's bottom sheet; Seaded and the pause menu are whole pages
  and opt out (`max-height:none`). A new full-page `.panel` on a phone must opt out too.
- On `nrw` an opened event's page (`body.detail-open`) drops the mode's hero picture; the crumbs keep a dark band over the hero.
- `body.short` (a phone on its side, rem 12.5) is not ultrawide: the menu, pause and results take the full width there, and the
  three-column desktop screens are cut to two: Karjäär (places and cards left, the table right, one page that scrolls), Edetabelid
  (list + table, no side cards, the tabs one row that scrolls), mode pages (low hero, list + pane, the table without the car
  column), the mode picker (a grid of three that scrolls), Avaleht (three panels in a row over the four tiles).
- Checked in the built game (scripts/perf/serve.mjs, swiftshader) at 412 x 736 with touch and at 844 x 390: every section, a mode
  page of each kind, an opened event, the garage tabs, the emblem editor, Seaded, the pause menu, the results screen. Not on a
  real phone. Still open on `short`: the results screen and the pause menu were not looked at sideways.

## One loading screen: 17 pictures, 50 hints (20 Dec 2026)
- Martin: every loading screen (the first load, every spawn and trip) is one screen in the manner of Ghost Recon Wildlands: one of his 17
  Gemini pictures as a wallpaper, bottom left a hint the player turns with left / right. His picks: the game starts at once when it
  is loaded (a hint may be cut off); the picture goes by the place, otherwise a random one; hints are controls, features, humour
  and secrets (no facts about Tallinn). It replaces #travel, loading-cars.jpg and loading.webp (and the 15 Dec boot strip).
- `src/loadscreen.js` is a classic script that vite.config.js puts **inline** into index.html, so the hints work before the bundle. It
  owns #loading; main.js calls `window.loadScreen`: `show( { x, z, id, title, kind, msg } )`, `progress( 0..1, msg )`, `hide()`,
  `gate( msg )`, `key( action )` (the player's own key or pad button in a hint's `{nitro}`), `open`.
- Picture: `id` (a run's id in `PICS`, or 'polt' from Polt's shift start, `travelPic`), else the nearest place within 900 m, else random,
  never the last one twice. Files public/loading/<name>.webp (1920 x 1080) and -s.webp (960 x 540, small screens and the blurred
  sides of an ultrawide). Originals 2688 x 1512 are on Martin's computer.
- Hints: `TIPS`, 52 (23 Dec 2026: the concert and the drone added), Estonian and English side by side here (not in i18n.js). One with a key needs `m`: the touch text, or '' to leave it out
  (43 on a touch screen). They go in order across loads (localStorage `tr.tip`), turn by themselves every 9 s until the player does.
  When a mode, key or number changes, change its hint. `node scripts/loadscreen-test.mjs` (npm test) checks count, keys, wording, files.
- Input: arrow keys, D-pad left / right (read here; `pollPad` returns while the screen is open), the two buttons, a swipe. They never
  reach the game behind and do not pass the "Press any key" gate. R on the spot (`resetCar`, `quick`) shows no loading screen.
- Checked headless: the screen at 1440 x 810, 2560 x 720, 390 x 844, 844 x 390 with every hint; the real game through boot, a trip and R.
  Not checked: a real pad, a real phone, the sound gate in a browser that blocks sound.

## Võistlused: seven panels; picture corners (20 Dec 2026)
- Martin: the pick row holds Ringrajad, Sprint, Drift, Vigursõit, Hüpped, Jalgpall, Polt (`RACE_PICK`) and nothing else.
  Laitse has no page of its own (that was a misunderstanding on 19 Dec; `laitseLanding` is gone): its two tracks are cards under
  Ringrajad with their pictures t/laitse-ring, t/laitse-rx (`EV_IMG`). Avastused opens only from Karjäär's tiles,
  the benchmark only from `/?bench=1`; Kaardipatrull has no entry in the menu (marking with B / the pause menu and its boards stay,
  `patrolLanding` is kept but nothing opens it). Back from a page with no panel goes where it was opened from (`raceBack`).
- `openEvent` (Karjäär, boards, ghosts, dares) and `?polt=1` pass `race`, so they open the event's page; without it they landed
  on the panels.
- A slanted panel's picture stands upright, so it must reach past each side by height x tan(9deg) / 2: `.hp` is a size container
  and `.hp-img` uses cqh. A share of the width left black corners on narrow panels.

## The garage's car card (20 Dec 2026)
- Martin: every car needs its figures (make, model, power, kW, length, width) and two or three sentences of history; at once in view on a
  computer, on a phone for example on a page of its own. `src/car-info.js` CAR_INFO: year, engine, size, 0-100, top speed, story in both
  languages; power, torque, weight and drive come from CAR_SPECS, so they cannot drift from the game. The old TAGS / DESCS and the bars are gone.
- Computer: the figures in one row under the car's name (`#ci-fig`), the story beside the button or the lock card (`.gi-b`), the car free between
  them. Phones (`nrw`, `short`): the tab Andmed (`data-c=info`), also on a locked car. The drafts not taken: a card on the left with the car
  pushed aside, and a card over the car grid.
- **A figure nobody published is left out, not guessed** (most rally cars' 0-100 and top speed, the Roadster's size): its cell is not drawn.
  A new car needs its entry: `node scripts/car-info-test.mjs` (first in `npm test`) fails without one, and on a story over 290 characters.
- A tab of the garage panel now opens at its top (the scroll box is shared, Andmed opened where the car list had been left).

## The loading screen runs in its own process (20 Dec 2026, late morning)
- Martin: the arrows lagged badly while loading; could the hints be a small app of their own. Cause: building the city holds the page's
  thread for 0.3 .. 2.6 s at a time, so a key waited that long. Now everything on the screen (picture, hints, input, progress) is
  `src/loadframe.html`, a page in an `<iframe sandbox="allow-scripts">`: Chrome and Edge give a sandboxed frame its own process.
  **Never add allow-same-origin**, it puts the frame back on the game's thread. Other browsers (Firefox, Safari, some phones) show the
  same screen on the one thread, with the old lag.
- Measured headless with a key every 0.15 s: game thread blocked up to 2 656 ms, the hints answered in 28 ms at most (trips 19 ms).
- `src/loadscreen.js` is the game's side (picks the picture, messages). The frame has no origin: no localStorage, no fonts without
  CORS (public/_headers), absolute urls only. What the notes above say of `TIPS` and the input is in loadframe.html now;
  `loadScreen.key` is `loadScreen.names`.
- The frame has the keyboard while the screen is up. `loadScreen.press` hears a key or tap that is not for the hints (sound, the
  gate), `loadScreen.held` the keys down, which main.js hands to `keys` when the drive starts. main.js' `blur` handler must not pause
  for it (`loadScreen.open`). A new window blur / focus listener has to think of this too.
- Every screen opens on a random hint (Martin), never the last one; `tr.tip` is gone. The picture pushes in slowly (scale 1.015 to 1.1
  over 26 s with 1.2 % drift to a random side), off with prefers-reduced-motion.

## The loading pictures change and move (26 Dec 2026)
- Martin: more life on the loading screens: a subtle zoom into or out of a corner, and more than one picture. loadframe.html `picture()`: the first is still
  the one loadscreen.js picks (place, run, random), then the other 16 at random, one every 6.5 s with a 1.2 s fade. Each goes the other way than the one
  before it (into a corner, out of one; scale 1.02 .. 1.24 over 16 s, about 9 % while it is up). Replaces the 26 s push of 20 Dec.
- The next picture is fetched 2.5 s after the last came up and shown only when decoded, so a short trip loads one file. One that fails is passed over.
- Two layers of `#ls-pics img` and `#ls-backs i` (ultrawide sides). The frame tells the page which picture is up (`t: 'pic'`): the menu stands on `loadScreen.pic`.
- prefers-reduced-motion: the pictures change, nothing zooms.

## The game opens where you left off (26 Dec 2026)
- Martin: after a restart the same car in the same place, by default; the place can always be overridden (Kristiine or any other).
- src/last-spot.js: store `spot` = [ x, y, z, yaw ], written by main.js `keepSpot` every 3 s of driving, on opening the menu and when the page goes away (captured, so
  before cloudsave.js sends). In `SAVE_KEYS` (slow), so it follows the account to other devices. Kept only with three wheels down, upright, not in the water; in a
  race only on the city's own asphalt. Not in the benchmark, /?robot, ?vr.
- `goPlace( -1 )` = that place, exactly (`exact` + `yRef`, so a car park underground is found again); boot() always asks for it, a new player gets Kristiine.
- The override is the Live linn page's button Alguskoht (`livePlace`): a picked place counts once, then it is "Kus pooleli jäid" again.
- `node scripts/last-spot-test.mjs` (npm test). Checked in the headless game: a street in Mustamäe, the car park under Vabaduse väljak, under a deck near Kristiine, the override.

## A player's page (23 Dec 2026)
- Martin: another player's profile was only a list of board places; it must be a profile page and a flex: name, emblem, driving statistics.
  `src/profile-page.js` + `src/profile.css`, opened by main.js `openPlayer` from any board row. `#v-boards.lbp` hides the list and the head, so
  the page has the full width. Order: emblem / name / level / title / favourite car, the numbers, podium badges, Rekordid, Enim sõidetud autod,
  Paturegister (what was smashed, the biggest six), Kogu, then the board places in two columns (one on a phone).
- The driving numbers come from the player's save on the server: worker `profileStats` picks them **one by one**. The save also holds the plate,
  settings and more: never pass it on. They run up to two minutes behind (cloudsave.js SLOW). A player without a save has `stats: null`: those tiles and cards
  are left out, never drawn as 0.
- Checked in the built game (swiftshader, live boards, made-up statistics) at 1440 x 810 and 390 x 844, and the worker on a local D1. Not on a real phone or with a pad.

## The phone's HUD: one card per place (23 Dec 2026)
- Martin sent a picture: drift area box, song card, goal card, fuel and XP chips and the minimap all over each other. Now a touch screen
  has fixed places and each holds ONE card: `pick()` in src/phone-hud.js chooses (tested by scripts/phone-hud-test.mjs), ten times a
  second, body `data-ha` / `data-hb` / `data-hn`, and src/phone-hud.css hides the rest. A new HUD card goes into `pick()`, never at a
  place of its own. Desktop is untouched (`phoneHud` is null there).
- Card slot, most important first: achievement, run / combo / jump, street record or courier, navigator, "you are in a drift area" (6 s,
  `Game.banner` = 'zone'), song, next goal. The navigator gets a second row when something else holds the slot. On its side the
  phone keeps the mode box and the achievement in the top centre.
- One strip beside pause: level, XP bar over the fuel bar (no words; the distance and arrow to a station come when it is low).
  The street plate is under the minimap, the FPS in its corner. Gear buttons only show without the automatic box (`body.autobox`).
- `hudSlot()` on a touch screen is `phoneHud.slot()`: toasts, XP lines and prompts stand under whatever cards show and move with them.
- The digital strip has its own drawing on phones (`drawTachoPhone`). Upright it and the dial stand over the steering track, not on the car.
- Went live 26 Dec 2026 with what had come meanwhile: the insurance is a thin scale under the strip (#bkchip), the speed limit's sign stands in
  the phone's strip, the 4x4's (#ofr) and the rescue vehicles' (#resc) panels stand under the cards (`--hpan`, `PANELS`), the feed under them.
- Checked headless with overlap tests at 412 x 745, 360 x 640, 844 x 390, 667 x 375. Not on a real phone.
