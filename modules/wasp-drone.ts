import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "wasp-drone",
  title: "Lantern wasp",
  concept: "A paper lantern with a sting; keeps pace beside its mech and lights what it is about to shoot.",
  fits: ["drone"],
  size: "M",
  hp: 15,
  muzzles: [[0, -1, 15]],
  effects: [{ play: "rivet-spit", on: "shot", size: 0.6 }],
  palette: { shell: "@accent", band: "@main", steel: { color: "#545b66", finish: "metal" }, lamp: { color: "#ffd76a", finish: "glow" } },
  parts: [
    { name: "lantern", shape: "ball", color: "shell", size: [13, 13, 15], pos: [0, 0, 0] },
    { name: "band", shape: "ring", color: "band", r: 6.2, thick: 1.6, pos: [0, 0, -2], copies: { n: 2, step: [0, 0, 4] } },
    { name: "lamp", shape: "ball", color: "lamp", size: [6, 6, 4], pos: [0, 1.4, 6.4] },
    { name: "sting", shape: "cyl", color: "steel", r: 1.2, h: 10, axis: "z", sides: 10, pos: [0, -2.4, 9.4] },
    {
      name: "wing",
      shape: "plate",
      color: "band",
      outline: [
        [0, 0],
        [4, 4],
        [3, 5.6],
        [-1, 5],
      ],
      depth: 1,
      bevel: 0.2,
      pos: [3, 4, -1],
      rot: [0, 20, -24],
      mirror: true,
      copies: { n: 2, step: [0, -1, -4], scale: 0.8 },
    },
  ],
});
