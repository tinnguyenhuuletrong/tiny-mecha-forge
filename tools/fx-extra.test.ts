// The experiments of fx/extra: they work, and an engine without them does not notice.
import { expect, test } from "bun:test";
import { toBin } from "../fx/bin.ts";
import { INSTANCE, Player, type Pose, RECORD } from "../fx/core.ts";
import { openPage } from "../fx/demo/page.ts";
import { extra, lines } from "../fx/extra/core.ts";
import { type Skin, type Skinned, scatter, tall } from "../fx/extra/skin.ts";
import { type Effect, check } from "../fx/format.ts";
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
  /** One layer, played for a while: the numbers of each that lives, and of its birth. */
  play = (layer: object, seconds: number, skin: Skin | undefined, e: object = {}) => {
    const effect = { fx: 1, name: "t", duration: 1, layers: [{ name: "a", spawn: { count: 60 }, life: 1, size: 0.1, draw: { as: "sprite", look: "disc" }, ...layer }], ...e } as Effect; // prettier-ignore
    expect(check(effect)).toEqual([]);
    const p = new Player(2, extra),
      pose: Skinned = { ...at, skin };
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
test("a wrong recipe gets a line that says what to write", () => {
  const say = (layer: object, e: object = {}) =>
    check({ fx: 1, name: "t", duration: 1, layers: [{ name: "a", spawn: { count: 1 }, life: 1, size: 1, draw: { as: "sprite", look: "disc" }, ...layer }], ...e }).join("\n"); // prettier-ignore
  expect(say({ extra: { from: "body" } })).toMatch(/use skin, sweep/);
  expect(say({ extra: { from: "sweep" } })).toMatch(/the effect has none/);
  expect(say({ extra: { paint: true } })).toMatch(/must be born there/);
  expect(say({ extra: { from: "skin", draw: { as: "bolt", long: 1 } } })).toMatch(/draw: { as: "trail" }/);
  expect(say({ extra: { draw: { as: "bend", push: 1 } } })).toMatch(/look "ring"/);
  expect(say({ extra: { from: "skin" }, space: "local" })).toMatch(/leave out "space"/);
  const parent = { name: "p", spawn: { count: 1 }, life: 1, size: 1, draw: { as: "sprite", look: "disc" } },
    child = { ...parent, name: "c", spawn: { count: 1, onDeathOf: "p" }, extra: { from: "skin" } };
  expect(say({}, { layers: [parent, child] })).toMatch(/remove one of the two/);
  const { layers, ...rest } = lib.effects!.nova!;
  expect(validateEffect({ ...rest, layers: layers.filter((l) => l.extra?.only) }).errors.join()).toMatch(/shows nothing at all/);
});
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
