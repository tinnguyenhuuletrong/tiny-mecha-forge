import { defineModule } from "../src/forge.ts";
import track from "./plain-track.ts";
export default defineModule({
  ...track,
  name: "eclipse-track",
  title: "Eclipse track",
  concept: "A continuous track under a sloped flight-blue sponson, with an ivory flash over each bank of road wheels.",
  palette: { ...track.palette, hull: "@main", ivory: "@second", signal: "@accent" },
  parts: [
    ...track.parts,
    {
      name: "sponson",
      shape: "loft",
      color: "hull",
      corner: 0.16,
      pos: [3, 0, 0],
      rings: [
        { y: 12, w: 16, d: 70 },
        { y: 18, w: 22, d: 78 },
        { y: 25, w: 19, d: 63 },
        { y: 28, w: 13, d: 43 },
      ],
    },
    {
      name: "flank",
      shape: "plate",
      color: "ivory",
      pos: [12, 19, 0],
      rot: [0, 90, 0],
      outline: [
        [-32, -2],
        [-25, 4],
        [24, 4],
        [33, -2],
        [6, 0],
        [-12, -1],
      ],
      depth: 2,
    },
    { name: "marker", shape: "box", color: "signal", pos: [3, 18, 38], size: [8, 2, 2], chamfer: 0.5 },
  ],
});
