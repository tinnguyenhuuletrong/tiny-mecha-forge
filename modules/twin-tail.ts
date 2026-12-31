import { defineModule, free, hull } from "../src/forge.ts";

export default defineModule({
  name: "twin-tail",
  title: "Twin tail",
  concept: "Two fins that lean away from each other, like the ears of a listening dog.",
  fits: ["ship-engine"],
  size: "L",
  palette: { fin: "@main", dark: { color: "#20242e", finish: "matte" } },
  parts: [
    { name: "root", shape: "box", color: "dark", size: [14, 9, 4], chamfer: 1.2, pos: [0, 5, -0.6] },
    {
      name: "fin",
      shape: "free",
      color: "fin",
      mirror: true,
      // +y is back and +z is up: thick and long at the foot, thin at the tip.
      mesh: free(
        hull([
          [4, -1, -2],
          [8, -1, -2],
          [4, 19, -2],
          [8, 19, -2],
          [13.4, 17, 13.8],
          [15, 17, 13.8],
          [13.4, 25, 13.8],
          [15, 25, 13.8],
        ]),
      ),
    },
  ],
});
