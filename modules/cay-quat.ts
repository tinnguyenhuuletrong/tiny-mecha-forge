import { defineModule, each, free, group } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { hem, shell } from "../parts/tet.ts";

// Room for size M on "tank-top-gun" (a small gun, a lamp or a hatch on the turret): x -8 to 8, y -2 to 15, z -12 to 24.
// +y points out of the socket, +z is forward, the origin is the plug.
export default defineModule({
  name: "cay-quat",
  title: "Cây quất",
  concept: "The kumquat tree in its pot, full of fruit, that stands in every living room at Tết. More fruit, more luck: he brings his own.",
  fits: ["tank-top-gun"],
  size: "M",
  effects: [{ play: "quat-rung", on: ["tank-fire@hit", "tank-ram@hit", "tank-hit", "to-tank@land"], at: [0, 12, 0], toward: [0, 1, 0] }],
  palette: {
    pot: { color: "#eef1ee", finish: "gloss" },
    glaze: { color: "#2456a6", finish: "gloss" },
    leaf: { color: "#1f6b2a", finish: "armor" },
    young: { color: "#3c9236", finish: "armor" },
    fruit: { color: "#ff8a00", finish: "gloss" },
  },
  parts: [
    {
      name: "pot",
      shape: "lathe",
      color: "pot",
      sides: 16,
      profile: [
        [0, -2],
        [3, -2],
        [4.4, 0.6],
        [4.6, 2.4],
        [0, 2.4],
      ],
    },
    { name: "potband", shape: "ring", color: "glaze", axis: "y", r: 4.3, thick: 1.2, pos: [0, 0.4, 0] },
    { name: "potrim", shape: "ring", color: "glaze", axis: "y", r: 4.5, thick: 1.2, pos: [0, 2.4, 0] },
    {
      name: "bush",
      shape: "free",
      color: "leaf",
      mesh: free(
        shell([
          [2.4, 6, 6],
          [5, 11.4, 11.4],
          [8, 9.6, 9.6],
          [11.4, 5.6, 5.6],
          [14, 1.6, 1.6],
        ]),
      ),
    },
    {
      name: "leaves",
      shape: "free",
      color: "young",
      mesh: free(group(hem(7, 9.4, 9.4, 4.4, 9, 0.8), hem(10.4, 6.6, 6.6, 4, 7, 0.8), hem(13.6, 2.6, 2.6, 3.6, 5, 0.8))),
    },
    // each fruit hangs in a gap between two leaves, so that none is cut: which row, which gap
    ...each(
      [
        [0, 0],
        [0, 2],
        [0, 3],
        [0, 5],
        [0, 6],
        [0, 8],
        [1, 0],
        [1, 2],
        [1, 4],
        [1, 5],
        [2, 0],
        [2, 2],
        [2, 3],
      ] as [number, number][],
      ([row, gap], i) => {
        const [n, r, y] = (
            [
              [9, 6.4, 5],
              [7, 4.9, 8.6],
              [5, 3, 12],
            ] as Vec3[]
          )[row]!,
          a = (gap / n) * Math.PI * 2;
        return {
          name: `quat${i}`,
          shape: "ball" as const,
          color: "fruit" as const,
          size: [2.9, 2.9, 2.9] as Vec3,
          pos: [Math.cos(a) * r, y, Math.sin(a) * r] as Vec3,
        };
      },
    ),
  ],
});
