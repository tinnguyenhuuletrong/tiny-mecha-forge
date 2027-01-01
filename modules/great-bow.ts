import { defineModule, range } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

// Room for size L on "hand" (guns and blades): x -15 to 15, y -26 to 18, z -24 to 62.
// +z is the tip, +y up, the origin is the grip. An outline is drawn from the side: +x runs to the tip, -y is the edge that cuts.
const SIDE = [0, -90, 0] as const;
/** The stick of a bow bends towards its hair and flicks up at the head. `up` is where its middle line runs at a share of the way. */
const up = (t: number) => 2.4 - 4.4 * Math.sin(Math.PI * t) + 5.4 * t ** 3;
const stick = (thick: number, from = 0, to = 1): Vec2[] => {
  const at = (t: number, side: number): Vec2 => [2 + 53 * t, up(t) + side * thick * (1 - 0.3 * t)];
  return [...range(13, (i) => at(from + ((to - from) * i) / 12, 1)), ...range(13, (i) => at(to - ((to - from) * i) / 12, -1))];
};

export default defineModule({
  name: "great-bow",
  title: "Great bow",
  concept: "A cello bow as long as he is tall. The hair is the edge: he does not cut the air with it, he plays it.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  effects: [
    // Four strings, C G D A: four places on the hair, each leaves its own line. Low notes are thick and amber, high ones thin and green.
    { play: "four-strings", on: "swing", at: [0, -10, 21], size: 1.7, color: "brass" },
    { play: "four-strings", on: "swing", at: [0, -10, 32], size: 1.3, color: "brass" },
    { play: "four-strings", on: "swing", at: [0, -10, 43], color: "tone" },
    { play: "four-strings", on: "swing", at: [0, -10, 54], size: 0.8, color: "tone" },
    { play: "bow-voice", on: ["slash@swing", "sweep@swing", "chop@swing"], at: [0, -8, 58], color: "tone" },
    { play: "sforzando", on: ["thrust@hit"], at: [0, -5, 60], color: "tone" },
    { play: "wolf-note", on: "hit", color: "tone" },
  ],
  palette: {
    wood: "@main",
    ebony: "@second",
    brass: { color: "#d9a441", finish: "metal" },
    ivory: "#f1e6cf",
    tone: { color: "#1fd6ad", finish: "glow" },
  },
  parts: [
    { name: "grip", shape: "cyl", color: "ebony", r: 1.6, h: 17, axis: "z", sides: 14, pos: [0, 0, 1] },
    { name: "button", shape: "lathe", color: "brass", axis: "z", sides: 16, pos: [0, 0, -13], profile: [[0, 0], [2, 0.8], [3, 2.6], [2.2, 4], [2.8, 5], [2.8, 6.4], [0, 6.4]] }, // prettier-ignore
    {
      name: "frog",
      note: "the block that holds the hair, and here also guards the fist",
      shape: "plate",
      color: "ebony",
      outline: [
        [7, 1],
        [19, 0],
        [21, -10],
        [5, -11.4],
        [2, -9.4],
        [4.6, -7],
        [7, -4.6],
      ],
      depth: 6.4,
      bevel: 1.2,
      rot: SIDE,
    },
    { name: "ferrule", shape: "box", color: "brass", size: [7.4, 4.4, 3], chamfer: 0.8, pos: [0, -9, 20.4] },
    { name: "pearl", shape: "cyl", color: "ivory", r: 2.3, h: 7.6, axis: "x", sides: 20, pos: [0, -5.4, 13] },
    { name: "pearlring", shape: "ring", color: "brass", r: 2.5, thick: 0.9, axis: "x", pos: [3.3, -5.4, 13], mirror: true },
    { name: "stick", shape: "plate", color: "wood", outline: stick(2.7), depth: 4.6, bevel: 1.3, rot: SIDE },
    ...range(3, (i) => ({
      name: `lapping${i}`,
      shape: "plate" as const,
      color: "brass" as const,
      outline: stick(3.1, [0.38, 0.44, 0.9][i]!, [0.41, 0.47, 0.93][i]!),
      depth: 5.4,
      bevel: 0.4,
      rot: SIDE,
    })),
    {
      name: "beak",
      note: "the head of the bow, a swan's bill. It is also the point he thrusts with",
      shape: "plate",
      color: "wood",
      outline: [
        [47, 3.4],
        [51, 7],
        [56, 11.4],
        [57.4, 6.6],
        [61.4, 1.6],
        [60.4, -4],
        [56, -9.4],
        [50.6, -9.4],
        [51.6, -3],
      ],
      depth: 5,
      bevel: 1.3,
      rot: SIDE,
    },
    {
      name: "tipplate",
      shape: "plate",
      color: "ivory",
      outline: [
        [49.4, -8],
        [55.4, -8],
        [59.6, -3.4],
        [61.8, -1],
        [61.4, -6],
        [57, -11.4],
        [49.4, -11],
      ],
      depth: 5.8,
      bevel: 0.6,
      rot: SIDE,
    },
    { name: "hair", shape: "box", color: "ivory", size: [3, 2.4, 33], chamfer: 0.4, pos: [0, -8.6, 35] },
    { name: "edge", note: "where it rubs, it rings", shape: "box", color: "tone", size: [1.4, 1.6, 31], chamfer: 0.5, pos: [0, -10.2, 35] },
  ],
});
