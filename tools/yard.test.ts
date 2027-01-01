// The yard of the arena: it breaks, it comes back, and nobody gets stuck in it.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Vector3 } from "three";
import { SPOTS, Yard } from "../viewer/yard.ts";

setDefaultTimeout(60_000); // slow machines need the time

/** The same yard each time. */
const yard = () => {
  let n = 7;
  return new Yard(() => (n = (n * 16807) % 2147483647) / 2147483647);
};
const run = (y: Yard, seconds: number, ...who: Parameters<Yard["step"]> extends [number, ...infer R] ? R : never) => {
  for (let t = 0; t < seconds; t += 1 / 60) y.step(1 / 60, ...who);
};
test("each spot is free, and from each one he finds a way to all others", () => {
  const y = yard();
  for (const a of SPOTS) {
    expect(y.free(a, a), `${a.x}, ${a.z}`).toBe(true);
    for (const b of SPOTS) {
      let at = a;
      const way = y.path(a, b);
      for (const p of way) {
        expect(y.free(at, p), `${a.x}, ${a.z} to ${b.x}, ${b.z}`).toBe(true);
        at = p;
      }
      expect(at.distanceTo(b)).toBeLessThan(1e-6);
    }
  }
});
test("wherever you click, he can get there and stop: also on a wall, and behind the edge", () => {
  const y = yard();
  for (let x = -7; x <= 7; x++)
    for (let z = -6; z <= 6; z++) {
      const end = y.path(SPOTS[0]!, new Vector3(x, 0, z)).at(-1)!;
      expect(y.free(end, end), `${x}, ${z} ends at ${end.x}, ${end.z}`).toBe(true);
    }
});
test("a wall is one box. What breaks opens it, lies there, and stands again later", () => {
  const y = yard(),
    was = JSON.stringify(y.solids),
    [west, east] = [new Vector3(-4.5, 0, -1.2), new Vector3(-1.5, 0, -1.2)];
  expect(y.solids.length).toBeLessThan(24); // as many as a layer of sparks knows
  expect(y.free(west, east)).toBe(false);
  expect(y.path(west, east).length).toBeGreaterThan(1);
  expect(y.smash(new Vector3(-2.8, 0, -1.2), 0.9, 1).filter((b) => b.stuff === "stone")).toEqual([]); // it holds one blow
  expect(y.smash(new Vector3(-2.8, 0, -1.2), 0.9, 1).length).toBeGreaterThan(2);
  expect(y.free(west, east)).toBe(true);
  run(y, 4);
  for (const c of y.blocks.filter((b) => b.down).flatMap((b) => b.chunks)) {
    expect(c.pos.y).toBeLessThan(0.3);
    expect(Math.abs(c.pos.x)).toBeLessThan(5.5);
    expect(Math.abs(c.pos.z)).toBeLessThan(3.6);
  }
  run(y, 12, [new Vector3(-2.8, 0, -1.2)]);
  expect(y.free(west, east)).toBe(true); // somebody stands there: it waits
  run(y, 1.5);
  expect(JSON.stringify(y.solids)).toBe(was);
  for (const c of y.chunks) expect(c.m.elements.every((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) < 1e-9)).toBe(true);
});
test("the edge never breaks", () => {
  const y = yard();
  y.smash(new Vector3(0, 0, 0), 99, 99);
  expect(y.solids).toEqual(y.edge);
  y.mend();
  expect(y.solids.length).toBeGreaterThan(10);
});
