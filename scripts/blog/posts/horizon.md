---
title: There were houses standing on the sea
date: 2026-12-24
order: 6
summary: Our skyline was made of random numbers, which was fine until somebody flew a drone over the Gulf of Finland.
cover: horizon-after
used: One 170 KB file for the land around Tallinn; A Web Worker that computes the silhouette; The sky's own shader, with no extra draw calls
why: look
---
We had a nice cheap trick for the horizon. A strip of roofs and treetops, made from random numbers, all the way round, just above eye level. From a street in Mustamäe it looked completely fine. You never look at the horizon in Mustamäe.

Then we added a drone. And a coast road.

![Open sea off the north-west coast, from 60 metres. Before: a skyline that does not exist.](sea-before|sea-after)

Yes. Those are houses, standing on the Gulf of Finland. And from 120 metres up the strip hung in the air like a garden fence somebody had forgotten to attach.

![The bay from Pirita, from 120 metres. This skyline is the real one.](horizon-before|horizon-after)

## So the sky has to know geography now

The game draws proper geometry for about four kilometres. Everything beyond that is painted by the sky, and the sky now has two jobs.

**Below the horizon** it follows each line of sight down to a round earth and looks up what's there in one small picture of the land: sea, forest, field or town. All the land around Tallinn fits in 170 KB.

**Above the horizon** there is the skyline. A worker looks out in 4,096 directions and writes down the tallest thing it meets in three rings, out to 2.5, 8 and 60 km. It writes down height and distance, never the angle, and that turned out to be the clever bit. Take the drone up and the skyline sinks the way it should, straight away, with nothing to recalculate.

Church spires, the TV tower and the wind turbines at Pakri are too skinny for a map made of 50 m squares. They have their own guest list, with real heights.

Have a go. The higher you stand, the further the earth lets you see:

{{ui Horizon}}

## What does it cost?

No new draw calls at all, which still feels like cheating. The table gets redone in the background every 140 metres or so and the new one fades in. We haven't timed the shader on every device yet.

Some corners are rough. The northern tips of Naissaar and Aegna, and the Pakri islands, are outside our detailed data, so their shapes are approximate. If you live on Aegna: sorry. We know it's not quite you.
