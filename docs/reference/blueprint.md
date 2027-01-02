---
title: Blueprint
description: Bones, shapes, regions, slots, sizes and every key a design file may use.
---

Units are **u**: soles at 0, top of the head near 100. **+Y up, +Z forward, +X the mech's own LEFT.** Angles in degrees. Every bone rests unrotated, so `pos` is simply the distance from the joint, in the same directions on every bone.

```ts
import { defineMech, range, symmetric } from "../src/forge.ts";

export default defineMech({
  name: "kestrel", // same as the file name
  title: "Kestrel",
  concept: "One sentence.",
  palette: { teal: "#1c7c86", cream: "#efe7d6", steel: { color: "#8b98a3", finish: "metal" } },
  omitFrame: ["neck"],
  slots: { "hand.R": "thermal", shoulder: "rocket-pod" }, // no side = both
  mounts: { back: false, shoulder: { pos: [10, 8, 0], max: "M" } },
  parts: [{ name: "cap", bone: "head", shape: "box", size: [32, 28, 30], pos: [0, 15, 0], color: "teal" }],
});
```

`bun check` rejects a wrong bone, slot, key or a colour that is not in the palette. A file may compute its values, but what it exports must be plain data (numbers, strings, lists).

Light adds to a colour: lit faces come out paler than the hex, most of all on `gloss`, so pick a shade darker than you want to see. Finishes: `gloss` (wet lacquer, use it on the big plates of a show machine), `armor` (default, semi-gloss), `matte`, `frame`, `metal`, `glow`. The palette always has `frame`; redefine it to change the inner frame. The first three colours are what modules borrow as main, second and accent; `theme: { accent: "steel" }` names others.

**For a game with sides, give one colour to the side.** Make the armour a dark steel with a few thin edges of brass (light grey looks like a model that nobody painted), and let one colour, such as `paint`, be only on some plates: about a quarter to a half of what one sees from above, on the head, the shoulders or the pack, and the tips of the wings. The game changes that one colour. A machine that is all in the colour of its side is a flat spot from above. `theme: { main: "armor", accent: "paint" }` gives the modules the same order. `mechs/rookie.ts` does it; look at it with `bun run shot rookie rts`.

Helpers from `forge.ts`: `range(n, (i, t) => part)` for rows that change as they go, `each([...], (item, i) => part)` for one part per entry of a list (use these two, not `.map`: they keep colours and `[x, y, z]` exact for `bun check`, with no `as const` or casts; only inside `.flatMap`, and in a list that you keep in a constant of its own, a colour still needs `as const`), `symmetric(half)` (draw the right half, x > 0, from the top middle down to the bottom middle), `polygon(n, r, inner?)` for gears and stars (`inner` is a share of `r`, below 1), `aim(along, face)` for a `rot` you do not want to work out: the part's +Y then runs along the first direction and its +Z faces the second, `arc(r, from, to, n, at?)` for curved blades (degrees, 0 is up, clockwise), `lerp`, `add`.

`omitFrame` drops parts of the inner frame: `pelvis waist core neck backplate wingmount shoulderball upperarm elbow forearm fist knuckles thumb hipball thigh knee shin ankle footcore`. The skull always stays: every robot has a head under its helmet, and the harness makes it as small as the helmet needs. The ones that come out through thin armour as a grey corner: `core` (22 wide, 12 deep, y 2 to 16), `footcore` (8 wide, z -6 to 10) and `knee` (a bar 9.5 wide). Nothing warns you, so look for grey in `turn`, and go round them or drop them.

## Bones

World position of each joint, and the armour that usually sits there (size w × h × d, centred near the given bone-local `pos`).

| Bone         | Joint      | Usual armour                                                                                   |
| ------------ | ---------- | ---------------------------------------------------------------------------------------------- |
| `head`       | 0, 63, 0   | helmet 32-38 × 30-36 × 30-38 at 0, 15, 0; face at z +14 to +18                                 |
| `chest`      | 0, 43, 0   | 26-32 × 16-19 × 17-23 at 0, 9, 0. Shoulders begin at x = 16                                    |
| `back`       | 0, 54, -10 | pack 15-24 × 14 × 8-11 at 0, -3, -4                                                            |
| `wing.L`     | 7, 58, -14 | wings, binders, tanks. Spread by `boost`, `jump`, `slash`                                      |
| `shoulder.L` | 18, 57, 0  | pauldron 13-20 × 12-18 × 16-20 at 8, 0, 0. Follows a third of the arm's swing                  |
| `upperArm.L` | 21, 56, 0  | usually hidden by the pauldron                                                                 |
| `foreArm.L`  | 22, 45, 0  | gauntlet 10-13 × 12 × 11-14 at 0, -6, 0                                                        |
| `hand.L`     | 22, 33, 0  | fist is in the frame; add a cuff or knuckle guard                                              |
| `shield.L`   | 29, 38, 0  | mount for the `arm` slot. Stays upright in `guard`                                             |
| `hips`       | 0, 36, 0   | belt, crotch plate 8 × 8 × 13                                                                  |
| `skirtF.L`   | 6, 38, 7   | front skirt 10-12 × 11-14 × 2.5, hanging from the joint. Lifted by the thigh                   |
| `skirtS.L`   | 13, 38, 0  | side skirt 2.5-4.5 × 11-14 × 11-14 at 2, -4, 0                                                 |
| `skirtB`     | 0, 38, -8  | rear skirt 18-22 × 11-14 × 2.5, one piece across                                               |
| `upperLeg.L` | 9, 35, 0   | thigh 10-14 × 10 × 11-15 at 0.5, -7, 0                                                         |
| `lowerLeg.L` | 10, 22, 0  | shin 12-16 × 13 × 13-16 at 0, -6.5, 0; knee cap at 0, 1, 6.5                                   |
| `foot.L`     | 10, 8, 0   | boot 14-18 × 7 × 22-27 at 0.5, -4.5, 2.5. Sole at y = **-8** from the joint: that is the floor |

`drone.L` (40, 84, -8) hangs in the air, for things that fly along. `.R` bones exist too. Use them only for a part that must be on the right alone.

## Every part

| Key                      | Meaning                                                                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`                   | Unique and plain: the checker talks about parts by name                                                                                                                                                                                    |
| `bone`, `shape`, `color` | Required. `color` is a palette key                                                                                                                                                                                                         |
| `pos`, `rot`             | From the joint; `rot` is turned about x, then y, then z of the part's own axes                                                                                                                                                             |
| (on a `.L` bone)         | Copied to `.R` by itself. `side: "only"` stops that                                                                                                                                                                                        |
| `mirror: true`           | Also copies across x = 0 of the same bone: eyes, cheeks, twin nozzles                                                                                                                                                                      |
| `weld: "bell"`           | Pulls this part's back onto the part it names, on the same bone, so there is no air along the seam. See [Seams](#seams-how-a-part-sits-on-its-body)                                                                                        |
| `copies`                 | `{ n: 4, step: [x,y,z], turn: [x,y,z], scale: 0.94, orbit: [0, 45, 0], orbitAt: [x,y,z] }`. `turn` spins each copy in place, `orbit` carries it round `orbitAt` (the joint if left out): battlements, bolts, vents, feathers               |
| `inset`                  | On `box` and `plate`: a raised panel in a second colour, `{ color: "cream", margin: 2, lift: 0.35, face: "front" }`. Faces: front, back, both (a sword shows two sides), and for boxes left, right, top. The cheapest good detail there is |
| `note`                   | Ignored. Write why, for the next reader                                                                                                                                                                                                    |

## Shapes

All are centred on `pos` unless said otherwise.

| Shape   | Keys                                                                                                                                                             | Use for                                                                                                             |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `box`   | `size` [w,h,d], `chamfer`, `taper` [x,z] scale of the TOP face, `shear` [x,z] slide of the top face                                                              | Most armour. `taper` [0.8, 0.7] makes a boot, [1.1, 1] a chest                                                      |
| `loft`  | `rings` [{y, w, d, x?, z?, corner?}] bottom to top, `corner` 0 (square), 0.3 (eight-sided), 0.5 (a diamond: a point in front)                                    | Helmets, chests, shins, beaks: anything whose section changes. y is from `pos` (the joint if left out), not centred |
| `plate` | `outline` [[x,y]...] seen from the front, `depth`, `bevel`, `bend` degrees wrapped round the body                                                                | Skirts, fins, feathers, shields, blades, emblems                                                                    |
| `cyl`   | `r` bottom, `r2` top, `h`, `axis` x/y/z, `sides`, `bevel`                                                                                                        | Barrels, joints, towers, cones. `sides` 6-8 gives nuts and roofs                                                    |
| `lathe` | `profile` [[radius, along]...] from low to high, `axis`, `sides`                                                                                                 | Nozzles, tanks, bells                                                                                               |
| `ball`  | `size` [w,h,d], `cut` 0-1 taken off the bottom                                                                                                                   | Domes, lamps, eyes. 0.5 is a dome                                                                                   |
| `ring`  | `r`, `thick`, `axis` it faces, `arc` degrees: 180 with axis z is an arch over the top                                                                            | Rims, handles, bands                                                                                                |
| `tube`  | `path` [[x,y,z]...], `r` (a list such as `[4, 2.5, 0.5]` tapers: a horn), `ribs`; a smooth curve through the points, `straight: true` for taut runs with corners | Hoses, cables, antennae                                                                                             |
| `free`  | `mesh`: whatever `free(...)` gives back                                                                                                                          | Any shape at all. See the next chapter                                                                              |

Outlines must not cross themselves. Either direction round is fine.

## Which way things face

| You want                                | Do                                                                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A twin on the other side of the body    | Nothing: `.L` parts mirror to `.R` by themselves. `mirror: true` is a second copy across the middle of the SAME bone                                                   |
| A plate that faces sideways             | Plates are drawn facing +Z. `rot: [0, 90, 0]` faces it to the mech's left, and outline +x then points BACK                                                             |
| A blade along the fist                  | `rot: [0, -90, 0]` makes outline +x run to the tip and -y the cutting edge                                                                                             |
| A plate standing on edge along a shield | `rot: [90, 90, 0]`: outline +x runs up the shield, +y points out of its face, and the depth lies sideways                                                              |
| A `loft` lying forward                  | Lofts climb +Y. `rot: [90, 0, 0]`: loft y becomes +Z, loft z becomes DOWN                                                                                              |
| Any other way                           | `rot: aim([1, 1, 0], [0, 0, 1])`: +Y runs up and out, +Z faces the front. Only +Y is exact, so draw a trumpet or a nozzle along +Y. Works in `put()` and in a mode too |

## Free shapes: anything you can make

When the eight do not say what you mean, make the mesh yourself. A free part is like a small GLB file of your own: any shape, any colours. The harness looks only at the outside:

```text
        ___                         inside:   your shape, your colours, your code
       /   \___   any mesh,
      |  __     \   any size        checked:  it is closed (no holes to look into)
       \/  \____/                             4000 triangles or fewer
                                              it does not cut other parts when it moves
```

```ts
import { BoxGeometry, SphereGeometry } from "three";
import { cut, defineMech, free, put, skin } from "../src/forge.ts";

{ name: "hood", bone: "head", shape: "free", color: "main", pos: [0, 15, 0],
  mesh: free(cut(new SphereGeometry(16, 24, 16), put(new BoxGeometry(22, 5, 20), [0, -1, 12]))) }, // a ball with an eye slit
```

`free()` takes one of three things:

| You give                                                                             | Colours                                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| any three.js geometry (`ExtrudeGeometry`, `LatheGeometry`, `TubeGeometry`...)        | the part's `color`                                                                    |
| a list: `free([{ geometry: a }, { geometry: b, color: "gold" }])`                    | a palette key, or any colour: `"#d4af37"`, `"#d4af37/metal"` (a finish after the `/`) |
| a three.js `Mesh` or `Group`, or a file: `free(await glb("wing.glb", { size: 30 }))` | from its materials. The file lives in `parts/`. Textures are dropped                  |

It runs once and becomes plain numbers. It also repairs two things by itself: faces that look inward are turned, and an open sheet gets a thickness (`free(geometry, { thick: 2 })`, 1.2u if left out).

Makers, all from `forge.ts`. Each returns a three.js geometry, so they mix with three.js's own:

| Maker                                          | Gives                                                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `skin([section, section...])`                  | a skin pulled over sections you draw, each a list of the same number of `[x, y, z]` points. The best one for armour, horns, hulls, beaks |
| `sheet((u, v) => [x, y, z], nu?, nv?)`         | a curved plate from a formula; `u` and `v` run 0 to 1. Capes, cowls, petals                                                              |
| `hull([[x, y, z]...])`                         | the tightest solid round some points: gems, wedges, faceted helmets                                                                      |
| `faces([[x, y, z]...], [[0, 1, 2, 3]...])`     | corners, then faces that name their corners. Full control                                                                                |
| `cut(a, b, c...)`, `join(...)`, `overlap(...)` | `a` without the others; all as one; only what they share. All must be closed solids                                                      |
| `inlay(body, stamp, lift?)`                    | a panel, stripe or rim that follows a curved `body` exactly: its skin, lifted 0.6u, kept only inside `stamp` (a closed solid)            |
| `warp(geometry, ([x, y, z]) => [x, y, z])`     | every point moved: bend, twist, swell. Give the geometry enough segments first                                                           |
| `put(geometry, pos, rot?, scale?)`             | a moved copy; degrees                                                                                                                    |
| `group(a, b...)`                               | several in one colour, side by side                                                                                                      |

`range(n, (i, t) => ...)` is handy for sections: `i` counts 0, 1, 2..., `t` runs 0 to 1. For a closed ring of 12 points use `i / 12`, not `t`, or the first and last point fall together.

A skin closes its own ends. A helper that a mech and a module share goes into a file in `parts/`; `parts/hood.ts` gives one falcon claw to three modules. For a stripe on a thin `sheet`, cut the formula into strips side by side: two sheets on top of each other weave through one another.

### Seams: how a part sits on its body

A part can touch in one point and still look like a loose sticker from the side. `inspect` measures the air behind every part. There are three ways to close it:

```text
   loose                 weld: "bell"            inlay(bell, stamp)
    __                     __                      
   |  |  /               |  \_/                    |/   the panel IS the skin
   |  | /                |   /                     /    of the bell, lifted
   |__|/   <- air        |__/   its back is       |/    0.6u inside the stamp
      /                    /    pulled onto       /
     /  bell              /     the bell         /
```

- **`weld: "<part>"`** names another part of yours on the same bone. Any part can have it, plain or free: the side that looks at that part is stretched onto it and 0.7u in. The front stays as you drew it. It reaches 5u.
- **`inlay()`** for thin panels, stripes and rims on a curved free shape. It is solid inside: on a body that you hollowed with `cut`, make the inlay from the whole body and cut it too, with a cutter 0.3u bigger. Do not lay a second `sheet` over a curve by hand: the two surfaces weave through each other and look torn. Give both parts the same `pos` and `rot`.

```ts
const hood = new SphereGeometry(16, 24, 16);
{ name: "hood", bone: "head", shape: "free", color: "main", pos: [0, 15, 0], mesh: free(hood) },
{ name: "stripe", bone: "head", shape: "free", color: "trim", pos: [0, 15, 0], mesh: free(inlay(hood, put(new BoxGeometry(4, 40, 40), [0, 14, 0]))) },
{ name: "badge", bone: "head", shape: "box", color: "gold", size: [8, 6, 3], pos: [0, 20, 15], weld: "hood" },
```

Inside one mesh, points closer than 0.05u become one point, so a tube you close by hand has no slit. Parts on two different bones are never welded: there the robot bends.

A cutter must end well inside a shape or well outside it. If its edge is level with a corner, a thin dark line stays, and no check sees it.

Edges sharper than 32° stay hard, softer ones are shaded round. `pos`, `rot`, `mirror`, `copies` and the copy to `.R` work as on every part. One free shape may hold a whole helmet or only an emblem, but make each thing that has its own name its own part: then the checker can name it. `modules/conch-cannon.ts` is an example of `skin`, `warp`, `cut` and a list with colours.

Free shapes are for the few big forms people remember, such as the head, the shoulders or the weapon. Plain shapes are quicker to write and to change for the rest.

## Armour regions: what breaks and swaps

Armour is cut into regions by bone. Each comes off in one piece, takes its hardpoints with it, and can be lent to another mech.

| Region         | Bones                           | Carries  | hp  |
| -------------- | ------------------------------- | -------- | --- |
| `head`         | head                            | crest    | 60  |
| `chest`        | chest                           |          | 120 |
| `waist`        | hips, skirts                    | hip      | 60  |
| `pack`         | back, wings                     | back     | 50  |
| `pauldron.L/R` | shoulder                        | shoulder | 50  |
| `sleeve.L/R`   | upperArm, foreArm, hand, shield | arm      | 40  |
| `leg.L/R`      | upperLeg, lowerLeg, foot        | shin     | 80  |

`hp: { chest: 200 }` changes one. Because regions swap, keep each one whole: a strap that starts on the chest and ends on the pack looks cut when either leaves.

`loose: { shoulder: 0, wing: 0.5 }` says how far his plates swing when he moves: 0 is bolted on, 1 is normal. Leave it out until `inspect` or your eyes ask for it. [Which plates swing](../guides/moves.md#loose-armour).

## His great move

`skill: { move: "stomp", title: "White-out" }` gives him one move that nobody else has. `move` is how his body does it, and there are four. `title` is what people call it. All the rest comes from his [effects](../guides/make-an-effect.md#a-great-move) on that move: what you see, who is hurt, and when.

| `move`  | His body                                           | Good for                                                 |
| ------- | -------------------------------------------------- | -------------------------------------------------------- |
| `stomp` | leaps, and comes down with all his weight          | what breaks out of the floor, a wave, a ring             |
| `call`  | one arm goes up and calls, then comes down on them | what falls from the sky, what flies at them, gates       |
| `whirl` | turns twice on the spot, arms out                  | a ray that goes all round, a storm, a ring of blades     |
| `open`  | curls up, then his chest opens                     | a ray out of him, a roar, his own shape that flies ahead |

Each has one moment, `@hit`, when it breaks loose. Examples: `sastruga`, `mantle`, `aerogram`, `kestrel`.

## Slots: where modules plug in

A module is drawn once in its own space with its plug at the origin. The mount turns it, the right side is mirrored, and on armour it feels for the surface and settles on it, so one module fits every mech.

| Slot           | Directions in the module's space       | Size S       | Size M       | Size L       |
| -------------- | -------------------------------------- | ------------ | ------------ | ------------ |
| `hand.L/R`     | +Z muzzle or tip, +Y up, origin = grip | 12 × 23 × 32 | 18 × 35 × 56 | 30 × 44 × 86 |
| `arm.L/R`      | +Z shield face, +Y up, origin = strap  | 20 × 20 × 14 | 28 × 38 × 17 | 34 × 52 × 19 |
| `shoulder.L/R` | +Y out of the socket, +Z forward       | 10 × 11 × 15 | 14 × 17 × 26 | 18 × 24 × 54 |
| `back`         | +Y out (backward), +Z up               | 14 × 11 × 15 | 26 × 17 × 28 | 54 × 26 × 44 |
| `hip.L/R`      | +Y out, +Z forward, +X down            | 10 × 8 × 12  | 14 × 10 × 20 | 18 × 12 × 48 |
| `shin.L/R`     | +Y out, +Z forward, +X down            | 8 × 7 × 10   | 12 × 10 × 15 | 14 × 13 × 21 |
| `crest`        | +Y up, +Z forward                      | 10 × 10 × 11 | 18 × 17 × 19 | 28 × 26 × 28 |
| `drone.L/R`    | +Z forward, +Y up, origin = middle     | 12 × 12 × 18 | 18 × 18 × 29 | 24 × 24 × 40 |

The slots of a [form](transform.md#the-slots-of-a-form) work the same way. They exist on robots with that form in `modes`, and show only in the form:

| Slot                            | Directions in the module's space                          |
| ------------------------------- | --------------------------------------------------------- |
| `ship-gun`, `ship-side-gun.L/R` | +Y out of the hull, which is **down**, +Z ahead           |
| `ship-wing.L/R`                 | +Y out to the side, +Z ahead                              |
| `ship-engine`                   | +Y out, which is **back**, +Z up                          |
| `tank-gun`, `tank-top-gun`      | +Y up, +Z ahead                                           |
| `tank-wheel.L/R`                | +X out to the side, +Y up with 0 on the ground, +Z ahead  |
| `tank-plate`                    | +Y out, which is **ahead**, +Z up, so +X is his **right** |

Width × height × depth, x × y × z. A **gun** ends at z = 38 in every size, a little earlier with a wide mouth, because in one hand it hangs down beside the leg: a big gun is a thick one with a big muzzle. Only blades use the rest of L. The room is not centred on the plug; `bun run new module <name> <slot> <size>` writes the exact limits into the file with a block that fills them. `inspect` refuses a module that sticks out of its size and says when a smaller size would do. Sizes also set hp: 20, 40, 70.

`bun run shot kestrel sockets` draws the room of size L around each slot, on a robot. Look at it before you plan a module: the room of `back` ends at the chin, so make a pack wide, not tall, or lift the plug: `mounts: { back: { pos: [0, 8, -8] } }`, on your robot or in a loadout. To show beside a normal head it goes up to about `[0, 19, -10]`; then give the pack a foot that reaches down to the armour. From the front a normal head hides the middle 34u of it, and the shoulders hide what is low: the boosters show if they stand out past 17u, beside the head.

A thing on the shoulder stands on top of it and looks ahead, which is right for a cannon. For shoulder **armour**, turn it outward and sink it: `mounts: { shoulder: { pos: [14, -1.5, 4], rot: aim([0.25, 1, 0], [1, -0.2, 0.75]) } }`.

## Modules

```ts
import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "thermal",
  title: "Thermal rifle",
  concept: "What everyday thing is it made from, and what does it do?",
  fits: ["hand"], // one or more slots; it must suit the directions of each
  size: "M",
  hold: "gun", // hand only: "gun", "blade", "staff" or "palm"
  muzzles: [[0, 5.5, 38.2]], // where shots leave, along +z. Every gun needs one. Becomes muzzle_<slot>_<n> in the GLB
  effects: [{ play: "muzzle", on: "shot" }], // effects/muzzle.ts at each shot. More: docs/guides/make-an-effect.md
  palette: { body: "@main", trim: "@accent", dark: { color: "#24272e", finish: "matte" } },
  parts: [{ name: "grip", shape: "box", color: "dark", size: [2.8, 7, 3.6], pos: [0, -0.5, 0] }],
});
```

- `@main`, `@second`, `@accent` take the mech's own colours, so an add-on looks as if it belongs. Keep one or two colours of its own.
- Parts take no `bone`. `mirror` works; there is no `.L`.
- "Held" means a chain of touching solids back to the plug (on a mech: back to the bone's frame). A cap on a loose pipe floats as long as the pipe does.
- Something must sit at the plug: a handle through the fist, a foot sunk into the armour.
- `gun`: barrel along the forearm, handle at the origin, body near y = +5, up to z = 38 minus 0.6 of the muzzle's radius (a mouth 9u in radius ends at z = 32), because the barrel points at the floor when the arm hangs. Keep the stock short, to about z = -12: behind the fist it goes up along the arm, and a long one cuts into the shoulder. `blade`: across the fist, forward when the arm hangs, upright when raised; the edge faces -Y. It may use the whole room, to z = 62.
- `staff`: like a blade, but it **stays upright** in every clip: a pole, a banner, a lantern, an umbrella. It leans 16° away from the face, tips forward in a strike, and may go up to 20u higher than a blade (z = 82 in size L). The end below the fist stops at z = -24, near the floor. Things that hang from the tip hang to -Z. -Y is the front, and in the right hand -X is away from the head. Example: `cay-neu`. Never draw a long pole as armour on `hand.R`: it swings with the arm and goes into the floor.
- `palm`: worn on the open hand. He lifts the arm, the wrist bends back, and it shoots a ray **out of the palm**: +z is the way the palm looks, +y is where the fingers point, the origin is the wrist. Draw a glove round the fist (x -4 to 4, y 0 to 8, z -4 to 4), fingers above it, and the eye of the ray in front. One gives the move `palm`, and one in each hand `palm-both` too. The ray is an effect with a `beam`, and the move holds still for 0.45 s of it. Example: `hex-palm`, on `ironhex`.
- In a fold, whatever the hands and arms carry hides by itself. A hand weapon can also be the gun of a ship or a tank: `fits: ["hand", "tank-gun"]`.

### Weapons for two hands

Add `second` and the weapon is held in both hands in every shared clip. You draw no pose: the clips say where the weapon goes, and both arms are solved onto it.

```ts
hold: "blade",
second: { at: [0, 0, 16] }, // where the other fist closes, 7 to 20u from the grip
```

| Kind                       | `second.at`                                                                            | Moves like                                |
| -------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------- |
| Pole (scythe, oar, hammer) | ahead of the grip, z 13 to 19                                                          | a wide sweep from right to left           |
| Long hilt (greatsword)     | behind the grip, z -8 to -11                                                           | raised at the shoulder, cut down in front |
| Long gun                   | ahead and a little below, z 14 to 18, y -1 to -4, `along: "y"` for an upright foregrip | body side on, barrel level                |

A scythe from its side. The bar bends up before the blade, so the blade has room to hang:

```text
   y
  +8                          .--------.
   0   o-------------o-------'       \  \     the bar bends up to y = 6-8
      grip         second             |  |
      z = 0        z = 16   :         |  |    the blade: broad at the start,
 -10                        :         | /     its edge faces back to the hands,
 -20   the left arm swings  : z = 28  |/      thin at the tip
```

- There must be a bar to hold, about 3u thick and never over 6.5u. `along` is the way it runs, `"z"` if left out.
- Stay close to the weapon's middle line: every unit off it is a unit of reach lost.
- It needs the other hand empty and no module on the other arm (`"arm.L": "none"`). Otherwise the same weapon is held in one hand, so nothing breaks. `inspect <mech>` prints `"hands": "both"` when it works, or what is in the way.
- `gatling`, `kettle-bazooka`, `tide-scythe` and `furrow` are examples of each.
- In a game, play the plain clips (`out/clips.glb`) once the weapon is knocked away. `bun run export --clips <weapon>` writes the two-handed set, which fits every mech.

`mounts` on a mech or a loadout: `false` removes a hardpoint, `max` caps its size, `pos` and `rot` move it, and a loadout changes it for that refit only. This is a strong tool: a pack that is lifted and pushed back shows beside the head and leaves the wings free.

- On `back`, `shoulder`, `hip`, `shin` and `crest`, the plug finds the armour by itself. `pos` **replaces** that place, `rot` replaces its usual turn, which is `[-90, 0, 0]` on `back`, `[0, 0, -90]` on `hip` and `shin`, and none on `shoulder` and `crest`. Both are in the axes of the bone (+x the mech's left, +y up, +z ahead); the right side is mirrored. The advice of `inspect` prints a full `pos`.
- On `arm`, `pos` is **added** to the usual strap, in the shield's own directions: `[0, 0, 3]` is 3u further from the arm, `[0, 4, 0]` is 4u towards its top. For a tall shield start with `rot: [25, -35, 0]`: it then shows its face in the main view, not its edge. At rest a shield leans with the bent arm, about 45 degrees, faces outward and a little forward, and shows its back from the other side, so finish both and put the emblem high. `"arm.L": { rot: [0, -40, 0] }` turns its face further to the front; `rot: [20, 0, 0]` stands it more upright. In `guard` it faces front.
- On a slot of a form, `pos` is the place where the plug feels for the hull, in the directions of the finished machine (+x left, +y up, +z ahead). It replaces the usual one.
- A `hand` cannot be moved.

## Loadouts

```ts
export default defineLoadout({
  name: "siege-kestrel",
  title: "Siege Kestrel",
  concept: "...",
  base: "kestrel",
  regions: { pauldron: "rampart", leg: "rampart", pack: "none" }, // "none" = bare frame
  slots: { "hand.R": "gatling", "arm.L": "leaf-buckler", back: "booster" }, // "none" empties a slot
  mounts: { "arm.L": { pos: [3, -2, 4] } }, // the buckler, clear of the borrowed shoulder
});
```

An exact name beats one without a side: `{ hand: "gatling", "hand.L": "none" }`. Borrowed armour keeps its own colours and its own mounts.

## Limits

The head share counts head solids thicker than 5u and wider than 40% of the widest one. 30,000 triangles with the frame and the gear (42,000 with a loadout). The parts of a ship or a tank do not count here: they are hidden while he is a robot. At most 260 solids. Armour stays within 75u of the middle.

`inspect` samples every shared clip this robot has and reports solids that cut more than 4.5u into another limb, the head, chest, back or floor. Neighbours that share a joint may overlap, and so may anything that already does at rest. Curved cowls and bent plates are judged by their real shape, so a head inside a hood is fine.

## The clips

The robot plays only what fits his gear: [who gets which, and the whole list](../guides/moves.md). All moves stay in place. A blade brings `slash` `sweep` `thrust` `chop`, a gun `shoot` `burst`, a staff `slash` `chop`, and any muzzle on the body `launch`. `guard` holds the left arm in front.

## In the GLB

`bun run export <name>` writes the full model, good for Blender. For a game use `--one` or `--parts`: see [Use it in a game](../guides/use-in-a-game.md).

Every piece is skinned to the same 43 joints: 32 of the robot, and 11 that carry the parts of a ship or a tank. `piece_<region or slot>` is one mesh each: hide it to break it off, and spawn the same mesh as debris. `socket_<slot>` and `muzzle_<slot>_<n>` are empty nodes to parent things to. The extras of each animation hold `loop`, `speed` in m/s (move this fast in `walk` and `run` and the feet do not slide), `needs`, and what happens when: [the events](../guides/use-in-a-game.md#the-events). In a robot that transforms, some bones also have scale tracks: that is how a sword hides and a cannon comes out. Models are about 2m tall and face +Z. `bun run export <module>` writes a module alone, plug at the origin, for pick-ups and shops.
