---
title: Make it with an AI
description: What to type, what the agent does, and how to help it.
---

## With Claude Code

Open this folder in Claude Code and say what you want:

```text
Make a new mech: a lighthouse that turns into a boat.
```

```text
Make a scythe for Rampart. It should look like it belongs in a castle.
```

```text
Kestrel looks too thin. Bigger shoulders and heavier feet.
```

The file `.claude/skills/chibi-mecha/SKILL.md` teaches the agent the rest. You do not need to explain bones or slots.

## With another AI

Give it these files, in this order:

1. `.claude/skills/chibi-mecha/SKILL.md`: the way of working
2. `docs/reference/blueprint.md`: the language
3. `docs/reference/genre.md`: what makes the style
4. `mechs/kestrel.ts`: a good example

It must be able to **run commands** and **open pictures**. An AI that cannot see the pictures can still build something correct, but not something beautiful.

## What the agent does

```text
        +--------------------------------------------+
        |                                            |
        v                                            |
   write / edit --> bun check --> inspect --> shot --+
                       |             |          |
                    "no bone      "cuts 4u     it LOOKS
                     called        into the    at the
                     haed"         chest"      picture
```

Three to six rounds is normal. In [our tests](../how-it-works/trials.md) a robot took 3 to 6 minutes.

## How to help it

| Do                                                                    | Why                                             |
| --------------------------------------------------------------------- | ----------------------------------------------- |
| Start from a thing that is **not** a robot: a kettle, a crab, a train | You get a robot nobody has seen                 |
| Say the job: scout, guard, diver                                      | The job decides the shape                       |
| Say one thing to change at a time                                     | It can compare before and after                 |
| Send a picture of what you do not like                                | "The face is flat" is good. A picture is better |
| Ask for a second pass on the **head**                                 | The head is what people remember                |

If you show a picture of a famous robot, the agent will ask what you like about it, and then use that in a new design. It will not rebuild the famous one.
