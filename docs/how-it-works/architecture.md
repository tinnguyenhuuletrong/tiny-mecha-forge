---
title: Inside the code
description: From a TypeScript file to a robot on the screen, and which file does what.
---

```text
  mechs/*.ts      modules/*.ts      loadouts/*.ts        what you write: plain data
       \               |               /
        \              v              /
         +------> src/build.ts <-----+                   choose armour, seat modules,
                       |                                 mirror, copy, make the solids
        +--------------+---------------+
        |              |               |
        v              v               v
  src/validate.ts   viewer/        tools/export.ts
  the checker       the screen     the GLB file
        ^              ^               ^
        |              |               |
        +---- src/clips.ts, modes.ts, both.ts            the moves, the same for all
                       |
                src/skeleton.ts                          34 bones. Never changes
```

| File                           | Its job                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `src/types.ts`, `src/forge.ts` | The language: types and a few helpers                                                |
| `src/skeleton.ts`              | The 34 bones. Everything depends on them, so we do not change them for one mech      |
| `src/slots.ts`                 | Regions, slots, and the room for each size                                           |
| `src/shapes.ts`                | The eight ready shapes                                                               |
| `src/free.ts`, `src/glb.ts`    | Free shapes: any mesh, repaired and turned into plain numbers                        |
| `src/game.ts`, `src/pack.ts`   | The game export: closed skins (`src/union.ts`), one material, three levels of detail |
| `src/build.ts`                 | Data in, robot out                                                                   |
| `src/clips.ts`                 | The 12 moves, written as poses                                                       |
| `src/both.ts`                  | Two hands on one weapon                                                              |
| `src/modes.ts`                 | Transformations: stow, leap, fold, lock                                              |
| `src/validate.ts`              | The checker                                                                          |
| `viewer/`                      | The hangar page, the picture page, the film page                                     |
| `tools/`                       | One small file for each `bun run` command                                            |

## No weights to paint

In most 3D work the skin bends over the joints, and somebody must "paint" how much. Here each solid follows **one** bone. Robots are hard, so this is right, and a whole step is gone.

## Where does a module sit?

Every mech has other armour. The slot knows only a **line** from the bone outward. The builder walks along the line until it finds the armour:

```text
      bone                armour
       o- - - - - - - - ->|#|
                          |#|[module]     thin mech: sits here

       o- - - - - - - - - - - ->|###|
                                |###|[module]    fat mech: sits here
```

## Poses in plain words

A move is not a list of angles for 34 bones. It says what the body does:

```ts
{ armR: { fwd: 84, bend: 3 }, hips: { lean: 6 } }
```

Feet are solved onto the floor, so they do not slide or sink. For a weapon in two hands the move says where the **weapon** goes, and both arms are solved onto it.

## Rules for the code

- One source of truth. The docs in `docs/reference` are what the agent reads too. There is no second copy.
- The gallery page is written by `bun run docs`. A test fails if it is old.
- `bun run verify` runs types, format, tests, every design and the gallery. GitHub runs the same on every push.
