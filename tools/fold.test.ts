// The folds, robot to ship and back. The slowest tests, so they have a file of their own: `bun test --parallel` runs it next to the others.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Vector3 } from "three";
import { assemble, expand } from "../src/build.ts";
import { clipsOf, modeAt, sample } from "../src/modes.ts";
import { BONES } from "../src/skeleton.ts";
import type { Mech, Vec3 } from "../src/types.ts";
import { LIMITS, stowing, validate, worldMatrices } from "../src/validate.ts";
import { library, names } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
const mech = (n: string): Mech => lib.mechs[n]!;

test("a transform starts and ends exactly on the clips either side of it", () => {
  const ship = mech("mantle").modes!.ship!,
    clips = clipsOf(mech("mantle")),
    near = (a: ReturnType<typeof modeAt>, b: ReturnType<typeof modeAt>) => {
      for (const x of BONES) expect(a.q[x.name].angleTo(b.q[x.name]), x.name).toBeLessThan(0.01);
    };
  near(sample(clips["to-ship"]!, clips["to-ship"]!.time), modeAt(ship, 1));
  near(sample(clips["from-ship"]!, 0), modeAt(ship, 1));
  near(sample(clips["ship-roll"]!, 0), modeAt(ship, 1));
  near(sample(clips["from-ship"]!, clips["from-ship"]!.time), sample(clips["to-ship"]!, 0));
});

test("weapons are put away before anything folds: across the chest, then along the keel", () => {
  const bp = mech("mantle"),
    hands = Object.values(lib.modules).filter((m) => m.fits.includes("hand"));
  expect(hands.length).toBeGreaterThan(5);
  for (const m of hands) {
    const loadout = { slots: { "hand.R": m.name } },
      a = assemble(bp, loadout, lib),
      c = clipsOf(bp, a.holds)["to-ship"]!,
      on = (t: number) => {
        const w = worldMatrices(sample(c, t));
        return w.chest.clone().invert().multiply(w["grip.R"]);
      },
      far = (t: number) => new Vector3(0, m.hold === "gun" ? -1 : 0, m.hold === "gun" ? 0 : 1).transformDirection(on(t)); // where the far end points
    expect(c.stowed, m.name).toBeGreaterThan(0);
    const still = sample(c, c.stowed!),
      legs = sample(c, c.stowed! * 0.8);
    expect(still.q["foot.L"].angleTo(legs.q["foot.L"])).toBeLessThan(0.35); // still standing
    expect(Math.abs(far(c.stowed!).x), `${m.name} lies across`).toBeGreaterThan(0.99);
    expect(far(c.time).y, `${m.name} lies along`).toBeGreaterThan(0.99);
    for (let t = 1 / 60; t < c.time; t += 1 / 60) {
      const step = new Vector3().setFromMatrixPosition(on(t)).distanceTo(new Vector3().setFromMatrixPosition(on(t - 1 / 60)));
      expect(step, `${m.name} jumps at ${t}`).toBeLessThan(5);
    }
    if (m.hold === "blade" && m.parts.some((p) => p.tuck)) expect(still.size!["tip.R"]!.z).toBeLessThan(0.05);
    if (m.hold === "gun") {
      const w = worldMatrices(sample(c, c.time));
      expect(new Vector3(0, -1, 0).transformDirection(w["grip.R"]).z, `${m.name} points ahead`).toBeGreaterThan(0.99);
    }
    const said = validate(bp, { motion: false, library: lib, loadout });
    expect(said.errors).toEqual([]);
    expect(said.warnings).toEqual([]);
  }
});

test.each(names("mechs").filter((n) => mech(n).modes))("no weapon goes through the head or drifts off while %s stows it", (n) => {
  const bp = mech(n),
    hands = Object.values(lib.modules).filter((m) => m.fits.includes("hand")),
    body = expand(assemble(bp, {}, lib)).filter((s) => !s.gear);
  for (const m of hands) {
    const a = assemble(bp, { slots: { "hand.R": m.name } }, lib);
    for (const { deep, gap, k, into } of stowing(bp, [...body, ...expand(a).filter((s) => s.gear)], a.holds)) {
      expect(deep, `${bp.name} with ${m.name}: into "${into?.id}" at ${k.toFixed(2)}`).toBeLessThan(LIMITS.clip);
      expect(gap, `${bp.name} with ${m.name}: adrift`).toBe(0);
    }
  }
});

test("a weapon that is stowed through the face is caught", () => {
  const bp = mech("aerogram"),
    a = assemble(bp, { slots: { "hand.R": "stoop-scythe" } }, lib),
    dock = a.holds["hand.R"]!.docks!.ship!;
  dock.lock = [dock.lock[0], 22, 0]; // in front of the eyes, and as near as under the chin
  dock.rail = dock.rail.map(() => 8);
  expect(stowing(bp, expand(a), a.holds)[0]!.deep).toBeGreaterThan(LIMITS.clip);
  dock.lock = [dock.lock[0], 4, 0];
  dock.rail = dock.rail.map(() => 45);
  expect(stowing(bp, expand(a), a.holds)[0]!.gap).toBeGreaterThan(LIMITS.adrift);
});

test("a part that swings through another on the way is reported", () => {
  const bp = JSON.parse(JSON.stringify(mech("mantle")));
  bp.modes.ship.bones["wing.L"] = { pos: [5, 4, -6], rot: [0, 0, 76], when: [0.85, 1] };
  expect(validate(bp, { motion: false, library: lib }).warnings.join()).toMatch(/on the way .*wing/);
});

test("a part thrown clear of the mech on the way is reported, a hinged one is not", () => {
  const thrown = JSON.parse(JSON.stringify(mech("mantle")));
  thrown.modes.ship.bones["wing.L"].via = { pos: [70, 10, -60] };
  expect(validate(thrown, { motion: false, library: lib }).warnings.join()).toMatch(/wing.*hangs .*u from anything/);
  for (const n of ["mantle", "lantern"]) expect(validate(mech(n), { motion: false, library: lib }).warnings).toEqual([]);
});

test("a docked weapon must touch the ship, and the advice puts it there", () => {
  const m = structuredClone(mech("riposte")) as Mech;
  m.modes!.ship!.dock = [0, 26.8, 40];
  const hangs = () => validate(m, { library: lib }).warnings.find((w) => w.includes("from the hull"));
  m.modes!.ship!.dock = /Set dock: \[(.*?)\]/.exec(hangs()!)![1]!.split(",").map(Number) as unknown as Vec3;
  expect(hangs()).toBeUndefined();
});

test("the advice about a fold works when it is followed", () => {
  const m = structuredClone(mech("lantern")),
    head = m.modes!.ship!.bones!.head!;
  head.when = [0.6, 1];
  const line = validate(m, { library: lib }).warnings.find((w) => w.includes("tried"))!;
  head.when = JSON.parse(/Give "head" when: (\[.*?\])/.exec(line)![1]!);
  expect(validate(m, { library: lib }).warnings).toEqual([]);
});
