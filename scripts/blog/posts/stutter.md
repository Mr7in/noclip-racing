---
title: The stutter no test could see
date: 2026-12-25
order: 7
summary: 133 frames a second on average, and the picture still froze for up to a second. The cause was a texture upload that our test machine finished in no time at all.
cover: reidi-after
used: GPU timing on a real desktop card; Chrome's Direct3D 11 path; Background compression of photo textures to BC1; A probe that records every stop during the fixed drive
---
The desktop had a fast graphics card and an average of 133 frames a second. The person driving still said it stopped, steadily, all through the city. The log agreed: gaps of 0.1 to 1.3 seconds, with only a few milliseconds of our own code inside them.

The test browser showed nothing. It has no graphics card.

## Measuring on the real card

So the measuring moved into the game's own page on that desktop. One test object, one step at a time, and a wait after each until the graphics process had really finished.

| Step on that card | Time |
|---|---|
| Shader compiled ahead of time | 30 to 100 ms, but off the frame |
| Picture file into a texture, 2048 x 2048 | 8 ms |
| Drawn canvas into a colour texture, 1024 x 1024 | 107 ms |
| The same, 2048 x 2048 | 300 ms |
| The same, 1024 x 4096 | 450 ms |
| The same canvas into a texture without colour conversion | 1 ms |

A canvas is a picture the page draws itself. We used them for shop signs, 154 uploads in one drive. On this path the browser could not copy a canvas on the card when the texture needed colour conversion. It read the pixels back to the processor and sent them again, and everything waited. JavaScript was told the job took half a millisecond.

## The fix

Canvases that become textures are now kept in ordinary memory and sent as plain bytes. The first frame with a fresh sign of 1024 x 4096 went from about 450 ms to between 21 and 42 ms. The pixels are the same.

Two smaller causes went with it. Shadow shaders were compiled at the moment they were first needed, and are now prepared behind the loading screen. Shaders were also thrown away with the last car that used them, then built again for the next one. In one drive that took the count of shaders made from 94 to 26.

## Out of memory, on a card with plenty

The same week the browser's graphics process ran out of memory and took the picture with it. The likely cause was photographs of building walls: up to 208 pages at once in the worst spot, 3.25 GB unpacked. They are now compressed in the background, and the same spot needs about 0.4 GB. We could not see the difference in the picture.

## What it taught us

- An average hides everything. We now keep the longest gap of every second.
- A test machine without a graphics card counts work. It does not time it.
- When a tool says 0.5 ms and a person says it froze, the person is right.

> Still open: the largest signs take a visible slice of a frame, and only the Windows path was measured.
