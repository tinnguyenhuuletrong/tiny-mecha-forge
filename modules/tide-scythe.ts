import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "tide-scythe",
  title: "Low-tide scythe",
  concept: "A reaping hook shaped like a breaking wave, with foam for a back edge.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  effects: [
    { play: "streak", on: "swing", at: [0, -10, 46], toward: [0, -1, 0], color: "foam" },
    { play: "clang", on: "hit" },
  ],
  second: { at: [0, 0, 16] },
  palette: { pole: "@second", wave: "@main", foam: "#eef3f2", steel: { color: "#5a616c", finish: "metal" } },
  parts: [
    { name: "pole", shape: "cyl", color: "pole", r: 1.5, h: 66, axis: "z", sides: 12, pos: [0, 0, 16] },
    { name: "butt", shape: "cyl", color: "steel", r: 2.4, r2: 0.6, h: 6, axis: "z", sides: 10, pos: [0, 0, -18], rot: [180, 0, 0] },
    { name: "collar", shape: "box", color: "steel", size: [5, 6, 8], pos: [0, 0, 47] },
    {
      name: "crest",
      shape: "plate",
      color: "wave",
      outline: [
        [-4, 3],
        [9, 5],
        [11, -3],
        [7, -11],
        [-3, -16.4],
        [-14, -17.6],
        [-5, -12],
        [0, -6],
        [-4, -2],
      ],
      depth: 2.4,
      bevel: 0.8,
      pos: [0, 0, 48],
      rot: [0, -90, 0],
      inset: { color: "foam", margin: 1.8 },
    },
    { name: "spray", shape: "ball", color: "foam", size: [3, 3.4, 3.4], pos: [0, 4.4, 45.4], copies: { n: 3, step: [0, 0.2, 3], scale: 0.92 } },
  ],
});
