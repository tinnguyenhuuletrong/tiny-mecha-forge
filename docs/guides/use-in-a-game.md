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
| middle, `-lod1`     | 3,500   | 6,388     |
| far, `-lod2`        | 1,178   | 2,554     |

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

`muzzle_tank-gun_0` sits at the end of the gun, and `fx_...` where his effects play. No bones, no animations, one material for each colour. Your game moves it, and what happens in `tank-fire` and the others stands in the extras of the top node, under `moves`. `--most` is the limit for the triangles of all parts together (1800 without it).

### All forms, for a game that only moves stiff parts

```bash
bun run export rookie --form all --most 2600
```

`out/rookie/rookie-all.glb` is the robot with every form in it. Each bone carries its own small mesh, so the game needs no skinning: it only moves, turns and scales parts. The moves are `idle`, and for each form `to-tank` (he changes), `tank` (he waits) and `from-tank`. What a form does not show has almost no size: do not draw it. With `--moves` you get all his moves, also `tank-fire` and `ship-fire`.

A creature goes the same way, always with all its moves:

```bash
bun run export broodheart --form all --most 1500
```

What to do with such a file in an engine without skinning: for each bone keep its triangles, and for each move where the bone is, 20 times a second. The bosses of the tank game work like this:

```text
   broodheart-all.glb --+-- bones and moves  -->  the game moves stiff parts
                        +-- extras           -->  which effect starts when, and where on the body

   the game says          the file shows
   shield down            unfold, then open     heart-bare, heart-embers
   a hit                  flinch                heart-hit
   beaten                 collapse              heart-burst
```

- **Show what counts by a move, not only by a colour.** A back that swings open is seen from far, also by somebody who does not see red.
- **Tear it apart by bones.** Clawstar loses an arm with each hit: do not draw the bones of that arm any more, draw them alone for a moment as they fly away, and play the effect of `break` there.
- **Say where the power comes from.** Before Clawstar shoots, red lightning runs over its shell (`star-surge`). In the game the eye then gives its light to the wall, thorns grow there, and the shots come out of them. So each thing leads to the next, and a player sees where to look.
- **Let the plain way tell it all.** Lightning and stones are only for a strong device. The red line on the ground is on all of them, at the same moment.
- **Two sizes of one body share their moves.** Fusemite has the bones of Broodheart, so the game keeps its mesh only.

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

A robot that fights needs three things at the same moment: the move, the effect, and the damage. So each move says itself what happens in it, and when. These are **animation events**: at second y of move z, x happens. They are in the GLB, on the animation.

```text
   kestrel-parts.glb        the model, his moves, the empty points
                            and on each move: WHAT happens WHEN, and at which point
   kestrel-parts.fx.json    how each effect LOOKS
                            (kestrel-parts.fxpack is the same, packed)

                  move "ship-fire", seconds
   0 ----------- 0.24 ------------------- 0.64 ------- 1.64
   |             |                        |            |
   fx            hurt                     free         end
   the ray       the ray burns,           the next
   gathers       the gun kicks            move may start
```

Your game looks at the clock of the animation. When it passes an event, everybody who listens is told. `fx/events.ts` does that, and it also knows the hard cases: a slow picture that jumps over an event, a move that begins again, and a move that is broken off.

```ts
const moves = movesOf(animations), // fx/events.ts, with the animations of the GLB
  show = new Show(effects, player, node), // fx/show.ts, with "effects" of kestrel-parts.fx.json
  fight = new Fight({ node, hurt, bullet }), // fx/fight.ts
  events = new Events(moves, show, fight);

// in each step, after the animation. `time` is the clock of the move, 100 what the whole move costs
events.step("ship-fire", time);
fight.step(time, { pos: me.pos, yaw: me.yaw }, enemies, 100);
show.step(dt);
```

The harness lines up the three, and a test holds them together. So never add a delay of your own. Does a laser gather light first? Then its effect starts that much sooner, and the gun waits for it.

Your engine gives three small functions:

| Function               | What it does                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `node(name)`           | where is this empty point now, in the world: `{ pos, rot }`. `undefined` if it was shot off |
| `hurt(enemy, damage)`  | your damage, your numbers, your sound                                                       |
| `bullet(from, damage)` | a gun fires: start your bullet there. It hurts when it lands                                |

With a fourth one, `reach(from)`, you say how far a ray gets before a wall stops it. An enemy is `{ pos, radius }`: `pos` is the middle of his body. Add `tall`, half his height, and a ray at his head hits him too.

A sound, a shake of the camera, your own rule? Add a listener: `new Events(moves, show, fight, { start: (e) => ... })`. It gets every event, in the order of the clock.

`fx/events.ts` and `fx/fight.ts` have no three.js in them, only numbers, and are easy to write again in Swift, C++ or C#. Does your engine have animation events of its own, like Unity and Unreal? Then make one of each event when you import the GLB. Our [arena](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/arena/index.html) asks the same `touches`, so what you try there is what you get.

### The events

```text
animation "ship-fire", its extras:
{
  "time": 1.64, "loop": false, "form": "ship",
  "events": [
    { "at": 0,    "do": "fx",   "play": "hex-lance", "from": "muzzle_ship-gun_0", "gather": 0.24 },
    { "at": 0.24, "do": "hurt", "until": 0.89, "how": "ray", "from": "muzzle_ship-gun_0", "share": 1, "set": 0 },
    { "at": 0.64, "do": "free" }
  ]
}
```

| `do`     | What happens                                                                                                                          | Its words                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `"fx"`   | an effect starts at this point, and goes with it                                                                                      | `play`, `from`, `until`, `size`, `gather` |
| `"shot"` | a bullet leaves the muzzle, and your game flies it                                                                                    | `from`, `share`                           |
| `"hurt"` | somebody is hurt                                                                                                                      | `how`, `until`, `share`, `set`            |
| `"free"` | from here on the next move may start. Before it only a hit should stop him                                                            |                                           |
| `"hit"`  | only in [the file with the shared moves](#one-set-of-moves-for-all), where nobody knows the weapon: here it strikes, or here it fires |                                           |

`at` is the second in the move. With `until` it goes on until then, or until he leaves the move. `gather`: so many seconds after `at` the gun fires. The effect turns with the gun until then, and after it keeps its way. `share` is the part of the damage of the whole move: three shots have a third each. What has the same `set` hurts each one only once.

| `how`      | Who is hurt                                                 | Its words                        |
| ---------- | ----------------------------------------------------------- | -------------------------------- |
| `"fan"`    | a blade: who is near enough and in front of it              | `reach`, `arc`                   |
| `"ray"`    | who stands in the ray, as long as it burns                  | `from`                           |
| `"line"`   | who stands where it runs over the floor, when it comes past | `long`, `wide`, `turn` (degrees) |
| `"target"` | those he means: the places you give the effect as `targets` | `reach` round each place         |
| `"round"`  | everybody near him                                          | `reach`                          |

### Only the logic: a server, or a lockstep game

A server has no picture, and in a lockstep game every computer must work out the same. Both need the times and the places, and no animation. Do not ask a playing animation there: its clock is the clock of the screen.

We recommend to **bake a table once**, when you build your game. The GLB has all that goes in:

```text
   when you build the game                      when the game runs

   kestrel-parts.glb                            clock = tick x seconds of a tick
     |-- events of each move -----+                       |
     |                            +--> table --> Events --> Fight --> hurt, bullet
     '-- each muzzle, its place --+
         at each tick of the move               the animation beside it is only the picture
```

```ts
const TICKS = 30, // of your game, in a second
  moves = movesOf(robot.animations),
  mixer = new THREE.AnimationMixer(robot.scene),
  places = {}; // places["tank-fire"]["muzzle_tank-gun_0"][3]: where it is at tick 3, for a robot at zero
for (const clip of robot.animations) {
  const names = new Set(moves[clip.name].events?.flatMap((e) => (e.do !== "fx" && e.from ? [e.from] : [])));
  if (!names.size) continue;
  mixer.stopAllAction();
  mixer.clipAction(clip).play();
  places[clip.name] = Object.fromEntries([...names].map((n) => [n, []]));
  for (let tick = 0; tick <= clip.duration * TICKS; tick++) {
    mixer.setTime(tick / TICKS);
    for (const n of names) places[clip.name][n].push(poseOf(robot.scene.getObjectByName(n))); // viewer/particles.ts
  }
}
```

In the game, `node(name)` reads `places[move][name][tick]`, turns it by the yaw of the robot and moves it to where he stands. `Events` and `Fight` stay as they are: they only see a clock and numbers.

- **Must all computers have the same bits?** Then write the table in your own fixed-point numbers, and `Events` and `Fight` again with those. Both are one page.
- **Does the turret turn by itself?** Bake the muzzle with the turret straight ahead, and turn it in your logic.
- **Is only the shot important?** Then one place for each `"shot"` is enough: its tick is the first one that is not before `at`.

### What only your game knows

When does a blow land, and when does a piece come off? No file can say that. Which effect plays then is in the extras of the top node, `on`:

```text
"on": [{ "on": "break", "play": "scrap" }, { "on": "hit", "play": "clang", "slot": "hand.R" }]
```

Give this list to `Show` as the fourth value, and call `show.tell("hit", ...)` when it happens. Keep a `"break"` on the piece while it flies, then its fire and smoke are a trail.

### Who draws the effects?

- **On the web with WebGPU** the player is ready: `fx/fx.wasm` and `fx/webgpu.ts`.
- **On the web with three.js and WebGL**: `viewer/particles.ts`. Our hangar uses it.
- **In Unity, Unreal, Godot or your own engine** somebody has to write a small player once. [The spec](../reference/effect-engine.md) says how, and has a test for it. Until then the events still help: play your engine's own effect at that time and place.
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

`out/clips.glb` has **every** shared move and fits every mech. A robot's own file has only the moves that fit [what he carries](moves.md#who-gets-which). So if your game lets him pick up another weapon, take the moves from here: `needs` says which weapon each one is for. What plays, who is hurt and which barrel fires is not in this file, because it depends on the robot and his weapon: the only [events](#the-events) are `hit` and `free`. His [armour](moves.md#loose-armour) does not swing in it either: that is made for each robot. You want them for another weapon? Make a [refit](refit.md) with it and export that.

A weapon in two hands and a staff have their own set: `bun run export --clips tide-scythe`. When a weapon is knocked away, stop the moves that need it, and go back to the plain set.

## Let an AI fight with it

Each attack brings its [events](#the-events): when it hurts, how far, how wide, which barrel fires.

```text
   how far is the enemy?
        |
        v
   moves with a shot, or with reach > distance     nothing? walk closer
        |
        v
   turn to him --> play it --> the loop of "Wire it in" does the rest
        |
        v
   at `free`: choose again
```

In three.js:

```ts
const moves = movesOf(robot.animations); // `robot` is what THREE.GLTFLoader gives

/** What he can do from here. `form` is "ship", "tank", a form of a creature such as "suitcase", or undefined while he is himself. */
const choices = (metres: number, form?: string) =>
  Object.keys(moves).filter((name) => {
    const { form: his, events = [] } = moves[name];
    return his === form && events.some((e) => e.do === "shot" || e.how === "ray" || (e.how === "fan" && e.reach > metres));
  });
```

- **A blow is tested once, at its `at`.** A cut turns 160 degrees in one or two frames, so "does the blade touch him?" misses.
- **A heavy weapon hits later.** With two hands, `chop` needs a whole second. So read `at` and `free` from the file, and let the AI start a heavy blow early, or after it hit somebody.
- **Broken off before that?** Then it does not count, and the bullet never leaves. `Events` does that by itself.
- **Guns in the hands and on a ship or tank** shoot level and straight ahead. What sits on a shoulder, hip or shin points where the design put it, so let those rockets turn to the enemy by themselves.
- **Fire while you drive:** play `tank-fire` on top of `tank-drive` as an additive clip (`THREE.AnimationUtils.makeClipAdditive`).

## His great move

`stomp`, `call`, `whirl` and `open` come down on those he means, or hurt all round him, so the function above rarely chooses one. But they have events like every other attack, and the loop of [Wire it in](#wire-it-in) plays them. Give the effect `targets` and `reach` too: [the words for that](../reference/effect-experiments.md#whom-he-means). What each one hurts comes from [the effect itself](make-an-effect.md#a-great-move).

## Change into a ship or a tank

Play `to-tank`, then loop `tank`. Drive with `tank-drive`, shoot with `tank-fire`, and go back with `from-tank`. A ship has `to-ship`, `ship`, `ship-fire`, `from-ship` and more: [the list](moves.md#the-list). A gun has its move only if there is something with a muzzle in its slot.

Each robot changes in his own time, because it comes from his mass. So read the length of the clip, and `fold` for the moment he lands: `moves["to-tank"].fold[1]`.

These moves also make the weapons small and the cannon big (scale tracks), so keep the scale tracks when you import.

## Good to know

Each animation carries these extras. three.js calls them `clip.userData`, and `movesOf` collects them by name:

| Key      | Meaning                                                                                                                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `time`   | how long it is, in seconds                                                                                                                   |
| `loop`   | play it again and again                                                                                                                      |
| `speed`  | metres per second for `walk`, `run` and `tank-drive`. Move this fast and the feet do not slide                                               |
| `events` | [what happens in it, and when](#the-events)                                                                                                  |
| `form`   | `ship`, `tank`, or what a creature turns into, such as `suitcase`: only while he is one, or on the way. The robot's own moves have no `form` |
| `fold`   | `[leap, land]`: when he leaves the ground, and when all parts are home                                                                       |
| `needs`  | what he must carry: `blade`, `staff`, `gun`, `palm` or `launcher`. One of them is enough                                                     |
