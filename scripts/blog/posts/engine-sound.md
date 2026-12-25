---
title: An engine you can take apart
date: 2026-12-09
order: 3
summary: Recorded loops, then a wasp, then a model that fires each cylinder at its own angle. With a small engine to play with.
cover: street
used: AudioWorklet on the browser's audio thread; Firing order and exhaust pipes as a model; Real recordings for turbo, tyres and hits; Open recordings under CC0 and CC BY
---
> Written on 25 December from the project's own log.

An engine is a row of small explosions. How many, how far apart and through which pipe is most of what you hear.

{{ui Firing}}

> The sound above is a sketch made for this page. The one in the game has more pipes, noise, load and wear.

## Four attempts in ten days

**Loops.** On day two, each car got recordings cut into loops. They were real and they were boring. After a minute you hear the loop, not the car.

**The wasp.** On 6 December a calculated layer went on top. It was described as a wasp, and it left the next day.

**Grains.** Then the recordings again, but read in tiny overlapping pieces that never repeat in the same order. Better. Still only as good as the recording, and nobody records a rare car under full load in a tunnel for free.

**The model.** Since 9 December the engine is calculated. The crank turns, each cylinder fires at its own angle, and each pulse travels down a pipe that rings. Uneven pipes make the burble of a flat four. An odd number of cylinders makes the warble of a five. It is compared with real recordings of the same car, in eight bands of pitch.

## What is still recorded

Some sounds are not worth calculating. Turbo whistle, blow-off and bangs from the exhaust are recordings, and the model only says when. So are the tyres, with 37 takes from a chirp to a long slide. When you hit something, the sound depends on what it was: rail, glass, wood, tree.

## Why it runs on its own thread

A browser has a separate thread for sound. When the picture drops a frame, the engine does not notice. Ears are less forgiving than eyes: a missed frame is a flicker, a missed piece of sound is a click.
