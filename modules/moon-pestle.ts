import { defineModule, free, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// The club is a closed bud: a dark core, five long petals round it, and a hot heart that shows at the tip.
const BUD = [
  [20, 3],
  [24, 5.6],
  [32, 7.8],
  [41, 9.4],
  [50, 9],
  [56, 7.2],
  [61, 4.6],
] as const;
const radius = (z: number) => {
  const i = Math.max(0, Math.min(BUD.length - 2, BUD.findIndex(([a]) => a > z) - 1)),
    [a, b] = [BUD[i]!, BUD[i + 1]!],
    t = (z - a[0]) / (b[0] - a[0]);
  return a[1] + (b[1] - a[1]) * t;
};
const smooth = (z: number) => (radius(Math.max(20, z - 2.5)) + radius(z) + radius(Math.min(60.9, z + 2.5))) / 3;
const core = skin(
  range(9, (_, t): Vec3[] =>
    range(24, (k) => [
      Math.cos((k / 12) * Math.PI) * (smooth(20 + 34 * t) - 1.4),
      Math.sin((k / 12) * Math.PI) * (smooth(20 + 34 * t) - 1.4),
      20 + 34 * t,
    ]),
  ),
);
const PETALS = 5;
const petal = skin(
  range(13, (_, t) => {
    const z = 21 + 40 * t,
      half = 6 + 29 * Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.75, // degrees each side
      ring = (r: number, k: number): Vec3 => {
        const a = ((90 + k * half) * Math.PI) / 180;
        return [Math.cos(a) * r, Math.sin(a) * r, z];
      },
      q = smooth(Math.min(z, 60.9));
    return [
      ...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => ring(q + 0.5 - 0.5 * k * k, k)),
      ...[1, 0.6, 0.2, -0.2, -0.6, -1].map((k) => ring(q - 1.8, k)),
    ];
  }),
);

export default defineModule({
  name: "moon-pestle",
  title: "Moon pestle",
  concept:
    "The pestle with which the hare in the moon pounds the medicine of long life: a pole for two hands, a club like a closed bud, and a jet in the butt that drives the blow. Under the ship it is the bulb of the bow.",
  fits: ["hand", "ship-gun"],
  size: "L",
  hold: "blade",
  muzzles: [[0, 0.5, 61]], // as the gun of a ship it fires from the tip
  effects: [
    { play: "moonsweep", on: "swing", at: [0, 0, 46] },
    { play: "moonfire", on: "swing", at: [0, 0, -23.6], toward: [0, 0, -1] },
    { play: "pestle-bloom", on: "hit" },
    { play: "moonshot", on: "shot" },
  ],
  second: { at: [0, 0, 13] },
  palette: {
    club: "@second",
    gold: { color: "#d9a53a", finish: "gloss" },
    dark: { color: "#15172b", finish: "matte" },
    jet: { color: "#ffc93c", finish: "glow" },
  },
  parts: [
    { name: "pole", shape: "cyl", color: "dark", r: 1.6, h: 40, axis: "z", sides: 12, pos: [0, 0, 2] },
    { name: "core", shape: "free", color: "gold", mesh: free(core) },
    { name: "heart", shape: "ball", color: "jet", size: [9, 9, 12], pos: [0, 0, 54] },
    {
      name: "petal",
      shape: "free",
      color: "club",
      mesh: free(petal),
      copies: { n: PETALS, step: [0, 0, 0], orbit: [0, 0, 360 / PETALS], orbitAt: [0, 0, 0] },
    },
    { name: "neckring", shape: "cyl", color: "gold", r: 5, h: 3, axis: "z", sides: 24, pos: [0, 0, 21] },
    { name: "buttring", shape: "cyl", color: "gold", r: 3.2, h: 1.6, axis: "z", sides: 20, pos: [0, 0, -17.4] },
    {
      name: "butt",
      shape: "lathe",
      color: "club",
      axis: "z",
      sides: 20,
      pos: [0, 0, -23],
      profile: [
        [3, 0],
        [3.6, 1],
        [3.4, 4],
        [1.6, 9],
      ],
    },
    { name: "buttjet", shape: "cyl", color: "jet", r: 2.4, h: 1, axis: "z", sides: 16, pos: [0, 0, -23.1] },
  ],
});
