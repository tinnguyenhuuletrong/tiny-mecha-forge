import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "dish",
  title: "Listening dish",
  concept: "A sunflower that turns toward radio noise instead of the sun.",
  fits: ["crest", "shoulder", "back"],
  size: "M",
  palette: { bowl: "@second", stem: { color: "#4b505a", finish: "metal" }, tip: "@accent" },
  parts: [
    { name: "stem", shape: "cyl", color: "stem", r: 1.6, h: 6, sides: 12, pos: [0, 2, 0] },
    { name: "yoke", shape: "box", color: "stem", size: [4, 3, 3], pos: [0, 5.4, 0] },
    {
      name: "bowl",
      shape: "lathe",
      color: "bowl",
      axis: "z",
      sides: 24,
      profile: [
        [0, -1.4],
        [3, -1],
        [5.4, 1],
        [6.4, 3.4],
        [5.6, 3.4],
        [3, 0.6],
        [0, 0],
      ],
      pos: [0, 7.6, 1],
      rot: [-20, 0, 0],
    },
    {
      name: "petal",
      shape: "plate",
      color: "tip",
      outline: [
        [-1.2, 0],
        [1.2, 0],
        [0, 1.4],
      ],
      depth: 0.8,
      bevel: 0.1,
      pos: [0, 12.8, 0.4],
    },
    { name: "feed", shape: "cyl", color: "tip", r: 0.7, h: 6, axis: "z", sides: 8, pos: [0, 9, 4], rot: [-20, 0, 0] },
  ],
});
