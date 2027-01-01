import { defineEffect, each } from "../src/forge.ts";

export default defineEffect({
  name: "sand-dance",
  title: "Sand dance",
  concept: "Before a humming shield the sand on the floor cannot lie still: it dances on two circles, and nowhere else.",
  duration: 1,
  loop: true,
  layers: each([0.36, 0.72], (radius, i) => ({
    name: i ? "outer" : "inner",
    spawn: { rate: i ? 260 : 130 },
    life: [0.22, 0.36],
    from: { shape: "cone", radius, angle: 6, fill: "surface" },
    speed: [0.3, 1.35],
    move: { gravity: 9.8, floor: 0.012 },
    size: [0.008, 0.019],
    color: ["#e6c68a", "#a87f45"],
    angle: [0, 360],
    draw: { as: "mesh", mesh: "rock" },
  })),
});
