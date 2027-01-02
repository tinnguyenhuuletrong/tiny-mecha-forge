import { defineCreature } from "../src/body.ts";
import { BUG } from "../bodies/bug.ts";
import { WAYS, both, gem, limb, spike, talon } from "../parts/chitin.ts";
import { free, hull } from "../src/forge.ts";

// Fourteen of them run over the field at once, and each is as large as a coin. So: one big light, and nothing small.
export default defineCreature(BUG, {
  name: "fusemite",
  title: "Fusemite",
  concept:
    "A child of Broodheart, and a bomb on eight legs. All of its belly is the charge, and it shines through: you see from far what it will do.",
  size: 0.6,
  palette: {
    shell: "#6a2fb0",
    flesh: "#3a1d57",
    bone: { color: "#eadfc4", finish: "matte" },
    charge: { color: "#ff6a24", finish: "glow" },
  },
  effects: [
    { play: "fuse-pop", on: ["collapse"], bone: "belly", at: [0, 12, -20], toward: [0, 1, 0] },
    { play: "fuse-pop", on: "break" },
  ],
  parts: [
    { name: "shield", bone: "body", shape: "free", color: "shell", mesh: free(hull(both([0, 15, 2], [14, 10, -8], [16, 2, 11], [0, 7, 17], [10, -7, 9], [10, -7, -11]))) }, // prettier-ignore
    { name: "horn", bone: "body", shape: "free", color: "bone", mesh: free(spike([10, 8, 6], [19, 15, 11], [20, 20, 25], 4.4)), mirror: true },
    { name: "skull", bone: "head", shape: "free", color: "flesh", mesh: free(hull(both([0, 11, 0], [13, 4, 0], [9, 6, 15], [7, -5, 17], [9, -6, 2]))) }, // prettier-ignore
    { name: "eye", bone: "head", shape: "free", color: "charge", mesh: free(gem(4, [8, 5, 8])), pos: [7, 7.6, 9], rot: [20, 0, -20], mirror: true },
    { name: "fang", bone: "fang.L", shape: "free", color: "bone", mesh: free(spike([1.5, 1, -2], [6, 0.5, 9], [-3, -1, 18], 4)) },
    // The belly: a big lit drop in a dark bowl, with one strap of shell over it.
    { name: "bowl", bone: "belly", shape: "free", color: "flesh", mesh: free(hull(both([7, 3, -4], [18, 1, -18], [13, 0, -35], [9, -11, -12], [8, -11, -30], [0, -2, -44]))) }, // prettier-ignore
    { name: "charge", bone: "belly", shape: "free", color: "charge", mesh: free(gem(7, [33, 20, 36])), pos: [0, 7, -21] },
    { name: "strap", bone: "belly", shape: "free", color: "shell", mesh: free(hull(both([4, 15, -1], [5, 18.6, -14], [2.4, 18.4, -30], [4, 8, 0], [5, 12, -14], [2.4, 12, -30], [0, 9, -41]))) }, // prettier-ignore
    ...WAYS.flatMap((way, i) => {
      const n = (i + 1) as 1 | 2 | 3 | 4,
        far = n === 4 ? { out: 21, up: 15 } : { out: 19, up: 14 };
      return [
        { name: `thigh${n}`, bone: `leg${n}.L`, shape: "free", color: "flesh", mesh: free(limb(way, far.out, far.up, [7, 7], [9, 9])) } as const,
        // The shin and the foot are one long thorn.
        { name: `thorn${n}`, bone: `foot${n}.L`, shape: "free", color: "shell", mesh: free(talon(way, far.out, 33, 4.6)) } as const,
      ];
    }),
  ],
});
