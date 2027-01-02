---
title: Make a weapon or add-on
description: Pick a slot, pick a size, fill the box. Also for two hands.
---

```bash
bun run new module frost-lance blade L
```

The words are: name, slot, size. The new file says how much room you have.

| Slot          | For                             |
| ------------- | ------------------------------- |
| `hand`        | guns, blades, tools             |
| `arm`         | shields                         |
| `shoulder`    | cannons, rocket pods, lamps     |
| `back`        | boosters, tanks                 |
| `hip`, `shin` | small missiles, magazines       |
| `crest`       | antennae, horns                 |
| `drone`       | things that fly beside the mech |

## Directions

You draw the module on its own. The **plug** is at 0, 0, 0.

```text
   hand (gun, from the side)              shoulder, back, hip, shin

        +y                                     +y  out of the armour
        |   ______________                      |
        |__|______________|=====> +z         ___|___
        [grip]          muzzle               | body |
          0                                  |__[]__|   <- plug, sunk in
                                             ~~~~~~~~~  the armour
```

- A **gun** goes up to z = 38. Longer, and it cuts the floor when the arm hangs down.
- A **blade** goes up to z = 62. Its sharp side looks down (`-y`).
- A **staff** goes up to z = 82 (size L) and always stands upright: a pole, a banner, a lantern.
- A **palm** is a glove: no handle, and the shot comes out of the open hand. `+y` is where the fingers point.
- Something must be at the plug: a handle in the fist, or a foot in the armour.

## Colours

```ts
palette: { body: "@main", trim: "@accent", dark: { color: "#24272e", finish: "matte" } },
```

`@main`, `@second` and `@accent` are the colours of the mech that wears it.

## Fire and smoke

One line gives a gun its flash: `effects: [{ play: "muzzle", on: "shot" }]`. A blade gets a streak, an engine a flame. [Make an effect](make-an-effect.md) has the list, and how to make your own.

## Two hands

![Scythe, oar, bassoon gun, greatsword, gatling: all in two hands](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/two-hands.gif)

Add one line. It says where the second fist closes:

```ts
second: { at: [0, 0, 16] },
```

You do **not** draw a pose. The moves say where the weapon goes, and the computer bends both arms to hold it.

```text
   scythe, hammer                  greatsword                    big gun

   ==[1]=====[2]====)         [2][1]==========>            ====[1]==[2]====>
   sweeps from side           raised, then cut              body turned side on,
   to side                    down in front                 barrel level

   [1] = main hand            [2] = second hand, 7 to 20u away
```

The other hand must be empty, and that arm must have no shield. If not, the robot holds the weapon in one hand. Nothing breaks. `bun run inspect <mech>` tells you: `"hands": "both"`, or `"one: arm.L carries wingcase"`.

## Shields

A shield faces out and a little forward, so people see its back too. Finish both sides. In the `guard` move it faces the front.
