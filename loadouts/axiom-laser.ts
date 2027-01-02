import { defineLoadout } from "../src/forge.ts";
export default defineLoadout({
  name: "axiom-laser",
  title: "AXIOM · Laser Guardian",
  concept: "AXIOM advances behind the Umbra magnetic shield with a pulsed laser carbine in his right hand.",
  base: "axiom",
  slots: { "hand.R": "umbra-carbine" },
});
