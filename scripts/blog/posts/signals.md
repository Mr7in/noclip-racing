---
title: Traffic lights where they really stand
date: 2026-12-25
order: 8
summary: Five of Tallinn's biggest junctions now have their real lights and lane signs, each placed from photographs instead of guessed from a map.
cover: signals-after
used: Aerial photos at 10 cm a pixel; Mapillary street photos; One mesh and one material per junction; A shader driven by the clock
---
Until today the game guessed its traffic lights. OpenStreetMap says a junction has lights, and the game put a pole on each corner. Real junctions do not look like that. They have portals over the road, arrows for each lane, and masts on islands.

![Kristiine junction from the driver's seat. Before: poles guessed from the map. After: the masts and boards that stand there.](signals-before|signals-after)

![The same junction from the other side.](signals2-before|signals2-after)

## Finding a pole from above

A street photo says what hangs on a pole. It is bad at saying where the pole stands: positions derived from street photos were two to five metres off. The aerial photo is precise, but a tall mast leans away from the camera, so its top can be three metres from its foot.

The answer was the shadow. A pole's foot is where its shadow starts. That gives the place to about 30 cm.

## Cheap to draw

Every light and sign of a junction is one mesh with one material. The lamps change inside the shader, from the clock, so nothing is sent to the graphics card when a light turns green. Because it is the clock, all players see the same light at the same moment.

## What is a guess

The real timing of the lights is not public to us, so the stages are ours. Crossing directions never get green together. Two places are marked as guesses in the data because no photo settled them.

The pilot covers Kristiine, Haabersti, Ülemiste, Järvevana tee and Tammsaare tee. About 300 junctions with lights are left.

Later the same day the rest of the city followed: [Traffic lights for the whole city](city-signals.html).
