// A creature that turns into any thing: the fold, its moves, and the eye that holds it against its mould.
import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature, inspectCreature, worldOf } from "../src/body.ts";
import { expand } from "../src/build.ts";
import type { FreeForm, Place } from "../src/free-form.ts";
import { gameClips } from "../src/facts.ts";
import { pointsOf } from "../src/measure.ts";
import { mouldOf } from "../src/mould.ts";
import { clipsOf } from "../src/moves.ts";
import type { Turned } from "../src/rig.ts";
import { load } from "./lib.ts";

const monster = await load<Creature>("creatures", "portmanteau"),
  body = BODIES.monster!,
  suitcase = monster.forms!.suitcase as FreeForm,
  /** The same monster with another form. */
  as = (change: Partial<FreeForm>, name = "suitcase"): Creature => ({ ...monster, forms: { [name]: { ...suitcase, ...change } } }),
  moved = (joint: string, change: Partial<Place>) =>
    as({ joints: { ...suitcase.joints, [joint]: { ...(suitcase.joints as Record<string, Place>)[joint]!, ...change } } }),
  said = (c: Creature) => {
    const { errors, warnings } = inspectCreature(c, body, { motion: false });
    return [...errors, ...warnings].join("\n");
  },
  hinted = (c: Creature) => (inspectCreature(c, body, { motion: false }).hints ?? []).join("\n"),
  a = assembleCreature(monster, body),
  clips = clipsOf(a),
  at = (clip: string, t: number) => worldOf(body, clips[clip]!.sample(t) as unknown as Turned),
  where = (clip: string, t: number, joint: string) => new Vector3().setFromMatrixPosition(at(clip, t)[joint]!),
  low = (clip: string, t: number) => {
    const m = at(clip, t);
    return expand(a)
      .filter((s) => !s.frame)
      .reduce((b, s) => b.union(new Box3().setFromPoints(pointsOf(s).pts.map((p) => p.clone().applyMatrix4(m[s.bone]!)))), new Box3()).min.y;
  };

test("each joint ends where the author said, counted from the floor, and the right side is the mirror of the left", () => {
  for (const [j, p] of Object.entries(suitcase.joints) as [string, Place][]) {
    const end = where("suitcase", 0, j);
    expect(end.distanceTo(new Vector3(...p.at)), j).toBeLessThan(0.01);
    if (j.endsWith(".L"))
      expect(where("suitcase", 0, j.replace(".L", ".R")).distanceTo(new Vector3(-p.at[0], p.at[1], p.at[2])), j).toBeLessThan(0.01);
  }
});
test("its four moves fit together: nothing jumps between them", () => {
  const near = (p: [string, number], q: [string, number]) => {
    for (const j of body.joints) expect(where(...p, j.name).distanceTo(where(...q, j.name)), `${p} ${q} ${j.name}`).toBeLessThan(0.3);
  };
  const end = (c: string): [string, number] => [c, clips[c]!.time];
  near(["idle", 0], ["to-suitcase", 0]);
  near(end("to-suitcase"), ["suitcase", 0]);
  near(end("suitcase"), ["suitcase", 0]);
  near(["suitcase", 0], ["suitcase-hop", 0]);
  near(end("suitcase-hop"), ["suitcase-hop", 0]);
  near(["suitcase", 0], ["from-suitcase", 0]);
  near(end("from-suitcase"), ["idle", 0]);
});
test("it stays on the floor all the way, though its legs move at another time than its body", () => {
  for (const c of ["to-suitcase", "from-suitcase"])
    for (let i = 0; i <= 12; i++) expect(Math.abs(low(c, (clips[c]!.time * i) / 12)), `${c} ${i}`).toBeLessThan(2);
});
test("a joint nobody speaks of stays where it is on its parent", () => {
  const { jaw: _, ...rest } = suitcase.joints as Record<string, Place>,
    c = clipsOf(assembleCreature(as({ joints: rest }), body)).suitcase!,
    m = worldOf(body, c.sample(0) as unknown as Turned),
    [head, jaw] = ["head", "jaw"].map((j) => new Vector3().setFromMatrixPosition(m[j]!)) as [Vector3, Vector3];
  expect(jaw.sub(head).distanceTo(new Vector3(...body.joints.find((j) => j.name === "jaw")!.local))).toBeLessThan(0.01);
});
test("the eye sees what is wrong, and says where and how far", () => {
  expect(said(monster)).toBe("");
  // A leg too far out, a hole where the arm should be, a tail that looks out, the whole thing in the air.
  expect(said(moved("thigh.L", { at: [30, 34.4, 0] }))).toMatch(/"thigh\w*" on thigh\.[LR] (sticks|stands \d+u) out of the mould/);
  expect(said(moved("upperArm.L", { at: [6, 30, 0] }))).toMatch(/seen from the front there is a (hole|pit \d+u deep) at x -?\d+/);
  expect(said(moved("tail1", { at: [0, 14, -12] }))).toMatch(
    /(the bare frame of tail1 shows|only \d+% of tail1 shows).* at the back.*Move tail1 (\d+u ahead|deeper)/,
  );
  const high = as({ joints: Object.fromEntries(Object.entries(suitcase.joints as Record<string, Place>).map(([j, p]) => [j, { ...p, at: [p.at[0], p.at[1] + 9, p.at[2]] as const }])) }); // prettier-ignore
  expect(said(high)).toMatch(/its lowest part.*Move it \d+\.\du down/);
}, 20_000); // five whole checks
test("another mould over the same parts is not this thing", () => {
  expect(said(as({ mould: [{ shape: "cyl", r: 20, h: 90, pos: [0, 45, 0] }] }))).toMatch(/does not look like its mould yet: front \d+%/);
});
test("a small tip outside the outline is no fault, but it is named", () => {
  expect(hinted(monster)).toBe("");
  const horned: Creature = {
    ...monster,
    parts: [
      ...monster.parts,
      { name: "horn", bone: "head", shape: "cyl", r: 2, r2: 0.4, h: 16, pos: [10, 19, 0], color: Object.keys(monster.palette)[0]! },
    ],
  };
  expect(said(horned)).toBe("");
  expect(hinted(horned)).toMatch(/"horn" on head stands \d+u out of the mould/);
});
test("a mould may say mirror, as a part does", () => {
  const [one, both] = [false, true].map((mirror) =>
    mouldOf({ ...suitcase, mould: [{ shape: "box", size: [32, 58, 31], pos: [16, 29, 0], mirror }] }),
  );
  expect([one!.length, both!.length]).toEqual([1, 2]);
  expect(both!.map((s) => new Vector3().setFromMatrixPosition(s.matrix).x)).toEqual([16, -16]);
});
test("a wrong word is told before anything is drawn", () => {
  expect(said(moved("head", { when: 0.9 }))).toMatch(/head starts at 0.9. "when" goes from 0 to 0.6/);
  expect(said(as({ joints: { wing: { at: [0, 0, 0] } } }))).toMatch(/this body has no joint "wing". It has: root, hips/);
  expect(said(as({ mould: [] }))).toMatch(/it has no mould. Draw the finished thing/);
  expect(said(as({}, "walk"))).toMatch(/this name is taken/);
  expect(said(as({}, "Hat Box"))).toMatch(/small letters/);
});
test("a game gets the four moves, and every move states every joint, so that it can go from one to the other", () => {
  const all = gameClips(a);
  expect(all.filter((c) => c.userData.form === "suitcase").map((c) => c.name)).toEqual(["to-suitcase", "suitcase", "suitcase-hop", "from-suitcase"]);
  const places = (n: string) => all.find((c) => c.name === n)!.tracks.filter((t) => t.name.endsWith(".position")).length;
  expect(places("walk")).toBe(body.joints.length);
  expect(places("suitcase")).toBe(body.joints.length);
});
