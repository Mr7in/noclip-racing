---
title: Nobody can check 4,000 km of road by hand. So we didn't
date: 2026-12-25
guide: 2
summary: Robots that drive every street, bugs we put back on purpose, and why the one who built it never gets to say it looks good.
cover: haabersti-after
used: Headless Chrome with a software renderer; The game's own physics as a test driver; Python and Node test scripts; Laser scan and aerial photos as the reference; A laptop, a phone and a desktop
why: guide
---
Here is a problem we made for ourselves. The map has thousands of kilometres of road. An AI agent can change all of it in an afternoon. And there is exactly no human being who will drive every street afterwards to see if we broke it.

So we sent robots.

## The robots were not impressed

The first full sweep rolled a virtual wheel along 4,321 km of road and dropped a real car, with real physics, in 4,640 places. It looked for steps, holes, walls standing in the lane and spots where a car gets stuck for good.

The second sweep came back with 1,037 places worth fixing. 191 of them serious. That was a long list to read.

Luckily the list is shorter than it looks, because hundreds of findings usually come from one stupid mistake in how a junction or a kerb gets generated. So the rule is: fix the cause, never the place. If you catch yourself fixing the same thing for the fifth time, you are doing it wrong.

The number we watch is jumps per 100 km of lane inside the city. On 19 December it was 5.0. Three days later it was 1.0.

## The day the tests lied to us

At one point the checks said a big junction was clean. Meanwhile the car was very clearly being launched into the air there.

Both were true. The checks measured the surface. Nobody had measured *driving* on it. So now the test is the game's own car, sent down every lane of every bridge and every street under one:

{{ui Bars {"unit":"","sets":[{"tab":"Bridges, first run","rows":[["Places driven",133],["No fault at all",74]]},{"tab":"What went wrong","rows":[["Car flew",80],["Car got stuck",23],["Car left the road",6]]}]}}}

1,261 drives. Look at that second tab. Eighty flights. We are apparently also an airline.

Two of those places turned out to be bugs in the test itself, which happens more than we like to admit. So a new detector has to pass an exam first: we put old, known bugs back into the game on purpose, and if it can't find them, it doesn't get the job.

## One boring drive, over and over

For frame rate we have one drive that never changes. 10.3 km through the city in 290 seconds, the car's place tied to the clock, so every device sees the same street in the same second. A laptop, a phone and a desktop all do it.

We care less about the average than about the slowest one percent of frames, because nobody has ever complained about an average. The goal is 60 frames a second on an office laptop with integrated graphics, a phone and a gaming desktop. **We are not there on all three yet.** Until we are, no new map detail goes in unless it has been measured and costs next to nothing.

## Before anything goes live

- About 50 automatic checks: driving, physics, sounds, routes, map rules, game modes.
- A count of how much there is to draw at fixed places, against the live version.
- Before and after pictures of whatever we touched.
- For anything about looks, a judge who didn't build it. Another AI model, or a person.

That last one is there because we are terrible judges of our own work. Ask us if the thing we just made looks good and the answer is always yes.

## What we still can't see

Most of these tests run on a machine without a graphics card. It counts work very well and is hopeless at timing it. [Our worst stutter](/blog/stutter) was completely invisible there. So when a post here says "we haven't measured this on real hardware", it isn't modesty. We really don't know.
