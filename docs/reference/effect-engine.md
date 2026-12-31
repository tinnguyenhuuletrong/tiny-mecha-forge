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

No. FBX is a format for models. There is no way to put a particle emitter in it that Unity, Unreal or Blender would read, and glTF has none either. So the effects have a small file of their own. The robot himself is a normal `.glb`, and that also carries a copy of the effects as text (`extras.effects` on the top node): one file with everything. `toBin(...)` of `fx/bin.ts` makes the packed form out of it.

:::

**What works today.** All of it in JavaScript. `fx.wasm` can be the core, and `frame.ts` makes the list from its births. The list itself is not in the WebAssembly yet: we want to change it easily until it is good. After that it goes into the Swift core of our tank game, and from there to every platform.

Everything is in the folder `fx/`. It does not need the rest of the forge: copy it.

| File                                       | What it is                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `core.ts`                                  | **the reference**: births, movement, look. No graphics. 400 lines       |
| `bin.ts`                                   | writes the `.fxpack` file                                               |
| `swift/`, `swift/fx.h`, `fx.wasm`          | the same core in Swift with C functions: WebAssembly (38 KB) and native |
| `motion.wgsl`, `compute.wgsl`, `draw.wgsl` | the shaders. `motion.wgsl` has the same lines as `core.ts`              |
| `frame.ts`                                 | the list of commands for one picture. No graphics API                   |
| `plan.ts`                                  | the order of the whole picture, and what a slow computer leaves out     |
| `webgpu.ts`                                | the renderer for the web                                                |
| `show.ts`                                  | plays the cues beside an animation                                      |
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
  queue = new Queue(player),
  fx = new FxRenderer(device, "rgba16float", "depth32float");

// each picture, after the animation:
show.step(dt, "shoot", action.time);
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

Shadows, sky, bloom, tone and UI belong to your game. [The order of a picture](render-order.md) says where they go, what Godot, Unity and Unreal do, and which steps you can leave out.

### Pipelines

There are seven. Make them at the start. `PIPELINES` in `frame.ts` is this table as data.

| Pipeline  | Shader            | Corners              | Depth          | Blend |
| --------- | ----------------- | -------------------- | -------------- | ----- |
| `live`    | `compute`, `live` |                      |                |       |
| `sort`    | `compute`, `sort` |                      |                |       |
| `solid`   | `draw`, `solid`   | list, cull back      | test and write | no    |
| `sprite`  | `draw`, `sprite`  | strip of 4           | test           | yes   |
| `half`    | `draw`, `sprite`  | strip of 4           | none           | yes   |
| `combine` | `draw`, `combine` | 3, the whole picture | none           | yes   |
| `trail`   | `draw`, `trail`   | strip of 24          | test           | yes   |

The pixel shader has the same name with `Pixel` behind it. Test is `less`.

Blend is **one** state for all: `one, one-minus-src-alpha`, for colour and for alpha. The colours are multiplied by alpha already. A layer that only brings light writes alpha 0. So `alpha` and `add` layers need no change of state. Draw into a target with floats if you have one, bloom after it.

### Buffers

| Buffer    | Bytes       | Where                           | Kind                                       |
| --------- | ----------- | ------------------------------- | ------------------------------------------ |
| `view`    | 160         | group 0, 0                      | constants, each picture                    |
| `layer`   | 816         | group 0, 1                      | constants, once                            |
| `records` | 64 x `room` | group 0, 2                      | read only. Only the new births are written |
| `poses`   | 32 x poses  | group 0, 3. One for all batches | read only, each picture                    |
| `living`  | 64 x `room` | group 1, 0                      | compute writes, vertex step reads          |
| `order`   | 4 x `room`  | group 1, 1                      | the same                                   |
| `args`    | 16          | group 1, 2, only in compute     | compute writes the count, then indirect    |
| `mesh`    | 24 a corner | vertex buffer. One for all      | place 3, normal 3, once                    |

Group 2, 0 is the depth of the scene, group 3, 0 the half-size picture.

`view` is 40 words: `matrix` (16, column by column), `eye` 3, `near`, `right` 3, `far`, `up` 3, `now` (i32), `sun` 3, `first`, `ahead` 3, `room`, `count`, `pixel`, `soft`, 0. You fill in the camera, `frame()` the rest. `sun` is the way **to** the sun.

`sort` puts 2048 pairs in order inside one group, with 16 KB of group memory. That is what every WebGPU device has, and D3D12, Vulkan and Metal chips have more.

## The core without the web

```bash
swift build -c release --package-path fx/swift --product Fx
```

This gives `libFx.a` (on Linux also link `-lm`) with [`fx.h`](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/fx/swift/fx.h). Or run `fx.wasm` in any WebAssembly runtime: it is the same code, and it asks the system for nothing but `random_get`, where 0 is a fine answer.

It gives the births, `fx_batch`, and the poses, `fx_poses`. `frame.ts` is what you port on top: 170 lines.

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
- The exact moment counts, **not** the picture it falls into. Between two pictures the emitter goes along a curve through its last three places `a, b, c`: with `t` from 0 at `b` to 1 at `c` and `bend = c - 2b + a`, it is at `b + (c - b) t + bend (t² - t) / 2`, with the speed `(c - b + bend (t - 0.5)) / dt`. The turn goes straight and is made 1 long again. A sword needs this: at 60 pictures a second a cut is over in six of them.
- `onDeathOf`: where the parent dies is known when it is born. So its children are written at once, with a birth in the future. Their seed is `hash(seed of the parent + (n + 1) * 104729)`, they start at its last place, and carry its last speed.
- Stop: no births after this moment. Those who live end by themselves.

### A birth record, 16 numbers

| 0-2   | 3          | 4-7           | 8-10                 | 11        | 12    | 13        | 14, 15 |
| ----- | ---------- | ------------- | -------------------- | --------- | ----- | --------- | ------ |
| place | birth, i32 | turn, x y z w | speed of the emitter | seed, u32 | scale | slot, u32 | 0      |

`slot` is the place in the list of poses. A layer with `space: "local"` takes its place and turn from there, all others from the record. A pose is 8 numbers: place 3, scale, turn 4.

### What you draw, 16 numbers

| 0-2   | 3    | 4-7                                | 8-10  | 11             | 12            | 13          | 14              | 15            |
| ----- | ---- | ---------------------------------- | ----- | -------------- | ------------- | ----------- | --------------- | ------------- |
| place | size | colour (linear, times glow), alpha | speed | angle, radians | share of life | its own lot | its record, u32 | life, seconds |

### A packed layer, 204 numbers

| At    | What                                                                             | At      | What                                                               |
| ----- | -------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------ |
| 0, 1  | life, least and most                                                             | 24-27   | wave: size, speed times 2 pi; floor; 1 if local                    |
| 2, 3  | speed                                                                            | 28-31   | first colour, alpha                                                |
| 4-7   | size, angle                                                                      | 32-35   | second colour, glow                                                |
| 8-11  | spin, drag, gravity                                                              | 36-39   | 1 if add; soft; stretch; face (camera, velocity, axis)             |
| 12-15 | wind, inherit                                                                    | 40-43   | look (soft, disc, ring, star, smoke, spark); long of a trail; 0, 0 |
| 16-19 | shape (point, sphere, cone, ring, box), radius, cosine of the cone, 1 if surface | 44-171  | colour and alpha over life, 32 steps                               |
| 20-23 | box, orbit                                                                       | 172-203 | size over life, 32 steps                                           |

Colours are linear, angles are radians. In the size row, the third and fourth number are the angle.

## The .fxpack file

Little endian. Everything is a word of 4 bytes, `f32` or `i32`. Names are UTF-8 in 32 bytes with a zero at the end.

```text
   header    8 words   "FXP1", effects, layers, cues,
                       the word where effects, layers, cues start, 0
   effect   12 words   name (8), duration, 1 if loop,
                       its first layer, how many layers
   layer   212 words   kind, count, rate, at, long,
                       the layer it waits for or -1,
                       the most alive in one play, 0,
                       then the 204 numbers of the packed layer
   cue      32 words   effect, on, at, until (-1: none), size, 0, 0, 0,
                       clip (8), node (8), slot (8)
```

| Number | kind   | on     |
| ------ | ------ | ------ |
| 0      | sprite | shot   |
| 1      | trail  | swing  |
| 2      | light  | land   |
| 3      | rock   | move   |
| 4      | shard  | always |
| 5      | box    | hit    |
| 6      |        | break  |

`room` of a batch is "the most alive in one play" times how many plays you allow. `long` in the file is final already: a loop has a very large number there.

## Cues

Each picture, after the animation, with the clip that plays and its clock:

```text
   cue has until?   start it when at <= time < until, move it with its node,
                    stop it when that ends, or the clip, or the node is gone
   cue has none?    start it when the clock passes `at`
   clock went back? the clip began again: count from its start
   on hit, break?   the game starts it, where the blow lands
```

`show.ts` has these 40 lines. A node that was shot off does not play.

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
