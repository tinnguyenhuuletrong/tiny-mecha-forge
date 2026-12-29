---
title: Use it in a game
description: Export a GLB, play the moves, break parts off, swap weapons.
---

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
              hidden faces out, one material, three levels of detail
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
| LOD0, close         | 7,911   | 8,736     |
| LOD1, middle        | 3,497   | 4,708     |
| LOD2, far           | 1,176   | 1,948     |

The file holds all three levels. The names end in `_LOD0`, `_LOD1` and `_LOD2`: **show one and hide the other two**, by distance. Look at them first with `bun run shot kestrel game`.

In three.js:

```ts
const show = (level: number) =>
  model.traverse((o) => {
    const lod = /_LOD(\d)$/.exec(o.name);
    if (lod) o.visible = Number(lod[1]) === level;
  });
show(distance < 8 ? 0 : distance < 25 ? 1 : 2);
```

All colours sit in one tiny picture, so a mech needs one material. To paint a team in other colours, change the dots in that picture.

Without `--one` or `--parts`, `bun run export kestrel` writes the full model with named materials: the right one to open in Blender.

`out/kestrel/kestrel.glb` works in Unity, Godot, Unreal, Blender and three.js. The robot is about 2 m tall and looks toward +Z.

## What is inside

```text
   kestrel-parts.glb
   |-- 34 bones                      the same names in every mech
   |-- piece_head, piece_chest ...   one mesh for each breakable part, and each level
   |-- piece_hand_R                  the gun is a piece too
   |-- socket_hand_R, socket_back    empty points: hang a module here
   |-- muzzle_hand_R_0               empty point: shots start here
   '-- idle, walk, run, slash ...    12 moves (more if it transforms)
```

## Break a part

1. Hide `piece_head_LOD0` (and its other levels).
2. Put a copy of the same mesh in the world as a loose object, and give it a push.

The frame under it is already there.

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

`out/clips.glb` fits every mech. For a weapon in two hands there is a second set: `bun run export --clips tide-scythe`. When the weapon is knocked away, go back to the plain set.

## Good to know

The top node carries extra data for each move, under `clips.<name>`:

| Key      | Meaning                                                                          |
| -------- | -------------------------------------------------------------------------------- |
| `loop`   | play it again and again                                                          |
| `speed`  | metres per second for `walk` and `run`. Move this fast and the feet do not slide |
| `hit`    | the second when a slash or shot lands                                            |
| `stowed` | in a transformation, the second when the weapon is away                          |
