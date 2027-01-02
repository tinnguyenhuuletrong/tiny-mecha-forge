---
title: Experiments
description: A laser, sparks that bounce, fire with a volume, smoke that feels who walks, shocks that bend the picture, births on the skin of a robot. An engine may leave all of it out.
---

These are the wilder effects. They are **not** part of the plain [effect format](effect.md): an engine plays every robot without them. They live in one folder, `fx/extra/`, and in one word of a layer, `extra`.

![Blocks fly in and become a robot, he burns to ash from the top, lightning between his plates, and a nova](../assets/experiments.jpg)

| Effect             | What you see                                                                     | It uses                   |
| ------------------ | -------------------------------------------------------------------------------- | ------------------------- |
| `warp-in`          | a line of light climbs, blocks of his own paint rush in and become him           | sweep, back, paint, swirl |
| `ash`              | he burns from the top down, and drifts off as flakes in his own colours          | sweep, paint, swirl, bend |
| `overload`         | lightning from plate to plate, the air shakes                                    | skin, bolt, bend          |
| `nova`             | all light is pulled into one point, then a shock bends the picture               | back, swirl, bend         |
| `blast`            | a shock bends the picture, fire rolls up into smoke, sparks bounce off him       | bend, cloud, sim          |
| `white-out`        | spikes of ice break out of the floor and run ahead                               | run, over                 |
| `live-wire`        | lightning jumps from one to the next                                             | target, bolt              |
| `star-surge`       | red lightning over the whole shell of a starship, until its eye lets go          | skin, bolt                |
| `return-to-sender` | gates burn open in the air, and a swarm comes out of them and finds everybody    | gate, seek                |
| `seven-shadows`    | his own shape in points of light flies at them                                   | skin, seek                |
| `high-water`       | a wave as high as his chest rolls over the floor, and lamps ride on it           | run                       |
| `siege-night`      | burning boulders fall on them from the sky                                       | target, over              |
| `air-support`      | a ring of light on the floor round each, then rockets come down on it            | target, seek              |
| `geyser`           | water breaks out of the floor under them                                         | target, over              |
| `eight-arms`       | gates open in the floor, and arms of ink come out                                | target, gate              |
| `golden-horn`      | a horn as high as a house breaks out beside each one                             | target                    |
| `red-line`         | five lines of ink run out of him, and burn                                       | run                       |
| `barrier`          | cells of light wake up where a shot lands, and a wave runs round the ball        | shield, bend              |
| `fountain`         | a ring of sparks goes up and rains down on his shoulders                         | sim                       |
| `singularity`      | a hole bends the picture round itself, and a disc of light falls into it         | sim, bend                 |
| `laser`            | light runs back into the barrel, then a white line holds, and ends where it hits | back, beam, bend          |
| `laser-hit`        | metal boils: sparks bounce, and a burn stays with cracks that glow and get cold  | mark, sim                 |
| `mist`             | low mist that parts before his legs, and a blast sweeps it away                  | sim with air              |

![A blast in four moments, the shield, the fountain, the hole, mist after a blast, and the laser with its burn, on WebGPU](../assets/experiments-2.jpg)

**[Try them in the arena](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/arena/index.html)**: your hero against a puppet, and you choose both. It is a place to test moves, so nothing has to cool down.

<video src="../../arena.mp4" poster="../../arena.jpg" width="100%" controls autoplay loop muted playsinline></video>

Four robots fight by themselves in this film. It does not play here? Open [the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/arena.mp4).

```text
   Q W E A S D     his moves in this form. Hold the key: its shape lies on the floor. Let go: he does it at the mouse
   R               his great move, from any form
   right click     walk there, or attack him until he falls
   left click      his quick shot or blow
   Space, F        a dodge to the mouse, and his next form
   a finger        drag to drive, tap the floor or the puppet, tap a move
```

The puppet has a life bar, and is back three seconds after its end. Let it stand still or fight back. Walls, crates and drums of fuel break, a drum lights the next one, and after a while all of it flies together again. Name somebody in the address, and you are him: `arena/index.html#riposte`.

`viewer/blows.ts` shows what a game has to do, and it is the wiring of [the guide](../guides/use-in-a-game.md): `Events` tells `Show` what plays and `Fight` who is hurt. The walls that break are one more listener. `viewer/world.ts` says how far a ray goes, and has the map of the other files. `viewer/fighter.ts` reads from a design what he can do, `viewer/yard.ts` is the yard that breaks, and `viewer/hud.ts` is what lies over the picture. `viewer/solid.ts` paints them on WebGPU with the light of the hangar, `LIGHT` in `src/stage.ts`, so a robot looks the same in both. So a new design is in the arena without a word about it, and `tools/arena.test.ts` looks if each of his moves can be seen there. While you work on it: `bun dev`, then http://localhost:5173/arena.

Look at one: `bun run shot warp-in`, on another robot: `bun run shot warp-in on:tako`, beside him: `bun run shot blast on:tako at:0.9,0.3,0.3`, beside a wall: `bun run shot blast wall`.

## The words

```ts
export default defineEffect({
  name: "build-up",
  title: "Build up",
  concept: "Blocks in his own paint fly in, from the feet to the head.",
  duration: 1.5,
  extra: {
    // [share of the duration, height]: 0 the feet, 1 the top
    sweep: { path: [[0, -0.1], [1, 1.2]], wide: 0.16, color: "#39d6ff", glow: 6 }, // prettier-ignore
  },
  layers: [
    {
      name: "blocks",
      spawn: { rate: 1100 },
      life: [0.35, 0.7],
      from: { shape: "cone", angle: 50 },
      speed: [0.6, 2.6],
      size: 0.025,
      draw: { as: "mesh", mesh: "box" }, // up to here a whole layer: another engine plays that
      extra: { from: "sweep", paint: true, back: true, swirl: { size: 0.12, wide: 1.1 } },
    },
  ],
});
```

| Word in `extra`                    | Meaning                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `from: "skin"`                     | **the mesh emitter.** Born on the skin of who plays it, and `+z` points straight out. A cue on a weapon: only on that weapon. A cue on a body: on all of him. Not on a piece that broke off. `from.shape` then counts from there                                                                                                         |
| `from: "sweep"`                    | only where the line of the sweep is at that moment                                                                                                                                                                                                                                                                                       |
| `from: "target"`                   | born at those he means: the game gives the middle of each, as `targets` of the pose. The first birth goes to the nearest, the second to the next, and so on. Layers that start together go together. With a `bolt`, it jumps from the emitter to the first, and every 0.07 s on to the next. Nobody was given? At the emitter            |
| `over: 0.02`                       | so many metres over the floor, wherever the emitter is. 0.02 lies under somebody, 5 is the sky over him                                                                                                                                                                                                                                  |
| `run: { long, wide, turn }`        | the births walk over the floor, `long` metres along `+z` as long as the layer spawns, and each points up. With a `count` all are there at once. `wide`: the whole width of the way. `turn`: so many degrees beside `+z`, so three layers make a fan. A wall at `reach` ends it: give a function of the turn if each way has its own wall |
| `seek: { long, wide, whole }`      | it leaves as `speed` says, then bends, and lands on one of the `targets` at the end of its life. Nobody was given? `long` metres along `+z`. `wide`: so far beside. `whole`: all who are born together have one goal and keep their places, so a body of points flies as a body. With `back` it comes out of them and into him           |
| `paint: true`                      | its colour is times the paint of the armour there                                                                                                                                                                                                                                                                                        |
| `back: true`                       | it runs its way backwards and ends where it would be born: an explosion becomes a robot                                                                                                                                                                                                                                                  |
| `swirl: { size, wide, drift }`     | curls in the air. `size`: how far they carry it, `wide`: how wide one is, both in metres. `drift`: how fast they rise                                                                                                                                                                                                                    |
| `draw: { as: "bolt", long }`       | lightning to another place on the skin, about `long` metres away. The plain layer is a `trail`                                                                                                                                                                                                                                           |
| `draw: { as: "bend", push }`       | no light: it moves what is behind it, `push` times its size. The plain layer is a sprite with the look `ring` (a shock), `soft` (hot air) or `disc` (a lens: nothing is bent in its middle, 0.14 of its size, so a black disc fits there)                                                                                                |
| `draw: { as: "gate" }`             | a hole in the air, flat across `+z`. `color` is `[rim, what is behind it]`. The rim burns and turns, and what is behind it has depth. It covers what it lies on. The plain layer is a sprite with the look `disc` and `face: "axis"`                                                                                                     |
| `draw: { as: "cloud", fire }`      | smoke with a volume, and the sun lights it. With `fire`, about 1, it burns while it is young, and `color` is then `[smoke, fire]`. The plain layer is a sprite with the look `smoke`. Few and large: 5 to 10                                                                                                                             |
| `draw: { as: "shield", cells }`    | a ball of cells round the emitter. `+z` points to where it was hit, and the wave starts there. The plain layer is a sprite that adds light                                                                                                                                                                                               |
| `draw: { as: "beam", long, heat }` | a line of light from the emitter along `+z`, `long` metres. It ends at the `reach` that the game gives, and is bright where it touches something. `heat`: how white its heart is. 1 if you leave it out, 0 keeps your own colour. The plain layer is a `trail` that adds light                                                           |
| `draw: { as: "mark", heat }`       | a burn that lies on what is there, across `+z`. With `heat`, about 1, its cracks glow and get cold, and `color` is then `[soot, glow]`. The plain layer is a sprite with the look `smoke` and `face: "axis"`                                                                                                                             |
| `blow: 20`                         | while it lives, it blows the air away: so many metres per second at half its size. Only what has `sim.air` feels it                                                                                                                                                                                                                      |
| `sim: { many, ... }`               | **a memory**, see below                                                                                                                                                                                                                                                                                                                  |
| `only: true`                       | nothing is left of the layer without its extra: another engine leaves it out                                                                                                                                                                                                                                                             |

### `sim`: particles with a memory

Each birth is `many` particles, up to 131 072 in a layer. They remember their place and their speed, so they can hit things:

```ts
export default defineEffect({
  name: "grinder",
  title: "Grinder",
  concept: "Steel on steel: sparks fly, bounce off all that stands there, and roll over the floor.",
  duration: 1,
  layers: [
    {
      name: "sparks",
      spawn: { rate: 60 },
      life: [0.6, 1.4],
      from: { shape: "cone", angle: 25 },
      speed: [3, 7],
      move: { gravity: 9.8, drag: 0.6, floor: 0.01 },
      size: [0.003, 0.006],
      color: ["#ffe2a0", "#ff7a1e"],
      glow: 3,
      draw: { as: "trail", long: 0.05, blend: "add" },
      extra: { sim: { many: 40, bounce: 0.45, grip: 0.2, curl: { push: 5, wide: 1.5 } } },
    },
  ],
});
```

| Word                          | Meaning                                                                                                                                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bounce`, `grip`              | how much speed it keeps when it hits something (0 lies still), and how much a surface holds what slides on it. Both 0 to 1                                                                                        |
| `body`                        | how thick it is, in metres: a cloud stops so far from the wall. It then hits only what the game told                                                                                                              |
| `air`                         | how soon it goes with the air, per second: 0 for sparks, 3 to 5 for smoke. All who play something and have a skin move the air. It goes round walls, and hits only what the game told, unless you give a `bounce` |
| `curl: { push, wide, drift }` | turbulence: a push in curls so wide. `drift`: how fast they rise                                                                                                                                                  |
| `pull: { force, spin, hole }` | to the emitter. An orbit there has the speed of the root of `force`. `spin` pushes it round. What comes nearer than `hole` is gone                                                                                |

It has a place of its own, so it cannot have `back`, `swirl`, `move.wave`, `from.even` or `space: "local"`.

More than 2048 must be light (`blend: "add"`), because nobody can sort so many. Fewer can be smoke. A `cloud` and a `mesh` can have a memory too, with `many: 1`: so fire rolls along a wall, and scrap bounces. Keep sparks small and not too bright: a thousand sparks with `glow: 7` are one white spot.

### A laser in your game

Only your game knows what the shot hit. So there are two effects, and your ray gives one number:

```text
   0.0 s   play "laser" at the barrel, +z along the barrel      it gathers light, and goes with the barrel
           your ray says how far away the thing is: pose = { ...barrel, reach }
   0.6 s   the line is there, and ends at `reach`
           play "laser-hit" there, +z straight out of the surface
   1.3 s   the line is over. The burn stays for 4 s
```

Another colour or another time? They are two small recipes, `effects/laser.ts` and `effects/laser-hit.ts`: copy them.

`reach` is asked once, when the line is born. If the target moves away in those 0.7 seconds, the line stays as long as it was: play the shot again.

An engine without the extras draws the line as a trail, 40 metres long. It does not know `reach`, so behind a thin thing the line comes out again.

### Whom he means

`from: "target"` and `seek` need to know who is there. That is one more word of the pose, and only your game can give it:

```text
   pose = { ...hand, targets: [[2, 0.7, 1], [3, 0.7, -1]] }     the middle of each, the nearest first
```

Where it goes is decided at its birth. Who runs away in time is not hit, and so a game should look again at that moment: `Fight` in `fx/fight.ts` does, if you give it the `targets` of now.

### `sweep`: a line over the body

`sweep` is a word of the whole effect: a line that goes over the body. What is above it is not there, what is just under it burns, `wide` metres deep.

What goes from top to feet makes him vanish, and he stays away only as long as the effect plays. **Then it is the turn of the game**: it hides him.

## How an engine leaves it out

```text
   a layer with "extra"
        |
        |-- the engine has fx/extra?   plays all of it
        |
        '-- it has not?                1. "only"? leave the layer out
                                       2. else forget the word "extra": the rest is a whole layer
```

- The `.fxpack` file never has them, so `fx.wasm` and every port of today need no change. They play the plain layer.
- The `.fx.json` file has them, as text.
- `inspect` measures the plain layer: so an effect has to work without its extras too.
- A quality without `soft` gives no depth to look at, so there a cloud, a shield and a mark are drawn the plain way. `low` is one.

In TypeScript it is one argument. Without it the engine is the plain one, number for number, and a test says so:

```ts
const player = new Player(24, extra); // fx/extra/core.ts
const source = withExtra(player, new Queue(player)); // fx/extra/gpu.ts
const fx = new FxRenderer(device, "rgba16float", "depth32float", {
  code: { ...CODE, ...EXTRA_CODE },
  pipelines: { ...PIPELINES, ...EXTRA_PIPELINES },
});
```

`core.ts` knows only that a layer can have a **part**: more numbers, its own way through the air, the last word on a birth. `fx/extra` is one such part. Your game can write another one, in the same way.

## How it works

But for `sim`, still no particle has a memory. Where it is follows from its birth record and its age, also in a swirl and backwards. So each experiment fits in one place:

| Word                    | Where it is done                                                                                     | What a port must add                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `from`                  | the **birth record**: its place and its turn are those of the skin                                   | nothing in the shaders                                    |
| `over`, `run`, `target` | the **birth record** again: another place                                                            | nothing in the shaders                                    |
| `seek`                  | the way to its goal is in the word `carried`, and the older it is, the more it counts                | 3 lines in `motion()`                                     |
| `gate`                  | the flat piece of `mark`, and behind it four pictures, each deeper                                   | one pixel function                                        |
| `paint`                 | three bytes in the word `before` of the record                                                       | 2 lines in `look()`                                       |
| `back`                  | the age is counted from the other end                                                                | 1 line in `motion()`                                      |
| `swirl`                 | a flow of sines, added to the place                                                                  | 10 lines in `motion()`                                    |
| `bolt`                  | the other end is in the word `carried`                                                               | one vertex function                                       |
| `bend`                  | a small picture of "how far to look beside it"                                                       | one pipeline, one pass, 1 line at the end                 |
| `cloud`, `shield`       | one flat piece in front of a ball, and each pixel looks along its line through it: `volume.wgsl`     | two pixel functions                                       |
| `mark`                  | the same flat piece: the depth says which place each pixel is, and what lies near its plane is burnt | one pixel function                                        |
| `beam`                  | a strip from the emitter to its end. How long it is stands in the word `carried` of the record       | one vertex and one pixel function                         |
| `air`, `blow`           | at most 32 balls of air, 8 numbers each, behind the constants of the camera: `air.ts`                | a loop in the compute shader                              |
| `sim`                   | one compute shader, and one buffer more: `sim.wgsl`. The reference is `sim.ts`                       | that shader, the buffer, and last picture's depth         |
| walls                   | one loop over 24 boxes and 32 balls: `solids.ts`                                                     | that loop, 192 numbers behind the constants of the camera |
| `sweep`                 | `lines(player)` gives height, width and colour, like a lamp                                          | a few lines in **your** shader of the robot               |

### The mesh emitter

```text
   triangles of the model --scatter()--> 4096 places, once --+
                                                             +--> one by chance --> birth record
   where each bone is now -----------------------------------+
```

`scatter()` runs once, 25 ms for a robot of 9700 triangles. A place has 10 numbers: where, which way is out, the paint, and the bone it goes with. A large triangle gets more of them. In your own game you give it the triangles of your GLB and a function that says where a bone is: that is all of `Skin` in `fx/extra/skin.ts`.

### What a spark bounces off

Two things, and they work together:

```text
   1. what the GAME tells     walls, crates, tanks as boxes  --+
      who plays something     his body as 16 balls at most   --+--> on its way in this picture? --> stop there, turn the speed
                                                               |
   2. what the CAMERA sees    depth of the last picture      --+    only for small sparks: the fine things, such as a gun barrel
```

**The game tells, the engine does the rest.** One function, called for each picture:

```text
   withExtra(player, new Queue(player), () => walls)

   walls = [{ pos: [2, 0.4, 0], half: [0.25, 0.4, 2.6], turn: 0 }, ...]    metres, turn in radians round y
```

![The same blast in a lane between two walls. Left: fire and smoke stay in the lane, and sparks come out at its ends. Right: they go through both walls](../assets/particles-and-walls.jpg)

- Give all your walls. Each layer takes the 24 that are nearest to it. A long wall is **one** box, not twenty blocks.
- The whole way of a picture is tested, so a fast spark does not jump through a thin wall. In the test 772 sparks fly through a pillar when nobody told, and none when the game did.
- A box that moves is fine: make the list again. A body that comes nearer pushes the sparks.
- `ray(walls, from, way)` in `solids.ts` says how far a shot goes, where it lands and which way is out there: the `reach` of a laser, and the pose of its burn.

For the second way the game keeps the depth: `fx.prepare(encoder, queue, camera, quality, undefined, depth)`, and `plan(steps, quality, true)`. The slope of the pixels beside it says which way is out. Unity has [the same](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.0/manual/Block-CollideWithDepthBuffer.html) and says that it is good for sparks and rain, not for what must be exact. Boxes and balls that you put into the scene are [the way of Godot](https://docs.godotengine.org/en/stable/classes/class_gpuparticlescollision3d.html). Unreal can do both.

There is room for two plays of such a layer at once. With a third, the oldest sparks go.

The hangar and `bun run shot` have no compute shader. There `sim.ts` moves at most 6000 of them, each a little larger, and they bounce off the places of the mesh emitter.

### What moves the smoke

```text
   skin --once--> 16 balls: the large pieces of him --+
                                                      +--> each picture: where is each, how fast? --> compute shader
   a layer with "blow" --> a ball that blows ---------+
```

Round a ball that moves, the flow of air has a formula: it goes ahead of it and comes back at its sides. So there is no grid of wind and no memory of it. The smoke has the memory, so his path stays open for a while. There are 32 balls in all, and at most 16 for one body: of four robots each has his 8 largest pieces. Whoever was put 50 metres away in one step makes no storm: 14 metres per second is the most.

### The pass for `bend`

It comes after everything transparent and before bloom: step `bend` in [the order of a picture](render-order.md). It is there only when something bends. The last step of your game then looks a little beside each pixel:

```wgsl
let c = textureSample(scene, smooth_, uv + textureSample(bent, smooth_, uv).xy);
```

Look three times, for red at 0.86 of the way and for blue at 1.14, and the shock gets edges like a prism. `fx/demo/host.wgsl` does.

## What it costs

| Effect     | Births, in TypeScript | without extras |
| ---------- | --------------------: | -------------: |
| `warp-in`  |     0.21 ms a picture |        0.03 ms |
| `ash`      |               0.17 ms |        0.02 ms |
| `overload` |               0.01 ms |  under 0.01 ms |

- The looking for places costs most: 24 tries for each birth on the line.
- `bend` costs a phone 6 bytes more for each pixel (42.5 in place of 36.5), and only while something bends. The quality `low` has none.
- Measured on the processor of a computer in the cloud. **Not measured yet: real phones.**

## Not good yet

- What flies in lands where the skin **was** when it was born. If he runs meanwhile, it lands beside him. Let him stand.
- What seeks somebody lands where he **was** when it was born.
- `run` is a straight way on flat ground. It does not climb, and goes round nothing.
- A bolt stays where it was born, and does not go with the arm. Keep its life under 0.2 s.
- Places inside the armour count too, so some births nobody sees.
- `bend` moves everything behind it, and in the hangar also what stands in front of it. On WebGPU it looks at the depth.
- A swirl shifts the particle. It does not push it: for that there is `sim.curl`.
- A body is 16 balls at most, and 8 if four robots are there, for the sparks behind his back, so there they turn a few centimetres early or late.
- Only what has a `sim` hits something. All other layers know only their `floor`, and so do old phones without compute shaders.
- Things are boxes that stand upright. A ramp or a round tower needs a few of them.
- With `sim` it differs a little at 30 and at 144 pictures a second, so use it for looks and never for the rules of a game.
- The hangar has no depth to look at: there a cloud is cut at its middle by what stands in it, and a shield has only its front.
- A cloud costs much: 28 steps for each pixel. Use a quality with `half`. **Not measured yet on real phones.**
- A mark lies on what is flat. Over an edge it is cut off, 12 cm above and under its plane.
- Smoke stops at a wall, but wind does not: a robot behind a house still moves it.
- The hangar has no depth, so there the end of a laser has no bright spot, and a mark is a flat plate.
- The old phones with WebGL2 play the plain layers.

## What could come next

| Idea                                            | Why it waits                                                                                                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Burns that stay for the whole match, and tracks | a burn is a particle here, so 2048 are the most, and each has an end. A game can keep them in a picture of the ground                                              |
| Shadows of a cloud, and its light on the robot  | one more look through the cloud for each                                                                                                                           |
| The experiments in Swift, for Treadline         | In review: bounce, air, beam, burn, shield and bend, with a level for each device ([pull request](https://github.com/tinnguyenhuuletrong/tiny-game-tank/pull/150)) |

## Where the ideas come from

| Engine | Has                                                                                                                                                                                                                                                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unity  | [births on a moving mesh](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.0/manual/Block-SetPosition%28SkinnedMesh%29.html), [distortion](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.0/manual/Context-OutputDistortion.html), which only one of its two pipelines has               |
| Unreal | [Skeletal Mesh Location](https://dev.epicgames.com/documentation/en-us/unreal-engine/particle-spawn-group-reference-for-niagara-effects-in-unreal-engine), [Curl Noise Force, Collision](https://dev.epicgames.com/documentation/en-us/unreal-engine/particle-update-group-reference-for-niagara-effects-in-unreal-engine) |
| Godot  | [points with a direction and a colour, made from a mesh; turbulence](https://docs.godotengine.org/en/stable/classes/class_particleprocessmaterial.html)                                                                                                                                                                    |

All three keep these as blocks that you add. So do we.
