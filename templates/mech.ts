import { defineMech } from "../src/forge.ts";

export default defineMech({
  name: "starter",
  title: "Starter",
  concept: "A plain block on every bone. Reshape all of it.",
  attack: "slash",
  palette: { main: "#8d99a6", second: "#e6e2d8", accent: "#d9822b", eye: { color: "#8ff0ff", finish: "glow" } },
  slots: {},
  parts: [
    { name: "helmet", bone: "head", shape: "box", size: [32, 28, 30], chamfer: 7, pos: [0, 15, 0], color: "main" },
    { name: "visor", bone: "head", shape: "box", size: [22, 5, 3], pos: [0, 13, 14.5], color: "eye" },
    { name: "breastplate", bone: "chest", shape: "box", size: [26, 15, 17], taper: [1.1, 1], pos: [0, 9, 0.5], color: "main" },
    { name: "pack", bone: "back", shape: "box", size: [18, 15, 9], pos: [0, 0, -3], color: "second" },
    { name: "pauldron", bone: "shoulder.L", shape: "box", size: [15, 13, 17], pos: [8, 1, 0], color: "second" },
    { name: "gauntlet", bone: "foreArm.L", shape: "box", size: [11, 11, 12], taper: [0.9, 0.9], pos: [0, -6, 0], color: "main" },
    { name: "skirt-front", bone: "skirtF.L", shape: "box", size: [10, 11, 3], pos: [0, -4, 1], color: "second" },
    { name: "skirt-side", bone: "skirtS.L", shape: "box", size: [3, 11, 11], pos: [2, -4, 0], color: "second" },
    { name: "skirt-back", bone: "skirtB", shape: "box", size: [18, 11, 3], pos: [0, -4, -1], color: "second" },
    { name: "thighplate", bone: "upperLeg.L", shape: "box", size: [10, 9, 11], pos: [0.5, -7, 0], color: "second" },
    { name: "shinplate", bone: "lowerLeg.L", shape: "box", size: [13, 14, 14], taper: [0.85, 0.85], pos: [0, -7, 0], color: "main" },
    { name: "boot", bone: "foot.L", shape: "box", size: [14, 7, 23], taper: [0.8, 0.7], pos: [0, -4.5, 3], color: "accent" },
  ],
});
