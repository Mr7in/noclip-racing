---
title: Traffic lights for the whole city
date: 2026-12-25
order: 13
summary: After five pilot junctions, 424 more now have lights and lane signs read from street photos, with the real words and arrows on the boards.
cover: city-signals-after
used: Mapillary street photos; Aerial photos at 10 cm a pixel; AI models that read the boards and check the result; Sign faces drawn by a script
---
The [first five junctions](signals.html) were placed by hand. That does not scale to a city. The other 424 were made by scripts, with an AI model reading the photos.

![At Pallasti tänav. Before: poles guessed from the map. After: the portal, its lights and its boards.](city-signals-before|city-signals-after)

## What hangs there

For each approach to a junction we took street photos and measured every light, arrow board and direction sign in them. A model then read the boards: about 290 different faces, with their road numbers, place names and arrows. A script draws each one from its words, so no photo ends up in the game.

![Another approach in the city centre.](city-signals2-before|city-signals2-after)

## Where it stands

Street photos are usually about three metres off along the road. A portal's shadow in an aerial photo is not. The script takes the shape seen from the street, works out the shadow it must throw, and slides it over the aerial photo until the two agree. The direction of the sun was worked out the same way, one value for each strip the aeroplane flew.

## How good is it

A second model compared 12 random junctions with their photos. Of 115 objects, 80 matched, 28 were missing, 7 were wrong, and 4 were extra. Most of the missing ones are side lamps and small plates. That check also showed that a group of portals had never been read. Fifteen have been read since, and the comparison has not been repeated.

The new lights cost little to draw. At Ülemiste they add 2 draw calls to about 340. We have not measured the change on real phones yet.

## What is still a guess

- The timing. Crossing directions never get green together, but the real programme is not known to us.
- 655 of 1,720 places, mostly single poles whose shadow is too faint to find.
- 852 poles from the old map stayed, because no usable photo shows that direction.
- Lights for pedestrians are not built yet.
