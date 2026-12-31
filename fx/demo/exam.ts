// Runs in the page of the test and of the pictures.
import { INSTANCE, type Pose, Player, aimed } from "../core.ts";
import type { Vec3 } from "../format.ts";
import { WasmPlayer } from "../wasm.ts";
import { EFFECTS, Host, PLACE, camera } from "./host.ts";

let host: Host;
const canvas = document.querySelector("canvas")!;
/** A pose that moves, so births between two pictures are tested too. */
const moving = (p: Pose, t: number): Pose => ({
  ...aimed([p.pos[0] + Math.sin(t * 3) * 0.4, p.pos[1], p.pos[2] + t * 0.5], [Math.sin(t), 0.6, Math.cos(t)]),
  scale: 1.5,
});

Object.assign(window, {
  /**
   * The graphics chip against core.ts: the widest gap in place, and in any number (as a share of it when it is over 1).
   * With `files` the births come from fx.wasm and an .fxb file: the whole way that a finished game goes.
   */
  async exam({ moments, files }: { moments: number[]; files?: { wasm: string; fxb: string } }) {
    host ??= await Host.create(canvas);
    const eye: Vec3 = [3, 2, 4],
      cam = camera(eye, [0, 1, 0], 1),
      out: { layer: string; particles: number; same: boolean; metres: number; gap: number; sorted: boolean }[] = [];
    const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    for (const [n, e] of EFFECTS.entries())
      for (const moment of moments) {
        const player = new Player();
        const play = player.play(e, PLACE[e.name]!),
          chip = files && (await WasmPlayer.create(bytes(files.wasm), bytes(files.fxb), 16)),
          twin = chip?.play(e, PLACE[e.name]!, 0);
        for (let t = 0; t < moment - 1e-9; t += 1 / 30) {
          play.pose = moving(PLACE[e.name]!, t);
          player.step(Math.min(1 / 30, moment - t));
          if (twin) twin.pose = play.pose;
          chip?.step(Math.min(1 / 30, moment - t));
        }
        const encoder = host.device.createCommandEncoder();
        host.fx.prepare(encoder, chip ?? player, cam);
        host.device.queue.submit([encoder.finish()]);
        const first = EFFECTS.slice(0, n).reduce((s, x) => s + x.layers.length, 0);
        for (const b of player.batches) {
          if (b.layer.draw.as === "light") continue;
          const drawn = chip ? chip.batches[first + b.index]! : b,
            got = await host.fx.read(drawn),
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
          const order = await host.fx.order(drawn),
            far = [...order].map((i) => [0, 1, 2].reduce((s, k) => s + (got[i * INSTANCE + k]! - eye[k]!) * cam.ahead[k]!, 0)),
            alpha = b.layer.draw.as === "sprite" && b.layer.draw.blend !== "add";
          out.push({ layer: `${e.name}/${b.layer.name}`, particles: count, same, metres, gap, sorted: !alpha || (new Set(order).size === count && far.every((d, i) => !i || d <= far[i - 1]! + 1e-4)) }); // prettier-ignore
        }
      }
    return out;
  },
  /** One moment of one effect. */
  async show(name: string, moment: number, eye: Vec3, target: Vec3, follow = false) {
    host ??= await Host.create(canvas);
    const e = EFFECTS.find((f) => f.name === name)!,
      player = new Player(4);
    Object.assign(host, { player });
    const play = player.play(e, PLACE[name]!, 3);
    for (let t = 0; t < moment - 1e-9; t += 1 / 60) {
      if (follow) play.pose = { ...PLACE[name]!, pos: [PLACE[name]!.pos[0] - 1.4 + t * 1.4, PLACE[name]!.pos[1], 0] };
      player.step(Math.min(1 / 60, moment - t));
    }
    host.draw(camera(eye, target, canvas.width / canvas.height));
    await host.device.queue.onSubmittedWorkDone();
    return player.batches.reduce((n, b) => n + player.instances(b).count, 0);
  },
});
