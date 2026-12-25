---
title: The prettiest square in the game froze every laptop
date: 2026-12-24
order: 5
summary: We were so proud of Freedom Square. Then we drove into it, and everything stopped for four seconds.
cover: vabaduse-after
used: Idle-time building in small steps; Textures baked to files and decoded off the main thread; A budget per place, checked by a script; The fixed 10.3 km drive on a laptop and a phone
why: story
---
Our long test drive starts by the sea in Pirita, goes through the centre and ends in Mustamäe. The first time we ran it, the laptop and the phone both stopped dead in the same place.

Vabaduse väljak. Freedom Square. The most detailed place we had ever built, the one we were showing off. Almost four seconds on the laptop. You could have got out and walked across it.

![Freedom Square from the south, before and after a week of work: the paving, the bastion walls, the way down to the car park.](vabaduse-before|vabaduse-after)

## What on earth was it doing?

Everything. At once.

It painted twelve textures in one go. It built its meshes in a few long gulps. And then it put the entire result on screen in a single frame: 12.4 megapixels of textures, 12.5 MB of geometry and five brand-new shaders. Ta-da.

We could have fixed the square and moved on. But the uncomfortable question was whether the other places did the same, and so we went and counted. We have 49 hand-built places. Nineteen of them entered the scene politely. The other thirty just kicked the door in.

## House rules for squares

So Freedom Square became the first place built to an actual written standard:

- Nothing walks straight into the scene. A few meshes at a time, please.
- Building happens between frames, in small steps.
- Every place has a budget for its worst frame.
- No shader gets compiled on a frame you can see.
- Textures are files. No painting on arrival.
- The fine detail is a separate layer, and weak devices skip it.
- A script measures all of this *before* the place goes live, not after someone complains.

{{ui Bars {"unit":"ms","sets":[{"tab":"Before","rows":[["Laptop, longest frame",3923],["Phone, longest frame",2592]]},{"tab":"After","rows":[["Laptop, longest frame",207],["Phone, longest frame",178]]}],"note":"Average on this stretch: laptop from 25.7 to 46.9 frames a second, phone from 44 to 58.4."}}}

From four seconds to a fifth of one. Over the whole drive the laptop went from 45.1 to 49.4 frames a second, which is better, and still not 60.

## And then the ground disappeared

One more, because it's our favourite. The square replaces the ground under it, so it removed the old ground first and then built itself. When all of that happened in one blow, nobody could tell. Now that it was being built slowly and politely, there was a moment when you looked at Freedom Square and saw the sea through a hole.

The ground goes last now. That's in the rules too.
