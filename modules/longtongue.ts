import { TorusGeometry } from "three";
import { defineModule, free, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// A beetle's abdomen for a stock and receiver: segmented, each ring tucked under the next.
const BODY: [number, number, number, number][] = [
  // z, width, height, centre y
  [-9.9, 1, 1, 4],
  [-8.4, 5, 6, 4.4],
  [-5.4, 7.5, 9, 5],
  [-4.8, 6.2, 7.6, 5.2],
  [-1, 8.4, 10, 5.6],
  [-0.2, 7, 8.6, 5.8],
  [6, 8.6, 9.6, 6],
  [12, 6, 7, 5.8],
  [15, 3.4, 4, 5.5],
];
const abdomen = skin(
  BODY.map(([z, w, h, y]): Vec3[] =>
    range(10, (i): Vec3 => {
      const a = (i / 10) * Math.PI * 2;
      return [Math.cos(a) * w * 0.68, 5.5 + (y - 5.5) * 1.2 + Math.sin(a) * h * 0.66, z];
    }),
  ),
);
const coil = (z: number) => put(new TorusGeometry(3, 0.9, 8, 20), [0, 5.5, z]);

export default defineModule({
  name: "longtongue",
  title: "Longtongue",
  concept: "A rifle grown like an insect: a ringed abdomen to lean on, one long straight tongue to strike with.",
  fits: ["hand"],
  size: "M",
  hp: 70,
  hold: "gun",
  second: { at: [0, -1, 16] },
  muzzles: [[0, 5.5, 38]],
  effects: [{ play: "beetle-spit", on: "shot", color: "gold" }],
  palette: {
    shell: "@main",
    night: "@second",
    gold: "@accent",
    ink: { color: "#15131c", finish: "matte" },
    eye: { color: "#ffb21f", finish: "glow" },
    amber: { color: "#c9601c", finish: "gloss" },
  },
  parts: [
    { name: "grip", shape: "box", color: "ink", size: [2.8, 7.5, 3.6], pos: [0, -0.5, 0], rot: [12, 0, 0] },
    { name: "abdomen", shape: "free", color: "amber", mesh: free(abdomen) },
    {
      name: "band",
      shape: "free",
      color: "night",
      mesh: free(
        [-5.4, -1, 5].map((z) => ({ geometry: put(new TorusGeometry(z === -5.4 ? 5.2 : 6, 0.9, 6, 20), [0, 5.8, z], [0, 0, 0], [1, 1.12, 1]) })),
      ),
    },
    { name: "back-ridge", shape: "box", color: "night", size: [3.8, 3, 16], chamfer: 0.8, pos: [0, 11.8, 2.5] },
    {
      name: "keelblade",
      shape: "plate",
      color: "night",
      outline: [
        [-4.6, 2],
        [4.4, 2],
        [2.4, -5],
        [-3, -3],
      ],
      depth: 2.4,
      pos: [0, 0.6, -5],
      rot: [0, -90, 0],
    },
    { name: "foregrip-post", shape: "box", color: "night", size: [3, 6, 2.6], pos: [0, 2, 11] },
    { name: "foregrip", shape: "box", color: "ink", size: [3, 3, 10], chamfer: 0.8, pos: [0, -1, 15] },
    { name: "foregrip-end", shape: "box", color: "gold", size: [3.6, 6, 2.4], chamfer: 0.6, pos: [0, 1.4, 20] },
    { name: "barrel", shape: "cyl", color: "night", r: 2.3, h: 22, axis: "z", sides: 12, pos: [0, 5.5, 24] },
    { name: "coil", shape: "free", color: "gold", mesh: free([17, 22, 27, 31.5].map((z) => ({ geometry: coil(z) }))) },
    {
      name: "tongue-tip",
      shape: "lathe",
      color: "gold",
      axis: "z",
      sides: 6,
      profile: [
        [1.6, 0],
        [3, 1.5],
        [2.4, 4],
        [1, 6],
        [0, 6],
      ],
      pos: [0, 5.5, 31.5],
    },
    { name: "scopemount", shape: "box", color: "gold", size: [2, 4, 4], pos: [0, 13, 0] },
    { name: "scope", shape: "cyl", color: "ink", r: 2.4, h: 12, axis: "z", sides: 14, pos: [0, 15, 1] },
    { name: "scope-hood", shape: "cyl", color: "gold", r: 3, h: 2.6, axis: "z", sides: 14, pos: [0, 15, 7] },
    { name: "lens", shape: "ball", color: "eye", size: [4, 4, 2], pos: [0, 15, 8.4] },
  ],
});
