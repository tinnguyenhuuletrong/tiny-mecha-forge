import type { BufferGeometry } from "three";
import { defineModule, free, group, put, warp } from "../src/forge.ts";
import { axe, drop, flame } from "../parts/axe.ts";

// Two axe heads back to back, the lower one bigger, all bowed round the arm.
const top = axe({ length: 22, neck: 21, flare: 29, thick: 5, thin: 1.4, bulge: 5, curve: 2 });
const low = axe({ length: 28, neck: 21, flare: 33, thick: 5, thin: 1.4, bulge: 7, curve: 1.8 });
const WAIST = 3;
const bow = (g: BufferGeometry) => warp(g, ([x, y, z]) => [x, y + WAIST, z + 9.4 - 0.021 * x * x]);
const both = (up: BufferGeometry, down: BufferGeometry) => bow(group(up, put(down, [0, 0.6, 0], [0, 180, 180]))); // 0.6u over each other: a shared end face tears in the game file;

export default defineModule({
  name: "double-bit",
  title: "Double bit",
  concept: "A double-bitted fire axe as tall as a door: it opens the way in, then stands between the fire and whoever is being carried out.",
  fits: ["arm"],
  effects: [{ play: "axe-scrape", on: ["run", "boost"], at: [0, -24, 0], toward: [0, -1, 0] }],
  size: "L",
  palette: {
    shell: "@main",
    coat: "@second",
    signal: "@accent",
    dark: { color: "#22252d", finish: "matte" },
    steel: { color: "#c3ccd6", finish: "metal" },
    water: { color: "#58d8ff", finish: "glow" },
  },
  parts: [
    { name: "plate", shape: "free", color: "shell", mesh: free(both(top.body(0.84), low.body(0.84))) },
    { name: "edges", shape: "free", color: "steel", mesh: free(both(top.edge(0.8), low.edge(0.8))) },
    { name: "field", shape: "free", color: "coat", mesh: free(both(top.field(0.8, -0.02, 0.68), low.field(0.8, -0.02, 0.7, 0.5, -1))) },
    { name: "flame", shape: "free", color: "signal", pos: [0, 0, 11], mesh: free(flame(1.6, 1.12)) },
    { name: "drop", shape: "free", color: "water", pos: [0, 0, 12.2], mesh: free(drop(1.2, 1.05)) },
    // the inside
    { name: "backfield", shape: "free", color: "coat", mesh: free(both(top.field(0.8, -0.02, 0.68, 0.5, -1), low.field(0.8, -0.02, 0.7, 0.5, 1))) },
    { name: "rung", shape: "box", color: "steel", size: [19, 2, 2.4], chamfer: 0.5, pos: [0, 15, 5.6], copies: { n: 4, step: [0, -9.4, 0] } },
    { name: "rail", shape: "box", color: "steel", size: [2.2, 36, 2.6], chamfer: 0.5, pos: [7.4, 1, 5], mirror: true },
    { name: "strap", shape: "box", color: "dark", size: [7, 12, 9], chamfer: 1.4, pos: [0, 0, 2.4] },
  ],
});
