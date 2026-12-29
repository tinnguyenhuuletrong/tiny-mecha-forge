import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "reef-raider",
  title: "Reef Raider",
  concept: "Mantle on patrol: the rifle locks under the keel when it dives, and two wasps keep it company.",
  base: "mantle",
  slots: { "hand.R": "thermal", drone: "wasp-drone" },
});
