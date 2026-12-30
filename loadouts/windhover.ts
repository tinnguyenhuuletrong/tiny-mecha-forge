import { aim, defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "windhover",
  title: "Windhover",
  concept:
    "Kestrel called back from scouting and fitted for the dive: everything new is one hooked falcon's claw, over the arms, on the back and at the end of the pole.",
  base: "kestrel",
  slots: { "hand.R": "stoop", back: "tailwind", shoulder: "mantling" },
  mounts: {
    back: { pos: [0, 14, -7.8] },
    shoulder: { pos: [8, 0, 0], rot: aim([0, 1, 0], [1, 0.25, 0.25]) },
  },
});
