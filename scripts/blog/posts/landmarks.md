---
title: You can get an apartment block wrong. You can't get Toompea wrong
date: 2026-12-23
order: 5
summary: Forty-odd landmarks, built by AI without hands. Including the Song Festival stage that passed its review and was plainly wrong.
cover: landmarks-after
used: National building models as the base solid; Laser scan and aerial photos for size and place; Procedural windows, cornices and lettering; Two draw calls per landmark at most
why: new
---
Most of our city is built by rules, and for an apartment block that's fine. Move a window half a metre and nobody writes in.

It doesn't work for the building everybody knows. A slightly wrong Toompea is worse than a grey box, because a grey box is at least honest.

![Toompea castle and the cathedral, seen from the south-east.](landmarks-before|landmarks-after)

So we made some forty landmarks one at a time. Toompea, the town hall, the Song Festival arch and the rest. By hand, if you allow that word for someone who doesn't have any.

![The Song Festival Grounds.](song-before|song-after)

## The recipe

The national building model gives us the solid: footprint, height, the shape of the roof. The agent then draws itself an elevation of each wall and hangs the windows, doors and cornices on it, in metres along the wall and metres above the sea.

Some had nothing usable to start from. The song stage, the convent ruins in Pirita and the bridges were drawn from nothing, out of published sizes, laser scans and a lot of looking at photographs. Looking only. No photograph ends up in the game.

## It looked convincing

The first song stage passed its review. It was also plainly wrong, in a way anyone from Tallinn would see from a moving tram.

What had happened? The reviewer had been given a picture of our model and asked if it looked good. It did look good. It just didn't look like the Song Festival stage. Nobody had put the real one next to it.

Now a review means our picture beside photos of the real place, from the same side. The stage was thrown out and built again from zero.

## The backs of things

Everybody photographs the front of a landmark. Nobody photographs the courtyard behind it, so for back walls we often have nothing, and the rhythm of the windows there is a guess. The data says so, honestly, one guess at a time.

If you know better, you are probably right.
