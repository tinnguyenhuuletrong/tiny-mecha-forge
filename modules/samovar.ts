import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "samovar",
  title: "Samovar",
  concept: "A tea boiler that has been left on the fire for too long, laid on its side: all the steam goes out at the back.",
  fits: ["ship-engine"],
  size: "M",
  effects: [{ play: "jet", on: "always", at: [0, 16, 0], toward: [0, 1, 0] }],
  palette: {
    pot: "@main",
    band: "@accent",
    steel: { color: "#8d949e", finish: "metal" },
    dark: { color: "#1d2027", finish: "matte" },
    fire: { color: "#ffb347", finish: "glow" },
  },
  parts: [
    {
      name: "pot",
      shape: "lathe",
      color: "pot",
      sides: 24,
      profile: [
        [0, -1.6],
        [5, -1.6],
        [8.4, 2],
        [8.8, 5],
        [6.4, 9],
        [4.6, 10.4],
        [0, 10.4],
      ],
    },
    { name: "band", shape: "ring", color: "band", axis: "y", r: 8.6, thick: 0.9, pos: [0, 4, 0] },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      sides: 24,
      profile: [
        [4, 9.6],
        [4.4, 11.4],
        [7.4, 18.4],
        [6.4, 18.4],
        [3.6, 12],
      ],
    },
    { name: "fire", shape: "cyl", color: "fire", r: 5.2, h: 1, pos: [0, 15.6, 0], sides: 20 },
    { name: "handle", shape: "ring", color: "dark", axis: "z", r: 2, thick: 0.8, pos: [7.2, 5, 0], mirror: true },
  ],
});
