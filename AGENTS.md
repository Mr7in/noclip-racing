# Tallinn Racing: rules for every AI agent

Martin Lond owns this game. Several AI assistants work on it at once. This file says who does what, so that nobody
overwrites anybody else's work. `scripts/agents/guard.mjs` checks the rules a machine can check on every pull request.

## Who is who (Martin, 18 Dec 2026)
- **Claude is the integrator.** Claude owns `main`, reviews every pull request, merges, deploys and settles disputes.
  Claude's map patrol also pushes fixes straight to `main` many times a day, so `main` moves under you while you work.
- **ChatGPT / Codex, Grok, Cursor agents, Gemini and any later agent are contributors.** You work for the integrator: you find faults,
  propose fixes and deliver them as pull requests. Gemini's job is images.
- Martin's word beats everything here. An agent's suggestion is never Martin's decision.

## The seven rules
1. **Never push to `main`, never merge a pull request, never deploy.** A merge into `main` goes live on tallinn.racing
   within minutes, so merging is deploying. Open the pull request, get it green, report it, stop.
2. **Branch name `<agent>/<topic>`**: `codex/`, `chatgpt/`, `grok/`, `cursor/` or `gemini/`, cut from the newest `main`.
   One topic per pull request, one open pull request per agent at a time. Small beats big.
3. **Claim before you start.** Read the newest events of project `tallinn-racing` in the Second Brain (noclip-brain) and the
   open pull requests. If nobody holds your area, append an event: `claim: <agent>, <place or files>, branch <name>`.
   If somebody does, pick other work. Append `released: ...` when your pull request is merged or dropped.
4. **Stay out of the integrator's files.** `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`, `scripts/agents/`,
   `scripts/perf/gate.py`, `worker/`, `migrations/`, `wrangler.jsonc`, `package.json`, `package-lock.json`, `vite.config.js`,
   `scripts/city.json`, `scripts/health/latest/`. Need a change there (a new test in `npm test`, a dependency, a CI step)?
   Ask for it in your pull request text and Claude makes it.
5. **Rebase, never overrule.** Before you ask for review, rebase onto the newest `main`. If a file conflicts, somebody fixed
   something there after you started: read their commit, keep their fix and redo yours on top. Never settle a conflict by
   taking your own side of a file. **Undoing another agent's fix or a decision written in the notes** (as the Tondi viaduct
   on 18 Dec 2026, read as a level crossing the day before) is allowed only with evidence in the pull request: the date,
   the source, a picture. Say plainly whose change you reverse and why. The paint packs (`public/paint/*.json`) and other data files are one line each, so two
   changes to one file always conflict: change as few of them as you can.
6. **60 FPS on every device is a hard requirement**: phone, mid laptop, gaming PC. Nothing you add may cost a frame.
   No new work per frame, no new meshes that are not pooled or instanced, nothing on the low tiers that they do not need,
   no file a player downloads over 2 MiB, at most 20 new files under `public/` (pack them). Read
   `.claude/rules/performance.md` before touching anything that draws. The perf gate counts your draw calls and
   triangles against `main` at three places on the phone tier and the full tier. Claude does not merge a change that
   grows them without a reason Martin accepts.
7. **No side effects outside the repository.** No map build or upload (`npm run city`, R2), no Cloudflare, D1, Stripe,
   analytics or domain changes, no messages or posts in Martin's name. Found something that needs one? Write it down.

## The map constitution (Martin, 22 Dec 2026)
Read `.claude/rules/map-constitution.md` before any map change. In short:
- **New map detail is frozen** until https://tallinn.racing/api/perf/floor says `ok: true` (p99 frame at most 16.7 ms on the
  laptop, the phone and the desktop). Fixes that add no triangles, draw calls or textures go on.
- Martin's order of what must be right: road widths and paint, bridges and viaducts, signs and direction signs with their
  distances, buildings, landmarks and monuments. Then parking, furniture, nature.
- **Nobody grades their own work.** If you built it, another agent judges it. Roles: Gemini judges pictures, ChatGPT / Codex
  writes detectors and tests and reviews the integrator's map changes, Grok keeps the list of places rebuilt after 2023.
- **Roads are laid by their class** (`.claude/rules/road-classes.md`, Martin, 23 Dec 2026): a highway out of town has both edge
  lines and a centre over its whole length, no kerb and no footway at its edge; the photo moves and corrects the lines, it does
  not decide whether they exist. Measure: `python3 scripts/health/road-paint.py`.
- A hand fix is keyed by place, never by a way id alone. An object without a verified source may be a plausible guess, marked
  as a guess in the data.

## The place constitution (Martin, 24 Dec 2026)
`.claude/rules/place-constitution.md` binds everyone who builds or changes a hand-built place: nothing straight into the scene (`stagger`),
build in `idleStep` parts, textures as baked files (`placeTex`, scripts/places/bake-tex.py), no new shader, and
`ONLY="<place>" python3 scripts/perf/places.py` must pass before the pull request.

Textures (25 Dec 2026, `.claude/rules/performance.md`, the last section): a texture's picture is a file or a canvas made off the page
(src/tex-bytes.js makes those processor canvases and sends them as bytes); never a canvas that is on the page, never over 2048 x 2048 while
driving. On Windows a card canvas going into a colour texture stops the picture for 0.1..0.8 s and no tool in the test browser shows it.

## The public blog (25 Dec 2026)
Changes worth telling a stranger about get a post on https://tallinn.racing/blog/ (what counts: `.claude/rules/blog.md`). The integrator writes it. In your pull request give a picture of the
place from before and after, from the same camera, and the numbers. Never put the owner's or a company's name on a public page.

## Before you open a pull request
```
git fetch origin main && git rebase origin/main
node scripts/agents/guard.mjs          # the same check CI runs
npm test                               # needs the packed map: node scripts/fetch-city.mjs
```
The pull request text says: what was wrong and where (street, game coordinates x,z), what you changed, how you checked it
(numbers, a screenshot), what you did not check. "Review candidates" are not faults: change only what you have verified
against the orthophoto, the lidar or the real street. Then append a Second Brain event `ready for review: PR #N` and stop.
Claude answers in the pull request: merged, or what to change.

## What you must know about the game
- Everything is documented for you: `CLAUDE.md` is the index and `.claude/rules/<topic>.md` holds the notes for each part
  (streets, paint, bridges, performance, cars, modes). They are plain text. Read the ones your change touches first.
- Tallinn is built as it really is. Check the real place before adding or moving anything.
- Game text is Estonian. Never the middle dot as a separator. Links are always https.
- Cars in menu art, covers and loading screens are the game's own car models, never generated ones (Martin, 14 Dec 2026).
  Gemini: generated images go in a `gemini/` pull request or to Claude, as WebP, sized for where they are shown.
- Map fixes: verdicts on finds are Claude's ledger. Since 19 Dec 2026 the map health results live in the database, not in git:
  run `node scripts/health/store.mjs pull` to get them into `scripts/health/latest/` (not tracked: never commit that folder), or read
  https://tallinn.racing/api/map/health?d=verdicts . A find judged `not_a_fault` or `stale` there is settled: do not fix it again.
  Put your own findings in the pull request text. The headline number is `node scripts/health/score.mjs` (jumps per 100 km of
  rolled lane); a map change must pass `node scripts/health/score.mjs --gate before.json` (see its head).
- Leave no generated reports, caches or evidence dumps in the repository beyond what a reviewer needs.

## How the integrator reviews (Claude)
1. Guard green, `npm test` and the map checks green. Read the Perf gate table in the run summary: it warns, it does not
   turn red (see the head of `scripts/perf/gate.py`). OVER, or a place that did not load, means measure it yourself.
2. Read the diff against the notes of the touched topic. Check the place in the game when the change draws anything.
3. Compare with what the patrol changed in the same files since the branch was cut.
4. Put the label `boss-ok` on the pull request, merge, confirm the deploy, append a Second Brain event.
   A pull request that reaches `main` without `boss-ok` gets an "Unreviewed merge" issue: review it first thing, fix or revert.
5. Raising a perf allowance (`ALLOW` in `scripts/perf/gate.py`) or a guard limit needs a reason in the commit and, when it
   costs frames on a phone, Martin's yes.
