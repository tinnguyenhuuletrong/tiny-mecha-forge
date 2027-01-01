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
                             [bend]  an experiment: hot air, shocks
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

|                   | Godot 4 (Forward+)                                                 | Unity HDRP                               | Unity URP                                  | Unreal 5                                                                                                        | We                         |
| ----------------- | ------------------------------------------------------------------ | ---------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Particles move    | before all views                                                   | at the start                             | at the start                               | before the views; after opaque if they read the depth                                                           | `simulate`, `sort` first   |
| Depth first       | yes, before shadows                                                | yes, before shadows                      | if needed, after shadows                   | yes. Can be off, or only large things                                                                           | no: our scenes are simple  |
| Shadows           | before opaque                                                      | before opaque                            | before opaque                              | after the base pass, together with the light                                                                    | `shadow`                   |
| Solid things      | opaque, then sky                                                   | light, forward opaque, then sky          | opaque, then sky                           | base pass, light, then fog                                                                                      | `opaque`, `decal`, `sky`   |
| Copy of the depth | only if a material reads it                                        | always (a pyramid)                       | only if somebody asks                      | -                                                                                                               | no copy: the pass is split |
| Transparent       | after the sky                                                      | after the sky                            | after the sky                              | after the fog, into a picture of its own. A material says: before or after depth of field, or after motion blur | `transparent`              |
| Smoke at low size | -                                                                  | its own step, then laid over             | -                                          | yes, but all transparent things or none                                                                         | `half`, only smoke         |
| After that        | depth of field, glow, tone                                         | depth of field, motion blur, bloom, tone | the same idea                              | lays the transparent picture over, then bloom, depth of field, motion blur, tone                                | `bloom`, `final`           |
| On a phone        | opaque, sky and transparent in one pass, if nobody reads the depth | not for phones                           | passes are joined by the render graph      | another renderer                                                                                                | `plan` joins them          |
| Own steps         | five places for "compositor effects"                               | seven "injection points"                 | `RenderPassEvent`, a number for each place | -                                                                                                               | a job for each step        |

All of them agree on the backbone: **particles, shadows, solid, sky, transparent, light effects of the lens, tone, UI**. They differ in when the first depth is drawn, and in what they skip. Unreal draws the shadows after the solid things, because it adds the light later.

What we took from each:

- **Godot**: join the passes when nobody reads the depth or the screen. Its phone renderer tests just that, and we do too.
- **Unity**: the names of the steps, and places where a game puts its own work. HDRP: smoke at low size is a step of its own.
- **Unreal**: a lower quality has fewer particles ("spawn count scale"). Its "effect types" go further, and we want that next: the more of the budget is used, the nearer an effect must be to play at all.

One thing is different here. HDRP lays its small smoke **over** the other transparent things. We lay it **under** them, because sparks belong in front of smoke. But then a shock wave also lies in front of smoke that is nearer.

:::note

Godot and Unity are read from their source code. Unreal is read from Epic's documentation, and Epic calls its own list "fairly simplified". Two cells come from others: when particles move (a reading of Niagara's code), and smoke at low size (an answer of an Epic engineer, June 2025, who also says that they want to do both sizes at once, as we do).

:::

## What you can leave out

![The same twelve explosions in high, medium and low quality](../assets/quality.jpg)

| Switch   | What you lose                                                  | What it saves                                                 |
| -------- | -------------------------------------------------------------- | ------------------------------------------------------------- |
| `half`   | sharp edges of smoke. It is a gain, not a loss: turn it **on** | three of four pixels of all smoke                             |
| `share`  | particles, in layers with more than 8. The rest are the same   | about as much as you take away                                |
| `bloom`  | the shine round bright things                                  | a pass                                                        |
| `bend`   | hot air and shocks, an [experiment](effect-experiments.md)     | a pass at half the size, and on a phone a copy of the depth   |
| `sort`   | smoke lies in the wrong order now and then                     | a compute step                                                |
| `soft`   | a hard line where smoke cuts the ground                        | nothing on a computer. On a phone a lot, if `half` is off too |
| `lights` | the light of an explosion on the armour                        | work in the shader of your scene                              |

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

### On a phone

A phone draws in small tiles, in memory on the chip. That is fast. What costs is to copy the picture out at the end of a pass and in again for the next one. A sample of Khronos measures it, at 2220 x 1080 and about 60 pictures in a second: one copy of one picture is about **600 MB in a second**, and the arithmetic says the same: width x height x bytes x pictures in a second.

So we can count it for our passes. `traffic()` in `fx/plan.ts` does, in bytes for each pixel:

| Quality                    | Passes with colour               | Copied | 1280 x 720, 60 pictures |
| -------------------------- | -------------------------------- | -----: | ----------------------: |
| low                        | one, final                       |     12 |                0.7 GB/s |
| low with `soft`            | opaque, transparent, final       |     36 |                2.0 GB/s |
| low with `soft` and `half` | opaque, half, transparent, final |     38 |                2.1 GB/s |

- **The split is what costs.** Smoke that reads the depth makes two passes out of one: 24 bytes more.
- **After the split, `half` is almost free**: 2 bytes. So on a phone take both, or none.
- That is why `low` has none, and Godot does the same: one pass, if nobody reads the depth.

:::caution Not known yet

This is arithmetic, not a measurement of our effects. If a fight fills the screen with smoke, `soft` and `half` together may still win. `fx/demo/live.ts` plays a fight and tells the time of each pass: put it in a page and open that on a phone.

:::

## Sources

- Godot: [`render_forward_clustered.cpp`](https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_rd/forward_clustered/render_forward_clustered.cpp), [`render_forward_mobile.cpp`](https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_rd/forward_mobile/render_forward_mobile.cpp), [`particles_storage.cpp`](https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_rd/storage_rd/particles_storage.cpp)
- Unity: [HDRP execution order](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.high-definition/Documentation~/rendering-execution-order.md), [HDRP injection points](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.high-definition/Documentation~/Custom-Pass-Injection-Points.md), [URP `ScriptableRenderPass.cs`](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Runtime/Passes/ScriptableRenderPass.cs), [URP render graph](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Runtime/UniversalRendererRenderGraph.cs)
- Unreal: [the order of a frame](https://dev.epicgames.com/documentation/en-us/unreal-engine/graphics-programming-overview-for-unreal-engine), [fog, then transparent, then the rest](https://dev.epicgames.com/documentation/en-us/unreal-engine/introduction-to-rendering-in-unreal-engine-for-unity-developers), [where transparent things go](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/EMaterialTranslucencyPass), [budgets for effects](https://dev.epicgames.com/documentation/en-us/unreal-engine/performance-budgeting-using-effect-types-in-niagara-for-unreal-engine), [spawn count scale](https://forums.unrealengine.com/t/niagara-scalability-effect-types/264959), [the size of transparent things](https://forums.unrealengine.com/t/both-half-res-and-full-res-transparency-passes/2602462), [when Niagara runs](https://papalqi.cn/niagara/) (in Chinese)
- Phones: Khronos, [render passes](https://github.com/KhronosGroup/Vulkan-Samples/blob/main/samples/performance/render_passes/README.adoc) and [subpasses](https://github.com/KhronosGroup/Vulkan-Samples/blob/main/samples/performance/subpasses/README.adoc). Microsoft says the same for [D3D12](https://learn.microsoft.com/en-us/windows/win32/direct3d12/direct3d-12-render-passes)
