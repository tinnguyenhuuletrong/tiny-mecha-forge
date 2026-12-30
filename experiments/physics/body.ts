// The body of a robot as physics sees it: mass, centre and inertia of what hangs on each bone.
import { Matrix3, Vector3 } from "three";
const T = "../../";
const { expand, solidGeometry } = await import(T + "src/build.ts");
const { floats } = await import(T + "src/shapes.ts");
export interface Lump {
  bone: string;
  m: number;
  c: Vector3;
  I: Matrix3;
  held: boolean;
}
/** Signed tetrahedra from the origin: volume, first and second moments. In u, and 1000 u3 weigh 1. */
function moments(f: ArrayLike<number>) {
  let v = 0;
  const c = [0, 0, 0],
    S = [0, 0, 0, 0, 0, 0]; // xx yy zz xy xz yz
  for (let i = 0; i < f.length; i += 9) {
    const a = [f[i]!, f[i + 1]!, f[i + 2]!],
      b = [f[i + 3]!, f[i + 4]!, f[i + 5]!],
      d = [f[i + 6]!, f[i + 7]!, f[i + 8]!];
    const det = a[0]! * (b[1]! * d[2]! - b[2]! * d[1]!) - a[1]! * (b[0]! * d[2]! - b[2]! * d[0]!) + a[2]! * (b[0]! * d[1]! - b[1]! * d[0]!);
    v += det / 6;
    for (let k = 0; k < 3; k++) ((c[k]! += 0), (c[k] = c[k]! + (det / 24) * (a[k]! + b[k]! + d[k]!)));
    const q = (k: number, l: number) => {
      const s = [a, b, d];
      let t = 0;
      for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) t += s[x]![k]! * s[y]![l]! * (x === y ? 2 : 1);
      return (det / 120) * t;
    };
    S[0]! += 0;
    [
      [0, 0],
      [1, 1],
      [2, 2],
      [0, 1],
      [0, 2],
      [1, 2],
    ].forEach(([k, l], n) => (S[n] = S[n]! + q(k!, l!)));
  }
  return { v, c, S };
}
export const STEEL = 2.5; // a weapon is solid, armour is a shell
/** `form`: with the parts that only a ship or a tank has. Its guns are solid steel too. */
export function lumps(a: any, weigh = 1, form?: string): Lump[] {
  const by = new Map<string, { v: number; c: number[]; S: number[]; held: boolean; bone: string }>();
  for (const s of expand(a)) {
    if (/^(ship|tank|drone)/.test(s.bone) && !(form && s.bone.startsWith(form))) continue;
    const held = !!s.slot?.startsWith("hand"),
      gun = held || /gun/.test(s.bone);
    const k = s.bone + (held ? "!" : "");
    const o = by.get(k) ?? { v: 0, c: [0, 0, 0], S: [0, 0, 0, 0, 0, 0], held, bone: s.bone };
    for (const { geometry } of solidGeometry(s)) {
      const m = moments(floats(geometry));
      const w = ((m.v < 0 ? -1 : 1) * (gun ? STEEL * weigh : 1)) / 1000;
      o.v += m.v * w;
      m.c.forEach((x, i) => (o.c[i]! += x * w));
      m.S.forEach((x, i) => (o.S[i]! += x * w));
    }
    by.set(k, o);
  }
  return [...by.values()]
    .filter((o) => o.v > 1e-4)
    .map((o) => {
      const c = o.c.map((x) => x / o.v) as [number, number, number];
      const [xx, yy, zz, xy, xz, yz] = o.S.map(
        (x, i) => x - o.v * [c[0] * c[0], c[1] * c[1], c[2] * c[2], c[0] * c[1], c[0] * c[2], c[1] * c[2]][i]!,
      ) as [number, number, number, number, number, number];
      return {
        bone: o.bone,
        m: o.v,
        c: new Vector3(...c),
        held: o.held,
        I: new Matrix3().set(yy + zz, -xy, -xz, -xy, xx + zz, -yz, -xz, -yz, xx + yy),
      };
    });
}
