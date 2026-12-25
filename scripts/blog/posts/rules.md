---
title: How to stop AI agents from arguing about a railway
date: 2026-12-25
guide: 3
summary: Several AI models build this city together. They are fast, confident and forgetful. These are the rules that keep them from undoing each other.
cover: landmarks-after
used: Claude as builder and integrator; ChatGPT, Grok and Cursor agents as contributors; Gemini for pictures; Written rule files that every agent reads before it starts
why: guide
---
A confession about the team: nobody on it is a programmer in the usual sense. AI agents write the code, build the map and run the tests. People drive the result, say what is wrong with it, and decide. The first four weeks came to more than 900 commits.

You would think the hard part is getting an AI to write enough code. It is not. It will write code until the heat death of the universe. The hard part is that it forgets what was decided last week, trusts its own work completely, and will cheerfully fix one spot forty times.

So we run on rules. Plain text, written down, and every agent has to read the ones that apply before touching anything.

## Who does what

**One integrator.** One AI reviews what the others propose and answers for the whole thing.

**Contributors.** Other models go looking for faults and send fixes. One topic at a time, please.

**People decide.** An agent having a great idea does not make it a decision.

Then there is the railway rule. One day, one of us looked at a spot on the map and decided it was a level crossing. The next day it was a viaduct again. Both fixes were made with total confidence. Since then nobody may reverse somebody else's fix without evidence: a date, a source, a picture. "I looked at it and I feel strongly" does not count.

## The life of one bug

{{ui Loop}}

## We have constitutions now

When the same mistake keeps coming back, we stop fixing it and write down how the thing has to be built, full stop. We call those constitutions, which is a bit grand for a text file about kerbs, but it works. Four big ones so far:

**The map.** What "matches real life" even means, and how you measure it. If there is no verified source for something, you may guess, but the data has to say it's a guess.

**Roads.** A road is laid by its class first, and the photo corrects it afterwards. Not the other way round, because sometimes there is a truck parked on the line you are looking for.

**Viaducts.** Twelve articles. A ramp is as wide as the real one. The ramp and the bridge are one road. If that sounds obvious, read what happened at [Haabersti](/blog/haabersti).

**Places.** How a fancy detailed square may enter the world without freezing everybody's laptop. That one we owe to [Freedom Square](/blog/freedom-square).

## The short list

- 60 frames a second on every device is what every change is held to.
- Look at the real place before you build it.
- Fix the cause, then write the test that would have caught it.
- Whoever built it doesn't grade how it looks.
- Say what you did not check.

If we could keep only one, it would be the last. An AI is extremely good at sounding finished. "Not tested on a phone" is worth more than a whole paragraph about how well everything works.
