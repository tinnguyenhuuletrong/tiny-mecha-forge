import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "siege-kestrel",
  title: "Siege Kestrel",
  concept: "The scout after a night in the castle armoury.",
  base: "kestrel",
  regions: { pauldron: "rampart", leg: "rampart", pack: "none" },
  slots: { "hand.R": "gatling", "arm.L": "leaf-buckler", back: "booster", hip: "micro-missiles" },
  mounts: { "arm.L": { pos: [3, -2, 4] } },
});
