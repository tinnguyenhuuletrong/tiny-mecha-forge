// The fight of the arena without a page: what a player sees is what hurts, by the same Events and Fight that a game copies.
import { expect, setDefaultTimeout, test } from "bun:test";
import { enlist, round, step } from "../viewer/battle.ts";
import { type Robot, from } from "../viewer/robot.ts";
import { type Tool, shoot } from "../viewer/tools.ts";
import { type Rules, World, act } from "../viewer/world.ts";
import { library } from "./lib.ts";

setDefaultTimeout(60_000); // slow machines need the time
const lib = { ...(await library()), creatures: {} },
  rules: Rules = { still: true, shield: false, extras: true, film: false, tough: 10 };
/** You at one side of an open place, and the puppet `far` metres ahead. */
function meet(me: string, far: number, foe = "kestrel") {
  const told: string[] = [],
    w = new World(
      lib,
      { ...rules },
      { number: (_, text) => told.push(text), loose() {}, changed() {}, wrecked: (r) => told.push(`${r.name} is gone`) },
    ),
    cast = [enlist(w, me), enlist(w, foe)] as [Robot, Robot];
  round(w, cast, [10, 11]);
  cast[1].home = cast[0].pos.clone().setX(cast[0].pos.x + far);
  cast[1].pos.copy(cast[1].home);
  const plays = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 30) step(w, 1 / 30, { goes: () => undefined, looks: () => undefined });
  };
  return { w, me: cast[0], foe: cast[1], told, plays };
}
const lost = (r: Robot) => +(10 - r.hp).toFixed(2);

test("a great axe cuts who stands near, and its ray burns who stands far", () => {
  for (const [far, much] of [
    [1.2, 2],
    [2.6, 1],
  ] as const) {
    const { w, me, foe, plays } = meet("sekhem", far);
    shoot(w, me, { move: "chop" }, from(foe));
    foe.home.copy(foe.pos);
    me.push = undefined; // he does not slide to him
    plays(1.6);
    expect(lost(foe), `${far} m`).toBe(much);
  }
});
test("each hand of Ironhex that burns hurts: two rays are one whole move", () => {
  const { w, me, foe, plays } = meet("ironhex", 2.5),
    move = me.f.moves("").find((n) => me.f.hurts(n).filter((h) => h.how === "ray").length === 2)!;
  shoot(w, me, { move }, from(foe));
  plays(me.f.clips[move]!.time);
  expect(lost(foe)).toBe(2);
});
test("every move with a name for its way hurts the puppet in front, and a wall in its way", () => {
  for (const name of ["sastruga", "fenwarden", "rookie", "lantern", "mantle"]) {
    const { w, me, foe, plays } = meet(name, 1.3);
    for (const move of me.f.moves("").filter(me.f.way)) {
      [foe.hp, foe.end] = [10, undefined];
      foe.pos.copy(foe.home);
      me.pos.copy(me.home);
      shoot(w, me, { move }, from(foe));
      plays(me.f.clips[move]!.time + 0.5);
      expect(lost(foe), `${name} ${move}`).toBeGreaterThan(0);
    }
  }
});
test("a move that is only shown hurts nobody, and one that is broken off owes nothing", () => {
  const { w, me, foe, plays } = meet("mantle", 1.2);
  act(w, me, "slash");
  plays(1.5);
  expect(lost(foe)).toBe(0);
  shoot(w, me, { move: "slash" }, from(foe));
  plays(0.2);
  act(w, me, "dodge-left");
  plays(1.5);
  expect(lost(foe)).toBe(0);
});
test("a ray breaks a wall, a tool breaks who stands there, and he comes back whole", () => {
  const { w, me, foe, told, plays } = meet("sekhem", 1.5),
    use = (tool: Tool) => shoot(w, me, { tool }, from(foe)),
    stands = () => w.yard.blocks.filter((b) => b.down === undefined).length,
    all = stands();
  use("blast");
  plays(0.4);
  expect(lost(foe)).toBe(2);
  while (!foe.end) {
    use("blast");
    plays(0.4);
  }
  expect(told).toContain("kestrel is gone");
  plays(7);
  expect(foe.end).toBeUndefined();
  expect([foe.hp, foe.bits.length]).toEqual([10, 0]);
  expect(foe.pos.distanceTo(foe.home)).toBeLessThan(0.01);
  // A crate, and nobody near it.
  const crate = w.yard.blocks.find((b) => b.stuff === "wood")!;
  foe.pos.set(4.4, 0, 2.6);
  me.pos.set(crate.solid.pos[0] - 2, 0, crate.solid.pos[2]);
  act(w, me, "chop", me.pos.clone().setX(crate.solid.pos[0]).setY(0.3));
  plays(1.6);
  expect(stands()).toBeLessThan(all);
});
