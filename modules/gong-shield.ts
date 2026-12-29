import { defineModule } from "../src/forge.ts";

// Room for size L on "arm" (shields, bucklers, wrist weapons): x -17 to 17, y -26 to 26, z -5 to 14.
// +z is the face, +y up, the origin is the strap on the forearm.
export default defineModule({
  name: "gong-shield",
  title: "Gong shield",
  concept:
    "A temple gong hung in a dark frame and carried on the arm. The frame is the strap and the hanging; the gong is the face. It is taller than it is wide, so it covers the body from shoulder to hip.",
  fits: ["arm"],
  size: "L",
  muzzles: [],
  palette: {
    body: "@second",
    trim: "@accent",
    dark: { color: "#24272e", finish: "matte" },
  },
  parts: [
    { name: "strap", shape: "box", color: "dark", size: [6, 8, 5], pos: [0, 0, -0.5] },
    { name: "spine", shape: "box", color: "dark", size: [3, 40, 4], pos: [0, 0, 0] },
    { name: "topbar", shape: "box", color: "dark", size: [32, 3, 4], pos: [0, 21.5, 0] },
    { name: "bottombar", shape: "box", color: "dark", size: [32, 3, 4], pos: [0, -21.5, 0] },
    { name: "post", shape: "box", color: "dark", size: [3, 46, 4], pos: [14.5, 0, 0], mirror: true },
    {
      name: "gong",
      shape: "plate",
      color: "body",
      outline: [
        [13, 0],
        [11.3, 10.5],
        [6.5, 18.2],
        [0, 21],
        [-6.5, 18.2],
        [-11.3, 10.5],
        [-13, 0],
        [-11.3, -10.5],
        [-6.5, -18.2],
        [0, -21],
        [6.5, -18.2],
        [11.3, -10.5],
      ],
      depth: 3,
      pos: [0, 0, 2.5],
      inset: { color: "trim", margin: 2.4 },
    },
    { name: "boss", shape: "ball", color: "dark", size: [8, 8, 6], pos: [0, 0, 4] },
  ],
});
