---
title: The long way to sixty frames
date: 2026-12-08
order: 2
summary: The first test on an office laptop gave 16 frames a second. The pixels were innocent. Here is what was not.
cover: laagna-now
used: Six graphics levels and a governor; Frame pacing by the screen's own rhythm; GPU timer queries; Work moved into the gaps between frames
---
> Written on 25 December from the project's own log.

On 5 December the game was tried on an office laptop with graphics built into the processor. It ran at 16 frames a second. The first guess, too many pixels, was wrong: at a quarter of the size it was just as slow.

{{ui Bars {"unit":"million triangles","sets":[{"tab":"5 December","rows":[["The whole frame",2.5],["Shadows",0.9],["Picket fences",0.8],["Tree crowns, far away",0.5],["Trees nearby",0.3]]}],"note":"What the laptop was asked to draw in one frame. Yes, fences."}}}

Every picket of every garden fence was a real board, 120 triangles a metre. From across the street nobody can tell.

## Levels and a governor

So the game got graphics levels, five then and six now, and something to choose between them. The level starts from the name of the graphics chip. Then a governor watches the middle frame of every second and a half, and moves the level when it must. It learned some manners along the way: one bad second after a long trip is not a reason to go down, and a level that failed is not tried again for a week.

## Three bugs that looked like physics

**The hidden copy.** On a strong desktop card, one line of default settings made the card copy a buffer nobody read. The scene took 34 ms. With the line changed, 7.

**The frozen clock.** The timer that measures the card stopped updating after one hiccup and kept its last value for an hour. The game believed it was slow and behaved accordingly.

**All at once.** Loading was put in the gaps between frames, one task at a time. But finishing one wait released all the others in the same moment, and they ran straight into the next frame.

## Half of everything was light

On 16 December we counted draw calls and found that the pillars of light that mark places to go were about half of them. They were drawn one by one, everywhere, even behind the car. Now they are drawn in one go.

## The state today

{{ui Bars {"unit":"frames a second","sets":[{"tab":"Before 24 December","rows":[["Laptop, 10 km through the city",45.1],["Laptop, Freedom Square",25.7],["Phone, Freedom Square",44]]},{"tab":"After","rows":[["Laptop, 10 km through the city",49.4],["Laptop, Freedom Square",46.9],["Phone, Freedom Square",58.4]]}],"line":[60,"The goal, 60"]}}}

It is not finished. The laptop is ten frames short, and the rare long stops matter more than the average. Until the goal holds, the map gets no new detail that costs anything.
