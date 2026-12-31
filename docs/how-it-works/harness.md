---
title: The harness
sidebar_label: Why it is like this
description: What we give the model, what we take away, and why. The main idea of this project.
---

This project is about robots, but really it is about this question:

> **What do you put around an AI model, so that it does good work by itself?**

That thing around the model is the **harness**. This page says **why** it is like this. [The loop](loop.md) lists all that is in it, and [one robot, minute by minute](journey.md) shows it at work.

## The whole picture

```text
                        THE PERSON
                  "a lighthouse that turns
                       into a boat"
                             |
   +-------------------------v--------------------------+
   |  README.md          the door: which job is it      |
   |  SKILL.md           how to work                    |
   |  docs/reference     the words it may use           |
   |  mechs/*.ts         good examples to read          |
   +-------------------------+--------------------------+
                             |
                             v
                     +---------------+
          +--------->|   THE MODEL   |
          |          +-------+-------+
          |                  | writes TypeScript
          |                  v
          |     +------------+-------------+
          |     |        bun check         |  "no such bone"
          |     +------------+-------------+
          |                  v
          |     +------------+-------------+
          |     |        inspect           |  "cuts 5u into the chest,
          |     +------------+-------------+   move it 2u up"
          |                  v
          |     +------------+-------------+
          |     |         shot             |  a picture
          |     +------------+-------------+
          |                  |
          +---- fix it ------+
                             |  good?
                             v
                        robot.glb
```

## Six rules we learned

### 1. Speak a language the model knows

We do not have our own file format. The model writes TypeScript. It has seen a lot of TypeScript. And the compiler finds a wrong name at once, before anything is built.

### 2. Do the hard, boring work once

```text
   without a shared body            with a shared body

   robot A: bones + moves           bones + moves (once)
   robot B: bones + moves             |-- robot A: only armour
   robot C: bones + moves             |-- robot B: only armour
                                      '-- robot C: only armour
```

A model is bad at animation numbers. So it never writes them.

### 3. Take away choices that have one right answer

Where does a shield sit on a round shoulder? There is a right answer, so the computer finds it: it feels for the armour and puts the plug there. The model decides only things where taste matters.

### 4. Say what to DO, not only what is wrong

```text
   bad:    Error: collision detected
   better: In "run" at 0.07s, "rim" cuts 5.5u into "wing".
           Move "rim" toward +z.
   best:   In "run" at 0.07s, "rim" cuts 5.5u into "wing".
           Add [0, 0, 1.5] to the "pos" of "rim":
           tried, and it clears this pair in every clip.
```

We had the middle one first. The direction was sometimes wrong, and an agent followed it four times without result. **So the checker now tries the move itself before it prints it.** It is cheap: the computer tries 30 moves while a model thinks about one. One round of this took the clash lines from about 40 for each agent to about 15.

### 5. A false alarm is worse than a missed error

A person ignores a wrong warning. A model tries to fix it, again and again, and breaks good things on the way. So each check has some slack, and if a check cannot be sure, it stays quiet.

### 6. Measure what you can. Look at the rest

```text
   THE RULER (inspect)               THE EYES (shot)
   floats in the air?                is the face boring?
   two parts cut each other?         can I tell it is a teapot?
   too big for its slot?             is the back empty?
   feet on the floor?                do the colours fight?
```

No number says "beautiful". So the agent must open the picture. A robot can pass every check and still be ugly. We saw this happen: read [What the tests showed](trials.md).

## And one trap

When you give a model a **number**, it goes for the number. We once printed "the head has 9 solids, the finished mechs have 11 or more". A model added small parts and rivets until the line went away. The robot was not much better.

Then the line said what was missing, with no number. But it still counted in secret, and an agent wrote: "the tool kept asking for more". **So we deleted it.** Plain is for the eyes, not for the ruler.

Every check you add will be used as a goal. So ask: _if it does only what I measure, do I get what I want?_
