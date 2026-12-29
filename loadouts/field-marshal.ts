import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "field-marshal",
  title: "Field Marshal",
  concept: "Rampart with the drawbridge left at home, so that both hands are free for the plough.",
  base: "rampart",
  slots: { "hand.R": "furrow", "arm.L": "none" },
});
