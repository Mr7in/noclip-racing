---
title: The rules the AI agents work by
date: 2026-12-25
guide: 3
summary: Several AI models work on one city at the same time. These are the written rules that stop them from undoing each other, guessing, or marking their own homework.
cover: landmarks-after
used: Claude as builder and integrator; ChatGPT, Grok and Cursor agents as contributors; Gemini for pictures; Written rule files that every agent reads before it starts
---
Tallinn Racing has no programmers in the usual sense. AI agents write the code, build the map and run the tests. People drive the result, say what is wrong and make the decisions. In the first four weeks that came to more than 900 commits.

Speed was never the problem. Agents forget what was decided last week, they trust their own work, and they will happily fix one place forty times. So the project runs on rules, in plain text, that every agent reads before it touches the matching part.

## Who does what

- **One integrator.** One AI reviews what the others propose and is responsible for the whole.
- **Contributors.** Other models find faults and propose fixes, one topic at a time.
- **People decide.** An agent's suggestion never becomes a decision by itself.

An agent may reverse another agent's fix only with evidence: a date, a source, a picture. That rule exists because of a railway viaduct that was read as a level crossing one day and as a viaduct again the next.

## The life of one fault

{{ui Loop}}

## The constitutions

When the same kind of mistake keeps coming back, we stop fixing it and write down how the thing must be built. We call these constitutions. There are four large ones so far.

**The map.** What "matches real life" means and how it is measured. Road widths and markings come first, then bridges, signs, buildings. An object with no verified source may be a guess, but it has to be marked as a guess in the data.

**Roads.** A road is laid by its class. The photo corrects the lines, it does not decide whether they exist, because a photo can have a truck parked on them.

**Viaducts.** Twelve articles, each with its own measurement. A ramp is as wide as the real one. The deck and the ramp are one road. [Haabersti](/blog/haabersti) is where they came from.

**Places.** How a detailed square or shopping centre may enter the world without stopping the frame. [Freedom Square](/blog/freedom-square) is where that came from.

## Rules that apply to everything

- 60 frames a second on every device is the goal every change is held to.
- Look at the real place before you build it.
- Fix the cause, then write a test that would have caught it.
- The builder does not grade the look of its own work.
- Say what was not checked.

The last one matters most. An AI is good at sounding finished. A line that says "not tested on a phone" is worth more than a paragraph that says it works.
