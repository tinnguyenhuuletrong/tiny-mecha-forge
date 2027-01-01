import { SphereGeometry } from "three";
import { defineModule, free, group, put, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { along, cord, petals, plate, teeth, tooth } from "../parts/flytrap.ts";
import type { Surf } from "../parts/flytrap.ts";

// One lobe of the open trap: u runs up the hinge, v from the hinge out to the rim. It curls toward the enemy (+z); `off` is toward the arm.
const half =
  (side: 1 | -1): Surf =>
  (u, v, off = 0) => {
    const reach = 13.6 * Math.max(0.03, u > 0 ? 1 - u ** 2.2 : 1 - Math.abs(u) ** 1.35) ** 0.62,
      from = -0.1,
      k = 1.1 / 13.6,
      a = from + k * v * reach;
    const x = (Math.sin(a) - Math.sin(from)) / k + Math.sin(a) * off,
      z = (Math.cos(from) - Math.cos(a)) / k - Math.cos(a) * off;
    return [side * Math.max(0, x), 24 * u - 1, z + 1.6 + 2.2 * u * u];
  };
const both = (make: (s: Surf, side: 1 | -1) => ReturnType<typeof plate>) => group(make(half(1), 1), make(half(-1), -1));

export default defineModule({
  name: "trapdoor",
  title: "Trapdoor",
  concept:
    "One giant flytrap leaf, held wide open: hit it, touch a trigger hair, and it is the shield that bites. Its white flower tells friends which side is safe.",
  fits: ["arm"],
  size: "L",
  palette: {
    leaf: "@main",
    flesh: "@second",
    ivory: "@accent",
    vein: { color: "#475806" },
    bog: { color: "#2b1526" },
    dew: { color: "#7df3ff", finish: "glow" },
  },
  parts: [
    { name: "strap", shape: "box", color: "bog", size: [6, 12, 5.6], chamfer: 1, pos: [0, 0, -0.6] },
    { name: "lobes", shape: "free", color: "leaf", mesh: free(both((s) => plate(s, { off: [0, -1.8], nu: 17 }))) },
    {
      name: "lining",
      shape: "free",
      color: "flesh",
      mesh: free(both((s) => plate(s, { u: [-0.9, 0.9], v: [0.03, 0.84], off: [-1.5, -2.5], nu: 13 }))),
    },
    {
      name: "veins",
      shape: "free",
      color: "ivory",
      mesh: free(
        both((s) =>
          group(
            ...range(8, (i, t) => {
              const u = -0.74 + 1.3 * t;
              return cord(
                s,
                [
                  [u, 0.08],
                  [u + 0.05, 0.4],
                  [u + 0.16 * (1 - Math.max(0, u)), 0.76],
                ],
                i % 2 ? 0.3 : 0.45,
                -2.5,
                4,
              );
            }),
          ),
        ),
      ),
    },
    {
      name: "teeth",
      shape: "free",
      color: "ivory",
      mesh: free(both((s) => teeth(s, along(8, 0.86), { long: (u) => 5.5 - 1 * Math.abs(u), r: 1.7, lean: 40, spread: 0.8, bend: 1.2, off: -0.9 }))),
    },
    {
      name: "midrib",
      shape: "tube",
      color: "leaf",
      r: [0.9, 1.9, 2.1, 1.7, 0.9],
      path: range(7, (_, t): Vec3 => [0, -24 + 46 * t, 3.4 + 2.2 * (2 * t - 1) ** 2]),
    },
    {
      name: "triggers",
      shape: "free",
      color: "bog",
      mesh: free([
        ...[1, -1].flatMap((side) =>
          (
            [
              [5.6, 1],
              [7.4, -6],
              [4.6, -11],
            ] as const
          ).flatMap(([x, y]) => [
            { geometry: tooth([side * x, y, 5], [side * -0.1, 0.25, 1], [0, 0, 0], 5, 0.7) },
            { geometry: put(new SphereGeometry(1.25, 6, 4), [side * (x - 0.6), y + 1.5, 9.6]), color: "dew" as const },
          ]),
        ),
      ]),
    },
    { name: "flower", shape: "free", color: "ivory", pos: [0, 10.4, 6], mesh: free(petals(6.6)) },
    { name: "flowerheart", shape: "ball", color: "dew", size: [3.6, 3.6, 3], pos: [0, 10.4, 6.8] },
    {
      name: "backveins",
      shape: "free",
      color: "vein",
      mesh: free(
        both((s) =>
          group(
            ...range(5, (_, t) =>
              cord(
                s,
                [
                  [-0.7 + 1.2 * t, 0.1],
                  [-0.65 + 1.2 * t, 0.5],
                  [-0.54 + 1.1 * t, 0.86],
                ],
                0.7,
                0,
                4,
              ),
            ),
          ),
        ),
      ),
    },
  ],
});
