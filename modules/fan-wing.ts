import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "fan-wing",
  title: "Fan wing",
  concept: "A paper hand fan that snaps open: five ribs, five folds, and one bright edge.",
  fits: ["ship-wing"],
  size: "M",
  palette: { paper: "@second", rib: "@main", edge: "@accent", dark: { color: "#24272e", finish: "matte" } },
  parts: [
    { name: "pin", shape: "cyl", color: "dark", axis: "x", r: 3.4, h: 6, pos: [0, 1, 0], sides: 16, bevel: 0.6 },
    {
      name: "fold",
      shape: "plate",
      color: "paper",
      outline: [
        [-1, 2],
        [1, 2],
        [4.4, 27],
        [-4.4, 27],
      ],
      depth: 1.2,
      bevel: 0.2,
      rot: [16, 90, 0],
      copies: { n: 5, orbit: [-17, 0, 0], orbitAt: [0, 1, 0] },
      note: "the folds overlap like a fan's",
    },
    {
      name: "rib",
      shape: "box",
      color: "rib",
      size: [2.4, 27, 1.5],
      pos: [0, 14.4, 5],
      rot: [18, 0, 0],
      chamfer: 0.4,
      copies: { n: 5, orbit: [-17, 0, 0], orbitAt: [0, 1, 0] },
    },
    { name: "tip", shape: "ball", color: "edge", size: [3, 3, 3], pos: [0, 27, 9.2], copies: { n: 5, orbit: [-17, 0, 0], orbitAt: [0, 1, 0] } },
  ],
});
