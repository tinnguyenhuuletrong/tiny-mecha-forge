---
title: Transformations
description: How to write a mode, the base form, the staging and the rules.
---

A mode is a second pose of the SAME bones. Nothing appears, vanishes or swaps. If the viewer cannot tell where a part went, the design is wrong, not the camera.

```ts
modes: {
  ship: {
    nose: "pack",                       // the region that leads the way
    bones: {
      back: { pos: [0, 0, 20], when: [0.4, 0.74] },
      "wing.L": { pos: [5, 4, -6], rot: [0, 0, 76], when: [0.36, 0.94], via: { pos: [7, 6, -22] } },
    },
  },
},
```

| Key    | Meaning                                                                     |
| ------ | --------------------------------------------------------------------------- |
| `pos`  | How far the joint slides from its rest place, u, along its parent's axes    |
| `rot`  | How the bone is turned from rest, degrees. `[0, 0, 0]` = as at rest         |
| `when` | `[start, end]` of its move as shares of the fold, 0 to 1, at least 0.1 long |
| `via`  | `{ pos?, rot? }` the route bends towards, so a part can swing round another |

`.L` entries mirror to `.R`. What you leave out comes from the base form `ship`: face down, back up, head top forward, soles as engines, arms along the body, fists drawn into the sleeves. **In the ship, bone +Y is forward, bone -Z is up, bone +X is still left.**

### What the base form does

Your entry replaces only the keys you give. `pos` and `rot` are zero where the table says nothing. A joint carries everything that hangs from it: slide `back` and the wings go along, so a wing that must stay put has to undo the slide.

| Bone                   | Hangs from | Base `pos` | Base `rot`   | `when`    |
| ---------------------- | ---------- | ---------- | ------------ | --------- |
| `hips`                 | root       | 0, 2, -4   | 90, 0, 0     | 0.08-0.56 |
| `chest`                | hips       |            |              | 0.08-0.4  |
| `head`                 | chest      |            | -90, 0, 0    | 0.14-0.44 |
| `back`                 | chest      |            |              | 0.38-0.72 |
| `wing.L`               | back       |            | 0, 0, 48     | 0.62-0.92 |
| `shoulder.L`           | chest      |            |              | 0-0.3     |
| `upperArm.L`           | chest      |            | via 0, 0, 56 | 0-0.3     |
| `foreArm.L`            | upperArm   |            |              | 0.04-0.34 |
| `hand.L`               | foreArm    | 0, 7.5, 0  |              | 0.16-0.42 |
| `shield.L`             | foreArm    |            |              | 0.06-0.4  |
| `skirtF.L`, `skirtS.L` | hips       |            |              | 0.24-0.56 |
| `skirtB`               | hips       |            |              | 0.3-0.6   |
| `upperLeg.L`           | hips       |            |              | 0.2-0.54  |
| `lowerLeg.L`           | upperLeg   |            |              | 0.24-0.6  |
| `foot.L`               | lowerLeg   |            | 62, 0, 0     | 0.7-0.96  |
| `drone.L`              | root       | 8, -46, 4  |              | 0.3-0.9   |

`base: "none"` starts from the robot at rest instead. `nose` changes no geometry: it names what you mean to lead, is printed in the report, and `nose: "head"` switches off the warning about a visible face.

### Useful turns

| To                                                               | `rot`                                                                                                 |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Keep a part upright while the body tips over (a cabin, a funnel) | `[-90, 0, 0]`, with the same `when` as `hips`                                                         |
| Lay it along the ship (the default for anything on the body)     | `[0, 0, 0]`                                                                                           |
| Open a wing sideways                                             | `[0, 0, 76]`                                                                                          |
| Turn a tail plate round to point forward, its face outward       | `[180, 90, 0]`                                                                                        |
| Turn a plate over like a page (half a moon that becomes a wing)  | `aim([0.62, -0.78, 0], [0, 0, -1])`; it lands on the other side of its joint, so `pos` brings it back |

A bone that hangs from a **turned** bone turns with it. To keep a wing level while `back` swings by -110, give the wing `rot: [110, 0, 0]` and turn its slide back too. `mechs/riposte.ts` does it with one line of maths (`turnX`).

Turns happen about x, then y, then z of the part's own axes. A turn is counted from the parent, so when the arm is already turned, the forearm turns from there: `upperArm.L` `[0, 0, 90]` puts the arm out sideways as an outrigger, and the forearm then needs only its own bend.

This gives the mech four clips: `to-ship`, `ship` (loop), `ship-roll`, `from-ship`. In the GLB each change carries `stowed`, the second at which weapons are locked away.

## How the change is staged

Taken from how film, TV and game animators describe their transformations.

| Beat   | What happens                                                                                                                                   | Why                                                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1 Stow | Feet planted, sinking into a crouch. The blade or barrel slides in, the hands lay the weapon across the chest, under the chin, and it locks on | A weapon waving about hides the change. The crouch warns the eye that something is coming |
| 2 Leap | The crouch goes off and the body tips over in the air                                                                                          | Momentum carries it. A change on the spot looks like a toy being handled                  |
| 3 Fold | Part after part turns on its own joint. When the head is away, the weapon turns on its lock until it lies along the keel                       | The eye can follow one thing to the next. All at once looks like melting                  |
| 4 Lock | Wings, tail and soles snap home with a small overshoot; guns slide out again                                                                   | The snap is what sells the weight                                                         |

Beats 1, 2 and 4 and every weapon are done for you. You design beat 3.

## Rules

1. **Both ends first.** Design the robot and the ship as two good silhouettes, then the way between. Do not start folding and see where it lands.
2. **One idea links the two.** Mantle's hood is the ray's snout, its cape the wings. Give each big ship part a job on the robot, and write that in `concept`.
3. **Three to five landmarks.** Big, bright parts that stay visible all the way through (Mantle: white snout lobes, mint wing edges, the tail). Everything small hides behind them.
4. **A chain.** Something starts while the last thing is still moving. Order: arms, body, head, legs, cowl, wings, tail and soles. No more than three groups moving at once.
5. **Hinge or slide, not both at once over a long way.** A part that must do both needs a `via`. If the route has to go wide, give the part a visible arm or hinge block that still points at the body, or it looks thrown.
6. **Hide the head.** Slide a cowl over it (`back` is best), keep it upright as a cabin (Lantern's lamp room), or say `nose: "head"` if the face is a figurehead.
7. **Flat.** At least 1.6 times as long as it is tall.
8. **Never by scale.** Bones do not change size. The one exception is the end of a weapon marked `tuck`.

## Weapons

A held weapon goes to the ship by itself. You design nothing for it, and any weapon fits any ship:

```text
   STOW          FOLD
   in the hands  -->  locked across the chest  -->  turns on its lock  -->  pressed home
                      under the chin                when the head is        along the keel
                                                    away: 0.44 to 0.8       0.82 to 0.94
```

- **Across, not upright.** An upright weapon would stand in front of the face and between the knees.
- **It slides over the hull**, as the hull is at that moment: the harness feels for it all the way, so the path goes as wide as the weapon needs.
- **In the ship** it lies along the keel, far end ahead, its middle near the chest joint, sunk 5u into the armour but hardly into the head. If it would hang from the chin, it slides back behind it. Two weapons go side by side.

If the weapon is a real part of the ship (the prow, the keel, a runner), say where its grip goes with `dock: [left, forward, down]`, in u from the chest joint, and shape the hull around it. This counts only for the weapon in `slots` of the design; any other finds its own place. `inspect` prints where it is now, and says when it hangs in the air:

```ts
modes: { ship: { dock: [0, 27, 10], bones: { ... } } },     // 27u ahead of the chest joint, 10u below it
```

It lies as straight as it stands in the fist: a blade that leans back in the hand is a keel that points down.

In the module, mark the end that slides in:

```ts
{ name: "blade", tuck: true, shape: "plate", ... }    // a glowing blade goes out
{ name: "barrel", tuck: true, shape: "cyl", ... }     // a barrel telescopes, and runs out again under the ship
```

Leave `tuck` off anything that could not slide in: a hammer head, a scythe.

## Checking it

`bun run inspect <name>` films the fold and says, for example, `on the way (0.57 of the fold), "pauldron" passes 11.2u through "wing"`, and which `when` or `via` clears it, if one change can. It also films the weapon from the ready pose on, and says when it goes through the head, or hangs in the air while nobody holds it. It says when a part hangs clear of the mech, and under `at` where the big parts end up in the finished ship. What nests at either end is your design, so there it says nothing: look at the ship for a head that shows through its cowl. Shares are of the fold, the same clock as `when` and as the labels on the `mode` sheet. Then:

```
bun run shot <name> mode              robot, the change step by step from both sides, and the ship all round
bun run shot <name> close:head@ship   one place of the finished ship from near
bun run shot <name> strip:from-ship   the way back
```

Look for: can you point at each big part in every frame? Does it still read as a robot lying down? Do the views from ahead and from the side say "ship" by themselves?
