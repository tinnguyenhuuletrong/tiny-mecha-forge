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

No bones, no moves, one material for each colour. `--most` is the limit for the triangles of all parts together (1800 without it).

### All forms, for a game that only moves stiff parts

```bash
bun run export rookie --form all --most 2600
```

`out/rookie/rookie-all.glb` is the robot with every form in it. Each bone carries its own small mesh, so the game needs no skinning: it only moves, turns and scales parts. The moves are `idle`, and for each form `to-tank` (he changes), `tank` (he waits) and `from-tank`. What a form does not show has almost no size: do not draw it.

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

## Effects

If he has [effects](make-an-effect.md), you get two more files: `kestrel-parts.fx.json`, and the same packed as `kestrel-parts.fxpack`. They say what the fire and smoke look like, and **when and where** each one plays: "`muzzle`, in `shoot`, at 0.267 s, at the node `muzzle_hand_R_0`".

`"hit"` and `"break"` have no time in the file: only your game knows when a blow lands or a piece comes off. Start them there. Keep a `"break"` on the piece while it flies, then its fire and smoke are a trail.

- **On the web with WebGPU** the player is ready: `fx/fx.wasm` and `fx/webgpu.ts`.
- **On the web with three.js and WebGL**: `viewer/particles.ts`. Our hangar uses it.
- **In Unity, Unreal, Godot or your own engine** somebody has to write a small player once. [The spec](../reference/effect-engine.md) says how, and has a test for it. Until then the file still helps: play your engine's own effect at that time and place.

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
   turn to him --> play it --> at `hit`: is he inside reach and arc?      a blow
                         '--> at each of `shots`: start a bullet there   a gun
        |
        v
   at `free`: choose again
```

In three.js:

```ts
let facts = {}; // they sit on the top node of the robot
robot.scene.traverse((o) => (facts = o.userData.clips ?? facts));

/** What he can do from here. `form` is "ship", "tank", a form of a creature such as "suitcase", or undefined while he is himself. */
const choices = (metres: number, form?: string) =>
  Object.keys(facts).filter((name) => {
    const f = facts[name];
    return f.form === form && (f.shots || f.reach > metres);
  });

/** Call it once, when the clock of the move passes `hit`. `side` is the angle to the enemy: 0 is ahead, + is to his left. */
const lands = (f, metres: number, side: number) => metres < f.reach && side > f.arc[0] - 20 && side < f.arc[1] + 20; // 20 degrees: an enemy is not a point

/** Call it for each shot, when the clock passes `shot.at`. */
function fire(shot) {
  const muzzle = robot.scene.getObjectByName(shot.from);
  if (!muzzle) return; // with --parts: also stop if that gun was knocked off
  bullets.add(muzzle.getWorldPosition(new THREE.Vector3()), muzzle.getWorldDirection(new THREE.Vector3()));
}
```

- **Test a blow once, at `hit`.** A cut turns 160 degrees in one or two frames, so "does the blade touch him?" misses.
- **A heavy weapon hits later.** With two hands, `chop` needs a whole second. So read `hit` and `free` from the file, and let the AI start a heavy blow early, or after a `hit`.
- **Broken off before `hit`?** Then it does not count, and the bullet never leaves.
- **Guns in the hands and on a ship or tank** shoot level and straight ahead. What sits on a shoulder, hip or shin points where the design put it, so let those rockets turn to the enemy by themselves.
- **Fire while you drive:** play `tank-fire` on top of `tank-drive` as an additive clip (`THREE.AnimationUtils.makeClipAdditive`).

## His great move

`stomp`, `call`, `whirl` and `open` have no `reach` and no `shots`, so the function above never chooses one. The body only gives the moment, `hit`. Whom it hurts is in his effects:

```text
   play the clip --> give the effect `targets` and `reach` --> hurt each one when it gets there
```

[The words for that](../reference/effect-experiments.md#whom-he-means), and what each one hurts, are [here](make-an-effect.md#a-great-move). `blows()` in `viewer/fighter.ts` reads it from a design, and `great()` in `viewer/arena.ts` plays it: copy both. An engine without `fx/extra` plays the plain layers, so there make it a ring round him.

## Change into a ship or a tank

Play `to-tank`, then loop `tank`. Drive with `tank-drive`, shoot with `tank-fire`, and go back with `from-tank`. A ship has `to-ship`, `ship`, `ship-fire`, `from-ship` and more: [the list](moves.md#the-list). A gun has its move only if there is something with a muzzle in its slot.

Each robot changes in his own time, because it comes from his mass. So read the length of the clip, and `fold` for the moment he lands: `clips["to-tank"].fold[1]`.

These moves also make the weapons small and the cannon big (scale tracks), so keep the scale tracks when you import.

## Good to know

The top node carries extra data for each move, under `clips.<name>`:

| Key                                                                       | Meaning                                                                                        |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `loop`                                                                    | play it again and again                                                                        |
| `speed`                                                                   | metres per second for `walk`, `run` and `tank-drive`. Move this fast and the feet do not slide |
| `hit`, `danger`, `reach`, `arc`, `shots`, `free`, `needs`, `form`, `fold` | for a fight: [what a game is told](moves.md#what-a-game-is-told)                               |
