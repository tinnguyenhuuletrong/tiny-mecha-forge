import { defineModule } from "../src/forge.ts";

// Room for size S on "tank-top-gun" (a small gun, a lamp or a hatch on the turret): x -5 to 5, y -2 to 10, z -8 to 16.
// +y points out of the socket, +z is forward, the origin is the plug.
export default defineModule({
  name: "siphon-gun",
  title: "Siphon gun",
  concept: "An octopus siphon: a short funnel that shoots a jet of water forward, and turns to aim it.",
  fits: ["tank-top-gun"],
  size: "S",
  muzzles: [[0, 3, 13]],
  effects: [{ play: "ink", on: "shot", size: 0.6 }],
  palette: { body: "@main", trim: "@accent", dark: { color: "#24272e", finish: "matte" } },
  parts: [
    { name: "base", shape: "ball", color: "body", size: [9, 7, 9], pos: [0, 1, 0] },
    { name: "funnel", shape: "cyl", color: "body", axis: "z", r: 2.2, r2: 2.8, h: 12, sides: 16, pos: [0, 3, 6] },
    { name: "mouth", shape: "ring", color: "trim", axis: "z", r: 2.9, thick: 0.8, pos: [0, 3, 12.6] },
  ],
});
