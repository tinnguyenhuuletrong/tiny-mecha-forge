// Armour that swings: late, not too far, and still at the end.
import { expect, test } from "bun:test";
import { type Assembly, assemble } from "../src/build.ts";
import { LOOSE, type Looseness, plateOf } from "../src/loose.ts";
import { type Clip, clipsOf, sample } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { BONES } from "../src/skeleton.ts";
import type { Bone, Mech } from "../src/types.ts";
import { validate } from "../src/validate.ts";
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
test("a long plate swings slower than a short one", () => {
  const plate = (long: number): Mech => ({
      ...lib.mechs.rampart!,
      parts: [
        ...lib.mechs.rampart!.parts.filter((p) => p.bone !== "skirtB"),
        { name: "plate", bone: "skirtB", shape: "box", chamfer: 0, size: [18, long, 2], pos: [0, -long / 2, 0], color: "frame" },
      ],
    }),
    /** How long it takes until the plate is back in its place after the first swing. */
    home = (long: number) => {
      const turns = swings(assemble(plate(long), {}, lib), "hit", {}, 120).skirtB!,
        far = turns.indexOf(Math.max(...turns));
      return turns.findIndex((t, i) => i > far && t < turns[i + 1]!);
    };
  expect(home(24)).toBeGreaterThan(home(6));
});
test("a plate that swings into something is reported, and the advice about looseness is true", () => {
  const lantern = { ...lib.mechs.lantern!, loose: {} },
    lines = (m: Mech) => validate(m, { library: lib }).warnings.filter((w) => w.includes("loose:")),
    [line] = lines(lantern);
  expect(line).toContain("Set loose: { wing:");
  expect(lines({ ...lantern, loose: { wing: +/wing: ([\d.]+)/.exec(line!)![1]! } })).toEqual([]);
}, 20_000);
