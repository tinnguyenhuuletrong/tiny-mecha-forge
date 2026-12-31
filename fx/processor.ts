// compute.wgsl without a graphics chip: finds the living and puts them in order, here on the processor. For a platform without compute shaders.
//
//   Queue --> [.. dispatch live, dispatch sort, draw ..] --> onProcessor --> [.. write living, order, args, draw ..] --> the same renderer
import { INSTANCE } from "./core.ts";
import type { Births, Command, Source } from "./frame.ts";

/** Player of core.ts and WasmPlayer both are one. */
interface Works<B> {
  readonly batches: readonly B[];
  instances(b: B): { data: Float32Array; count: number };
}
/** The same frame without any `dispatch`. `living` comes in the order in which it is drawn, so a renderer that cannot read a storage buffer
 * in the vertex step can take it as 4 x 4 numbers for each instance, and forget `order`. */
export const onProcessor = <B extends Births>(player: Works<B>, source: Source): Source => ({
  frame(camera, quality) {
    const list = source.frame(camera, quality),
      jobs = list.filter((c) => c.op === "dispatch"),
      sorted = new Set(jobs.filter((c) => c.pipeline === "sort").map((c) => c.batch)),
      counts = new Map<number, number>(),
      writes: Command[] = [];
    for (const { batch } of jobs.filter((c) => c.pipeline === "live")) {
      const { data, count } = player.instances(player.batches[batch]!),
        order = Uint32Array.from({ length: count }, (_, i) => i);
      let living = data.subarray(0, count * INSTANCE);
      if (sorted.has(batch)) {
        const { ahead: a } = camera, // the place of the camera is the same for all, so it does not matter
          depth = Float32Array.from(order, (i) => data[i * INSTANCE]! * a[0] + data[i * INSTANCE + 1]! * a[1] + data[i * INSTANCE + 2]! * a[2]);
        living = new Float32Array(count * INSTANCE);
        for (const [to, from] of order.toSorted((x, y) => depth[y]! - depth[x]!).entries())
          living.set(data.subarray(from * INSTANCE, (from + 1) * INSTANCE), to * INSTANCE);
      }
      counts.set(batch, count);
      const write = (buffer: "living" | "order", data: Float32Array | Uint32Array) =>
        writes.push({ op: "write", stage: "upload", buffer, batch, at: 0, size: data.byteLength, data });
      if (count) {
        write("living", living);
        write("order", order);
      }
    }
    const rest = list.flatMap((c) => {
        if (c.op === "dispatch") return [];
        if (c.op !== "write" || c.buffer !== "args") return c;
        const data = Uint32Array.from(c.data!);
        data[1] = counts.get(c.batch) ?? 0;
        return { ...c, data };
      }),
      at = rest.findIndex((c) => c.stage !== "upload");
    return rest.toSpliced(at < 0 ? rest.length : at, 0, ...writes);
  },
});
