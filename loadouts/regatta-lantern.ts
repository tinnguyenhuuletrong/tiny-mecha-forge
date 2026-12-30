import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "regatta-lantern",
  title: "Regatta Lantern",
  concept: "The lighthouse keeper wants to win the summer race: paper fans for sails, a tea boiler for an engine, and a starting gun on each side.",
  base: "lantern",
  slots: { "ship-side-gun": "sidecar", "ship-wing": "fan-wing", "ship-engine": "samovar" },
});
