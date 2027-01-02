---
title: The loop
description: Everything the harness gives an agent, everything it limits, checks and answers. The full list.
---

An AI model alone writes a robot once, blind. In a **loop** it writes, gets an answer, and writes again.

There are three loops, one inside the other:

```text
 +-- 3. THE HARNESS LOOP ------------- days -----------------------------+
 |   we read the agents' logs, and fix the tools                         |
 |                                                                       |
 |   +-- 2. YOUR LOOP ---------------- minutes ----------------------+   |
 |   |   you look at the picture and say what is wrong               |   |
 |   |                                                               |   |
 |   |   +-- 1. THE AGENT'S LOOP ----- seconds ------------------+   |   |
 |   |   |                                                       |   |   |
 |   |   |   write --> check --> inspect --> shot --> LOOK --+   |   |   |
 |   |   |     ^                                             |   |   |   |
 |   |   |     +---------------------------------------------+   |   |   |
 |   |   +-------------------------------------------------------+   |   |
 |   +---------------------------------------------------------------+   |
 +-----------------------------------------------------------------------+
```

The **harness** is everything in these boxes that is not the model. It does four things:

```text
   GIVES            LIMITS            CHECKS            ANSWERS
   what is hard     what must         what can be       with words that
   and boring       not vary          measured          say what to do
```

You want to see it work first? Read [one robot, minute by minute](journey.md).

## 1. What it gives

The agent never has to make these:

| Given                    | What that saves                                                                 |
| ------------------------ | ------------------------------------------------------------------------------- |
| A skeleton of 32 bones   | No rig to build. Every robot fits every move                                    |
| The moves                | Walk, run, cut, shoot... [those that fit what he carries](../guides/moves.md)   |
| A frame under the armour | When a part breaks off, there is a robot under it                               |
| 8 ready shapes           | Boxes, barrels, helmets, hoses, with one line each                              |
| Free shapes, with makers | `skin`, `cut`, `inlay`, `hull`... for any form the eight cannot say             |
| Slots with sizes         | Weapons find the armour and sit on it by themselves                             |
| Two-hand holds           | "The second fist closes here." Both arms are solved                             |
| The staging of a fold    | Hide the gun, leap, fold, come out, land. The agent only says where parts go    |
| The time of a fold       | From the mass of the robot and of each part. The same for the kick of a big gun |
| Start files              | `bun run new` writes a block in the right place, with the limits next to it     |
| Good examples            | Robots in `mechs/` to read, a [gallery](../reference/gallery.md) of what exists |
| Export                   | Closed skins, one material, three levels of detail                              |

And two texts: a short [skill](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/skills/chibi-mecha/SKILL.md) (how to work) and the [blueprint](../reference/blueprint.md) (the words).

## 2. What it limits

A limit is good when it takes away a choice that has one right answer.

| The agent cannot                                     | Because                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------ |
| change the skeleton or the shared moves              | all robots share them                                        |
| name a bone, slot, colour or key that does not exist | TypeScript says no at once                                   |
| put a big gun in a small slot                        | each slot has a room for S, M and L                          |
| leave a shape open                                   | you could look into it, and a game shows holes               |
| let a part of the body appear or vanish in a fold    | then it is a trick, not a transformer                        |
| become a tank without wheels                         | a form has slots that must be filled                         |
| copy a machine from a film or a kit                  | it is not ours. This one is a rule in the skill, not a check |

The numbers. A `u` is about 1/100 of the height of a robot:

<!-- limits: written by `bun run docs` from src/limits.ts. Do not edit. -->

| Limit        | Of what                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 30000        | triangles in a mech, with its gear                                                                                            |
| 42000        | triangles in a mech with parts of other mechs                                                                                 |
| 8000         | triangles in a weapon, a pack or another module                                                                               |
| 260          | solids in a mech                                                                                                              |
| 4000         | triangles in one free shape                                                                                                   |
| 0.28 to 0.45 | share of the height that is head: this is what makes it chibi                                                                 |
| 75           | u from the middle, for armour. Past it, it leaves the camera                                                                  |
| 1            | u that a part may stick out of its room before anybody complains                                                              |
| 4.5          | u that two parts may cut into each other in a move. Real model robots rub a little too                                        |
| 7            | u that two parts may pass through each other in the middle of a fold                                                          |
| 0.2          | share of a part that must show outside the body in a form, such as the gun of a tank                                          |
| 4            | u of air between the head and the body when the robot stands still. More, and the head floats                                 |
| 1.5          | u that the hull of a tank may be higher than the underside of its turret. More, and they cut each other when the turret turns |
| 1.5          | u that armour may be away from everything else in a fold. More looks thrown, not hinged                                       |
| 3.5          | u that a side of a folded creature may be off its mould, in or out                                                            |
| 80           | percent of each side of a folded creature that must be as flat as that                                                        |
| 0.12         | share of a bone of a folded creature that shows: with less it is packed inside, and none of it should show                    |
| 8            | u that a thin thing may stand out of the outline of the mould                                                                 |
| 0.05         | share of a side of a folded creature that may be a hole or a lump in its outline                                              |
| 5            | solids in a mould: it is the plain drawing of a thing, not a copy of the creature                                             |
| 2000         | triangles in a mould                                                                                                          |
| 6            | u that the joints of a creature move in a fold, in the middle. With less it has not become another thing                      |
| 4            | u that a part of a creature may be away from everything else in a fold                                                        |
| 0.05         | share of a shield that may sit inside other parts when the robot stands still                                                 |
| 0.35         | share of the eyes that a weapon may hide                                                                                      |

<!-- /limits -->

**Free** is everything else: the idea, the silhouette, every shape, every colour, the weapons, the way it folds.

## 3. What it checks

Four gates, from quick to slow ([all commands](tools.md)). Each one finds what the one before cannot:

```text
   bun check       at once   the WORDS     is there a bone called "haed"?
      |
   inspect         seconds   the THING     does it float, cut, hide, stick out?
      |
   shot            seconds   the LOOK      only the agent's own eyes
      |
   verify          longer    WHAT YOU TOUCHED   its moves, its game files, and the pages
```

`inspect` builds the robot, plays **every move he has**, looks for clashes 20 times a second, and measures:

```text
  FLOATS                CLASHES               TOO BIG              HIDDEN

   [plate]               ____                 +- size M -+         +-------+
      ^  gap            |head|                |  [gun====|==>      | [eye] |
   ~~~~~~~~~            |  [pack]             +----------+         +-------+
   [ body ]             |____|                sticks out           nobody will
   touches nothing      in "jump" at 0.6s                          see it
```

| Check                 | What it finds                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| **Values**            | a wrong number, a missing key, a colour that is not in the palette                                   |
| **Free shapes**       | not closed, too heavy                                                                                |
| **Floats**            | a part that touches nothing: how far, and what it could touch                                        |
| **Seams**             | a part that touches its body with one corner only                                                    |
| **Flicker**           | two colours in one plane, where a camera can see them in some move                                   |
| **Shoulder**          | an arm that comes out through a thin shoulder plate, with what he carries                            |
| **Inner head**        | a helmet with no room to hide the head under it                                                      |
| **Hidden**            | a part that is nearly all inside others                                                              |
| **Proportions**       | the head is too small or too big, the feet hover or sink                                             |
| **Size**              | a module that does not fit its slot, or has nothing at its plug                                      |
| **Second hand**       | a weapon where the other fist cannot reach                                                           |
| **As it stands**      | a shield cut in two or off the arm, a weapon over the eyes                                           |
| **Clashes in motion** | which move, which second, how deep. The armour swings while it looks                                 |
| **Blows**             | a blow that passes beside an enemy right in front: your game would miss him                          |
| **The floor**         | anything held or worn that cuts into the ground: a sword, a cape, a pole                             |
| **The fold**          | what goes through what and when, armour that looks thrown, guns that point backward                  |
| **The ship**          | too tall to look like a ship, goes through the ground in a move, the robot's head looks out in front |
| **Weight**            | too many triangles or solids, and which parts are the heaviest                                       |

**It cannot see** a boring face, ugly colours, or an idea that is not clear. No number says "beautiful". For this there is `shot`: one sheet with the black shape, the face, the back, and **your round before**, side by side.

It lets some things pass. Two parts may rub up to 4.5u, as in a real model kit. Neighbours, for example a knee and a skirt, may overlap. A robot is judged only in [the moves he has](../guides/moves.md#who-gets-which): nobody slashes with a gun.

It judges each design with the gear its author gave it. That is all we promise: the robot as designed is good. In the hangar the **Crazy mix** tab puts any shoulder with any shield. We do not test a mix, and the page says so: you are the tester.

## 4. What it answers

Each line has a kind, so the agent knows how serious it is:

```text
   error   it cannot work          fix it, there is no way around
   warn    a measured fault        fix it. A few can be meant: then say why in "note"
   look    it may be a slip        open the picture and decide
   next    the next command        so nobody has to guess
```

And each line says **what to do**:

```text
   In "run" at 0.45s, "gauntlet" cuts 4.8u into "sideskirt".      where, when, how much
   Add [1, 0, 0] to the "pos" of "gauntlet":                      what to change
   tried, and it clears this pair in every clip.                  it is sure to work
```

"Tried" is true: the checker makes the change, plays all moves again, and prints it only if it works, hides no other part, and takes nothing off the body. One answer has one move for each part, so two moves never add up. A line for a part that moves already says: do that first, then look again. `bun run advice` [counts how often this is true](trials.md#the-advice-tested-without-an-agent).

| When                      | The harness                                                  |
| ------------------------- | ------------------------------------------------------------ |
| something is broken       | makes the picture anyway, so the agent is not blind          |
| ten lines have one reason | prints one line: move the whole thing                        |
| it is not sure            | says nothing. A false alarm costs more than a missed fault   |
| the shapes are plain      | says nothing: that is for the eyes, on the picture           |
| all is clean              | says which picture to look at next. Clean does not mean good |

Why it is like this: [the six rules we learned](harness.md#six-rules-we-learned).

## The outer loop

```text
   a new agent works --> its log --> bun run log --> which line came back 18 times?
          ^                                                      |
          +------------ better message, better tool <------------+
```

A line that comes back again and again is not a bad agent. It is a message that does not work. All rounds are in [what the tests showed](trials.md).
