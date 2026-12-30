import { aim, defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "giants-heir",
  title: "Giant's Heir",
  concept: "The little falcon found the bones of the last giant eagle and put them on: every new piece is one of the giant's claws.",
  base: "kestrel",
  slots: { "hand.R": "great-claw", back: "wishbone", shoulder: "elder-beak", shin: "nestling-claw" },
  mounts: { back: { pos: [0, 19, -10] }, shoulder: { pos: [14, -3.5, 4], rot: aim([0.25, 1, 0], [1, -0.2, 0.75]) } },
});
