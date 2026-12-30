import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "doughnuts",
  title: "Doughnuts",
  concept: "Three fat tyres that somebody has been eating with the eyes: glaze on the outside, a cherry in the middle.",
  fits: ["tank-wheel"],
  size: "M",
  palette: { glaze: "@second", cherry: "@accent", tyre: { color: "#1f2228", finish: "matte" }, steel: { color: "#7f868f", finish: "metal" } },
  parts: [
    { name: "axle", shape: "box", color: "steel", size: [3, 4, 44], pos: [1, 9.6, 0], chamfer: 0.6 },
    { name: "tyre", shape: "ring", color: "tyre", axis: "x", r: 5.4, thick: 8.4, pos: [6, 9.6, -19], copies: { n: 3, step: [0, 0, 19] } },
    { name: "disc", shape: "cyl", color: "steel", axis: "x", r: 4, h: 8, pos: [5, 9.6, -19], sides: 20, copies: { n: 3, step: [0, 0, 19] } },
    { name: "glaze", shape: "ring", color: "glaze", axis: "x", r: 5.4, thick: 6.4, pos: [7.6, 9.6, -19], copies: { n: 3, step: [0, 0, 19] } },
    { name: "cherry", shape: "ball", color: "cherry", size: [5, 5, 5], pos: [9, 9.6, -19], copies: { n: 3, step: [0, 0, 19] } },
  ],
});
