import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "micro-missiles",
  title: "Seed missiles",
  concept: "A seed head: four darts in a dome, scattered in one go.",
  fits: ["hip", "shin", "shoulder"],
  size: "S",
  muzzles: [[0, 2, 5]],
  effects: [{ play: "rockets-away", on: "shot", size: 0.7 }],
  palette: { case: "@second", dart: "@accent", dark: { color: "#24272e", finish: "matte" } },
  parts: [
    { name: "case", shape: "box", color: "case", size: [7, 5, 7], chamfer: 1.3, pos: [0, 1.6, -0.6] },
    { name: "face", shape: "box", color: "dark", size: [6, 4, 1], chamfer: 0.4, pos: [0, 1.8, 2.8] },
    {
      name: "dart",
      shape: "cyl",
      color: "dart",
      r: 0.95,
      r2: 0.2,
      h: 2.4,
      axis: "z",
      sides: 10,
      pos: [1.5, 0.8, 3.7],
      mirror: true,
      copies: { n: 2, step: [0, 2, 0] },
    },
  ],
});
