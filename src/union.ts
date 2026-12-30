// Many solids that stick into each other become one closed skin: what is inside is gone, and every edge has two faces.
import Module, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import wasm from "manifold-3d/manifold.wasm";

export interface Painted {
  /** Triangle corners, nine numbers each. */
  tri: number[];
  paint: number;
}
/** Corners once each, three corner numbers for a triangle, one paint for a triangle. */
export interface Skinned {
  at: number[];
  tri: number[];
  paint: number[];
}

let engine: Promise<ManifoldToplevel> | null = null;
/** In a page the engine is inside the script (a data URL, see tools/dev.ts); in Bun it is a file on disk. */
const load = () =>
  (engine ??= (async () => {
    const wasmBinary = wasm.startsWith("data:")
        ? Uint8Array.from(atob(wasm.slice(wasm.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer
        : await Bun.file(wasm).arrayBuffer(),
      m = await Module({ wasmBinary } as never);
    m.setup();
    return m;
  })());

const edge = (a: number, b: number) => `${a},${b}`;
/** Corners closer than `grid` become one; flat and doubled triangles go; every hole gets a lid. */
function closed(bits: Painted[], grid: number): Skinned {
  const ids = new Map<string, number>(),
    at: number[] = [],
    kept = new Map<string, { t: [number, number, number]; paint: number }>();
  for (const b of bits)
    for (let i = 0; i < b.tri.length; i += 9) {
      const t = [0, 3, 6].map((o) => {
        const p = [0, 1, 2].map((j) => Math.round(b.tri[i + o + j]! / grid) * grid),
          key = p.map((v) => v.toFixed(3)).join();
        if (!ids.has(key)) ids.set(key, at.push(...p) / 3 - 1);
        return ids.get(key)!;
      }) as [number, number, number];
      if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
      const k = t.indexOf(Math.min(...t)),
        [x, y, z] = [t[k]!, t[(k + 1) % 3]!, t[(k + 2) % 3]!];
      if (kept.delete(`${x},${z},${y}`)) continue; // two faces back to back hold nothing between them
      kept.set(`${x},${y},${z}`, { t: [x, y, z], paint: b.paint });
    }
  // An edge walked one way more often than the other is the rim of a hole. Follow the rims round and fan them shut.
  const open = new Map<string, { a: number; b: number; paint: number; n: number }>();
  for (const { t, paint } of kept.values())
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k]!, t[(k + 1) % 3]!],
        back = open.get(edge(b, a));
      if (back) {
        if (!--back.n) open.delete(edge(b, a));
      } else open.set(edge(a, b), { a, b, paint, n: (open.get(edge(a, b))?.n ?? 0) + 1 });
    }
  const from = new Map<number, { a: number; b: number; paint: number }[]>();
  for (const e of open.values()) for (let i = 0; i < e.n; i++) from.set(e.b, [...(from.get(e.b) ?? []), e]); // backwards: the lid faces out
  const tri = [...kept.values()].flatMap((k) => k.t),
    paint = [...kept.values()].map((k) => k.paint);
  for (const start of from.keys())
    while (from.get(start)?.length) {
      const loop = [start];
      let color = 0;
      for (let v = start; from.get(v)?.length;) {
        const e = from.get(v)!.pop()!;
        color = e.paint;
        v = e.a;
        if (v === start) break;
        loop.push(v);
      }
      if (loop.length < 3) continue;
      if (loop.length === 3) {
        tri.push(...loop);
        paint.push(color);
        continue;
      }
      const mid = at.length / 3;
      for (const j of [0, 1, 2]) at.push(loop.reduce((s, v) => s + at[v * 3 + j]!, 0) / loop.length);
      loop.forEach((v, i) => {
        tri.push(v, loop[(i + 1) % loop.length]!, mid);
        paint.push(color);
      });
    }
  return { at, tri, paint };
}

/** Each solid is a list of painted triangles. Returns one skin, and how many solids could not be closed and lie in it as they are. */
export async function union(solids: Painted[][]): Promise<Skinned & { loose: number }> {
  const { Manifold, Mesh } = await load(),
    paintOf = new Map<number, number>(),
    made: Manifold[] = [],
    apart: Skinned[] = [];
  const solid = ({ at, tri, paint }: Skinned): Manifold => {
    const order = paint.map((_, i) => i).sort((a, b) => paint[a]! - paint[b]!), // one run for each paint
      runs = [...new Set(order.map((i) => paint[i]!))],
      first = Manifold.reserveIDs(runs.length);
    runs.forEach((p, i) => paintOf.set(first + i, p));
    return new Manifold(
      new Mesh({
        numProp: 3,
        vertProperties: new Float32Array(at),
        triVerts: new Uint32Array(order.flatMap((i) => tri.slice(i * 3, i * 3 + 3))),
        runIndex: new Uint32Array([...runs.map((p) => order.findIndex((i) => paint[i] === p) * 3), tri.length]),
        runOriginalID: new Uint32Array(runs.map((_, i) => first + i)),
      }),
    );
  };
  for (const bits of solids) {
    let last: Skinned | null = null;
    const ok = [0.002, 0.01, 0.05].some((grid) => {
      last = closed(bits, grid);
      if (!last.tri.length) return true;
      try {
        const whole = solid(last),
          all = whole.decompose(), // two solids that share a face tear when corners go, so they become one here
          lumps = all.filter((l) => Math.abs(l.volume()) > 1e-3); // the shared face alone is a lump of nothing
        if (all.length > 1 && lumps.every((l) => l.volume() > 0)) {
          made.push(...lumps);
          whole.delete();
        } else {
          made.push(whole);
          for (const l of all) l.delete();
        }
        return true;
      } catch {
        return false; // a little coarser, then
      }
    });
    if (!ok) apart.push(last!);
  }
  const out: Skinned = { at: [], tri: [], paint: [] };
  if (made.length) {
    const all = Manifold.union(made).simplify(0.02),
      m = all.getMesh();
    out.at = [...m.vertProperties];
    out.tri = [...m.triVerts];
    for (let r = 0; r < m.runOriginalID.length; r++)
      for (let i = m.runIndex[r]!; i < m.runIndex[r + 1]!; i += 3) out.paint.push(paintOf.get(m.runOriginalID[r]!)!);
    all.delete();
    for (const x of made) x.delete();
  }
  for (const s of apart) {
    const base = out.at.length / 3;
    out.at.push(...s.at);
    out.tri.push(...s.tri.map((i) => i + base));
    out.paint.push(...s.paint);
  }
  return { ...out, loose: apart.length };
}
