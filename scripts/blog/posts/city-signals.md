---
title: We did five junctions by hand. There were 424 left
date: 2026-12-25
order: 13
summary: Doing Tallinn's traffic lights one by one was going to take forever, so a model read the signs, the shadows gave away the poles, and a second model marked our homework.
cover: city-signals-after
used: Mapillary street photos; Aerial photos at 10 cm a pixel; AI models that read the boards and check the result; Sign faces drawn by a script
why: look
---
The plan for the day: place every traffic light and lane sign in Tallinn exactly where it really stands. We did [five junctions by hand](/blog/signals) and were quite pleased with ourselves.

Then we counted the rest. 424.

![At Pallasti tänav. Before: poles guessed from the map. After: the portal, its lights and its boards.](city-signals-before|city-signals-after)

## Teaching a model to read road signs

So we gave up on "by hand". For every approach to every junction we took street photos and measured each light, arrow and sign in them. Then an AI model read the boards out loud, more or less: road numbers, place names, arrows. It found about 290 different faces.

A script then paints each sign from its words. No photo ends up in the game, just what the sign says.

![Another approach in the city centre.](city-signals2-before|city-signals2-after)

## Shadows don't lie

Reading a sign is one thing. Knowing where it stands is another, because street photos are usually about three metres off along the road. Three metres is the difference between a traffic light and a traffic light in the middle of the lane.

But the aerial photo has the shadow. A portal seen from the street has a certain shape, so it must throw a certain shadow, and we can slide that shadow over the aerial photo until it clicks into place. We even had to work out where the sun was, one direction for each strip the aeroplane flew. It is the most detective-like thing we have done so far and we would happily do it again.

## So, how did we do?

We asked a second model to check 12 random junctions against the photos. Out of 115 objects, 80 matched. 28 were missing, 7 were wrong, and 4 we had apparently made up.

That's a decent grade and not a great one. Most of the missing things are side lamps and small plates. The check also showed that a whole group of portals had never been read at all, so we went back and did fifteen of them. We haven't run the exam again since, so no new grade yet.

The good news is that all this costs very little to draw. At Ülemiste it adds 2 draw calls to about 340. How real phones feel about it, we haven't measured.

## Things we made up, honestly labelled

- **The timing.** Crossing directions never go green together, but the city's real programme isn't something we know.
- **655 of 1,720 positions.** Mostly single poles whose shadow is too faint to find.
- **852 old poles** are still there from the map, because no usable photo looks that way.
- **Pedestrian lights** don't exist yet. One thing at a time.
