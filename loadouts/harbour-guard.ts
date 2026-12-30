import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "harbour-guard",
  title: "Harbour Guard",
  concept: "Fathom hauled ashore and armed to the helmet.",
  base: "fathom",
  slots: { "hand.R": "tide-scythe", "shoulder.R": "long-cannon", "shoulder.L": "rocket-pod", shin: "micro-missiles", drone: "wasp-drone" },
});
