import { CylinderGeometry, LatheGeometry, Vector2 } from "three";
import { cut, defineModule, free, put, range, skin, warp } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// The shell is one skin over rings that wind round the barrel line and shrink towards the back.
const TURNS = 3.4;
const shell = skin(
  range(84, (_, t): Vec3[] => {
    const a = t * TURNS * Math.PI * 2,
      r = 5 * (1 - t) ** 1.05 + 0.4, // the tube
      R = 2.6 * (1 - t), // how far it winds from the middle line
      z = 13.5 - 27 * t ** 1.15;
    return range(14, (k): Vec3 => {
      const b = (k / 14) * Math.PI * 2,
        rib = 1 + 0.1 * Math.max(0, Math.cos(b)) * (0.5 + 0.5 * Math.cos(t * 60 * Math.PI)), // knobs along the outside
        out = R + Math.cos(b) * r * rib;
      return [Math.cos(a) * out, 6 + Math.sin(a) * out, z + Math.sin(b) * r];
    });
  }),
);
const flare = warp(
  new LatheGeometry(
    [
      [4.2, 0],
      [4.6, 8],
      [5.6, 14],
      [8, 18],
      [7.2, 18.2],
      [4.6, 14.5],
      [3.4, 8],
      [3.2, 0],
      [4.2, 0],
    ].map(([r, y]) => new Vector2(r, y)),
    28,
  ).rotateX(Math.PI / 2),
  ([x, y, z]) => {
    const wave = 1 + (z > 13 ? 0.07 * Math.sin(Math.atan2(y, x) * 7) : 0); // the lip ripples like a real one
    return [x * wave, y * wave, z];
  },
);

export default defineModule({
  name: "conch-cannon",
  title: "Conch cannon",
  concept: "A sea shell you blow into, grown to cannon size. It fires one low note that knocks things over.",
  fits: ["hand", "ship-gun", "tank-gun"],
  size: "M",
  hold: "gun",
  muzzles: [[0, 5, 37]],
  effects: [{ play: "low-note", on: "shot", color: "lip" }],
  palette: { shell: "#e9c9a6", lip: "#e2766a", dark: { color: "#24272e", finish: "matte" }, trim: { color: "#b08a3e", finish: "metal" } },
  parts: [
    { name: "grip", shape: "box", color: "dark", size: [2.8, 8, 3.6], pos: [0, -0.5, 0] },
    { name: "shell", shape: "free", color: "shell", mesh: free(shell) },
    {
      name: "mouth",
      shape: "free",
      color: "lip",
      pos: [0, 5, 19],
      mesh: free([{ geometry: flare }, { geometry: put(new CylinderGeometry(3.6, 3.6, 2, 20), [0, 0, 3], [90, 0, 0]), color: "dark" }]),
    },
    {
      name: "band",
      shape: "free",
      color: "trim",
      pos: [0, 5, 18],
      mesh: free(
        cut(
          new CylinderGeometry(6.2, 6.8, 4, 24).rotateX(Math.PI / 2),
          ...range(6, (i) => put(new CylinderGeometry(0.8, 0.8, 20, 10), [0, 0, 0], [0, 0, i * 30])),
        ),
      ),
    },
  ],
});
