---
title: Inside the code
description: From a TypeScript file to a robot on the screen, and which file does what.
---

```text
  mechs/*.ts      modules/*.ts      loadouts/*.ts        what you write: plain data
       \               |               /
        \              v              /                  creatures/*.ts on bodies/*.ts
         +------> src/build.ts <-----+<--- src/body.ts <------+
                       |                                 choose armour, seat modules,
                       |                                 mirror, copy, make the solids
        +--------------+---------------+
        |              |               |
        v              v               v
  src/validate.ts   viewer/        tools/export.ts
  the checker       the screen     the GLB file
        ^              ^               ^
        |              |               |
        +---- src/clips.ts, moves.ts, both.ts            the moves: who gets which
                       |
                src/skeleton.ts                          32 bones. Never changes
```

The folder `src/`, file by file:

<!-- files: written by `bun run docs` from the first sentence of each file. Do not edit. -->

| File                 | Its job                                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `src/body.ts`        | A body is data put together: its joints, how a pose becomes angles, its moves, which bones may rub, and how it stands  |
| `src/both.ts`        | Two hands on one weapon                                                                                                |
| `src/build.ts`       | Blueprint -> solid parts on bones -> one skinned mesh on the shared skeleton                                           |
| `src/checks.ts`      | The checks that are true of every body, a robot or a creature                                                          |
| `src/clash-ways.ts`  | The ways out of a clash, each one tried before it is told                                                              |
| `src/clash.ts`       | Which parts cut into each other, and in which move                                                                     |
| `src/clips.ts`       | The moves every mech shares                                                                                            |
| `src/effects.ts`     | Which effect plays when, and where: the cues of a robot or a creature, and the file a game reads them from             |
| `src/facts.ts`       | What a game must know about a move: how far a blow reaches, and how wide, measured on this robot with this weapon      |
| `src/flight.ts`      | The change from robot to form and back                                                                                 |
| `src/forge.ts`       | The authoring API                                                                                                      |
| `src/form-checks.ts` | The checks of a form: does the folded robot read as a ship or a tank, and does every part get there without harm?      |
| `src/frame.ts`       | The inner frame under every mech: joints, core, skull and fists                                                        |
| `src/free-form.ts`   | The other thing a creature can be: a suitcase, a mailbox, a stove                                                      |
| `src/free.ts`        | Free shapes: any mesh an author can make, in code or in a modelling program, baked into plain numbers                  |
| `src/game.ts`        | The model as a game wants it: few triangles, one material, three levels of detail                                      |
| `src/glb.ts`         | Reads a .glb for a "free" part                                                                                         |
| `src/leaks.ts`       | Is a mesh a closed solid?                                                                                              |
| `src/limb.ts`        | What a body in bodies/ draws its poses with: a trunk that leans, a limb that reaches for a point, a foot that walks    |
| `src/limits.ts`      | How far a design may go before a check speaks                                                                          |
| `src/loose.ts`       | Armour that hangs on a hinge does not move with the body: it comes late, swings past, and comes to rest                |
| `src/mass.ts`        | What a robot weighs                                                                                                    |
| `src/measure.ts`     | What the checks measure with: the points of a solid, where it is in a pose, and how deep two of them are in each other |
| `src/modes.ts`       | Transforming mechs                                                                                                     |
| `src/mould.ts`       | Does the folded creature look like the thing it says it is?                                                            |
| `src/moves.ts`       | The moves: every clip a robot can play, from what he carries, what he can become, and what he weighs                   |
| `src/pack.ts`        | Finishes a game model as one .glb: three small pictures hold every colour, and nothing is stored twice                 |
| `src/pose.ts`        | The pose language: how a move is written down, and how a pose becomes angles of bones                                  |
| `src/recoil.ts`      | The kick of a gun on a ship or a tank                                                                                  |
| `src/rig.ts`         | What the shared code must know of any body: its joints, and how long one "u" is                                        |
| `src/seam.ts`        | Where one solid meets another: pulls a loose edge onto the body, and measures the air that is left                     |
| `src/shapes.ts`      | The shape vocabulary                                                                                                   |
| `src/skeleton.ts`    | The one skeleton every mech shares                                                                                     |
| `src/slots.ts`       | What can come off a mech and what can go on it                                                                         |
| `src/stage.ts`       | The hobby-shelf look: soft key light, cool rim, painted backdrop, dark panel lines                                     |
| `src/types.ts`       | What an author writes                                                                                                  |
| `src/union.ts`       | Many solids that stick into each other become one closed skin: what is inside is gone, and every edge has two faces    |
| `src/validate.ts`    | Everything a blueprint can get wrong, said in words an LLM can act on                                                  |

<!-- /files -->

`effects/` has the recipes of fire and smoke, and `fx/` plays them: it does not know robots, so a game can copy that folder alone ([the spec](../reference/effect-engine.md)).

And around it: `tools/` has one small file for each `bun run` command (`bun run help` lists them) and the tests (`*.test.ts`), `viewer/` has the hangar page, the picture page and the film page.

## The checker

```text
   a robot                                 a creature
   src/validate.ts                         src/body.ts
   slots, shields, a big head              its feet, does it fall over
         \                                    /
          +---------> src/checks.ts <--------+       one list: CHECKS. Each check is a small function
          +---------> src/clash.ts  <--------+       what cuts into what, in which move
                           |
                           v
                   src/clash-ways.ts                 ways out, one small function each: ROBOT, BODY
                   tried first, then told
```

So a new check works for robots and creatures at once, and a new way out of a clash is one function and its name in a list.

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

A move is not a list of angles for 32 bones. It says what the body does:

```ts
{ armR: { fwd: 84, bend: 3 }, hips: { lean: 6 } }
```

A blow says even less: four poses and a pace. `blow()` in `src/clips.ts` adds the rest: the body goes first, the weapon hangs, falls and springs back.

```text
   poses    up -> hit -> sunk -> home
   pace     light: a short lift, a fast fall       (CHOP)
            heavy: a long lift, a fast fall        (BIG_CHOP)
```

Feet are solved onto the floor, so they do not slide or sink. For a weapon in two hands the move says where the **weapon** goes, and both arms are solved onto it.

## Rules for the code

They are in one place: [CONTRIBUTING.md](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/CONTRIBUTING.md#principles).
