// The frame: what the graphics chip must do now, as one list of commands in the right order. No graphics API in here.
//
//   Player (births) --> Queue.frame(camera) --> [buffer, write, light, dispatch, draw ...] --> webgpu.ts, or your renderer
//
// The list is a suggestion: cook() lets a game change it. The renderer goes through it and decides nothing. Where each stage goes in the whole picture: plan.ts.
import { INSTANCE, type Lamp, type Of, type Pose, RECORD } from "./core.ts";
import { type Layer, MESHES, type Vec3 } from "./format.ts";
import { solidMesh } from "./meshes.ts";
import { QUALITY, type Quality } from "./plan.ts";

/** What a command does. */
export const OPS = ["buffer", "write", "light", "dispatch", "draw"] as const;
/** When. The list is in this order, and between two stages the graphics chip must wait: that is the only barrier rule. */
export const STAGES = ["upload", "light", "simulate", "sort", "opaque", "half", "transparent", "bend"] as const;
/** Every buffer there is. `poses` and `mesh` are there once, each other one once for each batch. `states` only for fx/extra: what a particle remembers. */
export const BUFFERS = ["view", "layer", "records", "poses", "living", "order", "args", "mesh", "states"] as const;
/** All the state of a pipeline. Without a topology it is a compute shader. */
export interface Shape {
  stage: (typeof STAGES)[number];
  /** Which shader text, and where in it. `pixel`: entry + "Pixel" if you say nothing. */
  file: string;
  entry: string;
  pixel?: string;
  topology?: "triangle-list" | "triangle-strip";
  cull?: "back" | "none";
  depth?: "write" | "test" | "off" | "none";
  blend?: boolean;
  /** The pictures it looks into: the depth of the scene (a compute shader: of the last picture), and for "small" also what "half" has drawn. */
  reads?: "scene" | "small";
  /** Its corners come from the buffer "mesh". */
  mesh?: boolean;
  /** A compute shader that also gets the buffer "states". */
  memory?: boolean;
}
/** The pipelines that a Queue asks for. Make them once at the start. A game can put its own beside them. */
export const PIPELINES = {
  live: { stage: "simulate", file: "compute", entry: "live" },
  sort: { stage: "sort", file: "compute", entry: "sort" },
  solid: { stage: "opaque", file: "draw", entry: "solid", topology: "triangle-list", cull: "back", depth: "write", blend: false, mesh: true },
  sprite: {
    stage: "transparent",
    file: "draw",
    entry: "sprite",
    topology: "triangle-strip",
    cull: "none",
    depth: "test",
    blend: true,
    reads: "scene",
  },
  /** The same into the half-size picture. That has no depth, so the shader looks into the depth of the scene. */
  half: { stage: "half", file: "draw", entry: "sprite", topology: "triangle-strip", cull: "none", depth: "none", blend: true, reads: "scene" },
  /** Lays the half-size picture over the scene. */
  combine: {
    stage: "transparent",
    file: "draw",
    entry: "combine",
    topology: "triangle-list",
    cull: "none",
    depth: "off",
    blend: true,
    reads: "small",
  },
  trail: { stage: "transparent", file: "draw", entry: "trail", topology: "triangle-strip", cull: "none", depth: "test", blend: true, reads: "scene" },
  ribbon: {
    stage: "transparent",
    file: "draw",
    entry: "ribbon",
    topology: "triangle-strip",
    cull: "none",
    depth: "test",
    blend: true,
    reads: "scene",
  },
} as const satisfies Record<string, Shape>;

export interface Command {
  op: (typeof OPS)[number];
  stage: (typeof STAGES)[number];
  /** dispatch, draw. */
  pipeline?: string;
  /** dispatch, draw: what it is. To draw it in your own way, ask here. */
  of?: Of;
  /** buffer, write. */
  buffer?: (typeof BUFFERS)[number];
  /** Which layer of which effect. -1: a buffer that all share. */
  batch: number;
  /** write: from this byte on. */
  at: number;
  /** buffer, write: bytes. dispatch: groups. draw: corners, or 0: the count is in the buffer "args". */
  size: number;
  /** write: these bytes. light: place 3, reach, colour 3, 0. Good until the next frame. */
  data?: Float32Array | Uint32Array;
}
export interface Camera {
  /** World to clip, column by column, depth 0 to 1. */
  matrix: Float32Array;
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  ahead: Vec3;
  near: number;
  far: number;
  /** The way to the sun. */
  sun: Vec3;
}
/** What a renderer needs. Queue is one. */
export interface Source {
  frame(camera: Camera, quality: Quality): Command[];
}
/** The birth records of one layer. A Batch of core.ts is one. */
export interface Births {
  readonly of: Of;
  readonly layer: Pick<Layer, "draw">;
  readonly packed: Float32Array;
  readonly records: Float32Array;
  readonly room: number;
  /** Those from `tail` up to `head` can be alive, modulo `room`. */
  readonly head: number;
  readonly tail: number;
}
/** The frame is a suggestion, and here the game has its say: `change` gives back each dispatch and draw as it is, changed, or null to
 * leave it out. Keep what you get: a renderer remembers its buffers by the source. */
export const cook = (source: Source, change: (c: Command) => Command | null): Source => ({
  frame(camera, quality) {
    const list = source.frame(camera, quality).flatMap((c) => (c.op === "dispatch" || c.op === "draw" ? (change(c) ?? []) : c));
    // Nothing is left in the half-size picture? Then it is not laid over the scene.
    return list.some((c) => c.stage === "half") ? list : list.filter((c) => c.pipeline !== "combine");
  },
});
const VIEW = 40,
  /** Where `add` is in a packed layer. */
  ADD = 36,
  solids = MESHES.map(solidMesh),
  meshes = new Float32Array(solids.flatMap((m) => [...m])),
  /** Corners of each mesh, and where it starts. All three lie in one buffer. */
  corners = solids.map((m) => m.length / 6);

/** The constants of the camera. The four whole numbers in between are of a batch: now, first, room, count. */
export const viewOf = (c: Camera) =>
  new Float32Array([...c.matrix, ...c.eye, c.near, ...c.right, c.far, ...c.up, 0, ...c.sun, 0, ...c.ahead, 0, 0, 0, 0, 0]);

/** Makes the frames of a Player of core.ts, or of a WasmPlayer. A new graphics device? Make a new Queue: it sends everything again. */
export class Queue implements Source {
  /** For each batch: how many births are on the graphics chip. */
  private readonly sent = new Map<number, number>();
  private shared = { poses: false, mesh: false };
  constructor(
    private readonly player: {
      readonly batches: readonly Births[];
      readonly poses: readonly Pose[];
      readonly ticks: number;
      share: number;
      lamps(): Lamp[];
    },
  ) {}
  frame(camera: Camera, quality: Quality = QUALITY.high): Command[] {
    this.player.share = quality.share; // for the births from now on
    const { batches, poses, ticks } = this.player,
      out: Command[] = [],
      make = (buffer: Command["buffer"], batch: number, size: number) => out.push({ op: "buffer", stage: "upload", buffer, batch, at: 0, size }),
      write = (buffer: Command["buffer"], batch: number, data: Command["data"], at = 0) =>
        out.push({ op: "write", stage: "upload", buffer, batch, at, size: data!.byteLength, data: data! }),
      alive = [...batches.keys()].filter((i) => batches[i]!.head > batches[i]!.tail && batches[i]!.layer.draw.as !== "light"),
      as = (i: number) => batches[i]!.layer.draw,
      solid = alive.filter((i) => as(i).as === "mesh"),
      /** What covers: smoke. It is large and soft, so nobody sees that it has fewer pixels. Sparks stay sharp. */
      half = quality.half ? alive.filter((i) => as(i).as === "sprite" && !batches[i]!.packed[ADD]) : [];

    // upload: new buffers, then what changed
    if (alive.length) {
      if (!this.shared.poses) make("poses", -1, poses.length * 32);
      write("poses", -1, new Float32Array(poses.flatMap((p) => [...p.pos, p.scale ?? 1, ...p.rot])));
      this.shared.poses = true;
    }
    if (solid.length && !this.shared.mesh) {
      make("mesh", -1, meshes.byteLength);
      write("mesh", -1, meshes);
      this.shared.mesh = true;
    }
    for (const i of alive) {
      const b = batches[i]!,
        draw = as(i),
        view = viewOf(camera),
        bits = new Int32Array(view.buffer);
      if (!this.sent.has(i)) {
        make("view", i, VIEW * 4);
        make("layer", i, b.packed.byteLength);
        make("records", i, b.room * RECORD * 4);
        make("living", i, b.room * INSTANCE * 4);
        make("order", i, b.room * 4);
        make("args", i, 16);
        write("layer", i, b.packed);
      }
      bits[27] = ticks;
      bits[31] = b.tail % b.room;
      bits[35] = b.room;
      bits[36] = b.head - b.tail;
      view[37] = half.includes(i) ? 2 : 1;
      view[38] = quality.soft ? 1 : 0;
      write("view", i, view);
      // The ring turns, so the new ones can lie in two pieces. Those that are gone come too: a ribbon starts at the one before.
      for (let from = Math.max(this.sent.get(i) ?? 0, b.head - b.room); from < b.head;) {
        const at = from % b.room,
          n = Math.min(b.head - from, b.room - at);
        write("records", i, b.records.subarray(at * RECORD, (at + n) * RECORD), at * RECORD * 4);
        from += n;
      }
      this.sent.set(i, b.head);
      // Corners, instances (the compute shader counts them), first corner, first instance.
      const mesh = draw.as === "mesh" ? MESHES.indexOf(draw.mesh) : -1;
      write("args", i, new Uint32Array(mesh < 0 ? [draw.as === "trail" ? 24 : 4, 0, 0, 0] : [corners[mesh]!, 0, corners.slice(0, mesh).reduce((a, n) => a + n, 0), 0])); // prettier-ignore
    }
    const power = (l: Lamp) => Math.max(...l.color) * l.reach,
      lamps = this.player.lamps();
    for (const l of lamps.length > quality.lights ? lamps.sort((a, b) => power(b) - power(a)).slice(0, quality.lights) : lamps)
      out.push({ op: "light", stage: "light", batch: -1, at: 0, size: 32, data: new Float32Array([...l.pos, l.reach, ...l.color, 0]) });
    for (const i of alive)
      out.push({
        op: "dispatch",
        stage: "simulate",
        pipeline: "live",
        batch: i,
        of: batches[i]!.of,
        at: 0,
        size: Math.ceil((batches[i]!.head - batches[i]!.tail) / 64),
      });
    for (const i of quality.sort ? alive : [])
      if (as(i).as === "sprite" && !batches[i]!.packed[ADD])
        out.push({ op: "dispatch", stage: "sort", pipeline: "sort", batch: i, of: batches[i]!.of, at: 0, size: 1 });
    for (const i of solid) out.push({ op: "draw", stage: "opaque", pipeline: "solid", batch: i, of: batches[i]!.of, at: 0, size: 0 });
    for (const i of half) out.push({ op: "draw", stage: "half", pipeline: "half", batch: i, of: batches[i]!.of, at: 0, size: 0 });
    // Under the sparks, not over them.
    if (half.length) out.push({ op: "draw", stage: "transparent", pipeline: "combine", batch: half[0]!, at: 0, size: 3 });
    for (const i of alive)
      if (as(i).as !== "mesh" && !half.includes(i))
        out.push({ op: "draw", stage: "transparent", pipeline: as(i).as, batch: i, of: batches[i]!.of, at: 0, size: 0 });
    return out;
  }
}
