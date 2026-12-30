import { defineModule, free } from "../src/forge.ts";
import { heart, petals } from "../parts/tet.ts";

// Room for size L on "arm" (shields, bucklers, wrist weapons): x -17 to 17, y -26 to 26, z -5 to 14.
// +z is the face, +y up, the origin is the strap on the forearm.
export default defineModule({
  name: "banh-chung",
  title: "Bánh chưng shield",
  concept:
    "The square New Year cake that stands for the earth: sticky rice in dong leaves, tied with bamboo string, carried as a wall. Look behind it: somebody already cut it, and there are the rice, the mung bean and the pork.",
  fits: ["arm"],
  size: "L",
  muzzles: [],
  palette: {
    leaf: { color: "#1d5a24", finish: "armor" },
    fold: { color: "#2f7a2c", finish: "armor" },
    string: { color: "#ead9a0", finish: "matte" },
    label: { color: "#c4160e", finish: "gloss" },
    mai: { color: "#f7b500", finish: "armor" },
    rice: { color: "#eef0cf", finish: "matte" },
    bean: { color: "#e8b83a", finish: "matte" },
    pork: { color: "#c9705e", finish: "matte" },
    dark: { color: "#24272e", finish: "matte" },
  },
  parts: [
    { name: "strap", shape: "box", color: "dark", size: [4.6, 7, 5], pos: [0, 0, -1.5] },
    { name: "cake", shape: "box", color: "leaf", size: [31.5, 31.5, 9.5], chamfer: 2.4, pos: [0, 0, 5] },
    // the leaves cross over each other on the face
    {
      name: "leafwrap",
      shape: "plate",
      color: "fold",
      outline: [
        [-13.6, 13.6],
        [13.6, 13.6],
        [13.6, 6],
        [-13.6, -8],
      ],
      depth: 1.6,
      bevel: 0.4,
      pos: [0, 0, 10],
    },
    { name: "stringup", shape: "box", color: "string", size: [2.8, 33, 11.4], chamfer: 0.7, pos: [6.6, 0, 5.2], mirror: true },
    {
      name: "stringacross",
      shape: "box",
      color: "string",
      size: [33, 2.8, 11.6],
      chamfer: 0.7,
      pos: [0, 6.6, 5.2],
      copies: { n: 2, step: [0, -13.2, 0] },
    },
    {
      name: "label",
      shape: "plate",
      color: "label",
      outline: [
        [0, 12.4],
        [12.4, 0],
        [0, -12.4],
        [-12.4, 0],
      ],
      depth: 2.2,
      bevel: 0.4,
      pos: [0, 0, 11.2],
      inset: { color: "mai", margin: 1.1, lift: 0.2 },
    },
    {
      name: "labelheart",
      shape: "plate",
      color: "label",
      outline: [
        [0, 9.4],
        [9.4, 0],
        [0, -9.4],
        [-9.4, 0],
      ],
      depth: 1.4,
      bevel: 0.2,
      pos: [0, 0, 12.2],
    },
    { name: "blossom", shape: "free", color: "mai", pos: [0, -0.3, 12.7], mesh: free(petals(6.6, 0.12)) },
    { name: "blossomheart", shape: "free", color: "label", pos: [0, -0.3, 12.3], mesh: free(heart(5.6)) },
    // the back is the cut side
    { name: "rice", shape: "box", color: "rice", size: [26.5, 26.5, 1.6], chamfer: 0.5, pos: [0, 0, 0] },
    { name: "bean", shape: "box", color: "bean", size: [22, 11, 1.6], chamfer: 0.5, pos: [0, 0, -0.7] },
    { name: "pork", shape: "box", color: "pork", size: [19, 5.4, 1.6], chamfer: 0.5, pos: [0, 0, -1.3] },
  ],
});
