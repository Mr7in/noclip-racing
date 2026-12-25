---
title: Ice in the back, glue in the front
date: 2026-12-25
order: 10
summary: Rear-wheel drive was broken in a way everyone could feel and nobody had measured. Then we measured it. Then we fixed it too much. Twice.
cover: power-drift-after
used: Jolt Physics as WebAssembly; Our own tyre model; Scripted test drives of sixteen cars; A person with a gamepad and a keyboard
why: story
---
The driver had one complaint about rear-wheel-drive cars. Touch the throttle and the back is on ice, while the front grips like mad.

So we measured it. The driver was right, and it was worse than it sounded.

![Four seconds from above, the same car with the same input](power-drift-before|power-drift-after)

## Eleven out of sixteen

We had a script take every rear-wheel-drive car to 60 km/h, turn the stick a little and floor it. In that slide the front tyres had about 1.2 g of side grip. The rear ones had between 0.25 and 0.75. Eleven of the sixteen cars simply turned round and looked at where they had come from.

What did it? Three good ideas in a trench coat.

One: throttle takes some side grip from the rear tyres. Sensible, real tyres do that. Two: a spinning tyre loses more. Also sensible. Three: at low speed, loosen them again so people can do doughnuts. Very sensible, people love doughnuts. Stack all three and the rear tyres have given up three times before you reach the corner. And not one of us had ever thought to take anything from the front.

## Meanwhile, a haunted car

The same evening the driver found something better. Hold the clutch. Press the throttle. Turn the wheel. The car spins on the spot, with its wheels standing perfectly still. No tyre marks. No explanation.

The explanation was, of course, us. To make doughnuts easier, the game had been quietly turning the car by itself. That little push listened to the throttle pedal and never asked if the wheels were actually connected to anything. It is gone now. If you want a doughnut, you have to spin some tyres for it, and a test holds the clutch in every single car to make sure the ghost stays out.

## What we changed

- A spinning rear tyre keeps 72 % of its side grip in most cars. It used to keep 45 %.
- The wheels can't spin up quite as wildly, and less the further sideways you are.
- In a slide on the throttle, the front tyres finally have to give something up too.
- The angle grows more calmly. We don't push the nose back and we never steer for you.

| Full throttle | Cars that spun before | After |
|---|---|---|
| Gamepad, 60 km/h | 11 of 16 | 0 |
| Handbrake at 80 km/h, then throttle | 11 of 16 | 0 |

Most cars now settle somewhere between 26 and 42 degrees and carry speed out of the corner, which is the entire point of the exercise.

## Too tidy

Our first version was very well behaved. So well behaved that on a keyboard, after a handbrake turn, the slide died the moment you let go of the steering key. Which was exactly what the driver had complained about a week earlier. We had rebuilt an old bug, with better numbers. It never shipped. A slide you start with the handbrake now runs on for a moment.

## The next evening

> Added on 26 December.

Handbrake, turn, release, full throttle, hold the wheel into the bend. In the weaker cars the slide faded from 33 degrees to 16 while the driver was still very much asking for it. This time the front tyres were being too generous: we had let them give away up to 40 % of their grip. It is up to 15 % now, less in two cars, and a handbrake slide lasts until you lift or steer out of it. We tried six ways of starting one, and no car drops under 20 degrees.

## Still on the list

The most powerful cars have lost their tight doughnut from a standstill. They wander off in a widening circle instead, gathering speed, which is funny once. And all of this was measured on flat asphalt by a script that has never had fun in its life. So go and try it, and trust your thumbs over our table.
