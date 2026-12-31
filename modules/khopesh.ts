import { type Vec2, defineModule } from "../src/forge.ts";

// Room for size L on "hand" (blades): x -15 to 15, y -26 to 18, z -24 to 62. The edge faces -y.
// A sickle: he cuts with the outside of the curve.
const BACK: Vec2[] = [
  [0, 2.6],
  [15, 2.6],
  [20, 0.6],
  [26, -3],
  [33, -4.6],
  [40, -3.6],
  [45, 0],
  [47, 5],
  [46, 11],
];
const EDGE: Vec2[] = [
  [0, -2.6],
  [14, -2.8],
  [19, -6],
  [26, -12],
  [34, -14.6],
  [42, -13],
  [49, -7.6],
  [52, 0],
  [51.6, 6],
];
export default defineModule({
  name: "khopesh",
  title: "Khopesh",
  concept:
    "A bronze sickle-sword: a straight neck, a wide belly with an edge of sunlight, and a hook at the tip that catches a shield and pulls it away.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  effects: [
    { play: "solar-arc", on: "swing", at: [0, -10, 47] },
    { play: "sun-strike", on: "hit" },
    { play: "sun-lance", on: ["thrust"], at: [0, -6, 50] },
  ],
  palette: {
    bronze: { color: "#d99a4e", finish: "metal" },
    hilt: { color: "#22262e", finish: "matte" },
    cap: "@accent",
    edge: { color: "#ffdf9a", finish: "glow" },
  },
  parts: [
    { name: "hilt", shape: "cyl", color: "hilt", r: 1.9, h: 15, axis: "z", sides: 12, pos: [0, 0, 0] },
    { name: "pommel", shape: "ball", color: "cap", size: [5, 5, 5], pos: [0, 0, -8] },
    {
      name: "guard",
      shape: "plate",
      color: "cap",
      outline: [
        [-3, 5],
        [3, 5],
        [3.6, 0],
        [3, -5],
        [-3, -5],
        [-3.6, 0],
      ],
      depth: 3,
      pos: [0, 0, 7.6],
    },
    // Seen from the side: a straight neck, a belly that bulges to the edge (-y), and a hook at the tip that turns up.
    {
      name: "blade",
      shape: "plate",
      color: "bronze",
      outline: [...BACK, ...EDGE.toReversed()],
      depth: 2.8,
      bevel: 0.8,
      pos: [0, 0, 8.4],
      rot: [0, -90, 0],
    },
    {
      name: "edge",
      shape: "plate",
      color: "edge",
      outline: [
        ...EDGE.slice(2).map(([u, v]): Vec2 => [u + (u - 34) * 0.05, v - 1.4]),
        ...EDGE.slice(2)
          .toReversed()
          .map(([u, v]): Vec2 => [u, v + 1.6]),
      ],
      depth: 1.4,
      pos: [0, 0, 8.4],
      rot: [0, -90, 0],
    },
    { name: "sun", shape: "cyl", color: "edge", r: 2.6, h: 4.4, axis: "x", sides: 16, pos: [0, -6, 42] },
  ],
});
