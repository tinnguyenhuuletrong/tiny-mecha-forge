import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "drainpipe",
  title: "Drainpipe",
  concept: "A storm drain, taken off a wall and pointed at somebody: one fat pipe with a collar at every joint.",
  fits: ["tank-gun", "ship-gun"],
  size: "M",
  muzzles: [[0, 6.4, 39]],
  effects: [{ play: "drain-blast", on: "shot" }],
  palette: {
    pipe: "@second",
    mantle: "@main",
    collar: "@accent",
    steel: { color: "#59606b", finish: "metal" },
    dark: { color: "#1d2027", finish: "matte" },
  },
  parts: [
    { name: "cradle", shape: "box", color: "steel", size: [9, 5, 14], pos: [0, 1, -3], chamfer: 1 },
    { name: "mantlet", shape: "box", color: "mantle", size: [15, 11, 11], pos: [0, 6.4, -3], chamfer: 2.4, taper: [0.8, 0.8] },
    { name: "pipe", shape: "cyl", color: "pipe", axis: "z", r: 3.4, h: 35, pos: [0, 6.4, 18.5], sides: 20 },
    {
      name: "collar",
      shape: "cyl",
      color: "collar",
      axis: "z",
      r: 4.2,
      h: 2.6,
      pos: [0, 6.4, 8],
      sides: 20,
      bevel: 0.5,
      copies: { n: 3, step: [0, 0, 10] },
    },
    { name: "muzzle", shape: "cyl", color: "steel", axis: "z", r: 5, h: 6, pos: [0, 6.4, 35.4], sides: 20, bevel: 0.8 },
    { name: "bore", shape: "cyl", color: "dark", axis: "z", r: 3.4, h: 1, pos: [0, 6.4, 38.2], sides: 20 },
  ],
});
