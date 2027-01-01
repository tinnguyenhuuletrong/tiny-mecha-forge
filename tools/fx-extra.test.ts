// The experiments of fx/extra: they work, and an engine without them does not notice.
import { expect, test } from "bun:test";
import { toBin } from "../fx/bin.ts";
import { INSTANCE, Player, type Pose, RECORD } from "../fx/core.ts";
import { openPage } from "../fx/demo/page.ts";
import { Air, wind } from "../fx/extra/air.ts";
import { extra, lines } from "../fx/extra/core.ts";
import { Sim, hits } from "../fx/extra/sim.ts";
import { type Solid, bump, nearest, ray, strike } from "../fx/extra/solids.ts";
import { SPOT, type Skin, type Skinned, scatter, tall } from "../fx/extra/skin.ts";
import { withExtra } from "../fx/extra/gpu.ts";
import { type Effect, check } from "../fx/format.ts";
import { Queue } from "../fx/frame.ts";
import { QUALITY } from "../fx/plan.ts";
import { onProcessor } from "../fx/processor.ts";
import { dress, validateEffect } from "../src/effects.ts";
import { library } from "./lib.ts";

const lib = await library(),
  effects = Object.values(lib.effects!).flatMap((r) => (r.extra || r.layers.some((l) => l.extra) ? dress(r) : [])),
  /** A wall of 1 x 2 m at z = 0 that looks along +z, red below and green above, each a group of its own. */
  wall = (lost = -1): Skin => {
    const corner = (x: number, y: number, g: number) => [x, y, 0, 0, 0, 1, g ? 0 : 1, g, 0, g],
      half = (g: number) => [[0, g], [1, g], [1, g + 1], [0, g], [1, g + 1], [0, g + 1]].flatMap(([x, y]) => corner(x!, y!, g)); // prettier-ignore
    return {
      spots: scatter(new Float32Array([...half(0), ...half(1)])),
      group: (i) => (i === lost ? undefined : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 3, 1]), // it stands at z = 3
    };
  },
  at: Pose = { pos: [0, 0, 0], rot: [0, 0, 0, 1] },
  eye = { matrix: new Float32Array(16), eye: [0, 1, 4], right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1], near: 0.1, far: 60, sun: [0, 1, 0] } as const, // prettier-ignore
  /** One layer, played for a while: the numbers of each that lives, and of its birth. */
  play = (layer: object, seconds: number, skin: Skin | undefined, e: object = {}, more: Partial<Skinned> = {}) => {
    const effect = { fx: 1, name: "t", duration: 1, layers: [{ name: "a", spawn: { count: 60 }, life: 1, size: 0.1, draw: { as: "sprite", look: "disc" }, ...layer }], ...e } as Effect; // prettier-ignore
    expect(check(effect)).toEqual([]);
    const p = new Player(2, extra),
      pose: Skinned = { ...at, skin, ...more };
    p.play(effect, pose, 1);
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) p.step(1 / 60);
    const [b] = p.batches,
      { data, count } = p.instances(b!);
    return Array.from({ length: count }, (_, i) => [...data.subarray(i * INSTANCE, (i + 1) * INSTANCE)]);
  };

test("an engine without the experiments plays the rest of the layer, and leaves out what is nothing without them", () => {
  for (const e of effects) {
    const bare: Effect = { ...e, layers: e.layers.filter((l) => !l.extra?.only).map(({ extra: _, ...l }) => l) },
      [a, b] = [e, bare].map((x) => {
        const p = new Player(2);
        p.play(x, at, 5);
        for (let i = 0; i < 30; i++) p.step(1 / 60);
        for (const b of p.batches) if (b.layer.extra?.only) expect(b.head, `${e.name} ${b.layer.name}`).toBe(0); // also what is born where another one dies
        return p.batches.filter((b) => !b.layer.extra?.only).map((b) => [b.head, ...p.instances(b).data.map((v) => (Number.isNaN(v) ? 0 : v))]);
      });
    // The lots of a layer follow from its place, so only the numbers of births are the same behind a missing layer.
    expect(a!.map((r) => r[0])).toEqual(b!.map((r) => r[0]));
    if (bare.layers.length === e.layers.length) expect(a).toEqual(b!);
    expect(toBin({ fx: 1, effects: [e], cues: [] })).toEqual(toBin({ fx: 1, effects: [bare], cues: [] }));
  }
});
test("born on the skin: on it, in its paint, out along it, and not where a piece broke off", () => {
  const born = play({ extra: { from: "skin", paint: true }, from: { shape: "cone", angle: 0 }, speed: 1 }, 0, wall());
  expect(born.length).toBe(60);
  for (const [x, y, z, , r, g] of born as [number, number, number, number, number, number][]) {
    expect(z).toBeCloseTo(3, 5);
    expect(x >= 0 && x <= 1 && y >= 0 && y <= 2).toBe(true);
    expect([r, g].map(Math.round)).toEqual(y < 1 ? [1, 0] : [0, 1]);
  }
  expect(born.filter((p) => p[1]! > 1).length / 60).toBeCloseTo(0.5, 0);
  expect(play({ extra: { from: "skin" }, from: { shape: "cone", angle: 0 }, speed: 1 }, 0.5, wall()).every((p) => Math.abs(p[2]! - 3.5) < 0.01)).toBe(
    true,
  );
  expect(play({ extra: { from: "skin" } }, 0, wall(1)).every((p) => p[1]! <= 1)).toBe(true);
  expect(tall(wall(1))[1]).toBeLessThan(1);
  expect(play({ extra: { from: "skin" } }, 0, undefined).length).toBe(60); // nobody is there: as without the word
});
test("whom he means: it is born at them, runs over the floor to them, or bends its way until it lands on them", () => {
  const put = { spawn: { count: 300 }, size: 0.1 },
    near = (p: number[], q: readonly number[]) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!),
    foes = [[2, 1, 3], [-1, 1, 4]] as const, // prettier-ignore
    at3 = (layer: object, seconds: number, pose: Partial<Skinned> = {}, skin?: Skin) =>
      play({ ...put, ...layer }, seconds, skin, {}, { targets: foes, ...pose }),
    each = (rows: number[][], far = 0.02) => foes.map((f) => rows.filter((p) => near(p, f) < far).length);
  // from: "target", and how high
  expect(each(at3({ extra: { from: "target" } }, 0)).every((n) => n > 100)).toBe(true);
  expect(at3({ extra: { from: "target", over: 5 } }, 0).every((p) => p[1] === 5 && foes.some((f) => f[0] === p[0] && f[2] === p[2]))).toBe(true);
  expect(at3({ extra: { from: "target" } }, 0, { targets: [] }).every((p) => near(p, [0, 0, 0]) < 1e-6)).toBe(true); // nobody said
  // one for each, and the next wave begins with the next one. So a stone and its tail go to the same man
  const one = (layers: object[]) => {
    const p = new Player(2, extra);
    p.play({ fx: 1, name: "t", duration: 1, layers: layers.map((l, i) => ({ name: `${i}`, life: 1, size: 0.1, draw: { as: "sprite", look: "disc" }, extra: { from: "target" }, ...l })) } as unknown as Effect, { ...at, targets: [...foes, [5, 1, 5]] } as Skinned); // prettier-ignore
    for (let t = 0; t < 0.5; t += 1 / 60) p.step(1 / 60);
    return p.batches.map((b) => Array.from({ length: b.head }, (_, i) => Math.round(b.records[i * RECORD]!)).join());
  };
  expect(one([{ spawn: { count: 3 } }, { spawn: { count: 1 } }, { spawn: { count: 1 } }, { spawn: { at: 0.1, count: 1 } }])).toEqual(["2,-1,5", "2", "2", "-1"]); // prettier-ignore
  // seek: its own way first, and then it is there
  const way = { from: { shape: "sphere" }, speed: 3, extra: { seek: { long: 4 } } };
  expect(Math.min(...at3(way, 0.3).map((p) => p[1]!))).toBeLessThan(-0.3);
  expect(each(at3(way, 0.98), 0.25).reduce((a, b) => a + b)).toBe(300);
  expect(at3(way, 0.98, { targets: undefined }).every((p) => near(p, [0, 0, 4]) < 0.25)).toBe(true);
  expect(at3({ ...way, extra: { seek: { long: 4 }, back: true } }, 0, {}).every((p) => foes.some((f) => near(p, f) < 1e-3))).toBe(true); // out of them
  // whole: what stands at z = 3, 1 x 2 m large, is as large when it lands, and all of it goes to one of them
  const body = at3({ extra: { from: "skin", seek: { long: 4, whole: true } } }, 0.98, {}, wall()),
    wide = (k: number) => Math.max(...body.map((p) => p[k]!)) - Math.min(...body.map((p) => p[k]!));
  expect(wide(0)).toBeCloseTo(1, 1);
  expect(wide(1)).toBeCloseTo(2, 1);
  expect(wide(2)).toBeLessThan(0.01);
  // run: as far as the time that is over, within its width, and not through the wall at `reach`
  const row = { spawn: { rate: 300 }, life: 3, size: 0.1, extra: { run: { long: 4, wide: 1 }, over: 0.5 } },
    far = (rows: number[][]) => Math.max(...rows.map((p) => p[2]!));
  expect(far(at3(row, 0.5))).toBeCloseTo(2, 1);
  expect(far(at3(row, 1))).toBeCloseTo(4, 1);
  expect(far(at3(row, 1, { reach: 2.5 }))).toBeCloseTo(2.5, 1);
  const beside = (turn: number) =>
    Math.max(
      ...at3({ ...row, extra: { run: { long: 4, turn } } }, 1, { reach: (way: number) => (way === 90 ? 1 : 3) }).map((p) => Math.hypot(p[0]!, p[2]!)),
    );
  expect(beside(90)).toBeCloseTo(1, 1); // each way has a wall of its own
  expect(beside(0)).toBeCloseTo(3, 1);
  expect(at3(row, 1).every((p) => p[1] === 0.5 && Math.abs(p[0]!) <= 0.5)).toBe(true);
  expect(at3({ ...row, extra: { run: { long: 4, turn: 90 } } }, 1).every((p) => Math.abs(p[2]!) < 1e-6 && p[0]! >= 0)).toBe(true);
});
test("a bolt jumps from him to the first, and then from one to the next", () => {
  const foes = [[2, 1, 3], [-1, 1, 4], [5, 1, 5]] as const, // prettier-ignore
    wire = { fx: 1, name: "t", duration: 1, layers: [{ name: "a", spawn: { rate: 200 }, life: 2, size: 0.1, draw: { as: "trail", long: 0.1 }, extra: { from: "target", draw: { as: "bolt", long: 3 } } }] } as Effect, // prettier-ignore
    links = (seconds: number, targets?: readonly (readonly [number, number, number])[]) => {
      const p = new Player(2, extra);
      p.play(wire, { ...at, targets } as Skinned, 1);
      for (let t = 0; t < seconds; t += 1 / 60) p.step(1 / 60);
      const { records: r, head } = p.batches[0]!;
      return new Set(Array.from({ length: head }, (_, i) => r.subarray(i * RECORD, (i + 1) * RECORD)).map((o) => [0, 1, 2].map((k) => Math.round(o[k]!)).join() + ">" + [0, 1, 2].map((k) => Math.round(o[k]! + o[8 + k]!)).join())); // prettier-ignore
    };
  expect(check(wire)).toEqual([]);
  expect([...links(0.03, foes)]).toEqual(["0,0,0>2,1,3"]);
  expect(links(0.5, foes)).toEqual(new Set(["0,0,0>2,1,3", "2,1,3>-1,1,4", "-1,1,4>5,1,5"]));
  expect([...links(0.5)]).toEqual(["0,0,0>0,0,3"]);
});
test("backwards: it starts where it would have ended, and ends where it would be born, also in a swirl", () => {
  const way = { from: { shape: "cone", angle: 0 }, speed: 2, move: { gravity: 3 } },
    swirl = { size: 0.3, wide: 1 },
    [there, back, end] = [
      play({ ...way, extra: { swirl } }, 0.75, undefined),
      play({ ...way, extra: { swirl, back: true } }, 0.25, undefined),
      play({ ...way, extra: { swirl, back: true } }, 0.99, undefined),
    ];
  there!.forEach((p, i) => [0, 1, 2].forEach((k) => expect(back![i]![k]).toBeCloseTo(p[k]!, 3)));
  for (const p of end!) expect(Math.hypot(p[0]!, p[1]!, p[2]!)).toBeLessThan(0.06);
});
test("what flies in is there when the line is", () => {
  const sweep = { path: [[0, 0], [1, 1]] as const, wide: 0.1, color: "#ffffff" }, // prettier-ignore
    skin = wall(),
    p = new Player(2, extra),
    e = { fx: 1, name: "t", duration: 1, extra: { sweep }, layers: [{ name: "a", spawn: { rate: 200 }, life: [0.2, 0.4], size: 0.1, speed: 1, draw: { as: "sprite", look: "disc" }, extra: { from: "sweep", back: true } }] } as Effect; // prettier-ignore
  expect(check(e)).toEqual([]);
  const run = p.play(e, { ...at, skin } as Skinned, 1);
  for (let i = 0; i < 30; i++) p.step(1 / 60);
  const [line] = lines(p),
    [b] = p.batches,
    bits = new Int32Array(b!.records.buffer);
  expect(line!.y).toBeCloseTo(1, 1);
  for (let i = 0; i < b!.head; i++) {
    const seed = bits[i * RECORD + 11]! >>> 0,
      ends = bits[i * RECORD + 3]! / 65536 + b!.life(seed);
    expect(Math.abs(b!.records[i * RECORD + 1]! - ends * 2)).toBeLessThan(0.25); // the wall is 2 m, the line takes a second. The place is the best of a few
  }
  run.stop();
  p.step(0.1);
  expect(lines(p)).toEqual([]);
});
/** Sparks that fly along +z, at a pillar if there is one: the layer of the tests below. */
const jet = { name: "jet", spawn: { count: 40 }, life: [1.5, 2], from: { shape: "cone", angle: 6 }, speed: [2, 4], size: 0.01, draw: { as: "sprite", look: "soft", blend: "add" } } as const; // prettier-ignore
test("with a memory: it bounces off the skin and off the floor, and a hole keeps what falls in", () => {
  const run = (layer: object, seconds: number, skin?: Skin, from: Pose = at) => {
    const e = { fx: 1, name: "t", duration: 1, layers: [{ ...jet, ...layer }] } as Effect;
    expect(check(e)).toEqual([]);
    const p = new Player(2, extra);
    p.play(e, from, 1);
    const s = new Sim(p.batches[0]!);
    let out = s.step(p),
      most = -Infinity;
    for (let t = 0; t < seconds; t += 1 / 60) {
      p.step(1 / 60);
      out = s.step(p, { hit: skin && hits(skin) });
      for (let i = 0; i < out.count; i++) most = Math.max(most, out.data[i * INSTANCE + 2]!);
    }
    return { rows: Array.from({ length: out.count }, (_, i) => [...out.data.subarray(i * INSTANCE, (i + 1) * INSTANCE)]), most };
  };
  // The wall of this file looks along +z, so they come from the other side.
  const front: Pose = { pos: [0.5, 1, 4], rot: [0, 1, 0, 0] },
    sim = { many: 10, bounce: 0.5, grip: 0 },
    [free, held] = [run({ extra: { sim } }, 0.8, undefined, front), run({ extra: { sim } }, 0.8, wall(), front)];
  expect(free.rows.length).toBe(400);
  expect(free.rows.filter((r) => r[2]! < 3).length).toBeGreaterThan(300);
  expect(held.rows.filter((r) => r[2]! < 2.99).length).toBeLessThan(4);
  expect(held.rows.filter((r) => r[10]! > 0.5).length).toBeGreaterThan(300); // they fly back
  const down = run({ move: { gravity: 10, floor: -0.5 }, extra: { sim: { ...sim, bounce: 0.8 } } }, 0.45);
  expect(Math.min(...down.rows.map((r) => r[1]!))).toBeGreaterThanOrEqual(-0.5);
  expect(down.rows.filter((r) => r[9]! > 0).length).toBeGreaterThan(50);
  const ring = { from: { shape: "ring", radius: 1 }, speed: 0 },
    [kept, eaten] = [0, 0.3].map((hole) => run({ ...ring, extra: { sim: { many: 10, pull: { force: 4, hole } } } }, 0.7).rows.length);
  expect(kept).toBe(400);
  expect(eaten).toBe(0);
});
test("a wrong recipe gets a line that says what to write", () => {
  const say = (layer: object, e: object = {}) =>
    check({ fx: 1, name: "t", duration: 1, layers: [{ name: "a", spawn: { count: 1 }, life: 1, size: 1, draw: { as: "sprite", look: "disc" }, ...layer }], ...e }).join("\n"); // prettier-ignore
  expect(say({ extra: { from: "body" } })).toMatch(/use skin, sweep/);
  expect(say({ extra: { from: "sweep" } })).toMatch(/the effect has none/);
  expect(say({ extra: { paint: true } })).toMatch(/must be born there/);
  expect(say({ extra: { from: "skin", draw: { as: "bolt", long: 1 } } })).toMatch(/draw: { as: "trail" }/);
  expect(say({ draw: { as: "sprite", look: "star" }, extra: { draw: { as: "bend", push: 1 } } })).toMatch(/look "ring"/);
  expect(say({ extra: { from: "skin" }, space: "local" })).toMatch(/leave out "space"/);
  const light = { as: "sprite", look: "soft", blend: "add" };
  expect(say({ extra: { sim: { many: 9 } } })).toBe(""); // few enough to put in order: it may be smoke
  expect(say({ spawn: { count: 60 }, extra: { sim: { many: 60 } } })).toMatch(/must be light/);
  expect(say({ draw: { as: "trail", long: 0.1 }, extra: { sim: { many: 2 } } })).toMatch(/must be light/);
  expect(say({ extra: { draw: { as: "beam", long: 9 } } })).toMatch(/a beam is a line of light/);
  expect(say({ draw: light, extra: { draw: { as: "mark" } } })).toMatch(/covers what is behind it/);
  expect(say({ color: "#ffffff", extra: { draw: { as: "mark", heat: 1 } } })).toMatch(/\[soot, glow\]/);
  expect(say({ draw: light, extra: { sim: { many: 9 }, seek: { long: 2 } } })).toMatch(/seek is for those without/);
  expect(say({ extra: { run: { long: 2 }, from: "target" } })).toMatch(/both say where it is born/);
  expect(say({ space: "local", extra: { over: 2 } })).toMatch(/"local" goes with the emitter/);
  expect(say({ extra: { draw: { as: "gate" } } })).toMatch(/two colours/);
  expect(say({ draw: light, extra: { sim: { many: 9 }, swirl: { size: 1, wide: 1 } } })).toMatch(/swirl is for those without/);
  expect(say({ draw: light, spawn: { count: 100 }, extra: { sim: { many: 4000 } } })).toMatch(/400000 particles at once/);
  expect(say({ draw: light, extra: { draw: { as: "cloud" } } })).toMatch(/covers what is behind/);
  expect(say({ color: "#ffffff", extra: { draw: { as: "cloud", fire: 1 } } })).toMatch(/two colours/);
  expect(say({ extra: { draw: { as: "shield" } } })).toMatch(/a shield is light/);
  const parent = { name: "p", spawn: { count: 1 }, life: 1, size: 1, draw: { as: "sprite", look: "disc" } },
    child = { ...parent, name: "c", spawn: { count: 1, onDeathOf: "p" }, extra: { from: "skin" } };
  expect(say({}, { layers: [parent, child] })).toMatch(/remove one of the two/);
  const { layers, ...rest } = lib.effects!.nova!;
  expect(validateEffect({ ...rest, layers: layers.filter((l) => l.extra?.only) }).errors.join()).toMatch(/shows nothing at all/);
});
test("a burn lies under the smoke, and in the whole picture also when smoke has half of it", () => {
  const p = new Player(2, extra);
  p.play(dress(lib.effects!["laser-hit"]!), at);
  for (let i = 0; i < 20; i++) p.step(1 / 60);
  const list = withExtra(p, new Queue(p)).frame(eye, { ...QUALITY.high, half: true }),
    draws = list.filter((c) => c.op === "draw").map((c) => c.pipeline),
    pixel = (name: string) => list.find((c) => c.op === "write" && c.buffer === "view" && p.batches[c.batch]!.layer.name === name)!.data![37];
  expect(draws.indexOf("mark")).toBeLessThan(draws.indexOf("combine"));
  expect([pixel("mark"), pixel("smoke")]).toEqual([1, 2]);
});
test("the game tells its walls: nobody goes through, not even fast, and who is in one comes out", () => {
  const wall: Solid = { pos: [2, 0.5, 0], half: [0.05, 0.5, 1] },
    turned: Solid = { ...wall, half: [1, 0.5, 0.05], turn: Math.PI / 2 }, // the same wall, said in another way
    near = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 5));
  for (const s of [wall, turned]) {
    const boxes = nearest([s], [0, 0, 0]),
      hit = strike(boxes, [0, 0.5, 0], [10, 0.5, 0])!; // 10 metres in one picture, and the wall has 10 cm
    near(hit.pos, [1.95, 0.5, 0]);
    near(hit.out, [-1, 0, 0]);
    near(strike(boxes, [0, 0.5, 0], [10, 0.5, 0], 0.4)!.pos, [1.55, 0.5, 0]); // thick smoke stops before it
    near(strike(boxes, [1.98, 0.5, 0.2], [1.98, 0.5, 0.2])!.pos, [1.95, 0.5, 0.2]);
    near(strike(boxes, [2, 3, 0], [2, 0, 0])!.out, [0, 1, 0]);
    expect(strike(boxes, [0, 0.5, 1.2], [10, 0.5, 1.2])).toBeUndefined();
    near([ray([s], [0, 0.5, 0.3], [2, 0, 0])!.reach], [1.95]);
    expect(ray([s], [0, 0.5, 0], [-1, 0, 0])).toBeUndefined();
  }
  const many = nearest(
    [...Array(40).keys()].map((i) => ({ ...wall, pos: [40 - i, 0.5, 0] })),
    [0, 0.5, 0],
  ); // the 24 that are near
  expect([...Array(24).keys()].map((i) => many[i * 8]!).sort((a, b) => a - b)).toEqual([...Array(24).keys()].map((i) => i + 1));
  const ball = new Float32Array(16);
  ball.set([2, 0, 0, 0.5, -3, 0, 0, 0, 5, 0, 0, 1, 0, 0, 0, 9]);
  near(bump(ball, [0, 0, 0], [3, 0, 0])!.vel, [-3, 0, 0]);
  expect(bump(ball, [2, 0, 0], [3, 0, 0])).toBeUndefined(); // born in him: it may leave
  expect(bump(ball, [5, 3, 0], [5, 0, 0])).toBeUndefined(); // only wind
});
test("a beam is as long as the game says, and no longer than its recipe", () => {
  const long = (pose: Skinned) => {
    const p = new Player(2, extra);
    p.play({ fx: 1, name: "t", duration: 1, layers: [{ name: "a", spawn: { count: 1 }, life: 1, size: 0.1, draw: { as: "trail", long: 0.1, blend: "add" }, extra: { draw: { as: "beam", long: 30 } } }] }, pose); // prettier-ignore
    p.step(0);
    return [...p.batches[0]!.records.subarray(8, 10)];
  };
  expect([long(at), long({ ...at, reach: 4 }), long({ ...at, reach: 99 }), long({ ...at, scale: 2 })]).toEqual([[30, 0], [4, 1], [30, 0], [60, 0]]); // prettier-ignore
});
test("who moves pushes the air ahead of him and it comes back at his sides, a shock blows it away, and who is put elsewhere makes no storm", () => {
  let x = 0,
    whole = true;
  const spots = new Float32Array([1, -1].flatMap((s) => [0, 1, 2].flatMap((k) => [0, 1, 2].map((n) => (n === k ? s * 0.5 : 0)).concat(Array(SPOT - 3).fill(0))))), // prettier-ignore
    skin: Skin = { spots, group: () => (whole ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1] : undefined) },
    layer = { name: "a", spawn: { count: 1 }, life: 1, size: 2, draw: { as: "sprite", look: "ring" } },
    one = (l: object) => {
      const p = new Player(2, extra),
        air = new Air();
      p.play({ fx: 1, name: "t", duration: 1, layers: [{ ...layer, ...l }] } as Effect, { ...at, skin } as Skinned);
      p.step(0);
      air.step(p);
      return (dx: number) => {
        x += dx;
        p.step(1 / 60);
        return air.step(p);
      };
    },
    go = one({}),
    balls = go(3 / 60); // 3 metres per second
  expect([...balls.subarray(0, 5)].map((v) => Math.round(v * 100) / 100)).toEqual([0.05, 0, 0, 0.5, 3]);
  expect(wind(balls, [0.05, 0, 0])[0]).toBeCloseTo(3, 2); // inside, with him
  const ahead = wind(balls, [0.85, 0, 0])[0],
    aside = wind(balls, [0.05, 0.8, 0])[0];
  expect(ahead).toBeGreaterThan(0.5);
  expect(aside).toBeLessThan(-0.2);
  expect(go(50)[4]!).toBeLessThan(15);
  whole = false;
  expect(Math.max(...go(0))).toBe(0);
  const blown = one({ extra: { blow: 10 } })(0);
  expect(wind(blown, [1, 0, 0])[0]).toBeGreaterThan(8);
  expect(wind(blown, [0, -3, 0])[1]).toBeLessThan(-0.5);
  expect(wind(blown, [0, -3, 0])[1]).toBeGreaterThan(-2);
});

test("whoever turns keeps his skin and the way to the wall, also between two pictures", () => {
  const layer = { name: "a", spawn: { rate: 600 }, life: 1, size: 0.1, draw: { as: "sprite", look: "disc" }, extra: { from: "skin" } },
    p = new Player(2, extra),
    skin = wall(),
    one = p.play({ fx: 1, name: "t", duration: 1, loop: true, layers: [layer] } as Effect, { ...at, skin } as Skinned);
  for (let n = 1; n <= 30; n++) {
    one.pose = { pos: [0, 0, 0], rot: [0, Math.sin(n * 0.05), 0, Math.cos(n * 0.05)], skin } as Skinned;
    p.step(1 / 60);
  }
  const { data, count } = p.instances(p.batches[0]!);
  expect(count).toBeGreaterThan(200);
  for (let i = 0; i < count; i++) expect(data[i * INSTANCE + 2]!).toBeCloseTo(3, 1); // all on the wall, which stands at z = 3
});

test("everybody moves the air, not only the first", () => {
  const p = new Player(4, extra),
    layer = { name: "a", spawn: { count: 1 }, life: 1, size: 0.1, draw: { as: "sprite", look: "disc" } },
    spots = new Float32Array(20 * 4 * SPOT);
  for (let i = 0; i < 80; i++) spots.set([i % 4, Math.floor(i / 4), 0], i * SPOT);
  for (let i = 0; i < 80; i++) spots[i * SPOT + 9] = Math.floor(i / 4); // twenty groups for each
  const bodies = [0, 10, 20, 30].map((x): Skin => ({ spots, group: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1] }));
  for (const skin of bodies) p.play({ fx: 1, name: "t", duration: 1, layers: [layer] } as Effect, { ...at, skin } as Skinned);
  p.step(0);
  const balls = new Air().step(p),
    of = Array.from({ length: balls.length / 8 }, (_, i) => Math.floor(balls[i * 8]! / 10));
  expect([0, 1, 2, 3].map((n) => of.filter((o) => o === n).length)).toEqual([8, 8, 8, 8]);
});
test("what has a memory does the same on the graphics chip, and nothing flies into the pillar there", async () => {
  const shot = { fx: 1, name: "jet", duration: 1, layers: [{ ...jet, extra: { sim: { many: 60, bounce: 0.4 } } }] } as Effect,
    many = effects.filter((e) => e.layers.some((l) => l.extra?.sim)),
    opened = await openPage([shot, ...many]);
  if (!opened) return console.warn("NOT TESTED: the graphics chip. This computer has no browser: bun run setup");
  try {
    type Row = { layer: string; particles: number; same: boolean; off: number; inside: number; told: number; through: number };
    await opened.page.evaluate(() =>
      Object.assign((window as unknown as { PLACES: object }).PLACES, { jet: { pos: [-0.75, 0.5, 0.2], rot: [0, 1, 0, 0] } }),
    );
    const rows = await opened.page.evaluate((s: number) => (window as unknown as { sims(s: number): Promise<Row[]> }).sims(s), 0.55);
    expect(rows.filter((r) => !r.same || r.off > 0.02)).toEqual([]);
    expect(rows.reduce((n, r) => n + r.particles, 0)).toBeGreaterThan(10_000);
    const [{ inside, told, through }] = rows as [Row];
    expect(told).toBe(0); // the game says where the pillar is: then nobody has to see it
    expect(through).toBeGreaterThan(200);
    expect(inside).toBeLessThan(through / 50);
    expect(opened.errors).toEqual([]);
  } finally {
    await opened.close();
  }
}, 60_000);
test("the graphics chip works out the same as core.ts, and the shock bends the picture", async () => {
  const opened = await openPage(effects);
  if (!opened) return console.warn("NOT TESTED: the graphics chip. This computer has no browser: bun run setup");
  try {
    type Row = { layer: string; particles: number; same: boolean; metres: number; gap: number; sorted: boolean };
    const rows = await opened.page.evaluate(
      (m: number[]) => (window as unknown as { exam(a: object): Promise<Row[]> }).exam({ moments: m }),
      [0.1, 0.5, 0.85],
    );
    expect(rows.filter((r) => !r.same || !r.sorted || r.metres > 0.003 || r.gap > 0.03)).toEqual([]); // a speed in a swirl is measured: 64 times the gap in place
    expect(rows.reduce((n, r) => n + r.particles, 0)).toBeGreaterThan(1500);
    const picture = async (bend: boolean) => {
        const show = (b: boolean) => (window as unknown as { show(...a: unknown[]): Promise<number> }).show("nova", 0.9, [0, 1.3, 3.6], [0, 0.6, 0], false, "high", false, { bend: b }); // prettier-ignore
        await opened.page.evaluate(show, bend);
        await opened.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // it is on the screen only then
        return Buffer.from(await opened.page.screenshot()).toString("base64");
      },
      /** How many pixels are another colour. A few always are: the chip draws light upon light in no fixed order. */
      differ = (...two: string[]) =>
        opened.page.evaluate(async (files: string[]) => {
          const [a, b] = await Promise.all(
            files.map(async (f) => {
              const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${f}`)).blob()),
                pen = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
              pen.drawImage(image, 0, 0);
              return pen.getImageData(0, 0, image.width, image.height).data;
            }),
          );
          return a!.reduce((n, v, i) => n + (Math.abs(v - b![i]!) > 24 ? 1 : 0), 0);
        }, two),
      [flat, bent, again] = [await picture(false), await picture(true), await picture(false)];
    expect(await differ(flat, again)).toBeLessThan(100);
    expect(await differ(flat, bent)).toBeGreaterThan(1500);
    expect(opened.errors).toEqual([]);
  } finally {
    await opened.close();
  }
}, 60_000);

test("without compute shaders the layers with extras are there too", () => {
  const p = new Player(2, extra),
    mark = { name: "a", spawn: { count: 1 }, life: 1, size: 0.5, draw: { as: "sprite", look: "disc" }, extra: { draw: { as: "mark" } } };
  p.play({ fx: 1, name: "t", duration: 1, layers: [mark] } as Effect, at);
  p.step(1 / 60);
  const list = withExtra(p, onProcessor(p, new Queue(p))).frame(eye, QUALITY.high);
  expect(list.some((c) => c.op === "dispatch")).toBe(false);
  expect(list.some((c) => c.op === "draw" && c.pipeline === "mark")).toBe(true);
  expect(list.find((c) => c.op === "write" && c.buffer === "args")!.data![1]).toBe(1);
});
