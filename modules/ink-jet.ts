import { defineModule } from "../src/forge.ts";

// Room for size M on "ship-engine" (a booster above the legs, at the back of the deck): x -10 to 10, y -2 to 20, z -10 to 10.
// +y points out of the socket, to the back, +z is up, the origin is the plug.
export default defineModule({
  name: "ink-jet",
  title: "Ink jet",
  concept: "A squid's mantle used as a jet: it takes water in at the side and pushes a black jet out of the back.",
  fits: ["ship-engine"],
  size: "M",
  effects: [{ play: "ink-trail", on: "always", at: [0, 15, 0], toward: [0, 1, 0] }],
  palette: { sac: "@main", sucker: "@second", nozzle: { color: "#1f1830", finish: "matte" }, glow: { color: "#b58cff", finish: "glow" } },
  parts: [
    {
      name: "sac",
      shape: "lathe",
      color: "sac",
      sides: 24,
      profile: [
        [0, -1],
        [6, -1],
        [7.6, 4],
        [6.2, 9],
        [3.6, 12],
        [0, 12],
      ],
    },
    { name: "nozzle", shape: "cyl", color: "nozzle", axis: "y", r: 3.4, r2: 2.2, h: 6, sides: 16, pos: [0, 12, 0] },
    { name: "glow", shape: "ring", color: "glow", axis: "y", r: 2.6, thick: 0.7, pos: [0, 15.3, 0] },
    {
      name: "sucker",
      shape: "ball",
      color: "sucker",
      size: [1.6, 1.6, 1.6],
      pos: [7.2, 4, 0],
      copies: { n: 6, orbit: [0, 60, 0], orbitAt: [0, 4, 0] },
    },
  ],
});
