---
title: Make a creature
description: An ox, a bird, a monster. Another body, the same way of working.
---

A robot stands on two legs. A creature does not have to:

```text
      __                       \\   //                     ____
     (oo)____                   \\_//                     |vvvv\
      \/|    |~                 ( o)>                     |^^^^|  \
        ||--||                   " "                     /|____|\__\__

   a beast: four legs       a bird: it flies       a monster: two legs, a tail
```

Each of these is a **body**: joints, moves, and what may break off. Somebody made it once. You choose one and dress it, as you dress a mech.

|            | A mech                                     | A creature                                   |
| ---------- | ------------------------------------------ | -------------------------------------------- |
| Written in | `mechs/`                                   | `creatures/`                                 |
| Shapes     | [the blueprint](../reference/blueprint.md) | the same                                     |
| Moves      | the shared ones, by what he carries        | those of its body                            |
| Breaks off | yes                                        | yes                                          |
| Game files | yes                                        | yes                                          |
| Weapons    | modules in slots                           | none: it bites, rams, sweeps with its tail   |
| Refits     | yes                                        | no. It is one whole design                   |
| Transforms | into a ship or a tank                      | [into any thing](#make-it-turn-into-a-thing) |

## Start

```bash
bun run new creature teapot beast
```

You get `creatures/teapot.ts` with a plain block on every bone. It already walks. Then go round the same loop as for a mech:

```text
   write --> bun check --> bun run inspect --> bun run shot --> LOOK --+
     ^                                                                 |
     +------------------- fix the 3 worst things ----------------------+
```

```ts
import { defineCreature } from "../src/body.ts";
import { BEAST } from "../bodies/beast.ts";

export default defineCreature(BEAST, {
  name: "teapot",
  title: "Teapot",
  concept: "A teapot that carries the tea to the guests by itself.",
  size: 1.5, // 1 if left out. The same shape, bigger: its steps, its reach and its hp grow too
  palette: { main: "#8d99a6", eye: { color: "#8ff0ff", finish: "glow" } },
  parts: [{ name: "belly", bone: "hips", shape: "box", color: "main", size: [22, 20, 22], pos: [0, 1, 0] }],
});
```

- **Read the name of a bone, then its place.** `pos` counts from the joint. The tables below say where each joint is.
- **Draw at size 1.** Everything is about as big as a mech, 100u. `size` makes a giant of it at the end.
- **The soles.** A foot must end on the floor. The table says how far under the joint that is.
- **A bird is seen from below and from behind.** Give its wings two good sides.
- **From the blueprint you need** [every part](../reference/blueprint.md#every-part), [shapes](../reference/blueprint.md#shapes), [which way things face](../reference/blueprint.md#which-way-things-face) and [free shapes](../reference/blueprint.md#free-shapes-anything-you-can-make). Its bones, slots, modules and loadouts are for robots.
- `mirror`, `copies`, `weld` and free shapes work as on a mech. `free`, `cut`, `skin`, `range` and the other helpers come from `../src/forge.ts`, also for a creature. See `creatures/postmastiff.ts`. A `.L` part gets its `.R` twin by itself.

`creatures/emberlow.ts` and `creatures/postmastiff.ts` are the beasts to learn from, `creatures/seamswift.ts` the bird, `creatures/portmanteau.ts` the monster. `creatures/broodheart.ts` is the bug: its back is a shell that swings open. `creatures/fusemite.ts` is a small one on the same body, and `creatures/clawstar.ts` the starship. All three are for a game with few triangles: big flat faces from `parts/chitin.ts` (horns, gems, legs, hooks), and no round shapes.

## The bodies

`x` is to its left, `y` is up from the floor, `z` is ahead. All in u, at rest.

<!-- bodies: written by `bun run docs` from bodies/. Do not edit. -->

### Beast

The sole is 5u under the joint of each foot. Start: `bun run new creature <name> beast`.

| Bone                   | Hangs from   | Joint at    | Breaks off with  |
| ---------------------- | ------------ | ----------- | ---------------- |
| `root`                 |              | 0, 0, 0     | (no armour here) |
| `hips`                 | `root`       | 0, 30, -14  | rump             |
| `chest`                | `hips`       | 0, 31, 10   | chest            |
| `neck`                 | `chest`      | 0, 37, 20   | chest            |
| `head`                 | `neck`       | 0, 42, 27   | head             |
| `jaw`                  | `head`       | 0, 37, 30   | head             |
| `foreLeg.L` and right  | `chest`      | 10, 26, 12  | foreleg          |
| `foreShin.L` and right | `foreLeg.L`  | 10, 15, 12  | foreleg          |
| `forePaw.L` and right  | `foreShin.L` | 10, 5, 12   | foreleg          |
| `tail1`                | `hips`       | 0, 35, -25  | tail             |
| `tail2`                | `tail1`      | 0, 38, -35  | tail             |
| `tail3`                | `tail2`      | 0, 43, -43  | tail             |
| `hindLeg.L` and right  | `hips`       | 10, 26, -16 | hindleg          |
| `hindShin.L` and right | `hindLeg.L`  | 10, 15, -16 | hindleg          |
| `hindPaw.L` and right  | `hindShin.L` | 10, 5, -16  | hindleg          |

| Move   | What it does                                                        | Seconds              |
| ------ | ------------------------------------------------------------------- | -------------------- |
| `idle` | Stands and breathes. The tail goes to and fro.                      | 2.4, again and again |
| `walk` | Four beats: rear left, front left, rear right, front right.         | 1, again and again   |
| `ram`  | Sinks back on its hind legs, then throws its head into the enemy.   | 1.3                  |
| `bite` | Crouches, jumps at the enemy with its front paws and shuts its jaw. | 1.1                  |

### Bird

It flies: nothing of it may touch the floor. Start: `bun run new creature <name> bird`.

| Bone                | Hangs from | Joint at    | Breaks off with  |
| ------------------- | ---------- | ----------- | ---------------- |
| `root`              |            | 0, 0, 0     | (no armour here) |
| `body`              | `root`     | 0, 46, 0    | body             |
| `neck`              | `body`     | 0, 50, 9    | head             |
| `head`              | `neck`     | 0, 54, 15   | head             |
| `beak`              | `head`     | 0, 52, 21   | head             |
| `tail`              | `body`     | 0, 47, -11  | tail             |
| `wingA.L` and right | `body`     | 7, 51, 2    | wing             |
| `wingB.L` and right | `wingA.L`  | 23, 51, 2   | wing             |
| `wingC.L` and right | `wingB.L`  | 38, 51, 2   | wing             |
| `leg.L` and right   | `body`     | 4.5, 41, -3 | leg              |
| `foot.L` and right  | `leg.L`    | 4.5, 34, -3 | leg              |

| Move    | What it does                                                        | Seconds              |
| ------- | ------------------------------------------------------------------- | -------------------- |
| `hover` | Hangs upright in the air on slow, deep beats.                       | 0.9, again and again |
| `fly`   | Flies ahead: nose down, legs back, quick shallow beats.             | 0.5, again and again |
| `snip`  | Rears up with open blades, darts ahead and shuts them on the enemy. | 1.1                  |

### Bug

The sole is 4u under the joint of each foot. Start: `bun run new creature <name> bug`.

| Bone                | Hangs from | Joint at                                    | Breaks off with  |
| ------------------- | ---------- | ------------------------------------------- | ---------------- |
| `root`              |            | 0, 0, 0                                     | (no armour here) |
| `body`              | `root`     | 0, 24, 4                                    | body             |
| `head`              | `body`     | 0, 24, 20                                   | head             |
| `fang.L` and right  | `head`     | 6, 20, 32                                   | head             |
| `belly`             | `body`     | 0, 26, -8                                   | belly            |
| `case.L` and right  | `belly`    | 3, 39, -8                                   | case             |
| `leg1.L` and right  | `body`     | 9, 23, 15                                   | leg1             |
| `shin1.L` and right | `leg1.L`   | 20.697568031187508, 37, 29.972204318527716  | leg1             |
| `foot1.L` and right | `shin1.L`  | 33.626459013026334, 4, 46.52043014426888    | leg1             |
| `leg2.L` and right  | `body`     | 12, 23, 6                                   | leg2             |
| `shin2.L` and right | `leg2.L`   | 30.169790363297672, 37, 11.555062389731999  | leg2             |
| `foot2.L` and right | `shin2.L`  | 50.252190238521415, 4, 17.69486818890947    | leg2             |
| `leg3.L` and right  | `body`     | 12, 23, -3                                  | leg3             |
| `shin3.L` and right | `leg3.L`   | 30.169790363297672, 37, -8.555062389731999  | leg3             |
| `foot3.L` and right | `shin3.L`  | 50.252190238521415, 4, -14.69486818890947   | leg3             |
| `leg4.L` and right  | `body`     | 9, 23, -11                                  | leg4             |
| `shin4.L` and right | `leg4.L`   | 22.498539803417327, 38, -27.086933305498537 | leg4             |
| `foot4.L` and right | `shin4.L`  | 37.28265482620773, 4, -44.70595549723503    | leg4             |

| Move       | What it does                                                                                   | Seconds              |
| ---------- | ---------------------------------------------------------------------------------------------- | -------------------- |
| `idle`     | Stands low, breathes with its belly, and feels about with one front foot, then with the other. | 2.4, again and again |
| `walk`     | Four feet stand while the other four go ahead.                                                 | 0.8, again and again |
| `bite`     | Rears up on six legs with open jaws, then falls on the enemy and shuts them.                   | 1.2                  |
| `hatch`    | Lifts its belly and pumps. This is when small ones come out.                                   | 0.8, again and again |
| `unfold`   | Sinks down and throws its wing cases open. Backwards it shuts them.                            | 0.5                  |
| `open`     | Out of breath, with its back open: now it can be hurt.                                         | 1.2, again and again |
| `flinch`   | Takes a hit in its open back.                                                                  | 0.5                  |
| `collapse` | Rears up, falls on its belly, and its legs curl in.                                            | 1.1                  |

### Monster

The sole is 6u under the joint of each foot. Start: `bun run new creature <name> monster`.

| Bone                   | Hangs from   | Joint at   | Breaks off with  |
| ---------------------- | ------------ | ---------- | ---------------- |
| `root`                 |              | 0, 0, 0    | (no armour here) |
| `hips`                 | `root`       | 0, 36, 0   | belly            |
| `chest`                | `hips`       | 0, 52, 5   | chest            |
| `neck`                 | `chest`      | 0, 64, 12  | head             |
| `head`                 | `neck`       | 0, 71, 18  | head             |
| `jaw`                  | `head`       | 0, 68, 20  | jaw              |
| `upperArm.L` and right | `chest`      | 16, 58, 10 | arm              |
| `foreArm.L` and right  | `upperArm.L` | 18, 47, 12 | arm              |
| `claw.L` and right     | `foreArm.L`  | 18, 37, 14 | arm              |
| `tail1`                | `hips`       | 0, 32, -13 | tail             |
| `tail2`                | `tail1`      | 0, 24, -27 | tail             |
| `tail3`                | `tail2`      | 0, 17, -40 | tail             |
| `tail4`                | `tail3`      | 0, 12, -52 | tail             |
| `thigh.L` and right    | `hips`       | 12, 34, 2  | leg              |
| `shin.L` and right     | `thigh.L`    | 13, 19, 3  | leg              |
| `foot.L` and right     | `shin.L`     | 13, 6, 1   | leg              |

| Move         | What it does                                                                                  | Seconds              |
| ------------ | --------------------------------------------------------------------------------------------- | -------------------- |
| `idle`       | Breathes with its whole back, and looks for something to bite.                                | 3, again and again   |
| `walk`       | Slow steps with all its weight. It rolls over the foot that stands, and the tail pays for it. | 1.5, again and again |
| `roar`       | Fills its chest, then roars at the sky with its arms wide.                                    | 2.2                  |
| `bite`       | Leans back with an open jaw, falls forward on one foot and shuts it.                          | 1.4                  |
| `tail-sweep` | Turns once round on its feet, and the tail comes after it, low and wide.                      | 1.6                  |

### Starship

It flies: nothing of it may touch the floor. Start: `bun run new creature <name> starship`.

| Bone                | Hangs from | Joint at    | Breaks off with  |
| ------------------- | ---------- | ----------- | ---------------- |
| `root`              |            | 0, 0, 0     | (no armour here) |
| `hull`              | `root`     | 0, 46, 0    | hull             |
| `eye`               | `hull`     | 0, 52, 8    | hull             |
| `lid`               | `hull`     | 0, 52, 8    | hull             |
| `arm.L` and right   | `hull`     | 15, 47, -4  | arm              |
| `blade.L` and right | `arm.L`    | 41, 50, -10 | arm              |
| `tail1`             | `hull`     | 0, 48, -20  | tail             |
| `tail2`             | `tail1`    | 0, 52, -37  | tail             |

| Move    | What it does                                                                                                 | Seconds              |
| ------- | ------------------------------------------------------------------------------------------------------------ | -------------------- |
| `hover` | Hangs in the air. Its blades breathe, and its eye looks for somebody.                                        | 3, again and again   |
| `fly`   | Flies ahead, nose down, with its blades laid back.                                                           | 1.2, again and again |
| `pinch` | Draws its blades wide apart, darts ahead and shuts them on the enemy.                                        | 1.2                  |
| `gaze`  | Spreads its blades, opens its eye wide and gathers light in it. Then it shoots, and the shot throws it back. | 1.5                  |
| `shake` | Takes a hard hit: it is thrown over to one side and catches itself.                                          | 0.7                  |
| `fall`  | Its eye goes out. It rolls over and goes down, nose first.                                                   | 1                    |

<!-- /bodies -->

## Make it turn into a thing

A creature can fold up into anything: a suitcase, a mailbox, a stove. The best thing is what it was before it woke up. You say what the thing looks like and where each joint goes. The forge makes the moves, and tells you what is wrong.

```text
    MONSTER                 you say                        SUITCASE

     [head]        1. the mould: the thing in plain
    /[chest]\         blocks                               ____________
     [belly]==~    2. where each joint is in it           /___o__o____/|
      L   L        3. in which order they go              |####|_n_|###|/
```

```ts
forms: {
  suitcase: {
    what: "One big old suitcase that lies on the floor.",
    mould: [
      { shape: "box", size: [69, 26.6, 54], pos: [0, 13.3, 0] }, // the case, on its big side
      { shape: "box", size: [17, 5, 7], pos: [0, 13.9, 30] },    // its handle
    ],
    joints: {
      hips: { at: [0, 12.6, -18], turn: [-90, 0, 180], when: 0.1 }, // on his back, his head ahead
      "thigh.L": { at: [-22, 13.3, 3.6], turn: [-90, 0, 180], when: 0.16 }, // the right one follows by itself
      head: { at: [0, 4.9, 13.9], turn: [-90, 0, 180], when: 0.16, via: [0, 7, 0] },
    },
    peek: { head: [9, 0, 0] },
  },
},
```

| Key      | Meaning                                                                                                                                                                                                                                                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mould`  | the plain drawing of the finished thing: 1 to 5 solids, as you write a part, without a name and a colour. `mirror: true` and `shape: "free"` work too: a round hood needs a free shape. Draw the thing as a stranger knows it, before you look at your creature. Do not draw it round the creature: then all numbers are good, and it is no thing. It is never drawn in the game |
| `joints` | `at`: where the joint is in the finished thing, **counted from the floor**, not from its parent. A joint you leave out stays put on its parent. The right side follows the left one by itself. To make them different, write the right one too, such as `"wingA.R"`: one blade of a pair of shears lies on the other. A joint of the middle, such as a tail, may go to one side  |
| `turn`   | how the bone is turned there, in degrees, in the order of the `rot` of a part. It counts from the world, not from the parent. `[0, 0, 0]` is how you wrote its parts, so a part with `pos: [0, -6, 0]` hangs 6u under `at`. Common ones are below                                                                                                                                |
| `when`   | 0 to 0.6: when it starts. Each joint takes 0.4 of the fold. Left out: together with its parent                                                                                                                                                                                                                                                                                   |
| `via`    | a way round, if the straight way goes through something: `[x, y, z]`, how far off it is at half way, in the directions of its parent, as the parent is turned then. `[0, 8, 0]` is 8u higher if the parent stands. Do not search for it: `inspect` tries a few, and names one that helps                                                                                         |
| `peek`   | what opens a little while the thing waits, in degrees, on the axes of the bone. The right side follows                                                                                                                                                                                                                                                                           |

| `turn`          | What it does                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `[-90, 0, 0]`   | the nose goes up, and the belly looks ahead: he sits up                                                                            |
| `[90, 0, 0]`    | the nose goes down                                                                                                                 |
| `[0, 180, 0]`   | it looks back                                                                                                                      |
| `[0, 0, 180]`   | upside down                                                                                                                        |
| `[180, 90, 0]`  | a left wing lies ahead, with its underside up                                                                                      |
| `[-90, 0, 180]` | who walks on two legs lies on his back, with his head ahead. His left side is then at minus x, so `thigh.L` needs `at: [-22, ...]` |

You get four moves for each form: `to-suitcase`, `suitcase` (it waits, and something moves), `suitcase-hop` and `from-suitcase`. They are in the game files too.

### What the forge asks

| It asks                                 | How it knows                                                                                                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does it look like the thing?            | It holds the folded creature against the mould from the front, the back, both sides and the top, and tells the biggest holes, pits and lumps. Each side must be 80% right                                 |
| Does what is packed inside stay inside? | The bare frame may not show. And a bone that shows less than 12% of itself looks like a mistake: hide it all, or show more of it                                                                          |
| Does it stand?                          | Its lowest part is where the mould begins, and the middle of its mass is over what it stands on                                                                                                           |
| Is there an ear left?                   | A thin thing that stands more than 8u out of the outline is a fault. A smaller one gets a `look` line: it may be right                                                                                    |
| Can you follow the parts on their way?  | Nothing goes deep through another part, unless they share a joint, or one of them ends hidden inside. Nothing flies away from the rest. It tries a few `when` and `via` for you, and names one that helps |

`bun run inspect` says it with numbers: `seen from the back, "satchel" on hips stands 6u out of the mould at x -9..9, y 15..24. Bring it 6u ahead`. Mend each `warn`. A `look` line is a question: if the picture is right, you are done. `bun run shot <name> mode` shows the fold, and the thing with its mould drawn over it in yellow lines. Bits that poke through, slots between two blocks and what the opening lid shows are for your eyes only. `strip:suitcase` and `strip:suitcase-hop` show how it waits and hops, and `close:head@suitcase` goes near. The sheet ends with the mould alone: if a stranger would not know the thing in it, mend the mould first. The numbers know the outline only. Whether a stranger says "a suitcase!" is for your eyes: a handle, a lock, a letter plate do more than two more percent.

Each bone also has a bare frame, which you never wrote: the spine of a beast reaches 22u ahead of its hips, the first tail bone of a monster is 25u long. When a bone turns, its frame turns with it. The sizes are at the end of `bodies/<body>.ts`, under `frame`.

### How to begin

1. **Choose the thing by its size.** All the parts must find room. For a box, their boxes together are about as big as the thing. For a flat thing, such as shears, the question is where the head goes: the body must be big enough to hold it.
2. **Give each big part a job in the thing.** The two eyes of Portmanteau are the locks of the case, its handle is the handle, its legs are the sides.
3. **Let it sit up, or lie down.** `turn: [-90, 0, 0]` on the hips and the chest makes a tower of a long animal. Then its belly is the front of the thing: give it a door or a plate.
4. **Legs first.** They are often already as tall as the thing. Slide them out, and let the body come down between them.
5. **What has no job goes inside.** A long tail goes into itself, the thinnest link first.
6. **Now change the parts.** A round leg leaves holes in a flat side. Make it a block, and look that the creature still walks well: the checks of its moves go on.
7. Give both sides of the seams the same colour, and let the bands and straps meet.

`creatures/portmanteau.ts` is the one to learn from.

The fall and the hop want dust, a stove wants smoke: [give it effects](make-an-effect.md).

## A new body

You need one if no body has the right joints: a snake, a crab, a horse with a rider. A long neck or big ears are no reason, they are armour.

```text
   joints --> frame --> solve(pose) --> moves --> regions --> start
   where      what      your words      a few     what        plain
   they are   shows     into angles     poses     breaks off  blocks
```

1. Copy the body that is nearest, for example `bodies/beast.ts`. Write its name in `bodies/index.ts`. The name is one word in small letters, and it is the same in four places: the file, `export const BEAST`, `name: "beast"`, and there.
2. Draw the joints. Then say what a **pose** is, in words that fit this animal: `tail: { lift, swing, curl }`. `solve` turns the words into angles. Helpers for it are in `src/limb.ts`: a leg that reaches for the floor, a foot that walks, a trunk that leans.
3. Three moves are enough: stand, go, attack. `strikes` names the regions that hurt: `["head"]`.
4. `regions` is what breaks off. Every bone that takes armour is in one of them, and only in one.
5. `rub` names the pairs that must not cut each other. `feet` is what stands on the floor. No feet: it flies.
6. `start` is a plain block on every bone. It must be clean: `bun test tools/body.test.ts` tries it on every body.
7. Make one good creature on it, and add that to `CORE` in `tools/touched.ts`. A body without a creature proves nothing.

A name of a bone may not begin with `drone`, `ship-` or `tank-`, or have `gun` in it: those mean something to the shared code. Call the head `head`, then the pictures find its face.

Nothing in `src/` has to know the new body. If you must change `src/` for it, say why in the pull request.
