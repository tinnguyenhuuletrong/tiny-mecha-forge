import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "stoop-kestrel",
  title: "Stoop Kestrel",
  concept:
    "The scout no longer watches from far away. A stoop is a falcon's killing dive, and this is Kestrel dressed for it: every new piece is a hood and a hook.",
  base: "kestrel",
  slots: { "hand.R": "stoop-scythe", back: "stoop-engine", shoulder: "stoop-mantle", shin: "stoop-spur" },
});
