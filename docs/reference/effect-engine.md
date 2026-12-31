---
title: Effects in your engine
description: The spec for whoever writes a player. The files byte by byte, the rules, the shaders, and the exam that proves a port.
---

You want the [effects](effect.md) of a robot in your game. There are three ways. Take the first one that fits.

```text
   tako.fxb
      |
      |   A. our core + our shaders         web with WebGPU: all is there
      |      fx/fx.wasm  fx/webgpu.ts
      |
      |   B. our core + your renderer       D3D12, Vulkan, Metal: translate
      |      libFx.a, fx.h                  2 shader files, bind 7 buffers
      |
      |   C. your own core                  any language: port 2 functions
      '      port core.ts                   and pass the exam
```

Everything is in the folder `fx/`. It does not need the rest of the forge: copy it.

| File                                       | What it is                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `core.ts`                                  | **the reference**: births, movement, look. No graphics. 400 lines       |
| `bin.ts`                                   | writes the `.fxb` file                                                  |
| `swift/`, `swift/fx.h`, `fx.wasm`          | the same core in Swift with C functions: WebAssembly (38 KB) and native |
| `motion.wgsl`, `compute.wgsl`, `draw.wgsl` | the shaders. `motion.wgsl` has the same lines as `core.ts`              |
| `webgpu.ts`                                | the renderer for the web                                                |
| `show.ts`                                  | plays the cues beside an animation                                      |
| `demo/`                                    | the smallest scene round it, and the exam                               |
| `../viewer/particles.ts`                   | way C without compute shaders, in three.js with WebGL                   |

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

## Way A: the web

```ts
const file = new Uint8Array(await (await fetch("tako.fxb")).arrayBuffer()),
  wasm = await (await fetch("fx.wasm")).arrayBuffer(),
  player = await WasmPlayer.create(wasm, file),
  show = new Show(readNames(file), player, (name) => poseOf(robot.getObjectByName(name))),
  fx = new FxRenderer(device, "rgba16float", "depth24plus");

// each picture, after the animation:
show.step(dt, "shoot", action.time);
fx.prepare(encoder, player, camera); // before your passes
fx.solids(opaquePass, player); // inside the pass of all solid things
fx.blended(laterPass, player, depthView); // in a pass that may read the depth and does not write it
for (const lamp of player.lamps()) yourLights.add(lamp);
```

`fx/demo/host.ts` is a complete one. With recipes at hand (an editor, a tool) use `Player` of `core.ts` in place of `WasmPlayer`: the renderer takes both.

## Way B: our core, your renderer

```bash
swift build -c release --package-path fx/swift --product Fx
```

Link `libFx.a` (on Linux also `-lm`) and use [`fx.h`](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/fx/swift/fx.h). Or run `fx.wasm` in any WebAssembly runtime: it is the same code, and it asks the system for nothing but `random_get`, where 0 is a fine answer.

```c
void *room = fx_room(size);          // copy tako.fxb there
int batches = fx_load(room, size, 24);

int play = fx_play(effect, -1, x, y, z, qx, qy, qz, qw, 1);
fx_move(play, ...);                  // each picture, if it moves
fx_step(dt);
for (int i = 0; i < batches; i++) {
    const fx_batch_t *b = fx_batch(i);   // draw it: see below
}
```

One **batch** is one layer of one effect, for all plays of it. Ten robots that shoot are one draw call for each layer.

### Buffers

| Binding    | Bytes       | From                        | Kind                     | When                                       |
| ---------- | ----------- | --------------------------- | ------------------------ | ------------------------------------------ |
| group 0, 0 | 160         | the camera, `View` below    | constants                | each picture                               |
| group 0, 1 | 816         | `b->layer`, as it is        | constants                | once                                       |
| group 0, 2 | 64 x `room` | `b->records`                | read only                | only the new ones: from the last `head` on |
| group 0, 3 | 32 x poses  | `fx_poses()`                | read only                | each picture                               |
| group 1, 0 | 64 x `room` | `living`                    | compute writes           | never leaves the chip                      |
| group 1, 1 | 4 x `room`  | `order`                     | compute writes           | never leaves the chip                      |
| group 1, 2 | 16          | `draw`: `vertices, 0, 0, 0` | compute writes, indirect | each picture                               |

The ring turns: record `n` is at `n % room`, so new ones can lie in two pieces.

`View` is 40 words: `matrix` (16, column by column), `eye` 3, `near`, `right` 3, `far`, `up` 3, **`now`** (`fx_ticks()`, i32), `sun` 3, **`first`** (`tail % room`), `ahead` 3, **`room`**, **`count`** (`head - tail`), and 3 empty. `sun` is the way **to** the sun.

### Each picture

```text
   for each batch with head > tail, kind not "light":
      write View, new records, draw = {vertices, 0, 0, 0}
      dispatch live   (count + 63) / 64 groups
      barrier: living, order, draw
      dispatch sort   1 group              only sprite with add = 0
   barrier: compute write --> vertex read, indirect read
   opaque pass:   kind rock, shard, box    solid       depth write on
   later pass:    kind sprite, trail       in the order of the batches
```

|        | vertices                                        | primitives               | shader                  |
| ------ | ----------------------------------------------- | ------------------------ | ----------------------- |
| sprite | 4                                               | triangle strip           | `sprite`, `spritePixel` |
| trail  | 24                                              | triangle strip           | `trail`, `trailPixel`   |
| solid  | those of the mesh (24 bytes: place 3, normal 3) | triangle list, cull back | `solid`, `solidPixel`   |

Blend is **one** state for all: `one, one-minus-src-alpha`, for colour and for alpha. The colours are multiplied by alpha already. A layer that only brings light writes alpha 0. So `alpha` and `add` layers need no change of state. Depth test `less`, no depth write. Draw into a target with floats if you have one, bloom after it.

`sort` puts 2048 pairs in order inside one group, with 16 KB of group memory. That is what every WebGPU device has, and D3D12, Vulkan and Metal chips have more.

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

## Way C: your own core

Port in this order. Each step has something to compare.

1. **`hash` and `lot`.** Whole numbers of 32 bits that wrap. `hash(1)` is 2831084092.
2. **`motion` and `look`**: one page. Compare with `core.ts`, or with `motion.wgsl` if your language looks more like that.
3. **`Player`**: births. The rules are below.
4. **Read the `.fxb`**, or the JSON and `pack`.
5. **Draw.** With compute: way B. Without: call `look` for each record, write the 16 numbers to one buffer, and draw with instances. `viewer/particles.ts` does just that.

### Time and chance

Time is a whole number: 65536 in a second, i32, and it may wrap. Age is `(now - birth) / 65536` after a subtraction that wraps. A clock in floats gets coarse after an hour of play.

`lot(seed, n) = (hash(seed + n * 0x9E3779B9) >> 8) / 16777216`. Which `n` is for what:

| n    | For         | n          | For                                                 |
| ---- | ----------- | ---------- | --------------------------------------------------- |
| 0    | life        | 5          | mix of the two colours                              |
| 1    | speed       | 6, 7, 8    | place and way of birth                              |
| 2    | size        | 11, 12, 13 | sway: x, y, z                                       |
| 3, 4 | angle, spin | 14         | the picture: which bumps, how many points of a star |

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

## The .fxb file

Little endian. Everything is a word of 4 bytes, `f32` or `i32`. Names are UTF-8 in 32 bytes with a zero at the end.

```text
   header    8 words   "FXB1", effects, layers, cues,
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
