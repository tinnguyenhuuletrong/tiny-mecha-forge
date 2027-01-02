// The checks that every body shares (src/checks.ts, src/clash-ways.ts), asked of a creature. tools/forge.test.ts asks them of robots.
import { expect, test } from "bun:test";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature, inspectCreature } from "../src/body.ts";
import { assemble } from "../src/build.ts";
import { gameClips } from "../src/facts.ts";
import { validate } from "../src/validate.ts";
import { Fight } from "../fx/fight.ts";
import { Events, type HurtEvent, movesOf } from "../fx/events.ts";
import { library, load, names } from "./lib.ts";

const lib = await library(),
  plain = (body: string) =>
    JSON.parse(
      JSON.stringify({
        name: "plain",
        title: "Plain",
        concept: "",
        body,
        palette: { main: "#8d99a6", second: "#e6e2d8", accent: "#d9822b", eye: "#8ff0ff" },
        parts: BODIES[body]!.start,
      }),
    ) as Creature & { parts: { name: string; bone: string; pos?: number[] }[] },
  said = (c: Creature) => inspectCreature(c, BODIES[c.body]!).warnings;

test("a part inside the body of a creature is told, and a strap round it is not", () => {
  const c = plain("beast"),
    chest = c.parts.find((p) => p.bone === "chest") as unknown as { size: number[]; pos?: number[] },
    [w, h, d] = chest.size as [number, number, number],
    on = { bone: "chest", shape: "box", color: "accent", pos: chest.pos ?? [0, 0, 0] };
  c.parts.push({ ...on, name: "label", size: [w / 3, h / 3, d / 3] } as never, { ...on, name: "strap", size: [w + 1.6, h + 1.6, 3] } as never);
  const all = said(c).filter((t) => t.includes("inside other solids"));
  expect(all.length).toBe(1);
  expect(all[0]).toMatch(/^"label" is 100% inside/);
});
test("the advice for a clash of a creature is true: followed, that clash is gone and nothing else began", () => {
  const c = plain("beast"),
    belly = c.parts.find((p) => p.name === "belly") as unknown as { size: number[]; pos?: number[] },
    clashes = () => said(c).filter((t) => t.includes(" cuts ") || t.includes("floats"));
  belly.size = belly.size.map((v) => v * 1.6);
  const [line] = clashes(),
    by = line!
      .match(/Add \[(.+?)\] to the "pos" of "belly": tried, and it clears this pair in every clip/)![1]!
      .split(", ")
      .map(Number);
  belly.pos = (belly.pos ?? [0, 0, 0]).map((v, i) => v + by[i]!);
  expect(clashes()).toEqual([]);
});
test("every blow in the file hits somebody who stands right in front, near or far", async () => {
  const beasts = await Promise.all(
      names("creatures").map(async (n) => {
        const c = (await load("creatures", n)) as unknown as Creature;
        return assembleCreature(c, BODIES[c.body]!);
      }),
    ),
    all = [...Object.values(lib.mechs).map((m) => assemble(m, {}, lib)), ...beasts];
  let blows = 0;
  for (const a of all) {
    const moves = movesOf(gameClips(a));
    for (const [name, move] of Object.entries(moves))
      for (const e of move.events ?? [])
        for (const far of e.do === "hurt" && e.how === "fan" && !move.form ? [0.8, e.reach] : []) {
          const hit: HurtEvent[] = [],
            fight = new Fight({ node: () => undefined, hurt: (_, __, by) => hit.push(by), bullet: () => {} }),
            events = new Events(moves, fight);
          for (let t = 0; t < move.time; t += 1 / 30) {
            events.step(name, t);
            fight.step(t, { pos: [0, 0, 0], yaw: 0 }, [{ pos: [0, 1, far], radius: 0.3 }], 1);
          }
          expect(hit.filter((h) => h === e).length, `${a.name} ${name} at ${far} m`).toBe(1);
          blows++;
        }
  }
  expect(blows).toBeGreaterThan(50);
});
test("a blow that passes beside an enemy is told", () => {
  const { parts, ...saber } = lib.modules["ember-saber"]!,
    grip = { name: "bar", color: "frame", shape: "box", size: [3, 3, 8] },
    hook = { name: "hook", color: "edge", shape: "box", size: [13, 4, 3], pos: [6, 0, 3] }, // it grows out of the side of the fist
    modules = { ...lib.modules, "ember-saber": { ...saber, effects: [], parts: [grip, hook] } as never },
    { warnings, errors } = validate(lib.mechs.kestrel!, { loadout: { slots: { "hand.R": "ember-saber" } }, library: { ...lib, modules } });
  expect(errors).toEqual([]);
  expect(warnings.join("\n")).toMatch(/misses an enemy right in front: .* Turn it there, or give him another weapon\./);
});
