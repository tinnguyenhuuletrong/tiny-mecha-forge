import { defineModule, free } from "../src/forge.ts";
import { BLADE, talon } from "../parts/hood.ts";

const blade = talon({
  path: [
    [40, 9],
    [50, 7.5],
    [54, -5],
    [48, -17],
    [32, -24.5],
  ],
  wide: [3, 2.6, 2.1, 1.5, 0.3],
  tall: [3.4, 7.4, 8.4, 5.4, 0.3],
  half: BLADE,
  n: 16,
});
const hood = talon({
  path: [
    [29, 6],
    [38, 8],
    [48, 8],
    [55, 3],
  ],
  wide: [3, 3.6, 3.2, 1],
  tall: [2.6, 4, 3.6, 1],
});

export default defineModule({
  name: "stoop",
  title: "Stoop scythe",
  concept:
    "The hind claw of a falcon, grown as long as its owner: a jet in the heel drives the swing, as gravity drives the dive a falconer calls a stoop.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  second: { at: [0, 0, 16] },
  palette: {
    shell: "@main",
    claw: "@second",
    gold: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    steel: { color: "#8b98a3", finish: "metal" },
    hot: { color: "#ffe98a", finish: "glow" },
  },
  parts: [
    {
      name: "pole",
      shape: "tube",
      color: "ink",
      r: 1.6,
      path: [
        [0, 0, -20],
        [0, 0, 0],
        [0, 0, 20],
        [0, 3, 27],
        [0, 8, 36],
      ],
    },
    { name: "grips", shape: "cyl", color: "gold", r: 2.3, h: 1.8, axis: "z", sides: 8, pos: [0, 0, 6], copies: { n: 2, step: [0, 0, 16] } },
    { name: "blade", shape: "free", color: "claw", mesh: free(blade.body) },
    { name: "edge", shape: "free", color: "hot", mesh: free(blade.slice(0.34, 0.985, -0.5, -1, 0.35)) },
    { name: "spine", shape: "free", color: "shell", mesh: free(blade.slice(0, 0.9, 1, 0.5, 0.6)) },
    { name: "hood", shape: "free", color: "shell", mesh: free(hood.slice(0, 0.34, 1, -1, 0.2, 0.9)) },
    { name: "hood2", shape: "free", color: "shell", mesh: free(hood.slice(0.28, 0.66, 1, -1, 0, 0.9)) },
    { name: "hoodtip", shape: "free", color: "gold", mesh: free(hood.slice(0.58, 1)) },
    {
      name: "jet",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 12,
      profile: [
        [0, -1],
        [3.2, -6],
        [4.2, -6],
        [3.4, 0],
        [2.4, 3],
        [0, 3],
      ],
      pos: [0, 11.4, 33],
      rot: [-14, 0, 0],
    },
    {
      name: "butt",
      shape: "loft",
      color: "gold",
      corner: 0.3,
      pos: [0, 0, -16],
      rot: [-90, 0, 0],
      rings: [
        { y: 0, w: 4.4, d: 4.4 },
        { y: 3, w: 5.4, d: 5.4 },
        { y: 8, w: 0.8, d: 0.8, z: -1.4 },
      ],
    },
  ],
});
