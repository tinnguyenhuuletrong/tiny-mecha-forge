---
title: The checker
description: What inspect measures, and what it leaves to your eyes.
---

```bash
bun run inspect kestrel
```

It builds the robot, plays **every move**, and measures.

```text
   error   it cannot work          fix it, the build stops
   warn    a measured fault        fix it, or know why it is fine
   look    it may look plain       open the picture and decide
```

## What it measures

```text
  FLOATS                CLASHES               TOO BIG              HIDDEN

   [plate]               ____                 +- size M -+         +-------+
      ^  gap            |head|                |  [gun====|==>      | [eye] |
   ~~~~~~~~~            |  [pack]             +----------+         +-------+
   [ body ]             |____|                sticks out           nobody will
   touches nothing      in "jump" at 0.6s                          see it
```

| Check                 | Says                                                          |
| --------------------- | ------------------------------------------------------------- |
| **Floats**            | which part, how far, and the nearest part it could touch      |
| **Clashes in motion** | which move, which second, how deep, and which way to move it  |
| **Proportions**       | the head is too small or too big for the style                |
| **Size**              | the module does not fit its slot, or a smaller size is enough |
| **Free shapes**       | outside the room of the bone, not closed, or too heavy        |
| **Hidden**            | most of the part is inside others                             |
| **Floor**             | feet that hover or sink, or a gun that cuts the floor         |
| **The fold**          | in a transformation, which part goes through which, and when  |

## Slack

Real model robots have parts that rub a little. So a clash under **4u** is let pass. Joints next to each other may overlap. A gun is not judged in `slash`: nobody slashes with a gun.

Why so kind? Because of [rule 5](harness.md#5-a-false-alarm-is-worse-than-a-missed-error).

## What it cannot see

- If the face is boring.
- If the colours are ugly.
- Two flat faces in exactly the same place. They flicker. Keep them 0.3u apart.

For these: `bun run shot kestrel turn head motion`, and look.
