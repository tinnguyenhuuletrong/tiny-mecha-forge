import { defineModule, range } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

/** One wheel: a dark tyre with thick lugs in arrows, mud between them, a rusty rim and a hub with bolts. */
const wheel = (name: string, r: number, half: number, at: Vec3, lugs: number) => {
  const [x, y, z] = at;
  const k = r / 14.6; // the big wheel is the pattern, the small one the same drawing
  const floor = r - 1.9 * k;
  const step: Vec3 = [360 / lugs, 0, 0];
  const lug = (side: 1 | -1) => ({
    name: `${name}-lug-${side > 0 ? "out" : "in"}`,
    shape: "box" as const,
    color: "tyre" as const,
    size: [half * 1.16, 3.2 * k, 3.5 * k] as Vec3,
    chamfer: 0.4 * k,
    // the two halves of an arrow, half a step apart, as on a real field tyre
    pos: [
      x + side * half * 0.52,
      y + (r - 1.6 * k) * Math.cos(side > 0 ? 0 : Math.PI / lugs),
      z + (r - 1.6 * k) * Math.sin(side > 0 ? 0 : Math.PI / lugs),
    ] as Vec3,
    rot: [side > 0 ? 0 : 180 / lugs, side * 32, 0] as Vec3,
    copies: { n: lugs, orbit: step, orbitAt: at },
  });
  return [
    {
      name: `${name}-tyre`,
      shape: "lathe" as const,
      color: "tyre" as const,
      axis: "x" as const,
      sides: 28,
      pos: at,
      profile: [
        [0, -half * 0.8],
        [r * 0.6, -half],
        [floor * 0.94, -half],
        [floor, -half * 0.72],
        [floor, half * 0.72],
        [floor * 0.94, half],
        [r * 0.68, half * 1.04],
        [r * 0.6, half * 0.86],
        [r * 0.57, 0],
        [0, 0],
      ] as Vec2[],
    },
    { name: `${name}-mud`, shape: "cyl" as const, color: "mud" as const, axis: "x" as const, r: floor + 0.4 * k, h: half * 0.94, sides: 28, pos: at },
    lug(1),
    lug(-1),
    // clods that dried on the wall of the tyre
    ...range(3, (i) => ({
      name: `${name}-clod-${i}`,
      shape: "ball" as const,
      color: "mud" as const,
      size: [1.6 * k, (3.4 - i * 0.5) * k, (6.4 - i * 1.6) * k] as Vec3,
      pos: [x + half * 0.99, y + Math.cos(2 + i * 1.15) * r * 0.76, z + Math.sin(2 + i * 1.15) * r * 0.76] as Vec3,
      rot: [115 + i * 66, 0, 0] as Vec3,
    })),
    {
      name: `${name}-rim`,
      shape: "lathe" as const,
      color: "rim" as const,
      axis: "x" as const,
      sides: 24,
      pos: at,
      profile: [
        [0, -half * 0.94],
        [r * 0.56, -half * 1.03],
        [r * 0.56, 0],
        [r * 0.62, 0],
        [r * 0.62, half * 1.06],
        [r * 0.54, half * 1.08],
        [r * 0.47, half * 0.52],
        [r * 0.27, half * 0.46],
        [r * 0.24, half * 0.86],
        [0, half * 0.86],
      ] as Vec2[],
    },
    {
      name: `${name}-hub`,
      shape: "cyl" as const,
      color: "hub" as const,
      axis: "x" as const,
      r: r * 0.17,
      r2: r * 0.13,
      h: half * 0.3,
      sides: 12,
      bevel: 0.3,
      pos: [x + half * 0.98, y, z] as Vec3,
    },
    {
      name: `${name}-bolt`,
      shape: "cyl" as const,
      color: "steel" as const,
      axis: "x" as const,
      r: 0.85 * k,
      h: 1.2,
      sides: 6,
      pos: [x + half * 0.52, y + r * 0.37, z] as Vec3,
      copies: { n: 6, orbit: [60, 0, 0] as Vec3, orbitAt: at },
    },
  ];
};

const REAR: Vec3 = [7.4, 14.7, -18];
const FRONT: Vec3 = [6, 9.1, 27];

export default defineModule({
  name: "field-tyre",
  title: "Field tyres",
  concept:
    "The wheels of an old tractor: a tall one behind that never gets stuck, a small one in front that steers, and half the field between the lugs.",
  fits: ["tank-wheel"],
  size: "L",
  effects: [{ play: "tyre-rooster", on: ["tank-drive", "tank-ram"], at: [7.4, 2, -29], toward: [0, 0.55, -1] }],
  palette: {
    rim: { color: "#a8502a", finish: "matte" },
    hub: "@second",
    tyre: { color: "#2b2f36", finish: "matte" },
    mud: { color: "#6b4a2f", finish: "matte" },
    steel: { color: "#9aa3ab", finish: "metal" },
  },
  parts: [
    { name: "beam", shape: "box", color: "tyre", size: [4, 5, 48], pos: [-0.5, 10.5, 4.6], chamfer: 0.8, note: "carries both wheels" },
    { name: "stub", shape: "cyl", color: "steel", axis: "x", r: 1.8, h: 3, pos: [1.4, FRONT[1], FRONT[2]], sides: 12 },
    ...wheel("rear", 14.6, 7, REAR, 11),
    ...wheel("front", 9, 4.4, FRONT, 9),
  ],
});
