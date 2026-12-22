---
paths:
  - "src/drag.js"
  - "src/drag-core.js"
  - "scripts/drag-test.mjs"
---

# The drag race: Kiirendus in Rocca al Mare's car park (22 Dec 2026)
- Martin: a drag race over a set distance, hand shifts only, built round the ideal shift, with a board and later a live head to head; "make
  it in Rocca al Mare's car park" (the scope had the Laagna cutting, 402 m). Scope and stage 2 (live duel): project doc `claude/kiirendus-skoop.md`.
- **The strip** (`drag-core.js`): the through lane along the front, straight on the 10 cm photo, 7.5 m clear between its islands. s along it, c to
  the right; start line s 56, 201.168 m (1/8 mile), then 119 m to stop. 402 m does not fit. Player c 6.9, ghost c 3.2. `dragKeepOut`: no parked cars on it, ever.
- **The run** (modes.js `startDrag`, `dragShift`, `dragRun`, `dragDone`): from the menu only, no pillar (the city has too many). Held on the line with the
  clutch out (src/launch.js grades the revs), three ambers 0.5 s apart, green 0.5 s later. GEAR UP lets the car go; before the
  green = false start, a new try by itself. The clock starts with the green light (Martin, 23 Dec 2026), so the time holds the reaction, which the slip also shows by itself; the
  recording starts there too, and a ghost waits out its own driver's reaction. Crossings are worked out inside the frame.
  Over the line it rolls out (`brake`) and the results open when it stands. Off its lane = no time. R and Uuesti start again.
- (Martin, same night) the start confused him: the dial stood in 1 while he had to press gear up. The car now waits in neutral, the press puts it in
  first, and the panel says when the clock starts.
- **Hands off the wheel it keeps its lane** (`r.aim`): the car park falls to the right, and without steering the car ran onto an island at 140 km/h.
- **Shifts decide** (`grade`, `zone`, `shiftTime`, `SAG`, `LIMIT_CUT`): in the plain physics an automatic was 0.02..0.15 s behind perfect hands
  over 402 m and the limiter cost nothing. Now perfect 0.06 s, good as before, early / late 0.2 s and torque gone for a moment. Sloppy shifts cost most cars
  0.2..0.6 s over 201 m (Batmobile, one shift: 0.04 late). `node scripts/drag-test.mjs v` prints every car; in npm test.
- Gearbox: `game.onBox` forces manual for the run, the player's own box comes back in `stop()`. No nitro. One-gear cars (`canDrag`) are turned away.
- Board `drag.rocca2` (`drag.rocca` had times from the car's first move; times, thousandths, `fmtDrag`), recording checked like a lap's; ghost, dare link and board row work as on circuits.
- XP: `drag` 20 a run, 5 a perfect shift: a run lasts ten seconds, a lap's 75 would have been a farm.
- Lines and the light tree are in the scene only while a run is on (4 draws).
- **The lane's own height was up to 0.8 m over the lidar at s 244..256** (way 13802, a vehicle read into it): eleven ways' rows in
  scripts/levels/hand-rows.json and src/way-levels.json.
- Not checked: real GPU, phone, pad by hand, a signed-in time on the live board.
