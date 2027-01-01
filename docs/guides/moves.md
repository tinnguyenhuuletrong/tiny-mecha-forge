---
title: The moves
description: Every animation, which robot gets which, and what a game AI is told about each one.
---

You never write an animation. Each robot gets a set that fits **what he carries**.

<video src="../../moves.mp4" poster="../../moves.jpg" width="100%" controls autoplay loop muted playsinline></video>

It does not play here? Open [the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/moves.mp4).

## Who gets which

```text
   he carries                     he gets

   nothing                        walk, run, boost, jump, dodge, guard, hit ...
   + a sword and a shield   -->   + slash, sweep, thrust, chop
   + a gun                  -->   + shoot, burst
   + rockets on his body    -->   + launch
   + a skill of his own     -->   + stomp, call, whirl or open: his great move
   + the parts of a ship    -->   + to-ship, ship, ship-fire ...
   + the parts of a tank    -->   + to-tank, tank, tank-fire ...
```

So a robot with a sword and a shield has no `shoot`. It is not in the hangar's menu, not in his game file, and the checker does not test it. Give him a gun, and it comes by itself.

- **One hand or two?** The same names. If a weapon has a place for the second fist and that hand is free, he plays the two-handed version.
- **Left hand?** Then the left hand does it, as in a mirror.
- **A gun in each hand?** The right one fires.
- **A palm in each hand?** Then he also has `palm-both`, and both shoot.
- **Many barrels?** They share the shots: with four barrels, `launch` fires two and then two.
- **A staff** always stands upright, so it only gets `slash` and `chop`.

Look at one move, eight moments of it:

```bash
bun run shot rampart strip:thrust
```

## The list

A **loop** goes on until you stop it. Every other move starts and ends in the ready pose, if the text says nothing else. So you can play any move after any other.

<!-- moves: written by `bun run docs` from src/clips.ts and src/moves.ts. Do not edit. -->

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

| Move        | What he does                                                        | Seconds                 | He needs       |
| ----------- | ------------------------------------------------------------------- | ----------------------- | -------------- |
| `slash`     | A cut from above, from his right to his left.                       | 1.03, in two hands 1.53 | blade or staff |
| `sweep`     | A flat cut back, from his left to his right. Goes well after slash. | 1.03, in two hands 1.53 | blade          |
| `thrust`    | A stab straight ahead with a long step. It reaches farthest.        | 0.87, in two hands 1.4  | blade          |
| `chop`      | Slow and heavy, from high above. For big enemies.                   | 1.3, in two hands 2     | blade or staff |
| `shoot`     | Takes aim, fires once, rides the kick.                              | 0.87, in two hands 1.33 | gun            |
| `palm`      | One open hand goes up, and the palm shoots a ray.                   | 1.13                    | palm           |
| `palm-both` | Both palms at once. He gathers it at his hips first.                | 1.8                     | palm           |
| `burst`     | Three quick shots from a low stance.                                | 1.07, in two hands 1.23 | gun            |
| `launch`    | Braces, and all that he carries on his body fires twice.            | 1.3                     | launcher       |

**Skill**

| Move    | What he does                                                       | Seconds |
| ------- | ------------------------------------------------------------------ | ------- |
| `stomp` | His great move: he leaps, and comes down with all his weight.      | 1.67    |
| `call`  | His great move: one arm goes up and calls, and comes down on them. | 1.87    |
| `whirl` | His great move: he turns twice on the spot, like a top.            | 1.73    |
| `open`  | His great move: he curls up, then his chest opens and lets it out. | 1.87    |

**React**

| Move       | What he does                                                | Seconds   |
| ---------- | ----------------------------------------------------------- | --------- |
| `guard`    | Behind the shield, or behind the weapon.                    | 1.6, loop |
| `hit`      | Takes a blow.                                               | 0.65      |
| `shutdown` | The power fails: down on one knee. It holds the last frame. | 1.6       |
| `victory`  | Weapon up. It holds the last frame.                         | 2         |

**Ship**

| Move             | What he does                                                       | Seconds     | He needs                 |
| ---------------- | ------------------------------------------------------------------ | ----------- | ------------------------ |
| `to-ship`        | The robot becomes a ship.                                          | 1.93 to 2.5 |                          |
| `ship`           | It hovers.                                                         | 2.4, loop   |                          |
| `ship-roll`      | One full roll.                                                     | 1.1         |                          |
| `ship-boost`     | It gathers, then leaps ahead.                                      | 1.2         |                          |
| `ship-fire`      | The bow gun, once. Nothing holds a ship, so it is pushed far back. | 1.5         | a gun in `ship-gun`      |
| `ship-fire-side` | The side guns, left and right in turn.                             | 1.6         | a gun in `ship-side-gun` |
| `from-ship`      | And back to the robot.                                             | 1.67 to 2.2 |                          |

**Tank**

| Move            | What he does                                    | Seconds      | He needs                |
| --------------- | ----------------------------------------------- | ------------ | ----------------------- |
| `to-tank`       | The robot becomes a tank.                       | 2.07 to 2.33 |                         |
| `tank`          | It stands, and the engine shakes it.            | 1.2, loop    |                         |
| `tank-drive`    | It drives.                                      | 0.8, loop    |                         |
| `tank-turn`     | The turret turns all the way round.             | 2.4          |                         |
| `tank-fire`     | The cannon, once. The hull rocks on its wheels. | 1.5          | a gun in `tank-gun`     |
| `tank-fire-top` | The small gun on the turret, three quick shots. | 1.2          | a gun in `tank-top-gun` |
| `tank-ram`      | Backs up and runs into the enemy.               | 1.4          |                         |
| `tank-hit`      | Takes a blow.                                   | 0.7          |                         |
| `from-tank`     | And back to the robot.                          | 1.77 to 2.07 |                         |

<!-- /moves -->

## Light and heavy

A weapon in one hand snaps. A weapon in two hands is **heavy**, so each move has a second version with its own clock:

```text
   height of the blade

            4 hangs
          ______
         /      \
       _/        |   5 falls: 3 frames
     _/          |
   _/  3 slow    |
  /    lift      |
 /               |        8 drags it home
 \__/            |  7 lies     ____------
  2 gets under    \_/\__________/
    the weight     6 lands: it springs back once
 1 ready
```

- **The lift is slow, the fall is fast.** That difference is what the eye reads as weight.
- **The body goes first.** Hips and feet start one frame before the arms. The body throws the weapon.
- **The front foot stamps** when a `chop` lands.
- **A big gun in two hands** comes up slowly too. Its kick is strong and pushes him back a step.
- **First the shot, then the kick.** The gun holds still for one frame, and then it takes three to go back. If it jumps in one, people see the arm first and the shot second, and call it a bug.

### The gun of a ship or a tank

Here the harness needs only one fact: the shot throws the barrel back. The rest is mass and springs.

```text
   shot  ->  barrel back  ->  its spring pushes the hull  ->  the hull rocks, and comes home
             frame 0          frame 1
```

- **A big gun on a small body kicks hard.** A small gun hardly moves it.
- **Fast shots add up.** But the hull shakes, not the aim: the next shot still goes straight.
- **A gun low under the bow** pushes the nose down. A gun high up lifts it.

For a game this means: a heavy weapon hits **later** and he is free **later**. Never write these seconds into your code. Read them from the file of the robot.

## What a game is told

A game AI must know more than a name. Can I use this move? When does it hurt? How far away? When may I do the next thing?

One letter is one frame, 1/30 of a second:

<!-- bars: written by `bun run docs` from src/clips.ts. Do not edit. -->

```text
   slash   one hand    -------------#H##------>>>>>>>>
           two hands   --------------------#H##---------->>>>>>>>>>>>

   chop    one hand    -----------------#H##-------->>>>>>>>>>
           two hands   -----------------------------#H##-------------->>>>>>>>>>>>>

   thrust  one hand    ----------#H#####-->>>>>>>
           two hands   ------------------#H########--->>>>>>>>>>>
```

<!-- /bars -->

```text
   -  wind-up, or the way back      H  hit
   #  danger: the weapon hurts      >  free: the next move may start
```

| Fact     | Meaning                                                                                                                                      | Who has it                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `hit`    | the best single moment: the blow lands, or the first shot leaves                                                                             | every attack                               |
| `danger` | from when to when the weapon hurts                                                                                                           | blows                                      |
| `reach`  | metres from the middle of the robot to the tip in that time. For `tank-ram`: to the front                                                    | blows                                      |
| `arc`    | degrees it sweeps over, `[right, left]`. 0 is straight ahead                                                                                 | blows                                      |
| `shots`  | `at`: the second. `from`: the empty point where the shot starts, along its own `+z`                                                          | moves that fire                            |
| `free`   | from here on the next move may start. Before it only a hit should stop him                                                                   | attacks, dodges, `ship-boost`, `ship-roll` |
| `form`   | `ship`, `tank`, or what a creature turns into, such as `suitcase`: only while he is one, or on the way. The robot's own moves have no `form` | moves of a ship or a tank                  |
| `fold`   | `[leap, land]`: when he leaves the ground, and when all parts are home. A tank or a robot lands then: time for dust and a thud               | `to-` and `from-` moves                    |
| `needs`  | what he must carry: `blade`, `staff`, `gun`, `palm` or `launcher`. One of them is enough                                                     | attacks of the robot                       |

All of it together, ready for a game, is [`hurts`](use-in-a-game.md#what-hurts-says): who is hurt by the blade, the bullet, the ray or the great move.

A gun whose ray gathers light first fires that much later in `ship-fire` and the other moves of a form, so that the kick comes with the ray: [Ironhex](../reference/gallery.md) at 0.24 s. The file says it.

`reach` and `arc` are **measured** on this robot with this weapon. The same move reaches farther with a longer sword:

<!-- reach: written by `bun run docs`, measured. Do not edit. -->

| Robot    | Weapon                                 | `slash`            | `sweep`            | `thrust`           | `chop`             |
| -------- | -------------------------------------- | ------------------ | ------------------ | ------------------ | ------------------ |
| Caboose  | `spanner`, in one hand                 | 1.6 m, 3° to 49°   | 1.6 m, -90° to 1°  | 2.0 m, -11° to -1° | 1.7 m, -20° to 0°  |
| Lantern  | `sweep-oar`, a pole, both hands        | 1.7 m, -24° to 78° | 1.6 m, -47° to 19° | 2.0 m, -14° to -2° | 1.7 m, -23° to -4° |
| Sastruga | `lead-runner`, a long hilt, both hands | 2.0 m, -17° to 45° | 2.0 m, -59° to 14° | 2.3 m, 2° to 7°    | 2.0 m, 4° to 11°   |

<!-- /reach -->

Two things to learn from it: a thrust reaches farthest, and a long pole does **not** reach farther than a sword in one hand, because both fists stay near the chest.

These are the seconds:

<!-- times: written by `bun run docs` from src/clips.ts and src/moves.ts. Do not edit. -->

| Move                | `danger`       | `hit` | `shots`              | `free` |
| ------------------- | -------------- | ----- | -------------------- | ------ |
| `dodge-left`        |                |       |                      | 0.36   |
| `dodge-right`       |                |       |                      | 0.36   |
| `slash`             | 0.433 to 0.533 | 0.467 |                      | 0.767  |
| `slash`, two hands  | 0.667 to 0.767 | 0.7   |                      | 1.133  |
| `sweep`             | 0.433 to 0.533 | 0.467 |                      | 0.767  |
| `sweep`, two hands  | 0.667 to 0.767 | 0.7   |                      | 1.133  |
| `thrust`            | 0.333 to 0.533 | 0.367 |                      | 0.633  |
| `thrust`, two hands | 0.6 to 0.9     | 0.633 |                      | 1.033  |
| `chop`              | 0.567 to 0.667 | 0.6   |                      | 0.967  |
| `chop`, two hands   | 0.967 to 1.067 | 1     |                      | 1.567  |
| `shoot`             |                | 0.267 | 0.267                | 0.567  |
| `shoot`, two hands  |                | 0.533 | 0.533                | 0.967  |
| `palm`              |                | 0.367 | 0.367                | 0.867  |
| `palm-both`         |                | 0.7   | 0.7                  | 1.4    |
| `burst`             |                | 0.267 | 0.267, 0.4, 0.533    | 0.767  |
| `burst`, two hands  |                | 0.433 | 0.433, 0.567, 0.7    | 0.933  |
| `launch`            |                | 0.4   | 0.4, 0.6             | 0.95   |
| `stomp`             |                | 0.8   |                      | 1.333  |
| `call`              |                | 1     |                      | 1.533  |
| `whirl`             |                | 0.467 |                      | 1.4    |
| `open`              |                | 0.667 |                      | 1.533  |
| `ship-roll`         |                |       |                      | 0.85   |
| `ship-boost`        |                |       |                      | 0.7    |
| `ship-fire`         |                | 0.1   | 0.1                  | 0.5    |
| `ship-fire-side`    |                | 0.1   | 0.1, 0.25, 0.4, 0.55 | 0.7    |
| `tank-fire`         |                | 0.1   | 0.1                  | 0.6    |
| `tank-fire-top`     |                | 0.1   | 0.1, 0.2, 0.3        | 0.45   |
| `tank-ram`          | 0.5 to 0.667   | 0.567 |                      | 1      |

<!-- /times -->

How to use all this in code: [Let an AI fight with it](use-in-a-game.md#let-an-ai-fight-with-it).

## Loose armour

Nobody animates the armour. A plate that hangs on a hinge swings by itself, because he moves:

```text
   he stops         the plate goes on    it comes back        it hangs still
     _                   _                    _                    _
    |_|                 |_|                  |_|                  |_|
    / \                 /  \                 / |                  / \
                             ^ it is late        ^ a bit too far     less each time
```

The same robot, with all plates bolted on, and as he is:

<video src="../../loose.mp4" poster="../../loose.jpg" width="100%" controls autoplay loop muted playsinline></video>

It does not play here? Open [the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/loose.mp4).

A long plate swings slower than a short one. It opens far and hardly closes: his leg is in the way.

<!-- loose: written by `bun run docs` from src/loose.ts. Do not edit. -->

| Plate      | What it is          | Opens up to | Swings a second |
| ---------- | ------------------- | ----------- | --------------- |
| `skirtF`   | front skirt         | 28°         | 3.2 times       |
| `skirtS`   | side skirt          | 24°         | 3.2 times       |
| `skirtB`   | rear skirt          | 28°         | 3 times         |
| `shoulder` | shoulder armour     | 14°         | 4.5 times       |
| `wing`     | wings, tanks, sails | 18°         | 2.6 times       |
| `back`     | back pack           | 4°          | 6 times         |
| `shield`   | shield              | 12°         | 4 times         |

<!-- /loose -->

- A weapon is held firm, so a blow lands where it always did. So is a plate that carries a gun: it must point where he aims.
- A ship and a tank lock their plates.
- `inspect` plays every move **with** the swing. If a plate goes through a part it should not touch, it says how to move it, or how much less it should swing.

Is a plate meant to be stiff, or very loose? Say it in the design:

```ts
loose: { shoulder: 0, wing: 0.5 }, // 0 = bolted on, 1 = normal, 1.5 = very loose
```

## What there is not

- **Combos.** Play `slash`, then `sweep`, then `thrust`, each from the `free` of the one before. They are drawn to fit.
- **Aim, bank, climb.** Turn the robot, or the head of a tank, in your game.
- **Turning wheels.** Tracks do not roll. Add some dust.
- **Damage, cooldown, bullets.** Your game decides.
