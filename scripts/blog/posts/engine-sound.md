---
title: We made a wasp by accident
date: 2026-12-09
order: 3
summary: Four attempts at an engine sound in ten days. One was boring, one was an insect. With a little engine you can play.
cover: street
used: AudioWorklet on the browser's audio thread; Firing order and exhaust pipes as a model; Real recordings for turbo, tyres and hits; Open recordings under CC0 and CC BY
why: story
---
> We wrote this one on 25 December, looking back through the project's own log.

An engine is a row of small explosions. How many there are, how far apart they come and what pipe they go through: that's most of what you're hearing when a car goes past and you turn your head.

Don't take our word for it. Pick one and press the button.

{{ui Firing}}

> That's a sketch we made for this page. The one in the game has more pipes, more noise, and it knows how hard you're pushing it.

## Attempt one: the loop

On day two every car got real recordings, cut into loops. Real engines! Really boring! After about a minute you don't hear the car any more. You hear the loop.

## Attempt two: the wasp

On 6 December we put a calculated layer on top, to liven things up. The feedback was one word, more or less, and the word was "wasp". It was gone the next day.

## Attempt three: confetti

Back to the recordings, but this time chopped into tiny overlapping crumbs that never come in the same order twice. Much better. But you're still only as good as your recording, and for some reason nobody goes out and records a rare car at full load for free.

## Attempt four: just build the engine

So since 9 December we calculate the thing. The crank turns. Each cylinder fires at its own angle. Each pulse goes down a pipe, and the pipe rings.

And then the characters turn up all by themselves. Give a flat four uneven pipes and it burbles. Give an engine five cylinders and it warbles. Nobody told it to. We compare it with recordings of the same car in eight bands of pitch, to stop ourselves from getting carried away.

Some things we don't bother to calculate. The turbo whistle, the blow-off and the bangs from the exhaust are recordings, and the engine only says when. The tyres are recorded as well, 37 takes, from a chirp to a very long slide. And when you hit something, it matters what it was: a rail, glass, wood, a tree. You'll want to find out for yourself.

## Ears are pickier than eyes

A browser has a separate thread for sound, and the whole engine lives there. If the picture drops a frame, you might not notice. If the sound drops a crumb, it clicks, and you'll hear it from the next room. So the picture may have a bad moment. The engine may not.
