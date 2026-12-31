import { defineModule } from "../src/forge.ts";

const BACK = -3; // the drum stands behind the plug, the mouth looks out in front
const HIGH = 12.4; // the middle of the mouth

export default defineModule({
  name: "diesel-stack",
  title: "Diesel stack",
  concept:
    "The exhaust of a tractor with a bent neck: by day it puffs and its rain cap claps, at night it spits fire at whatever stands in the field.",
  fits: ["shoulder", "tank-gun", "ship-gun"],
  size: "L",
  muzzles: [[0, HIGH, 12.4]],
  effects: [
    { play: "diesel-lance", on: "shot" },
    { play: "fuel-splash", on: "hit" },
    { play: "stack-mutter", on: ["idle", "guard", "tank"], at: [0, HIGH + 3, 10], toward: [0, 1, -0.1] },
    { play: "stack-chug", on: ["walk", "run", "boost", "tank-drive", "tank-ram", "ship-boost"], at: [0, HIGH + 3, 10], toward: [0, 1, -0.1] },
    { play: "diesel-lance", on: ["victory"], at: [0, HIGH + 3, 10], toward: [0, 1, -0.1] },
  ],
  palette: {
    drum: "@main",
    band: "@second",
    hot: "@accent",
    iron: { color: "#2b2f36", finish: "metal" },
    steel: { color: "#9aa3ab", finish: "metal" },
    rust: { color: "#a8502a", finish: "matte" },
    soot: { color: "#17181b", finish: "matte" },
  },
  parts: [
    { name: "foot", shape: "box", color: "iron", size: [9, 4, 11], pos: [0, 0.2, -1.6], chamfer: 1 },
    { name: "drum", shape: "cyl", color: "drum", r: 5, h: 7.4, pos: [0, 5.2, BACK], sides: 20, bevel: 1.2 },
    { name: "strap", shape: "ring", color: "band", axis: "y", r: 4.7, thick: 1.5, pos: [0, 7.4, BACK] },
    {
      name: "slot",
      shape: "box",
      color: "hot",
      size: [1.4, 3.4, 1.4],
      pos: [0, 4.4, BACK - 4.6],
      copies: { n: 8, orbit: [0, 45, 0], orbitAt: [0, 4.4, BACK] },
      note: "the fire inside shows through the drum",
    },
    {
      name: "neck",
      shape: "tube",
      color: "steel",
      r: 3.4,
      path: [
        [0, 8, BACK],
        [0, 10, BACK],
        [0, 12.1, BACK + 1.9],
        [0, HIGH, BACK + 5],
        [0, HIGH, 3.8],
      ],
    },
    { name: "clamp", shape: "ring", color: "rust", axis: "y", r: 3.4, thick: 1.5, pos: [0, 9.4, BACK] },
    {
      name: "mouth",
      shape: "lathe",
      color: "rust",
      axis: "z",
      sides: 20,
      profile: [
        [0, 0],
        [3.7, 0],
        [4.2, 1.4],
        [5.1, 6],
        [5, 7],
        [4.1, 7],
        [3.6, 2.6],
        [0, 2.6],
      ],
      pos: [0, HIGH, 3.4],
    },
    { name: "soot", shape: "ring", color: "soot", axis: "z", r: 4.6, thick: 1.4, pos: [0, HIGH, 10.4] },
    { name: "ember", shape: "ball", color: "hot", size: [6.4, 6.4, 3], pos: [0, HIGH, 6.4] },
    // the rain cap: blown open by the fire, on a hinge over the mouth
    { name: "hinge", shape: "cyl", color: "iron", axis: "x", r: 1.1, h: 6, pos: [0, HIGH + 5, 9], sides: 10 },
    { name: "cap", shape: "cyl", color: "steel", r: 4.8, h: 1.1, pos: [0, HIGH + 5.8, 13.6], rot: [-13, 0, 0], sides: 18, bevel: 0.3 },
    { name: "weight", shape: "box", color: "iron", size: [2.4, 2, 3.4], pos: [0, HIGH + 5, 7], rot: [-13, 0, 0], chamfer: 0.4 },
    {
      name: "fuel",
      shape: "tube",
      color: "iron",
      r: 0.7,
      path: [
        [4.4, 3, 0],
        [6, 6, 3],
        [5.6, 9, 6],
        [3.6, HIGH - 4.6, 9],
      ],
    },
    { name: "pilot", shape: "cyl", color: "steel", axis: "z", r: 1.1, h: 4, pos: [2.8, HIGH - 4.9, 9.4], sides: 10 },
    { name: "pilot-fire", shape: "ball", color: "hot", size: [1.8, 1.8, 2.2], pos: [2.8, HIGH - 4.9, 11.6] },
  ],
});
