---
name: chibi-mecha
description: Design super-deformed (SD / chibi) mecha in TypeScript on the shared, already animated skeleton in this repository - whole mechs, add-on modules for a hardpoint (gun, blade, scythe, shield, rocket pod, booster, drone), refits that mix parts, and robots that transform into a ship. Use whenever the user wants a new mech, weapon, shield, backpack or transformation, a change to one ("bigger shoulders", "make it red", "swap the arms"), a new animation for all mechs, or a GLB for a game engine.
---

# Chibi mecha

You write TypeScript data; the harness builds, checks, photographs and exports it. The skeleton, inner frame and animations exist already and are the same for every mech.

| The user wants                            | You write                                                                          | Start with                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| a mech                                    | `mechs/<name>.ts`: a palette and armour solids pinned to bones                     | `bun run new mech <name>`                                           |
| a gun, blade, shield, pod, booster, drone | `modules/<name>.ts`: solids in the module's own space, with a slot type and a size | `bun run new module <name> <slot, or gun / blade> <S\|M\|L>`        |
| a refit of what exists                    | `loadouts/<name>.ts`: a base mech, swapped armour, filled slots                    | `bun run new loadout <name> <mech>`                                 |
| robot to ship                             | a `modes` entry in the mech                                                        | [docs/reference/transform.md](../../../docs/reference/transform.md) |

Read [docs/reference/blueprint.md](../../../docs/reference/blueprint.md) before writing anything: bones, shapes, slots, sizes. Read [docs/reference/genre.md](../../../docs/reference/genre.md) when choosing what to make. `mechs/kestrel.ts` is the best first example, `modules/thermal.ts` for a gun, `mechs/mantle.ts` for a transformation (`lantern.ts` for one that keeps its head).

## Make it original

Take the _grammar_ of the SD genre: big head, stubby limbs, layered plates, oversized weapon. Do not rebuild an existing franchise machine, even with other colours or another name. If the user shows a picture of one, ask what they like about it (proportions? layering? stance? gloss?) and carry that into a new machine with its own silhouette, head, palette, emblem and name. If nobody can answer, choose yourself. Tell the user what you kept and what you changed.

An original mech starts from something that is not a mech: Kestrel is a falcon, Rampart a castle, Fathom a diver, Caboose a locomotive, Mantle a manta ray, Lantern a lighthouse. Weapons too: a scythe that is a breaking wave, a bazooka that is a kettle. Write the idea in `concept`: what it is, its job, the shape it repeats. Every part answers to that sentence.

## The loop

```
bun run new mech <name>
(edit the file)
bun check                                   wrong key, bone, slot or colour: the compiler says so
bun run inspect <name>                      does it touch, balance, fit, and clear itself in motion?
bun run shot <name> silhouette turn         then LOOK at out/<name>/*.png
bun run shot <name> motion                  every clip at its key moment
bun fmt && bun run export <name> --parts    out/<name>/<name>-parts.glb, ready for a game (--one: a single low-poly mesh)
```

Two judges, two jobs: `bun check` reads the text, `inspect` measures the built thing. Neither can see whether it looks good. You can: open the pictures. **Clean is the start, not the end**: a plain lump passes every test. `inspect` adds `look` lines when a mech looks plain next to the finished ones. Do not answer them with small parts: rivets silence the line and change nothing. Answer with bigger, clearer shapes, and judge by the picture.

Work from large to small, one pass each, and look after every pass:

1. **Silhouette.** Head, shoulders, feet, backpack, weapon as 1-2 solids each. Someone should name the concept from the black shape alone.
2. **Volumes.** Chest over core, collar over chest, skirts over hips. `loft` and `taper`, so nothing is a plain cube; `free` for the two or three forms that carry the idea.
3. **Face.** More parts than anywhere else: brow, dark recess, eyes, cheeks, one odd feature. The recess is darker than the eyes.
4. **Colour.** About 60% main, 25% second, 10% dark or metal, 5% accent and glow. `inspect <name>` prints `colorMix`. It counts whole surfaces, buried faces too, so trust the picture over the number.
5. **Detail.** Insets, bolts, vents, straps, in clusters at the chest, shoulders and weapon. Leave the big plates calm.
6. **Motion.** Clear the clash warnings, then look at `motion` and at `strip:slash` or `strip:shoot`.

After pass 5 open your `head` picture next to `bun run shot kestrel head`. Is there a dark recess with the eyes inside it, a brow over it, a jaw under it? If the face is bumps on a ball, go back to pass 3.

**Two ways to make a form.** The eight plain shapes are quick: use them for most parts. For the forms people should remember (the head, the shoulders, the weapon, the shield) make your own mesh with `shape: "free"`: `skin` over sections you draw, `cut` an eye slit, `warp` a plate, or any three.js code, in any colours. It may be anything inside the bone's room. If you catch yourself stacking five boxes to fake one curve, that is a free shape. See "Free shapes" in the blueprint.

Three to six rounds is normal, and at least two of them should change the mech itself after seeing it, not only its modules. Do not stop at the first picture that builds.

Pictures: `turn` `clay` `silhouette` `head` `motion` `sockets` (where hardpoints sit) `break` (what is under the armour) `mode` (the transformation, step by step) `game` (the exported files at each level of detail) `strip:<clip>` (eight frames of one clip). `close:<bone>` looks at one place from near, such as `close:back`.

- A module alone: `bun run shot <module> turn on:<mech>`. Without `on:` it is painted in stand-in greys. The pictures go to `out/modules/<name>/`.
- A two-handed weapon on a mech that also carries a shield: `bun run shot <mech> motion without:arm.L`.

## What makes it look right

- Head 28-45% of the height, horns and narrow crests not counted. Sunk, so the chin nearly touches the chest.
- Feet 22-28u long and 14-18u wide. The sole is at foot-local y = -8 exactly.
- Shins flare towards the foot, forearms towards the wrist; shoulders are wider than the hips.
- Every solid is sunk 1u or more into another along its **whole** back, not at one corner. If the body curves away behind it, add `weld: "<that part>"`; for a panel on a curved free shape use `inlay()`.
- Plates are 2u thick or more. Leave the default chamfer: the bright edge it catches is what looks like a model kit.
- Let the dark inner frame show at elbows, knees and waist. That gap says "machine", and it is what people see when armour breaks off.
- Look from behind. A game shows the backpack and rear skirt most.

## Common faults

| You see                                   | Do                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Part on the wrong side, or no twin        | `.L` parts mirror to `.R` by themselves. `mirror: true` is a second copy across the middle of the SAME bone |
| Something flickers, or an inset is hidden | Two faces share a plane, or a solid is in front. Move one by 0.3u or more                                   |
| Plate faces sideways                      | Plates are drawn facing +Z. `rot: [0, 90, 0]` faces it to the mech's left, and outline +x then points BACK  |
| Blade lies flat across the fist           | `rot: [0, -90, 0]` makes outline +x run to the tip and -y the cutting edge                                  |
| Pointed `loft` stands upright             | Lofts climb +Y. `rot: [90, 0, 0]` lays it forward: loft y becomes +Z, loft z becomes DOWN                   |
| Gun cuts the floor                        | It reaches more than about 38u ahead of the grip. Shorten it. Blades may go to 62u                          |
| Head hits the backpack                    | Keep pack solids below back-local y = 10, or curve them round behind z = -10                                |
| Module sits oddly on one mech             | Fix that mech's `mounts`, not the module                                                                    |

## Changing the animations

Shared clips live in `src/clips.ts` as poses that say what the mech does (`armR: { fwd: 84, bend: 3 }`); feet are solved onto the floor. A weapon in both hands is moved with `carry`, and the arms follow. A new clip is one more entry in `CLIPS` and then exists for every mech. Run `bun run verify` afterwards. **Never change `src/skeleton.ts` for one mech**: every clip and exported model depends on it.

## Before saying it is done

`bun run inspect <name>` is clean, or you can say why what is left is harmless. You have looked at `turn` (the back too), `motion`, and `mode` if it transforms. Name, silhouette and emblem are its own. Tell the user what it is, and show the picture.
