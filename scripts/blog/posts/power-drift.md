---
title: The rear tyres that gave up three times
date: 2026-12-25
order: 10
summary: Rear-wheel-drive cars felt like they had ice under the tail and glue under the nose. The measurements agreed. Now they hold a power slide.
cover: power-drift-after
used: Jolt Physics as WebAssembly; Our own tyre model; Scripted test drives of sixteen cars; A person with a gamepad and a keyboard
---
The person driving said it plainly: press the throttle in a rear-wheel-drive car and the rear wheels spin up so fast that the tail is on ice, while the front tyres grip like mad. He was right, and it could be measured.

![Four seconds from above, the same car with the same input](power-drift-before|power-drift-after)

## The numbers

A script drove every rear-wheel-drive car at 60 km/h, turned the stick a little and held full throttle. In that slide the front tyres carried about 1.2 g of side grip. The rear ones carried between 0.25 and 0.75 g. Eleven of sixteen cars turned right round.

The cause was three good ideas on top of each other. The throttle took some side grip from the rear tyres. A spinning tyre lost more. At low speed a third rule loosened them again, so that a car could turn doughnuts. Each was sensible alone. Nothing was ever taken from the front.

## A car that turned with its wheels still

The same evening the driver found something stranger: hold the clutch, press the throttle, turn the wheel, and the car spun on the spot. The wheels stood still and left no marks.

To make doughnuts easy, the game had been turning the car by itself. That push listened to the throttle pedal and never asked if the wheels were driving. It is gone. A doughnut now comes from spinning tyres or not at all, and a test holds the clutch in every car to keep it so.

## What changed

- A spinning rear tyre keeps 72 % of its side grip in most cars. It was 45 %.
- The wheels may spin less, and less still as the angle grows.
- In a slide on the throttle, the front tyres give up to 40 % of their grip.
- The growth of the angle is damped. Nothing pushes the nose back, and the steering never turns by itself.

| Full throttle | Cars that spun before | After |
|---|---|---|
| Gamepad, 60 km/h | 11 of 16 | 0 |
| Handbrake at 80 km/h, then throttle | 11 of 16 | 0 |

Most cars now settle between 26 and 42 degrees and carry speed out of the corner.

## The regression we nearly shipped

The first version was too tidy. On a keyboard, after a handbrake turn, the slide died as soon as the steering key was released. That had been the driver's complaint a week earlier. Now a slide started with the handbrake runs on for a moment, and an ordinary bend does not.

## The next evening

> Added on 26 December.

The driver came back with one manoeuvre: handbrake, turn, release, full throttle, wheel held into the bend. In the weaker cars the slide faded from 33 degrees to 16 while he was still asking for it. The front tyres now gave away too much. They give up to 15 % today, less in two cars, and a slide started with the handbrake lasts until the driver lifts or steers out of it. In six kinds of entry, no car falls under 20 degrees.

## Still open

The most powerful cars no longer turn a tight doughnut from a standstill. They gather speed in a widening slide instead. All of this was measured on flat asphalt by a script. Whether it is fun is for the thumb to say.
