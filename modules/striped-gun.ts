import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "striped-gun",
  title: "Striped gun",
  concept: "The gun of the little tank: a thick tube with stripes like a barrier pole, and a square mouth.",
  fits: ["hand", "tank-gun", "ship-gun"],
  size: "M",
  hold: "gun",
  muzzles: [[0, 7, 34]],
  effects: [{ play: "muzzle", on: "shot" }],
  palette: { body: "@main", stripe: "@accent", dark: { color: "#20242e", finish: "matte" }, steel: { color: "#77808c", finish: "metal" } },
  parts: [
    { name: "grip", shape: "box", color: "dark", size: [3, 6, 4], chamfer: 0.6, pos: [0, 1.6, 0] },
    { name: "breech", shape: "box", color: "body", size: [11, 9.6, 16], chamfer: 1.8, pos: [0, 7, -2] },
    { name: "tube", shape: "cyl", color: "steel", axis: "z", r: 3.6, h: 22, sides: 8, pos: [0, 7, 16] },
    { name: "stripe", shape: "cyl", color: "stripe", axis: "z", r: 4.2, h: 4, sides: 8, pos: [0, 7, 10] },
    { name: "stripeblue", shape: "cyl", color: "body", axis: "z", r: 4.2, h: 4, sides: 8, pos: [0, 7, 14] },
    { name: "stripefront", shape: "cyl", color: "stripe", axis: "z", r: 4.2, h: 4, sides: 8, pos: [0, 7, 18] },
    { name: "brake", shape: "box", color: "dark", size: [10.4, 8.8, 9], chamfer: 1.6, pos: [0, 7, 29] },
  ],
});
