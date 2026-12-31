// The game files of every design your change touches. The slow half of tools/designs.test.ts, so it runs beside it.
import { expect, setDefaultTimeout, test } from "bun:test";
import { assemble } from "../src/build.ts";
import { gameModel } from "../src/game.ts";
import { openEdges } from "./edges.ts";
import { library } from "./lib.ts";
import { touched } from "./touched.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
test.each(touched().mechs)("the game files of %s are closed: every edge has a face on both sides, at every level", async (n) => {
  const m = lib.mechs[n]!;
  for (const style of ["one", "parts"] as const) {
    const { levels, loose } = await gameModel(assemble(m, {}, lib), style);
    expect([m.name, loose]).toEqual([m.name, 0]);
    for (const [i, { object }] of levels.entries()) expect([m.name, style, i, openEdges(object)]).toEqual([m.name, style, i, 0]);
  }
});
