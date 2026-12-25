---
title: It's nicer when other people are in it
date: 2026-12-14
order: 4
summary: First we added ghosts. Then real people. Then someone wrote to say the city was empty, and it wasn't.
cover: tower
used: Recordings of best laps, ten points a second; WebSocket rooms that sleep when nobody speaks; Positions sent four times a second and smoothed; Light copies of cars beyond 150 metres
why: new
---
> We wrote this one on 25 December, looking back through the project's own log.

A leaderboard is poor company. There's a name and there's a time, and the time is better than yours. That's the whole conversation.

## 10 December: ghosts

So first we added ghosts. Every best lap is kept as a recording, and you can pick anyone on the board and chase a see-through copy of their car.

By default you get the person just ahead of you, not the fastest in the world. Chasing someone who's half a second quicker is the best thing in the game. Chasing someone who's eleven seconds quicker is watching a car leave.

## 14 December: people

Four days later the cars were real. Up to 64 people share one city. If you're new, we put you in the fullest room that still has space, because the whole point was not being alone.

For the curious: your place is sent four times a second when somebody's near and hardly at all when nobody is. What you see of the others is about a third of a second old, drawn as a smooth curve. The six nearest cars get everything, turning wheels and brake lights included. Further out they're simpler, and beyond 800 metres you're a dot on a map. Sorry.

## Things we left out

**Crashing into each other.** You drive straight through. With real network delay the crash would happen in two different places at once, and one of you would write to us, and you'd be right.

**Chat.** We've met the internet.

**Remembering where you've been.** Others see you while you drive, and then it's gone. We don't store it.

## "There's nobody here"

The day after, a message came in: the live city is empty.

We checked the server. Fine. We checked the drawing. Fine. And then we found the other player, alive and well, on the far side of town. Two people in a city of several hundred square kilometres, each quite sure they were alone.

It would be a sad little film. Instead it became a feature: far-away drivers now sit on the edge of your map, and there's a list of who's in the city, with a button that takes you to them.

## 19 December: football

The first real game between players. Two teams, one ball, the actual stadium. There's no referee computer. The ball belongs to whoever touched it last, which is also how it worked in the schoolyard.
