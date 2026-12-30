import { defineModule, each, free, group, put, range, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";
import { heart, oval, petals, shell, tuft } from "../parts/tet.ts";

// Room for size L on "tank-plate" (a front plate, a plow, a bumper): x -24 to 24, y -2 to 14, z -16 to 16.
// +y points out of the socket, to the front, +z is up, the origin is the plug.
const MID = 7, // the middle of the tray, ahead of the plug
  TOP = -1; // where the fruit stands
/** An oval dish, lying flat: rows are [height, width, depth]. */
const dish = (rows: [number, number, number][]) => put(skin(rows.map(([up, w, d]) => oval(up, w, d, 0, 2.6, 28))), [0, MID, 0], [90, 0, 0]);

/** A banana that starts at the stalk, bows out to the front and points up. */
const banana = (a: number) => {
  const s = Math.sin((a * Math.PI) / 180),
    c = Math.cos((a * Math.PI) / 180);
  return skin(
    range(7, (i, t) => {
      const out = 9 * Math.sin(t * 2.1),
        up = 7.4 * t ** 1.5,
        r = [0.7, 1.4, 1.8, 1.8, 1.7, 1.2, 0.5][i]!,
        tilt = t * 1.2;
      return range(8, (k): Vec3 => {
        const b = (k / 8) * Math.PI * 2,
          x = Math.cos(b) * r,
          y = Math.sin(b) * r,
          along = out - y * Math.sin(tilt);
        return [s * along + c * x, c * along - s * x, up + y * Math.cos(tilt)];
      });
    }),
  );
};

export default defineModule({
  name: "mam-ngu-qua",
  title: "Mâm ngũ quả",
  concept:
    "The tray of five fruits from the altar, for the five wishes of the year: green bananas, a pomelo, a dragon fruit, a mango and a papaya. It rides in front, over a cloth with a scalloped hem: who would shoot at that?",
  fits: ["tank-plate"],
  size: "L",
  palette: {
    lacquer: "@main",
    gold: "@accent",
    banana: { color: "#7fae2a", finish: "armor" },
    pomelo: { color: "#c5cf3a", finish: "armor" },
    dragon: { color: "#d81e6a", finish: "armor" },
    scale: { color: "#6fae3c", finish: "armor" },
    mango: { color: "#f2a51a", finish: "armor" },
    papaya: { color: "#ee6a1c", finish: "armor" },
    leaf: { color: "#2c8230", finish: "armor" },
    mai: { color: "#f7c800", finish: "armor" },
  },
  parts: [
    { name: "bracket", shape: "box", color: "gold", size: [16, 9, 6], chamfer: 1.4, pos: [0, 2, -4.6] },
    {
      name: "tray",
      shape: "free",
      color: "lacquer",
      mesh: free(
        dish([
          [-5, 34, 9],
          [-3.4, 42, 12],
          [TOP, 45, 13.4],
        ]),
      ),
    },
    {
      name: "trayrim",
      shape: "free",
      color: "gold",
      mesh: free(
        dish([
          [TOP - 1.6, 45, 13],
          [TOP - 1.2, 46.6, 14],
          [TOP + 0.2, 46.6, 14],
          [TOP + 0.6, 45.4, 13],
        ]),
      ),
    },
    // the cloth of the altar table: the same scallops as his own
    {
      name: "cloth",
      shape: "plate",
      color: "gold",
      outline: [
        [13, 0],
        ...range(3, (i) => i).flatMap((i): Vec2[] => range(7, (_, t): Vec2 => [13 - i * 8.67 - t * 8.67, -7 - 3.4 * Math.sin(t * Math.PI) ** 0.7])),
        [-13, 0],
      ],
      depth: 1.8,
      bevel: 0.3,
      pos: [0, 10.4, -4],
      rot: [90, 180, 0],
      inset: { color: "lacquer", margin: 1.5, lift: 0.4 },
    },
    { name: "blossom", shape: "free", color: "mai", pos: [0, 11.6, -8.2], rot: [-90, 0, 0], mesh: free(petals(4, 0.12)) },
    { name: "blossomheart", shape: "free", color: "lacquer", pos: [0, 11.6, -8.2], rot: [-90, 0, 0], mesh: free(heart(3.4)) },
    { name: "bananas", shape: "free", color: "banana", pos: [0, 3.4, TOP + 1.2], mesh: free(group(...each([-84, -56, -28, 0, 28, 56, 84], banana))) },
    { name: "stalk", shape: "ball", color: "leaf", size: [6, 4, 4], pos: [0, 3, TOP + 1.4] },
    { name: "pomelo", shape: "ball", color: "pomelo", size: [10.6, 10.6, 10], pos: [12.4, 7.4, TOP + 5] },
    {
      name: "pomeloleaf",
      shape: "free",
      color: "leaf",
      pos: [12.4, 7.4, TOP + 9.6],
      mesh: free(group(tuft([0, 0, 0], [1, 0.5, 0.25], [0, 0, 1], 5, 3, 1), tuft([0, 0, 0], [-0.8, 0.8, 0.25], [0, 0, 1], 4.4, 2.8, 1))),
    },
    { name: "mango", shape: "ball", color: "mango", size: [7.6, 6.4, 6.4], pos: [19.2, 6.8, TOP + 2.8], rot: [0, 24, -20] },
    { name: "dragon", shape: "ball", color: "dragon", size: [8.6, 8.6, 10.4], pos: [-12.4, 7.2, TOP + 5] },
    {
      name: "dragonscale",
      shape: "free",
      color: "scale",
      pos: [-12.4, 7.2, TOP + 5],
      mesh: free(
        group(
          ...range(12, (i) => {
            const row = Math.floor(i / 4),
              a = ((i % 4) * 90 + row * 45) * (Math.PI / 180),
              up = [-2, 1, 3.6][row]!,
              r = 4.2 * Math.sqrt(1 - (up / 5.2) ** 2);
            return tuft(
              [Math.cos(a) * r, Math.sin(a) * r, up],
              [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 1],
              [Math.cos(a), Math.sin(a), 0],
              3.6,
              2.2,
              0.9,
            );
          }),
        ),
      ),
    },
    {
      name: "papaya",
      shape: "free",
      color: "papaya",
      pos: [-19.2, 6.8, TOP + 3],
      rot: [0, 0, 74],
      mesh: free(
        shell(
          [
            [-4.6, 1.4, 1.4],
            [-4, 3.4, 3.4],
            [-2, 5.6, 5.6],
            [0.6, 6, 6],
            [3, 4.2, 4.2],
            [4.4, 1.6, 1.6],
          ],
          2,
          14,
        ),
      ),
    },
  ],
});
