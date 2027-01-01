// The core as WebAssembly, for a game that ships no recipes and no core.ts: it reads the .fxpack file.
// `new Queue(wasmPlayer)` of frame.ts makes its frames, just as for a Player of core.ts. Built from fx/swift by `bun run fx`.
//
//   tako.fxpack --> fx.wasm --> records, poses, clock --> webgpu.ts, or your own renderer
import { EFFECT, HEADER, KINDS, PACKED } from "./bin.ts";
import { INSTANCE, LAYER, type Lamp, type Play, type Pose, RECORD, lampOf, lookOf } from "./core.ts";
import { LOOKS, type Layer, MESHES } from "./format.ts";
import type { Births } from "./frame.ts";

type Numbers = (...a: number[]) => number;
interface Core {
  memory: WebAssembly.Memory;
  _initialize(): void;
  fx_room: Numbers;
  fx_load: Numbers;
  fx_play: Numbers;
  fx_move: Numbers;
  fx_stop: Numbers;
  fx_step: Numbers;
  fx_share: Numbers;
  fx_ticks: Numbers;
  fx_batch: Numbers;
  fx_poses: Numbers;
  fx_poses_count: Numbers;
  fx_instances: Numbers;
  fx_out: Numbers;
}
/** The names in an .fxpack file with the number of their first layer: what Show needs. The rest of the file is for the core. */
const DAMAGED = "This .fxpack file is cut off or damaged.";
export function readNames(file: Uint8Array): { name: string; first: number }[] {
  if (file.length % 4) throw new Error(DAMAGED);
  const bytes = file.slice(),
    ints = new Int32Array(bytes.buffer),
    text = (at: number) => new TextDecoder().decode(bytes.subarray(at * 4, bytes.indexOf(0, at * 4)));
  if (text(0).slice(0, 4) !== "FXP2") throw new Error("This is no .fxpack file of version 2. Export the robot again.");
  if ((ints[4]! + ints[2]! * (PACKED + LAYER)) * 4 > bytes.length) throw new Error(DAMAGED);
  return Array.from({ length: ints[1]! }, (_, i) => ({ name: text(HEADER + i * EFFECT), first: ints[HEADER + i * EFFECT + 10]! }));
}
const drawOf = (kind: number, packed: Float32Array): Layer["draw"] => {
  const as = KINDS[kind]!;
  if (as === "light") return { as };
  if (as === "trail") return { as, long: packed[41]! };
  if (as === "ribbon") return { as };
  if (as === "sprite") return { as, look: LOOKS[packed[40]!]!, blend: packed[36] ? "add" : "alpha" };
  return { as: "mesh", mesh: as as (typeof MESHES)[number] };
};
const flat = ({ pos, rot, scale = 1 }: Pose) => [...pos, ...rot, scale] as const;

export class WasmPlayer {
  readonly batches: (Births & { index: number })[];
  private constructor(
    private readonly core: Core,
    private readonly effects: { name: string; first: number }[],
    count: number,
  ) {
    this.batches = Array.from({ length: count }, (_, index) => {
      const facts = (i: number) => new Int32Array(core.memory.buffer, core.fx_batch(index), 7)[i]!,
        packed = new Float32Array(core.memory.buffer, facts(5), LAYER).slice(),
        layer = { draw: drawOf(facts(0), packed) },
        room = facts(1),
        effect = effects.findLast((e) => e.first <= index)!;
      return {
        index,
        of: { effect: effect.name, layer: index - effect.first, look: lookOf(layer.draw) },
        layer,
        packed,
        room,
        get head() {
          return facts(2);
        },
        get tail() {
          return facts(3);
        },
        get records() {
          return new Float32Array(core.memory.buffer, facts(6), room * RECORD); // new each time: the memory moves when it grows
        },
      };
    });
  }
  /** `plays`: how many of one effect can be on at once. */
  static async create(wasm: BufferSource, file: Uint8Array, plays = 24): Promise<WasmPlayer> {
    const nothing = () => 0, // it asks the system for nothing that matters here
      module = await WebAssembly.compile(wasm),
      imports: Record<string, Record<string, () => number>> = {};
    for (const { module: from, name } of WebAssembly.Module.imports(module)) (imports[from] ??= {})[name] = nothing;
    const core = (await WebAssembly.instantiate(module, imports)).exports as unknown as Core;
    core._initialize();
    const effects = readNames(file),
      room = core.fx_room(file.length);
    new Uint8Array(core.memory.buffer).set(file, room);
    const count = core.fx_load(room, file.length, plays);
    if (count < 0) throw new Error(DAMAGED);
    return new WasmPlayer(core, effects, count);
  }
  /** 0 to 1, as in core.ts. `Queue.frame` sets it from the quality. */
  get share() {
    return this.part;
  }
  set share(share: number) {
    this.core.fx_share((this.part = share));
  }
  private part = 1;
  get ticks() {
    return this.core.fx_ticks();
  }
  get poses(): Pose[] {
    const { core } = this,
      n = core.fx_poses_count(),
      at = new Float32Array(core.memory.buffer, core.fx_poses(), n * 8);
    return Array.from({ length: n }, (_, i) => {
      const [x, y, z, scale, ...rot] = at.subarray(i * 8, i * 8 + 8) as unknown as number[];
      return { pos: [x!, y!, z!], rot: rot as unknown as Pose["rot"], scale };
    });
  }
  play({ name }: { name: string }, pose: Pose, seed = -1): Play {
    const { core } = this,
      number = this.effects.findIndex((e) => e.name === name);
    if (number < 0) throw new Error(`There is no effect "${name}" in this file. There are: ${this.effects.map((e) => e.name).join(", ")}.`);
    const id = core.fx_play(number, seed, ...flat(pose));
    let now = pose;
    return {
      get pose() {
        return now;
      },
      set pose(p) {
        now = p;
        core.fx_move(id, ...flat(p));
      },
      stop: () => void core.fx_stop(id),
    };
  }
  step(dt: number) {
    this.core.fx_step(dt);
  }
  instances({ index }: { index: number }): { data: Float32Array; count: number } {
    const count = this.core.fx_instances(index);
    return { count, data: new Float32Array(this.core.memory.buffer, this.core.fx_out(), count * INSTANCE).slice() };
  }
  lamps(): Lamp[] {
    return this.batches
      .filter((b) => b.layer.draw.as === "light")
      .flatMap((b) => {
        const { data, count } = this.instances(b);
        return Array.from({ length: count }, (_, i) => lampOf(data.subarray(i * INSTANCE)));
      });
  }
}
