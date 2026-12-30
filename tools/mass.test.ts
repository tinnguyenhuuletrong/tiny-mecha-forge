// What mass does to the moves of a form: the change, and the kick of a gun.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Matrix4 } from "three";
import { type Assembly, assemble } from "../src/build.ts";
import { GRAVITY, type Lump, lumpsOf, massOf, middleOf } from "../src/mass.ts";
import { clipsOf, sample } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { recoilOf } from "../src/recoil.ts";
import type { FormName, Solid } from "../src/types.ts";
import { library } from "./lib.ts";

setDefaultTimeout(60_000);
const lib = await library(),
  robot = (n: string) => assemble(lib.mechs[n]!, {}, lib),
  heavier = (a: Assembly, times: number): Assembly => ({ ...a, body: (form) => a.body(form).map((l) => ({ ...l, mass: l.mass * times })) }),
  changes: [string, FormName][] = [["mantle", "ship"], ["tako", "tank"], ["giao-thua", "tank"]]; // prettier-ignore

test("a box weighs its volume, and a gun is steel", () => {
  const box = { name: "b", shape: "box", color: "main", size: [10, 20, 30], chamfer: 0 } as Solid,
    at = new Matrix4().makeTranslation(1, 2, 3),
    [hips, gun] = lumpsOf([{ part: box, matrix: at, bone: "hips" }, { part: box, matrix: at, bone: "tank-gun" }, { part: box, matrix: at, bone: "ship-gun" }], "tank") as [Lump, Lump]; // prettier-ignore
  expect(hips.mass).toBeCloseTo(6);
  expect(gun.mass).toBeCloseTo(15);
  hips.middle.toArray().forEach((x, i) => expect(x).toBeCloseTo(i + 1));
  hips.spread.toArray().forEach((x, i) => expect(x).toBeCloseTo([100, 400, 900][i]! / 12)); // the rule for a box
});
test("in the air only gravity pulls on him, on the way to a tank and on the way back", () => {
  for (const [n, form] of changes)
    for (const name of [`to-${form}`, `from-${form}`]) {
      const a = robot(n),
        c = clipsOf(a)[name]!,
        [leap, land] = c.fold!,
        high = (t: number) => middleOf(a.body(form), sample(c, t)).y,
        // The engines of a ship take over at the top.
        end = name === "to-ship" ? leap + (land - leap) * 0.4 : land,
        h = 0.05;
      for (let t = leap + h; t < end - h; t += 0.05)
        expect((high(t - h) - 2 * high(t) + high(t + h)) / h ** 2 / -GRAVITY, `${n}, ${name} at ${t.toFixed(2)}`).toBeCloseTo(1, 1);
    }
});
test("the body never jumps from one frame to the next in a change", () => {
  for (const [n, form] of changes)
    for (const name of [`to-${form}`, `from-${form}`]) {
      const a = robot(n),
        c = clipsOf(a)[name]!,
        high = Array.from({ length: Math.round(c.time * FPS) + 1 }, (_, i) => middleOf(a.body(form), sample(c, i / FPS)).y);
      for (const [i, y] of high.entries()) if (i) expect(Math.abs(y - high[i - 1]!), `${n}, ${name}, frame ${i}`).toBeLessThan(11);
    }
});
test("a heavy robot gathers longer, a heavy part turns longer, and both end on a frame", () => {
  const a = robot("mantle"),
    time = (x: Assembly) => clipsOf(x)["to-ship"]!;
  const [light, heavy] = [time(a), time(heavier(a, 2))];
  expect(heavy.fold![0]).toBeGreaterThan(light.fold![0]);
  expect(heavy.fold![1] - heavy.fold![0]).toBeGreaterThan(light.fold![1] - light.fold![0]);
  for (const t of [light.time, ...light.fold!, heavy.time]) expect(t * FPS).toBeCloseTo(Math.round(t * FPS));
});
test("a heavy gun kicks harder, the hull comes after the barrel, and all is still at the end", () => {
  const a = robot("giao-thua"),
    kick = (gun: number, name: "ship" | "tank") => {
      const slot = `${name}-gun` as const,
        body = a.body(name).map((l) => (l.bone === slot ? { ...l, mass: l.mass * gun } : l));
      return recoilOf(name, a.modes![name]!, a.holds, body, { [slot]: [0.1] }, 1.5);
    };
  for (const form of ["ship", "tank"] as const) {
    const most = (gun: number) => Math.max(...Array.from({ length: 45 }, (_, i) => Math.abs(kick(gun, form)(i / FPS).pitch!)));
    expect(most(1), form).toBeGreaterThan(most(0.4) * 1.3);
    expect(kick(1, form)(0.1 + 1 / FPS).kick![`${form}-gun`]).toBeGreaterThan(4);
    expect(Math.abs(kick(1, form)(0.1 + 1 / FPS).pitch!), form).toBeLessThan(2);
    const { kick: barrel, pitch, push, bank, yaw } = kick(1, form)(1.5);
    for (const x of [pitch, push, bank, yaw, barrel![`${form}-gun`]]) expect(Math.abs(x!)).toBeLessThan(1e-6);
  }
});
test("every robot that changes has a mass that makes sense", () => {
  for (const [n, m] of Object.entries(lib.mechs))
    for (const form of Object.keys(assemble(m, {}, lib).modes ?? {}) as FormName[]) {
      expect(massOf(robot(n).body(form)), n).toBeGreaterThan(80);
      expect(massOf(robot(n).body(form)), n).toBeLessThan(300);
    }
});
