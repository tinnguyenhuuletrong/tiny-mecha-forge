import { CylinderGeometry } from "three";
import { defineModule, free, put, warp } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { CURL, nib } from "../parts/notary.ts";

const door = nib({
  spine: [
    [24.2, 2],
    [10, 5],
    [-8, 5.4],
    [-25, 1.6],
  ],
  half: 16,
  arch: 5,
  thick: 2.6,
  tail: 0.74,
  shoulder: 0.3,
});
const small = nib({
  spine: [
    [3.6, 0],
    [-4, 0],
  ],
  half: 2.7,
  arch: 0.7,
  thick: 1.4,
});
// Sealing wax runs out round the stamp, so the rim is never a true circle.
const wax = warp(new CylinderGeometry(7.4, 8, 3, 32, 1), ([x, y, z]) => {
  const a = Math.atan2(z, x),
    k = 1 + 0.07 * Math.sin(3 * a + 0.6) + 0.05 * Math.sin(5 * a + 2);
  return [x * k, y, z * k];
});
const curlRight = door.line(CURL);
const seal: Vec3 = door.at(0.33, 0, 0.6);

export default defineModule({
  name: "charter",
  title: "Charter",
  concept:
    "The nib of a pen for writing on city walls, worn on the arm point down. A treaty is only worth the shield behind it, so the treaty's wax seal is on the shield.",
  fits: ["arm"],
  size: "L",
  hp: 110,
  palette: {
    lacquer: "@second",
    gold: "@accent",
    wax: "@main",
    dark: { color: "#17151a", finish: "matte" },
  },
  parts: [
    { name: "strap", shape: "box", color: "dark", size: [7, 10, 8], chamfer: 1, pos: [0, 0, 1] },
    { name: "door", shape: "free", color: "lacquer", mesh: free(door.body) },
    { name: "doorrim", shape: "free", color: "gold", mesh: free(door.rim(1.7)) },
    {
      name: "goldtip",
      note: "the iridium point",
      shape: "free",
      color: "gold",
      mesh: free(door.point(0.76)),
    },
    { name: "slit", shape: "free", color: "dark", mesh: free(door.slit(0.4, 1.4, 0.93, 1)) },
    { name: "curl", shape: "tube", color: "gold", r: [0.5, 1, 1.1, 1, 0.9, 0.8, 0.7, 0.9], path: curlRight, mirror: true },
    { name: "seal", shape: "free", color: "wax", pos: seal, mesh: free(put(wax, [0, 0, 0], [90, 0, 0])) },
    { name: "sealring", shape: "ring", color: "gold", r: 5.4, thick: 0.9, axis: "z", pos: [seal[0], seal[1], seal[2] + 1.5] },
    { name: "sealmark", shape: "free", color: "gold", pos: [seal[0], seal[1], seal[2] + 1.8], mesh: free(small.body) },
    { name: "spine", shape: "box", color: "gold", size: [3, 34, 3], chamfer: 0.8, pos: [0, 0, 5] },
    { name: "backpad", shape: "box", color: "wax", size: [14, 16, 3], chamfer: 1, pos: [0, 0, 4.4] },
  ],
});
