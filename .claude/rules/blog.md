---
paths:
  - "scripts/blog/**"
  - "public/blog/**"
  - "public/privacy.html"
  - "public/terms.html"
---

# The public blog: https://tallinn.racing/blog/ (25 Dec 2026)

Martin: the repository is private, so the blog is the record of what was done: an article for every larger change, with pictures from before and after
and the technology used; a tech demo and later a portfolio. **That everything is made with AI is its first message.** English only.

## Who speaks
- "Tallinn Racing" and "we". **Never Martin's name, never noclip OÜ, anywhere public** (a company of its own is coming): privacy.html and terms.html say
  Tallinn Racing too since 25 Dec 2026. Still there: the contact address racing@noclip.ee, until a working address on tallinn.racing exists.
- The AI models may be named by role. A person is "the person driving", not a name.

## After every larger change (always, without asking; Martin chose "live at once after the safety check")
Larger = a player sees or feels it, or a number of the tests moved. Not: a single map fault, a refactor, notes. Several small ones of a day make one article.
1. **Before the change** take the picture: `URL=<preview of main> python3 scripts/blog/shots.py /tmp/before name:x,z,h,bearing,pitch,fov` (three numbers = the
   car seen from behind). Afterwards the same view on the new build. Forgotten: `git worktree add` of the old commit, build, preview, same view.
   One browser at a time (two run out of memory); the old town may need TIER=0.
2. WebP, 1280 wide, quality about 82, into `public/blog/img/` (`cwebp` or Pillow, no EXIF). Look at every picture before it goes up: it must show what the text says.
3. `scripts/blog/posts/<slug>.md`: head with title, date, summary, cover, used (`;` between), order (same day: the higher first). Marks: the comment over
   `html()` in build.mjs. The slug is the address: never change one that is live.
4. `npm run blog`, look at the page, commit posts, pictures and pages together.
5. An older article that is no longer true gets a line that says so; numbers in it stay as they were on its date.

## The history and the interactive parts (25 Dec 2026; Martin: the whole history from the start, impeccable, shadcn elements, interactive drawings)
- `scripts/blog/ui`: React + shadcn/ui (components/ui, copied from its registry) and our own parts: History (the day slider with the map that grows), Architecture,
  Firing, Horizon, Bars, Loop, Growth, Playground. Its own package.json: nothing of it reaches the game. `cd scripts/blog/ui && npm ci && npm run build`, then
  `npm run blog`; public/blog/ui.js and ui.css are in git. In an article: `{{ui Name {json}}}` on a line of its own (props: parts/<name>.tsx).
- **After every larger change add a row to `history.json`** (`events`: day, kind, one plain sentence; `days`: the day and its number of commits; `areas` when the
  map grows, `cars` without the secret ones), then build both.
- The first state is drawn into the page (dist/ssr), so an article reads without the script. shadcn's colour names are taken in ui.css: blog.css must not use `--muted` and the like.
- Chapters written later than their date say so in their first line.

## How it is written
Plain English for a curious developer. What was wrong, why, what was done, the numbers, what is still open. Every number from a rule file, a commit or a measurement;
what was not measured is said. No em dash, no middle dot, no praise of ourselves. 300..600 words.

## What never goes in (scripts/blog/guard.mjs; build.mjs writes nothing when it finds one, npm test runs it)
Names of the owner, the company, the repository; server addresses, switches in the game's address, dev pages; source file names and code; names of settings, tables,
keys; accounts, payments, mail; how results are checked, what limits hold, **any hole that is open or was just closed**; secret cars and where they are.
The guard knows words, not meaning. Read the article once as someone who wants to cheat, copy or break in: a principle is fine, a recipe is not.
Loosen a rule of the guard only with Martin's yes.

## The page itself
Static files in git, built by hand, not on deploy. No comments, form, outside script or picture; `/blog/*` in public/_headers allows our own files only.
Legal pages: a new wording there gets a new date at the top.
