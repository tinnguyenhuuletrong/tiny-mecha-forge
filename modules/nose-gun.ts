import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "nose-gun",
  title: "Nose gun",
  concept: "The pointed chin of a starfighter, with a small gun in its tip.",
  fits: ["ship-gun"],
  size: "S",
  muzzles: [[0, 3, 20]],
  effects: [{ play: "muzzle", on: "shot" }],
  palette: { chin: "@main", dark: { color: "#20242e", finish: "matte" } },
  parts: [
    {
      name: "chin",
      shape: "loft",
      color: "chin",
      corner: 0.2,
      pos: [0, 3, -7],
      rot: [90, 0, 0],
      rings: [
        { y: 0, w: 9.6, d: 9 },
        { y: 12, w: 9, d: 7.4 },
        { y: 21, w: 6, d: 5 },
      ],
    },
    { name: "muzzle", shape: "cyl", color: "dark", axis: "z", r: 1.8, h: 7, sides: 8, pos: [0, 3, 16.4] },
  ],
});
