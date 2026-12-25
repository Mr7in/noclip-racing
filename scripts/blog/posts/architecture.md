---
title: How a whole city fits in a browser tab
date: 2026-12-25
guide: 1
summary: 1,296 square kilometres of real streets, a physics engine and live multiplayer, with nothing to install. The architecture from the map data to the frame on your screen.
cover: vabaduse-after
used: three.js on WebGL 2; Jolt Physics compiled to WebAssembly; Web Workers and AudioWorklet; Cloudflare Workers for hosting, accounts and the live city; Open data from Maa- ja Ruumiamet and OpenStreetMap
---
Open the page, press a key, and you are parked in Kristiine. There is no installer and no game engine underneath in the usual sense. It is JavaScript, one WebAssembly module and a lot of map.

{{ui Architecture}}

Pick a moment, or touch a box to see what it does.

## The map is built once, not on your machine

The raw sources are heavy: laser scans of the terrain, aerial photos at 10 cm a pixel, building models, the city's base map, OpenStreetMap. Turning them into a drivable city takes gigabytes of input, so it happens long before you visit. A build on our side produces compact tiles, and the browser only ever sees those.

Each source is trusted for what it is good at:

| Question | Who answers |
|---|---|
| Where is the asphalt and how wide is it? | City base map, then the aerial photo |
| Which way may you drive, where may you turn? | OpenStreetMap |
| How high is this street, this bridge, this wall? | Laser scan |
| What stands beside it? | Building models, photos of the street |

When two sources disagree, there is a fixed order for who wins. That one table settled more arguments than any code review.

## The city streams in around the car

The world is cut into squares of 250 m. As you drive, the squares ahead are fetched, built and let into the picture, and the ones behind are dropped. The hard part is doing that at 200 km/h without the picture stopping, because a browser gives a game one main thread and about 16 milliseconds a frame.

So the work is split:

- Workers build collision data, draw the 2D map, compute the horizon and find routes, off the main thread.
- What must run on the main thread is chopped into small steps that run between frames, and each step hands control back by the clock.
- New meshes enter the scene by a budget of bytes per frame. A square that arrives all at once is a visible stop.
- Every shader is compiled before the thing that needs it is shown.

## One game, six levels of graphics

A phone, an office laptop and a gaming PC run the same game. The start level is guessed from the graphics chip, then a governor watches the frame time and moves the level when it has to. The levels differ in draw distance, shadows, tree models and the final colour pass. They do not differ in the streets: the road under your wheels is the same everywhere.

## The car

The car is a rigid body in Jolt Physics with our own tyre and driveline model on top. It runs in fixed steps, apart from the frame rate, so a slow phone does not get a different car. There are two driving models, an arcade one that likes to slide and a simulation one that does not.

The engine sound is a physical model too. Each cylinder fires at its own angle of the crank and sends a pulse down a simulated exhaust. It runs on the browser's audio thread, where a slow frame cannot make it stutter.

## Behind the page

The game itself is static files served from the edge of a network, close to the player. A small server part keeps accounts, leaderboards and the live city, where players in the same room see each other drive. It checks what it is sent and passes on only what other players need.

## Where it stands

At the time of writing the game's code is about 76,000 lines of JavaScript, plus the scripts that build and test the map. All of it was written by AI agents. The next pages say how they are kept honest.
