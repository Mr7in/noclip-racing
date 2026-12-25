---
title: Letting other people in
date: 2026-12-14
order: 4
summary: First the ghosts of other drivers, then the drivers. How a city for one became a city for many, and what we left out on purpose.
cover: tower
used: Recordings of best laps, ten points a second; WebSocket rooms that sleep when nobody speaks; Positions sent four times a second and smoothed; Light copies of cars beyond 150 metres
---
> Written on 25 December from the project's own log.

A leaderboard is a poor kind of company. You see a name and a time, and neither tells you where you lost it.

## 10 December: ghosts

Each best lap is kept as a recording. Now you can pick any driver on the board and follow a transparent copy of their car. The default is the person just ahead of you, not the best in the world. Chasing somebody half a second faster is fun. Chasing somebody eleven seconds faster is a car that leaves.

## 14 December: the live city

Four days later the cars were real people. Up to 64 share a room. New drivers go to the fullest room that has space, because an empty city is what we were trying to avoid.

- A car's place is sent four times a second when somebody is near, and rarely when nobody is.
- What you see is about a third of a second old, drawn as a smooth curve between the points.
- The six nearest cars are complete, with turning wheels and brake lights. Those further away are light copies, and beyond 800 metres a dot on the map.

## Left out on purpose

**Collisions.** Cars pass through each other. With the delay of a real network, a crash would happen in two different places at once, and one of the two drivers would be right to complain.

**Chat.** There is none.

**Your position.** It is shown to others while you drive and then it is gone. Nothing is stored.

## The day nobody was there

The day after, a message came in: the live city shows no one. The server was fine, the drawing was fine. The other driver was simply on the far side of town, and a dot outside the small map is not visible. Now a distant driver sits on the map's edge, and a list says who is in the city, with a button to drive to them.

## Football

On 19 December the first real game between players arrived. Two teams, one ball, the stadium. There is no referee computer. The ball belongs to whoever touched it last.
