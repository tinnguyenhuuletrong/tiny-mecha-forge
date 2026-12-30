import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "snow-shovel",
  title: "Snow shovel",
  concept: "The snow shovel from the garage, grown to the width of the drive: a bent blade, a worn steel edge, two arms.",
  fits: ["tank-plate"],
  size: "M",
  palette: { blade: "@accent", edge: { color: "#b9c0c8", finish: "metal" }, arm: { color: "#4b505a", finish: "metal" }, rib: "@main" },
  parts: [
    { name: "bracket", shape: "box", color: "arm", size: [16, 3, 6], pos: [0, 0.2, 0], chamfer: 0.6 },
    { name: "arm", shape: "box", color: "arm", size: [3, 6, 3], pos: [6, 3, 0], chamfer: 0.5, mirror: true },
    {
      name: "blade",
      shape: "plate",
      color: "blade",
      outline: [
        [-15.4, -8],
        [15.4, -8],
        [14, 9],
        [-14, 9],
      ],
      depth: 2,
      bevel: 0.4,
      bend: 24,
      rot: [-90, 0, 0],
      pos: [0, 6, 0],
    },
    { name: "edge", shape: "box", color: "edge", size: [29, 2, 3], pos: [0, 6, -9], chamfer: 0.4 },
    { name: "rib", shape: "box", color: "rib", size: [2, 2.4, 13], pos: [-9, 7, 0.6], chamfer: 0.5, copies: { n: 3, step: [9, 0, 0] } },
  ],
});
