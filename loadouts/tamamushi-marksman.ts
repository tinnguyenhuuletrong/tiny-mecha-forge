import { defineLoadout } from "../src/forge.ts";

export default defineLoadout({
  name: "tamamushi-marksman",
  title: "Tamamushi marksman",
  concept: "Tamamushi with the wing case left at home, so both hands are free to hold the snout rifle level.",
  base: "tamamushi",
  slots: { "arm.L": "none" },
});
