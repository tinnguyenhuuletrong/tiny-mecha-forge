---
title: Use it in a game or a video
description: Export a GLB, play the moves and the effects, break parts off, swap weapons.
---

Your agent can do this for you: "Export Kestrel for my game." This page says what you get.

Press one of the two **Export** buttons in the hangar, or use the command line:

```bash
bun run export kestrel --one
```

```bash
bun run export kestrel --parts
```

```text
                      the design: 11,208 triangles, many colours
                                      |
        shapes welded to closed skins, one material, three levels of detail
                                      |
                 +--------------------+--------------------+
                 |                                         |
           --one                                      --parts
           one mesh                                   one mesh for each piece
           low poly                                   all the detail you can see
           cannot break                               armour falls off, weapons swap
           for: crowds, far enemies, phones           for: the player, the boss
```

Kestrel, as an example:

<!-- game: written by `bun run docs`, counted on Kestrel. Do not edit. -->

|                     | `--one` | `--parts` |
| ------------------- | ------- | --------- |
| Meshes (draw calls) | 1       | 12        |
| near                | 9,000   | 10,514    |
| middle, `-lod1`     | 3,500   | 6,386     |
| far, `-lod2`        | 1,182   | 2,552     |

<!-- /game -->

You get three files. The first has the moves; the bones have the same names in all three.

```text
   kestrel-one.glb        near      + his moves
   kestrel-one-lod1.glb   middle
   kestrel-one-lod2.glb   far
```

[A creature](make-a-creature.md) gives the same three files, with its own bones and moves in them. The pieces have the names of its regions: `head`, `tail`, `rump`. It has no sockets, and the shared moves of the robots do not fit it.

Look at them first with `bun run shot kestrel game`.

In three.js:

```ts
const lod = new THREE.LOD();
lod.addLevel(near.scene, 0).addLevel(middle.scene, 8).addLevel(far.scene, 25);
const moves = near.animations; // play them on each level with its own mixer
```

All colours sit in one tiny picture, so a mech needs one material. To paint a team in other colours, change the dots in that picture.

### Only the tank, or only the ship

A game without robots needs one form, and parts that turn by themselves:

```bash
bun run export rookie --form tank --most 1800
```

```text
   rookie-tank.glb    hull      stands on the ground
                      turret    turns about zero: the head and the pack
                      gun       turns with the turret, and can jump back
                                (a tractor with a cab turns only its gun: then the gun is the turret)
   rookie-ship.glb    body      zero is its middle (--form ship)
```

`muzzle_tank-gun_0` sits at the end of the gun, and `fx_...` where his effects play. No bones, no moves, one material for each colour. `--most` is the limit for the triangles of all parts together (1800 without it).

### All forms, for a game that only moves stiff parts

```bash
bun run export rookie --form all --most 2600
```

`out/rookie/rookie-all.glb` is the robot with every form in it. Each bone carries its own small mesh, so the game needs no skinning: it only moves, turns and scales parts. The moves are `idle`, and for each form `to-tank` (he changes), `tank` (he waits) and `from-tank`. What a form does not show has almost no size: do not draw it. With `--moves` you get all his moves, also `tank-fire` and `ship-fire`.

Without `--one` or `--parts`, `bun run export kestrel` writes the full model with named materials: the right one to open in Blender.

`out/kestrel/kestrel.glb` works in Unity, Godot, Unreal, Blender and three.js. The robot is about 2 m tall and looks toward +Z.

## In a video

```text
   bun run export kestrel  -->  kestrel.glb  -->  Blender  -->  your scene, light, camera  -->  video
```

Open the GLB in Blender. Each move is an action there: pick one, put the next after it. The full model has the most detail, and each colour is its own material.

A command that makes a short film of your robot by itself is [on the roadmap](../next.md).

## What is inside

```text
   kestrel-parts.glb
   |-- 43 bones                      the same names in every mech
   |-- piece_head, piece_chest ...   one mesh for each breakable part
   |-- piece_hand_R                  the gun is a piece too
   |-- socket_hand_R, socket_back    empty points: hang a module here
   |-- muzzle_hand_R_0               empty point: shots start here and fly along its +z
   |-- fx_back_0                     empty point: an effect plays here
   '-- idle, walk, run, slash ...    the moves that fit what he carries
```

## Wire it in

A robot that fights needs three things at the same moment: the move, the effect, and the damage. They come as three files that share **one clock and the same names**:

```text
   kestrel-parts.glb          the model, his moves, the empty points
   kestrel-parts.fx.json      WHEN an effect starts, and at which point
                              (kestrel-parts.fxpack is the same, packed)
   kestrel-parts.moves.json   WHO is hurt: when, where, and how much

                move "ship-fire", seconds
   0 ----------- 0.24 ------------------ 0.64 ------- 1.64
   |             |                       |            |
   ray gathers   ray + kick + damage     free         end
   (fx.json)     (fx.json, glb,          (moves.json)
                  moves.json)
```

The harness lines them up, and a test holds them together. So never add a delay of your own. Does a laser gather light first? Then its effect starts that much sooner, and the gun waits for it.

For the game it is two lines in each step, the same for every robot and every move:

```ts
const show = new Show(effects, player, node); // fx/show.ts, with kestrel-parts.fx.json
const fight = new Fight(moves, { node, hurt, bullet }); // fx/fight.ts, with kestrel-parts.moves.json

// in each step, after the animation. `time` is the clock of the move, 100 what the whole move costs
show.step(dt, "ship-fire", time);
fight.step("ship-fire", time, { pos: me.pos, yaw: me.yaw }, enemies, 100);
```

Your engine gives three small functions:

| Function               | What it does                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `node(name)`           | where is this empty point now, in the world: `{ pos, rot }`. `undefined` if it was shot off |
| `hurt(enemy, damage)`  | your damage, your numbers, your sound                                                       |
| `bullet(from, damage)` | a gun fires: start your bullet there. It hurts when it lands                                |

With a fourth one, `reach(from)`, you say how far a ray gets before a wall stops it. An enemy is `{ pos, radius }`: `pos` is the middle of his body.

`fx/fight.ts` has no three.js in it, only numbers, and is easy to write again in Swift, C++ or C#. A game server needs only it and the `.moves.json`, and for a ray the place of the muzzle. Our [arena](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/arena/index.html) asks the same `touches`, so what you try there is what you get.

### What `hurts` says

```text
"ship-fire": {
  "time": 1.64, "free": 0.64, "form": "ship",
  "hurts": [{ "at": 0.24, "takes": 0.65, "how": "ray", "from": "muzzle_ship-gun_0", "share": 1, "set": 0 }]
}
```

| `how`      | Who is hurt                                                    | Its words                        |
| ---------- | -------------------------------------------------------------- | -------------------------------- |
| `"fan"`    | a blade: who is near enough and in front of it                 | `reach`, `arc`                   |
| `"shot"`   | nobody yet: a bullet leaves the muzzle, and your game flies it | `from`                           |
| `"ray"`    | who stands in the ray, as long as it burns                     | `from`                           |
| `"line"`   | who stands where it runs over the floor, when it comes past    | `long`, `wide`, `turn` (degrees) |
| `"target"` | those he means: the places you give the effect as `targets`    | `reach` round each place         |
| `"round"`  | everybody near him                                             | `reach`                          |

`at` is the second in the move, and `takes` how long it goes on. `share` is his part of the damage of the whole move: three shots have a third each. What has the same `set` hurts each one only once.

### The effects

`"hit"` and `"break"` have no time in the file: only your game knows when a blow lands or a piece comes off. Call `show.tell("hit", ...)` there. Keep a `"break"` on the piece while it flies, then its fire and smoke are a trail.

- **On the web with WebGPU** the player is ready: `fx/fx.wasm` and `fx/webgpu.ts`.
- **On the web with three.js and WebGL**: `viewer/particles.ts`. Our hangar uses it.
- **In Unity, Unreal, Godot or your own engine** somebody has to write a small player once. [The spec](../reference/effect-engine.md) says how, and has a test for it. Until then the file still helps: play your engine's own effect at that time and place.
- **Your engine does not know the word `extra`?** Add `--plain` to the export. Then each effect has only the plain words. The times stay the same.

## Closed surfaces

A design is many simple shapes pushed into each other. A game does not want that: hidden faces cost time, and holes break shadows, physics and 3D printing.

```text
   the design               the game file

   +------+                 +------+
   |   +--|---+             |      +---+
   |   |  |   |    weld     |          |      hidden faces: gone
   +---|--+   |   ----->    +---+      |      each edge: one face on both sides
       +------+                 +------+
```

Shapes on the same bone become one closed skin (with `--parts`: on the same bone and the same piece). Shapes on two bones stay apart, because they move apart. The export prints `Every surface is closed.`, and a test checks every robot at every level.

## Break a part

1. Hide `piece_head` in each level.
2. Put a copy of the same mesh in the world as a loose object, and give it a push.

The frame under it is already there.

The parts of a ship or a tank sit on the armour too: `ship-...` on the chest, `tank-gun` and `tank-top-gun` on the head, `tank-wheel` and `tank-plate` on the waist. When that armour is gone, hide them as well, and do not let him change into a tank without a gun or wheels.

## Swap a weapon

```bash
bun run export tide-scythe --one
```

A module file has its plug at 0, 0, 0. Hang it on `socket_hand_R`.

## One set of moves for all

All mechs have the same bones, so you need the moves only once:

```bash
bun run export --clips
```

`out/clips.glb` has **every** shared move and fits every mech. A robot's own file has only the moves that fit [what he carries](moves.md#who-gets-which). So if your game lets him pick up another weapon, take the moves from here: `needs` says which weapon each one is for. `shots`, `reach` and `arc` are not in this file, because they depend on the robot and his weapon. His [armour](moves.md#loose-armour) does not swing in it either: that is made for each robot. You want them for another weapon? Make a [refit](refit.md) with it and export that.

A weapon in two hands and a staff have their own set: `bun run export --clips tide-scythe`. When a weapon is knocked away, stop the moves that need it, and go back to the plain set.

## Let an AI fight with it

Each attack brings its facts: when it hurts, how far, how wide, which barrel fires. [The list is here](moves.md#what-a-game-is-told).

```text
   how far is the enemy?
        |
        v
   moves with shots, or with reach > distance      nothing? walk closer
        |
        v
   turn to him --> play it --> the loop of "Wire it in" does the rest
        |
        v
   at `free`: choose again
```

In three.js:

```ts
let facts = {}; // they sit on the top node of the robot too, the same as in the .moves.json
robot.scene.traverse((o) => (facts = o.userData.clips ?? facts));

/** What he can do from here. `form` is "ship", "tank", a form of a creature such as "suitcase", or undefined while he is himself. */
const choices = (metres: number, form?: string) =>
  Object.keys(facts).filter((name) => {
    const f = facts[name];
    return f.form === form && (f.shots || f.reach > metres);
  });
```

- **Test a blow once, at `hit`.** A cut turns 160 degrees in one or two frames, so "does the blade touch him?" misses.
- **A heavy weapon hits later.** With two hands, `chop` needs a whole second. So read `hit` and `free` from the file, and let the AI start a heavy blow early, or after a `hit`.
- **Broken off before `hit`?** Then it does not count, and the bullet never leaves.
- **Guns in the hands and on a ship or tank** shoot level and straight ahead. What sits on a shoulder, hip or shin points where the design put it, so let those rockets turn to the enemy by themselves.
- **Fire while you drive:** play `tank-fire` on top of `tank-drive` as an additive clip (`THREE.AnimationUtils.makeClipAdditive`).

## His great move

`stomp`, `call`, `whirl` and `open` have no `reach` and no `shots`, so the function above never chooses one. But they have `hurts` like every other attack, and the loop of [Wire it in](#wire-it-in) plays them. Give the effect `targets` and `reach` too: [the words for that](../reference/effect-experiments.md#whom-he-means). What each one hurts comes from [the effect itself](make-an-effect.md#a-great-move).

## Change into a ship or a tank

Play `to-tank`, then loop `tank`. Drive with `tank-drive`, shoot with `tank-fire`, and go back with `from-tank`. A ship has `to-ship`, `ship`, `ship-fire`, `from-ship` and more: [the list](moves.md#the-list). A gun has its move only if there is something with a muzzle in its slot.

Each robot changes in his own time, because it comes from his mass. So read the length of the clip, and `fold` for the moment he lands: `clips["to-tank"].fold[1]`.

These moves also make the weapons small and the cannon big (scale tracks), so keep the scale tracks when you import.

## Good to know

The top node carries extra data for each move, under `clips.<name>`:

| Key                                                                       | Meaning                                                                                        |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `time`                                                                    | how long it is, in seconds                                                                     |
| `loop`                                                                    | play it again and again                                                                        |
| `speed`                                                                   | metres per second for `walk`, `run` and `tank-drive`. Move this fast and the feet do not slide |
| `hurts`                                                                   | who is hurt, when and where: [what it says](#what-hurts-says)                                  |
| `hit`, `danger`, `reach`, `arc`, `shots`, `free`, `needs`, `form`, `fold` | for a fight: [what a game is told](moves.md#what-a-game-is-told)                               |
