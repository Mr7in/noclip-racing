---
title: So how do you fit a city in a browser tab?
date: 2026-12-25
guide: 1
summary: You don't. You fit the bit around the car, and you are very quick about the rest. A tour of how Tallinn Racing works, with a diagram you can poke.
cover: vabaduse-after
used: three.js on WebGL 2; Jolt Physics compiled to WebAssembly; Web Workers and AudioWorklet; Cloudflare Workers for hosting, accounts and the live city; Open data from Maa- ja Ruumiamet and OpenStreetMap
why: guide
---
Short answer: you don't. You fit the bit around the car, and you are very quick about the rest.

Longer answer: there is no installer and no big game engine under this thing. It is JavaScript, one WebAssembly module for the physics, and an unreasonable amount of map. You open the page, press a key, and you are parked in Kristiine. Here is what just happened.

{{ui Architecture}}

Go on, click things. The "Drive" tab is the interesting one. The rest of this post is that picture with more words.

## We do the heavy lifting before you get here

A laser scan of the terrain. Aerial photos where one pixel is 10 cm. Building models, the city's own base map, OpenStreetMap. That is gigabytes, and nobody is downloading gigabytes to do a doughnut in a car park. So we chew through it once, on our side, and your browser only ever gets small packed tiles.

The fun part is that these sources disagree with each other all the time. One says the kerb is here, another says it is two metres that way. We used to argue about it case by case. Then we wrote down who is allowed to answer what:

| Question | Who gets to answer |
|---|---|
| Where is the asphalt, and how wide? | City base map, then the aerial photo |
| Which way may you drive, where may you turn? | OpenStreetMap |
| How high is this street, bridge or wall? | Laser scan |
| What stands next to it? | Building models and street photos |

That little table has ended more arguments than any code review we have ever done.

## The city is built in front of you while you drive

The world is cut into squares of 250 m. Squares ahead get fetched, built and slipped into the picture. Squares behind get thrown away. If you turn round, we do it all again and hope you don't notice.

The catch: a browser gives a game one main thread and about 16 milliseconds per frame. At 200 km/h the next square arrives fast. Build it in one go and the picture stops, which at 200 km/h is rude. So:

- Workers off to the side do the collision data, the 2D map, the horizon and the route finding.
- Whatever has to happen on the main thread is chopped into crumbs that fit between frames. Each crumb watches the clock and gives control back.
- New geometry is let into the scene on a diet, so many bytes per frame. A square that arrives all at once is a square you can feel.
- Every shader is compiled before the thing that needs it shows up. We learned that one [the hard way](/blog/stutter).

## Same streets for everyone

A phone, an office laptop and a gaming PC all run the same game, at one of six graphics levels. We guess the level from the graphics chip, and then a governor watches the frame time and corrects our guess when it was optimistic.

Lower levels see less far and get simpler trees and shadows. They do not get simpler streets. The road under your wheels is the same road on a phone.

## The car

It is a rigid body in Jolt Physics with our own tyres, clutch and differential bolted on. The physics ticks at a fixed rate no matter how your screen is doing, so a slow phone does not get a slower car. (Its driver may have other excuses.)

The engine sound is a physical model as well. Each cylinder fires at its own angle and sends a pulse down a pretend exhaust. You can [take that apart yourself](/blog/engine-sound) in another post.

## And the bit you don't see

The game is static files sitting on servers close to you. A small server part keeps accounts, leaderboards and the live city, where you can see other people drive. It checks what it is told and passes on only what the others need to know.

All together about 76,000 lines of JavaScript when we counted, plus the scripts that build and test the map. AI agents wrote every one of them. If that sentence made you slightly nervous, good. So are we. That is why the next two posts are about [testing](/blog/testing) and [rules](/blog/rules).
