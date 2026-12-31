import { defineModule, polygon, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// Room for size L on "tank-wheel" (tracks or wheels, on both sides): x -10 to 16, y 0 to 30, z -40 to 40.
// +x points away from the tank, +z is forward, y = 0 is the ground. The inner side is at x = 0.
/** One drum on its side: the skin looks outward, the belly of the drum is the tyre. */
const drum = (name: string, r: number, z: number) => {
  const at = (x: number): Vec3 => [x, r, z];
  return [
    {
      name: `${name}body`,
      shape: "lathe" as const,
      color: "lacquer" as const,
      axis: "x" as const,
      sides: 28,
      profile: [
        [0, 0],
        [r * 0.86, 0],
        [r * 0.96, 3],
        [r, 7],
        [r * 0.96, 11],
        [r * 0.86, 14],
        [0, 14],
      ] as [number, number][],
      pos: at(0),
    },
    { name: `${name}hoop`, shape: "ring" as const, color: "gold" as const, axis: "x" as const, r: r * 0.92, thick: 1.5, pos: at(2.4) },
    { name: `${name}hoopout`, shape: "ring" as const, color: "gold" as const, axis: "x" as const, r: r * 0.92, thick: 1.5, pos: at(11.4) },
    { name: `${name}skin`, shape: "cyl" as const, color: "skin" as const, axis: "x" as const, r: r * 0.84, h: 2, sides: 28, pos: at(14) },
    // brass tacks hold the skin
    ...range(14, (i) => {
      const a = ((i + 0.5) / 14) * Math.PI * 2;
      return {
        name: `${name}tack${i}`,
        shape: "cyl" as const,
        color: "gold" as const,
        axis: "x" as const,
        r: 0.85,
        h: 1.4,
        sides: 6,
        pos: [14.9, r + Math.sin(a) * r * 0.74, z + Math.cos(a) * r * 0.74] as Vec3,
      };
    }),
    {
      name: `${name}star`,
      shape: "plate" as const,
      color: "bronze" as const,
      outline: polygon(14, r * 0.6, 0.42),
      depth: 1.4,
      bevel: 0.2,
      pos: at(15.1),
      rot: [0, 90, 0] as Vec3,
      note: "the sun of the bronze drums, the same as on his chest",
    },
    { name: `${name}sun`, shape: "ball" as const, color: "lacquer" as const, size: [2, r * 0.36, r * 0.36] as Vec3, pos: at(15) },
  ];
};

export default defineModule({
  name: "trong-hoi",
  title: "Trống hội",
  concept: "Festival drums that roll: the big one behind, the small one in front, hung on one bamboo pole. Every turn of the wheels is a beat.",
  fits: ["tank-wheel"],
  size: "L",
  effects: [
    { play: "nhip-trong", on: ["tank-drive"], at: [16, 14, -14], toward: [1, 0, 0], size: 0.8 },
    { play: "lan-trong", on: ["tank-drive"], at: [8, 2, -26], toward: [0.15, 0.6, -1] },
  ],
  palette: {
    lacquer: "@main",
    skin: "@second",
    gold: "@accent",
    bronze: { color: "#c98a2b", finish: "metal" },
    bamboo: { color: "#8fa63a", finish: "armor" },
    node: { color: "#5f7a24", finish: "armor" },
  },
  parts: [
    ...drum("big", 13.5, -14),
    ...drum("small", 10, 13),
    { name: "pole", shape: "cyl", color: "bamboo", axis: "z", r: 2.6, h: 50, sides: 12, pos: [-1.6, 11, 0] },
    {
      name: "polenode",
      shape: "cyl",
      color: "node",
      axis: "z",
      r: 3.1,
      h: 1.4,
      sides: 12,
      pos: [-1.6, 11, -23],
      copies: { n: 5, step: [0, 0, 11.5] },
    },
    { name: "axle", shape: "box", color: "gold", size: [9, 5, 5], chamfer: 1, pos: [-2, 11, -14], copies: { n: 2, step: [0, 0, 27] } },
  ],
});
