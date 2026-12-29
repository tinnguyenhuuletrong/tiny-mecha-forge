import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "kettle-bazooka",
  title: "Stovepipe",
  concept: "Plumbing with a grudge: a length of stovepipe that throws hot coals.",
  fits: ["hand"],
  size: "M",
  hold: "gun",
  muzzles: [[0, 8, 37]],
  palette: { pipe: "@second", trim: "@main", steel: { color: "#4d535d", finish: "metal" }, coal: { color: "#ff7a33", finish: "glow" } },
  parts: [
    { name: "grip", shape: "box", color: "steel", size: [2.8, 7, 3.6], pos: [0, -0.5, 0] },
    { name: "bracket", shape: "box", color: "steel", size: [3, 4, 9], pos: [0, 3.4, 1] },
    { name: "pipe", shape: "cyl", color: "pipe", r: 5, h: 48, axis: "z", sides: 20, pos: [0, 8, 9] },
    { name: "seam", shape: "ring", color: "steel", r: 5, thick: 1.4, pos: [0, 8, -8], copies: { n: 4, step: [0, 0, 11] } },
    {
      name: "mouth",
      shape: "lathe",
      color: "trim",
      axis: "z",
      sides: 20,
      profile: [
        [4.8, 0],
        [6.8, 4],
        [6.8, 6],
        [5.4, 6],
        [4.4, 2],
        [0, 2],
      ],
      pos: [0, 8, 31],
    },
    { name: "coal", shape: "ball", color: "coal", size: [7, 7, 5], pos: [0, 8, 33] },
    {
      name: "sight",
      shape: "plate",
      color: "trim",
      outline: [
        [-1, 0],
        [5, 0],
        [4, 4],
        [0, 4],
      ],
      depth: 2,
      pos: [0, 12.4, 6],
      rot: [0, -90, 0],
    },
  ],
});
