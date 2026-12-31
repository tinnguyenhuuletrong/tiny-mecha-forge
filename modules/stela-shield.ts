import { range, defineModule } from "../src/forge.ts";

// Room for size L on "arm" (shields): x -17 to 17, y -26 to 26, z -5 to 14.
// +z is the face, +y up, the origin is the strap on the forearm. The card is kept low so its top clears the pauldron.
export default defineModule({
  name: "stela-shield",
  title: "Card shield",
  concept:
    "A duel card held up as a wall: a tall gold frame with a flared top, a lapis picture field, and one sign of its own, a sun rising over three steps.",
  fits: ["arm"],
  size: "L",
  effects: [{ play: "card-ward", on: ["guard"], at: [0, -2, 8] }],
  palette: {
    frame: "@accent",
    field: { color: "#1f4e9a", finish: "gloss" },
    sun: { color: "#ffb347", finish: "glow" },
    dark: { color: "#22262e", finish: "matte" },
  },
  parts: [
    { name: "strap", shape: "box", color: "dark", size: [6, 8, 5], pos: [0, 0, -0.5] },
    {
      name: "frame",
      shape: "plate",
      color: "frame",
      outline: [
        [-13, -21],
        [13, -21],
        [13, 4],
        [17, 9],
        [13, 15],
        [0, 18],
        [-13, 15],
        [-17, 9],
        [-13, 4],
      ],
      depth: 3,
      bevel: 0.8,
      pos: [0, 0, 2.5],
    },
    {
      name: "field",
      shape: "plate",
      color: "field",
      outline: [
        [-9, -17],
        [9, -17],
        [9, 3],
        [12, 7],
        [9, 11],
        [0, 13],
        [-9, 11],
        [-12, 7],
        [-9, 3],
      ],
      depth: 1.2,
      pos: [0, 0, 4.6],
    },
    {
      name: "sun",
      shape: "plate",
      color: "sun",
      outline: range(13, (i) => [5 * Math.cos((Math.PI * i) / 12), 5 * Math.sin((Math.PI * i) / 12)]),
      depth: 0.8,
      pos: [0, -2, 5.6],
    },
    { name: "step1", shape: "box", color: "frame", size: [18, 1.6, 1], pos: [0, -5, 5.8] },
    { name: "step2", shape: "box", color: "frame", size: [13, 1.6, 1], pos: [0, -8.2, 5.8] },
    { name: "step3", shape: "box", color: "frame", size: [8, 1.6, 1], pos: [0, -11.4, 5.8] },
  ],
});
