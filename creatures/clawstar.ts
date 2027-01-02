import { defineCreature } from "../src/body.ts";
import { STARSHIP } from "../bodies/starship.ts";
import { both, gem, hook, spike } from "../parts/chitin.ts";
import { free, hull } from "../src/forge.ts";

// A boss in a game seen from above: an eye and three claws. Each hit tears one claw off, so you see at once how much is left of it.
// It is drawn with few and large faces on purpose: in the game it is 1,500 triangles.
export default defineCreature(STARSHIP, {
  name: "clawstar",
  title: "Clawstar",
  concept:
    "The ship that brought the swarm. Nobody built it: it grew. One eye that burns, a lid of bone, and three claws that it holds round its prey. Its violet shell and pale horn are those of Broodheart, for it is her elder sister.",
  size: 2.4,
  palette: {
    shell: "#6a2fb0",
    flesh: "#3a1d57",
    bone: { color: "#eadfc4", finish: "matte" },
    eye: { color: "#ff3fa8", finish: "glow" },
    edge: "#9a5be0",
  },
  effects: [
    { play: "star-burn", on: ["hover"], bone: "hull", at: [11.5, -0.3, -26], toward: [0, 0, -1], mirror: true },
    { play: "jet", on: ["fly"], bone: "hull", at: [11.5, -0.3, -26], toward: [0, 0, -1], mirror: true, size: 0.5 },
    { play: "star-gather", on: ["gaze"], bone: "eye", at: [0, 9, 10], toward: [0, 0.8, 1] },
    { play: "star-surge", on: ["gaze"], bone: "hull" },
    { play: "star-glare", on: ["gaze@hit"], bone: "eye", at: [0, 9, 10], toward: [0, 0.8, 1] },
    { play: "clang", on: ["pinch@hit"], bone: "hull", at: [0, 0, 24] },
    { play: "claw-torn", on: ["shake"], bone: "arm.L", at: [0, 2, 0], toward: [0, 1, 0] },
    { play: "claw-torn", on: ["fall"], bone: "hull", at: [0, 8, -6], toward: [0, 1, 0], size: 1.8 },
    { play: "claw-torn", on: "break" },
  ],
  parts: [
    // The hull: a flat almond, highest behind the eye.
    { name: "hull", bone: "hull", shape: "free", color: "shell", mesh: free(hull(both([0, 11, -7], [9, 9.6, -6], [0, 5, 20], [10, 4, 18], [19, 1, 6], [21, 1.5, -7], [13, 5, -19], [0, 6, -25], [7, -6, 15], [14, -7, -4], [8, -4, -19]))) }, // prettier-ignore
    { name: "belly", bone: "hull", shape: "free", color: "flesh", mesh: free(hull(both([0, -4, 21], [11, -3, 11], [15, -3, -8], [6, -2, -22], [0, -12, 6], [5, -11, -8]))) }, // prettier-ignore
    { name: "plate", bone: "hull", shape: "free", color: "edge", mesh: free(hull(both([4, 10, -8], [10, 9, -8], [4, 7, -20], [9, 6, -17], [4, 13, -9], [8.4, 12, -9], [4, 8.6, -19], [7.6, 8, -17]))) }, // prettier-ignore
    // Teeth of bone under the eye: its jaw.
    { name: "tusk", bone: "hull", shape: "free", color: "bone", mesh: free(spike([8, 1, 15], [11, -1, 23], [5, -3, 33], 3.4)), mirror: true },
    // Two fires push it from behind.
    { name: "vent", bone: "hull", shape: "free", color: "flesh", mesh: free(hull(both([7.6, 4, -14], [16, 3, -13], [7.6, -4, -14], [15, -4, -13], [9, 3, -25], [14, 2.4, -24], [9, -3, -25], [14, -3, -24]).filter(([x]) => x > 0))), mirror: true }, // prettier-ignore
    {
      name: "fire",
      bone: "hull",
      shape: "free",
      color: "eye",
      mesh: free(gem(4, [5.6, 3, 5.6])),
      pos: [11.5, -0.3, -24.6],
      rot: [-90, 45, 0],
      mirror: true,
    },

    { name: "eyeball", bone: "eye", shape: "free", color: "eye", mesh: free(gem(8, [20, 12, 20])), pos: [0, 3.4, 3], rot: [30, 0, 0] },
    { name: "pupil", bone: "eye", shape: "free", color: "flesh", mesh: free(hull(both([1.9, -0.8, 0], [0, -0.8, 7], [0, -0.8, -7], [1.5, 1, 0], [0, 1, 5.6], [0, 1, -5.6]))), pos: [0, 8.2, 5.8], rot: [30, 0, 0] }, // prettier-ignore
    { name: "lid", bone: "lid", shape: "free", color: "bone", mesh: free(hull(both([12, 4, 1], [10, 10, 3.5], [0, 12.4, 5.5], [12, 4, -5], [9, 11, -4], [0, 13, -4], [0, 8, -8], [0, 9, 4]))) }, // prettier-ignore

    // Each arm: a thick shoulder of dark flesh with a plate on it, and a blade like a sickle that looks ahead.
    { name: "arm", bone: "arm.L", shape: "free", color: "flesh", mesh: free(hull([[-3, 4, 5], [-3, 4, -6], [-3, -4, 4], [-3, -4, -5], [27, 6.4, -2], [27, 6, -10.4], [27, -1.6, -2.6], [27, -1.4, -9.6]])) }, // prettier-ignore
    { name: "guard", bone: "arm.L", shape: "free", color: "shell", mesh: free(hull([[3, 5, 7], [3, 5, -8], [14, 11, 2], [14, 10.5, -8], [25, 9.6, 1.6], [24, 9, -12], [14, 2, 7], [24, 3.6, 3], [14, 1.5, -12]])) }, // prettier-ignore
    { name: "barb", bone: "arm.L", shape: "free", color: "bone", mesh: free(spike([18, 6, -8], [21, 9, -14], [30, 11, -23], 3.2)) },
    {
      name: "blade",
      bone: "blade.L",
      shape: "free",
      color: "shell",
      mesh: free(hook([[-5, 0, -6], [5, 0.6, 0], [10, 0.4, 12], [8, -0.6, 27], [-3, -2, 44]], [5, 7.6, 7, 5], [4.6, 5.4, 4.6, 3])), // prettier-ignore
    },
    {
      name: "cutting",
      bone: "blade.L",
      shape: "free",
      color: "bone",
      mesh: free(hook([[-2, 0.2, 2], [3, 0.4, 10], [3, -0.4, 22], [-4, -1.8, 38], [-12, -3, 49]], [3, 5.4, 5.6, 4.4], [2.4, 2.8, 2.6, 2])), // prettier-ignore
    },

    { name: "stem", bone: "tail1", shape: "free", color: "flesh", mesh: free(hull(both([6.4, 2, 3], [5, -4.4, 3], [0, 5.6, 2], [4.6, 6, -17], [3.4, 0.4, -17], [0, 8.4, -16]))) }, // prettier-ignore
    { name: "ridge", bone: "tail1", shape: "free", color: "shell", mesh: free(hull(both([6, 4, -1], [6, 7, -14], [0, 9.6, -2], [0, 12, -12], [0, 7, -18], [0, 4, 3]))) }, // prettier-ignore
    { name: "hook", bone: "tail2", shape: "free", color: "bone", mesh: free(hook([[0, 0.6, 2], [0, 3.6, -9], [0, 11, -17], [0, 24, -16]], [4.6, 5, 4], [4, 3.8, 2.8])) }, // prettier-ignore
  ],
});
