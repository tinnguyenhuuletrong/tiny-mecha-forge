import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "bassoon-cadenza",
  title: "Bassoon Cadenza",
  concept:
    "The soloist lends his bow away and plays the long low part: the bassoon shoots one note at a time over the whole field, and you see it fly.",
  base: "cadenza",
  slots: { "hand.R": "bassoon" },
});
