---
name: chibi-mecha
description: Design super-deformed (SD / chibi) mecha in TypeScript on the shared, already animated skeleton in this repository - whole mechs, add-on modules for a hardpoint (gun, blade, scythe, shield, rocket pod, booster, drone), refits that mix parts, robots that transform into a ship or a tank, creatures on other bodies (four legs, wings, a big tail), and the particle effects they play (muzzle flash, smoke, blade streak, engine flame). Use whenever the user wants a new mech, animal, monster, weapon, shield, backpack or transformation, a change to one ("bigger shoulders", "make it red", "swap the arms"), a new animation for all mechs, a visual effect, or a GLB for a game engine.
---

# Chibi mecha

You write TypeScript data; the harness builds, checks, photographs and exports it. The skeleton, inner frame and animations exist already and are the same for every mech, and for every creature on the same body.

| The user wants                                    | You write                                                                          | Start with                                                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| a mech                                            | `mechs/<name>.ts`: a palette and armour solids pinned to bones                     | `bun run new mech <name>`                                                                             |
| an animal, a bird, a monster                      | `creatures/<name>.ts`: the same, on a body that is no robot                        | `bun run new creature <name> <body>`, then [make-a-creature.md](../../docs/guides/make-a-creature.md) |
| a gun, blade, hammer, shield, pod, booster, drone | `modules/<name>.ts`: solids in the module's own space, with a slot type and a size | `bun run new module <name> <slot, or gun / blade / staff / palm> <S\|M\|L>`                           |
| a refit of what exists                            | `loadouts/<name>.ts`: a base mech, swapped armour, filled slots                    | `bun run new loadout <name> <mech>`                                                                   |
| fire, smoke, a streak                             | `effects/<name>.ts`, and a line `effects: [{ play, on }]` in the module or mech    | `bun run new effect <name>`, then [the guide](../../docs/guides/make-an-effect.md)                    |
| a great move that only he has                     | `skill: { move, title }` in the mech, and one large effect on that move            | [the guide](../../docs/guides/make-an-effect.md#a-great-move)                                         |
| a creature that turns into a thing                | a `forms` entry in the creature: a mould, and a place for each joint               | [make-a-creature.md](../../docs/guides/make-a-creature.md#make-it-turn-into-a-thing)                  |
| robot to ship or tank                             | a `modes` entry in the mech, and its "must" slots filled                           | [docs/reference/transform.md](../../docs/reference/transform.md)                                      |

Before you write, read [the blueprint](../../docs/reference/blueprint.md): bones, shapes, free shapes, seams, slots, which way things face. When you choose what to make, read [the genre page](../../docs/reference/genre.md). `mechs/kestrel.ts` is the short example, `mechs/barcarole.ts` the rich one with free shapes; `modules/thermal.ts` is a gun, `mechs/mantle.ts` a transformation.

## The idea

**Original.** Take the _grammar_ of the genre: big head, stubby limbs, layered plates, oversized weapon. Never rebuild a franchise machine, even with other colours or another name. If there is a reference picture, decide what is good about it (proportions? layers? stance? gloss?) and carry that into a new machine with its own silhouette, head, palette, emblem and name.

**One sentence.** An original mech starts from something that is not a mech: a falcon, a castle, a diver, a gondola. Write down five, drop what the gallery has, and take the best **hero**: a fighter a child wants on their side, not a joke. (A monster is a creature, and may be one.) A child names it in one second: a fire captain, a moon hare. Write in `concept` what it is, its job, and the one shape it repeats, from the head to the weapon.

## The loop

```text
  write --> bun check --> bun run inspect --> bun run shot --> LOOK --+
    ^        names          measures           one sheet              |
    |                                                                 |
    +----- write down the 3 worst things you see, fix those ----------+
```

`bun run shot <name>` puts shape, face, back and your round before on one sheet. `inspect` tells what comes next. `bun run help` lists the rest: other sheets, `close:<bone>`, one clip as a strip.

The tools measure; only you can see. **Clean means it can be judged, not that it is good.** A plain lump passes every check. When a check and the picture disagree, the picture wins: say why in the part's `note`. If your edit does not show on the sheet, it was too small.

## Principles

1. **Large to small.** Silhouette, then volumes, then face, then colour, then detail. Do not go on while the step before is weak. A stranger should name the concept from the black shape without gear. What the request asks for (a big gun, a pack, a fast ship) is oversized and shows in the black shape before you add detail.
2. **Loud and quiet.** One or two dense places (usually the face, and the weapon or the chest), and large calm surfaces around them. Trim on every edge is the same as trim on none.
3. **The face gets the most care.** A dark recess, eyes inside it that you can see from far, a brow over it, a jaw under it, one odd feature beside the eyes. Both eyes show from the front, also past the weapon.
4. **One colour owns the machine**, one supports it, and the accent is small and sits where the eye should land. Dark on dark is lost.
5. **Free shapes for the forms people remember**: the head, the shoulders, the weapon, the shield. If you stack five boxes to fake one curve, it is one free shape. Plain shapes for the rest.
6. **Everything is held.** A part sits in its body with its whole back, not on one corner: sink it, `weld` it, or cut it from the body's own skin with `inlay`.
7. **Let the frame show** at elbows, knees and waist. That dark gap says "machine".
8. **Finish the back.** A game shows it most.
9. **It moves.** Look at `motion` before you are done: what is fine at rest can cut, hide or look stiff in a run. His moves follow from [what he carries](../../docs/guides/moves.md): a blade cuts and stabs, a gun shoots.
10. **An upgrade changes the outline.** As black shapes side by side, the new one is clearly wider or taller, and every new part shows in it. New parts repeat a shape the base already has.
11. **Effects are made of what he is.** The octopus squirts ink, the castle throws dust. Look at them on him, with `shot <mech> fx`: they start at the barrel, they have the colour of the weapon, and they never hide him for longer than a second. For his biggest moment (a heavy gun, an entrance, an end) reach for [the wilder tools](../../docs/guides/make-an-effect.md#the-wilder-tools): a laser that burns, sparks that bounce off walls, fire with a volume, a shock that bends the picture, a body built out of blocks. One such moment for a robot, not six.
12. **A transformer is two machines.** The ship has an outline of its own: long and pointed if it is fast, no limbs as lumps. The robot's biggest shapes become its nose, wings and tail. The tank is low and wide, and the head is its turret, so draw a head that looks good as one.

## Done

- `inspect` has no `warn` and no `look` line left, or you can say why what is left is harmless. `verify` does not stop for them.
- You looked at the sheet and at `motion` (and `mode` if it transforms) after your last change, and you cannot name one thing you would still fix.
- What you made fires, cuts or flies? Then it has effects, and you looked at `shot <mech> fx`.
- A module you made is worn by a mech: in its own `slots`, or in a loadout. So the user sees the two together.
- `bun fmt` and `bun run docs` were run (`docs` adds the design to the gallery), and then `bun run verify` is green. For a new design it checks only what you made.
- Name, silhouette and emblem are its own.
- You read the request again, word by word, and each thing in it shows in the main view.
- Tell the user what it is, what you kept and changed from their reference, and what you are still not happy with. Show the picture. If the docs or a message misled you, say where: the harness gets better that way.
