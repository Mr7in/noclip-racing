---
title: The traffic lights were lying
date: 2026-12-25
order: 8
summary: The game put a pole on every corner and hoped for the best. Then we looked at a photo of Kristiine junction.
cover: signals-after
used: Aerial photos at 10 cm a pixel; Mapillary street photos; One mesh and one material per junction; A shader driven by the clock
why: look
---
Until today, this is how the game placed traffic lights: the map says there are lights at this junction, so put a pole on each corner. Done. Next.

Then you look at a photo of the real Kristiine junction. There are portals across the road, arrows for every lane, masts standing on islands. It looks nothing like four poles on four corners. If you drive there every day, you noticed in about one second.

![Kristiine junction from the driver's seat. Before: poles guessed from the map. After: the masts and boards that stand there.](signals-before|signals-after)

![The same junction from the other side.](signals2-before|signals2-after)

## Where exactly is a pole?

You would think that's an easy question.

Street photos are great at telling you *what* hangs on a pole, and bad at telling you where the pole is. Ours were off by two to five metres. The aerial photo is precise, but a tall mast leans away from the camera, so its top can be three metres from its own foot. Two sources, both wrong, in different directions.

Then we noticed the shadows. A pole's shadow starts exactly where the pole meets the ground. Find where the shadow begins and you have the foot, to about 30 cm. We felt very clever about this for the rest of the day.

## Everyone gets the same red light

All the lights and signs of a junction are one mesh with one material, so they are cheap. The lamps change inside the shader, straight from the clock, and nothing needs to be sent to the graphics card when a light turns green.

A nice side effect: because it's the clock, everyone in the city sees the same light at the same moment. You can now be stuck at a red light *together*.

## What we made up

The real timing of the lights isn't public to us, so the stages are ours. Crossing directions never get green together, and that's as much as we promise. Two places are marked as guesses in the data, because no photo could settle them.

So that's Kristiine, Haabersti, Ülemiste, Järvevana tee and Tammsaare tee. Five down. We figured about 300 to go.

> Later the same day: we figured wrong, and we did them anyway. [Here is how that went](/blog/city-signals).
