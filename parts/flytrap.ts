import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import { group, range, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// The family shape of Fenwarden, its gun and its shield: a curved lobe with a row of teeth on its rim.

/** A curved surface: u runs along the hinge (-1 to 1), v from the hinge (0) to the rim (1), off is height above the skin. */
export type Surf = (u: number, v: number, off?: number) => Vec3;

const rad = (d: number) => (d * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Half a clam shell; `peak` below 2 gives it a ridge down the middle. The mouth corners are at x = +-rx, the mouth opens to +z. It turns from angle `from` to `to(u)`: 0 is ahead, 90 is up. */
export const lobe = (o: {
  rx: number;
  ry: number;
  rz: number;
  from: number;
  to: (u: number) => number;
  flare?: number;
  full?: number;
  peak?: number;
}): Surf => {
  const { rx, ry, rz, from, to, flare = 0, full = 0.5, peak = 2 } = o;
  return (u, v, off = 0) => {
    const a = rad(mix(from, to(u), v)),
      k = Math.max(0.02, 1 - Math.abs(u) ** peak) ** full,
      f = 1 + flare * v * v;
    return [rx * u, Math.sin(a) * (ry * k * f + off), Math.cos(a) * (rz * k * f + off)];
  };
};

/** A folded leaf that hangs down from 0: `w` half its width, `l` its length, `fold` the height of the ridge, `curve` how far the tip comes forward. */
export const leaf = (o: { w: number; l: number; fold: number; curve?: number; root?: number }): Surf => {
  const { w, l, fold, curve = 0, root = 0.45 } = o;
  return (u, v, off = 0) => {
    const half = w * Math.max(0.05, v < 0.38 ? mix(root, 1, Math.sin((v / 0.38) * (Math.PI / 2))) : 1 - ((v - 0.38) / 0.62) ** 1.7);
    return [half * u, -l * v, fold * (1 - Math.abs(u)) * Math.min(1, half / w + 0.2) + curve * v * v + off];
  };
};

/** A solid piece of a surface, between two heights. */
export const plate = (s: Surf, o: { u?: Vec2; v?: Vec2; off?: Vec2; nu?: number; nv?: number } = {}) => {
  const { u = [-0.985, 0.985], v = [0, 1], off = [0, -1.6], nu = 13, nv = 6 } = o;
  return skin(
    range(nu, (_, a): Vec3[] => {
      const at = mix(u[0], u[1], a);
      return [...range(nv, (_, b) => s(at, mix(v[0], v[1], b), off[0])), ...range(nv, (_, b) => s(at, mix(v[1], v[0], b), off[1]))];
    }),
  );
};

/** A round cord laid on a surface through (u, v) points: lips and veins. */
export const cord = (s: Surf, path: readonly Vec2[], r: number, off = 0, sides = 5) =>
  new TubeGeometry(new CatmullRomCurve3(path.map(([u, v]) => new Vector3(...s(u, v, off)))), path.length * 2, r, sides);

/** One curved tooth from a root along `dir`, bending toward `bend`. */
export const tooth = (root: Vec3, dir: Vec3, bend: Vec3, long: number, r: number) => {
  const d = new Vector3(...dir).normalize(),
    b = new Vector3(...bend),
    side = new Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize(),
    up = new Vector3().crossVectors(side, d);
  return skin(
    [-0.12, 0.5, 1].map((t): Vec3[] => {
      const c = new Vector3(...root).addScaledVector(d, long * t).addScaledVector(b, t * t),
        k = r * (1 - 0.88 * Math.max(0, t) ** 1.3);
      return range(4, (i): Vec3 => {
        const a = (i / 4) * Math.PI * 2;
        const p = c
          .clone()
          .addScaledVector(side, Math.cos(a) * k)
          .addScaledVector(up, Math.sin(a) * k);
        return [p.x, p.y, p.z];
      });
    }),
  );
};

/** Teeth on the rim. `lean` 0 goes on along the lobe, 90 stands straight out of it; `spread` fans them along the hinge. */
export const teeth = (
  s: Surf,
  us: readonly number[],
  o: { long: (u: number) => number; r: number; lean: number; spread?: number; bend?: number; off?: number },
) => {
  const { long, r, lean, spread = 0, bend = 0, off = -0.8 } = o;
  return group(
    ...us.map((u) => {
      const p = new Vector3(...s(u, 1, off)),
        along = p
          .clone()
          .sub(new Vector3(...s(u, 0.96, off)))
          .normalize(),
        out = new Vector3(...s(u, 1, off + 1)).sub(p).normalize(),
        hinge = new Vector3(...s(Math.min(1, u + 0.02), 1, off)).sub(new Vector3(...s(Math.max(-1, u - 0.02), 1, off))).normalize();
      const dir = along
        .multiplyScalar(Math.cos(rad(lean)))
        .addScaledVector(out, Math.sin(rad(lean)))
        .addScaledVector(hinge, u * spread);
      const b = out.clone().multiplyScalar(bend);
      return tooth([p.x, p.y, p.z], [dir.x, dir.y, dir.z], [b.x, b.y, b.z], long(u), r);
    }),
  );
};

/** n even places from -edge to edge. */
export const along = (n: number, edge: number) => range(n, (_, t) => mix(-edge, edge, t));

/** Rings along a bent middle line [y, z, radius]; the list may turn back inward, which hollows the end. */
export const horn = (line: readonly Vec3[], sides = 12, wide = 1) =>
  skin(
    line.map(([y, z, r]) =>
      range(sides, (i): Vec3 => [Math.cos((i / sides) * Math.PI * 2) * r * wide, y + Math.sin((i / sides) * Math.PI * 2) * r, z]),
    ),
  );

/** Five petals round z, for the one white flower. */
export const petals = (r: number) =>
  group(
    ...range(5, (i) => {
      const a = rad(90 + i * 72),
        [c, sn] = [Math.cos(a), Math.sin(a)];
      return skin(
        range(6, (_, t): Vec3[] => {
          const d = r * (0.12 + 0.88 * t),
            w = r * 0.46 * Math.sin(Math.PI * (0.12 + 0.76 * t)) ** 0.7,
            z = r * 0.35 * t * t;
          const at = (x: number, h: number): Vec3 => [c * d - sn * x, sn * d + c * x, z + h];
          return [at(-w, 0.25), at(0, -0.5), at(w, 0.25), at(0, 0.7 - 1.2 * (1 - t) * 0.2)];
        }),
      );
    }),
  );
