---
title: Use it in a game
description: Export a GLB, play the moves, break parts off, swap weapons.
---

```bash
bun run export kestrel
```

`out/kestrel/kestrel.glb` works in Unity, Godot, Unreal, Blender and three.js. The robot is about 2 m tall and looks toward +Z.

## What is inside

```text
   kestrel.glb
   |-- 34 bones                      the same names in every mech
   |-- piece_head, piece_chest ...   one mesh for each breakable part
   |-- piece_hand_R                  the gun is a piece too
   |-- socket_hand_R, socket_back    empty points: hang a module here
   |-- muzzle_hand_R_0               empty point: shots start here
   '-- idle, walk, run, slash ...    12 moves (more if it transforms)
```

## Break a part

1. Hide `piece_head`.
2. Put a copy of the same mesh in the world as a loose object, and give it a push.

The frame under it is already there.

## Swap a weapon

```bash
bun run export tide-scythe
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
