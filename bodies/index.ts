// Every body there is, by name. A creature names one. To add a body: write its file, and put its name here.
// The name is one word in small letters, and it is the same in four places: crab.ts, export const CRAB, name: "crab", and here.
import type { AnyBody } from "../src/body.ts";
import { BEAST } from "./beast.ts";
import { BIRD } from "./bird.ts";
import { BUG } from "./bug.ts";
import { MONSTER } from "./monster.ts";
import { STARSHIP } from "./starship.ts";

export const BODIES: Readonly<Record<string, AnyBody>> = { beast: BEAST, bird: BIRD, bug: BUG, monster: MONSTER, starship: STARSHIP };
