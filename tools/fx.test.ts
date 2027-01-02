import { expect, setDefaultTimeout, test } from "bun:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { INSTANCE, type Play, type Pose, Player, RECORD, TICKS, aimed, before, edge, pack } from "../fx/core.ts";
import { toBin } from "../fx/bin.ts";
import { type Bundle, type Effect, type Vec3, check, gatherOf } from "../fx/format.ts";
import { type Camera, Queue, STAGES, cook } from "../fx/frame.ts";
import { QUALITY, type Quality, STEPS, type Step, plan, traffic } from "../fx/plan.ts";
import { onProcessor } from "../fx/processor.ts";
import { type FxEvent, type MoveEvent, type Move, Events } from "../fx/events.ts";
import { meets } from "../fx/fight.ts";
import { Show } from "../fx/show.ts";
import { openPage } from "../fx/demo/page.ts";
import { WasmPlayer, readNames } from "../fx/wasm.ts";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature, inspectCreature } from "../src/body.ts";
import { assemble, buildMech, placesOf } from "../src/build.ts";
import { bundleOf, bundleOfModule, cueFaults, dress, gaps, plainGuns, told, toShow, validateEffect } from "../src/effects.ts";
import { middleOf } from "../src/mass.ts";
import { worldMatrices } from "../src/modes.ts";
import { clipsOf } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { SLOTS } from "../src/slots.ts";
import type { Cue, Loadout, Mech, Module, Recipe, SlotName } from "../src/types.ts";
import { placeIn } from "../viewer/bits.ts";
import { poseOf } from "../viewer/particles.ts";
import { hasBrowser, openPage as openStudio } from "./browser.ts";
import { ROOT, library, load, names } from "./lib.ts";

setDefaultTimeout(60_000); // some tests go through every design, and slow machines need the time
const lib = await library(),
  /** Those of the forge. A new effect of somebody is checked by `inspect`, and cannot break these tests. */
  OURS = ["clang", "dust", "explosion", "firework", "ink", "ink-trail", "jet", "muzzle", "power-up", "scrap", "sparkler", "streak"],
  effects = OURS.map((name) => dress(lib.effects![name]!)),
  wasm = readFileSync(`${ROOT}fx/fx.wasm`),
  /** An emitter that flies, turns and is big: so births between two pictures are tested too. */
  moving = (t: number): Pose => ({ ...aimed([Math.sin(t * 3) * 0.4, 1, t * 0.5], [Math.sin(t), 0.6, Math.cos(t)]), scale: 1.5 }),
  bundle = (): Bundle => ({ fx: 1, effects });

test("every effect is right, and no name is used twice", async () => {
  const faults = await Promise.all(
    names("effects").map(async (n) => validateEffect(await load<Recipe>("effects", n)).errors.map((e) => `${n}: ${e}`)),
  );
  expect(faults.flat()).toEqual([]);
  const all = (["mechs", "modules", "loadouts", "effects"] as const).flatMap(names);
  expect(all.filter((n, i) => all.indexOf(n) !== i)).toEqual([]);
});
test("a wrong recipe gets a line that says what to write", () => {
  const ok = effects.find((e) => e.name === "clang")!,
    bad = (change: object) => check({ ...ok, layers: [{ ...ok.layers[0], ...change }] }).join("\n");
  expect(check(ok)).toEqual([]);
  expect(bad({ size: [2, 1] })).toMatch(/smaller one first/);
  expect(bad({ color: "red" })).toMatch(/write a colour like/);
  expect(bad({ wobble: 1 })).toMatch(/no word "wobble"/);
  expect(bad({ spawn: { count: 1, rate: 2 } })).toMatch(/make it two layers/);
  expect(bad({ spawn: { count: 1, onDeathOf: "ghost" } })).toMatch(/no layer has that name/);
  expect(bad({ spawn: { count: 2.5 } })).toMatch(/whole number/);
  expect(bad({ spawn: { count: 1, at: 9 } })).toMatch(/is over after/);
  expect(bad({ draw: { as: "sprite", look: "spark", stretch: 1 } })).toMatch(/add face: "velocity"/);
  expect(bad({ draw: { as: "mesh", mesh: "rock" }, alphaOverLife: [[0, 1], [1, 0]] })).toMatch(/cannot fade/); // prettier-ignore
  expect(bad({ from: { shape: "ring", even: true }, spawn: { rate: 9 } })).toMatch(/so it needs that/);
  const sheet = { spawn: { rate: 900 }, life: 0.2, size: 0.4, draw: { as: "ribbon" }, from: undefined, speed: undefined, move: undefined, angle: undefined, spin: undefined }; // prettier-ignore
  expect(check(tiny({}, JSON.parse(JSON.stringify(sheet))))).toEqual([]);
  expect(check(tiny({}, { ...JSON.parse(JSON.stringify(sheet)), life: [0.1, 0.2], speed: 1, space: "local" })).join("\n")).toMatch(/one number each[^]*speed would tear[^]*nothing behind/); // prettier-ignore
  expect(bad({ spawn: { count: 2000 }, life: 1 })).toEqual("");
  expect(bad({ spawn: { count: 3000 } })).not.toEqual("");
});
test("a wrong cue gets one too", () => {
  const say = (c: object, owner: Parameters<typeof cueFaults>[1] = { muzzles: [[0, 0, 1]], palette: { edge: "#ffffff" }, fits: ["hand"] }) =>
    cueFaults([c as Cue], owner, lib.effects).join("\n");
  expect(say({ play: "muzzle", on: "shot" })).toEqual("");
  expect(say({ play: "muzle", on: "shot" })).toMatch(/there is no effects\/muzle.ts/);
  expect(say({ play: "muzzle", on: "shot" }, { palette: {}, fits: ["hand"] })).toMatch(/this module has none/);
  expect(say({ play: "muzzle", on: "always", at: [0, 0, 0] })).toMatch(/needs loop: true/);
  expect(say({ play: "jet", on: "shot" })).toMatch(/would never end/);
  expect(say({ play: "jet", on: ["fly"], at: [0, 0, 0] })).toMatch(/no move "fly"/);
  expect(say({ play: "dust", on: ["thrust@hit", "shoot@hit", "jump@leap", "to-ship@land"], at: [0, 0, 0] })).toEqual("");
  expect(say({ play: "dust", on: ["jump@hit"], at: [0, 0, 0] })).toMatch(/It has @leap, @land/);
  expect(say({ play: "dust", on: ["run@top"], at: [0, 0, 0] })).toMatch(/write the move alone/);
  expect(say({ play: "jet", on: ["thrust@hit"], at: [0, 0, 0] })).toMatch(/would never end/);
  expect(say({ play: "streak", on: "swing", at: [0, 0, 9], color: "glow" })).toMatch(/own palette: edge/);
  expect(say({ play: "streak", on: "swing" })).toMatch(/needs "at"/);
  expect(say({ play: "dust", on: "swing" }, null)).toMatch(/for a weapon/);
});

/** Moment and seed of each birth that is still in the ring, by its number. */
const births = (e: Effect, fps: number, seconds: number) => {
  const p = new Player(1);
  p.play(e, moving(0), 3);
  for (let i = 0; i < Math.round(seconds * fps); i++) p.step(1 / fps);
  return p.batches.map(({ records, room, head }) => {
    const bits = new Int32Array(records.buffer);
    return new Map(
      Array.from({ length: Math.min(room, head) }, (_, i) => head - 1 - i).map((n) => [n, [3, 11].map((k) => bits[(n % room) * RECORD + k]!)]),
    );
  });
};
test("the same births at 30 and at 144 pictures a second", () => {
  let compared = 0;
  for (const e of effects) {
    const fast = births(e, 144, 1);
    births(e, 30, 1).forEach((slow, i) => {
      for (const [n, [at, seed]] of slow) {
        const twin = fast[i]!.get(n);
        if (!twin) continue; // the very last ones: born a hair later, or gone from the ring
        expect(Math.abs(at! - twin[0]!), `${e.name}, birth ${n}`).toBeLessThan(3);
        expect(twin[1], `${e.name}, birth ${n}`).toBe(seed!);
        compared++;
      }
    });
  }
  expect(compared).toBeGreaterThan(800);
});
test("the edge of a fast blade draws an arc, not the corners between the pictures", () => {
  const still: Effect = { fx: 1, name: "edge", duration: 1, layers: [{ name: "edge", spawn: { rate: 300 }, life: 1, size: 1, color: "#ffffff", draw: { as: "sprite", look: "soft", blend: "add" } }] }, // prettier-ignore
    p = new Player(1),
    at = (t: number): Pose => ({ pos: [2 * Math.cos(t * 30), 2 * Math.sin(t * 30), t], rot: [0, 0, Math.sin(t * 15), Math.cos(t * 15)] }), // 57 degrees in a picture
    play = p.play(still, at(0));
  for (let i = 1; i <= 6; i++) {
    play.pose = at(i / 30);
    p.step(1 / 30);
  }
  const { data, count } = p.instances(p.batches[0]!);
  expect(count).toBeGreaterThan(50);
  for (let i = 0; i < count; i++) expect(Math.hypot(data[i * INSTANCE]!, data[i * INSTANCE + 1]!)).toBeCloseTo(2, 3);
});
/** An effect of one layer, or of the layers that differ from it. */
const tiny = (more: Partial<Effect>, ...layers: object[]) =>
  ({ fx: 1, name: "tiny", duration: 1, ...more, layers: layers.map((l, i) => ({ name: `l${i}`, spawn: { count: 1 }, life: 1, size: 1, draw: { as: "sprite", look: "soft" }, ...l })) }) as Effect; // prettier-ignore
test("a ribbon has all it needs on the graphics chip, and never goes over to another blade", () => {
  const sheet = tiny({ duration: 5 }, { spawn: { rate: 100 }, life: 0.2, draw: { as: "ribbon" } }),
    whole = (from: Float32Array, at: number) => [...new Int32Array(from.buffer, at * RECORD * 4, RECORD)],
    fly = (many: number, room: number, dt: number, drawn: number) => {
      const p = new Player(room),
        queue = new Queue(p),
        plays = Array.from({ length: many }, (_, x) => p.play(sheet, { pos: [x, 0, 0], rot: [0, 0, 0, 1] })),
        b = p.batches[0]!,
        chip = new Float32Array(b.records.length);
      let joined = 0;
      for (let i = 1; i <= 40; i++) {
        plays.forEach((play, x) => (play.pose = { pos: [x, i * dt, 0], rot: [0, 0, 0, 1] }));
        p.step(dt);
        if (i % drawn) continue;
        for (const c of queue.frame(lens)) if (c.op === "write" && c.buffer === "records") chip.set(c.data as Float32Array, c.at / 4);
        for (let n = b.tail; n < b.head; n++) {
          const at = n % b.room,
            last = before(b.records, at);
          expect(whole(chip, last)).toEqual(whole(b.records, last));
          expect(b.records[last * RECORD]).toBe(b.records[at * RECORD]!);
          joined += +(last !== at);
        }
      }
      expect(joined).toBeGreaterThan(0);
    };
  fly(2, 2, 1 / 30, 10); // ten steps without a picture
  fly(40, 16, 0.1, 1); // far more plays than there is room for
});
test("a ribbon goes from each birth to the one before it in the same play, in every quality", async () => {
  const sheet = tiny({}, { spawn: { rate: 100 }, life: 0.2, size: 0.4, draw: { as: "ribbon" } }),
    file = toBin({ fx: 1, effects: [sheet] });
  for (const p of [new Player(2), await WasmPlayer.create(wasm, file, 2)]) {
    p.share = 0.5;
    const plays = [0, 10].map((x) => p.play(sheet, { pos: [x, 0, 0], rot: [0, 0, 0, 1] }));
    for (let i = 1; i <= 12; i++) {
      plays.forEach((play, k) => (play.pose = { pos: [k * 10, i / 30, 0], rot: [0, 0, 0, 1] }));
      p.step(1 / 30);
    }
    const { records, room, head, tail } = p.batches[0]!;
    expect(head - tail).toBeGreaterThan(38);
    for (let n = tail + 6; n < head; n++) {
      // before those, the ring has new owners and the sheet ends
      const [now, last] = [n % room, before(records, n % room)].map((at) => edge(pack(sheet.layers[0]!), records, at, p.ticks)) as [ReturnType<typeof edge>, ReturnType<typeof edge>]; // prettier-ignore
      expect(last.tip[0]).toBe(now.tip[0]!); // never over to the other blade
      expect(now.tip[1]! - last.tip[1]!).toBeCloseTo(0.01, 3);
      expect([now.tip[2], now.end[2]]).toEqual([expect.closeTo(0.4, 5), expect.closeTo(-0.4, 5)]);
    }
  }
});
test("a blade that goes on leaves no corner between two pictures, and one that stops does not swing on", () => {
  const dots = tiny({}, { spawn: { rate: 600 } }),
    path = (...stops: Vec3[]) => {
      const p = new Player(1),
        play = p.play(dots, { pos: stops[0]!, rot: [0, 0, 0, 1] });
      for (const pos of stops.slice(1)) {
        play.pose = { ...play.pose, pos };
        p.step(1 / 30);
      }
      const { data, count } = p.instances(p.batches[0]!);
      return Array.from({ length: count }, (_, i) => [...data.subarray(i * INSTANCE, i * INSTANCE + 2)] as [number, number]);
    },
    bends = path([0, 0, 0], [1, 0, 0], [1.7, 0.7, 0]),
    ways = bends.slice(1).map(([x, y], i) => Math.atan2(y - bends[i]![1], x - bends[i]![0]));
  expect(Math.max(...ways.slice(1).map((v, i) => Math.abs(v - ways[i]!)))).toBeLessThan(0.3); // 0.79 in one step without
  expect(Math.max(...path([0, 0, 0], [1, 0, 0], [1, 0, 0]).map(([x]) => x))).toBeLessThan(1.001);
});
test("even: the rays of a sun have the same gap, also those of a child", () => {
  const ring = { from: { shape: "ring", radius: 1, even: true } },
    p = new Player(1);
  p.play(tiny({}, { spawn: { count: 5 }, ...ring }, { spawn: { count: 1 }, life: 0.1 }, { spawn: { onDeathOf: "l1", count: 5 }, ...ring }), { pos: [0, 0, 0], rot: [0, 0, 0, 1] }); // prettier-ignore
  p.step(0.2);
  for (const b of [0, 2]) {
    const { data, count } = p.instances(p.batches[b]!),
      turns = Array.from({ length: count }, (_, i) => (Math.atan2(data[i * INSTANCE + 1]!, data[i * INSTANCE]!) / Math.PI / 2 + 1) % 1);
    expect(turns.map((t) => t.toFixed(3))).toEqual(["0.000", "0.200", "0.400", "0.600", "0.800"]);
  }
});
test("a flame that moves with its engine stays there, however many shots are fired", async () => {
  const flame = tiny({ loop: true, duration: 1 }, { space: "local", spawn: { rate: 20 } }),
    flash = tiny({ duration: 0.05 }, { space: "local", life: 0.1 }),
    file = toBin({ fx: 1, effects: [{ ...flame, name: "flame" }, { ...flash, name: "flash" }] }); // prettier-ignore
  for (const p of [new Player(2), await WasmPlayer.create(wasm, file, 2)]) {
    p.play({ ...flame, name: "flame" }, { pos: [5, 0, 0], rot: [0, 0, 0, 1] });
    for (let i = 0; i < 40; i++) {
      p.play({ ...flash, name: "flash" }, { pos: [-20, 0, 0], rot: [0, 0, 0, 1] });
      p.step(0.05);
    }
    const { data, count } = p.instances(p.batches[0] as never);
    expect(count).toBeGreaterThan(15);
    for (let i = 0; i < count; i++) expect(data[i * INSTANCE]).toBe(5);
  }
});
test("a trail thinner than a pixel does not shine", async () => {
  if (!(await hasBrowser())) return console.warn("NOT TESTED: thin trails. This computer has no browser: bun run setup");
  const thread: Recipe = {
    name: "thread",
    title: "x",
    concept: "x",
    duration: 0.5,
    layers: [{ name: "a", spawn: { rate: 60 }, life: 0.6, from: { shape: "cone", radius: 0.5, angle: 0 }, speed: 1.6, move: { orbit: 420 }, size: 0.004, color: "#802018", draw: { as: "trail", long: 0.3 } }], // prettier-ignore
  };
  const { page, close } = await openStudio("viewer/studio.ts");
  try {
    const most = await page.evaluate(
      ([recipe]) => {
        window.scenes(
          { library: { modules: {}, mechs: {} } } as never,
          [{ label: "", times: [0.2, 0.3, 0.4, 0.5], alone: { recipe, half: 1 } }],
          300,
        );
        const from = document.querySelector("canvas")!,
          to = Object.assign(document.createElement("canvas"), { width: from.width, height: from.height }),
          pen = to.getContext("2d")!;
        pen.drawImage(from, 0, 0);
        return pen.getImageData(0, 0, to.width, to.height).data.reduce((n, v, i) => (i % 4 === 1 ? Math.max(n, v) : n), 0); // the most green
      },
      [thread] as const,
    );
    expect(most).toBeGreaterThan(20); // there is a picture
    expect(most).toBeLessThan(130); // a dark red thread on a grey floor
  } finally {
    await close();
  }
}, 30_000);
test("children that live longer than their parent are all born", () => {
  const e = tiny({ loop: true }, { spawn: { rate: 40 }, life: 0.2 }, { spawn: { onDeathOf: "l0", count: 1 }, life: 0.5 }),
    p = new Player(1);
  expect(check(e)).toEqual([]);
  p.play(e, moving(0));
  for (let i = 0; i < 90; i++) p.step(1 / 30);
  expect(p.instances(p.batches[1]!).count).toBeGreaterThan(18);
});
test("a file that is cut off is refused, and so is a name that is not in it", async () => {
  const file = toBin(bundle());
  for (const bytes of [40, 4000, file.length - 4000, file.length - 2])
    expect(WasmPlayer.create(wasm, file.slice(0, bytes))).rejects.toThrow(/damaged/);
  const player = await WasmPlayer.create(wasm, file);
  expect(() => player.play({ name: "ghost" }, moving(0))).toThrow(/no effect "ghost"/);
  player.step(Number.NaN);
  expect(player.ticks).toBe(0);
});
test("fx.wasm works out the same as core.ts, for every effect", async () => {
  const chip = await WasmPlayer.create(wasm, toBin(bundle()), 4),
    own = new Player(4);
  let particles = 0;
  const STEP = 0.03337; // no life ends in this very moment, or the last bit of a number says if it counts
  for (const [i, e] of effects.entries()) {
    const [a, b] = [own.play(e, moving(0), i), chip.play(e, moving(0), i)];
    for (let t = 0; t < 40; t++) {
      a.pose = b.pose = moving(t * STEP);
      own.step(STEP);
      chip.step(STEP);
      expect(chip.ticks).toBe(own.ticks);
      if (t % 5) continue;
      for (const [j, layer] of own.batches.filter((x) => x.effect === e).entries()) {
        const want = own.instances(layer),
          twin = chip.batches[effects.slice(0, i).reduce((n, x) => n + x.layers.length, 0) + j]!,
          got = chip.instances(twin),
          name = `${e.name}/${layer.layer.name} at ${t}`;
        expect([twin.room, twin.head, twin.tail], name).toEqual([layer.room, layer.head, layer.tail]);
        expect(got.count, name).toBe(want.count);
        for (let k = 0; k < want.count * INSTANCE; k++)
          if (k % INSTANCE !== 14 && Math.abs(got.data[k]! - want.data[k]!) > 0.002 * Math.max(1, Math.abs(want.data[k]!)))
            expect(got.data[k], `${name}, particle ${Math.floor(k / INSTANCE)}, number ${k % INSTANCE}`).toBe(want.data[k]!);
        particles += want.count;
      }
    }
    a.stop();
    b.stop();
  }
  expect(particles).toBeGreaterThan(3000);
  expect(TICKS).toBe(65536);
});
test("the graphics chip works out the same as core.ts, and sorts from far to near", async () => {
  const opened = await openPage(effects);
  if (!opened) return console.warn("NOT TESTED: the graphics chip. This computer has no browser: bun run setup");
  try {
    type Row = { layer: string; particles: number; same: boolean; metres: number; gap: number; sorted: boolean };
    // Once with the births of core.ts, and once the way of a finished game: .fxpack file, fx.wasm, graphics chip.
    const files = { wasm: wasm.toString("base64"), pack: Buffer.from(toBin(bundle())).toString("base64") };
    for (const ask of [{ moments: [0.02, 0.2, 0.7, 1.3] }, { moments: [0.2, 0.7], files }]) {
      const rows = await opened.page.evaluate((a: typeof ask) => (window as unknown as { exam(a: object): Promise<Row[]> }).exam(a), ask);
      expect(opened.errors).toEqual([]);
      expect(rows.filter((r) => !r.same || !r.sorted || r.metres > 0.002 || r.gap > 0.002)).toEqual([]);
      expect(rows.reduce((n, r) => n + r.particles, 0)).toBeGreaterThan(500);
      if (process.env.SAY) console.log(rows.length, "rows,", rows.reduce((n, r) => n + r.particles, 0), "particles, worst", Math.max(...rows.map((r) => r.metres)), "m", Math.max(...rows.map((r) => r.gap))); // prettier-ignore
    }
  } finally {
    await opened.close();
  }
}, 60_000);
test("without compute shaders the processor writes the living, from far to near", async () => {
  const chip = await WasmPlayer.create(wasm, toBin(bundle())),
    player = new Player();
  for (const p of [player, chip]) {
    for (const e of effects) p.play(e, moving(0), 1).pose = moving(0);
    p.step(0.2);
  }
  // Both cores can do it.
  const drawn = [new Queue(player), new Queue(chip)].map((queue, i) => {
    const sorted = new Set(new Queue([player, chip][i]!).frame(lens).flatMap((c) => (c.stage === "sort" ? c.batch : []))),
      list = onProcessor([player, chip][i] as Player, queue).frame(lens, QUALITY.high),
      at = list.map((c) => STAGES.indexOf(c.stage));
    expect(list.some((c) => c.op === "dispatch")).toBe(false);
    expect(at).toEqual(at.toSorted((a, b) => a - b));
    expect(sorted.size).toBeGreaterThan(3);
    return list
      .filter((c) => c.op === "draw" && c.of)
      .map((c) => {
        const of = (buffer: string) => list.find((w) => w.op === "write" && w.buffer === buffer && w.batch === c.batch)?.data,
          living = (of("living") ?? []) as Float32Array,
          count = living.length / INSTANCE,
          near = Array.from({ length: count }, (_, k) => living[k * INSTANCE + 2]!); // the camera looks along -z
        expect(of("args")![1]).toBe(count);
        if (sorted.has(c.batch)) expect(near).toEqual(near.toSorted((a, b) => a - b));
        return `${c.of!.effect} ${c.of!.layer} ${count}`;
      })
      .toSorted();
  });
  expect(drawn[0]!).toEqual(drawn[1]!);
  expect(drawn[0]!.length).toBeGreaterThan(10);
});
test("an old phone draws the same: WebGL2 and the processor against WebGPU", async () => {
  const opened = await openPage(effects);
  if (!opened) return console.warn("NOT TESTED: the graphics chip. This computer has no browser: bun run setup");
  try {
    type Row = { name: string; lit: number; off: number; faults: number };
    const rows = await opened.page.evaluate(
      (m: number[]) => (window as unknown as { twins(m: number[]): Promise<Row[]> }).twins(m),
      [0.05, 0.4, 0.9],
    );
    expect(opened.errors).toEqual([]);
    expect(rows.filter((r) => r.faults || r.off > 40)).toEqual([]); // of 16384: a hard edge can fall on the next pixel
    expect(effects.filter((e) => !rows.some((r) => r.name.startsWith(`${e.name} `) && r.lit > 50)).map((e) => e.name)).toEqual([]);
  } finally {
    await opened.close();
  }
}, 60_000);
test("a robot's file says when and where, as text and packed", () => {
  const { name: _, ...tako } = { name: "", ...bundleOf(assemble(lib.mechs.tako!, {}, lib))! },
    shot = tako.cues.find((c) => c.clip === "shoot")!;
  expect(shot).toMatchObject({
    play: "ink",
    on: "shot",
    from: "muzzle_hand_R_0",
    at: clipsOf(assemble(lib.mechs.tako!, {}, lib)).shoot!.shots![0]!.at,
  });
  expect(tako.cues.filter((c) => c.play === "ink-trail").every((c) => c.clip!.startsWith("ship"))).toBe(true); // the robot has no engine
  expect(readNames(toBin(tako)).map((e) => e.name)).toEqual(tako.effects.map((e) => e.name));
  // A blade's streak has the colour of the blade, not of the robot.
  const saber = bundleOfModule(lib.modules["ember-saber"]!, lib.effects!)!;
  expect(saber.effects.map((e) => e.name)).toEqual(["clang", "streak-ff6a3c"]);
  expect(JSON.stringify(saber.effects)).not.toMatch(/"@/);
});
test("a piece that breaks off has the effect of the mech, or everybody's, and the game can move it", () => {
  const cues = (effects?: Mech["effects"]) => bundleOf(assemble({ ...lib.mechs.testudo!, effects }, {}, lib))!.cues.filter((c) => c.on === "break");
  expect(cues()).toEqual([{ play: "scrap", on: "break" }]);
  expect(cues([{ play: "ink", on: "break" }])).toEqual([{ play: "ink", on: "break" }]);
  const show = new Show(effects, new Player(1), () => undefined, told(cues())),
    [play] = show.tell("break", moving(0), "head"),
    fire = show.player.batches.find((b) => b.layer.name === "fire")!;
  play!.pose = { ...moving(0), pos: [0, 0, 9] };
  show.player.step(0.2);
  const { data, count } = show.player.instances(fire);
  expect(Math.max(...Array.from({ length: count }, (_, i) => data[i * INSTANCE + 2]!))).toBeGreaterThan(8);
});
test("a gun without an effect of its own gets the plain flash, and is named", () => {
  const says = (effects: Module["effects"]) => {
    const a = assemble(lib.mechs.kestrel!, {}, { ...lib, modules: { ...lib.modules, thermal: { ...lib.modules.thermal!, effects } } });
    expect(bundleOf(a)!.cues.some((c) => c.on === "shot" && c.clip === "shoot" && c.at === clipsOf(a).shoot!.shots![0]!.at)).toBe(true);
    return plainGuns(a);
  };
  expect(says([{ play: "muzzle", on: "shot" }])).toEqual([]);
  expect(says([])).toEqual(["thermal (shoot, burst)"]);
});
test("a moment in a move is the second at which it happens", () => {
  const cue = { play: "dust", on: ["chop@hit", "jump@leap", "from-ship@land"], at: [0, 0, 0] as const },
    a = assemble({ ...lib.mechs.perigee!, effects: [cue] }, {}, lib),
    { chop, jump, "from-ship": back } = clipsOf(a);
  expect(bundleOf(a)!.cues.filter((c) => c.play === "dust").map((c) => [c.clip, c.at])).toEqual([
    ["jump", jump!.leap],
    ["chop", chop!.hit],
    ["from-ship", back!.fold![1]],
  ] as never); // prettier-ignore
  // A weapon that is also the gun of the ship swings only in the hand.
  const pestle = { ...lib.modules["moon-pestle"]!, effects: [{ play: "streak", on: ["slash@swing"], at: [0, 0, 9] as const }] },
    [falls, stops] = clipsOf(a).slash!.danger!,
    swings = bundleOf(
      assemble({ ...lib.mechs.perigee!, effects: [] }, {}, { ...lib, modules: { ...lib.modules, "moon-pestle": pestle } }),
    )!.cues.filter((c) => c.clip && c.on !== "shot");
  expect(swings.map((c) => [c.from, c.clip, c.at, c.until])).toEqual([["fx_hand_R_0", "slash", expect.closeTo(falls - 1 / FPS, 2), stops]]);
});
test("a creature has effects too: in its own moves, at its own bones, and as big as it is", async () => {
  const monster = await load<Creature>("creatures", "portmanteau"),
    body = BODIES[monster.body]!,
    as = (...cues: object[]) => ({ ...monster, effects: cues as Creature["effects"] }),
    a = assembleCreature(
      as({ play: "dust", on: ["bite@hit", "to-suitcase@land", "suitcase-hop@land"], bone: "claw.L", at: [0, -4, 0], mirror: true, size: 0.5 }),
      body,
      lib.effects,
    ),
    { bite, "to-suitcase": falls, "suitcase-hop": hop } = clipsOf(a),
    dust = bundleOf(a)!.cues.filter((c) => c.play === "dust");
  expect(dust.filter((c) => c.from === "fx_body_0").map((c) => [c.clip, c.at, c.size])).toEqual([
    ["bite", bite!.hit, 0.5 * monster.size!],
    ["to-suitcase", falls!.land, 0.5 * monster.size!],
    ["suitcase-hop", hop!.land, 0.5 * monster.size!],
  ] as never); // prettier-ignore
  expect(bundleOf(a)!.cues).toContainEqual({ play: "scrap", on: "break" });
  // It lands when its weight is down, not when the last part has slid home. And its picture has a row for each cue.
  expect(falls!.land!).toBeLessThan(falls!.fold![1] - 0.4);
  const low = (t: number) => middleOf(a.body(), falls!.sample(t), a.rig!.joints as never).y;
  expect(Math.abs(low(falls!.land!) - low(falls!.fold![1]))).toBeLessThan(1);
  expect(low(falls!.land! - 0.2)).toBeGreaterThan(low(falls!.fold![1]) + 1);
  const twice = as({ play: "dust", on: ["bite@hit"], bone: "claw.L", mirror: true }, { play: "dust", on: ["walk"] });
  expect(toShow(bundleOf(assembleCreature(twice, body, lib.effects))!).map((r) => [r.cue.play, r.from.length, r.cue.clip])).toEqual([
    ["dust", 2, "bite"],
    ["dust", 1, "walk"],
    ["scrap", 0, undefined],
  ] as never); // prettier-ignore
  // The nodes sit on both hands, 4u under the bone, and a giant's u is longer.
  const built = buildMech(a),
    { object } = built;
  object.updateMatrixWorld(true);
  const places = ["fx_body_0", "fx_body_1"].map((n) => object.getObjectByName(n)!);
  expect(places.map((p) => p.parent!.name)).toEqual(["claw_L", "claw_R"]);
  expect(places[0]!.position.y).toBeCloseTo(-4 * a.rig!.u, 5);
  // An arm is gone, so nothing plays at its hand. The other one goes on.
  const place = placeIn(built, a);
  built.detach("arm.L" as SlotName);
  expect([place("fx_body_0"), !!place("fx_body_1")]).toEqual([undefined, true]);
  const say = (cue: object) => {
    const { errors, warnings } = inspectCreature(as(cue), body, { motion: false, effects: lib.effects });
    return [...errors, ...warnings].join("\n");
  };
  expect(say({ play: "dust", on: ["walk"] })).toEqual("");
  expect(say({ play: "dust", on: ["slash"] })).toMatch(/no move "slash". It has idle, walk, .*suitcase-hop/);
  expect(say({ play: "dust", on: ["walk@hit"] })).toMatch(/write the move alone/);
  expect(say({ play: "dust", on: "swing" })).toMatch(/A creature plays in its moves, such as on: \["bite@swing"\]/);
  expect(say({ play: "dust", on: ["bite"], bone: "hand.R" })).toMatch(/no bone "hand.R". It has root, /);
  expect(say({ play: "dust", on: ["bite"], bone: "jaw", at: [0, 60, 0] })).toMatch(/away from it. Bring "at"/);
});
test("a mirrored cue without a bone has both places on the ground", () => {
  const two = placesOf([{ play: "dust", on: ["walk"], bone: undefined, at: [9, 0, 0] as Vec3, mirror: true }]);
  expect(two.map((c) => [c.bone, c.at[0]])).toEqual([[undefined, 9], [undefined, -9]]); // prettier-ignore
});
test("a mirrored piece has a place, and a folded one has none", () => {
  const at = (...size: [number, number, number]) => {
    const o = new THREE.Object3D();
    o.scale.set(...size);
    return poseOf(o);
  };
  expect([at(-1, 1, 1)?.pos, at(0.001, 0.001, 0.001)]).toEqual([[0, 0, 0], undefined]);
});
/** What a list of events says to who listens, as words: one clock of the move for each step. */
function said(events: MoveEvent[], loop: boolean, steps: [move: string, time: number][]) {
  const out: string[] = [],
    e = new Events(
      { a: { loop, events }, b: { loop: false, events: [] } },
      {
        begin: (m) => out.push(m),
        start: (x) => out.push(`${x.do} ${x.at}`),
        stop: (x, cut) => out.push(`${cut ? "cut" : "end"} ${x.at}`),
      },
    );
  for (const [move, time] of steps) e.step(move, time);
  return out.join(", ");
}
const mark = (at: number): MoveEvent => ({ at, do: "free" }),
  flame = (at: number, until: number): FxEvent => ({ at, until, do: "fx", play: "flame", from: "nozzle" });
test("the clock says each event once, also when a picture is slow", () => {
  expect(said([mark(0), mark(0.1), mark(0.2)], false, [["a", 0], ["a", 0.1], ["a", 0.1], ["a", 0.15], ["a", 0.5]])).toBe("a, free 0, free 0.1, free 0.2"); // prettier-ignore
  expect(said([mark(0.1), mark(0.2)], false, [["a", 0], ["a", 9]])).toBe("a, free 0.1, free 0.2"); // prettier-ignore
  expect(said([flame(0.1, 0.2)], false, [["a", 0], ["a", 9]])).toBe("a, fx 0.1, end 0.1"); // prettier-ignore
});
test("a round that ends still says what it owes, and a flame burns on into the next", () => {
  const steps: [string, number][] = [["a", 0], ["a", 0.4], ["a", 0.1], ["a", 0.45]]; // prettier-ignore
  expect(said([mark(0), mark(0.49)], true, steps)).toBe("a, free 0, free 0.49, a, free 0");
  expect(said([flame(0, 0.5)], true, steps)).toBe("a, fx 0, a");
  // What hurts begins again: it may hit each one again.
  const ray: MoveEvent = { at: 0, until: 0.5, do: "hurt", how: "ray", from: "gun", share: 1, set: 0 };
  expect(said([ray], true, steps)).toBe("a, hurt 0, end 0, a, hurt 0");
});
test("a move that is broken off says nothing more", () => {
  const events = [flame(0, 0.5), mark(0.3)];
  expect(said(events, false, [["a", 0.1], ["b", 0], ["b", 1]])).toBe("a, fx 0, cut 0, b"); // prettier-ignore
  // He starts the same blow again before it lands: the first one never lands.
  expect(said(events, false, [["a", 0.1], ["a", 0], ["a", 0.3]])).toBe("a, fx 0, cut 0, a, fx 0, free 0.3"); // prettier-ignore
});
/** A Show that follows a clock, as in a game. */
function shows(moves: Record<string, Pick<Move, "loop" | "events">>, play: (e: { name: string }, pose: Pose) => Play, node: () => Pose | undefined) {
  const names = [...new Set(Object.values(moves).flatMap((m) => (m.events ?? []).flatMap((e) => (e.do === "fx" ? [e.play] : []))))],
    show = new Show(
      names.map((name) => ({ name })),
      { play, step: () => {} },
      node,
    ),
    events = new Events(moves, show);
  return (dt: number, move: string, time: number) => (events.step(move, time), show.step(dt));
}
test("a show plays a shot once in each round of the move, and stops what goes on", () => {
  const started: string[] = [],
    stopped: string[] = [];
  let there = true;
  const step = shows(
      {
        shoot: { loop: true, events: [{ do: "fx", play: "flash", at: 0.499, from: "muzzle", gather: 0 }] },
        run: { loop: true, events: [{ do: "fx", play: "flame", at: 0, until: 0.4, from: "nozzle" }] },
      },
      (e, pose) => (started.push(e.name), { pose, stop: () => void stopped.push(e.name) }),
      () => (there ? aimed([0, 0, 0], [0, 0, 1]) : undefined),
    ),
    run = (move: string, seconds: number, long: number) => {
      for (let i = 0; i < seconds * 60; i++) step(1 / 60, move, (i / 60) % long);
    };
  run("shoot", 1.6, 0.5); // pictures do not fall on the end of a round. What comes in its last moment is played all the same
  expect(started.splice(0)).toEqual(["flash", "flash", "flash"]);
  run("run", 1, 0.4);
  expect([started, stopped]).toEqual([["flame"], []]);
  // His engine is shot off, and comes back.
  there = false;
  step(1 / 60, "run", 0.3);
  expect(stopped).toEqual(["flame"]);
  there = true;
  step(1 / 60, "run", 0.3);
  expect(started).toEqual(["flame", "flame"]);
  run("idle", 0.1, 1);
  expect(stopped).toEqual(["flame", "flame"]);
});
test("what plays once goes with its node, and a shot keeps the way it was fired", () => {
  let now = aimed([0, 0, 0], [0, 0, 1]);
  const first = now,
    plays: Play[] = [],
    water: FxEvent = { do: "fx", play: "water", at: 0, from: "nozzle" },
    step = shows(
      { shoot: { loop: false, events: [{ ...water, gather: 0 }, water] } },
      (_, pose) => (plays.push({ pose, stop: () => {} }), plays.at(-1)!),
      () => now,
    );
  step(0.1, "shoot", 0);
  now = aimed([0, 1, 0], [0, 1, 0]);
  step(0.1, "shoot", 0.1);
  expect(plays.map((p) => p.pose.pos)).toEqual([now.pos, now.pos]);
  expect(plays.map((p) => p.pose.rot)).toEqual([first.rot, now.rot]);
  // He goes on with the next move: the ray still burns at his hand.
  now = aimed([0, 2, 0], [0, 1, 0]);
  step(0.1, "run", 0);
  expect(plays.map((p) => p.pose.pos[1])).toEqual([2, 1]);
});
test("a shot that gathers turns with its gun until it fires", () => {
  let now = aimed([0, 0, 0], [0, 1, 0]);
  const plays: Play[] = [],
    step = shows(
      { shoot: { loop: false, events: [{ do: "fx", play: "lance", at: 0, gather: 0.25, from: "nozzle" }] } },
      (_, pose) => (plays.push({ pose, stop: () => {} }), plays.at(-1)!),
      () => now,
    ),
    rot = (way: readonly [number, number, number], t: number) => {
      now = aimed([0, 0, 0], way);
      step(0.1, "shoot", t);
      return plays[0]!.pose.rot;
    };
  rot([0, 1, 0], 0);
  expect(rot([0, 0.5, 1], 0.1)).toEqual(now.rot);
  rot([0, 0.2, 1], 0.2);
  const fired = rot([0, 0, 1], 0.3);
  rot([0, 0, 1], 0.4);
  expect(rot([0, 1, 1], 0.5)).toEqual(fired);
});
test("the ray, the shot and the kick of the gun are one moment, in each design", () => {
  for (const mech of Object.values(lib.mechs)) {
    const a = assemble(mech, {}, lib),
      bundle = bundleOf(a);
    if (!bundle) continue;
    for (const [clip, c] of Object.entries(clipsOf(a)))
      for (const from of new Set(c.shots?.map((s) => s.from))) {
        const times = c.shots!.filter((s) => s.from === from).map((s) => s.at),
          who = `${mech.name} ${clip} ${from}`;
        for (const play of new Set(bundle.cues.map((q) => q.play))) {
          const cues = bundle.cues.filter((q) => q.play === play && q.on === "shot" && q.clip === clip && q.from === from),
            gather = gatherOf(bundle.effects.find((e) => e.name === play)!);
          if (!cues.length) continue;
          expect(
            cues.map((q) => +(q.at! + gather).toFixed(3)),
            who,
          ).toEqual(times.map((t) => +t.toFixed(3)));
          if (c.group !== "ship" && c.group !== "tank") continue;
          // The gun of a form holds still until its first shot.
          const bone = SLOTS[from.replace(/^muzzle_|_\d+$/g, "").replace(/_([LR])$/, ".$1") as SlotName].bone,
            place = (t: number) => new THREE.Vector3().setFromMatrixPosition(worldMatrices(c.sample(t))[bone]);
          const first = c.shots![0]!.at;
          for (const t of [0, first / 2]) expect(place(t).distanceTo(place(first - 1 / FPS)), who).toBeLessThan(1);
        }
      }
  }
  const { cues } = bundleOf(assemble(lib.mechs.ironhex!, {}, lib))!,
    lance = cues.find((c) => c.clip === "ship-fire" && c.on === "shot")!;
  expect([lance.at, lance.gather]).toEqual([0, 0.24]);
});
test("who fires shows it at once, and only then the gun kicks, in each design and each refit", async () => {
  const refits = await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n))),
    all = [
      ...Object.values(lib.mechs).map((m) => [m.name, assemble(m, {}, lib)] as const),
      ...refits.map((l) => [l.name, assemble(lib.mechs[l.base]!, l, lib)] as const),
    ],
    first = new Map<string, number>(),
    /** How many things are in the picture one frame after the birth. */
    seen = (e: Effect) => {
      if (!first.has(e.name)) {
        const p = new Player(1);
        p.play(e, { pos: [0, 1, 0], rot: [0, 0, 0, 1] });
        p.step(gatherOf(e) + 1 / FPS);
        first.set(e.name, p.batches.reduce((n, b) => n + (b.layer.draw.as === "light" ? 0 : p.instances(b).count), 0)); // prettier-ignore
      }
      return first.get(e.name)!;
    },
    faults: string[] = [];
  let shots = 0;
  for (const [name, a] of all) {
    const { cues = [], effects = [] } = bundleOf(a) ?? {};
    for (const [clip, c] of Object.entries(clipsOf(a)))
      for (const { at, from } of c.shots ?? []) {
        shots++;
        const own = cues.filter((q) => q.on === "shot" && q.clip === clip && q.from === from && Math.abs(q.at! + (q.gather ?? 0) - at) < 0.002);
        if (!own.some((q) => seen(effects.find((e) => e.name === q.play)!)))
          faults.push(`${name} ${clip}: ${from} kicks at ${at} s, and nothing comes out`);
        const bone = SLOTS[from.replace(/^muzzle_|_\d+$/g, "").replace(/_([LR])$/, ".$1") as SlotName].bone,
          turned = (t: number) => new THREE.Quaternion().setFromRotationMatrix(worldMatrices(c.sample(Math.min(t, c.time)))[bone]),
          frames = [0, 1, 2, 3].map((n) => THREE.MathUtils.radToDeg(turned(at + n / FPS).angleTo(turned(at + (n + 1) / FPS))));
        if (frames[0]! > 3) faults.push(`${name} ${clip}: ${from} kicks in the frame of its shot`);
        if (Math.max(...frames) > 16)
          faults.push(`${name} ${clip}: ${from} jumps ${Math.round(Math.max(...frames))} degrees in one frame after its shot`);
      }
  }
  expect(faults).toEqual([]);
  expect(shots).toBeGreaterThan(100);
});
test("what gathers and is gone before the shot is named", () => {
  const said = (long: number) => {
    const gather = lib.effects!["hex-gather"]!,
      layers = gather.layers.map((l) => ({ ...l, life: Math.min(long, 0.2), spawn: { ...l.spawn, ...(l.spawn.rate && { long: long - 0.2 }) } })),
      a = assemble(lib.mechs.ironhex!, {}, { ...lib, effects: { ...lib.effects, "hex-gather": { ...gather, duration: long, layers } } });
    return gaps(a, bundleOf(a)!).join();
  };
  expect(said(0.3)).toMatch(/hex-gather is over at 0\.\d+ s in "palm-both", and that hits at 0.7 s/);
  expect(said(0.7)).toBe("");
});
test("an effect that comes after the kick is named", () => {
  const recipe = lib.effects!["hex-lance"]!,
    late = { ...recipe, name: "late", layers: recipe.layers.map((l) => ({ ...l, extra: undefined })).filter((l) => l.name !== "charge") } as Recipe,
    slow = {
      ...recipe,
      name: "slow",
      layers: recipe.layers.map((l) => (l.name === "beam" ? { ...l, spawn: { ...l.spawn, at: 0.5 } } : l)),
    } as Recipe,
    says = (play: string) =>
      cueFaults([{ play, on: "shot" }], { hold: "gun", fits: ["hand"], muzzles: [[0, 0, 0]], palette: {} }, { ...lib.effects, late, slow }).join();
  expect(says("late")).toMatch(/comes 0.24 s after the shot/);
  expect(says("slow")).toMatch(/waits 0.5 s, and "(shoot|burst)" fires at 0.26/);
  expect(says("hex-lance")).toBe("");
});
test("the plan: no step for nothing, one pass for neighbours, the depth only if somebody reads it", () => {
  const all = Object.keys(STEPS) as Step[],
    said = (used: Step[], q: Quality) =>
      plan(used, q).map(
        (p) => `${p.steps.join("+")} ${p.clear ? "clear" : ""}${p.depth === "none" ? "" : ` ${p.depth}`}${p.keepDepth ? " keep" : ""}`,
      );
  expect(said(all, QUALITY.medium)).toEqual([
    "simulate+sort ",
    "shadow clear write keep",
    "opaque+decal+sky clear write keep",
    "half clear read",
    "transparent  read keep",
    "bend clear read",
    "bloom clear",
    "final+ui clear",
  ]);
  expect(said(all, QUALITY.low)).toEqual(["simulate ", "shadow clear write keep", "opaque+decal+sky+transparent clear write", "final+ui clear"]);
  expect(said(["final", "opaque"], QUALITY.high)).toEqual(["opaque clear write", "final clear"]);
  // What a phone copies for each pixel. To read the depth costs a pass; after that, smoke at half size is almost free.
  const used: Step[] = ["simulate", "sort", "opaque", "half", "transparent", "bloom", "final"],
    copied = (q: Partial<Quality>) => traffic(plan(used, { ...QUALITY.high, ...q }));
  expect([copied({ soft: false, bloom: false }), copied({ bloom: false }), copied({ bloom: false, half: true })]).toEqual([12, 36, 38]);
});
const lens: Camera = { matrix: new Float32Array(16), eye: [0, 1, 5], right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1], near: 0.1, far: 50, sun: [0, 1, 0] }; // prettier-ignore
test("a game can change what the frame suggests, and nothing else changes", async () => {
  const chip = await WasmPlayer.create(wasm, toBin(bundle())),
    player = new Player();
  for (const e of effects) for (const p of [player, chip]) p.play(e, moving(0), 1).pose = moving(0);
  for (const p of [player, chip]) p.step(0.05);
  // Both cores say what each draw is: effect, layer, look.
  const said = (p: Player | WasmPlayer) =>
    new Queue(p).frame(lens).flatMap((c) => (c.op === "draw" ? `${c.of!.effect} ${c.of!.layer} ${c.of!.look}` : []));
  expect(said(chip).toSorted()).toEqual(said(player).toSorted());
  expect(said(player).some((s) => s.startsWith("ink ") && s.endsWith(" smoke"))).toBe(true);

  const plain = new Queue(player).frame(lens, QUALITY.medium),
    smoke = (c: { stage: string }) => c.stage === "half",
    mine = cook(new Queue(player), (c) => (smoke(c) ? { ...c, pipeline: "mine" } : c)).frame(lens, QUALITY.medium),
    none = cook(new Queue(player), (c) => (smoke(c) ? null : c)).frame(lens, QUALITY.medium);
  expect(plain.filter(smoke).length).toBeGreaterThan(1);
  expect(mine).toEqual(plain.map((c) => (smoke(c) ? { ...c, pipeline: "mine" } : c)));
  expect(none).toEqual(plain.filter((c) => !smoke(c) && c.pipeline !== "combine")); // no smoke, so nothing to lay over
});
test("a lower quality leaves work out, and what stays is the same", () => {
  const frame = (q: Quality) => {
      const p = new Player(2),
        queue = new Queue(p);
      p.share = q.share;
      for (const [i, e] of effects.entries()) p.play(e, moving(0), i);
      const first = queue.frame(lens, q);
      for (let i = 0; i < 12; i++) p.step(1 / 60);
      const seeds = p.batches.map((b) => {
        const bits = new Uint32Array(b.records.buffer);
        return new Set(Array.from({ length: b.head - b.tail }, (_, k) => bits[((b.tail + k) % b.room) * RECORD + 11]!));
      });
      return { first, then: queue.frame(lens, q), seeds };
    },
    [high, medium, low] = [frame(QUALITY.high), frame(QUALITY.medium), frame(QUALITY.low)];
  for (const { first, then } of [high, medium, low]) {
    const at = then.map((c) => STAGES.indexOf(c.stage));
    expect(at).toEqual(at.toSorted((a, b) => a - b)); // the list is in the order of the stages
    const made = new Set([...first, ...then].filter((c) => c.op === "buffer").map((c) => `${c.buffer}${c.batch}`));
    for (const c of then) if (c.op === "write") expect(made.has(`${c.buffer}${c.batch}`)).toBe(true);
  }
  expect(high.then.filter((c) => c.stage === "half")).toEqual([]);
  expect(medium.then.filter((c) => c.pipeline === "combine")).toHaveLength(1);
  expect(low.then.filter((c) => c.stage === "sort")).toEqual([]);
  expect([high, low].map((f) => f.first.filter((c) => c.op === "light").length)).toEqual([expect.any(Number), 1]);
  expect(high.first.filter((c) => c.op === "light").length).toBeGreaterThan(1);
  let less = 0;
  low.seeds.forEach((s, i) => {
    for (const seed of s) expect(high.seeds[i]!.has(seed)).toBe(true);
    expect(s.size > 0).toBe(high.seeds[i]!.size > 0); // no layer is gone
    less += high.seeds[i]!.size - s.size;
  });
  expect(less).toBeGreaterThan(50);
});

test("where a ray meets somebody is on his skin, from all sides and heights", () => {
  for (const tall of [undefined, 0.3, 1]) {
    const foe = { pos: [0, 1, 0] as [number, number, number], radius: 0.4, tall },
      half = Math.max(0, (tall ?? 0) - 0.4),
      out = (p: number[]) => Math.hypot(p[0]!, Math.max(0, Math.abs(p[1]! - 1) - half), p[2]!) - 0.4;
    for (let i = 0; i < 400; i++) {
      const [turn, rise] = [i * 2.4, Math.sin(i * 1.7)], // all round, up and down
        from = [3 * Math.cos(turn) * Math.cos(rise), 1 + 3 * Math.sin(rise), 3 * Math.sin(turn) * Math.cos(rise)],
        aim = [Math.sin(i) * 0.5, 1 + Math.sin(i * 3.1) * 1.3, Math.cos(i * 1.3) * 0.5].map((v, k) => v - from[k]!),
        way = aim.map((v) => v / Math.hypot(...aim)) as [number, number, number],
        at = (t: number) => from.map((v, k) => v + way[k]! * t),
        walk = Array.from({ length: 600 }, (_, n) => n / 100).find((t) => out(at(t)) < 0),
        t = meets(from, way, foe);
      if (t < Infinity) expect(Math.abs(out(at(t)))).toBeLessThan(1e-6);
      // Small steps along the ray say the same. A ray that only brushes him may slip between two steps.
      if (walk !== undefined) expect(Math.abs(t - walk)).toBeLessThan(0.011);
    }
  }
});
