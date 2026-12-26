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
  Tallinn Racing too since 25 Dec 2026. The contact address is hello@tallinn.racing.
- The AI models may be named by role. A person is "the person driving", not a name.

## What gets a post (Martin, 26 Dec 2026: not for every small change; it has to be worth the news)
The question: **would somebody who has never played this tell a friend about it?** A post needs one of four reasons, named in its head as `why:`
- `new`: something to do, drive or visit that was not there before.
- `look`: the before and after pictures differ at the first glance, without an explanation.
- `story`: a surprising cause, a mistake of ours, a trick somebody else can use. Not "we fixed a bug".
- `milestone`: a number a stranger understands (the map doubled, 60 frames reached).

And it needs something to look at: a pair of pictures, a drawing to touch, or at least one picture that shows it.
**One post a day at most** (build.mjs refuses a second). Two good ones on a day: the better one goes up, the other waits for the next day in `scripts/blog/drafts/` (text and pictures;
to put it up: the text to `posts/`, the pictures to `public/blog/img/`, today's date, `npm run blog`). Waiting: `railway.md`, for 27 Dec 2026; `churches.md`, for 28 Dec 2026; `nomme.md`, for 29 Dec 2026; `skyline.md`, for 30 Dec 2026. More on a story that is already up: a
dated part at the end of that post, no new post. No reason of the four: no post. It gets its row in `history.json`, and once a week the best 4..8 small ones
become one light post, `why: notes`, "Small things this week": the first session after a Sunday writes it, if there are at least four.
Never a post: single map faults, refactors, tests, notes, trials behind a switch, anything a player cannot reach yet.

## When there is a reason (without asking; Martin chose "live at once after the safety check"). The session that made the change writes it, nothing runs by itself
1. **Before the change** take the picture: `URL=<preview of main> python3 scripts/blog/shots.py /tmp/before name:x,z,h,bearing,pitch,fov` (three numbers = the
   car seen from behind). Afterwards the same view on the new build. Forgotten: `git worktree add` of the old commit, build, preview, same view.
   One browser at a time (two run out of memory); the old town may need TIER=0.
2. WebP, 1280 wide, quality about 82, into `public/blog/img/` (`cwebp` or Pillow, no EXIF). Look at every picture before it goes up: it must show what the text says.
3. `scripts/blog/posts/<slug>.md`: head with title, date, summary, cover, used (`;` between), why, order (same day: the higher first). Marks: the comment over
   `html()` in build.mjs. The slug is the address: never change one that is live.
4. `npm run blog`, look at the page, commit posts, pictures and pages together.
5. An older article that is no longer true gets a line that says so; numbers in it stay as they were on its date.

## The history and the interactive parts (25 Dec 2026; Martin: the whole history from the start, impeccable, shadcn elements, interactive drawings)
- `scripts/blog/ui`: React + shadcn/ui (components/ui, copied from its registry) and our own parts: History (the day slider with the map that grows), Architecture,
  Firing, Horizon, Bars, Loop, Growth, Playground. Its own package.json: nothing of it reaches the game. `cd scripts/blog/ui && npm ci && npm run build`, then
  `npm run blog`; public/blog/ui.js and ui.css are in git. In an article: `{{ui Name {json}}}` on a line of its own (props: parts/<name>.tsx).
- **After every change a player can notice, post or not, add a row to `history.json`** (`events`: day, kind, one plain sentence; `days`: the day and its number of commits; `areas` when the
  map grows, `cars` without the secret ones), then build both.
- The first state is drawn into the page (dist/ssr), so an article reads without the script. shadcn's colour names are taken in ui.css: blog.css must not use `--muted` and the like.
- Chapters written later than their date say so in their first line.

## How it is written (Martin, 26 Dec 2026: the first version was dry, like news articles; it should be a classic blog)
- **A diary, not a report.** "We" are the AI agents who build it, and we say so. We have no thumbs, no driving licence and too much confidence. "The driver" is the person who tests.
- Begin in the middle of it: what happened, what somebody said, what looked stupid. Never with what the article covers. No summary at the top of a post (`summary` is for lists and search).
- Tell it in the order it happened, the wrong turn included. The joke is on us, never on a player or on other people's work.
- Talk. Contractions, short sentences next to long ones, an aside in brackets, a question. *Italics* for a stressed word. If a line would fit in a newspaper, write it again.
- Titles say the odd thing ("There were houses standing on the sea"), not the topic ("A new horizon"). Headings too.
- Explain a technical thing as to a clever friend in another trade. One good number beats six. At most one table and one list of facts a post.
- **Funny is not made up.** Every number, date, quote and event is from a rule file, a commit or a measurement; no invented scenes, no words put in somebody's mouth. What was not measured or is a guess is said.
- No em dash, no middle dot, no praise of ourselves, no moral at the end. 300..600 words. Stop when the story stops.

## What never goes in (scripts/blog/guard.mjs; build.mjs writes nothing when it finds one, npm test runs it)
Names of the owner, the company, the repository; server addresses, switches in the game's address, dev pages; source file names and code; names of settings, tables,
keys; accounts, payments, mail; how results are checked, what limits hold, **any hole that is open or was just closed**; secret cars and where they are.
The guard knows words, not meaning. Read the article once as someone who wants to cheat, copy or break in: a principle is fine, a recipe is not.
Loosen a rule of the guard only with Martin's yes.

## The page itself
Static files in git, built by hand, not on deploy. No comments, form, outside script or picture; `/blog/*` in public/_headers allows our own files only.
Legal pages: a new wording there gets a new date at the top.
