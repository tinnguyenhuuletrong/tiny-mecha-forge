---
title: Every word of an effect
description: The recipe format. Layers, births, moves, looks.
---

This is what `effects/<name>.ts` and an `.fx.json` file may say. How to use it: [Make an effect](../guides/make-an-effect.md). How to play it in your own engine: [Effects in your engine](effect-engine.md).

It has no code and no formulas, only words and numbers. So any engine can read it, and a wrong word gets a clear message.

```text
   effect
   |-- duration, loop
   '-- layers, drawn in this order
       |-- spawn   how many, when
       |-- from    where they are born, which way they go
       |-- move    what pulls and slows them
       |-- size, colour, alpha, angle      ...and how each changes over life
       '-- draw    a picture, a solid, a tail, a ribbon, or a lamp
```

Metres, seconds, degrees. `+z` of the emitter is where it points, `+y` of the world is up. Where it says **value**, write one number, or `[least, most]`: then each particle gets its own.

## The effect

| Word       | Meaning                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| `name`     | the name of the file                                                            |
| `duration` | how long it gives birth. It is over when the last particle is gone              |
| `loop`     | `true`: starts again and again until the game stops it                          |
| `layers`   | the list below                                                                  |
| `fx`       | `1`, the version. Only in the exported file; `title` and `concept` only in ours |

## Birth

| Word              | Meaning                                                                                                                                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`            | of the layer                                                                                                                                                                                                                                                                                            |
| `spawn.count`     | so many at once                                                                                                                                                                                                                                                                                         |
| `spawn.rate`      | or so many in a second, `long` seconds at most (not in a loop)                                                                                                                                                                                                                                          |
| `spawn.at`        | seconds after the start of the effect                                                                                                                                                                                                                                                                   |
| `spawn.onDeathOf` | `count` of them where each particle of that earlier layer dies: a rocket becomes a flower of sparks. They can wait in a row: rocket, seeds, petals. To draw an exact line or a loop: a first layer that you hardly see (`alpha: 0.03`) flies to the places, and where it dies the visible ones are born |
| `life`            | value, seconds                                                                                                                                                                                                                                                                                          |
| `from.shape`      | `point`, `sphere`: all ways, `toward` changes nothing. `cone`: along `+z`. `ring`: outward, flat across `+z`: a ring on the ground needs a cue with `toward: [0, 1, 0]`. `box`: along `+z`                                                                                                              |
| `from.radius`     | of the sphere, the ring, the foot of the cone                                                                                                                                                                                                                                                           |
| `from.angle`      | cone: degrees from the middle to the edge                                                                                                                                                                                                                                                               |
| `from.size`       | box: `[x, y, z]`, whole length of the sides                                                                                                                                                                                                                                                             |
| `from.fill`       | `volume` or `surface`                                                                                                                                                                                                                                                                                   |
| `from.even`       | `true`: the `count` shares the circle evenly, not by chance: the five petals of a flower, the rays of a sun. For `ring`, `cone` and `sphere`. With `onDeathOf` each one that dies gives a whole flower. It stays whole if life, speed and size are one number each                                      |
| `speed`           | value, metres per second                                                                                                                                                                                                                                                                                |
| `space`           | `world`: they stay behind when the emitter moves. `local`: they go with it, like the flame of a jet                                                                                                                                                                                                     |

## Movement

| Word           | Meaning                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `move.gravity` | 9.8 falls, -1 rises                                                                                                                                    |
| `move.drag`    | 0 flies on, 5 stops soon                                                                                                                               |
| `move.wind`    | a steady push, in the world                                                                                                                            |
| `move.orbit`   | degrees per second round the `z` of the emitter                                                                                                        |
| `move.wave`    | `{ size, speed }`: it sways that far, that often in a second, each in its own time. A `trail` gets corners if it sways more than once along its length |
| `move.floor`   | the height in the world that nothing falls through. `size` of a cue does not change it                                                                 |
| `move.inherit` | 0 to 1: how much of the speed of the emitter it takes along                                                                                            |

## Look over life

A curve is a list of points: `[[0, 0.4], [0.3, 1], [1, 0]]` means 0.4 at birth, 1 after 30% of its life, 0 at the end. Straight lines between. It is kept as 32 steps, so in a life of 30 seconds nothing can change faster than in one second: give a quick change a layer of its own.

| Word            | Meaning                                                                                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `size`          | value, half the width                                                                                                                                                                                    |
| `sizeOverLife`  | curve, times `size`                                                                                                                                                                                      |
| `color`         | `"#ff9a2e"`, or two: each particle gets a mix. In `effects/` also `"@main"`, `"@second"`, `"@accent"`                                                                                                    |
| `colorOverLife` | the same kind of list with colours, times `color`                                                                                                                                                        |
| `alpha`         | 0 to 1                                                                                                                                                                                                   |
| `alphaOverLife` | curve, times `alpha`                                                                                                                                                                                     |
| `glow`          | times brighter than white paint. Above 1 it shines: light spreads round it, in the hangar, in the pictures and in the game. 1.5 is a warm edge, 3 is fire, 6 is a spark. Smoke, dust and paper stay at 1 |
| `angle`, `spin` | values: how it is turned at birth, and degrees per second                                                                                                                                                |

## Draw

| `draw`             | What you see                                                                                                                                                                                                                                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ as: "sprite" }` | A flat picture. `look`: `soft`, `disc`, `ring`, `star`, `smoke`, `spark`. `blend`: `alpha` covers (if you leave it out), `add` only brings light. `face`: `camera`, `velocity` (along its way; `stretch`: longer when fast), `axis` (flat across the emitter). `soft`: metres over which it fades where it meets the ground |
| `{ as: "mesh" }`   | A small solid: `rock`, `shard`, `box`, or `card`: flat, like paper. With `face: "velocity"` it flies point first. It cannot fade: let it shrink. With `glow` above 1 it is flat and bright, without shadow                                                                                                                  |
| `{ as: "trail" }`  | A tail behind each particle, `long` seconds of its way. It gets thinner to its end. For a dash that does not: a `disc` with `face: "velocity"` and `stretch`                                                                                                                                                                |
| `{ as: "ribbon" }` | One sheet through all of them: a cut, a wake. See below                                                                                                                                                                                                                                                                     |
| `{ as: "light" }`  | A lamp. `size` is how far it shines                                                                                                                                                                                                                                                                                         |

![First row: soft, disc, ring, star, smoke, spark. Second row: the same, with face velocity and a stretch. Third row: a trail, a rock, a shard, a box, a card, a ribbon behind a sword](../assets/looks.jpg)

**`ribbon`: what an edge leaves in the air.** All that are born one after another are joined to one sheet, so a cut is one smooth crescent and not many dots. It is as easy as this:

```ts
{
  name: "crescent",
  spawn: { rate: 900 }, // so many edges in a second: fewer, and a fast cut has corners
  life: 0.24, // how long the sheet hangs in the air
  size: 0.35, // half of the edge, in metres. The edge lies along z: +z is the tip
  sizeOverLife: [[0, 1], [1, 0.4]], // it shrinks towards the tip: down to 0 is a thin horn
  color: ["#fff6dc", "@accent"], // two colours are not a mix here: the bright line at the tip, then the rest
  alphaOverLife: [[0, 1], [0.5, 0.8], [1, 0]],
  glow: 1.6,
  draw: { as: "ribbon" },
}
```

It tears into lines as it gets old. `life` and `size` are one number each, there is no `from`, no `speed` and no `move.wave`, and `move` may pull the whole sheet down or along. Put `at` of the cue in the middle of the edge.

A `star` has 6, 8 or 10 rays, as the dice say. `add` mixes with what is behind it: orange over a blue-grey ground looks pink, so start from a yellower orange.

Layers that differ in one number: ``...each([0, 0.1, 0.2], (at, i) => ({ name: `ray-${i}`, spawn: { at, count: 12 }, ... }))``. `each` is in `src/forge.ts`, and it keeps the types, which `.map` does not.

The pictures are a few lines in the shader. So an effect needs no image file, and a whole robot's effects are 2 to 10 KB.

## The file for a game

`bun run export` writes one **bundle** for each robot:

```json
{
  "fx": 1,
  "effects": [{ "fx": 1, "name": "ink", "duration": 0.08, "layers": [] }],
  "cues": [
    { "play": "ink", "on": "shot", "clip": "shoot", "at": 0.267, "from": "muzzle_hand_R_0" },
    { "play": "ink-trail", "on": "always", "clip": "ship", "at": 0, "until": 2.4, "from": "fx_ship-engine_0" },
    { "play": "clang", "on": "hit", "slot": "hand.R" }
  ]
}
```

| Word     | Meaning                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------- |
| `play`   | the name of the effect                                                                                                 |
| `clip`   | the move, the same name as in the GLB                                                                                  |
| `at`     | seconds in that move. The effect starts here                                                                           |
| `gather` | a shot that gathers first: so many seconds after `at` the gun fires, and its ray goes                                  |
| `until`  | and is stopped here, or when the move ends. Without it, it ends by itself                                              |
| `from`   | the node of the model. Its `+z` is the way                                                                             |
| `slot`   | `hit`, `break`: which weapon or piece it belongs to. The game knows when and where. `+z` points out of what was struck |
| `size`   | times bigger                                                                                                           |

`on: "always"` without a `clip` starts with the game and never stops.

## Limits

- A plain layer hits **no walls and no bodies**. `floor` is one flat height. [With `extra: { sim }`](effect-experiments.md#what-a-spark-bounces-off) it hits both.
- **No picture files**, no film strips. Only the six looks.
- Only one layer is sorted in itself, from far to near. Two layers lie on top of each other in the order of the list.
- 2048 particles at most in one layer of one effect.
- They do not push each other, and there is no turbulence, only `wave`. [The experiments](effect-experiments.md) have `swirl`, births on the skin of a robot, and more: the word `extra`.
- A `local` trail does not bend when its emitter turns.
