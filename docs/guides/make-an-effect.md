---
title: Make an effect
description: Fire, smoke, sparks and streaks, made for one robot, checked on that robot, exported with him.
---

![Six robots: a sword leaves a glowing crescent, a hare jumps out of the moon, a sun god lets his sun burst, a lion flies on fireworks, a falcon fires, an octopus shoots ink](../assets/effects.jpg)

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
  duration: 0.05, // how long it gives birth, not how long you see it. A layer that waits, `at: 0.3`, needs more than 0.3
  layers: [
    {
      name: "splinters",
      spawn: { count: 20 }, // 20 at once. rate: 60 would be 60 in a second
      life: [0.3, 0.6], // seconds. Two numbers: each particle gets its own
      from: { shape: "cone", angle: 30 }, // out of the muzzle, 30 degrees wide
      speed: [2, 5],
      move: { gravity: 9.8, drag: 1, floor: 0.02 },
      size: [0.02, 0.05],
      color: ["#ffffff", "@accent"], // a mix. "@accent" is the third colour in the palette of him who plays it ("@main", "@second"). Another one of his? Write its hex
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
    },
  ],
});
```

Metres, seconds, degrees. A robot is 2 to 3 metres high, a beast 1.4. `+z` is the way it points. [Every word is here](../reference/effect.md).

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
- **Light it.** A big flash with a layer `draw: { as: "light" }` makes the armour next to it shine.
- **A cut is a sheet, not sparks.** `draw: { as: "ribbon" }` draws it through all places where the edge was, with a bright line at the tip: [how](../reference/effect.md#draw). A few drops or sparks beside it say what it is made of.
- **Only what burns shines.** `glow` above 1 spreads light round it. If all of it shines, nothing does. Pure white shines in the sun too: paper is `#efe8d8`.
- **Hot, then cold.** `glow` stays the same for a whole life. A coal that goes black is two layers: the hot one, and a dark one with `onDeathOf` the hot one and `count: 1`.
- **Paper, cloth, fire.** Torn paper is small `card`s, a `shard` looks like glass. A thick `trail` without glow is a scarf or a streamer. Fire has no blue in its colour, or it turns pink.

### The wilder tools

Every layer can have a word `extra`. With it a particle can do much more. It is for the **big moment** of a robot: his heavy gun, his entrance, his end. Small effects (dust, a step, a small gun) do not need it.

| You want                                               | The word in `extra`                    | Start from                             |
| ------------------------------------------------------ | -------------------------------------- | -------------------------------------- |
| a laser, a ray, a cutting line                         | `draw: { as: "beam" }`                 | `effects/laser.ts`                     |
| a burn that stays where it hit, with cracks that glow  | `draw: { as: "mark" }`                 | `effects/laser-hit.ts`                 |
| sparks or scrap that hit walls and robots, and bounce  | `sim: { many, bounce }`                | `effects/blast.ts`                     |
| fire and smoke with a volume, that roll along a wall   | `draw: { as: "cloud", fire }`          | `effects/blast.ts`                     |
| a shock, hot air, a lens: the picture itself bends     | `draw: { as: "bend" }`                 | `effects/blast.ts`, `effects/nova.ts`  |
| smoke or dust that parts when somebody runs through it | `sim: { many, air }`                   | `effects/mist.ts`                      |
| a shield that shows where it was hit                   | `draw: { as: "shield" }`               | `effects/barrier.ts`                   |
| lightning over his armour                              | `from: "skin"`, `draw: { as: "bolt" }` | `effects/overload.ts`                  |
| he is built out of blocks, or burns to ash             | `sweep`, `from: "sweep"`, `paint`      | `effects/warp-in.ts`, `effects/ash.ts` |
| things that fall into a hole, or fly round a point     | `sim: { pull }`                        | `effects/singularity.ts`               |
| spikes, fire or cracks that run over the floor         | `run: { long, wide }`, `over`          | `effects/white-out.ts`                 |
| a swarm that bends its way and lands on them           | `seek: { long }`                       | `effects/return-to-sender.ts`          |
| his own shape flies at them                            | `from: "skin"`, `seek: { whole }`      | `effects/seven-shadows.ts`             |
| lightning that jumps from one to the next              | `from: "target"`, `as: "bolt"`         | `effects/live-wire.ts`                 |
| it falls on them from the sky, or opens under them     | `from: "target"`, `over`               | `effects/live-wire.ts`                 |
| a hole in the air, to another place                    | `draw: { as: "gate" }`                 | `effects/return-to-sender.ts`          |

- **Make it his own.** The files on the right are places to start, not the answer. An octopus does not shoot our blue laser: he squirts a ray of ink that eats into the floor.
- **The plain layer comes first.** Leave `extra` out in your head: is it still a good layer? An old phone plays only that. What is nothing without its extra gets `only: true`.
- **One or two wild layers** in an effect, and plain ones round them. If all of it is wild, nobody sees the robot.
- Does it hit things? Look at it beside a wall: `bun run shot blast wall`. A ray ends there, a burn lies on it. What he shoots flies at it with `bun run shot nectar-spit wall to:1,0,0`.

[All words, what they cost, and what does not work yet](../reference/effect-experiments.md).

### A great move

A robot can have one move of his own: [`skill`](../reference/blueprint.md#his-great-move). Three lines in his file, and one effect:

```ts
// mechs/sastruga.ts
skill: { move: "stomp", title: "White-out" },
effects: [{ play: "white-out", on: ["stomp@hit"], bone: "root", at: [0, 1, 20] }],
```

**The effect is the move.** Nobody writes down who is hurt: the arena reads it from the words of the layers.

```text
   the effect has              who is hurt                              when
   run                         who stands on the way                    when it comes past
   seek, or from "target"      the three that he means                  when it lands
   draw: "beam"                whom the ray touches as it goes round    at that moment
   none of these               all who are nearer than 2.2 m            at @hit
```

- **One idea, and it is his.** An ice yacht breaks the ice, an air letter sends all the mail back. Say it in one sentence first. If it fits two robots, it is no good yet.
- **Big.** People see it from above and from far. A spike is as high as his chest, a gate as large as his head, the way is 4 m long.
- **Loud, then gone.** It may have 300 particles and more, but after 2 seconds the floor is free.
- `bone: "root"` is the floor under him, and does not lean with him: take it for all that runs, falls or opens there. `at: [0, 1, 20]` is in front of his feet.
- From `"target"` the place is the middle of somebody's body. `over: 0.02` brings it to the floor under him, `over: 5` into the sky over him. To let it fall: a cue with `toward: [0, 1, 0]` and a negative `speed`.
- **A ray that goes round with him** (`whirl`): `spawn: { rate: 60 }`, `life: 0.05`, `space: "local"`. Each is new, so each ends at what stands there now. Example: `effects/all-ships-home.ts`.
- `bun run shot <name> fx:stomp@far` shows it from above, as the arena does, until the last particle is gone. Three grey posts stand there when it needs somebody to hit. `fx:stomp@plain` is the same for an engine without the extras.
- **For each target one.** The first birth goes to the nearest target, the second to the next, and so on. So `count: 3` serves three, and a stone and its tail go to the same one if their layers start together with the same `count`.
- **When does it hurt?** At most three blows count, and those less than 0.15 s apart are one. What lies under a target hurts 0.1 s after its birth, what comes from more than 1 m over him when its life ends.

What people ran into, so you do not:

- **Without `from`, it flies all ways.** That is the shape `point`. Straight up, down or ahead is `from: { shape: "cone", angle: 0 }`.
- **A `run` begins under him.** So the cue stands in front of his feet, or the first spike is inside him.
- **A `trail` has a flat head.** You see it when it is thick. A `disc` on the same way hides it.
- **`smoke` gets holes** in the second half of its life. A body of steam that has to stay whole grows with `sizeOverLife`.
- **A child looks where the emitter looks**, and not where its parent flew. With `move: { inherit: 0.001 }` and `face: "velocity"` it stands still and points along the way of its parent.
- **What has to cover something is later in the same list.** Between two effects nobody knows which is in front.
- **`whirl` turns him to his left:** the way of a positive `run.turn`. In a ring with `even: true` round a cue that points up, the first one is at his left side, 90 degrees.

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
effects: [
  { play: "dust", on: "land", size: 1.5 },
  { play: "jet", on: ["boost", "ship-boost"], bone: "lowerLeg.L", at: [0, -14, -10], toward: [0, -1, 0], mirror: true },
],
```

```ts
// creatures/portmanteau.ts
effects: [
  { play: "clang", on: ["bite@hit"], bone: "jaw", at: [0, 0, 18] },
  { play: "dust", on: ["to-suitcase@land", "suitcase-hop@land"] },
],
```

| `on`               | It plays                                                                                                                                             | Needs                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `"shot"`           | each time the gun fires, at its muzzle, in every move that fires it. A gun without one gets the plain `muzzle` flash, and `inspect` names it         | `muzzles`                |
| `"swing"`          | while the weapon falls and hurts. Only in a weapon                                                                                                   | `at`                     |
| `["run", "boost"]` | as long as one of [these moves](moves.md) plays                                                                                                      | `at` in a weapon         |
| `"always"`         | all the time. On an engine of a ship: as long as he is a ship                                                                                        | `at`, and `loop: true`   |
| `"land"`           | when he comes down: from a jump, as a tank, as a robot again. Only in a mech                                                                         |                          |
| `"hit"`            | when the game says so: **his** blow or shot lands. `+z` comes out of what he hits. In a list, `["hit"]`, it is the move in which **he** takes a blow | the game knows the place |
| `"break"`          | a piece of armour or a weapon breaks off                                                                                                             | the game knows the place |

You never write a time. The harness knows when each move fires, when it hurts and when he lands, and if a move changes, the effect moves with it.

**Going on, or once?** In a `"swing"` or a move, an effect with `loop: true` goes on as long as it lasts. Without `loop` it plays once, when the blow or the move begins: a kick of dust, a ring, a flash.

**At a moment in a move?** `["thrust@hit"]` plays once when the blow lands or the first shot flies, `["jump@leap"]` when his feet leave the ground, `["jump@land"]` when they are back. A change of form, such as `to-ship`, has `@leap` and `@land` too. `["slash@swing", "chop@swing"]` is `"swing"` for those blows only: an arc suits a slash, a thrust wants something else.

**A creature?** It has no weapons, so all its effects are in its own file. `on` is a list of its own moves: `inspect` writes them down, also those of the [thing it turns into](make-a-creature.md#make-it-turn-into-a-thing). `ram`, `bite`, `snip` and `tail-sweep` have `@swing` and `@hit`, `to-<form>` and `from-<form>` have `@leap`, when the change begins, and `@land`, when its weight comes to rest: there the dust flies. `<form>-hop` has both too. Nothing marks a single step or an opening mouth: use a `loop`, or let the layers wait with `spawn.at`. `bone` is a joint of its body. A creature with `size: 1.6` has effects 1.6 times as big: write them as if it were 1. `@main`, `@second` and `@accent` are the first three colours of its palette.

**A piece breaks off?** `+z` is the way it flies, and the effect rides on it: what comes at once (`count`) stays at the wound, what comes with a `rate` is a trail behind the piece. A big piece makes it bigger, up to 1.8 times: make it for the head, not for a finger. Everybody has `effects/scrap.ts` until his mech has a `"break"` of its own: a lantern spills its oil, a tree loses its leaves.

**His finishing move?** His heaviest blow: `["chop@hit"]`, or `"shot"` of his big gun. **He is destroyed?** `["shutdown"]`: the power fails, and he goes down on one knee.

**A laser is two effects.** The ray, at the barrel (`on: "shot"`), and what it does where it lands (`on: "hit"`): a burn, sparks. If he also strikes with a blade, `"hit"` would burn at each blow: then put the burn on `["chop@hit"]`, at a place in front of him. **Does the ray gather light first?** Give the ray a `spawn.at`, and change nothing else: the harness starts the effect that much sooner, so the ray, the kick of the gun and the damage are one moment. `inspect` says it if a move has no time for it. What is no ray starts at 0. The game knows how far it goes and where it ends. In the pictures nobody knows, so the ray leaves the sheet `shot <mech> fx`. With `wall` it ends there, and a burn lies on it: `bun run shot laser wall`, `bun run shot laser-hit wall`.

**A special that only the game starts**, with no move of its own? Do not attach it. It is a file by itself, `bun run export <effect>`, and the game plays it where it wants.

**He turns into a ship or a tank?** That is the moment everybody looks at. `["to-ship"]` and `["from-ship"]` are moves like all others, `["ship", "ship-boost"]` are his moves in the air, and a gun that sits in a slot of the ship fires in `ship-fire` by itself.

`at` is the place in u, like all that you build: 50 u are 1 metre. In a module it is in the module's own space; in a mech in the space of `bone` (the ground under him if you leave it out), just as for a part. `toward` is the way it points (`+z` if you leave it out). Both turn with the bone: in a blow the head looks down, and so does `+z`. `mirror: true` puts a second one on the other side, also on the other foot, `size: 2` makes it twice as big. `color` is a key of the module's own palette: then `@accent` in the effect is the colour of **this blade**, not of the robot.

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

`inspect` says which word is wrong, how long it lasts, how many particles there are at `most`, how many metres they `reach`, and how many square metres its pictures `cover`: above 60 is too much. For a robot or a creature it says where each cue plays, and at which second. `shot ink` shows eight moments of the effect alone. **`shot tako fx` is the one that counts**: a row for each cue (the same on all four feet is one row), on the robot, in the move that plays it, from before to after.

```text
   shot tako fx

   ink: shoot       [0.29 s] [0.34 s] [0.43 s] [0.62 s] [0.97 s]
   ink: ship-fire   [0.12 s] [0.17 s] ...
   ink-trail: ship  ...
```

`fx:shoot` shows one move from start to end, in twelve moments, with everything that plays in it. Look at `fx:to-ship` like that. `fx:break` shows two pieces that fly off. A weapon works too: `bun run shot ink-cannon fx` puts it on a robot first. Ask yourself:

- Does it start **at** the barrel, and does it point the right way?
- Can you still see the robot and his weapon? Look from behind too, with `fx:shoot@back`: there is the camera of the game. And `fx:shoot@front`: is the face free? A big one fits into `fx:launch@wide`. `shot` tells you if it is so white that nobody sees anything. For a strategy game, `fx@rts` looks from above, on grass: thin smoke and pale green vanish there.
- Is it his colour, or the colour of the weapon?
- Is it gone before the next blow?

In the [hangar](../getting-started/quickstart.md) (`bun run dev`) the effects play live with the moves.

## 4. Export it

`bun run export tako --parts` writes them next to the model:

```text
   tako-parts.glb       the robot, his moves with the times of each effect, a node where it sits
   tako-parts.fx.json   how the effects look, as text, for you to read
   tako-parts.fxpack       the same, packed, ready for the graphics chip
```

The text is in the GLB too (`extras.effects` on the top node), so one file has everything. But no engine plays particles from a GLB by itself: that needs a small player. We have one for the web, and [a guide for every other engine](../reference/effect-engine.md).

One effect alone: `bun run export ink`.
