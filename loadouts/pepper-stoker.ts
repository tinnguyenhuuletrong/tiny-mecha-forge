import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "pepper-stoker",
  title: "Pepper Stoker",
  concept: "Caboose off the rails, feeding the pepper mill with both hands.",
  base: "caboose",
  slots: { "hand.R": "gatling" },
});
