---
title: How we test a city nobody can check by hand
date: 2026-12-25
guide: 2
summary: Robot drivers, rebuilt bugs, one fixed drive on three devices, and a rule that whoever built a thing does not get to grade it.
cover: haabersti-after
used: Headless Chrome with a software renderer; The game's own physics as a test driver; Python and Node test scripts; Laser scan and aerial photos as the reference; A laptop, a phone and a desktop
---
A driving game on thousands of kilometres of real road has more places than anyone can look at. An AI can also change all of them in an afternoon. Testing is the part of this project that decides whether that is a good thing.

## Robots drive every street

The first full sweep rolled a virtual wheel along 4,321 km of road and dropped the car with real physics in 4,640 places. It looked for steps, holes, walls across a lane and spots where a car gets stuck. The second run listed 1,037 places worth fixing, 191 of them serious.

The rule for fixing is **by cause, not by place**. Hundreds of findings usually come from one mistake in how a junction or a kerb is generated.

The headline number is jumps per 100 km of lane inside the city. It started at 5.0 on 19 December and was down to 1.0 three days later.

## A measure can lie

The checks once said a big junction was clean while the car was plainly being thrown into the air there. They measured the surface. They did not measure driving. So the test became the game's own car, driving every lane of every bridge and every street under one:

{{ui Bars {"unit":"","sets":[{"tab":"Bridges, first run","rows":[["Places driven",133],["No fault at all",74]]},{"tab":"What went wrong","rows":[["Car flew",80],["Car got stuck",23],["Car left the road",6]]}]}}}

That was 1,261 drives in all.

Two of the places turned out to be faults of the test itself. That happens often enough that a new detector is first run against old, known bugs. If it cannot find a bug we put back on purpose, it does not count.

## One fixed drive, three devices

Frame rate is measured on one drive that never changes: 10.3 km through the city in 290 seconds. The car's place follows from the clock, so every device sees the same street in the same second. We care about the slowest one percent of frames more than the average, because that is what a player feels.

The target is 60 frames a second on an office laptop with integrated graphics, a phone and a gaming desktop. **We are not there on all three.** Until we are, new map detail is frozen unless it is measured and costs next to nothing.

## Before anything goes live

- About 50 automatic checks: driving, physics, sounds, routes, map rules, the game modes.
- A count of draw calls and triangles at fixed places, compared with the live version.
- Pictures of the changed place from before and after.
- For anything about looks, a judge that is not the builder: another AI model, or a person.

## What the tests do not see

Most tests run on a machine without a graphics card. It counts work well and measures time badly. One of our worst stutters was invisible there, and [that story](/blog/stutter) is worth its own page. When an article here says something was not measured on real hardware, that is why.
