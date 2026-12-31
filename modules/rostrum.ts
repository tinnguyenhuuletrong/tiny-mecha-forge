import { BoxGeometry } from "three";
import { cut, defineModule, free, inlay, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// One cross-section of the sword, seen from the tip: half width, top, bottom, and how square the corners are.
const slice = (z: number, w: number, top: number, low: number, pow = 1): Vec3[] =>
  range(20, (k): Vec3 => {
    const a = (k / 20) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    return [Math.sign(c) * Math.abs(c) ** pow * w, (top + low) / 2 + (Math.sign(s) * Math.abs(s) ** pow * (top - low)) / 2, z];
  });

// The basket is a fish's lower jaw: broad and open at the fists, closing into the blade.
const jaw = skin([
  slice(5, 11.5, 3, -8.4, 0.8),
  slice(9, 13.2, 3.2, -9.2, 0.8),
  slice(16, 12.4, 3.2, -8.8, 0.8),
  slice(24, 9, 3.4, -7, 0.85),
  slice(32, 4.8, 4, -4.8, 0.9),
]);
const mouth = skin([slice(3, 9.6, 1.8, -7, 0.8), slice(12, 9, 1.8, -6.6, 0.8), slice(15, 4, 1, -4, 0.8)]);
// Slightly wider than the mouth, so the painted bands stay out of it.
const clear = put(mouth, [0, 0, -0.2], [0, 0, 0], [1.12, 1.12, 1.04]);
const blade = skin([slice(28, 4, 3, -4.6), slice(40, 3.4, 2.8, -4.2), slice(54, 2, 2, -2.9), slice(61.6, 0.5, 0.2, -0.8)]);

export default defineModule({
  name: "rostrum",
  title: "Rostrum",
  concept:
    "A sailfish's bill drawn as a fencing sword for two hands: the basket is the lower jaw, the pommel is a small jet, and on the ship it is the bow.",
  fits: ["hand", "ship-gun"],
  size: "L",
  hold: "blade",
  muzzles: [[0, -0.5, 62]], // as the gun of a ship it fires from the tip
  second: { at: [0, 0, -9] },
  effects: [
    { play: "water-cut", on: ["slash@swing", "sweep@swing", "chop@swing"], at: [0, -1, 52] },
    { play: "water-edge", on: ["slash@swing", "sweep@swing", "chop@swing"], at: [0, -0.8, 60] },
    { play: "needle", on: ["thrust@swing"], at: [0, -0.5, 62] },
    { play: "scale-burst", on: "hit", size: 1.6 },
    { play: "harpoon", on: "shot" },
  ],
  palette: {
    jaw: "@second",
    lip: "@main",
    edge: "@accent",
    bill: { color: "#c9d3dc", finish: "metal" },
    dark: { color: "#1c2230", finish: "matte" },
    jet: { color: "#7fe9ff", finish: "glow" },
  },
  parts: [
    { name: "grip", shape: "cyl", color: "dark", r: 1.7, h: 25, axis: "z", sides: 12, pos: [0, 0, -5] },
    { name: "wrap", shape: "ring", color: "edge", r: 1.7, thick: 0.6, axis: "z", pos: [0, 0, -4.6] },
    {
      name: "pommel",
      shape: "lathe",
      color: "lip",
      axis: "z",
      sides: 20,
      pos: [0, 0, -23],
      profile: [
        [2.6, 0],
        [3.4, 0.6],
        [3.2, 4],
        [1.8, 7],
      ],
    },
    { name: "pommeljet", shape: "cyl", color: "jet", r: 2.2, h: 1, axis: "z", sides: 16, pos: [0, 0, -23.1] },
    { name: "jaw", shape: "free", color: "jaw", mesh: free(cut(jaw, mouth)) },
    { name: "lip", shape: "free", color: "lip", mesh: free(cut(inlay(jaw, put(new BoxGeometry(40, 40, 4), [0, 0, 8.4])), clear)) },
    { name: "gill", shape: "free", color: "edge", mesh: free(cut(inlay(jaw, put(new BoxGeometry(40, 2.2, 14), [0, -1.8, 20])), clear)) },
    { name: "bill", shape: "free", color: "bill", mesh: free(blade) },
    { name: "billedge", shape: "free", color: "edge", mesh: free(inlay(blade, put(new BoxGeometry(2.2, 5, 36), [0, -4, 45], [-3.6, 0, 0]), 0.4)) },
  ],
});
