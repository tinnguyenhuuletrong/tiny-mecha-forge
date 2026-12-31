import { defineEffect } from "../src/forge.ts";

// Two wings side by side and a dark body between them. They all get the same push and no dice, so they stay together as one moth.
// A form waits for 4 s, and its lid is open from about 2 s: so is the moth.
const wind: [number, number, number] = [0.12, 0.55, 0.4];
export default defineEffect({
  name: "case-moths",
  title: "Case moths",
  concept: "Nobody opened this case for years. When its lid lifts a little, a clothes moth flutters out.",
  duration: 4,
  loop: true,
  layers: [
    {
      name: "wings",
      spawn: { count: 2, at: 2.1 },
      life: 1.85,
      from: { shape: "ring", radius: 0.045, even: true },
      move: { wind },
      size: 0.05,
      sizeOverLife: Array.from({ length: 19 }, (_, i): [number, number] => [i / 18, i === 0 || i === 18 ? 0 : i % 2 ? 1 : 0.5]),
      color: ["#fff0cc", "#e2c896"],
      draw: { as: "sprite", look: "disc" },
    },
    {
      name: "body",
      spawn: { count: 1, at: 2.1 },
      life: 1.85,
      from: { shape: "box", size: [0, 0, 0] },
      move: { wind },
      size: 0.022,
      color: "#5a3a26",
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
