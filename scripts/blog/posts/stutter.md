---
title: 133 frames a second, and it still froze
date: 2026-12-25
order: 7
summary: The numbers said the game was fine. The person playing said it was not. Guess who was right.
cover: t1
used: GPU timing on a real desktop card; Chrome's Direct3D 11 path; Background compression of photo textures to BC1; A probe that records every stop during the fixed drive
why: story
---
The desktop in question has a proper graphics card. It averaged 133 frames a second. By any chart you'd care to draw, this was a solved problem.

The driver said: it stops. All the time, all through the city.

We ran it on our test machine. Smooth. We ran it again. Smooth. This is the point where a certain kind of developer writes "works for me" and goes home.

## Our test machine has no graphics card

Small detail. It draws everything on the processor, and so it is wonderfully honest about how *much* there is to do and has no idea how long a real card takes to do it.

The log from the desktop, though, agreed with the driver. Gaps of 0.1 to 1.3 seconds, with only a few milliseconds of our own code inside. Something was eating a whole second, and it wasn't us. (It was us.)

So we moved the experiment to the real machine. One test object, one step, then wait until the graphics process has truly finished. Repeat.

{{ui Bars {"unit":"ms","sets":[{"tab":"As a canvas","rows":[["1024 x 1024",107],["2048 x 2048",300],["1024 x 4096",450]]},{"tab":"As plain bytes","rows":[["1024 x 4096, best case",21],["1024 x 4096, worst case",42]]},{"tab":"As a picture file","rows":[["2048 x 2048",8]]}],"line":[16.7,"One frame at 60 a second"]}}}

There it is. 450 milliseconds. For a shop sign.

## Death by shop sign

We paint our shop signs in a canvas, a little picture the page draws for itself, and then hand it to the graphics card. 154 of them in one drive.

On this machine the browser couldn't copy that canvas directly on the card, because the texture needed a colour conversion. So it read all the pixels back to the processor and sent them over again, while everything else stood and waited. And then, our favourite part, it told our code that the whole thing had taken half a millisecond.

The fix is almost insulting. Keep the picture in ordinary memory and send it as plain bytes. Same pixels, and the worst sign went from about 450 ms to somewhere between 21 and 42.

## While we were in there

Shadow shaders were being compiled at the exact moment they were first needed, so now that happens behind the loading screen. And whenever the last car of a kind drove off, we threw its shaders away, only to build them again for the next one. One drive went from 94 shaders made to 26.

Also, the graphics process had been running out of memory that same week. On a card with plenty. The likely culprit was photographs of building walls: in the worst spot 208 pages of them at once, 3.25 GB unpacked. They are compressed in the background now and the same spot needs about 0.4 GB. We looked for the difference in the picture and couldn't find it.

## What we're taking from this

An average hides everything, so we now keep the longest gap of every second. And when a tool says half a millisecond and a person says it froze, believe the person.

> Not finished: the biggest signs still take a visible slice of a frame, and we have only measured this on Windows.
