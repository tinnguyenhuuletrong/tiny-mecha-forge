// The effects, live in a page: pick one, switch steps off, and see what each pass costs on this very machine.
import { Player } from "../core.ts";
import type { Vec3 } from "../format.ts";
import { type Pass, QUALITY, type Quality, traffic } from "../plan.ts";
import { OldHost } from "./old.ts";
import { EFFECTS, Host, PLACE, camera } from "./host.ts";

/** What is told twice a second. `ms` is null where the browser has no clock for the graphics chip. */
export interface Told {
  passes: Pass[];
  ms: Record<string, number> | null;
  /** Milliseconds on the processor for the list of commands, and in it all particles if `processor` is on. */
  work: number;
  particles: number;
  /** Pictures a second. */
  fps: number;
  /** Bytes for each pixel that a phone copies: plan.ts. */
  traffic: number;
}
const FIGHT = ["explosion", "ink", "muzzle", "clang"],
  MANY = 12;

/** `old`: as on a phone without WebGPU. If this is one, it goes that way by itself. Fails if there is no WebGL2 either. */
async function live(canvas: HTMLCanvasElement, say: (t: Told) => void, old = false) {
  const host = old ? OldHost.create(canvas) : await Host.create(canvas).catch(() => OldHost.create(canvas)),
    state = {
      effect: "fight",
      quality: { ...QUALITY.high } as Quality,
      playing: true,
      orbit: true,
      toon: false,
      processor: false,
      old: host instanceof OldHost,
      stop: () => void (gone = true),
    },
    mean: Record<string, number> = {};
  let player = new Player(MANY),
    wait = 0,
    shot = 0,
    turn = 0,
    last = 0,
    frames = 0,
    work = 0,
    since = 0,
    seen = true,
    gone = false,
    looped: { stop(): void } | undefined;
  const start = () => {
    player = new Player(MANY);
    host.use(player);
    wait = 0;
    looped = undefined;
  };
  start();
  new IntersectionObserver(([e]) => (seen = e!.isIntersecting)).observe(canvas);
  const births = (dt: number) => {
    wait -= dt;
    if (wait > 0) return;
    if (state.effect === "fight") {
      const name = FIGHT[shot++ % FIGHT.length]!,
        pos: Vec3 = [((shot * 0.618) % 1) * 4 - 2, 0.5, -((shot * 0.381) % 1) * 3];
      player.play(
        EFFECTS.find((e) => e.name === name)!,
        { ...PLACE[name]!, pos },
      );
      wait = 0.12;
      return;
    }
    const e = EFFECTS.find((f) => f.name === state.effect)!;
    looped?.stop();
    const p = player.play(e, PLACE[e.name]!);
    looped = e.loop ? p : undefined;
    wait = e.loop ? 1e9 : 1.6;
  };
  const draw = (now: number) => {
    if (gone) return;
    requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!seen) return;
    const k = Math.min(devicePixelRatio, 1600 / canvas.clientWidth),
      [w, h] = [canvas.clientWidth, canvas.clientHeight].map((v) => Math.max(8, Math.round(v * k))) as [number, number];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    if (state.playing) {
      births(dt);
      player.step(dt);
      if (state.orbit) turn += dt * 0.12;
    }
    const fight = state.effect === "fight",
      far = (fight ? 4.8 : 3.4) * Math.max(1, (1.3 * h) / w),
      a = Math.sin(turn) * 0.6;
    host.toon = state.toon;
    if (host instanceof Host) host.processor = state.processor;
    host.draw(
      camera([Math.sin(a) * far, fight ? 1.7 : 1.4, Math.cos(a) * far - (fight ? 0.4 : 0)], [0, 0.8, fight ? -0.4 : 0], w / h),
      state.quality,
    );
    frames++;
    work = work * 0.9 + host.busy.work * 0.1;
    if (now - since < 500) return;
    const told = { passes: host.passes, particles: player.batches.reduce((n, b) => n + player.instances(b).count, 0), fps: (frames * 1000) / (now - since), work, traffic: traffic(host.passes) }; // prettier-ignore
    [frames, since] = [0, now];
    void host.times().then((ms) => {
      if (ms) {
        for (const n of Object.keys(mean)) if (!(n in ms)) delete mean[n];
        for (const [n, v] of Object.entries(ms)) mean[n] = v >= 0 ? (mean[n] ?? v) * 0.7 + v * 0.3 : (mean[n] ?? 0);
      }
      say({ ...told, ms: ms && Object.fromEntries(Object.keys(ms).map((n) => [n, mean[n]!])) });
    });
  };
  requestAnimationFrame(draw);
  return Object.assign(state, { start });
}
Object.assign(window, { live, QUALITY });
