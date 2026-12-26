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
- **Pedestrian lights** don't exist yet. One thing at a time. (They do since the 26th, see below.)

## 26 December: the shadows had more to say

Remember the 130 poles we left out because "the map has no island there"? We went looking for the missing islands. The map had nearly all of them. *We* had put the poles in the wrong place, and then blamed the city for not building us an island. Fourteen islands really were missing, and those are in now.

The poles got a second reading, this time by the shadow of the lamp box itself, which is much fatter than the shadow of a pole. That also gave us the lamps that look sideways, about 300 of them, and 1,133 little red and green men for people on foot. They never walk while the cars they cross have green. A test checks that, because we don't trust ourselves with it.

![A big junction in the west of the city, from above. Before: some crossings missing, some only two bars long. After: read off the photo again.](city-signals3-before|city-signals3-after)

Then the crossings. We had read the city's paint once before by unrolling each road like a carpet, which works fine until two roads meet. So every junction was read again, straight from the photo: 1,189 crossings and 489 stop lines. Our first try found them beautifully and painted every single one half a metre off, white where the road is grey. A minus sign. It always is.

Then a second AI, one that had built none of it, compared 16 junctions with the photos. Crossings: 47 of 54 right. Stop lines: 28 of 41, plus ten that nobody in Tallinn has ever painted. Seven of those ten were the dashed edges of bicycle crossings, drawn solid. They are dashes now, all over the city. The deep shade under trees still beats us, so if a stop line is missing at your junction, it's probably a leafy one.

And the posts fall over now. A single pole gives up at about 15 km/h, a mast with an arm at 30, and a portal over the road at 40, and it takes both of its legs with it. Slower than that and it's a wall. We rammed three of them to be sure, and found that the portal fell and the car *still* stopped dead. There was an invisible second portal in the same place, left over from an earlier rebuild. Whoever has been stopped by thin air at a junction: that was us, sorry.
