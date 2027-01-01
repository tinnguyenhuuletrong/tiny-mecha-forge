---
title: What is this
description: A harness that lets an AI agent build small, animated, breakable robots by writing TypeScript.
sidebar_position: 1
slug: /
---

Tiny mecha forge helps an AI agent build **small robots with big heads**. The agent writes a TypeScript file. The forge turns it into a 3D robot that already walks, fights, breaks apart and, if you like, folds into a ship or a tank.

![The same run, nine robots](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/one-skeleton.gif)

**For whom?** For people who have an AI subscription and want a tiny mecha for a game, a video or just for fun. You bring the idea, your AI agent does the work. You do not need to know 3D modelling.

That is one run animation on nine robots. Nobody animated them one by one.

## The problem

Ask an AI for a 3D robot and you often get this:

```text
   "make me a robot"
          |
          v
   +-------------+      floating arm?      nobody told it
   |  500 lines  |      wrong scale?       nobody told it
   |  of 3D code |      ugly face?         it never looked
   +-------------+      no animation       start again
```

The model is not stupid. It works **blind**. It has no ruler, no eyes and no skeleton.

## The idea

A **harness** is everything around the model that makes good work easy. We give it four things:

```text
        1. A SMALL LANGUAGE          2. A SHARED BODY
        "a box on the chest,         32 bones, all moves,
         32 wide, colour teal"       done once, for all
                  \                    /
                   \                  /
                    +----------------+
                    |    THE MODEL   |
                    +----------------+
                   /                  \
                  /                    \
        3. A RULER                   4. EYES
        "cuts 5u into the head,      pictures from all sides,
         move it 2u up"              in every pose
```

The model keeps the fun part: the idea and the shapes.

## What you get

|                     |                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| **Mechs**           | Whole robots. A falcon, a castle, a lighthouse, a cello player...                                         |
| **Creatures**       | Another body: [an ox, a bird, a monster](guides/make-a-creature.md), with bones and moves of their own    |
| **Modules**         | Guns, blades, shields, rockets, boosters, drones. Each has a slot and a size, so it plugs into every mech |
| **Refits**          | Mix the armour of one mech with the legs of another                                                       |
| **Moves**           | Walk, dodge, cut, stab, shoot... Each robot gets [those that fit](guides/moves.md) what he carries        |
| **Breakable parts** | Every piece comes off. A bare frame is below                                                              |
| **Ship and tank**   | A robot can fold into a ship or a tank, part by part                                                      |
| **GLB files**       | For Unity, Godot, Unreal, Blender or three.js                                                             |

## Originals only

This is a fan's learning project, not for sale. Every robot here is an original design. We use the _style_ of the genre (big head, short legs, thick plates). We do not copy any machine from a film, game or model kit, and the agent is told not to either.

## Who made this

[Claude Code](https://claude.com/claude-code) did most of the work: the code, the robots, the tests and these docs. Tin Nguyen had the idea, set the direction, and said what was wrong.

## Where to go next

- [Make it with an AI](guides/make-with-ai.md): **start here.** Which AI, and what to type.
- [The six words](getting-started/concepts.md): bone, region, slot, module, refit, mode.
- [Quickstart](getting-started/quickstart.md): the same by hand, to see what your AI does.
- [One robot, minute by minute](how-it-works/journey.md): a real agent at work, from its log.
- [Make a creature](guides/make-a-creature.md): four legs, wings, or a big tail.
- [The moves](guides/moves.md): every animation, and what a game AI is told.
- [The loop](how-it-works/loop.md): all that the harness gives, limits, checks and answers.
- [Why the harness is like this](how-it-works/harness.md): the reason this project exists.
- [What comes next](next.md): the roadmap.
