---
title: Use it in a game or a video
description: Export a GLB, play the moves, break parts off, swap weapons.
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
                      the design: 11,304 triangles, many colours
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

|                     | `--one` | `--parts` |
| ------------------- | ------- | --------- |
| Meshes (draw calls) | 1       | 12        |
| near                | 8,994   | 10,768    |
| middle, `-lod1`     | 3,484   | 6,476     |
| far, `-lod2`        | 1,140   | 2,544     |

You get three files. The first has the moves; the bones have the same names in all three.

```text
   kestrel-one.glb        near      + the 12 moves
   kestrel-one-lod1.glb   middle
   kestrel-one-lod2.glb   far
```

Look at them first with `bun run shot kestrel game`.

In three.js:

```ts
const lod = new THREE.LOD();
lod.addLevel(near.scene, 0).addLevel(middle.scene, 8).addLevel(far.scene, 25);
const moves = near.animations; // play them on each level with its own mixer
```

All colours sit in one tiny picture, so a mech needs one material. To paint a team in other colours, change the dots in that picture.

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
   '-- idle, walk, run, slash ...    12 moves (more if it transforms)
```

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

`out/clips.glb` fits every mech. A weapon in two hands and a staff have their own set: `bun run export --clips tide-scythe`. When the weapon is knocked away, go back to the plain set.

## Change into a ship or a tank

Play `to-tank`, then loop `tank`. Drive with `tank-drive`, shoot with `tank-fire`, and go back with `from-tank`. A ship has `to-ship`, `ship`, `ship-roll` and `from-ship`.

These moves also make the weapons small and the cannon big (scale tracks), so keep the scale tracks when you import.

## Good to know

The top node carries extra data for each move, under `clips.<name>`:

| Key     | Meaning                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------- |
| `loop`  | play it again and again                                                                        |
| `speed` | metres per second for `walk`, `run` and `tank-drive`. Move this fast and the feet do not slide |
| `hit`   | the second when a slash or shot lands                                                          |
