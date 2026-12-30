---
title: The moves
description: Every animation, which robot gets which, and what a game AI is told about each one.
---

You never write an animation. Each robot gets a set that fits **what he carries**.

<video src="../../moves.mp4" poster="../../moves.jpg" width="100%" controls autoplay loop muted playsinline></video>

It does not play here? Open [the film](../assets/moves.mp4).

## Who gets which

```text
   he carries                     he gets

   nothing                        walk, run, boost, jump, dodge, guard, hit ...
   + a sword and a shield   -->   + slash, sweep, thrust, chop
   + a gun                  -->   + shoot, burst
   + rockets on his body    -->   + launch
   + the parts of a ship    -->   + to-ship, ship, ship-fire ...
   + the parts of a tank    -->   + to-tank, tank, tank-fire ...
```

So a robot with a sword and a shield has no `shoot`. It is not in the hangar's menu, not in his game file, and the checker does not test it. Give him a gun, and it comes by itself.

- **One hand or two?** The same names. If a weapon has a place for the second fist and that hand is free, he plays the two-handed version.
- **Left hand?** Then the left hand does it, as in a mirror.
- **A gun in each hand?** The right one fires.
- **Many barrels?** They share the shots: with four barrels, `launch` fires two and then two.
- **A staff** always stands upright, so it only gets `slash` and `chop`.

Look at one move, eight moments of it:

```bash
bun run shot rampart strip:thrust
```

## The list

A **loop** goes on until you stop it. Every other move starts and ends in the ready pose, if the text says nothing else. So you can play any move after any other.

<!-- moves: written by `bun run docs` from src/clips.ts and src/modes.ts. Do not edit. -->

**Move**

| Move          | What he does                                 | Seconds    |
| ------------- | -------------------------------------------- | ---------- |
| `idle`        | Stands ready and breathes.                   | 2.4, loop  |
| `walk`        | A heavy walk.                                | 0.96, loop |
| `run`         | Leans in and runs.                           | 0.6, loop  |
| `boost`       | Slides over the ground on its engines.       | 1.2, loop  |
| `jump`        | Up and down on the spot. The game moves him. | 1.2        |
| `dodge-left`  | A quick hop to his left.                     | 0.5        |
| `dodge-right` | A quick hop to his right.                    | 0.5        |

**Attack**

| Move     | What he does                                                        | Seconds | He needs       |
| -------- | ------------------------------------------------------------------- | ------- | -------------- |
| `slash`  | A cut from above, from his right to his left.                       | 0.9     | blade or staff |
| `sweep`  | A flat cut back, from his left to his right. Goes well after slash. | 0.85    | blade          |
| `thrust` | A stab straight ahead with a long step. It reaches farthest.        | 0.8     | blade          |
| `chop`   | Slow and heavy, from high above. For big enemies.                   | 1.15    | blade or staff |
| `shoot`  | Takes aim, fires once, rides the kick.                              | 0.8     | gun            |
| `burst`  | Three quick shots from a low stance.                                | 1       | gun            |
| `launch` | Braces, and all that he carries on his body fires twice.            | 1.3     | launcher       |

**React**

| Move       | What he does                                                | Seconds   |
| ---------- | ----------------------------------------------------------- | --------- |
| `guard`    | Behind the shield, or behind the weapon.                    | 1.6, loop |
| `hit`      | Takes a blow.                                               | 0.55      |
| `shutdown` | The power fails: down on one knee. It holds the last frame. | 1.6       |
| `victory`  | Weapon up. It holds the last frame.                         | 2         |

**Ship**

| Move             | What he does                           | Seconds   | He needs                 |
| ---------------- | -------------------------------------- | --------- | ------------------------ |
| `to-ship`        | The robot becomes a ship.              | 1.63      |                          |
| `ship`           | It hovers.                             | 2.4, loop |                          |
| `ship-roll`      | One full roll.                         | 0.8       |                          |
| `ship-boost`     | It gathers, then leaps ahead.          | 1.2       |                          |
| `ship-fire`      | The bow gun, once.                     | 0.6       | a gun in `ship-gun`      |
| `ship-fire-side` | The side guns, left and right in turn. | 1         | a gun in `ship-side-gun` |
| `from-ship`      | And back to the robot.                 | 1.63      |                          |

**Tank**

| Move            | What he does                                    | Seconds   | He needs                |
| --------------- | ----------------------------------------------- | --------- | ----------------------- |
| `to-tank`       | The robot becomes a tank.                       | 1.63      |                         |
| `tank`          | It stands, and the engine shakes it.            | 1.2, loop |                         |
| `tank-drive`    | It drives.                                      | 0.8, loop |                         |
| `tank-turn`     | The turret looks left and right.                | 2.4       |                         |
| `tank-fire`     | The cannon, once. The hull rocks on its wheels. | 1.1       | a gun in `tank-gun`     |
| `tank-fire-top` | The small gun on the turret, three quick shots. | 0.6       | a gun in `tank-top-gun` |
| `tank-ram`      | Backs up and runs into the enemy.               | 1.2       |                         |
| `tank-hit`      | Takes a blow.                                   | 0.7       |                         |
| `from-tank`     | And back to the robot.                          | 1.63      |                         |

<!-- /moves -->

## What a game is told

A game AI must know more than a name. Can I use this move? When does it hurt? How far away? When may I do the next thing?

```text
   thrust, 0.8 s

   0        0.31 0.32       0.44  0.5             0.8
   |---------|####|##########|-----|---------------|
    wind-up  danger                free: the next move may start
                  hit
```

| Fact     | Meaning                                                                                     | Who has it                    |
| -------- | ------------------------------------------------------------------------------------------- | ----------------------------- |
| `hit`    | the best single moment: the blow lands, or the first shot leaves                            | every attack                  |
| `danger` | from when to when the weapon hurts                                                          | blows                         |
| `reach`  | metres from the middle of the robot to the tip in that time. For `tank-ram`: to the front   | blows                         |
| `arc`    | degrees it sweeps over, `[right, left]`. 0 is straight ahead                                | blows                         |
| `shots`  | `at`: the second. `from`: the empty point where the shot starts, along its own `+z`         | moves that fire               |
| `free`   | from here on the next move may start. Before it only a hit should stop him                  | attacks, dodges, `ship-boost` |
| `form`   | `ship` or `tank`: only while he is one, or on the way. The robot's own moves have no `form` | moves of a ship or a tank     |
| `needs`  | what he must carry: `blade`, `staff`, `gun` or `launcher`. One of them is enough            | attacks of the robot          |

`reach` and `arc` are **measured** on this robot with this weapon. The same move reaches farther with a longer sword:

<!-- reach: written by `bun run docs`, measured. Do not edit. -->

| Robot    | Weapon                                 | `slash`            | `sweep`            | `thrust`           | `chop`             |
| -------- | -------------------------------------- | ------------------ | ------------------ | ------------------ | ------------------ |
| Caboose  | `spanner`, in one hand                 | 1.5 m, 2° to 42°   | 1.6 m, -90° to 4°  | 1.8 m, -29° to -5° | 1.5 m, -18° to 0°  |
| Lantern  | `sweep-oar`, a pole, both hands        | 1.6 m, -17° to 74° | 1.5 m, -70° to 55° | 1.8 m, -11° to -3° | 1.6 m, -18° to -4° |
| Sastruga | `lead-runner`, a long hilt, both hands | 2.0 m, -39° to 36° | 1.9 m, -72° to 51° | 2.1 m, -3° to 1°   | 2.0 m, 8° to 11°   |

<!-- /reach -->

Two things to learn from it: a thrust reaches farthest, and a long pole does **not** reach farther than a sword in one hand, because both fists stay near the chest.

These are the seconds:

<!-- times: written by `bun run docs` from src/clips.ts and src/modes.ts. Do not edit. -->

| Move             | `danger`     | `hit` | `shots`              | `free` |
| ---------------- | ------------ | ----- | -------------------- | ------ |
| `dodge-left`     |              |       |                      | 0.36   |
| `dodge-right`    |              |       |                      | 0.36   |
| `slash`          | 0.32 to 0.42 | 0.36  |                      | 0.5    |
| `sweep`          | 0.28 to 0.38 | 0.32  |                      | 0.48   |
| `thrust`         | 0.31 to 0.44 | 0.32  |                      | 0.5    |
| `chop`           | 0.48 to 0.58 | 0.52  |                      | 0.8    |
| `shoot`          |              | 0.267 | 0.267                | 0.5    |
| `burst`          |              | 0.267 | 0.267, 0.4, 0.533    | 0.7    |
| `launch`         |              | 0.4   | 0.4, 0.6             | 0.95   |
| `ship-boost`     |              |       |                      | 0.7    |
| `ship-fire`      |              | 0.1   | 0.1                  | 0.35   |
| `ship-fire-side` |              | 0.1   | 0.1, 0.25, 0.4, 0.55 | 0.7    |
| `tank-fire`      |              | 0.1   | 0.1                  | 0.6    |
| `tank-fire-top`  |              | 0.1   | 0.1, 0.2, 0.3        | 0.45   |
| `tank-ram`       | 0.33 to 0.5  | 0.4   |                      | 0.8    |

<!-- /times -->

How to use all this in code: [Let an AI fight with it](use-in-a-game.md#let-an-ai-fight-with-it).

## What there is not

- **Combos.** Play `slash`, then `sweep`, then `thrust`, each from the `free` of the one before. They are drawn to fit.
- **Aim, bank, climb.** Turn the robot, or the head of a tank, in your game.
- **Turning wheels.** Tracks do not roll. Add some dust.
- **Damage, cooldown, bullets.** Your game decides.
