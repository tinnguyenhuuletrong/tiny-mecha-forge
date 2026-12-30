import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "stormstoop-kestrel",
  title: "Stormstoop Kestrel",
  concept: "The scout refitted for the dive: every piece of gear is one falcon's talon in front with an engine lit behind it.",
  base: "kestrel",
  slots: { "hand.R": "talon-scythe", back: "talon-boosters", shoulder: "talon-shoulders", shin: "talon-spurs" },
  mounts: { back: { pos: [0, 9, -8] }, shoulder: { pos: [14, 4, 7], rot: [10, 18, -18] } },
});
