import { BoxGeometry } from "three";
import { BEAST } from "../bodies/beast.ts";
import { hem, heart, petals, shell, tuft } from "../parts/tet.ts";
import { defineCreature } from "../src/body.ts";
import { each, free, group, hull, put, range, sheet, skin, warp } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

const unit = ([x, y, z]: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
/** A piece of a ball round `c`: what you see within `deg` degrees of `dir`. An eye is five of these, one over the other. */
const cap = (c: Vec3, r: number, dir: Vec3, deg: number) => {
  const [x, y, z] = unit(dir),
    side = unit(Math.abs(y) > 0.9 ? [1, 0, 0] : [z, 0, -x]),
    up: Vec3 = [y * side[2] - z * side[1], z * side[0] - x * side[2], x * side[1] - y * side[0]];
  return hull(
    [0, 0.35, 0.7, 1].flatMap((k) =>
      range(k ? 16 : 1, (i): Vec3 => {
        const b = (i / 16) * Math.PI * 2,
          a = (deg * k * Math.PI) / 180,
          s = Math.sin(a) * Math.cos(b),
          u = Math.sin(a) * Math.sin(b),
          f = Math.sqrt(Math.max(0, 1 - s * s - u * u));
        return [0, 1, 2].map((n) => c[n]! + r * ((n ? (n === 1 ? y : z) : x) * f + side[n]! * s + up[n]! * u)) as unknown as Vec3;
      }),
    ),
  );
};
// Both eyes look at the same thing: you. One lid hangs lower than the other, and that is the whole character.
const EYE: Vec3 = [8.2, 15.5, 11.6];
const at = (s: number): Vec3 => [EYE[0] * s, EYE[1], EYE[2]],
  look = (s: number): Vec3 => [-0.1 * s - 0.1, -0.02, 1],
  both = (make: (s: number) => ReturnType<typeof cap>) => free(group(make(1), make(-1)));
const lid = (s: number, r: number, extra: number) => cap(at(s), r, [0.22 * s, 1, 0.22], (s > 0 ? 52 : 63) + extra);

/** The corners of the mouth go up, the left one more. */
const grin = (g: ReturnType<typeof shell>) => warp(g, ([x, y, z]) => [x, y + 4.6 * (Math.abs(x) / 11) ** 2 + x * 0.09, z]);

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
const blanket = sheet((u, v) => over((u - 0.5) * 2 * drop(v), v, 14.4), 14, 18);
const trim = sheet((u, v) => over(drop(v) - 9 + 11 * u, v, 14.7), 2, 18);

// The peach tree, trained in a curve as the gardeners of Nhật Tân do it.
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
  [[18, 44, -3], 7],
  [[11, 39.6, 3], 5.6],
  [[-18, 49, -3], 7],
  [[-11, 43.4, 2.6], 5.8],
  [[3, 53, -21.5], 7],
  [[5.4, 48, -14.6], 5.4],
  [[14, 60, -9], 7],
  [[8, 54, -3.6], 6],
  [[-11, 64, -10], 7],
  [[-5, 57, -4.4], 6],
  [[1, 57.5, -9], 7],
  [[1.4, 48.4, -0.4], 6],
];
/** Each blossom looks away from the middle of the tree. */
const facing = ([x, y, z]: Vec3): Vec3 => {
  const [a, b, c] = unit([x, (y - 45) * 0.8, z + 7]);
  return [(-Math.atan2(b, Math.hypot(a, c)) * 180) / Math.PI, (Math.atan2(a, c) * 180) / Math.PI, 0];
};
/** Turns by the left hand first, then up: the two angles of `facing`. */
const turned = (g: ReturnType<typeof petals>, p: Vec3) => {
  const [up, left] = facing(p);
  return put(put(g, [0, 0, 0], [up, 0, 0]), p, [0, left, 0]);
};
const bouquet = (list: readonly Flower[]) =>
  free([
    { geometry: group(...list.map(([p, r]) => turned(petals(r), p))) },
    { geometry: group(...list.map(([p, r]) => turned(cap([0, 0, -0.3 * r], r * 0.52, [0, 0, 1], 50), p))), color: "gold" },
  ]);
const LEAVES: [Vec3, Vec3, number][] = [
  [[16, 42.6, -2], [1, 0.5, 0.8], 9],
  [[-16, 47, -2], [-1, 0.2, 0.9], 9],
  [[12.6, 58, -9], [1, 0.9, -0.5], 8],
  [[-9.6, 62, -10], [-0.9, 0.8, 0.6], 8],
  [[3, 51, -19], [0.8, 0.5, -1], 8],
];

export default defineCreature(BEAST, {
  name: "dinh-mui",
  title: "Đinh Mùi",
  concept:
    "The goat of the lunar year 2027. On the last afternoon of the year somebody tied the best peach tree of the market on its back, in its blue and white Bát Tràng pot, with a lantern so that it finds the way in the dark: Đinh is the fire of a lamp. It was the wrong animal to ask. One branch is already in its mouth, and it is not sorry at all. It walks beside the lion Giao Thừa, in the same red silk and gold. One curl repeats: the horns, and the clouds on its shoulders and hips.",
  palette: {
    fur: { color: "#f3ead6", finish: "matte" },
    son: { color: "#b80f0a", finish: "gloss" },
    gold: { color: "#e2950a", finish: "armor" },
    dao: { color: "#ee6d93", finish: "armor" },
    mai: { color: "#f7c800", finish: "armor" },
    bark: { color: "#4a2c1f", finish: "matte" },
    leaf: { color: "#2c8230", finish: "armor" },
    glaze: { color: "#f6f6f0", finish: "gloss" },
    cobalt: { color: "#1f4fa8", finish: "gloss" },
    ink: { color: "#1a0f12", finish: "matte" },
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
    { name: "liner", bone: "head", shape: "free", color: "ink", mesh: both((s) => cap([at(s)[0], at(s)[1], at(s)[2] - 0.7], 7.6, [0, 0, 1], 88)) },
    { name: "eye", bone: "head", shape: "free", color: "eye", mesh: both((s) => cap(at(s), 7.2, [0, 0, 1], 80)) },
    { name: "iris", bone: "head", shape: "free", color: "iris", mesh: both((s) => cap(at(s), 7.4, look(s), 41)) },
    { name: "pupil", bone: "head", shape: "free", color: "ink", mesh: both((s) => cap(at(s), 7.6, look(s), 29)) },
    {
      name: "glint",
      bone: "head",
      shape: "free",
      color: "eye",
      mesh: free(
        group(
          ...[1, -1].flatMap((s) => {
            const [x, y, z] = look(s);
            return [cap(at(s), 7.85, [x + 0.24, y + 0.2, z], 11), cap(at(s), 7.85, [x - 0.24, y - 0.26, z], 6)];
          }),
        ),
      ),
    },
    { name: "lash", bone: "head", shape: "free", color: "ink", mesh: both((s) => lid(s, 7.95, 5)) },
    { name: "lid", bone: "head", shape: "free", color: "son", mesh: both((s) => lid(s, 8.25, 0)) },
    // The brows: the left one goes up. "Who, me?"
    {
      name: "brow",
      bone: "head",
      shape: "free",
      color: "fur",
      mesh: free(
        group(tuft([1.8, 25.4, 13], [1, 0.3, -0.3], [0, 0.3, 1], 18, 7.6, 5.4), tuft([-1.8, 24, 13.4], [-1, -0.1, -0.3], [0, 0.3, 1], 17, 7.4, 5.4)),
      ),
    },
    {
      name: "muzzle",
      bone: "head",
      shape: "free",
      color: "fur",
      mesh: free(
        grin(
          shell([
            [0.4, 20, 17, 17],
            [3.4, 23, 20.4, 17.4],
            [7.4, 20.4, 19.4, 16.4],
            [10.8, 13, 14, 14.4],
          ]),
        ),
      ),
    },
    { name: "mouth", bone: "head", shape: "free", color: "ink", mesh: free(grin(shell([[-4.4, 16, 13, 14.6], [1.6, 18.4, 15.4, 16.4]]))) }, // prettier-ignore
    {
      name: "teeth",
      bone: "head",
      shape: "free",
      color: "eye",
      mesh: free(group(...each([-2.1, 2.1], (x) => put(new BoxGeometry(3.9, 5, 2.2), [x, -0.7, 23.4], [6, x * 3, 0])))),
      note: "the two big teeth of a goat that has eaten well",
    },
    { name: "nose", bone: "head", shape: "ball", color: "dao", size: [10.4, 6, 5.4], pos: [0, 9.4, 25.2] },
    { name: "nostril", bone: "head", shape: "ball", color: "ink", size: [2.6, 1.6, 2], pos: [2.5, 8.6, 27.4], rot: [0, 20, 24], mirror: true },
    { name: "cheek", bone: "head", shape: "ball", color: "dao", size: [7.4, 5.4, 2.4], pos: [14.2, 6.6, 11], rot: [0, 58, 0], mirror: true },
    {
      name: "jaw",
      bone: "jaw",
      shape: "free",
      color: "fur",
      mesh: free(
        grin(
          shell([
            [-4.6, 12, 12, 11],
            [-2, 18, 17.4, 12.6],
            [0.6, 19.4, 18.4, 13.4],
            [1.4, 17.6, 16.6, 13.4],
          ]),
        ),
      ),
    },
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
    // The branch it was not allowed to eat.
    { name: "twig", bone: "jaw", shape: "tube", color: "bark", path: [[1, 2.4, 18.4], [8, 2.6, 19.4], [15, 5.6, 19.6], [21, 11, 18.6]], r: [1.2, 1.2, 1, 0.8] }, // prettier-ignore
    { name: "twigflower", bone: "jaw", shape: "free", color: "dao", mesh: free([{ geometry: group(put(petals(7.4), [22, 12, 19.6], [-14, 14, 10]), put(petals(5.2), [13.4, 5.2, 21], [6, 8, 40])) }, { geometry: group(put(heart(4.6), [22, 12, 19.6], [-14, 14, 10]), put(heart(3.2), [13.4, 5.2, 21], [6, 8, 40])), color: "gold" }]) }, // prettier-ignore
    { name: "twigleaf", bone: "jaw", shape: "free", color: "leaf", mesh: free(tuft([16.4, 6.6, 19.4], [0.75, -0.8, 0.1], [0, 0.3, 1], 9.5, 4.8, 2)) },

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
    {
      name: "ear",
      bone: "head",
      shape: "free",
      color: "fur",
      mesh: free(tuft([14, 9.6, -1], [1, -0.55, 0.05], [0.2, 0.4, 1], 19, 11, 4.4)),
      mirror: true,
    },
    {
      name: "earin",
      bone: "head",
      shape: "free",
      color: "dao",
      mesh: free(tuft([16, 8.8, 0.6], [1, -0.55, 0.05], [0.2, 0.4, 1], 13, 6.8, 4.4)),
      mirror: true,
    },
    {
      name: "forelock",
      bone: "head",
      shape: "free",
      color: "fur",
      mesh: free(group(...each([-1, 0, 1], (s) => tuft([s * 3, 26, 2], [s * 0.45, 1, 0.45], [0, -0.3, 1], s ? 11 : 14, 7.4, 5)))),
    },
    {
      name: "mane",
      bone: "head",
      shape: "free",
      color: "fur",
      mirror: true,
      mesh: free(
        group(
          ...range(5, (_, t) => {
            const a = ((-78 + 66 * t) * Math.PI) / 180,
              x = Math.cos(a),
              y = Math.sin(a);
            return tuft([x * 12, 9 + y * 11, 1], [x, y, -0.2], [0.3 * x, 0, 1], 12.5, 9, 5);
          }),
        ),
      ),
    },
    { name: "mai", bone: "head", shape: "free", color: "mai", pos: [0, 26, 11.6], rot: [-34, 0, 0], mesh: free([{ geometry: petals(6) }, { geometry: heart(3.8), color: "son" }]), weld: "skull" }, // prettier-ignore

    { name: "throat", bone: "neck", shape: "ball", color: "fur", size: [22, 24, 23], pos: [0, 1.5, -0.5] },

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
      mesh: free(group(...range(4, (i) => put(put(petals(4), [0, 21, 9.1], [6, 0, 0]), [0, 0, 0], [0, i * 90 + 45, 0])))),
    },
    { name: "soil", bone: "hips", shape: "ball", color: "leaf", size: [15, 5, 15], pos: [0, 25.4, 0] },
    { name: "trunk", bone: "hips", shape: "tube", color: "bark", path: TRUNK, r: [3.2, 2.8, 2.5, 2, 1.3] },
    ...TWIGS.map((path, i) => ({ name: `twig${i + 1}`, bone: "hips", shape: "tube", color: "bark", path, r: [1.6, 1.3, 0.9] }) as const),
    { name: "blossom", bone: "hips", shape: "free", color: "dao", mesh: bouquet(FLOWERS) },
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

    // --- the tail: one proud tuft ---
    { name: "tailroot", bone: "tail1", shape: "tube", color: "fur", path: [[0, -3, 7], [0, 0, 0], [0, 3, -10]], r: 3.4 }, // prettier-ignore
    { name: "tailband", bone: "tail2", shape: "ball", color: "gold", size: [8, 8, 8] },
    { name: "tailmid", bone: "tail2", shape: "tube", color: "fur", path: [[0, 0, 0], [0, 5, -8]], r: 3.6, straight: true }, // prettier-ignore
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
        { name: `${leg}cloud`, bone: `${leg}Leg.L`, shape: "tube", color: "gold", path: scroll(8, 6), r: 0.95 },
        { name: `${leg}hem`, bone: `${leg}Leg.L`, shape: "free", color: "fur", pos: [2, 0, 0], mesh: free(hem(-6.6, 8, deep * 0.76, 10, 6, 0.4)) },
        { name: `${leg}shin`, bone: `${leg}Shin.L`, shape: "cyl", color: "fur", r: 4, r2: 3.8, h: 12, sides: 14, pos: [0.8, -5, 0] },
        { name: `${leg}band`, bone: `${leg}Paw.L`, shape: "cyl", color: "son", r: 5, h: 2.6, sides: 16, bevel: 0.6, pos: [0.8, 0.6, 0] },
        { name: `${leg}hoof`, bone: `${leg}Paw.L`, shape: "loft", color: "gold", corner: 0.3, rings: [{ y: -5, w: 5.2, d: 13, z: 1.6 }, { y: -2.6, w: 5, d: 11.6, z: 1 }, { y: 0.2, w: 4.2, d: 8.8 }], pos: [-1.9, 0, 0], copies: { n: 2, step: [5.4, 0, 0] } }, // prettier-ignore
      ] as const;
    }),
  ],
});
