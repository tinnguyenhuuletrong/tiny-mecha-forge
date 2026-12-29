# Transforming mechs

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
| `when` | `[start, end]` of its move as shares of the fold, 0 to 1                    |
| `via`  | `{ pos?, rot? }` the route bends towards, so a part can swing round another |

`.L` entries mirror to `.R`. What you leave out comes from the base form `ship`: face down, back up, head top forward, soles as engines, arms along the body, fists drawn into the sleeves. **In the ship, bone +Y is forward, bone -Z is up, bone +X is still left.**

This gives the mech four clips: `to-ship`, `ship` (loop), `ship-roll`, `from-ship`. In the GLB each change carries `stowed`, the second at which weapons are locked away.

## How the change is staged

Taken from how film, TV and game animators describe their transformations.

| Beat   | What happens                                                                                                             | Why                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| 1 Stow | Feet planted, sinking into a crouch. The blade or barrel slides in, the fist brings the weapon to the chest, it locks on | A weapon waving about hides the change. The crouch warns the eye that something is coming |
| 2 Leap | The crouch goes off and the body tips over in the air                                                                    | Momentum carries it. A change on the spot looks like a toy being handled                  |
| 3 Fold | Part after part turns on its own joint                                                                                   | The eye can follow one thing to the next. All at once looks like melting                  |
| 4 Lock | Wings, tail and soles snap home with a small overshoot; guns slide out again                                             | The snap is what sells the weight                                                         |

Beats 1, 2 and 4 and every weapon are done for you. You design beat 3.

## Rules

1. **Both ends first.** Design the robot and the ship as two good silhouettes, then the way between. Do not start folding and see where it lands.
2. **One idea links the two.** Mantle's hood is the ray's snout, its cape the wings. Give each big ship part a job on the robot, and write that in `concept`.
3. **Three to five landmarks.** Big, bright parts that stay visible all the way through (Mantle: white snout lobes, mint wing edges, the tail). Everything small hides behind them.
4. **A chain.** Something starts while the last thing is still moving. Order: arms, body, head, legs, cowl, wings, tail and soles. No more than three groups moving at once.
5. **Hinge or slide, not both at once over a long way.** A part that must do both needs a `via`.
6. **Hide the head.** Slide a cowl over it (`back` is best), or say `nose: "head"` if the face is a figurehead.
7. **Flat.** At least 1.6 times as long as it is tall.
8. **Never by scale.** Bones do not change size. The one exception is the end of a weapon marked `tuck`.

## Weapons

Nothing to place. A held weapon docks by itself: along the keel, muzzle ahead, sunk a little into the lowest armour there. Two weapons go side by side. That works for any module because the seat is measured. In the module, mark the end that slides in:

```ts
{ name: "blade", tuck: true, shape: "plate", ... }    // a glowing blade goes out
{ name: "barrel", tuck: true, shape: "cyl", ... }     // a barrel telescopes, and runs out again under the ship
```

Leave `tuck` off anything that could not slide in: a hammer head, a scythe.

## Checking it

`bun run inspect <name>` films the fold and says, for example, `on the way (0.57 of the fold), "pauldron" passes 11.2u through "wing"`. Try in this order: move the start of the later part's `when`, give one of them a `via`, make the part smaller. Then:

```
bun run shot <name> mode              robot, seven steps, four views of the ship
bun run shot <name> strip:from-ship   the way back
```

Look for: can you point at each big part in every frame? Does it still read as a robot lying down? Do the views from ahead and from the side say "ship" by themselves?
