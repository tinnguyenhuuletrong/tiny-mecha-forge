import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "gaff",
  title: "Gaff harpoon",
  concept: "A reel, a line and one very sharp hook.",
  fits: ["hand"],
  size: "M",
  hold: "gun",
  muzzles: [[0, 6.4, 37]],
  effects: [{ play: "hook-cast", on: "shot" }],
  palette: {
    coral: "#f0644a",
    canvas: { color: "#e8dfc8", finish: "matte" },
    brass: { color: "#cf9f45", finish: "metal" },
    rubber: { color: "#23262e", finish: "matte" },
  },
  parts: [
    { name: "grip", shape: "box", color: "rubber", size: [2.8, 7, 3.6], pos: [0, -0.5, 0], rot: [14, 0, 0] },
    { name: "body", shape: "cyl", color: "coral", r: 4.6, h: 22, axis: "z", pos: [0, 6.4, 5] },
    { name: "collar", shape: "cyl", color: "brass", r: 5.4, h: 2.6, axis: "z", pos: [0, 6.4, -2], copies: { n: 2, step: [0, 0, 15] } },
    { name: "reel", shape: "cyl", color: "canvas", r: 4.4, h: 5, axis: "x", pos: [0, 12.6, 1] },
    { name: "reelcap", shape: "cyl", color: "brass", r: 5, h: 1.2, axis: "x", pos: [3, 12.6, 1], mirror: true },
    { name: "spear", shape: "cyl", color: "canvas", r: 1.2, h: 17, axis: "z", sides: 12, pos: [0, 6.4, 22] },
    {
      name: "spearhead",
      shape: "plate",
      color: "brass",
      outline: [
        [0, 9],
        [5.4, -2],
        [1.6, 0],
        [1.6, -3],
        [-1.6, -3],
        [-1.6, 0],
        [-5.4, -2],
      ],
      depth: 2,
      pos: [0, 6.4, 32],
      rot: [90, 0, 90],
    },
    { name: "tail", shape: "ball", color: "brass", size: [7, 7, 7], pos: [0, 6.4, -6.6] },
  ],
});
