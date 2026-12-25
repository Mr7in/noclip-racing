---
title: The laptop, the fence and the sixteen frames
date: 2026-12-08
order: 2
summary: We ran the game on an ordinary office laptop. 16 frames a second. We blamed the pixels, and it turned out to be the garden fences.
cover: laagna-now
used: Six graphics levels and a governor; Frame pacing by the screen's own rhythm; GPU timer queries; Work moved into the gaps between frames
why: milestone
---
> We wrote this one on 25 December, looking back through the project's own log.

On 5 December somebody opened the game on an office laptop. The kind with no graphics card worth mentioning, bought for spreadsheets. It ran at 16 frames a second. You could count them.

Too many pixels, we said, like people who know what they're talking about. So we drew it at a quarter of the size, and it was exactly as slow.

It wasn't the pixels.

{{ui Bars {"unit":"million triangles","sets":[{"tab":"5 December","rows":[["The whole frame",2.5],["Shadows",0.9],["Picket fences",0.8],["Tree crowns, far away",0.5],["Trees nearby",0.3]]}],"note":"What we asked that poor laptop to draw in one frame."}}}

Third line. Picket fences. Almost a third of everything the laptop was drawing was *garden fences*. Every picket was a real board, 120 triangles for each metre of fence, in a city with a great many gardens. From across the street you cannot possibly tell. The laptop could tell.

## Someone to keep an eye on it

After the fences we gave the game graphics levels, five then and six now, and a governor to choose between them. It guesses from the name of your graphics chip, and then it watches the middle frame of every second and a half.

It had to learn some manners. One bad second after a long trip is no reason to panic. And if a level didn't work out, don't suggest it again the next minute. It waits a week now.

## Three bugs that made us feel stupid

**The copy nobody read.** On a strong desktop card, one default setting made the card copy a buffer that nobody ever looked at. The frame took 34 ms. We changed the line. 7 ms.

**The clock that stopped.** The timer that measures the graphics card hiccuped once and then showed the same number for an hour. The game believed it was slow and behaved accordingly. We've all had days like that.

**The stampede.** Loading was neatly spread out between frames, one task at a time. Except that when one of them finished waiting, it let all the others go in the same moment, and they went straight through the next frame together.

## And then the light pillars

On 16 December we finally counted what the game was asking for, and about half of all draw calls were the pillars of light. You know, the ones that mark places to go. They were being drawn one by one, all over the city, including the ones behind you. It's one call now.

## Are we there yet?

{{ui Bars {"unit":"frames a second","sets":[{"tab":"Before 24 December","rows":[["Laptop, 10 km through the city",45.1],["Laptop, Freedom Square",25.7],["Phone, Freedom Square",44]]},{"tab":"After","rows":[["Laptop, 10 km through the city",49.4],["Laptop, Freedom Square",46.9],["Phone, Freedom Square",58.4]]}],"line":[60,"The goal, 60"]}}}

No. The laptop is ten frames short, and the rare long stops bother us more than the average does. Until it holds 60, the map gets nothing new that costs anything. The fences are watching.
