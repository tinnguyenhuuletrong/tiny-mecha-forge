import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "keystone",
  title: "Keystone hammer",
  concept: "The block from the top of an arch, on a stick.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  second: { at: [0, 0, 15] },
  palette: {
    stone: { color: "#dccaa4", finish: "matte" },
    roof: "#7b3350",
    iron: { color: "#474c57", finish: "metal" },
    timber: { color: "#8a5836", finish: "matte" },
  },
  parts: [
    { name: "haft", shape: "cyl", color: "timber", r: 1.7, h: 44, axis: "z", sides: 12, pos: [0, 0, 11] },
    { name: "pommel", shape: "ball", color: "iron", size: [5, 5, 5], pos: [0, 0, -11] },
    { name: "wrap", shape: "cyl", color: "iron", r: 2.2, h: 1.6, axis: "z", sides: 12, pos: [0, 0, 8], copies: { n: 4, step: [0, 0, 4] } },
    { name: "block", shape: "box", color: "stone", size: [13, 23, 13], taper: [0.86, 0.86], chamfer: 2, pos: [0, 0, 34] },
    {
      name: "blockband",
      shape: "box",
      color: "iron",
      size: [13.6, 3, 13.6],
      chamfer: 0.6,
      pos: [0, -7, 34],
      copies: { n: 2, step: [0, 14, 0], scale: 0.93 },
    },
    { name: "strikeface", shape: "box", color: "roof", size: [11, 3, 11], chamfer: 0.9, pos: [0, -13, 34] },
  ],
});
