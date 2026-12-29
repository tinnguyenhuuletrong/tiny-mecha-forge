import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import { defineModule, free, group, range, sheet, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/**
 * A gondola hull, the shape this whole set repeats. It lies along y (bow at the top), keel towards +z.
 * `bow` and `stern` are how far the ends sweep away from the keel, `wall` 0 makes it solid.
 */
export function gondola(o: { length: number; beam: number; depth: number; bow: number; stern: number; wall?: number; full?: number }) {
  const { length, beam, depth, bow, stern, wall = 0, full = 0.62 } = o;
  const at = (t: number) => {
    const s = 2 * t - 1,
      sweep = Math.abs(s) ** 2.6 * (s > 0 ? bow : stern);
    const w = (beam / 2) * Math.max(0.05, Math.sin(Math.PI * t ** 0.85) ** full);
    return { y: s * (length / 2), z: -sweep, w, d: depth * Math.max(0.16, 1 - Math.abs(s) ** 3) };
  };
  // half a frame of the hull, from the gunwale (0) over the chine to the keel (1)
  const RIB = [
    [1, 0],
    [0.97, 0.34],
    [0.58, 0.8],
    [0, 1],
  ] as const;
  const point = (u: number, t: number, off = 0): Vec3 => {
    const { y, z, w, d } = at(t),
      a = Math.min(0.9999, Math.abs(u)) * 3,
      i = Math.floor(a),
      [x0, z0] = RIB[i]!,
      [x1, z1] = RIB[i + 1]!,
      k = a - i,
      nx = (z1 - z0) * d,
      nz = (x0 - x1) * w,
      n = Math.hypot(nx, nz) || 1;
    const x = Math.abs(u) === 1 ? 0 : (x0 + (x1 - x0) * k) * w + (nx / n) * off; // both sides meet on the keel
    return [(u < 0 ? -1 : 1) * x, y, z + (z0 + (z1 - z0) * k) * d + (nz / n) * off];
  };
  const ribs = [0, 1 / 3, 2 / 3, 1, -2 / 3, -1 / 3, -1e-6];
  const hull = skin(
    range(19, (_, t): Vec3[] => {
      const outer = ribs.map((u) => point(u, t));
      if (!wall) return outer;
      const { y, z, w, d } = at(t),
        inside = (x: number, h: number): Vec3 => [
          Math.sign(x) * Math.max(Math.abs(x) * w - wall, w * 0.3 * Math.abs(x)),
          y,
          z + h * Math.max(d - wall, d * 0.4),
        ];
      return [...outer, inside(-1, 0), inside(-0.95, 0.34), inside(-0.56, 0.8), inside(0.56, 0.8), inside(0.95, 0.34), inside(1, 0)];
    }),
  );
  const rail = (side: 1 | -1, r: number) =>
    new TubeGeometry(new CatmullRomCurve3(range(17, (_, t) => new Vector3(...point(side * 1e-6, t)))), 18, r, 5);
  return {
    point,
    hull,
    rim: (r = 0.7) => group(rail(1, r), rail(-1, r)),
    /** A plate laid on the hull between two ribs (u) and two stations (t), standing `off` proud, drawn in to a point at both ends. */
    panel: (u0: number, u1: number, t0: number, t1: number, off: number, slant = 0) => {
      // whole columns of faces per facet of the hull, so the plate folds exactly where the hull does
      const folds = [-2 / 3, 2 / 3].filter((f) => (f - u0) * (f - u1) < 0),
        marks = [u0, ...folds, u1],
        us = [u0, ...marks.slice(1).flatMap((m, i) => [(marks[i]! + m) / 2, m])];
      return sheet(
        (a, b) => {
          const u = us[Math.round(a * (us.length - 1))]!;
          return point(u, t0 + (t1 - t0) * b + slant * ((u - u0) / (u1 - u0) - 0.5), off);
        },
        us.length - 1,
        12,
      );
    },
    /** The deck between the gunwales, `side` 0 to 1 of the beam wide. */
    deck: (side: number, t0: number, t1: number, off: number) =>
      sheet(
        (a, b) => {
          const [x, y, z] = point(1e-6, t0 + (t1 - t0) * b);
          return [x * side * (2 * a - 1), y, z - off];
        },
        2,
        10,
      ),
  };
}

/** The iron on a gondola's prow, from the side: six teeth forward (+x), one back, a duke's cap on top. 14 wide, 27 high, foot at 0. */
export const FERRO: [number, number][] = [
  [-2.4, 0],
  [2, 0],
  ...range(6, (i): [number, number][] => [
    [2, 2 + i * 2.5],
    [6.4 - i * 0.2, 2.3 + i * 2.5],
    [6.4 - i * 0.2, 3.7 + i * 2.5],
    [2, 3.6 + i * 2.5],
  ]).flat(),
  [2, 17.4],
  [7, 18.4],
  [8.6, 21],
  [7.4, 24.4],
  [4, 26.8],
  [0, 27],
  [-3, 24.6],
  [-3.6, 20.6],
  [-2.4, 16.6],
  [-2.4, 11.4],
  [-6, 11],
  [-6, 9.4],
  [-2.4, 9],
];

const boat = gondola({ length: 43, beam: 26, depth: 11, bow: 3.5, stern: 3.5, wall: 2, full: 0.75 });
const sides = (u0: number, u1: number, t0: number, t1: number, off: number, slant = 0) =>
  group(boat.panel(u0, u1, t0, t1, off, slant), boat.panel(-u0, -u1, t0, t1, off, slant));

export default defineModule({
  name: "half-gondola",
  title: "Half gondola",
  concept:
    "A gondola stood on its stern and strapped to the arm: the lacquered keel and its iron comb meet the blow, the velvet seats are behind them.",
  fits: ["arm"],
  size: "L",
  palette: {
    lacquer: "@main",
    velvet: "@second",
    gilt: "@accent",
    steel: { color: "#c9d0d8", finish: "metal" },
    dark: { color: "#24222b", finish: "matte" },
  },
  parts: [
    { name: "hull", shape: "free", color: "lacquer", pos: [0, -3.5, 0], mesh: free(boat.hull) },
    { name: "rail", shape: "free", color: "gilt", pos: [0, -3.5, 0], mesh: free(boat.rim(0.9)) },
    { name: "gilt-strake", shape: "free", color: "gilt", pos: [0, -3.5, 0], mesh: free(sides(0.42, 0.88, 0.17, 0.72, 0.3, 0.16), { thick: 0.8 }) },
    {
      name: "velvet-strake",
      shape: "free",
      color: "velvet",
      pos: [0, -3.5, 0],
      mesh: free(sides(0.47, 0.81, 0.21, 0.68, 0.7, 0.15), { thick: 0.8 }),
    },
    { name: "ferro", shape: "plate", color: "steel", outline: FERRO, depth: 2.4, bevel: 0.4, pos: [-0.6, -0.8, 11], rot: [-9, 0, 0] },
    { name: "keelband", shape: "free", color: "steel", pos: [0, -3.5, 0], mesh: free(sides(0.88, 1, 0.05, 0.6, 1), { thick: 1.6 }) },
    // the inside, seen from behind
    { name: "seat", shape: "box", color: "velvet", size: [15, 5, 4], chamfer: 1.6, pos: [0, 5.5, 4], copies: { n: 2, step: [0, -19, 0] } },
    { name: "thwart", shape: "box", color: "gilt", size: [22, 2.6, 2.2], pos: [0, 1.4, 2.4], copies: { n: 2, step: [0, -11, 0] } },
    { name: "strap", shape: "box", color: "dark", size: [7, 14, 9], chamfer: 1.4, pos: [0, -4, 3] },
  ],
});
