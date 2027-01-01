import { SphereGeometry } from "three";
import { defineModule, free, group, put, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { horn, tooth } from "../parts/flytrap.ts";

// A closed flytrap bud on the hip that spits seeds. It is what lets Fenwarden brace and call up the marsh (`launch`).
export default defineModule({
  name: "seedpod",
  title: "Seed pod",
  concept: "A fat flower bud with a toothed mouth: squeeze it and it spits seeds, and the marsh answers.",
  fits: ["hip"],
  size: "S",
  muzzles: [[0, 2.2, 6]],
  effects: [{ play: "seed-spit", on: "shot" }],
  palette: {
    leaf: "@main",
    flesh: "@second",
    ivory: "@accent",
    bog: { color: "#2b1526" },
    dew: { color: "#7df3ff", finish: "glow" },
  },
  parts: [
    { name: "stalk", shape: "cyl", color: "bog", r: 1.6, h: 4, pos: [0, 0.4, -0.6] },
    {
      name: "bud",
      shape: "free",
      color: "leaf",
      mesh: free(
        horn(
          [
            [2, -5.6, 0.5],
            [2.1, -3.6, 2.6],
            [2.2, -0.4, 3.5],
            [2.2, 2.4, 3],
            [2.2, 4.4, 2.3],
            [2.2, 5.2, 2.7],
            [2.2, 4.2, 1.6],
          ],
          8,
        ),
      ),
    },
    { name: "seed", shape: "free", color: "dew", mesh: free(put(new SphereGeometry(1.8, 7, 5), [0, 2.2, 4.2])) },
    {
      name: "teeth",
      shape: "free",
      color: "ivory",
      mesh: free(
        group(
          ...range(5, (i) => {
            const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
            const out: Vec3 = [Math.cos(a), Math.sin(a), 0];
            return tooth([out[0] * 2.2, 2.2 + out[1] * 2.2, 4.4], [out[0] * 0.35, out[1] * 0.35, 1], [out[0] * -0.3, out[1] * -0.3, 0], 1.6, 0.6);
          }),
        ),
      ),
    },
  ],
});
