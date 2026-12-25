---
title: A horizon that knows where the sea is
date: 2026-12-24
order: 6
summary: The far skyline used to be random houses, the same in every direction, even over open water. Now the sky draws the real map, out to 60 km.
cover: horizon-after
used: One 170 KB file for the land around Tallinn; A Web Worker that computes the silhouette; The sky's own shader, with no extra draw calls
---
From a street in Mustamäe the old horizon looked fine. A strip of roofs and treetops, made from random numbers, sat just above eye level all the way round. Then came the drone, and the coast road. There were houses standing on the Gulf of Finland, and from 120 metres up the strip hung in the air like a wall.

![Open sea off the north-west coast, from 60 metres. Before: a skyline that does not exist.](sea-before|sea-after)

![The bay from Pirita, from 120 metres. The skyline is now the real one.](horizon-before|horizon-after)

## Two tricks in one shader

The game draws real geometry for about four kilometres. Beyond that, everything is painted by the sky.

**Below the horizon**, each pixel's line of sight is followed down to a round earth. Where it lands, the shader reads one small picture of the land: sea, forest, field or town. It works at any height without being told how high the camera is.

**Above the horizon** stands the silhouette. A worker walks out in 4,096 directions and notes the highest thing it meets in three rings, to 2.5, 8 and 60 km. It stores height and distance, never an angle. That detail matters: when the drone climbs, the skyline sinks correctly at once, without a new calculation.

Church spires, the TV tower and the wind turbines at Pakri are too thin for a map of 50 m squares, so they come from a list with their real heights.

Try it. The sum is short: the higher you stand, the further the earth lets you see.

{{ui Horizon}}

## Cost

No new draw calls. The table is recomputed in the background after the camera has moved about 140 metres, and the new one fades in. We have not yet timed the shader itself on every device.

Some of it is rough. The northern tips of Naissaar and Aegna and the Pakri islands lie outside the detailed data, so their shapes are approximate.
