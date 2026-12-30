// Armour that swings: late, not too far, and still at the end.
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Assembly, assemble } from "../src/build.ts";
import { LOOSE, type Looseness, plateOf, swinging } from "../src/loose.ts";
import { type Clip, clipsOf, sample } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { BONES } from "../src/skeleton.ts";
import type { Bone, Mech } from "../src/types.ts";
import { validate } from "../src/validate.ts";
import heir from "../loadouts/giants-heir.ts";
import { library } from "./lib.ts";

const lib = await library(),
  made: Record<string, Assembly> = {},
  robot = (name: string) => (made[name] ??= assemble(lib.mechs[name]!, {}, lib)),
  degrees = (rad: number) => (rad * 180) / Math.PI,
  every = (share: number): Looseness => Object.fromEntries(BONES.map((b) => [b.name, share]));
/** How far each plate is turned away from where the pose puts it, frame by frame. */
const swings = (a: Assembly, clip: string, loose = a.loose, rate = FPS) => {
  const [c, still] = [loose, every(0)].map((l) => clipsOf({ ...a, loose: l })[clip]!) as [Clip, Clip],
    out: Partial<Record<Bone, number[]>> = {};
  for (let i = 0; i <= Math.round(c.time * rate); i++) {
    const [p, q] = [sample(c, i / rate).q, sample(still, i / rate).q];
    for (const bone of Object.keys(p) as Bone[]) (out[bone] ??= []).push(degrees(p[bone].angleTo(q[bone])));
  }
  return out;
};

test("plates swing, never farther than their hinge lets them, and nothing else moves", () => {
  for (const name of ["rampart", "tako", "mantle"])
    for (const clip of ["run", "jump", "hit"]) {
      const all = swings(robot(name), clip, every(1));
      expect(Math.max(...all["skirtF.L"]!, ...all.skirtB!), `${name}, ${clip}`).toBeGreaterThan(3);
      for (const [bone, turns] of Object.entries(all) as [Bone, number[]][])
        expect(Math.max(...turns), `${name}, ${clip}, ${bone}`).toBeLessThanOrEqual((LOOSE[plateOf(bone)]?.open ?? 0) + 0.01);
    }
});
test("a move that repeats has no seam, and any other starts and ends with the plates at rest", () => {
  const a = robot("rampart");
  for (const [name, c] of Object.entries(clipsOf(a)))
    if (c.loop)
      for (const [bone, q] of Object.entries(sample(c, 0).q))
        expect(degrees(q.angleTo(sample(c, c.time).q[bone as Bone])), `${name}, ${bone}`).toBeLessThan(0.5);
    else if (c.group !== "ship")
      for (const [bone, turns] of Object.entries(swings(a, name))) expect(Math.max(turns[0]!, turns.at(-1)!), `${name}, ${bone}`).toBeLessThan(4);
});
test("a design says how loose its plates hang, and 0 is bolted on", () => {
  const most = (share: number) => Math.max(...swings(robot("rampart"), "slash", { "shoulder.L": share })["shoulder.L"]!);
  expect(most(0)).toBeLessThan(0.01);
  expect(most(0.5)).toBeLessThan(most(1) * 0.7);
  expect(most(1)).toBeGreaterThan(5);
  expect(assemble({ ...lib.mechs.rampart!, loose: { shoulder: 0 } }, {}, lib).loose).toEqual({ "shoulder.L": 0, "shoulder.R": 0 });
});
const stand = sample(clipsOf(robot("rampart")).idle!, 0);
/** One plate on a robot that is only pushed around: `way(t)` is how far his hips have gone. */
const pushed = (bone: Bone, middle: Vector3, time: number, way: (t: number) => Vector3) => {
  const hips = stand.at.hips ?? new Vector3(),
    lump = { bone, mass: 1, middle, spread: new Vector3(1, 1, 1) },
    move = { time, sample: (t: number) => ({ ...stand, q: { ...stand.q }, at: { ...stand.at, hips: hips.clone().add(way(t)) } }) },
    loose = swinging(move, () => [lump]);
  /** Where the middle of the plate has swung to, from where it hangs. */
  return (t: number) =>
    middle
      .clone()
      .applyQuaternion(stand.q[bone].clone().invert().multiply(loose.sample(t).q[bone]))
      .sub(middle);
};
test("a long plate swings slower than a short one", () => {
  /** He stops, and the plate goes on. When it is back in its place. */
  const home = (long: number) => {
    const swung = pushed("skirtB", new Vector3(0, -long / 2, 0), 1, (t) => new Vector3(0, 0, 20 * Math.min(t, 0.1)));
    for (let t = 0.15; t < 1; t += 1 / 240) if (swung(t).z <= 0) return t;
    return 1;
  };
  expect(home(24)).toBeGreaterThan(home(6) * 1.2);
});
test("a plate that swings into something is reported, and the advice about looseness is true", () => {
  const lantern = { ...lib.mechs.lantern!, loose: {} },
    lines = (m: Mech) => validate(m, { library: lib }).warnings.filter((w) => w.includes("loose:")),
    [line] = lines(lantern);
  expect(line).toContain("Set loose: { wing:");
  expect(lines({ ...lantern, loose: { wing: +/wing: ([\d.]+)/.exec(line!)![1]! } })).toEqual([]);
}, 20_000);

test("a plate stays behind: he goes forward and the rear skirt swings back, he drops and the shoulders lift, the same left and right", () => {
  const faster = (x: number, y: number, z: number) => (t: number) => new Vector3(x, y, z).multiplyScalar(400 * t * t),
    after = (bone: Bone, middle: Vector3, way: (t: number) => Vector3) => pushed(bone, middle, 0.3, way)(0.15);
  expect(after("skirtB", new Vector3(0, -10, -2), faster(0, 0, 1)).z).toBeLessThan(-0.5);
  const [l, r] = (["L", "R"] as const).map((side) => after(`shoulder.${side}`, new Vector3(side === "L" ? 10 : -10, 0, 0), faster(0, -1, 0)));
  expect(l!.y).toBeGreaterThan(0.2);
  expect(r!.y).toBeCloseTo(l!.y, 2);
});
test("a plate that carries a gun is bolted on, and a wrong `loose` is an error that says what is allowed", () => {
  expect(assemble(lib.mechs.kestrel!, heir, lib).loose).toMatchObject({ "shoulder.L": 0, "shoulder.R": 0 });
  const said = (loose: object) => validate({ ...lib.mechs.rampart!, loose } as Mech, { library: lib }).errors.join();
  expect(said({ tail: 1 })).toContain("tail");
  expect(said({ wing: 3 })).toContain("wing");
});
