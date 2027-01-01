---
title: Effects in your engine
description: The spec for whoever writes a player. The files byte by byte, the rules, the shaders, and the exam that proves a port.
---

You want the [effects](effect.md) of a robot in your game. Five things work together. Each does one job, and only the last two know a graphics API.

```text
   FILE        tako.fxpack    what the effects look like, when, where
     |                        our own format. Not FBX: see below
     v
   CORE        core.ts        reads the file, starts effects, writes births
     |         or fx.wasm     runs on the processor, knows no graphics
     v
   FRAME       frame.ts       the list of commands for this picture:
     |         plan.ts        buffer, write, dispatch, draw - and the passes
     v
   RENDERER    webgpu.ts      goes through the list and submits it.
     |         or yours       WebGPU, Vulkan, D3D12, Metal. Decides nothing
     v
   SHADER      *.wgsl         two files, translated for each platform
```

So to come to a new platform you write a **renderer**, about 200 lines, and translate two shader files.

:::note[Is this FBX?]

No. FBX is a format for models. There is no way to put a particle emitter in it that Unity, Unreal or Blender would read, and glTF has none either. So the effects have a small file of their own. The robot himself is a normal `.glb`, and that also carries a copy of the effects as text (`extras.effects` on the top node), and on each move [when they play](../guides/use-in-a-game.md#the-events): one file with everything. `toBin(...)` of `fx/bin.ts` makes the packed form out of the text.

:::

## Reference and official

There are two of everything, and each has one job:

|            | Reference                                        | Official                                                                          |
| ---------- | ------------------------------------------------ | --------------------------------------------------------------------------------- |
| Where      | this repository, `fx/`                           | our tank game, [Treadline](https://github.com/tinnguyenhuuletrong/tiny-game-tank) |
| Written in | TypeScript                                       | Swift: WebAssembly for the web, native for the rest                               |
| For        | reading, trying, changing. It says what is right | playing, on every platform                                                        |
| A new idea | starts here                                      | comes when the idea is good                                                       |
| Tested by  | numbers and pixels, in a browser                 | the same exam, on each platform                                                   |

How far each part is:

| Part                             | Reference      | Official                                                |
| -------------------------------- | -------------- | ------------------------------------------------------- |
| Births, movement, look           | `core.ts`      | done: `fx.wasm` here, and a Swift file in the tank game |
| Find the living on the processor | `processor.ts` | done in `fx.wasm`. The order from far to near: to do    |
| The list of commands             | `frame.ts`     | to do                                                   |
| The passes                       | `plan.ts`      | in the web version of the tank game. The others: to do  |
| Renderers                        | WebGPU, WebGL2 | to do: Vulkan, D3D12, Metal                             |
| Test on real devices             | not done       | to do, on each platform                                 |

Everything is in the folder `fx/`. It does not need the rest of the forge: copy it.

| File                                       | What it is                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `core.ts`                                  | **the reference**: births, movement, look. No graphics. 400 lines       |
| `bin.ts`                                   | writes the `.fxpack` file                                               |
| `swift/`, `swift/fx.h`, `fx.wasm`          | the same core in Swift with C functions: WebAssembly (45 KB) and native |
| `motion.wgsl`, `compute.wgsl`, `draw.wgsl` | the shaders. `motion.wgsl` has the same lines as `core.ts`              |
| `frame.ts`                                 | the list of commands for one picture. No graphics API                   |
| `plan.ts`                                  | the order of the whole picture, and what a slow computer leaves out     |
| `webgpu.ts`                                | the renderer for the web                                                |
| `processor.ts`                             | in place of the compute shaders, where there are none                   |
| `webgl.ts`, `gles/`                        | the renderer for old phones: WebGL2, OpenGL ES 3.0                      |
| `events.ts`                                | looks at the clock of an animation, and says what happens now           |
| `show.ts`                                  | listens to it, and plays the effects at their nodes                     |
| `fight.ts`                                 | listens to it, and says who is hurt                                     |
| `extra/`                                   | [experiments](effect-experiments.md): leave it out, and nothing breaks  |
| `demo/`                                    | the smallest scene round it, and the exam                               |
| `../viewer/particles.ts`                   | another way: no compute shaders, no list, in three.js with WebGL        |

## The idea

**The core decides what and when. The platform decides how.** That is how [Treadline](https://github.com/tinnguyenhuuletrong/tiny-game-tank), our tank game, runs on five platforms, and these rules come from its ports.

A particle has **no memory**. Where it is, is a formula of its birth and its age. The processor writes one line for each birth, once. The graphics chip does the rest.

```text
   processor (core)                    graphics chip

   play, move, stop                    live   compute: who is alive? where?
        |                                |
        v                                v
   birth records  --- new ones only -->  sort   compute: far to near
   16 numbers each                       |      (only blend "alpha")
                                         v
                                       draw   indirect: the count comes
                                              from the chip itself
```

What you get from that:

- The same at 30 and at 144 pictures a second. A replay or a rollback shows the same smoke.
- Nothing to store between two pictures, no ping-pong buffers, no read back.
- Any moment can be computed alone: that is why a test can compare two ports by numbers.

The price: no collision with the world, because that needs a memory.

## Use it on the web

```ts
const file = new Uint8Array(await (await fetch("tako.fxpack")).arrayBuffer()),
  wasm = await (await fetch("fx.wasm")).arrayBuffer(),
  player = await WasmPlayer.create(wasm, file),
  show = new Show(readNames(file), player, (name) => poseOf(robot.getObjectByName(name))),
  events = new Events(movesOf(animations), show), // the animations of the GLB
  queue = new Queue(player),
  fx = new FxRenderer(device, "rgba16float", "depth32float");

// each picture, after the animation:
events.step("shoot", action.time);
show.step(dt);
fx.prepare(encoder, queue, camera, QUALITY.high); // the compute pass, before yours
fx.draw(opaquePass, queue, "opaque"); // inside your pass of all solid things
fx.draw(laterPass, queue, "transparent", depthView); // in a pass that reads the depth and does not write it
for (const light of fx.lights(queue)) yourLights.add(light);
```

[`fx/demo/host.ts`](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/fx/demo/host.ts) is a complete game loop with `plan()`, and with the extra pass for `half` that `QUALITY.medium` wants. With recipes at hand (an editor, a tool) use `Player` of `core.ts` in place of `WasmPlayer`.

## The frame: what your renderer gets

`queue.frame(camera, quality)` is one flat list. Your renderer has a loop with five cases:

| `op`       | Do this                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| `buffer`   | make this buffer, `size` bytes. It comes once                                                                |
| `write`    | copy `data` into it, from byte `at` on                                                                       |
| `light`    | give it to the lights of your scene: place 3, reach, colour 3, 0                                             |
| `dispatch` | bind the pipeline and the buffers of `batch`, run `size` groups                                              |
| `draw`     | bind the pipeline and the buffers of `batch`, draw indirect from `args`. With a `size`: draw so many corners |

A `dispatch` and a `draw` of a layer also say what they are, in `of`: the effect, the number of the layer, and its look. You need it only to [make it your own](#make-it-your-own).

And this is a real one, 0.03 s into a shot of ink, in quality `medium`. Batch 0 is the drops, batch 1 the cloud. The buffers were made and the births written two pictures before:

```text
   upload       write     poses    all     512 bytes at 0
   upload       write     view     batch 0 160 bytes at 0
   upload       write     args     batch 0 16 bytes at 0
   upload       write     view     batch 1 160 bytes at 0
   upload       write     args     batch 1 16 bytes at 0
   simulate     dispatch  live     batch 0 1 group
   simulate     dispatch  live     batch 1 1 group
   sort         dispatch  sort     batch 1 1 group
   opaque       draw      solid    batch 0
   half         draw      half     batch 1
   transparent  draw      combine  batch 1 3
```

One **batch** is one layer of one effect, for all plays of it. Ten robots that shoot are one draw call for each layer.

### Stages

The list is in the order of its stages. **Between two stages the graphics chip must wait**: that is the only rule for barriers. WebGPU does it by itself.

| `stage`       | What                                               | Waits for                                          |
| ------------- | -------------------------------------------------- | -------------------------------------------------- |
| `upload`      | `buffer`, `write`                                  |                                                    |
| `light`       | the lamps, before your scene needs them            |                                                    |
| `simulate`    | compute: who is alive, where, how many             | upload                                             |
| `sort`        | compute: smoke from far to near                    | `living`, `order`, `args` written                  |
| `opaque`      | draw solids, together with yours                   | compute written: read in the vertex step, indirect |
| `half`        | draw smoke, in a picture with half the width       | the depth of the scene: written, now read          |
| `transparent` | lay `half` over the scene, then sparks and ribbons | the picture of `half`                              |
| `bend`        | only with [`fx/extra`](effect-experiments.md)      | the depth of the scene                             |

Shadows, sky, bloom, tone and UI belong to your game. [The order of a picture](render-order.md) says where they go, what Godot, Unity and Unreal do, and which steps you can leave out.

### Pipelines

There are eight. Make them at the start. `PIPELINES` in `frame.ts` is this table as data.

| Pipeline  | Shader            | Corners              | Depth          | Blend |
| --------- | ----------------- | -------------------- | -------------- | ----- |
| `live`    | `compute`, `live` |                      |                |       |
| `sort`    | `compute`, `sort` |                      |                |       |
| `solid`   | `draw`, `solid`   | list, cull back      | test and write | no    |
| `sprite`  | `draw`, `sprite`  | strip of 4           | test           | yes   |
| `half`    | `draw`, `sprite`  | strip of 4           | none           | yes   |
| `combine` | `draw`, `combine` | 3, the whole picture | no test        | yes   |
| `trail`   | `draw`, `trail`   | strip of 24          | test           | yes   |
| `ribbon`  | `draw`, `ribbon`  | strip of 4           | test           | yes   |

The pixel shader has the same name with `Pixel` behind it, or the name in `pixel`. Test is `less`. `sprite`, `half`, `trail` and `ribbon` read the depth of the scene, `combine` also the half-size picture.

Blend is **one** state for all: `one, one-minus-src-alpha`, for colour and for alpha. The colours are multiplied by alpha already. A layer that only brings light writes alpha 0. So `alpha` and `add` layers need no change of state. Draw into a target with floats if you have one, bloom after it.

### Buffers

| Buffer    | Bytes       | Where                           | Kind                                                                                                            |
| --------- | ----------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `view`    | 160         | group 0, 0                      | constants, each picture                                                                                         |
| `layer`   | 816         | group 0, 1                      | constants, once                                                                                                 |
| `records` | 64 x `room` | group 0, 2                      | read only. Only the new births are written, also those that are gone already: a ribbon starts at the one before |
| `poses`   | 32 x poses  | group 0, 3. One for all batches | read only, each picture                                                                                         |
| `living`  | 64 x `room` | group 1, 0                      | compute writes, vertex step reads                                                                               |
| `order`   | 4 x `room`  | group 1, 1                      | the same                                                                                                        |
| `args`    | 16          | group 1, 2, only in compute     | compute writes the count, then indirect                                                                         |
| `mesh`    | 24 a corner | vertex buffer. One for all      | place 3, normal 3, once                                                                                         |

Group 2, 0 is the depth of the scene, group 3, 0 the half-size picture.

`view` is 40 words: `matrix` (16, column by column), `eye` 3, `near`, `right` 3, `far`, `up` 3, `now` (i32), `sun` 3, `first`, `ahead` 3, `room`, `count`, `pixel`, `soft`, 0. You fill in the camera, `frame()` the rest. `sun` is the way **to** the sun.

`sort` puts 2048 pairs in order inside one group, with 16 KB of group memory. That is what every WebGPU device has, and D3D12, Vulkan and Metal chips have more.

### Trail and ribbon

Both are strips without a mesh and without a vertex buffer: the vertex step works each corner out from its number.

```text
   trail    one record = one strip       where was it 0.1 s ago? Ask motion()
   ribbon   one record = one piece       from its own edge to the edge of `before`

        tip  o-----o-----o-----o   corner 1, 3
             |     |     |     |
        end  o-----o-----o-----o   corner 0, 2
             now      older
```

The edge of a record is its emitter's `z`: the tip at `place + z * scale * size`, the other end `2 * size * (size over life)` behind the tip. Age stops at the end of life, so the last piece fades to nothing. If `before` is younger than the record itself, or has another `slot`, the ring gave its place away: then use the record itself, and the piece is empty. `edge()` and `before()` in `core.ts` are that in plain code.

## Make it your own

The engine is not a base class that you extend. It is parts that you put together, and your game is the one who does it. **What comes out of the particles is a suggestion**: "smoke, here, so large, this colour, about now". Your game says how that looks, or if it wants it at all.

![The same moment twice. Left: as suggested. Right: a game with a comic shader for smoke, and without rings.](../assets/cooked.jpg)

| You want                        | Do this                                                               |
| ------------------------------- | --------------------------------------------------------------------- |
| another colour, size or number  | change the recipe. It is data: `{ ...ink, layers: [...] }`            |
| another shader for some layers  | give the renderer a pipeline, and `cook()` the frame                  |
| no rings, no smoke              | `cook()`, and give back `null`                                        |
| a pass that is all yours        | take the buffers: `fx.buffer(queue, "living", batch)`                 |
| another order of the picture    | leave `plan()` out. Call `fx.draw()` in your own passes               |
| another renderer                | write the loop with five cases                                        |
| your own way to draw everything | take only the core: `player.instances(batch)` has place, size, colour |

This is the picture on the right. Nothing in the engine was changed for it:

```ts
const fx = new FxRenderer(device, "rgba16float", "depth32float", {
    code: { ...CODE, draw: CODE.draw + myToonShader }, // it may use all that is in draw.wgsl
    pipelines: { ...PIPELINES, toon: { ...PIPELINES.sprite, pixel: "toonPixel" } },
  }),
  mine = cook(new Queue(player), (c) => {
    if (c.op !== "draw") return c;
    if (c.of?.look === "ring") return null; // not in this game
    return c.of?.look === "smoke" ? { ...c, pipeline: "toon" } : c;
  });

fx.prepare(encoder, mine, camera); // `mine` goes everywhere where `queue` went
```

- `look` is `soft`, `disc`, `ring`, `star`, `smoke`, `spark`, `trail`, `ribbon`, or the name of a mesh. For one layer of one effect ask for `c.of.effect` and `c.of.layer`.
- With `half` on, the smoke comes with the stage `half` and wants a pipeline made from `PIPELINES.half`. [`fx/demo/host.ts`](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/fx/demo/host.ts) has both.
- In your pixel shader `seen(i.at)` does the soft edge and the half size for you.
- Make `mine` once and keep it. The renderer remembers its buffers by it.

Our tank game is the other end of the table. It takes only the logic: the recipe says "smoke, here", and the function that draws the tanks draws the smoke too, with the materials of that game. No shader was changed for it.

:::note[Not yet]

A pipeline of yours gets our buffers and no more: for textures or constants of your own, make your own pass. And `plan()` knows only its own eleven steps. When a game needs more, the steps become a part that you put in, too.

:::

## Old phones

An old Android phone has no WebGPU, no compute shaders, and its vertex step cannot read a storage buffer. It should still show the fight, only less fancy. Two parts change, the rest stays:

```ts
// if (!(await navigator.gpu?.requestAdapter()))
const queue = new Queue(player),
  old = new GlRenderer(canvas.getContext("webgl2")!),
  source = onProcessor(player, queue); // no `dispatch` in the list any more

old.prepare(source, camera, { ...QUALITY.low, sort: true });
// in one pass: your solid things, then
old.draw(source, "opaque");
// your sky, then
old.draw(source, "transparent");
```

**`onProcessor(player, queue)`** goes round a frame like `cook()` does. It takes each `dispatch` out, does the work on the processor, and puts plain `write` commands in: `living`, `order`, and the count in `args`. So every renderer can draw it, also the WebGPU one. It works with `Player` and with `WasmPlayer`. On our computer, for a whole picture:

| Living particles | `core.ts` | `fx.wasm` |
| ---------------: | --------: | --------: |
|              500 |    0.5 ms |    0.1 ms |
|             2500 |    2.1 ms |    0.5 ms |

An old phone is slower than that, and we do not know yet how much. `share: 0.5` halves it: in a layer that can have more than 8 alive in one play, half of the particles are not born. A flash or a ring stays. `frame()` tells the player.

**`webgl.ts`** draws the same shapes and the same smoke in **one pass, straight to the screen**. That is the cheapest there is: 4 bytes for each pixel, against 12 for `low` in WebGPU.

| What               | On an old phone                                                          |
| ------------------ | ------------------------------------------------------------------------ |
| `living`           | numbers of each instance, 4 rows of 4. It is in order already            |
| `records`, `poses` | pictures of whole numbers, `RGBA32UI`, 128 wide                          |
| `view`, `layer`    | uniform blocks, the same bytes                                           |
| `order`            | not needed                                                               |
| soft edges, `half` | no: they read the depth, so they need a second pass                      |
| bloom              | no: it needs a picture with floats, and not every old phone can draw one |
| tone               | in each pixel shader, `gles/finish.glsl`. Give it the one of your game   |
| your own shader    | yes, the same way: `code` and `pipelines`                                |

Without the pictures with floats, light is added after the tone and not before. So fire is a little more yellow and white than it is with WebGPU.

The test draws every effect at three moments with both renderers, into pictures with floats: at most 10 of 16384 pixels differ.

:::caution[Not known yet]

We ran this in WebGL2 in a browser on a computer. It uses nothing beyond OpenGL ES 3.0, but no old phone has shown it yet.

:::

## The core without the web

```bash
swift build -c release --package-path fx/swift --product Fx
```

This gives `libFx.a` (on Linux also link `-lm`) with [`fx.h`](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/fx/swift/fx.h). Or run `fx.wasm` in any WebAssembly runtime: it is the same code, and it asks the system for nothing but `random_get`, where 0 is a fine answer.

It gives the births, `fx_batch`, and the poses, `fx_poses`. `frame.ts` is what you port on top: 200 lines.

### Which part of each API

We use only what the four have in common. That is a rule from Treadline, and it is why the shaders can be translated line by line.

|                              | WebGPU              | D3D12                      | Vulkan                              | Metal                            |
| ---------------------------- | ------------------- | -------------------------- | ----------------------------------- | -------------------------------- |
| Constants, rows of 16 bytes  | uniform             | `cbuffer`                  | uniform buffer, std140              | `constant`                       |
| Records                      | storage, read       | `ByteAddressBuffer`, SRV   | storage buffer, readonly            | `device const`                   |
| Living, order, draw          | storage, read_write | `RWByteAddressBuffer`, UAV | storage buffer                      | `device`                         |
| Read them in the vertex step | yes                 | yes                        | yes                                 | yes                              |
| The count                    | `atomicAdd`         | `InterlockedAdd`           | `atomicAdd`                         | `atomic_fetch_add`               |
| Draw                         | `drawIndirect`      | `ExecuteIndirect`          | `vkCmdDrawIndirect`                 | `drawPrimitives(indirectBuffer)` |
| Wait                         | by itself           | UAV barrier, transition    | pipeline barrier                    | by itself, or a fence            |
| Clip depth                   | 0 to 1              | 0 to 1                     | 0 to 1, **y down**: flip the matrix | 0 to 1                           |

Not in here, on purpose: geometry and mesh shaders, push constants, bindless, wave operations, a first instance other than 0. (D3D12 and WebGPU do not agree on what the first instance does to the index.)

Each `vec3` stands beside one number, so every row is 16 bytes and the same bytes are right in all four.

### Translate the shaders

[naga](https://github.com/gfx-rs/wgpu/tree/trunk/naga) does it. `motion.wgsl` goes in front of each of the other two.

```bash
cargo install naga-cli
```

```bash
cat fx/motion.wgsl fx/compute.wgsl > compute.wgsl && cat fx/motion.wgsl fx/draw.wgsl > draw.wgsl
```

```bash
naga draw.wgsl draw.hlsl && naga draw.wgsl draw.spv && naga --metal-version 2.1 draw.wgsl draw.metal
```

We ran these for all three outputs and naga accepts the shaders. We have **played** them only through WebGPU, and there on Vulkan. So a D3D12 or Metal port must take the exam.

## Write your own core

Port in this order. Each step has something to compare.

1. **`hash` and `lot`.** Whole numbers of 32 bits that wrap. `hash(1)` is 2831084092.
2. **`motion` and `look`**: one page. Compare with `core.ts`, or with `motion.wgsl` if your language looks more like that.
3. **`Player`**: births. The rules are below.
4. **Read the `.fxpack`**, or the JSON and `pack`.
5. **Draw.** With compute: `frame.ts` and the shaders. Without: call `look` for each record, write the 16 numbers to one buffer, and draw with instances. `viewer/particles.ts` does just that.

### Time and chance

Time is a whole number: 65536 in a second, i32, and it may wrap. Age is `(now - birth) / 65536` after a subtraction that wraps. A clock in floats gets coarse after an hour of play.

`lot(seed, n) = (hash(seed + n * 0x9E3779B9) >> 8) / 16777216`. Which `n` is for what:

| n    | For                                       | n          | For                                                 |
| ---- | ----------------------------------------- | ---------- | --------------------------------------------------- |
| 0    | life                                      | 5          | mix of the two colours                              |
| 1    | speed                                     | 6, 7, 8    | place and way of birth                              |
| 2    | size                                      | 11, 12, 13 | sway: x, y, z                                       |
| 3, 4 | angle, spin                               | 14         | the picture: which bumps, how many points of a star |
| 15   | `share`: is it left out in a low quality? |            |                                                     |

### Births

- The seed of a play is `hash(number of the play)`. The seed of a particle is `hash(seed of the play + (layer + 1) * 7919 + n)`, layer from 0, `n` counts the births of that layer in this play.
- `rate`: birth `n` is at `start + at + n / rate`, up to the end of the effect or `long`. `count`: all at `start + at`; in a loop again after each `duration`.
- The exact moment counts, **not** the picture it falls into. Between two pictures the emitter goes round, not straight on, because a blade does. With `share` from 0 at the last pose to 1 at this one, `d` the way between the two places, and `n`, `angle` the axis and angle of the turn between them (the short way round):
  - `slide = d · n`, `flat = d - slide n`, `arm = -(flat + cot(angle / 2) n × flat) / 2` (from the hinge to the last place), `out = n × arm`;
  - it is at `last + arm (cos a - 1) + out sin a + slide share n`, with `a = share * angle`, and turned by `a` round `n` from the last turn;
  - its speed is `(angle (out cos a - arm sin a) + slide n) / dt`. Under 0.01 radians it goes straight, with the new turn.
  - A sword needs this: at 60 pictures a second a cut is over in six of them.
  - Two arcs meet in a corner, and a ribbon shows it. So the last arc goes on into this step, and fades out: `mix(this arc, last arc, w)` for place, turn and speed, with `w = alike * (1 - share)^2 * (1 + 2 share)`. `alike` is the dot product of the two speeds where they meet over the larger of their squares, 0 to 1: a blade that stops does not swing on.
    - The last arc is asked at `1 + share * r`, where `r` is the time of this step over the time of the last one. Its speed is times `r` too, also in `alike`: then both are metres in this step.
    - The turn is not a slerp: mix the four numbers, with the sign of the last one turned round if their dot product is below 0, and bring it back to length 1.
- `onDeathOf`: where the parent dies is known when it is born. So its children are written at once, with a birth in the future. Their seed is `hash(seed of the parent + (n + 1) * 104729)`, they start at its last place, and carry its last speed.
  Speed is taken along only where the layer says `inherit`.
- Birth 0 comes in the call to `play` itself, so a flash is in the first picture. A layer with a `rate` has `floor(time * rate) + 1` births so far, with `time` no longer than `long`. Compute with `at`, `rate`, `long` and `duration` as 32-bit numbers, as they are in the file. Otherwise one port has one particle more.
- Stop: no births after this moment. Those who live end by themselves.
- The ring of a layer has room for "the most alive in one play" times the plays you allow. Birth `n` is at `n % room`; when it is full, the oldest goes.
- `share` below 1: leave a birth out if `lot(seed, 15) >= share`, in layers with "the most alive" above 8. Children of one that is left out are left out too. A ribbon is never thinned: it is one sheet, and cheap.
- A play has a slot, its place in the list of poses. There are 4 for each play you allow. Take the first that is free, and it is free again when the play is over and its longest life has passed. Too early, and a flame that moves with its engine jumps to where the next shot is fired.
- A step of 0, below 0 or of no number does nothing.

### A birth record, 16 numbers

| 0-2   | 3          | 4-7           | 8-10                 | 11        | 12    | 13        | 14            | 15      |
| ----- | ---------- | ------------- | -------------------- | --------- | ----- | --------- | ------------- | ------- |
| place | birth, i32 | turn, x y z w | speed of the emitter | seed, u32 | scale | slot, u32 | `before`, u32 | `round` |

`before` is the place in the ring of the one born before it in the same play, or its own place for the first one: a ribbon goes there. `round` is where on the circle it is born, 0 to 1 (in a box: along x): `lot(seed, 6)`, or `n % count / count` if the layer says `even`.

`slot` is the place in the list of poses. A layer with `space: "local"` takes its place and turn from there, all others from the record. A pose is 8 numbers: place 3, scale, turn 4.

### What you draw, 16 numbers

| 0-2   | 3    | 4-7                                | 8-10  | 11             | 12            | 13          | 14              | 15            |
| ----- | ---- | ---------------------------------- | ----- | -------------- | ------------- | ----------- | --------------- | ------------- |
| place | size | colour (linear, times glow), alpha | speed | angle, radians | share of life | its own lot | its record, u32 | life, seconds |

### A packed layer, 204 numbers

| At    | What                                                                             | At      | What                                                                       |
| ----- | -------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------- |
| 0, 1  | life, least and most                                                             | 24-27   | wave: size, speed times 2 pi; floor; 1 if local                            |
| 2, 3  | speed                                                                            | 28-31   | first colour, alpha                                                        |
| 4-7   | size, angle                                                                      | 32-35   | second colour, glow                                                        |
| 8-11  | spin, drag, gravity                                                              | 36-39   | 1 if add; soft; stretch; face (camera, velocity, axis)                     |
| 12-15 | wind, inherit                                                                    | 40-43   | look (soft, disc, ring, star, smoke, spark); long of a trail; 1 if even; 0 |
| 16-19 | shape (point, sphere, cone, ring, box), radius, cosine of the cone, 1 if surface | 44-171  | colour and alpha over life, 32 steps                                       |
| 20-23 | box, orbit                                                                       | 172-203 | size over life, 32 steps                                                   |

Colours are linear, angles are radians. In the size row, the third and fourth number are the angle.

## The .fxpack file

Little endian. Everything is a word of 4 bytes, `f32` or `i32`. Names are UTF-8 in 32 bytes with a zero at the end.

```text
   header    8 words   "FXP2", effects, layers,
                       the word where effects, layers start, 0, 0, 0
   effect   12 words   name (8), duration, 1 if loop,
                       its first layer, how many layers
   layer   212 words   kind, count, rate, at, long,
                       the layer it waits for or -1,
                       the most alive in one play, 0,
                       then the 204 numbers of the packed layer
```

| Number | kind   |
| ------ | ------ |
| 0      | sprite |
| 1      | trail  |
| 2      | light  |
| 3      | rock   |
| 4      | shard  |
| 5      | box    |
| 6      | card   |
| 7      | ribbon |

`room` of a batch is "the most alive in one play" times how many plays you allow. `long` in the file is final already: a loop has a very large number there.

## When it plays

The file says nothing about time. That is on the animations of the GLB: [the events](../guides/use-in-a-game.md#the-events). Each picture, after the animation, with the move that plays and its clock:

```text
   clock passes `at`?      say it, once. Also when a slow picture jumps over it
   clock passes `until`?   say that it is over
   clock went back?        the move began again. A move that loops still says
                           what was left at the end of its last round
   another move?           what goes on is over, and what was left never comes
```

`events.ts` does this in one page. And this is what `show.ts` does with an effect:

```text
   has `until`?      it moves with its node, and stops when it is told.
                     A flame of a move that loops burns on into the next round.
                     The node is gone? It stops, and starts when the node is back
   has none?         it moves with its node while the move plays
   has `gather`?     it is a shot: so many seconds after `at` it is fired.
                     Until then it turns with its node, and then it keeps its way:
                     the barrel kicks up, the shot does not.
                     It burns on when the next move starts
   on hit?           the game starts it, where the blow lands
   on break?         the game starts it in the middle of the piece, +z the way it flies,
                     and moves it with the piece. Its scale: the piece from corner to corner, in metres
```

A node that was shot off does not play.

## The exam

A port is right when the numbers are right, not when it looks right. A wrong sign can hide in a cloud of smoke for weeks.

```text
   the same effect, the same seed, an emitter that flies and turns
             |                                  |
         core.ts                            your port
             |                                  |
             '-- at 0.02, 0.2, 0.7, 1.3 s: -----'
                 the same particles? each place within 2 mm?
                 each other number within 0.2%?  sorted far to near?
```

```bash
bun test tools/fx.test.ts
```

It tests `fx.wasm` and the graphics chip this way, for every effect in the forge. The largest gap is 0.8 mm. It found real faults: a pose that Swift stores in 48 bytes and the shader reads in 32.

For your port: run the same steps there (`tools/fx.test.ts` shows them), print the instances, and compare by record number. The order in `living` is different each time.

## Where the ideas come from

| From                                                                                                                                                                                                                                                 | We took                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Unreal [Niagara](https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-niagara-effects-for-unreal-engine), its [lightweight emitters](https://dev.epicgames.com/documentation/unreal-engine/niagara-lightweight-emitters-overview) | particles without a memory; sprite, mesh, ribbon and light as four ways to draw one thing |
| Unity [VFX Graph](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.5/manual/Context.html)                                                                                                                                            | the steps spawn, start, update, output, on the graphics chip                              |
| Godot [ParticleProcessMaterial](https://github.com/godotengine/godot/blob/master/doc/classes/ParticleProcessMaterial.xml)                                                                                                                            | one fixed list of words, and curves baked into tables                                     |
| [Wicked Engine](https://wickedengine.net/2017/11/gpu-based-particle-simulation)                                                                                                                                                                      | the count stays on the chip: draw indirect                                                |

There is no format for particles that all engines read, and [glTF has no extension](https://github.com/KhronosGroup/glTF/blob/main/extensions/README.md) for them. So the GLB carries ours in `extras`, where a program that does not know it steps over it.
