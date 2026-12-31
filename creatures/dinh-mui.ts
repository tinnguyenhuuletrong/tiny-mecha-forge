import { BoxGeometry, SphereGeometry } from "three";
import { BEAST } from "../bodies/beast.ts";
import { hem, heart, petals, shell, tuft } from "../parts/tet.ts";
import { defineCreature } from "../src/body.ts";
import { each, free, group, hull, put, range, sheet, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

const unit = ([x, y, z]: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
/** A piece of a ball round `c`: what you see within `deg` degrees of `dir`. An eye is five of these, one over the other. */
const cap = (c: Vec3, r: number, dir: Vec3, deg: number, rings = [0, 0.35, 0.7, 1], sides = 16) => {
  const [x, y, z] = unit(dir),
    side = unit(Math.abs(y) > 0.9 ? [1, 0, 0] : [z, 0, -x]),
    up: Vec3 = [y * side[2] - z * side[1], z * side[0] - x * side[2], x * side[1] - y * side[0]];
  return hull(
    rings.flatMap((k) =>
      range(k ? sides : 1, (i): Vec3 => {
        const b = (i / sides) * Math.PI * 2,
          a = (deg * k * Math.PI) / 180,
          s = Math.sin(a) * Math.cos(b),
          u = Math.sin(a) * Math.sin(b),
          f = Math.sqrt(Math.max(0, 1 - s * s - u * u));
        return [0, 1, 2].map((n) => c[n]! + r * ((n ? (n === 1 ? y : z) : x) * f + side[n]! * s + up[n]! * u)) as unknown as Vec3;
      }),
    ),
  );
};
// Both eyes look at the same thing: you. Big pupils and round lids that fall a little to the outside: a kind face.
const EYE: Vec3 = [8.3, 15, 11.4];
const at = (s: number): Vec3 => [EYE[0] * s, EYE[1], EYE[2]],
  look = (s: number): Vec3 => [-0.06 * s - 0.06, 0, 1],
  both = (make: (s: number) => ReturnType<typeof cap>) => free(group(make(1), make(-1)));
const lid = (s: number, r: number, deg: number) => cap(at(s), r, [0.5 * s, 1, 0.2], deg);

/** The snout is an egg. This is a point on its front, so the smile can lie on it. */
const SNOUT = { at: [0, 4.4, 16] as Vec3, size: [23, 15.6, 20] as Vec3 };
const onSnout = (x: number, y: number): Vec3 => {
  const [, cy, cz] = SNOUT.at,
    [w, h, d] = SNOUT.size;
  return [x, y, cz + (d / 2) * Math.sqrt(1 - (x / (w / 2)) ** 2 - ((y - cy) / (h / 2)) ** 2)];
};
/** The laugh: the upper line of the mouth, and the lower line that hangs under it. `t` goes 0..1 from corner to corner. */
const upper = (t: number): [number, number] => {
    const x = -8.6 + 17.2 * t;
    return [x, 2.8 + 3.8 * (x / 8.6) ** 2];
  },
  lower = (t: number, deep: number): [number, number] => {
    const [x, y] = upper(t);
    return [x * 0.96, y - deep * Math.sin(Math.PI * t) ** 0.8];
  };
/** A patch that lies on the snout between two lines, `out` in front of it. */
const patch = (from: number, to: number, top: (t: number) => [number, number], low: (t: number) => [number, number], out: number) =>
  sheet(
    (u, v) => {
      const t = from + (to - from) * u,
        [a, b] = [top(t), low(t)],
        p = onSnout(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v);
      return [p[0], p[1], p[2] + out];
    },
    12,
    3,
  );
/** A thin line through points, thick `r`, that gets thinner to its end when `end` is smaller. Six sides are enough for a line. */
const wire = (path: readonly Vec3[], r: number, end = r) =>
  skin(
    path.map((p, i) => {
      const a = path[Math.max(0, i - 1)]!,
        b = path[Math.min(path.length - 1, i + 1)]!,
        d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
        across: Vec3 = Math.abs(d[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0],
        other: Vec3 = [d[1] * across[2] - d[2] * across[1], d[2] * across[0] - d[0] * across[2], d[0] * across[1] - d[1] * across[0]],
        k = r + ((end - r) * i) / (path.length - 1);
      return range(6, (n): Vec3 => {
        const t = (n / 6) * Math.PI * 2,
          [c, e] = [Math.cos(t) * k, Math.sin(t) * k];
        return [p[0] + across[0] * c + other[0] * e, p[1] + across[1] * c + other[1] * e, p[2] + across[2] * c + other[2] * e];
      });
    }),
  );
/** Wool: round balls, one against the other. [where, how big] */
const wool = (list: readonly (readonly [Vec3, number])[]) => group(...list.map(([p, r]) => put(new SphereGeometry(r, 12, 8), p)));

/** A horn that rolls up like a cloud, out to the side, so that you see the curl from the front. Between t0 and t1, `fat` thicker. */
const TURN = 0.95;
const horn = (t0: number, t1: number, n: number, fat = 0) =>
  skin(
    range(n, (_, k) => {
      const t = t0 + (t1 - t0) * k,
        a = ((-28 + 440 * t) * Math.PI) / 180,
        r = 12.5 - 9 * t ** 0.85,
        thick = 4.9 * (1 - t) ** 0.75 + 0.9 + fat,
        e: Vec3 = [Math.sin(TURN), 0, -Math.cos(TURN)],
        n0: Vec3 = [Math.cos(TURN), 0, Math.sin(TURN)];
      return range(12, (i): Vec3 => {
        const b = (i / 12) * Math.PI * 2,
          far = r + Math.cos(b) * thick,
          flat = 12.5 - Math.cos(a) * far,
          out = 9 * t + Math.sin(b) * thick;
        return [6.6 + e[0] * flat + n0[0] * out, 24.5 + Math.sin(a) * far, 2 + e[2] * flat + n0[2] * out];
      });
    }),
  );

/** The scroll of a cloud on its shoulder and its hip: the same curl again. */
const scroll = (x: number, r: number): Vec3[] =>
  range(12, (_, t): Vec3 => {
    const a = (200 + 420 * t) * (Math.PI / 180),
      k = r * (1 - 0.74 * t);
    return [x - ((Math.cos(a) * k) ** 2 + (Math.sin(a) * k) ** 2) * 0.035, Math.sin(a) * k, Math.cos(a) * k];
  });

/** The blanket: red silk over its back, with a wave of scallops at each side, as on the lion. */
const drop = (v: number) => 92 + 15 * Math.abs(Math.sin(v * 3 * Math.PI)) ** 0.7;
const over = (a: number, v: number, r: number): Vec3 => {
  const b = (a * Math.PI) / 180;
  return [Math.sin(b) * r, 1.5 + Math.cos(b) * r, -11.5 + 23.5 * v];
};
const blanket = sheet((u, v) => over((u - 0.5) * 2 * drop(v), v, 14.4), 10, 12);
const trim = sheet((u, v) => over(drop(v) - 9 + 11 * u, v, 14.7), 2, 12);

// The mai tree of the South, old and bent, as the gardeners of Bình Định train it.
const TRUNK: Vec3[] = [
  [0, 24, 0],
  [3, 31, 1],
  [-2.6, 38, -1],
  [2, 46, -5],
  [0, 54, -9],
];
const TWIGS: Vec3[][] = [
  [[1, 33, 0.6], [9, 37, 1], [17, 43, -3]], // prettier-ignore
  [[-2, 38, -1], [-10, 41, 0], [-17, 48, -3]], // prettier-ignore
  [[1, 44, -4], [4, 46, -12], [3, 52, -20]], // prettier-ignore
  [[1.6, 47, -5], [9, 52, -7], [13, 59, -9]], // prettier-ignore
  [[0, 52, -8], [-7, 56, -8], [-10, 63, -10]], // prettier-ignore
];
type Flower = [at: Vec3, r: number];
const FLOWERS: Flower[] = [
  ...each([[18, 44, -3], [-18, 49, -3], [3, 53, -21.5], [14, 60, -9], [-11, 64, -10], [1, 59, -9]] as Vec3[], (p): Flower => [p, 7.4]),
  ...each([[11, 40, 3], [-11, 44, 3], [8, 54, -3], [-5, 58, -4], [1.4, 49, 0], [-14, 53, -8], [9, 47, -12], [-7, 49, -12], [6, 62, -12]] as Vec3[], (p): Flower => [p, 6.2]),
  ...each([[14.5, 47, 1.6], [-15.6, 44.6, 1.4], [7, 44, 2.6], [-6, 47.6, 2.6], [11.6, 55.6, -4], [-10.6, 58.6, -5], [5, 48, -16.6]] as Vec3[], (p): Flower => [p, 4.8]),
]; // prettier-ignore
/** The same five petals as in parts/tet.ts with a quarter of the triangles: there are many on a tree. */
const light = (r: number) =>
  group(
    ...range(5, (i) =>
      put(
        hull([[0, 0, -0.06 * r], [-0.33 * r, 0.52 * r, 0.1 * r], [0.33 * r, 0.52 * r, 0.1 * r], [-0.24 * r, 0.9 * r, 0.26 * r], [0.24 * r, 0.9 * r, 0.26 * r], [0, r, 0.3 * r], [0, 0.55 * r, -0.12 * r]]),
        [0, 0, 0],
        [0, 0, i * 72],
      ),
    ),
  ); // prettier-ignore
/** Each blossom looks away from the middle of the tree. */
const facing = ([x, y, z]: Vec3): Vec3 => {
  const [a, b, c] = unit([x, (y - 45) * 0.8, z + 7]);
  return [(-Math.atan2(b, Math.hypot(a, c)) * 180) / Math.PI, (Math.atan2(a, c) * 180) / Math.PI, 0];
};
/** Turns by the left hand first, then up: the two angles of `facing`. */
const turned = (g: ReturnType<typeof light>, p: Vec3) => {
  const [up, left] = facing(p);
  return put(put(g, [0, 0, 0], [up, 0, 0]), p, [0, left, 0]);
};
const bouquet = (list: readonly Flower[]) =>
  free([
    { geometry: group(...list.map(([p, r]) => turned(light(r), p))) },
    { geometry: group(...list.map(([p, r]) => turned(cap([0, 0, -0.3 * r], r * 0.4, [0, 0, 1], 44, [0, 0.6, 1], 8), p))), color: "son" },
  ]);
const LEAVES: [Vec3, Vec3, number][] = [
  [[16, 42.6, -2], [1, 0.5, 0.8], 9],
  [[-16, 47, -2], [-1, 0.2, 0.9], 9],
  [[12.6, 58, -9], [1, 0.9, -0.5], 8],
  [[-9.6, 62, -10], [-0.9, 0.8, 0.6], 8],
  [[3, 51, -19], [0.8, 0.5, -1], 8],
  [[0.6, 55, -8], [0.5, 0.9, 1], 9],
  [[-13, 44, 0], [-0.4, -0.6, 1], 8],
  [[12, 39, 0], [0.5, -0.7, 0.9], 8],
];

// --- the vase it folds up into ---
/** One stave of its wall: a flat bowl that swells to the inside of the body, so that it hides there while the goat stands. */
const STAVE = { fore: { at: [-7, 2.8, -5.5], tall: 10.6, wide: 13 }, hind: { at: [-7, 5.5, 4], tall: 11.8, wide: 13.5 } } as const;
type Leg = keyof typeof STAVE;
const onStave = (leg: Leg, y: number, z: number, out = 0): Vec3 => {
  const [x, up, ahead] = STAVE[leg].at;
  return [x - out + (y * y) / 52 + (z * z) / 58, up + y, ahead + z];
};
const stave = (leg: Leg) =>
  sheet(
    (u, v) => {
      const [a, b] = [u * 2 - 1, v * 2 - 1];
      return onStave(leg, STAVE[leg].tall * a * Math.sqrt(1 - 0.38 * b * b), STAVE[leg].wide * b * Math.sqrt(1 - 0.38 * a * a));
    },
    6,
    6,
  );
/** The front of the vase waits inside the skull. It hangs from the neck, and in the vase it is upside down. [height, half as wide, front, edge] */
const FRONT = [
  [-6, 3.5, 6, 4],
  [-3.4, 6, 15, 7],
  [-1, 8.4, 17.5, 8],
  [4, 12, 20, 7],
  [10, 14.8, 20.6, 3],
  [17, 15, 20.2, 2],
  [24, 13.2, 19, 3],
  [30, 10.4, 15.6, 3],
  [33.8, 6, 11, 5],
] as const;
const onFront = (y: number, deg: number, out = 0): Vec3 => {
  const i = Math.max(
      0,
      FRONT.findIndex((_, n) => n < FRONT.length - 1 && y <= FRONT[n + 1]![0]),
    ),
    [low, top] = [FRONT[i]!, FRONT[i + 1]!],
    t = (y - low[0]) / (top[0] - low[0]),
    [w, f, e] = [1, 2, 3].map((n) => low[n]! + (top[n]! - low[n]!) * t) as [number, number, number],
    a = (deg * Math.PI) / 180;
  return [(w + out) * Math.sign(a) * Math.abs(Math.sin(a)) ** 0.72, y, e + (f + out - e) * Math.max(0, Math.cos(a)) ** 0.72];
};
const bowl = skin(
  FRONT.map(([y]) => [...range(9, (i): Vec3 => onFront(y, -90 + i * 22.5)), ...range(9, (i): Vec3 => onFront(y, 90 - i * 22.5, -1.2))]),
);
/** Blue bands, as a painter turns them on the wheel. They meet from stave to stave. */
const BAND = [-5.4, 4.6];
/** The back of the vase: a round dish inside the rump. */
const onBack = (r: number, deg: number, out = 0): Vec3 => [
  Math.sin((deg * Math.PI) / 180) * r,
  0.6 + Math.cos((deg * Math.PI) / 180) * r,
  -21.5 + (r * r) / 45 - out,
];
const dish = skin([[0.2, 0], [5, 0], [9.4, 0], [13.6, 0], [13.6, -1.2], [0.2, -1.2]].map(([r, out]) => range(16, (i): Vec3 => onBack(r!, i * 22.5, out)))); // prettier-ignore
/** A flower of the mould: a round plate. */
const plate = (r: number) =>
  hull([[0, 0, -0.1 * r], ...range(10, (i): Vec3 => [Math.sin(i * 0.628) * r * 0.92, Math.cos(i * 0.628) * r * 0.92, 0.2 * r])]);

export default defineCreature(BEAST, {
  name: "dinh-mui",
  title: "Đinh Mùi",
  concept:
    "The goat of the lunar year 2027. On the last afternoon of the year somebody tied the best mai tree of the market on its back, in its blue and white Bát Tràng pot, with a lantern so that it finds the way in the dark: Đinh is the fire of a lamp. It is the happiest animal of the street: it laughs all the way to your door. It walks beside the lion Giao Thừa, in the same red silk and gold. When it is tired it becomes what every house has at Tet: a porcelain vase with a mai tree in flower. The horns are its handles, and the blue and white wall was in its body all the time. One curl repeats: the horns, and the clouds on its shoulders and hips.",
  palette: {
    fur: { color: "#f3ead6", finish: "matte" },
    son: { color: "#b80f0a", finish: "gloss" },
    gold: { color: "#e2950a", finish: "armor" },
    dao: { color: "#ee6d93", finish: "armor" },
    mai: { color: "#ffd415", finish: "armor" },
    bark: { color: "#4a2c1f", finish: "matte" },
    leaf: { color: "#2c8230", finish: "armor" },
    glaze: { color: "#f6f6f0", finish: "gloss" },
    cobalt: { color: "#1f4fa8", finish: "gloss" },
    ink: { color: "#1a0f12", finish: "matte" },
    wine: { color: "#4d0d18", finish: "matte" },
    eye: { color: "#fffbe6", finish: "glow" },
    iris: { color: "#f0a41c", finish: "glow" },
    lamp: { color: "#ff5a1f", finish: "glow" },
  },
  parts: [
    // --- the face ---
    {
      name: "skull",
      bone: "head",
      shape: "free",
      color: "fur",
      mesh: free(
        shell([
          [-3, 20, 17, 2],
          [2, 29, 24, 2],
          [9, 34, 28, 2],
          [17, 33, 28, 1.6],
          [24, 25, 22, 1],
          [28, 12, 11, 0.6],
        ]),
      ),
    },

    { name: "eyeball", bone: "head", shape: "free", color: "fur", mesh: both((s) => cap(at(s), 7.7, [0.4 * s, 0, 1], 88)) },
    { name: "eye", bone: "head", shape: "free", color: "eye", mesh: both((s) => cap(at(s), 8.1, [0.24 * s, 0, 1], 59)) },
    { name: "iris", bone: "head", shape: "free", color: "iris", mesh: both((s) => cap(at(s), 8.2, look(s), 45)) },
    { name: "pupil", bone: "head", shape: "free", color: "ink", mesh: both((s) => cap(at(s), 8.3, look(s), 37)) },
    {
      name: "glint",
      bone: "head",
      shape: "free",
      color: "eye",
      mesh: free(
        group(
          ...[1, -1].flatMap((s) => {
            const [x, y, z] = look(s);
            return [cap(at(s), 8.45, [x + 0.24, y + 0.26, z], 12), cap(at(s), 8.45, [x - 0.26, y - 0.3, z], 6.5)];
          }),
        ),
      ),
    },

    { name: "lid", bone: "head", shape: "free", color: "fur", mesh: both((s) => lid(s, 8.5, 41)) },

    { name: "muzzle", bone: "head", shape: "ball", color: "fur", size: SNOUT.size, pos: SNOUT.at },
    {
      name: "smile",
      bone: "head",
      shape: "free",
      color: "ink",
      mesh: free(
        wire(
          range(13, (_, t): Vec3 => onSnout(...upper(t))),
          0.6,
        ),
      ),
    },
    {
      name: "mouth",
      bone: "head",
      shape: "free",
      color: "wine",
      mesh: free(
        patch(0.08, 0.92, upper, (t) => lower(t, 4.6), 0.1),
        { thick: 0.8 },
      ),
    },
    { name: "tongue", bone: "head", shape: "free", color: "dao", mesh: free(patch(0.24, 0.76, (t) => lower(t, 4.3 - 2.9 * Math.sin(((t - 0.24) / 0.52) * Math.PI) ** 0.6), (t) => lower(t, 4.35), 0.4), { thick: 0.8 }) }, // prettier-ignore
    { name: "lip", bone: "head", shape: "free", color: "ink", mesh: free(wire([onSnout(0, 6), onSnout(0, 4), onSnout(0, 2.8)], 0.5)) },
    { name: "nose", bone: "head", shape: "ball", color: "dao", size: [8, 5, 4.6], pos: [0, 8, 24.4] },
    { name: "nostril", bone: "head", shape: "ball", color: "ink", size: [1.7, 1.2, 1.6], pos: [1.9, 7.4, 26.4], rot: [0, 20, 24], mirror: true },
    { name: "cheek", bone: "head", shape: "ball", color: "dao", size: [7.6, 5.4, 2.8], pos: [12.7, 7.6, 13.4], rot: [0, 46, 14], mirror: true },
    { name: "jaw", bone: "jaw", shape: "ball", color: "fur", size: [15, 8, 17], pos: [0, -0.6, 11.4] },
    {
      name: "beard",
      bone: "jaw",
      shape: "free",
      color: "son",
      mesh: free(
        group(
          tuft([0, -3, 15], [0, -1, 0.34], [0, 0, 1], 13.5, 6.4, 5),
          ...each([1, -1], (s) => tuft([s * 3, -2.6, 14], [s * 0.36, -1, 0.2], [s * 0.3, 0, 1], 10.5, 5.4, 4.4)),
        ),
      ),
    },

    // --- horns, ears, fur ---
    { name: "horn", bone: "head", shape: "free", color: "gold", mesh: free(horn(0, 1, 20)), mirror: true },
    {
      name: "ribbon",
      bone: "head",
      shape: "free",
      color: "son",
      mesh: free(group(horn(0.1, 0.16, 3, 0.7), horn(0.34, 0.39, 3, 0.7), horn(0.56, 0.6, 3, 0.7))),
      mirror: true,
    },
    { name: "ear", bone: "head", shape: "ball", color: "fur", size: [20, 9.4, 5], pos: [21, 6.4, -1], rot: [0, 8, -26], mirror: true },
    { name: "earin", bone: "head", shape: "ball", color: "dao", size: [14, 5.8, 3], pos: [21.4, 6.2, 1], rot: [0, 8, -26], mirror: true },
    { name: "forelock", bone: "head", shape: "free", color: "fur", mesh: free(wool([[[0, 28.6, 3], 6], [[-5, 27, 4.4], 4.4], [[5, 27, 4.4], 4.4], [[0, 31.6, -2.6], 5]])) }, // prettier-ignore
    { name: "wool", bone: "head", shape: "free", color: "fur", mirror: true, mesh: free(wool([[[14.6, 1.4, 4], 5.4], [[10.6, -4, 5], 5], [[16.4, 7, -3], 5.4], [[13, -2, -3], 6]])) }, // prettier-ignore
    { name: "peach", bone: "head", shape: "free", color: "dao", pos: [0, 25.4, 12.4], rot: [-30, 0, 0], mesh: free([{ geometry: petals(5.6) }, { geometry: heart(3.6), color: "mai" }]), weld: "skull" }, // prettier-ignore

    { name: "ruff", bone: "neck", shape: "ball", color: "fur", size: [22, 24, 23], pos: [0, 1.5, -0.5] },

    { name: "breast", bone: "chest", shape: "ball", color: "fur", size: [27, 27, 27], pos: [0, 0.6, -1] },
    { name: "collar", bone: "chest", shape: "ring", axis: "z", color: "son", r: 11.4, thick: 2.2, pos: [0, 2.4, 7.6], rot: [-14, 0, 0] },
    { name: "bell", bone: "chest", shape: "ball", color: "gold", size: [10, 10, 9], pos: [0, -8.6, 13] },
    { name: "bellslit", bone: "chest", shape: "box", color: "ink", size: [7, 1.4, 2], chamfer: 0.4, pos: [0, -10.4, 16.6], rot: [24, 0, 0] },

    // --- what it carries ---
    {
      name: "rump",
      bone: "hips",
      shape: "lathe",
      axis: "z",
      color: "fur",
      sides: 20,
      profile: [
        [0, -16],
        [6, -15],
        [11, -12.4],
        [13.9, -8],
        [13.9, 9],
        [12, 13],
        [0, 14],
      ],
      pos: [0, 1.5, 0],
    },
    { name: "blanket", bone: "hips", shape: "free", color: "son", mesh: free(blanket) },
    { name: "trim", bone: "hips", shape: "free", color: "gold", mesh: free(trim, { thick: 1.8 }), mirror: true },
    {
      name: "pot",
      bone: "hips",
      shape: "lathe",
      color: "glaze",
      sides: 20,
      profile: [
        [0, 14],
        [6.4, 14],
        [7, 16],
        [9.8, 20],
        [9.4, 24],
        [8.4, 25.4],
        [0, 25.4],
      ],
    },
    { name: "potbase", bone: "hips", shape: "cyl", color: "gold", r: 8.4, h: 2.4, sides: 20, bevel: 0.6, pos: [0, 15.4, 0] },
    { name: "potrim", bone: "hips", shape: "ring", axis: "y", color: "cobalt", r: 8.7, thick: 1.3, pos: [0, 25.2, 0] },
    {
      name: "potpaint",
      bone: "hips",
      shape: "free",
      color: "cobalt",
      mesh: free(group(...range(4, (i) => put(put(light(4.2), [0, 21, 9.1], [6, 0, 0]), [0, 0, 0], [0, i * 90 + 45, 0])))),
    },
    { name: "soil", bone: "hips", shape: "ball", color: "leaf", size: [15, 5, 15], pos: [0, 25.4, 0] },
    { name: "trunk", bone: "hips", shape: "tube", color: "bark", path: TRUNK, r: [3.2, 2.8, 2.5, 2, 1.3] },
    ...TWIGS.map((path, i) => ({ name: `twig${i + 1}`, bone: "hips", shape: "tube", color: "bark", path, r: [1.6, 1.3, 0.9] }) as const),
    { name: "blossom", bone: "hips", shape: "free", color: "mai", mesh: bouquet(FLOWERS) },
    {
      name: "leaves",
      bone: "hips",
      shape: "free",
      color: "leaf",
      mesh: free(group(...LEAVES.map(([p, d, l]) => tuft(p, d, [0, 1, 0.3], l, 4.4, 1.8)))),
    },
    // The lamp.
    { name: "string", bone: "hips", shape: "tube", color: "gold", path: [[-14.4, 45, -1.6], [-17.4, 41, 1], [-17.4, 35, 1]], r: 0.7 }, // prettier-ignore
    { name: "lamp", bone: "hips", shape: "ball", color: "lamp", size: [11, 10, 11], pos: [-17.4, 29.6, 1] },
    { name: "lampcap", bone: "hips", shape: "cyl", color: "gold", r: 3.2, h: 1.8, sides: 12, pos: [-17.4, 34.4, 1] },
    { name: "lampfoot", bone: "hips", shape: "cyl", color: "gold", r: 3.2, h: 1.8, sides: 12, pos: [-17.4, 24.8, 1] },
    { name: "lamptassel", bone: "hips", shape: "cyl", color: "son", r: 2, r2: 1, h: 6, sides: 10, pos: [-17.4, 21.4, 1] },

    // --- the wall of the vase: you see it only when it is one ---
    { name: "vasefront", bone: "neck", shape: "free", color: "glaze", mesh: free(bowl) },
    { name: "vaseband", bone: "neck", shape: "free", color: "cobalt", mesh: free(group(...[6.4, 16.4].map((y) => wire(range(8, (i) => onFront(y, -77 + i * 22, 0.2)), 0.7)))) }, // prettier-ignore
    { name: "luck", bone: "neck", shape: "box", color: "son", size: [10.6, 10.6, 1.6], chamfer: 0.4, pos: [0, 11.7, 21], rot: [0, 0, 45] },
    { name: "luckflower", bone: "neck", shape: "free", color: "mai", pos: [0, 11.7, 21.6], mesh: free(put(light(4.4), [0, 0, 0], [0, 0, 180])) },
    { name: "vaseback", bone: "chest", shape: "free", color: "glaze", mesh: free(group(dish, new BoxGeometry(5, 5, 9).translate(0, 0.5, -17))) },
    { name: "backpaint", bone: "chest", shape: "free", color: "cobalt", mesh: free(put(put(light(6.4), [0, 0, 0], [0, 180, 0], [1, 1, 0.5]), onBack(0, 0, 0.3))) }, // prettier-ignore
    ...(["fore", "hind"] as const).flatMap(
      (leg) =>
        [
          {
            name: `${leg}stave`,
            bone: `${leg}Leg.L`,
            shape: "free",
            color: "glaze",
            mesh: free(group(stave(leg), new BoxGeometry(6, 6, 6).translate(-2.9, 2, 0)), { thick: 1.2 }),
          },
          {
            name: `${leg}paint`,
            bone: `${leg}Leg.L`,
            shape: "free",
            color: "cobalt",
            mesh: free(
              group(
                put(put(light(6.4), [0, 0, 0], [0, 90, 0], [1, 1, 0.5]), onStave(leg, 0, 0, 0.9)),
                ...BAND.map((y) =>
                  wire(
                    range(4, (i) => onStave(leg, y, -12 + i * 8, 0.9)),
                    0.8,
                  ),
                ),
              ),
            ),
          },
        ] as const,
    ),

    // --- the tail: one proud tuft ---
    { name: "tailroot", bone: "tail1", shape: "cyl", axis: "z", color: "fur", r: 3.6, h: 16, sides: 14, pos: [0, 0.8, -2.6], rot: [17, 0, 0] },
    { name: "tailband", bone: "tail2", shape: "ball", color: "gold", size: [8, 8, 8] },
    { name: "tailmid", bone: "tail2", shape: "cyl", axis: "z", color: "fur", r: 3.6, h: 10, sides: 14, pos: [0, 2.5, -4], rot: [32, 0, 0] },
    {
      name: "tailtuft",
      bone: "tail3",
      shape: "free",
      color: "fur",
      mesh: free(
        group(
          tuft([0, -3, 1], [0, 1, -0.5], [1, 0, 0], 15, 8, 8),
          ...each([-1, 1], (s) => tuft([s * 1.4, -2.6, 0], [s * 0.5, 0.8, -0.7], [1, 0, 0], 11.5, 6.4, 5)),
          tuft([0, -2, 0], [0, 0.35, -1], [1, 0, 0], 11, 6.4, 5),
        ),
      ),
    },

    // --- legs: fur with a cloud on it, a red band, split hooves ---
    ...(["fore", "hind"] as const).flatMap((leg) => {
      const deep = leg === "fore" ? 15 : 17;
      return [
        {
          name: `${leg}thigh`,
          bone: `${leg}Leg.L`,
          shape: "free",
          color: "fur",
          pos: [2, 0, 0],
          mesh: free(
            shell([
              [-9, 9, deep * 0.78],
              [-3, 11, deep],
              [3, 10.6, deep],
              [8, 6, deep * 0.6],
            ]),
          ),
        },
        { name: `${leg}cloud`, bone: `${leg}Leg.L`, shape: "free", color: "gold", mesh: free(wire(scroll(8, 6), 1.1, 0.8)) },
        { name: `${leg}hem`, bone: `${leg}Leg.L`, shape: "free", color: "fur", pos: [2, 0, 0], mesh: free(hem(-6.6, 8, deep * 0.76, 10, 6, 0.4)) },
        { name: `${leg}stocking`, bone: `${leg}Shin.L`, shape: "cyl", color: "fur", r: 4, r2: 3.8, h: 12, sides: 14, pos: [0.8, -5, 0] },
        { name: `${leg}band`, bone: `${leg}Paw.L`, shape: "cyl", color: "son", r: 5, h: 2.6, sides: 16, bevel: 0.6, pos: [0.8, 0.6, 0] },
        { name: `${leg}hoof`, bone: `${leg}Paw.L`, shape: "loft", color: "gold", corner: 0.3, rings: [{ y: -5, w: 5.2, d: 13, z: 1.6 }, { y: -2.6, w: 5, d: 11.6, z: 1 }, { y: 0.2, w: 4.2, d: 8.8 }], pos: [-1.9, 0, 0], copies: { n: 2, step: [5.4, 0, 0] } }, // prettier-ignore
      ] as const;
    }),
  ],
  forms: {
    vase: {
      what: "A round porcelain vase with two golden handles and a mai tree in flower, as it stands in every house at Tet.",
      mould: [
        // the belly
        {
          shape: "free",
          mesh: free(
            shell(
              [
                [0, 32, 24, 1.5],
                [5, 38, 30, 1.5],
                [12, 48, 41, 1.5],
                [20, 61, 49, 1.5],
                [28, 62, 49, 1.5],
                [36, 51, 42, 1],
                [42, 38, 33, -1],
                [46, 22, 22, -3],
              ],
              2,
              24,
            ),
          ),
        },
        // its neck
        { shape: "lathe", sides: 20, profile: [[0, 0], [7, 0], [9.8, 6], [9, 12], [0, 12]], pos: [0, 45, -3] }, // prettier-ignore
        // the tree: a round plate for each flower, on the same bent trunk
        {
          shape: "free",
          mesh: free(
            group(
              ...FLOWERS.map(([p, r]) => turned(plate(r), p)),
              wire(TRUNK, 2.4, 1.3),
              ...TWIGS.map((path) => wire(path, 1.5, 0.9)),
              new SphereGeometry(6, 10, 7).translate(-17.4, 29.6, 1),
              wire(
                [
                  [-17.4, 24, 1],
                  [-17.4, 41, 1],
                  [-14.4, 45, -1.6],
                ],
                1.6,
              ),
            ),
          ),
          pos: [0, 31, -3],
        },
        // the handles
        { shape: "ring", axis: "z", r: 10.5, thick: 5, pos: [17.5, 42, 0], rot: [0, 18, 0], mirror: true },
      ],
      joints: {
        tail3: { at: [0, 18, 4], when: 0 },
        tail2: { at: [0, 20, 2], when: 0.06 },
        tail1: { at: [0, 20, -2], when: 0.12 },
        // Each leg steps aside, turns round, and shows the piece of the wall that was hidden in the body.
        "foreLeg.L": { at: [21.9, 23, 4.6], turn: [0, 137, -14], via: [32, 0, 0], when: 0.214 },
        "foreShin.L": { at: [11, 16, 4], turn: [0, 142, 0], when: 0.214 },
        "forePaw.L": { at: [14, 5, 10], turn: [0, 40, 0], when: 0.214 },
        // The tree rises, pot and blanket and all, and comes down into the vase like a stopper. The chest and the hind legs hang
        // from the hips, so their "via" takes the same way back: they stay down.
        "hindLeg.L": { at: [23.3, 20.5, -5], turn: [0, -142, -10], via: [24, -46, -8], when: 0.334 },
        "hindShin.L": { at: [6, 12, -9], turn: [0, -142, 0], when: 0.334 },
        "hindPaw.L": { at: [14, 5, -10], turn: [0, 140, 0], when: 0.334 },
        hips: { at: [0, 31, -3.6], via: [0, 46, 0], when: 0.334 },
        chest: { at: [0, 20, -1.5], via: [0, -46, 0], when: 0.334 },
        // The head goes in under the tree, and the neck turns the front of the vase upside down before its face.
        // 178, not 180: the head turns back by as much, and at 180 it takes the long way round and stands on its horns.
        neck: { at: [0, 37, 5], turn: [0, 0, 178], via: [0, 24, 0], when: 0.214 },
        head: { at: [0, 15, -6.5], turn: [16, 0, 0], when: 0.214 },
        jaw: { at: [0, 25, -10], when: 0.214 },
      },
      peek: { neck: [12, 0, 0], head: [-12, 0, 0] },
    },
  },
});
