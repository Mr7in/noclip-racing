---
paths:
  - "worker/**"
  - "migrations/**"
  - "src/account.js"
  - "src/telemetry.js"
  - "src/cloudsave.js"
  - "src/boot.js"
  - "scripts/cloudsave-test.mjs"
  - "src/live.js"
  - "wrangler.jsonc"
---

# Accounts, analytics, worker

## Analytics (Dec 2026)
- Cloudflare Web Analytics: the beacon is in index.html (site token c315...e731b339, manual install, EU visitors included).
- Game events: src/telemetry.js queues anonymous events (random player id in localStorage, no personal data) and sends them in
  batches every 3 minutes and when the tab is hidden to POST /api/ev, which writes them to Workers Analytics Engine
  (dataset `tallinn_racing_events`, binding EV). Blobs: event, a, b, country, city, device, input, lang, session; doubles: n, v.
- Events: start, first (the first drive's wait, performance.md "The menu first, the city later"), daily (settings snapshot once a day), car, paint, set, drive, mode, finish, record, song (track, end/skip,
  seconds played), fps (one a minute while driving: avg FPS, % of frames over 33 ms), input, error, end (session secs, drive secs).
  Also fpsx (the minute's frame JS by stage), stall (a frame over 1.5 s), dip + dipx (five slow seconds: where, what was loaded;
  at most six pairs a session), see performance.md.
- Keep events few: free plan is 100 000 data points and 100 000 Worker requests a day. Never send an event per frame or per second.
- `?notrack` in the URL and localhost send nothing.

## Accounts: Google sign-in and the sign-in form (5 Dec 2026, night)
- Martin (supersedes "no Google sign-in" of Nov): players can sign in with Google and then pick their own user name; the sign-in
  form shows no user name field (email + password only), the field appears for "Loo konto" and for a new Google account.
- Flow, no client secret anywhere: src/account.js `googleStart` sends the player to Google (response_type=id_token, a random
  nonce kept in sessionStorage); Google returns to `<origin>/#id_token=...`; `fromLink` posts it to POST /api/google, the worker
  checks the token against Google's public keys (signature, issuer, audience = GOOGLE_CLIENT_ID, expiry, nonce, verified email).
  Known Google id: signed in. Same email as a confirmed account: joined to it. New: the answer is `{ need: 'username', suggest }`,
  the account page shows the name form (`setAcMode( 'name' )`) and the same token is posted again with `username`.
  An unconfirmed password account with that email is replaced. A Google account has pass = 'google' (no password login until
  the owner sets one through "Unustasid salasõna?").
- Switch: wrangler var `GOOGLE_CLIENT_ID` (public). Empty = GET /api/config says so and the button is not drawn. The OAuth client
  (Google Cloud, type Web application) needs the redirect URIs `https://tallinn.racing/` and `https://www.tallinn.racing/`
  (with the slash) and the same two origins without it.
- Migration 0006 adds `users.google`. The form's three faces are `data-m` on the rows of #ac-out (in / up / name).

## Site hygiene: HTTPS, headers, cache, fonts (13 Dec 2026)
- After a vibecleared.com scan. Zone: Always Use HTTPS on, minimum TLS 1.2 (HSTS left off).
- `public/_headers` (Workers static assets read it from dist): nosniff, X-Frame-Options SAMEORIGIN, `frame-ancestors 'self'`,
  Referrer-Policy on every static file; `/assets/*` and `/fonts/*.woff2` immutable for a year (hashed or never edited);
  `/music/*.mp3` 30 days. Everything else in public/ keeps its name across deploys, so it stays on revalidate: give a file a
  long cache only if its name changes with its content. No full Content-Security-Policy (R2, Google sign-in, the beacon).
- Fonts are self-hosted: public/fonts (Barlow, Barlow Condensed, Michroma; latin + latin-ext woff2 from Fontsource) and
  /fonts/fonts.css, linked from index.html and map/dev (with `vite-ignore`), privacy.html and terms.html. No Google Fonts.
- public/sitemap.xml and public/robots.txt (Cloudflare adds its managed block in front). One `<h1>` per page: the brand; the
  loading, travel and results titles are `<h2>`.
- First load: the four badge cars joined `LAZY_CARS` (src/car.js), 9.6 MB less at the start.

## Paid unlock: the full garage (13 Dec 2026)
- Martin: one payment of 1,99 € (VAT included) opens every car at once for the account; who does not pay unlocks by playing as
  before. Secret cars (the Batmobile) are not part of it. Licences of the car models are Martin's to sort out.
- Stripe, own account "Tallinn Racing" (acct_1UnFgiKDkEcwa3ZY, under the noclip OÜ organization; every product gets its own
  Stripe account so buyers see Tallinn Racing, never Milda or noclip), live since 16 Dec 2026: product prod_VoteWZqrySZDYR,
  price price_1UnFrGKDkEcwa3ZYgp1enaXe, Payment Link plink_1UnFrKKDkEcwa3ZY4SYfF8oS (Managed Payments off, no Stripe Tax,
  returns to `/?paid=1`), webhook we_1UnFraKDkEcwa3ZYwAW76CbV -> POST /api/stripe/hook (checkout.session.completed,
  async_payment_succeeded). The 13 Dec link plink_1UmJBPK17JmrX2T0vusK1iOy on the Milda account is switched off.
- No Stripe API key in the worker. POST /api/pay (signed in) answers the link with `client_reference_id` = the user id;
  the hook checks Stripe's signature (secret `STRIPE_WEBHOOK_SECRET`), takes only paid sessions of this very link (the
  account sells other things), and writes table `purchases` (made on first use, migrations/0012). GET /api/me carries `paid`,
  GET /api/config carries `pay` (the price text, '' = off). Vars `STRIPE_PAY_LINK`, `STRIPE_PAY_LINK_ID`; any of the three
  missing and the offer is not drawn.
- Game: `account.paid` (kept with the session), `carOpen` in main.js, the button `#gl-pay` in the garage's "Lukus" panel,
  `paidSeen()` marks every car as already announced (no flood of new-car notices). Not signed in: the button leads to the
  account page. A new price: make a new Price and Payment Link in Stripe, change the two vars and `PAY_PRICE`.
- Refunds are done by hand in Stripe; the purchase row is then deleted by hand (no refund webhook). A paid session with no
  known player is logged (`stripe: paid session without a known player`).
- Tested locally (wrangler dev): signature good / bad / old, other link, unpaid, unknown user, replay. Not yet: a real payment.

## Discipline standings: GET /api/group (14 Dec 2026)
- `?ids=a,b,c` (up to 200 board ids): the overall points (25, 18, 15 ... for each top ten place) counted over only those boards,
  ranked; `{ n, rows (top 20), me }`. The game sends a discipline's boards (main.js `disciplineBoards`) for its mode page.
  The ids go to SQLite as one JSON array (`json_each`), not as bound parameters (D1 allows 100).

## Live city: other drivers in Tallinn (multiplayer stage 2, 14 Dec 2026)
- Plan and Martin's decisions: project doc `claude/multiplayer-skoop.md`. Only signed-in players are seen (a guest sees the
  others and is unseen), no collisions, no chat; every live car is see-through during the player's own timed run and within 6 m.
- Martin (14 Dec 2026): **64 players a room** (`CAP` in worker/live.js). New players go to the fullest room with space (a living
  city, and fewer rooms cost less: a busy room bills Durable Object time all the time it is awake).
- worker/live.js: `LiveLobby` (one object, 'lobby': rooms, the day's usage, the limit guard) and `LiveRoom` (one object per
  room 'r1', 'r2' ..., WebSockets on the hibernation API, no timers, SQLite-backed as the free plan needs). GET /api/live is the
  WebSocket (the lobby picks the room, a friend's `?room=r3` is honoured when it has space; 40 connects / 10 min per IP), GET
  /api/live/count the menu's number (edge cache 20 s). The room does no physics: it passes each state on to players within
  800 m and every 5 s sends the sender the dots of everyone in the room. Checks: 24-byte states only, a jump over 130 m/s + 30 m
  is ignored unless the teleport flag is set, more than 90 messages in 10 s closes the socket (1008), a player silent 90 s is
  dropped, the same account in a second tab drops the first (4003). Message layout: the header of worker/live.js.
- Limit guard: rooms report usage to the lobby every 2000 messages or 5 min and on every join and leave (DO requests: an incoming
  WebSocket message counts 1/20; GB-s: awake time x 128 MB). Over 80 % of the day's budget the room says level 1 (clients send 2
  instead of 4 Hz), over 95 % level 2: everyone gets `bye` and 4002, /api/live answers 503 `live_paused` until 00:00 UTC. Budgets
  are wrangler vars `LIVE_REQ_DAY` (1 000 000) and `LIVE_GBS_DAY` (40 000): Martin has Workers Paid (1M requests and 400k GB-s a
  month included), these caps keep the worst month at roughly 15 $ on top. The free plan's own limits would be 100 000 / 13 000.
- (Sending and drawing below are of before 26 Dec 2026, see "Live city: in step".) src/live.js `Live`: sends 4 Hz with anyone within 1 km (2 Hz at level 1), else every 5 s, by the clock not by frames; draws
  others ~300 ms in the past (one send interval x 1.15 + 60 ms), Catmull-Rom between states, slerp of yaw/pitch/roll, half a
  second of run-on past the newest state. Full model (buildCar, wheels turn and steer, brake / reverse lamps, nitro flame) for the
  6 nearest within 150 m (3 on phones), a light copy (LOD_CARS' buildStill, else a box in the paint) to 800 m, past that a dot.
  One full model is built per frame, two kept per car|paint for reuse. Name labels are HTML (#live-tags), over the car between 9 and
  150 m: a canvas sprite with depthTest off did not show in this renderer (the ghost's tag in modes.js is built the same way: check it).
- Maps: minimap dots are DOM (`.mm-live`, moved every frame like the mission arrow), the big map draws `big.live` with names
  when zoomed in. Home screen: `#hub-online` "23 sõitjat linnas", every 30 s in the menu. Settings > Graafika: "Teised sõitjad
  linnas" Näha / Peidus (store `live`; Peidus closes the socket). A hidden tab closes the socket; sign-in or out reconnects.
- After a failed connect the client asks /api/live/count first (cached), so a paused city is not knocked on by every player;
  back-off 3 s .. 5 min. Telemetry: one `live` event per session (room, seen / guest, head count).
- Tested: worker with wrangler dev and node WebSocket clients (join, guest unseen, 800 m filter, jump check, car change, flood,
  second tab, pause at a tiny budget, 503); the game in software Chrome with two signed-in pages (each sees the other's car 22 m
  ahead with its label, see-through in a run, minimap and big-map dots). Not yet: real phones, a pad, real network jitter.
- 15 Dec 2026, "Live linn does not show the other drivers": the server and the drawing work (checked: a guest socket on production gets the signed-in player in `w`, injected states draw full models and labels). What was missing is finding them: past 800 m a driver is only a minimap dot, and the dot was hidden once off the minimap. Now a far driver sits on the minimap's edge (`.mm-live.far`), and the Live linn page lists each room's drivers with a "drive to them" row. GET /api/live/who also returns `rooms: [{ id, n (head count, guests too), cap, players }]`; LiveRoom.roster() returns `{ n, players }`. `live.join( room )` picks the room for the next connect.
- Not done (stage 3): engine sound of the two nearest, tyre smoke and marks of live cars, teleport to a friend, the friend link UI.

## Player emblems (14 Dec 2026)
- Table `emblems` (user_id, code, updated_at; migrations/0014_emblems.sql, also made on first use by `emblemTable`).
  GET /api/emblems?u=name1,name2 (public, up to 60 names, cached 30 s) -> { emblems: { username: code } }, players without one
  left out. GET /api/emblem (signed in) -> { code }, POST /api/emblem { code } ('' deletes; 120 an hour). The code format is
  checked by `emblemOk` (src/emblem.js has the same: 24 layers, shape < 12, x y 0..256, size 10..250, turn < 360, rrggbb, 0/1).

## Who is in the city, user names (15 Dec 2026)
- GET /api/live/who: the lobby's live rooms (`roomNames`), each room's `roster()` (signed-in players with a position: u, car, lv,
  x, z rounded), at most 20 rooms / 300 players, edge cache 15 s. The menu asks it with the count every 30 s (liveCount).
- POST /api/username { username } (signed in): once a week (`RENAME_WAIT`), table renames (user_id, at, old; migrations/0015,
  also made on first use by `renameAt`). 429 { code: 'rename_wait', until }, 409 username_taken, 400 rename_same. GET /api/me
  carries `renameAt`. Settings > Konto: "Uus kasutajanimi" + "Vaheta kasutajanime"; the live socket reconnects with the new name.
  Boards, ghosts, emblems and the live city read names through users, so nothing else changes. Tested on wrangler dev --local.

## Benchmark: the board of devices (15 Dec 2026)
- Table `bench` (migrations/0016_bench.sql, also made on first use by `benchTable`): one row per pid (the browser's anonymous
  id of telemetry.js), level and `BENCH_VER`, the device's best run; `user_id` when the sender was signed in (the name on the row).
- POST /api/bench { pid, tier, ver, avg, low, w, h, gpu, dev, p99, js, gpums, calls, tris, stalls, hz, car } -> { ok, pts, best,
  rank, n }: 30 an hour per IP, the points are counted in the worker (`benchPoints`, the same sum as src/bench.js), the row
  changes only when the points beat the old ones. GET /api/bench?tier=0..4[&dev=desktop|phone|tablet][&pid=] -> { rows (top 50:
  rank, username, dev, gpu, w, h, avg, low, pts, mine), n, me }.
- Both routes are for ROBOT_USERS only (`robotUser`; Martin, 15 Dec 2026: the benchmark is his own tool for now).
- The frame rates are taken on trust: a toy board, nothing is won. Tested on wrangler dev --local (good, worse run, low over
  avg, bad pid, half level, the dev filter, `mine` by pid).

## ROBOT_USERS follows the account's name (15 Dec 2026, night)
- Martin's account is now `MR7IN` (it was `--MR7IN--`; a player may change the name once a week). ROBOT_USERS in wrangler.jsonc
  still held the old name, so everything behind `robotUser` answered 403 for him: the benchmark, /?robot, the /map/dev/ list.
  When he says a dev-only thing is missing, check `select username from users` against ROBOT_USERS first.

## "Your time was beaten" mails (17 Dec 2026)
- Martin: when someone goes past the player in **first place** on a leaderboard, that player gets a mail ("tule pane paremaks").
  Every time board (circuits, sprints, street records, the daily drive) and every best-value score board (jumps, drift, speed,
  Polt). Not the Boonusklass week and district boards (`SET_BOARD`, they go down too), not Kaardipatrull, not /api/sync
  (old records brought in at sign-in).
- worker `firstOnTimes` / `firstOnScores` read the leader before the write; `beatenMail` sends `beaten` (streets),
  `beaten_time` or `beaten_score` (email.js). Only a confirmed address (a Google account's is its Gmail). Limits: one mail per
  holder per board a day (`beaten:<user>:<board>`) and three a day in all (`beaten:<user>`).
- The board's name and the shown value come from the game (account.js `lbl`, main.js `account.label = boardInfo`, in the
  sender's language), checked by `cleanLabel` (60 chars, no < > or control characters), else the board id.
- The button opens `/?ghost=<board>~<new leader>` when a ghost was kept, else the game.
- Table `mailprefs` (migrations/0017_mail.sql, also made on first use by `mailTable`): `beaten` on/off, `key` of the
  unsubscribe link, `lang` (the language the player's game last sent a record in, `keepLang`).
- Off switch: footer link and List-Unsubscribe + List-Unsubscribe-Post headers -> `/api/unsub?u=<id>&k=<key>`. GET shows the
  state and a button (a link scanner changes nothing); POST without `on` (Gmail's one-click) turns mails off, `on=1` back on.
- The privacy page (/privacy) names these mails; keep it in step if what is sent changes.

## Football board (19 Dec 2026)
- `fb.<id>` is a score board (SCORE_BOARDS 1..120, isScoreBoard): goals in two minutes, `fb.alecoq` so far (places/football.md).
- Stage 3 (same day): the live room keeps a car football match and passes the ball on (worker/live.js `M`, `fb`, `ball`); board `fb.goals` (1..100000). See places/football.md.

## The account's save: settings, garage and progress on every device (19 Dec 2026)
- Martin, 19 Dec 2026: "save to the account, not the device: sign in on the phone or another PC with the same account and the
  progress, the settings, the cars' tuning, everything comes along". Until then the account held XP, finds, records, the
  emblem and (prefs) the driving model, aids and button map; paint, rims, wheels, sound and camera settings, the courier,
  Polt, the daily run, drift zones, jumps and the rest lived in one browser.
- **src/cloudsave.js** keeps a list of the game's own localStorage keys (`SAVE_KEYS`, plus every `plate.<car>`) on the account,
  each as the text the game stored and the time it last changed. Table `saves` (migrations/0019_saves.sql, also made on first
  use): one JSON object per account, { key: [ ms, text ] }. `GET /api/save` gives it (with `reset`), `POST /api/save { set }`
  merges key by key on the server, the newer stamp wins (never later than the server's now), so two devices never undo each
  other's other keys. Limits: 150 keys a call, 12 000 characters a value, 200 000 in all, 300 calls an hour.
- **Nothing else in the game changed.** The page's entry is src/boot.js: it fetches the save and writes it into the storage
  BEFORE main.js is imported (at most 1.5 s; a guest starts at once), so every module reads its keys as it always did.
  After that cloudsave.js looks at the storage every 5 s and sends what changed (8 s apart; the keys that change all the time
  while driving, `SLOW`, every two minutes; everything when the page is put away or the player signs out).
- **A new key that should follow the player goes into `SAVE_KEYS`.** Not there on purpose: what the account already merges its
  own way (xp, tokens2, views3, fuel1, wash1, charge1, food1, photo1, secret1, best.*, ghost.*, emblem, model / aid / ctl)
  and what belongs to the device (gfx*, fps*, bench*, wheel, mpMax, home).
- Whose stamps: `saveU` is the account the device's stamps belong to. Signing in to another account, or for the first time,
  the account wins every key it has and only what it lacks goes up (a guest's first minutes must not replace an account's
  garage); what is replaced that first time is kept once in `saveBak`. An account with no save is seeded by the first device
  that loads the game after this went live.
- Signing in while playing (main.js syncRecords, after the XP so the level's cars and parts are open): `cloudCheck()` says how
  many keys the account would change; in the menu it applies them and reloads the page, in a drive it only says so (the game
  holds the old values in memory and would write them back as news).
- A progress reset by hand (table resets): GET /api/save empties the save when the reset is newer than it, and the client
  moves nothing until main.js checkReset has wiped the device.
- Local test: `npx wrangler d1 migrations apply tallinn-racing --local`, a user and a session token put into the local D1 by
  hand, `npx wrangler dev --local --port 8787`, then `node scripts/cloudsave-test.mjs` (two devices in Node: 12 checks). The
  whole game against it: vite with a proxy for /api (vite.proxy.config.mjs, not in git: `changeOrigin` and the Origin header
  set to http://localhost:8787, the worker answers its own origin only). Done so on 19 Dec: a wheel, camber and a colour
  picked in one browser were on the car in a fresh browser with the same session.
- Not checked: the reload after an interactive sign-in in a real browser, a real phone, Google sign-in, production D1.

## The first language follows the country (20 Dec 2026)
- Martin: Estonian by default from an Estonian IP, English from every other country. worker/index.js `page` serves `/`, `/privacy`
  and `/terms` (wrangler.jsonc `run_worker_first`) and writes `data-geo="et|en"` on `<html>` from `request.cf.country`; src/i18n.js,
  src/loadscreen.js and the two pages read it at once, so no wrong language flashes. Nothing is stored.
- Order: `?lang=` (kept), the player's own choice (`tsoit2.lang`, also from the account's save), `data-geo`, the browser's language
  (only where the country is unknown: localhost).
- The ETag ends in `-et` / `-en` and the page is `private`: a 304 must not bring back the other country's page.
- polt.fyi's buttons send `?lang=` only when the visitor chose a language there.
- Link preview (20 Dec 2026): `public/og.jpg` has no sentence in it, so one picture serves both languages; `META_EN` in worker/index.js
  turns the description tags of `/` to English by `?lang=`, then the country (Facebook and the like fetch from the US, so they get
  English). Pictures are drawn by scripts/og/build.mjs; raise `?v=` in index.html after a change.

## Live city: stale cars, catching up, name tags (21 Dec 2026)
- Martin, testing with two players: about 70 % fine, but a driver long gone still stood at an old place, and the cars jerked.
  Causes in src/live.js: a car whose states stopped (the room relays only within 800 m) stood up to 20 s; the clock offset crept up
  only 4 ms a packet; the send-interval average fell slowly from 5 s to 250 ms, and the drawing delay jumped with it.
- Now: a car goes once no state came for 2.5 send intervals (2..20 s), or after 1 s quiet when a map dot newer than its last state
  puts it 60 m from where it is drawn; its buffer resets for a clean start. The offset follows by up to 20 ms a packet, the
  interval falls at once, the delay (`r.del`) moves at most 25 % off real time, run-on past the newest state eases out over 0.8 s.
  A state from anyone sets `near` and sends at once, so a player sending every 5 s speeds up as soon as someone reaches them.
- Name tags show the name and the car's class letter only (`piBadge( car, pi, true )`, `.pi.solo`), no index number.
- Not tested on real phones or a real network yet: checked by build and reading.

## Live city: in step (26 Dec 2026)
- Martin, two screens side by side: the players are not in sync at all; it should feel like driving together while talking on voice.
  Three causes, all measured: (1) both Durable Objects lived in **Chicago** (ORD; an object stays where its first request came from),
  so every state crossed the Atlantic twice; (2) 4 states a second; (3) the others were drawn 0.35 s in the past on purpose
  (interpolation). Each player saw himself in front: 15.5 m at 120 km/h in the simulation.
- **Where the objects live**: `lobbyOf` / `roomOf` (worker/live.js) with new object names `eu-lobby`, `eu-r1` ... and `locationHint: 'eeur'`.
  Never call `get()` on LOBBY or ROOM another way. The players' room names stay r1, r2. Check: GraphQL
  `durableObjectsInvocationsAdaptiveGroups` by `coloCode`.
- **src/live-net.js** (no DOM, tested in Node): `RoomClock` (ping / pong with the room, shortest round trip wins, slides at most 2 %),
  `Remote` (the newest state run on by its age with velocity, acceleration and yaw rate; the miss eased out by a critically damped
  spring; full for 0.3 s, then easing to a stand), `sendHz` (20 a second within 300 m, 10 over 16 cars, 6 over 40, 5 within 1 km, 0.2
  alone, 2 standing, at most 8 at guard level 1).
- States are 34 / 36 bytes with velocity and the room's time (head of worker/live.js). A client says `v: 2` in its hi; older tabs get and
  send the old packet. Players over 300 m away get every fourth state of a fast sender. Flood limit 300 in 10 s, 420 in a match.
- A car is see-through only where it sits inside ours (`inside`), no longer everywhere within 6 m: side by side stays solid.
- Cost: 20 a second is 1 billed request a second per player with company; `LIVE_REQ_DAY` 1M is about 270 such player hours a day.
- Telemetry `live` / `net`: once a session, the age of a state on arrival (b) and the round trip (n).
- Checks: `node scripts/live-net-test.mjs`; two signed-in clients in Chrome on wrangler dev: 3 cm off in the median. Not checked: two people on
  real phones, 64 real players in one place.
- Not done: engine sound and smoke of the others, a friend link, collisions, WebRTC (would only save the way through the room).

## The performance floor as a public number: GET /api/perf/floor (22 Dec 2026)
- The map constitution (`.claude/rules/map-constitution.md`) freezes new map detail until the benchmark's p99 frame is at most
  16.7 ms on three devices. `GET /api/perf/floor` reads the newest `bench_run` row of each (laptop UHD on tier 0, phone on tier 2,
  desktop RTX on tier 4; matched by `dev`, `tier` and the GPU's name) and answers `{ limit, ok, devices }`. Public, no player data.
- A device with no run of the current `BENCH_VER` on its level is `missing` and counts as not passed. The benchmark itself is
  still Martin's own tool (ROBOT_USERS), so only his devices can write the rows it reads.
