// Runs in the page of the test and of the pictures.
import { type Batch, INSTANCE, type Pose, Player, aimed } from "../core.ts";
import type { Vec3 } from "../format.ts";
import { Air } from "../extra/air.ts";
import { extra } from "../extra/core.ts";
import { withExtra } from "../extra/gpu.ts";
import { Sim } from "../extra/sim.ts";
import { SPOT, type Skin, type Skinned } from "../extra/skin.ts";
import { type Solid, nearest } from "../extra/solids.ts";
import { Queue, type Source } from "../frame.ts";
import { QUALITY, type Quality } from "../plan.ts";
import { onProcessor } from "../processor.ts";
import { GLSL, GlRenderer } from "../webgl.ts";
import { FxRenderer } from "../webgpu.ts";
import { WasmPlayer } from "../wasm.ts";
import { EFFECTS, Host, PLACE, camera } from "./host.ts";

let host: Host;
const canvas = document.querySelector("canvas")!;
/** A pose that moves, so births between two pictures are tested too. */
const moving = (p: Pose, t: number): Pose => ({
  ...p,
  ...aimed([p.pos[0] + Math.sin(t * 3) * 0.4, p.pos[1], p.pos[2] + t * 0.5], [Math.sin(t), 0.6, Math.cos(t)]),
  scale: 1.5,
});

Object.assign(window, {
  /** Where each effect plays: a test can put its own beside them. */
  PLACES: PLACE,
  /**
   * The graphics chip against core.ts: the widest gap in place, and in any number (as a share of it when it is over 1).
   * With `files` the births come from fx.wasm and an .fxpack file: the whole way that a finished game goes.
   */
  async exam({ moments, files }: { moments: number[]; files?: { wasm: string; pack: string } }) {
    host ??= await Host.create(canvas);
    const eye: Vec3 = [3, 2, 4],
      cam = camera(eye, [0, 1, 0], 1),
      out: { layer: string; particles: number; same: boolean; metres: number; gap: number; sorted: boolean }[] = [];
    const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    for (const [n, e] of EFFECTS.entries())
      for (const moment of moments) {
        const player = new Player(16, extra);
        const play = player.play(e, PLACE[e.name]!),
          chip = files && (await WasmPlayer.create(bytes(files.wasm), bytes(files.pack), 16)),
          twin = chip?.play(e, PLACE[e.name]!, 0);
        for (let t = 0; t < moment - 1e-9; t += 1 / 30) {
          play.pose = moving(PLACE[e.name]!, t);
          player.step(Math.min(1 / 30, moment - t));
          if (twin) twin.pose = play.pose;
          chip?.step(Math.min(1 / 30, moment - t));
        }
        const encoder = host.device.createCommandEncoder();
        const queue = chip ? new Queue(chip) : withExtra(player, new Queue(player));
        host.fx.prepare(encoder, queue, cam);
        host.device.queue.submit([encoder.finish()]);
        const first = EFFECTS.slice(0, n).reduce((s, x) => s + x.layers.length, 0);
        for (const b of player.batches) {
          if (b.layer.draw.as === "light" || b.layer.extra?.sim) continue; // those with a memory: sims()
          const at = chip ? first + b.index : b.index,
            got = await host.fx.read(queue, at),
            { data, count } = player.instances(b),
            id = (d: Float32Array, i: number) => new Uint32Array(d.buffer, d.byteOffset)[i * INSTANCE + 14]!,
            where = new Map(Array.from({ length: got.length / INSTANCE }, (_, i) => [id(got, i), i]));
          let gap = 0,
            metres = 0,
            same = got.length / INSTANCE === count;
          for (let i = 0; i < count; i++) {
            const j = where.get(id(data, i));
            if (j === undefined) same = false;
            else
              for (let k = 0; k < INSTANCE; k++) {
                const off = Math.abs(data[i * INSTANCE + k]! - got[j * INSTANCE + k]!);
                if (k < 3) metres = Math.max(metres, off);
                if (k !== 14) gap = Math.max(gap, off / Math.max(1, Math.abs(data[i * INSTANCE + k]!))); // big numbers have fewer places
              }
          }
          const order = await host.fx.order(queue, at),
            far = [...order].map((i) => [0, 1, 2].reduce((s, k) => s + (got[i * INSTANCE + k]! - eye[k]!) * cam.ahead[k]!, 0)),
            alpha = b.layer.draw.as === "sprite" && b.layer.draw.blend !== "add";
          out.push({ layer: `${e.name}/${b.layer.name}`, particles: count, same, metres, gap, sorted: !alpha || (new Set(order).size === count && far.every((d, i) => !i || d <= far[i - 1]! + 1e-4)) }); // prettier-ignore
        }
      }
    return out;
  },
  /**
   * What has a memory: the graphics chip against sim.ts, step by step, where there is only the floor. `off`: how far apart, for 95 of 100.
   * Then with walls that the game tells, the same way. How many are in the pillar: `inside` when they look at the depth, `told` when the game
   * told them, `through` when neither.
   */
  async sims(seconds: number) {
    host ??= await Host.create(canvas);
    const cam = camera([-0.75, 0.7, 2.4], [-0.75, 0.5, -1], 1),
      out: { layer: string; particles: number; same: boolean; off: number; inside: number; told: number; through: number }[] = [],
      walls: Solid[] = [
        { pos: [-0.75, 0.45, -1], half: [0.25, 0.45, 0.25] },
        { pos: [0.5, 0.3, 0.3], half: [0.4, 0.3, 0.1], turn: 0.6 },
      ];
    for (const e of EFFECTS) {
      const player = new Player(1, extra),
        chips = [[], [], walls].map((w) => withExtra(player, new Queue(player), () => w)),
        [chip, walled, told] = chips as [Source, Source, Source],
        sims = new Map<Batch, [Sim, Sim]>(),
        rows = new Map<Sim, { data: Float32Array; count: number }>();
      if (!e.layers.some((l) => l.extra?.sim)) continue;
      // Somebody runs through it: a ball of 0.6 m.
      const skin: Skin = {
        spots: new Float32Array(
          [...Array(64).keys()].flatMap((i) => [
            Math.cos(i * 2.4) * Math.sqrt(1 - ((i - 31.5) / 32) ** 2) * 0.3,
            ((i - 31.5) / 32) * 0.3,
            Math.sin(i * 2.4) * Math.sqrt(1 - ((i - 31.5) / 32) ** 2) * 0.3,
            ...Array(SPOT - 3).fill(0),
          ]),
        ),
        group: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -0.75 - 1 + player.now * 3, 0.3, 0, 1],
      };
      player.play(e, { ...PLACE[e.name]!, skin } as Skinned);
      const air = new Air();
      for (const b of player.batches) if (b.layer.extra?.sim) sims.set(b, [new Sim(b), new Sim(b)]);
      player.step(0);
      host.use(player);
      host.draw(cam); // the depth of the pillar
      for (let t = 0; t < seconds; t += 1 / 60) {
        player.step(1 / 60);
        const balls = air.step(player);
        for (const [b, [bare, held]] of sims) {
          rows.set(bare, bare.step(player, { balls }));
          rows.set(held, held.step(player, { balls, boxes: nearest(walls, b.records.subarray(0, 3) as unknown as Vec3) }));
        }
        const encoder = host.device.createCommandEncoder();
        host.fx.prepare(encoder, chip, cam);
        host.fx.prepare(encoder, told, cam);
        host.fx.prepare(encoder, walled, cam, QUALITY.high, undefined, host.depth.createView());
        host.device.queue.submit([encoder.finish()]);
      }
      for (const [b, pair] of sims) {
        const [got, held, kept] = [await host.fx.read(chip, b.index), await host.fx.read(walled, b.index), await host.fx.read(told, b.index)],
          name = (d: Float32Array, i: number) => `${new Uint32Array(d.buffer, d.byteOffset)[i * INSTANCE + 14]} ${d[i * INSTANCE + 13]!.toFixed(6)}`,
          gaps = pair.map((s, n) => {
            const { data, count } = rows.get(s)!,
              chip = n ? kept : got,
              where = new Map(Array.from({ length: chip.length / INSTANCE }, (_, i) => [name(chip, i), i]));
            if (chip.length / INSTANCE !== count) return [Infinity];
            return Array.from({ length: count }, (_, i) => {
              const j = where.get(name(data, i));
              return j === undefined ? Infinity : Math.hypot(...[0, 1, 2].map((k) => data[i * INSTANCE + k]! - chip[j * INSTANCE + k]!));
            }).sort((x, y) => x - y);
          }),
          { count } = rows.get(pair[0])!,
          inside = (d: Float32Array, back = -1) =>
            Array.from({ length: d.length / INSTANCE }, (_, i) => d.subarray(i * INSTANCE, i * INSTANCE + 3)).filter(
              ([x, y, z]) => Math.abs(x! + 0.75) < 0.24 && y! < 0.89 && z! < -0.76 && z! > back, // -1: only the half that the camera sees
            ).length;
        out.push({ layer: `${e.name}/${b.layer.name}`, particles: count, same: gaps.every((g) => g.every((far) => far < Infinity)), off: Math.max(...gaps.map((g) => g[Math.floor(g.length * 0.95)] ?? 0)), inside: inside(held), told: inside(kept, -1.24), through: inside(got, -1.24) }); // prettier-ignore
      }
    }
    return out;
  },
  /**
   * The same light from both renderers? WebGPU with its compute shaders against WebGL2 with the processor, each effect at each moment, into a
   * picture of floats. `off`: the share of pixels that differ by more than 0.02, and a tenth of their brightness.
   */
  async twins(moments: number[]) {
    host ??= await Host.create(canvas);
    const { device } = host,
      N = 128,
      cam = camera([2.2, 1.6, 3], [0, 0.7, 0], 1),
      quality: Quality = { ...QUALITY.low, sort: true, share: 1 },
      fx = new FxRenderer(device, "rgba16float", "depth32float"),
      make = (format: GPUTextureFormat, usage: number) =>
        device.createTexture({ size: [N, N], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | usage }),
      [color, depth] = [make("rgba16float", GPUTextureUsage.COPY_SRC), make("depth32float", 0)],
      gl = Object.assign(document.createElement("canvas"), { width: N, height: N }).getContext("webgl2")!,
      old = new GlRenderer(gl, { code: { ...GLSL, finish: "vec3 finish(vec3 light) { return light; }\n" } });
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("no float pictures in WebGL here");
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    for (const [to, format] of [
      [gl.COLOR_ATTACHMENT0, gl.RGBA16F],
      [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT32F],
    ] as const) {
      // prettier-ignore
      const b = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorage(gl.RENDERBUFFER, format, N, N);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, to, gl.RENDERBUFFER, b);
    }
    gl.viewport(0, 0, N, N);
    const half = (h: number) => {
        const e = (h >> 10) & 31,
          m = (h & 1023) / 1024;
        return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m) : 2 ** -14 * m);
      },
      out: { name: string; lit: number; off: number; faults: number }[] = [];
    for (const e of EFFECTS)
      for (const moment of moments) {
        const player = new Player(4),
          play = player.play(e, PLACE[e.name]!, 3);
        for (let t = 0; t < moment - 1e-9; t += 1 / 30) {
          play.pose = moving(PLACE[e.name]!, t);
          player.step(Math.min(1 / 30, moment - t));
        }
        const chip = new Queue(player),
          here = onProcessor(player, new Queue(player)),
          encoder = device.createCommandEncoder(),
          to = device.createBuffer({ size: N * N * 8, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        fx.prepare(encoder, chip, cam, quality);
        const pass = encoder.beginRenderPass({
          colorAttachments: [{ view: color.createView(), loadOp: "clear", storeOp: "store", clearValue: [0.1, 0.1, 0.1, 1] }],
          depthStencilAttachment: { view: depth.createView(), depthLoadOp: "clear", depthStoreOp: "discard", depthClearValue: 1 },
        });
        fx.draw(pass, chip, "opaque");
        fx.draw(pass, chip, "transparent");
        pass.end();
        encoder.copyTextureToBuffer({ texture: color }, { buffer: to, bytesPerRow: N * 8 }, [N, N]);
        device.queue.submit([encoder.finish()]);
        await to.mapAsync(GPUMapMode.READ);
        const a = new Uint16Array(to.getMappedRange());

        gl.clearColor(0.1, 0.1, 0.1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        old.prepare(here, cam, quality);
        old.draw(here, "opaque");
        old.draw(here, "transparent");
        const b = new Float32Array(N * N * 4);
        gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, b);
        let [lit, off] = [0, 0];
        for (let i = 0; i < N * N; i++) {
          const flip = (N - 1 - Math.floor(i / N)) * N + (i % N), // WebGL counts from below
            [x, y] = [0, 1, 2].map((c) => [half(a[i * 4 + c]!), b[flip * 4 + c]!]).reduce((p, q) => (Math.abs(q[0]! - q[1]!) > Math.abs(p[0]! - p[1]!) ? q : p)) as [number, number]; // prettier-ignore
          if (Math.abs(half(a[i * 4]!) - 0.1) + Math.abs(half(a[i * 4 + 2]!) - 0.1) > 0.01) lit++;
          if (Math.abs(x - y) > 0.02 + 0.1 * Math.max(x, y)) off++;
        }
        to.destroy();
        out.push({ name: `${e.name} ${moment}`, lit, off, faults: gl.getError() });
      }
    return out;
  },
  /** One moment of one effect. */
  async show(
    name: string,
    moment: number,
    eye: Vec3,
    target: Vec3,
    follow = false,
    level: keyof typeof QUALITY = "high",
    processor = false,
    change: Partial<Quality> = {},
  ) {
    host ??= await Host.create(canvas);
    const e = EFFECTS.find((f) => f.name === name)!,
      player = new Player(4, extra);
    const quality = { ...QUALITY[level], ...change };
    player.share = quality.share;
    host.processor = processor;
    host.use(player);
    const play = player.play(e, PLACE[name]!, 3);
    for (let t = 0; t < moment - 1e-9; t += 1 / 60) {
      if (follow) play.pose = { ...PLACE[name]!, pos: [PLACE[name]!.pos[0] - 1.4 + t * 1.4, PLACE[name]!.pos[1], 0] };
      player.step(Math.min(1 / 60, moment - t));
    }
    host.draw(camera(eye, target, canvas.width / canvas.height), quality);
    await host.device.queue.onSubmittedWorkDone();
    return player.batches.reduce((n, b) => n + player.instances(b).count, 0);
  },
  /** A fight: `n` big effects at once. Milliseconds of each pass on the graphics chip, the middle of `pictures`. */
  async bench(quality: Quality, n: number, pictures: number, eye: Vec3 = [0, 1.6, 4.6]) {
    host ??= await Host.create(canvas);
    const player = new Player(n),
      big = ["explosion", "ink", "muzzle", "clang"].map((name) => EFFECTS.find((e) => e.name === name)!);
    player.share = quality.share;
    host.use(player);
    for (let i = 0; i < n; i++)
      player.play(big[i % big.length]!, { ...PLACE[big[i % big.length]!.name]!, pos: [((i * 0.618) % 1) * 4 - 2, 0.5, -((i * 0.381) % 1) * 3] }, i);
    for (let t = 0; t < 0.25; t += 1 / 60) player.step(1 / 60);
    const all: Record<string, number>[] = [];
    for (let i = 0; i < pictures + 3; i++) {
      host.draw(camera(eye, [0, 0.8, 0], canvas.width / canvas.height), quality);
      await host.device.queue.onSubmittedWorkDone();
      const t = await host.times();
      if (t && i > 2) all.push(t);
    }
    const middle = (k: string) => all.map((t) => t[k]!).sort((a, b) => a - b)[all.length >> 1]!;
    return { passes: host.passes, ms: all[0] && Object.fromEntries(Object.keys(all[0]).map((k) => [k, middle(k)])), particles: player.batches.reduce((s, b) => s + player.instances(b).count, 0) }; // prettier-ignore
  },
});
