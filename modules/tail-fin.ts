import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "tail-fin",
  title: "Tail fin",
  concept: "The tail of a wooden toy plane: one board stands up, one lies flat.",
  fits: ["ship-engine"],
  size: "L",
  palette: { board: "@main", stripe: "@accent", dark: { color: "#20242e", finish: "matte" } },
  parts: [
    { name: "root", shape: "box", color: "dark", size: [7, 12, 6], chamfer: 1.2, pos: [0, 4, 0] },
    {
      name: "fin",
      shape: "plate",
      color: "board",
      outline: [
        [-2, -2],
        [18, -2],
        [22, 13.6],
        [12, 13.6],
      ],
      depth: 4,
      bevel: 0.8,
      rot: [90, 90, 0],
    },
    { name: "flat", shape: "box", color: "board", size: [31, 13, 3.6], taper: [0.8, 1], chamfer: 0.9, pos: [0, 14, 0] },
  ],
});
