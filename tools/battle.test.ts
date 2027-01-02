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
test("every move with a name for its way hurts the puppet in front", () => {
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

test("who stops a ray is hurt by it, however he stands", () => {
  for (const name of ["ironhex", "sekhem", "lantern"]) {
    const { w, me, foe, plays } = meet(name, 1),
      all = (form: string) => me.f.moves(form).filter((n) => me.f.way(n) === "beam");
    for (const form of ["", "ship"].filter((f) => me.f.forms.includes(f)))
      for (const move of all(form))
        for (const far of [0.8, 1.5, 2.6])
          for (const turn of [0, 45, 90]) {
            [foe.hp, foe.end, me.form] = [10, undefined, form];
            me.pos.copy(me.home);
            foe.home = me.pos.clone().setX(me.pos.x + far);
            foe.pos.copy(foe.home);
            foe.yaw = (turn * Math.PI) / 180;
            w.yard.mend();
            shoot(w, me, { move }, from(foe));
            plays(me.f.clips[move]!.time);
            const ray = me.f.hurts(move).reduce((n, h) => n + (h.how === "ray" ? 2 * h.share : 0), 0);
            expect(lost(foe), `${name} ${move} at ${far} m, turned ${turn}`).toBeGreaterThanOrEqual(ray - 0.01);
          }
  }
});
test("a wall stops a ray: the shot that breaks it does not hurt who stands behind it", () => {
  const broke: string[] = [];
  for (const [name, move, far] of [
    ["ironhex", "palm", 0.75],
    ["ironhex", "palm-both", 0.75],
    ["lantern", "chop", 1.6], // his blade must not get there
  ] as const) {
    const { w, me, foe, plays } = meet(name, 2.4),
      pillar = w.yard.blocks.find((b) => b.stuff === "stone" && b.solid.half[1] > 0.5)!,
      [x, , z] = pillar.solid.pos;
    me.pos.set(x, 0, z - 1.2);
    foe.home.set(x, 0, z + far);
    for (let shots = 1; pillar.down === undefined && shots < 5; shots++) {
      foe.pos.copy(foe.home);
      shoot(w, me, { move }, from(foe));
      plays(me.f.clips[move]!.time);
      expect(lost(foe), `${name} ${move}, shot ${shots}`).toBe(0);
    }
    if (pillar.down !== undefined) broke.push(move);
    shoot(w, me, { move }, from(foe));
    plays(me.f.clips[move]!.time);
    expect(lost(foe), `${name} ${move}`).toBeGreaterThan(0);
    expect(foe.pos.distanceTo(foe.home)).toBeLessThan(0.1); // nothing pushed him out of the way
  }
  expect(broke).toEqual(["palm", "palm-both", "chop"]);
});
test("a ray at his head or his feet stops at him, and one over his head does not", () => {
  const { w, me, foe } = meet("kestrel", 2),
    top = foe.boxes[""]!.mid[1] + foe.boxes[""]!.half[1],
    meets = (y: number) => w.hits(me, [me.pos.x, y, me.pos.z], [1, 0, 0]).who;
  expect(top).toBeGreaterThan(1);
  expect([top - 0.15, 0.3, top + 0.1].map((y) => meets(y)?.name)).toEqual([foe.name, foe.name, undefined]);
});
test("a great move costs three blows, and breaks what stands in its way", () => {
  const { w, me, foe, plays } = meet("sastruga", 2),
    { move } = me.f.skill!,
    crate = w.yard.blocks.find((b) => b.stuff === "wood")!;
  shoot(w, me, { move }, from(foe));
  plays(me.f.clips[move]!.time);
  expect(lost(foe)).toBe(3);
  const [x, , z] = crate.solid.pos;
  me.pos.set(x - 2, 0, z);
  shoot(w, me, { move }, me.pos.clone().setX(x));
  plays(me.f.clips[move]!.time);
  expect(crate.down).toBeDefined();
});
test("a blow breaks a wall, but not the one behind who was hit", () => {
  for (const there of [false, true]) {
    const { w, me, foe, plays } = meet("sastruga", 1.1),
      crate = w.yard.blocks.find((b) => b.stuff === "wood")!,
      [x, , z] = crate.solid.pos;
    me.pos.set(x - 1.7, 0, z);
    foe.home.set(there ? x - 0.8 : 4.4, 0, there ? z : 2.6);
    foe.pos.copy(foe.home);
    shoot(w, me, { move: "slash" }, me.pos.clone().setX(x));
    plays(1);
    expect([lost(foe) > 0, crate.down !== undefined]).toEqual([there, !there]);
  }
});
test("a new round with the same two begins fresh: what was on its way is gone", () => {
  const { w, me, foe, plays } = meet("sekhem", 2.6),
    hp = [me, foe];
  shoot(w, me, { move: "chop" }, from(foe));
  plays(0.9); // the ray burns
  round(w, hp, [10, 11]);
  foe.pos.copy(foe.home);
  plays(2);
  expect([lost(me), lost(foe)]).toEqual([0, 0]);
  shoot(w, me, { tool: "blast" }, from(me)); // his own blast spares him
  plays(0.5);
  expect(lost(me)).toBe(0);
});
test("what always burns on him burns in a new round too", () => {
  const { w, me, foe, plays } = meet("caboose", 2);
  plays(0.2);
  const steam = () => w.player.playing.length;
  expect(steam()).toBeGreaterThan(0);
  round(w, [me, foe], [10, 11]);
  plays(0.2);
  expect(steam()).toBeGreaterThan(0);
});
