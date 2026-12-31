// The game files of every design your change touches. The slow half of tools/designs.test.ts, so it runs beside it.
import { expect, setDefaultTimeout, test } from "bun:test";
import { gameModel } from "../src/game.ts";
import { openEdges } from "./edges.ts";
import { assembled, find, library } from "./lib.ts";
import { touched } from "./touched.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
const { mechs, creatures } = touched();
test.each([...mechs, ...creatures])("the game files of %s are closed: every edge has a face on both sides, at every level", async (n) => {
  const f = await find(n);
  if (f.kind === "module") throw new Error(`${n} is a module`);
  for (const style of ["one", "parts"] as const) {
    const { levels, loose } = await gameModel(assembled(f, lib), style);
    expect([n, loose]).toEqual([n, 0]);
    for (const [i, { object }] of levels.entries()) expect([n, style, i, openEdges(object)]).toEqual([n, style, i, 0]);
  }
});
