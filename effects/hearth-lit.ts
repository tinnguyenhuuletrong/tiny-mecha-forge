import { defineEffect } from "../src/forge.ts";

// +z is out of the grate. It plays as long as he is a stove.
export default defineEffect({
  name: "hearth-lit",
  title: "Hearth lit",
  concept:
    "Someone is home in the stove: little flames lick up through the slits of the door, the light on the floor goes up and down, and a crumb of coal drops out.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "licks",
      spawn: { rate: 24 },
      life: [0.22, 0.42],
      from: { shape: "box", size: [0.2, 0.14, 0.01] },
      speed: [0.05, 0.2],
      move: { gravity: -3, drag: 1 },
      size: [0.024, 0.042],
      sizeOverLife: [[0, 0.5], [0.3, 1], [1, 0.1]], // prettier-ignore
      color: ["#ffb020", "#ff7000"],
      alphaOverLife: [[0, 0.4], [0.3, 1], [1, 0]], // prettier-ignore
      glow: 1.6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.06 },
    },
    {
      name: "crumbs",
      spawn: { rate: 2.4 },
      life: [0.8, 1.2],
      from: { shape: "box", size: [0.2, 0.02, 0.01] },
      speed: [0.3, 0.8],
      move: { gravity: 9.8, floor: 0.02 },
      size: [0.014, 0.024],
      sizeOverLife: [[0, 1], [0.85, 1], [1, 0]], // prettier-ignore
      color: "#ff9010",
      colorOverLife: [[0, "#ffffff"], [0.4, "#ffb000"], [0.8, "#601800"], [1, "#201000"]], // prettier-ignore
      glow: 1.6,
      angle: [0, 360],
      spin: [-400, 400],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "shine",
      spawn: { rate: 8 },
      life: [0.4, 0.8],
      from: { shape: "sphere", radius: 0.06 },
      speed: 0.4,
      size: 1.1,
      color: "#ff8f34",
      glow: 0.9,
      alphaOverLife: [[0, 0], [0.4, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
