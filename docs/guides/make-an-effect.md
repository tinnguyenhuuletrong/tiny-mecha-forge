---
title: Make an effect
description: Fire, smoke, sparks and streaks, made for one robot, checked on that robot, exported with him.
---

![An octopus robot fires ink; a robot swings a sword that leaves a glowing streak](../assets/effects.jpg)

Tell your agent what you want to see: "When Tako shoots, a black cloud of ink. The sword leaves a red streak." This page says what it does then.

```text
   1. write          2. attach              3. look           4. export

   effects/ink.ts -> modules/ink-cannon.ts  shot tako fx  ->  tako.glb
   layers of         play "ink"         ->  the effect ON     tako.fx.json
   particles         on "shot"              the robot, in     tako.fxpack
                                            his own move
```

## 1. Write it

```bash
bun run new effect frost
```

You get `effects/frost.ts`: a burst that works. An effect is a list of **layers**, and each layer is one kind of particle.

```ts
export default defineEffect({
  name: "frost",
  title: "Frost",
  concept: "A breath of ice: a white puff, and splinters that fly out and fall.",
  duration: 0.05, // how long it gives birth, not how long you see it
  layers: [
    {
      name: "splinters",
      spawn: { count: 20 }, // 20 at once. rate: 60 would be 60 in a second
      life: [0.3, 0.6], // seconds. Two numbers: each particle gets its own
      from: { shape: "cone", angle: 30 }, // out of the muzzle, 30 degrees wide
      speed: [2, 5],
      move: { gravity: 9.8, drag: 1, floor: 0.02 },
      size: [0.02, 0.05],
      color: ["#ffffff", "@accent"], // a mix. "@accent" is the paint of the robot that plays it
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
    },
  ],
});
```

Metres, seconds, degrees. `+z` is the way it points. [Every word is here](../reference/effect.md).

What reads well has three steps, in this order:

```text
   0.00 s          0.05 s             0.3 s                0.8 s

     \|/            .::.            .oOOo.   ' .
    --*--    -->   (####)  '  -->  (      )      .   -->    gone
     /|\            '::'  .         'oOOo'  .  '

   flash: 1 star,  body: smoke or   bits: sparks or
   very bright,    flame, slows     stones, fly far,
   0.08 s          down soon        fall
```

- **Short.** A fight is fast. What stays longer than 1 or 2 seconds hides the next blow.
- **What is it made of?** An octopus squirts ink, a castle throws stones and dust, a lantern robot burns warm. The same muzzle flash on everybody says nothing.
- **One thing is big, the rest is small.** Ten large smoke balls and thirty tiny sparks, not forty things of one size.
- **Light it.** A layer with `draw: { as: "light" }` makes the armour next to it shine.

## 2. Attach it

A weapon brings its own effects. The robot has those of the body.

```ts
// modules/ink-cannon.ts
effects: [{ play: "ink", on: "shot" }],
```

```ts
// modules/ember-saber.ts
effects: [
  { play: "streak", on: "swing", at: [0, 0, 36], color: "edge" },
  { play: "clang", on: "hit" },
],
```

```ts
// mechs/tako.ts
effects: [{ play: "dust", on: "land", size: 1.5 }],
```

| `on`               | It plays                                                            | Needs                    |
| ------------------ | ------------------------------------------------------------------- | ------------------------ |
| `"shot"`           | each time the gun fires, at its muzzle, in every move that fires it | `muzzles`                |
| `"swing"`          | as long as the blow hurts                                           | `at`, and `loop: true`   |
| `"always"`         | all the time. On an engine of a ship: as long as he is a ship       | `at`, and `loop: true`   |
| `["run", "boost"]` | as long as one of [these moves](moves.md) plays                     | `at`, and `loop: true`   |
| `"land"`           | when he comes down as a tank, or as a robot again. Only in a mech   |                          |
| `"hit"`, `"break"` | when the game says so: a blow lands, a piece falls off              | the game knows the place |

You never write a time. The harness knows when each move fires and when it hurts, and if a move changes, the effect moves with it.

`at` is the place in u, in the module's own space. `toward` is the way it points (`+z` if you leave it out), `mirror: true` puts a second one on the other side, `size: 2` makes it twice as big. `color` is a key of the module's own palette: then `@accent` in the effect is the colour of **this blade**, not of the robot.

## 3. Look at it

```bash
bun run inspect ink
```

```bash
bun run shot ink
```

```bash
bun run shot tako fx
```

`inspect` says which word is wrong, how many particles there are and how long it lasts. `shot ink` shows eight moments of the effect alone. **`shot tako fx` is the one that counts**: a row for each effect, on the robot, in the move that plays it, from before to after.

```text
   shot tako fx

   ink: shoot       [0.29 s] [0.34 s] [0.43 s] [0.62 s] [0.97 s]
   ink: ship-fire   [0.12 s] [0.17 s] ...
   ink-trail: ship  ...
```

`fx:shoot` shows one move only. A weapon works too: `bun run shot ink-cannon fx` puts it on a robot first. Ask yourself:

- Does it start **at** the barrel, and does it point the right way?
- Can you still see the robot and his weapon?
- Is it his colour, or the colour of the weapon?
- Is it gone before the next blow?

In the [hangar](../getting-started/quickstart.md) (`bun run dev`) the effects play live with the moves.

## 4. Export it

`bun run export tako --parts` writes them next to the model:

```text
   tako-parts.glb       the robot, his moves, a node where each effect sits
   tako-parts.fx.json   effects and cues as text, for you to read
   tako-parts.fxpack       the same, packed, ready for the graphics chip
```

The text is in the GLB too (`extras.effects` on the top node), so one file has everything. But no engine plays particles from a GLB by itself: that needs a small player. We have one for the web, and [a guide for every other engine](../reference/effect-engine.md).

One effect alone: `bun run export ink`.
