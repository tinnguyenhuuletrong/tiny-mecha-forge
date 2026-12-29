---
name: chibi-mecha
description: Design a super-deformed (SD / chibi) mecha as a JSON blueprint on the shared, already animated skeleton in this repository, then check, photograph and export it. Use whenever the user wants a new mech, robot, suit, weapon, shield or backpack, a change to an existing mech ("bigger shoulders", "make it red"), a new animation for all mechs, or a GLB for a game engine.
---

# Chibi mecha

A mech is one file, `mechs/<name>.json`: a palette and a list of armour solids, each pinned to a bone. The skeleton, inner frame and all animations already exist and are the same for every mech. **You only design armour.**

Read [references/blueprint.md](references/blueprint.md) before writing a blueprint: bones, shapes, measures. The three mechs in `mechs/` are worked examples; `kestrel` is the best first read.

## Make it original

Take the *style* from the SD genre: big head, stubby limbs, layered plates, panel lines, oversized weapon. Do not rebuild an existing franchise machine, even with changed colours or name. If the user shows a picture of one, ask yourself what they like about it (proportions? layering? a bold stance? gloss?) and carry that into a new machine with its own silhouette, head, palette, emblem and name. Say so to the user.

An original mech starts from something that is not a mech. Kestrel is a falcon, Rampart a castle, Fathom a diver. Animals, buildings, tools, vehicles, food, instruments, weather all work. Write the idea as one sentence in `concept`: what it is, its job, and the shape it repeats. Every part should answer to that sentence.

## The loop

```
npm run new -- <name>                  a plain block on every bone
(edit mechs/<name>.json)
npm run check -- <name>                errors stop the build, warnings say what to move and by how much
npm run shot -- <name> silhouette turn      then LOOK at out/<name>/*.png
npm run shot -- <name> motion          every clip at its key moment
npm run export -- <name>               out/<name>/<name>.glb with skeleton and clips
```

Work from large to small, one pass each, and look at the picture after every pass:

1. **Silhouette.** Head, shoulders, feet, backpack, weapon as 1-2 solids each. Someone should name the concept from the black shape alone.
2. **Volumes.** Break blocks into layers: chest over core, collar over chest, skirts over hips. Use `loft` and `taper` so nothing is a plain cube.
3. **Face.** Give it more parts than anywhere else: brow, dark recess, eyes, cheeks, one odd feature. The recess must be darker than the eyes.
4. **Colour.** About 60% main, 25% second, 10% dark or metal, 5% accent and glow. `check` prints the mix.
5. **Detail.** Insets, bolts, vents, straps. Cluster them at the chest, shoulders and weapon; leave the big plates calm.
6. **Motion.** Clear the clash warnings, then look at `motion`, and `strip:slash` or `strip:shoot` for the weapon.

Three to six rounds is normal. Do not stop at the first render that builds.

## What makes it look right

- Head 30-43% of the height, sunk so the chin nearly touches the chest (helmet's lowest solid at head-local y between -1 and 0).
- Feet longer than the head is tall is too much; 22-28u long and 14-18u wide is right. The sole is at foot-local y = -8 exactly.
- Shins flare towards the foot, forearms towards the wrist, shoulders are wider than the hips.
- Every solid overlaps another by 1u or more. Hovering plates look broken.
- Plates have thickness (2u or more). Leave the default chamfer: the bright edge it catches is what looks like a model kit.
- Let the dark inner frame show at elbows, knees and waist. That gap is what says "machine".
- Look from behind. The backpack and rear skirt are seen most in a game.

## Common faults

| You see | Do |
|---|---|
| Part on the wrong side or missing its twin | `.L` parts mirror to `.R` by themselves. `mirror: true` is for a second copy across the middle of the SAME bone |
| Inset hidden or flickering | Another solid is in front of it. Move one by 1u in z |
| Plate faces sideways | Plates are drawn facing +Z. `rot: [0, 90, 0]` faces it to the mech's left, and outline +x then points BACK |
| Pointed `loft` stands upright | Lofts climb +Y. `rot: [90, 0, 0]` lays it forward: loft y becomes +Z, loft z becomes DOWN |
| Weapon cuts the floor | It reaches more than about 38u ahead of the grip. Shorten it |
| Head hits the backpack | Keep pack solids below back-local y = 10, or behind z = -10 |

## Changing the animations

Clips live in `src/clips.js` as poses that say what the mech does (`armR: {fwd: 84, bend: 3}`), and feet are solved onto the floor. A new clip is one more entry in `CLIPS`; it then exists for every mech. Afterwards run `npm test` and `npm run check`, since it is judged against every mech. **Never change `src/skeleton.js` for one mech**: every clip and every exported model depends on it.

## Before saying it is done

`npm run check -- <name>` is clean, or you can say why a remaining warning is harmless. You have looked at `turn` (back view too) and `motion`. The name, silhouette and emblem are its own. Tell the user what the mech is, and show the picture.
