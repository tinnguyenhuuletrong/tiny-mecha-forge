---
title: Transformations
description: The two forms, their slots, the ready-made poses, the staging and the rules.
---

A form is a second pose of the SAME bones. The body only slides and turns: nothing on it appears, vanishes, swaps or changes size. If the viewer cannot tell where a part went, the design is wrong, not the camera.

Two things do hide, and both at a moment when the eye is elsewhere: what the hands and arms carry goes away **before** the fold, and the parts of the form come out **after** it.

```text
   ROBOT            HIDE              FOLD                 COME OUT          FORM

   sword, shield    he crouches,      the body folds,      gun, wheels,      the gun of the
   in his hands     they shrink away  part after part      wings grow out    form shoots

   on the ground    legs push          in the air, 0 .. 1  from 0.55     lands, or is caught
```

You say **where** each part goes and in which **order**. His mass says how long it all takes: see [the clock](#the-clock-comes-from-his-mass).

So you never design how a sword fits a ship. Any robot with any weapon can fold.

## The slots of a form

Pictures of each slot, and films: [the guide](../guides/transform.md#the-slot-list).

A body can become a form when two things are true: **its design says so** (`modes`), and **every "must" slot is filled**.

```ts
modes: { tank: {} },                 // this body can be a tank; {} = the ready-made pose
slots: {
  "hand.R": "kettle-bazooka",        // the robot's weapon: hidden in the tank
  "tank-gun": "drainpipe",           // must
  "tank-wheel": "zip-track",         // must: no side = both sides
  "tank-top-gun": "pepper-mill",     // extra
},
```

<!-- slots: written by `bun run docs` from src/slots.ts. Do not edit. -->

| Slot                | What goes there                                   |          | Moves in from here until it touches the body | In the repository                                                                                                                                                                                                                                                                                                    |
| ------------------- | ------------------------------------------------- | -------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ship-gun`          | gun 1, under the nose                             | **must** | 0, 0, 26                                     | `banh-tet`, `bassoon`, `conch-cannon`, `diesel-stack`, `drainpipe`, `duster-prop`, `firebranch`, `gatling`, `hex-prow`, `horizon`, `ink-cannon`, `kettle-bazooka`, `lead-runner`, `moon-pestle`, `mooring-gun`, `nose-gun`, `organ-pipe`, `papercut`, `penumbra`, `pitcher-cannon`, `rostrum`, `thermal`, `undertow` |
| `ship-side-gun.L/R` | guns 2 and 3, under each side                     | extra    | 24, 0, -4                                    | `bang-phao`, `hex-pod`, `sidecar`                                                                                                                                                                                                                                                                                    |
| `ship-wing.L/R`     | wings, sails, fins                                | extra    | 0, 2, -12                                    | `duster-wing`, `fan-wing`, `hex-wing`, `quat-li-xi`, `star-wing`, `tentacle-fin`                                                                                                                                                                                                                                     |
| `ship-engine`       | a booster above the legs, at the back of the deck | extra    | 0, 16, 0                                     | `hex-drive`, `ink-jet`, `phao-hoa`, `samovar`, `twin-tail`                                                                                                                                                                                                                                                           |
| `tank-gun`          | the cannon, at the front of the turret            | **must** | 0, 9, 22                                     | `bassoon`, `conch-cannon`, `diesel-stack`, `drainpipe`, `firebranch`, `gatling`, `horizon`, `ink-cannon`, `kettle-bazooka`, `mooring-gun`, `ong-loi`, `organ-pipe`, `pitcher-cannon`, `striped-gun`, `thermal`                                                                                                       |
| `tank-wheel.L/R`    | tracks or wheels, on both sides                   | **must** | 0, 0, -5                                     | `doughnuts`, `eclipse-track`, `field-tyre`, `plain-track`, `sucker-track`, `trong-hoi`, `zip-track`                                                                                                                                                                                                                  |
| `tank-top-gun`      | a small gun, a lamp or a hatch on the turret      | extra    | 0, 0, 0                                      | `cay-quat`, `pepper-mill`, `siphon-gun`                                                                                                                                                                                                                                                                              |
| `tank-plate`        | a front plate, a plow, a bumper                   | extra    | 0, 4, 0                                      | `dozer-share`, `mam-ngu-qua`, `snow-shovel`, `tentacle-plow`                                                                                                                                                                                                                                                         |

<!-- /slots -->

- Empty "must" slot: he stays a robot, all else works, and `inspect` says which slot to fill and with what.
- Draw your own: `bun run new module <name> tank-gun M` writes a block with the room and the directions.
- Many hand weapons also fit `ship-gun` or `tank-gun`: add the slot to their `fits`. The handle sinks into the hull.
- The part finds the hull by itself, as the hull lies in the finished form. `mounts: { "ship-gun": { pos: [0, 0, -10] } }` moves the place where it feels: x to his left, y up, z ahead, from the chest (ship), the head (tank guns) or the hips (wheels, plate). It replaces the usual place in the table. How far out it sits comes from the armour, and what you write in that direction is added: on a tank gun, y = 10 is 10u above where it would rest. A wheel stands on the ground, so only its z counts: to bring it further out, draw a part on the **hips** beside it, such as an axle. If a small step makes the part jump far, the armour changes there: it now sits on the next piece. Look at the picture, then choose the piece you want.
- The room of a `ship-gun` hangs under the hull. For a propeller on the nose, draw a small lip at the top of the nose and hang it there: `lip` of `iron-plow`.
- A part of a form breaks off with the armour that carries it (head, chest or waist), also while it is hidden.
- The right side is mirrored. The directions of each slot are in the [blueprint](blueprint.md#slots-where-modules-plug-in).

## Write the pose

```ts
modes: {
  ship: {
    nose: "pack",                       // the region that leads the way
    bones: {
      back: { pos: [0, 0, 20], when: 0.24 },
      "wing.L": { pos: [5, 4, -6], rot: [0, 0, 76], when: 0.21, via: { pos: [7, 6, -22] } },
    },
  },
},
```

| Key    | Meaning                                                                                  |
| ------ | ---------------------------------------------------------------------------------------- |
| `pos`  | How far the joint slides from its rest place, u, along its parent's axes                 |
| `rot`  | How the bone is turned from rest, degrees. `[0, 0, 0]` = as at rest                      |
| `when` | When it starts: a share of the time in the air, 0 to 1. Left out: it turns with the body |
| `via`  | `{ pos?, rot? }` the route bends towards, so a part can swing round another              |

`.L` entries mirror to `.R`. What you leave out comes from the ready-made form, and your entry replaces only the keys you give. There is no end to write: a heavy part takes longer. The hips have no `when`, the jump turns them.

`nose` changes no geometry: it names what you mean to lead, is printed in the report, and `nose: "head"` switches off the warning about a visible face in a ship.

### The ready-made forms

```text
   SHIP: he lies on his face                    TANK: he sits, and leans right back

   feet  legs  hips  chest  head                     head        turret
    ||    |     |      |     |                  pack |  |
   >>=====================<<==>   front         ====chest====legs>   front
   engines                  nose                 O     O     O       wheels
```

**In the ship, bone +Y is forward, bone -Z is up, bone +X is still left.** In the tank the hips and the chest lie on their back (bone +Y is backward, bone +Z is up), and the head and the pack are turned upright again.

A joint carries everything that hangs from it: slide `back` and the wings go along, so a wing that must stay put has to undo the slide. No `pos` or `rot` in the table means zero.

<!-- bases: written by `bun run docs` from src/modes.ts. Do not edit. -->

**The ready-made ship**

| Bone         | Hangs from | `pos`     | `rot`     | `via`        | `when`        |
| ------------ | ---------- | --------- | --------- | ------------ | ------------- |
| `hips`       | root       | 0, 2, -4  | 90, 0, 0  |              | with the body |
| `upperArm.L` | chest      |           |           | rot 0, 0, 56 | 0             |
| `foreArm.L`  | upperArm.L |           |           |              | 0             |
| `hand.L`     | foreArm.L  | 0, 7.5, 0 |           |              | 0.06          |
| `shoulder.L` | chest      |           |           |              | 0             |
| `shield.L`   | foreArm.L  |           |           |              | 0             |
| `chest`      | hips       |           |           |              | 0             |
| `head`       | chest      |           | -90, 0, 0 |              | with the body |
| `upperLeg.L` | hips       |           |           |              | 0.09          |
| `lowerLeg.L` | upperLeg.L |           |           |              | 0.12          |
| `skirtF.L`   | hips       |           |           |              | 0.12          |
| `skirtS.L`   | hips       |           |           |              | 0.12          |
| `skirtB`     | hips       |           |           |              | 0.17          |
| `back`       | chest      |           |           |              | 0.23          |
| `wing.L`     | back       |           | 0, 0, 48  |              | 0.41          |
| `foot.L`     | lowerLeg.L |           | 62, 0, 0  |              | 0.47          |
| `drone.L`    | root       | 8, -46, 4 |           |              | 0.17          |

**The ready-made tank**

| Bone         | Hangs from | `pos`      | `rot`     | `via`        | `when`        |
| ------------ | ---------- | ---------- | --------- | ------------ | ------------- |
| `hips`       | root       | 0, -17, 2  | -90, 0, 0 |              | with the body |
| `upperArm.L` | chest      | 3, 2, 4    |           | rot 0, 0, 40 | 0             |
| `foreArm.L`  | upperArm.L |            |           |              | 0             |
| `hand.L`     | foreArm.L  | 0, 7.5, 0  |           |              | 0.06          |
| `shoulder.L` | chest      | 2, 1, -1   |           |              | 0             |
| `shield.L`   | foreArm.L  |            |           |              | 0             |
| `chest`      | hips       |            |           |              | 0.03          |
| `head`       | chest      | 0, 3, 16   | 90, 0, 0  |              | with the body |
| `back`       | chest      | 0, 19, 34  | 90, 0, 0  |              | with the body |
| `upperLeg.L` | hips       | 10, 24, -6 |           |              | 0.17          |
| `lowerLeg.L` | upperLeg.L |            |           |              | 0.17          |
| `foot.L`     | lowerLeg.L |            | 90, 0, 0  |              | with the body |
| `skirtF.L`   | hips       |            |           |              | 0.12          |
| `skirtS.L`   | hips       |            |           |              | 0.12          |
| `skirtB`     | hips       | 0, 4, 5    |           |              | 0.17          |
| `drone.L`    | root       | 8, -30, 4  |           |              | 0.17          |

<!-- /bases -->

### Useful turns

| To                                                                     | `rot`                                                                                                 |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Ship: keep a part upright while the body tips over (a cabin, a funnel) | `[-90, 0, 0]`, and no `when`: then it turns with the body                                             |
| Ship: lay it along the hull (the default for anything on the body)     | `[0, 0, 0]`                                                                                           |
| Open a wing sideways                                                   | `[0, 0, 76]`                                                                                          |
| Turn a tail plate round to point forward, its face outward             | `[180, 90, 0]`                                                                                        |
| Turn a plate over like a page (half a moon that becomes a wing)        | `aim([0.62, -0.78, 0], [0, 0, -1])`; it lands on the other side of its joint, so `pos` brings it back |

A bone that hangs from a **turned** bone turns with it. To keep a wing level while `back` swings by -110, give the wing `rot: [110, 0, 0]` and turn its slide back too. `mechs/riposte.ts` does it with one line of maths (`turnX`).

Turns happen about x, then y, then z of the part's own axes. A turn is counted from the parent, so when the arm is already turned, the forearm turns from there: `upperArm.L` `[0, 0, 90]` puts the arm out sideways as an outrigger, and the forearm then needs only its own bend.

### The clips you get

All of them are written for you: [the moves](../guides/moves.md#the-list). Each gun slot you fill brings its own firing move, and every shot starts at the `muzzles` of that module. The gun kicks as hard as it is heavy, and the hull rocks, so leave 3u of air under a tank and do not let a wing hang to the ground.

## How the change is staged

Taken from how film, TV and game animators describe their transformations.

| Beat       | What happens                                                                               | Why                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| 1 Hide     | Feet planted, sinking into a crouch. What he carries shrinks away                          | A weapon waving about hides the change. The crouch warns the eye that something is coming |
| 2 Leap     | His legs throw him up and the body tips over                                               | Momentum carries it. A change on the spot looks like a toy being handled                  |
| 3 Fold     | Part after part turns on its own joint                                                     | The eye can follow one thing to the next. All at once looks like melting                  |
| 4 Come out | The parts of the form grow out of the hull one by one, a little too big, then snap to size | The snap is what sells the weight                                                         |
| 5 Land     | A tank falls on its springs and rocks. The engines of a ship stop the fall                 | Without it the jump had no weight                                                         |

Beats 1, 2, 4 and 5 are done for you. You design beat 3.

### The clock comes from his mass

Every solid has a volume, and the volume is its mass. Nobody types a time in seconds.

```text
   height of the middle of his mass

              ____
            _/    \_            gravity draws this curve, nobody else
           /        \
          /          \   ____
   ______/            \_/        the springs give way
         \/
   gather  in the air     land
```

| What                  | Comes from                                                                         |
| --------------------- | ---------------------------------------------------------------------------------- |
| How long he gathers   | his whole mass. Heavy = slower                                                     |
| How long a part turns | how much hangs on that joint and how far out, how wide it turns, how far it slides |
| Time in the air       | half a second, and as long again as the slowest part needs                         |
| How high he jumps     | the time in the air. Gravity decides                                               |

The way back is the same flight, the other way round: a tank jumps off its springs, a ship gets a last push from its engines and falls. He lands on his feet and his knees give way.

One heavy part far from its joint makes the whole change slow. Is it too slow? Make that part smaller, or let it move less. And it cannot start late, or it would not be home when he lands: `inspect` says so.

## Rules

1. **Both ends first.** Design the robot and the machine as two good silhouettes, then the way between. Do not start folding and see where it lands.
2. **One idea links the two.** Mantle's hood is the ray's snout, its cape the wings. Testudo's helmet is the tortoise's shell and the turret. Give each big part a job in both, and write that in `concept`.
3. **Three to five landmarks.** Big, bright parts that stay visible all the way through (Mantle: white snout lobes, mint wing edges, the tail). Everything small hides behind them.
4. **A chain.** Something starts while the last thing is still moving. No more than three groups moving at once. You make the chain with `when`.
5. **Hinge or slide, not both at once over a long way.** A part that must do both needs a `via`. If the route has to go wide, give the part a visible arm or hinge block that still points at the body, or it looks thrown.
6. **Ship: hide the head, and lie flat.** Slide a cowl over it (`back` is best), keep it upright as a cabin (Lantern's lamp room), or say `nose: "head"` if the face is a figurehead. At least 1.6 times as long as it is tall.
7. **Tank: the head is the turret.** Make it wide and low, like a helmet or a shell. It is the first thing one sees. Keep the feet narrower than the tracks. A game turns the turret all the way round, and so does the move `tank-turn`: head, pack and gun together. So lay chest, shoulders and arms flat, lower than its underside. And give the head a round neck that goes down into the hull, or the turret floats. `inspect` warns of both, and says how many u to lift the head, the pack and the gun. `mechs/rookie.ts` is the plain example. Is the head a cab where somebody sits? Then write `tank: { turret: "gun", ... }`, and only the main gun turns, as on `mechs/iron-plow.ts`.
8. **The body never changes size.** Only the parts of a form and what he carries do.

## Checking it

`bun run inspect <name>` films the fold and says, for example, `on the way (0.57 of the fold), "pauldron" passes 11.2u through "wing"`, and which `when` or `via` clears it, if one change can. It says when a part hangs clear of the mech; when a gun or a wheel hangs in the air or is lost inside the hull; when a ship is too tall or a tank drags its body on the ground; and under `at` where the big parts end up. What nests at either end is your design, so there it says nothing: look at the ship for a head that shows through its cowl. Shares are of the fold, the same clock as `when` and as the labels on the `mode` sheet. Then:

```
bun run shot <name> mode              robot, the change step by step from both sides, and the form all round
bun run shot <name> close:head@ship   one place of the finished ship from near
bun run shot <name> strip:from-tank   the way back
```

Look for: can you point at each big part in every frame? Does it still read as a robot lying down, or sitting? Do the views from ahead and from the side say "ship" or "tank" by themselves?
