---
title: Six ways to make a car slide
date: 2026-12-20
order: 3
summary: From a scripted drift to a full simulation and back to an arcade car with a simulation inside. How the driving found its feel.
cover: kris-new
used: Jolt Physics as WebAssembly; Our own tyre, clutch and differential model; Scripted test drives with fixed inputs; A person with a gamepad
---
> Written on 25 December from the project's own log.

The driving model has been replaced or rebuilt six times. Each time the numbers got better. Each time somebody had to sit down with a gamepad and say whether it was any fun.

## The short version

| When | What | Why it changed |
|---|---|---|
| 28 November | A drift by script: press the button, the car turns | It looked right and felt like nothing |
| 28 November | Tyres with real slip | The rear came round too eagerly |
| 29 November | Driver aids, a handbrake that bites, a clutch that dumps | Good on a pad, hopeless on keys |
| 2 December | A physics engine under the car | It bounced, rocked and tipped over on straight roads |
| 5 December | A full simulation with separate setups for front, rear and four-wheel drive | Honest, and hard work for most people |
| 6 December | An arcade layer on top of the simulation | This is the one that stayed |

For two weeks both models lived side by side with a switch. On 20 December the switch was removed. Everyone drives the same model now.

Rear-wheel drive was reworked again on 25 December: [the rear tyres that gave up three times](/blog/power-drift).

## What the arcade layer does

The simulation still decides grip, weight and torque. The layer on top changes three things:

- The angle of a slide has a soft limit, so a slide is something you hold and not something you survive.
- In a slide the stick steers the angle, not the front wheels alone.
- On the throttle, the car is pulled along its nose. Lift, and it winds back.

## The thumb decides

A player wrote that four-wheel drive spun too easily and rear-wheel drive too hard. That sounds backwards, and it was: the slide layer took more grip from the wrong cars. Each layout has its own settings since.

Keyboards were the hardest. A key is fully on or fully off, so a keyboard driver cannot feather a throttle. The game does part of it for them, and only for them. On an analogue stick the same help felt like somebody else holding the wheel, so it was cut by three quarters.

## How we test a feeling

We test what can be tested. A script drives the same corner with the same inputs and notes the largest angle, the time in the slide and the speed at the exit. That catches a change nobody intended. It cannot tell you that a car is fun. For that there is still only the pad.
