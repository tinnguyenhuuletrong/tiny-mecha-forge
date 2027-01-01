import { defineModule, free, hull, inlay, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// The keel of a paper dart: straight along the fold, deep at the back, nothing at the tip.
// As a sword the fold is its spine and the open side its edge. Under the ship the fold lies on the belly.
const twin = (list: readonly Vec3[]): Vec3[] => list.flatMap(([x, y, z]): Vec3[] => [[x, y, z], [-x, y, z]]); // prettier-ignore
const blade = hull(twin([[3, 3, 8], [3, -2, 8], [0.7, -21, 13], [2.4, -0.4, 34], [0.4, -5.4, 61], [0.4, -6.4, 60.4]])); // prettier-ignore
// The slanted bars of an air letter, printed across the sheet just ahead of the guard.
const bar = (z: number) => hull(twin([[9, 0, z], [9, 0, z + 2.6], [9, -26, z + 7], [9, -26, z + 9.6]])); // prettier-ignore

export default defineModule({
  name: "papercut",
  title: "Papercut",
  concept:
    "A sheet folded once more than it should be: the thinnest thing in the post office, and the only one that ever drew blood. Under the ship it is the keel of the dart.",
  fits: ["hand", "ship-gun"],
  size: "L",
  hold: "blade",
  muzzles: [[0, -5.6, 62.1]], // as the gun of a ship it fires from the tip
  second: { at: [0, 0, -10] },
  effects: [{ play: "paper-volley", on: "shot", color: "corner" }],
  palette: {
    sheet: "@second",
    fold: "@main",
    corner: "@accent",
    wrap: { color: "#1c2350", finish: "matte" },
    edge: { color: "#ffd84a", finish: "glow" },
  },
  parts: [
    { name: "hilt", shape: "cyl", color: "wrap", r: 1.6, h: 24, axis: "z", sides: 12, pos: [0, 0, -4] },
    {
      name: "hiltstripe",
      shape: "cyl",
      color: "sheet",
      r: 1.8,
      h: 1.4,
      axis: "z",
      sides: 12,
      pos: [0, 0, -14.6],
      copies: { n: 4, step: [0, 0, 2.6] },
    },
    { name: "blade", shape: "free", color: "sheet", mesh: free(blade) },
    { name: "spine", shape: "free", color: "fold", mesh: free(inlay(blade, hull(twin([[9, 7, 5], [9, -4, 5], [9, 1, 64], [9, -5.8, 64]])), 0.7)) }, // prettier-ignore
    { name: "cutting", shape: "free", color: "edge", mesh: free(hull(twin([[0.5, -19, 12.4], [0.5, -22.6, 13], [0.5, -6.4, 61.6], [0.5, -8.4, 61], [0.5, -19, 18]]))) }, // prettier-ignore
    { name: "bars", shape: "free", color: "wrap", mesh: free([{ geometry: inlay(blade, bar(18), 0.45) }, { geometry: inlay(blade, bar(28), 0.45) }, { geometry: inlay(blade, bar(23), 0.45), color: "corner" }]) }, // prettier-ignore
    { name: "dogear", shape: "free", color: "corner", mesh: free(inlay(blade, hull(twin([[9, -12, 6], [9, -26, 6], [9, -26, 24]])), 0.8)) }, // prettier-ignore
    { name: "guard", shape: "free", color: "fold", mesh: free(hull(twin([[8, 1, 7], [2.6, 5.6, 6], [2.6, -7, 6], [2.4, 4, 11], [2.4, -5, 11], [2, 2.4, 2.6], [2, -2.4, 2.6]]))) }, // prettier-ignore
    { name: "pommel", shape: "free", color: "corner", mesh: free(hull([...range(6, (i): Vec3 => [Math.cos(i * 1.047) * 3.6, Math.sin(i * 1.047) * 3.6, -20]), [1.4, 0, -15.4], [-1.4, 0, -15.4], [0, 1.4, -15.4], [0, -1.4, -15.4]])) }, // prettier-ignore
  ],
});
