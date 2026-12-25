---
title: The square that stopped the game for four seconds
date: 2026-12-24
order: 5
summary: Freedom Square was the most detailed place in the game, and both the laptop and the phone froze when it arrived. The fix became a rule for every place after it.
cover: vabaduse-after
used: Idle-time building in small steps; Textures baked to files and decoded off the main thread; A budget per place, checked by a script; The fixed 10.3 km drive on a laptop and a phone
---
The long test drive runs from the sea at Pirita through the centre to Mustamäe. On the first run, both the laptop and the phone stopped dead at the same spot: Vabaduse väljak, Freedom Square. Almost four seconds on the laptop.

![Freedom Square from the south, before and after the week's work: the square's paving, the bastion walls and the way down to the car park.](vabaduse-before|vabaduse-after)

## What it was doing

The square painted twelve textures in one go, built its meshes in a few long tasks, and then showed all of it on a single frame. That frame carried 12.4 megapixels of textures, 12.5 MB of geometry and five new shaders.

The obvious move was to fix the square. The better question was whether other places did the same. Of 49 hand-built places, only 19 entered the scene gradually.

## Seven articles

So the square became the first place built to a written standard:

- Nothing goes straight into the scene. Meshes are let in a few at a time.
- Building happens between frames, in small steps.
- Each place has a budget for its heaviest frame.
- No shader is compiled on a frame the player sees.
- Textures are files. Nothing is painted on arrival.
- Fine detail is a layer that weak devices do not load.
- A script measures all this before the place goes live.

## Result

{{ui Bars {"unit":"ms","sets":[{"tab":"Before","rows":[["Laptop, longest frame",3923],["Phone, longest frame",2592]]},{"tab":"After","rows":[["Laptop, longest frame",207],["Phone, longest frame",178]]}],"note":"Average on this stretch: laptop from 25.7 to 46.9 frames a second, phone from 44 to 58.4."}}}

Over the whole drive the laptop went from 45.1 to 49.4 frames a second. That is better, and still short of 60.

One mistake came with it. The square removed the ground under itself first and built itself second. When it was built in one blow nobody noticed. Built slowly, it showed the sea through the hole. The ground now goes last, and that is an article too.
