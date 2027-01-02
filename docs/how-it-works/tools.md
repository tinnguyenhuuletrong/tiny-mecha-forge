---
title: The tools
description: Every command of the harness, when to use it, and what it says.
---

Your agent runs these. You can run them too.

```text
   new  -->  WRITE  -->  bun check  -->  inspect  -->  shot  -->  LOOK  -->  export
              ^                                                     |
              |          the words       the thing     the look     |
              +-----------------------------------------------------+
```

<!-- commands: written by `bun run docs` from tools/help.ts. Do not edit. -->

## First

Once, after you clone.

| Command         | What you get            |
| --------------- | ----------------------- |
| `bun run setup` | makes the pictures work |

## See

For people.

| Command       | What you get                                               |
| ------------- | ---------------------------------------------------------- |
| `bun run dev` | the hangar at http://localhost:5173, reloads when you save |

## Make

A start file that is right already.

| Command                                      | What you get                                                  |
| -------------------------------------------- | ------------------------------------------------------------- |
| `bun run new mech <name>`                    | a plain block on every bone, ready to reshape                 |
| `bun run new creature <name> <body>`         | the same on another body: beast, bird, monster                |
| `bun run new module <name> <slot> <S\|M\|L>` | gun, blade, arm (shield), shoulder, back... of the right size |
| `bun run new loadout <name> <mech>`          | a refit of a mech                                             |
| `bun run new effect <name>`                  | fire, smoke, sparks: a burst that works, ready to change      |

## Check

In this order.

| Command                  | What you get                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------- |
| `bun check`              | types: wrong bone, slot, key or colour                                              |
| `bun run inspect <name>` | the built thing: floats, clashes, too big, hidden                                   |
| `bun run shot <name>`    | one sheet to judge it by, in out/<name>/review.png. Then LOOK at it                 |
| `bun run verify`         | what your change touches: designs, moves, game files, pages. Run it before a commit |
| `bun run verify:all`     | the same for every design. GitHub does it every night                               |

## Use

The files you take away.

| Command                         | What you get                                                             |
| ------------------------------- | ------------------------------------------------------------------------ |
| `bun run export <name> --one`   | game GLB: one mesh, low poly, 3 levels of detail                         |
| `bun run export <name> --parts` | game GLB: the same, but the parts still break off                        |
| `bun run export <name>`         | the full model, for Blender                                              |
| `bun run export <effect>`       | one effect. A robot brings his own: .fx.json and .fxpack next to the GLB |
| `bun run export --clips`        | every shared move, without a robot                                       |
| `bun run build`                 | the hangar as one file, dist/index.html                                  |

## Docs

For people who change the forge.

| Command                         | What you get                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| `bun run site`                  | this project's website at http://localhost:3000                                         |
| `bun run docs`                  | the pages and pictures that come from the code                                          |
| `bun run fx`                    | fx/fx.wasm, the effect player for games (needs Swift)                                   |
| `bun run film [name]`           | the short films (needs ffmpeg)                                                          |
| `bun run films [put]`           | gets the films of the docs, which are not in git. `put` sends new ones                  |
| `bun run log <agent.jsonl>`     | what an agent did: time, time it waited for tools, tokens, and which messages came back |
| `bun run advice [seed] [cases]` | is the advice true? Breaks good robots, does what `inspect` says, and counts            |

<!-- /commands -->

## How to read `inspect`

```text
   mech tocsin: builds, 1 warning(s)
     warn   In "dodge-right" at 0.21s, "bell" cuts 8.8u into "shoulderhead".
            Add [0, 1, 0] to the "pos" of "bell":
            tried, and it clears this pair in every clip.
     next   bun run shot tocsin   then open the picture
```

`error` must be fixed. `warn` is measured. `look` is a hint, so open the picture and decide. `next` is the next command. More about the answers: [The loop](loop.md#4-what-it-answers).

It plays only the moves this robot has. A robot with a sword is not judged in `shoot`.

## The sheets of `shot`

A sheet is one picture with many views. You can ask for more than one:

```bash
bun run shot kestrel motion break
```

<!-- sheets: written by `bun run docs` from tools/help.ts. Do not edit. -->

| Sheet                  | What it shows                                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `review`               | shape, face, back, and your round before. The default for a mech and a creature                                                                       |
| `hero`                 | one big picture, to show to people                                                                                                                    |
| `turn`                 | all sides. The default for a module                                                                                                                   |
| `clay`                 | all sides without paint: judge the shapes                                                                                                             |
| `silhouette`           | black on white: can you still tell what it is?                                                                                                        |
| `rts`                  | small, from above, on grass, each form, in colour and in black: for a strategy game. Of a mech                                                        |
| `head`                 | the head from four sides                                                                                                                              |
| `motion`               | every move he has, at its key moment                                                                                                                  |
| `strip:<move>`         | eight moments of one move, such as strip:thrust                                                                                                       |
| `fx`                   | his effects, each on him, in a move that plays it. fx:shoot shows one move. Behind it @front, @back, @wide, @rts, or for a great move @far and @plain |
| `mode`                 | half-way, and the ship or the tank from all sides. Of a creature: its thing, with the mould over it                                                   |
| `break`                | the armour comes off, piece by piece                                                                                                                  |
| `sockets`              | where add-ons plug in on a mech                                                                                                                       |
| `close:<bone or slot>` | one place from near. In a form: close:head@tank                                                                                                       |
| `game`                 | the game files, loaded back, at each level of detail                                                                                                  |

<!-- /sheets -->

`on:<mech>` paints a module in the colours of a mech. `without:<slot>` leaves a slot empty: `bun run shot rampart motion without:arm.L`.
