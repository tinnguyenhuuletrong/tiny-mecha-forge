---
title: The order of a picture
description: How Godot, Unity and Unreal order one frame, what we took, what each step costs, and what you can leave out.
---

A frame is a list of steps. This page says which ones, in which order, and why. The code is one small file without any graphics: [`fx/plan.ts`](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/blob/main/fx/plan.ts).

```text
   compute        depth      into the scene (HDR)           to the screen
   .--------.   .--------.   .----------------------.   .------------------.
   simulate      shadow      opaque                     bloom
   sort                      decal                      final   tone, colour
                             sky                        ui
                             [half]  smoke, 1/4 pixels
                             transparent
```

`plan(used, quality)` gives the passes for this picture. It has three rules:

1. **Nobody uses a step? It is not there.** No shadows, no shadow pass.
2. **Two neighbours draw into the same picture? One pass.** On a phone each new pass copies the whole picture out of the chip and back in.
3. **Nobody reads the depth later? It is thrown away**, for the same reason.

```text
   quality "medium"                      quality "low"

   simulate + sort                       simulate
   opaque + decal + sky  keep the depth  opaque + decal + sky + transparent
   half                  reads it        final + ui
   transparent           reads it
   bloom
   final + ui
```

## What the engines do

|                   | Godot 4 (Forward+)                                                 | Unity HDRP                               | Unity URP                                  | Unreal 5                                           | We                         |
| ----------------- | ------------------------------------------------------------------ | ---------------------------------------- | ------------------------------------------ | -------------------------------------------------- | -------------------------- |
| Particles move    | before all views                                                   | at the start                             | at the start                               | at the start; after opaque if they read the depth  | `simulate`, `sort` first   |
| Depth first       | yes, before shadows                                                | yes, before shadows                      | if needed, after shadows                   | yes                                                | no: our scenes are simple  |
| Shadows           | before opaque                                                      | before opaque                            | before opaque                              | before the base pass                               | `shadow`                   |
| Solid things      | opaque, then sky                                                   | light, forward opaque, then sky          | opaque, then sky                           | base pass, then light                              | `opaque`, `decal`, `sky`   |
| Copy of the depth | only if a material reads it                                        | always (a pyramid)                       | only if somebody asks                      | -                                                  | no copy: the pass is split |
| Transparent       | after the sky                                                      | after the sky                            | after the sky                              | before or after the blur of depth, or after motion | `transparent`              |
| Smoke at low size | -                                                                  | its own step, then laid over             | -                                          | all transparent things at n %                      | `half`, only smoke         |
| After that        | depth of field, glow, tone                                         | depth of field, motion blur, bloom, tone | the same idea                              | the same idea                                      | `bloom`, `final`           |
| On a phone        | opaque, sky and transparent in one pass, if nobody reads the depth | not for phones                           | passes are joined by the render graph      | another renderer                                   | `plan` joins them          |
| Own steps         | five places for "compositor effects"                               | seven "injection points"                 | `RenderPassEvent`, a number for each place | -                                                  | a job for each step        |

All of them agree on the backbone: **particles, shadows, solid, sky, transparent, light effects of the lens, tone, UI**. They differ in when the first depth is drawn, and in what they skip.

What we took from each:

- **Godot**: join the passes when nobody reads the depth or the screen. Its phone renderer tests just that, and we do too.
- **Unity**: the names of the steps, and places where a game puts its own work. HDRP: smoke at low size is a step of its own.
- **Unreal**: a lower quality has fewer particles ("spawn count scale"), and a limit for how many effects there are.

One thing is different here. HDRP lays its small smoke **over** the other transparent things. We lay it **under** them, because sparks belong in front of smoke. But then a shock wave also lies in front of smoke that is nearer.

:::note

Godot and Unity are read from their source code. Unreal's is closed to us and we could not open Epic's pages from here, only extracts of them in a search. So take its column as "about right".

:::

## What you can leave out

![The same twelve explosions in high, medium and low quality](../assets/quality.jpg)

| Switch   | What you lose                                                  | What it saves                                              |
| -------- | -------------------------------------------------------------- | ---------------------------------------------------------- |
| `half`   | sharp edges of smoke. It is a gain, not a loss: turn it **on** | three of four pixels of all smoke                          |
| `share`  | particles, in layers with more than 8. The rest are the same   | about as much as you take away                             |
| `bloom`  | the shine round bright things                                  | a pass                                                     |
| `sort`   | smoke lies in the wrong order now and then                     | a compute step                                             |
| `soft`   | a hard line where smoke cuts the ground                        | nothing on a computer. On a phone a pass, if `half` is off |
| `lights` | the light of an explosion on the armour                        | work in the shader of your scene                           |

A lower quality never changes what is left: it is a part of the same particles. So a replay looks alike on a phone and on a computer.

### Measured

Twelve large effects at once, 1280 x 720. **This is a computer without a graphics chip**, which draws with the processor. So look at how the numbers compare, not at the milliseconds.

| Quality           | simulate + sort | opaque | half |      transparent | bloom | final | all |
| ----------------- | --------------: | -----: | ---: | ---------------: | ----: | ----: | --: |
| high              |              13 |     33 |      |              214 |    31 |    14 | 305 |
| high, `half` on   |              13 |     33 |   44 |               89 |    31 |    14 | 224 |
| high, `share` 0.5 |              13 |     32 |      |              114 |    30 |    14 | 203 |
| medium            |              13 |     32 |   34 |               71 |    31 |    14 | 194 |
| low               |               2 |        |      | 138, with opaque |       |    14 | 154 |

What it told us:

- **Pixels of smoke are the cost, not the number of particles.** To move and sort 500 of them is 4% of the picture.
- `half` saves 38% of the smoke, and you hardly see it.
- Our own demo was the slowest thing: it blurred the bloom at full size, 458 ms. In the small picture it is 31.

Measure on your own machine: `host.times()` in `fx/demo/host.ts` gives the time of each pass.

:::caution Not known yet

Nobody has measured this on a phone. There, one pass more can cost more than `half` saves. That is why `low` has `half` off: a guess, from how Godot does it.

:::

## Sources

- Godot: [`render_forward_clustered.cpp`](https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_rd/forward_clustered/render_forward_clustered.cpp), [`render_forward_mobile.cpp`](https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_rd/forward_mobile/render_forward_mobile.cpp), [`particles_storage.cpp`](https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_rd/storage_rd/particles_storage.cpp)
- Unity: [HDRP execution order](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.high-definition/Documentation~/rendering-execution-order.md), [HDRP injection points](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.high-definition/Documentation~/Custom-Pass-Injection-Points.md), [URP `ScriptableRenderPass.cs`](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Runtime/Passes/ScriptableRenderPass.cs), [URP render graph](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Runtime/UniversalRendererRenderGraph.cs)
- Unreal, in extracts: [the passes](https://unrealartoptimization.github.io/book/profiling/passes), [when Niagara runs](https://papalqi.cn/niagara/), [where transparent things go](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/EMaterialTranslucencyPass), [their size](https://forums.unrealengine.com/t/both-half-res-and-full-res-transparency-passes/2602462), [effect types](https://forums.unrealengine.com/t/niagara-scalability-effect-types/264959)
