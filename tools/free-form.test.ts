// A creature that turns into any thing: the fold, its moves, and the eye that holds it against its mould.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Box3, SphereGeometry, Vector3 } from "three";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature, inspectCreature, worldOf } from "../src/body.ts";
import { expand } from "../src/build.ts";
import type { FreeForm, Place } from "../src/free-form.ts";
import { free } from "../src/forge.ts";
import { gameClips } from "../src/facts.ts";
import { pointsOf } from "../src/measure.ts";
import { mouldOf } from "../src/mould.ts";
import { clipsOf } from "../src/moves.ts";
import type { Turned } from "../src/rig.ts";
import { load } from "./lib.ts";

setDefaultTimeout(60_000); // slow machines need the time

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
    jaw = new Vector3().setFromMatrixPosition(m.jaw!).applyMatrix4(m.head!.clone().invert());
  expect(jaw.distanceTo(new Vector3(...body.joints.find((j) => j.name === "jaw")!.local))).toBeLessThan(0.01);
});
test("the eye sees what is wrong, and says where and how far", () => {
  expect(said(monster)).toBe("");
  // A leg too far out, a hole where the arm should be, a tail that looks out, the whole thing in the air.
  expect(said(moved("thigh.L", { at: [-32, 13.3, 3.6] }))).toMatch(/"thigh\w*" on thigh\.[LR] (sticks|stands \d+u) out of the mould/);
  expect(said(moved("upperArm.L", { at: [-6, 12, 0] }))).toMatch(/seen from the front there is a (hole|pit \d+u deep) at x -?\d+/);
  expect(said(moved("tail1", { at: [0, 13, -20] }))).toMatch(
    /(the bare frame of tail1 shows|only \d+% of tail1 shows).* at the .*move tail1 (\d+u \w+|deeper)/,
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
  expect(hinted(horned)).toMatch(/"horn" on head stands \d+u out of the outline/);
});
test("a mould may say mirror, as a part does", () => {
  const [one, both] = [false, true].map((mirror) =>
    mouldOf({ ...suitcase, mould: [{ shape: "box", size: [32, 58, 31], pos: [16, 29, 0], mirror }] }),
  );
  expect([one!.length, both!.length]).toEqual([1, 2]);
  expect(both!.map((s) => new Vector3().setFromMatrixPosition(s.matrix).x)).toEqual([16, -16]);
  expect(mouldOf({ ...suitcase, mould: [{ shape: "box", size: [9, 9, 9], copies: { n: 3, step: [20, 0, 0] } }] }).length).toBe(3);
});
test("the right side has its own faults, once it goes its own way", () => {
  const right = (change: Partial<Place>) => moved("claw.R", { at: [25, 12, 2], turn: [-90, 0, 180], when: 0, ...change });
  expect(said(right({}))).toBe("");
  expect(said(right({ at: [38, 12, 2] }))).toMatch(/of claw\.R shows/);
  expect(said(right({ via: [60, 0, 0] }))).toMatch(/claw\.R flies \d+u from everything else/);
});
test("a head that goes through the body on its way is told, though no move of its own does that", () => {
  expect(said(moved("head", { via: [0, -20, 0] }))).toMatch(/on the way .* on head/);
});
test("it rocks and hops on the floor, not in it", () => {
  for (const c of ["suitcase", "suitcase-hop"])
    for (let i = 0; i <= 16; i++) expect(low(c, (clips[c]!.time * i) / 16), `${c} ${i}`).toBeGreaterThan(low("suitcase", 0) - 0.05);
});
test("both sides may open by themselves", () => {
  const open = clipsOf(assembleCreature(as({ peek: { "claw.L": [0, 30, 0], "claw.R": [0, -10, 0] } }), body)).suitcase!,
    angle = (j: string) => {
      const [p, q] = [0, 2.35].map((t) => (open.sample(t) as unknown as Turned).q[j]!);
      return Math.round((p!.angleTo(q!) * 180) / Math.PI);
    };
  expect([angle("claw.L"), angle("claw.R")]).toEqual([30, 10]);
});
test("the way it says is the way that helps", () => {
  // Each of these is moved by hand in one direction. The message must say the way back.
  expect(said(moved("thigh.L", { at: [-34, 13.3, 3.6] }))).toMatch(/thigh\.L (sticks|stands \d+u) out/);
  const deep = (z: number) => {
    const { mould } = suitcase;
    return as({ mould: mould.map((m) => ({ ...m, pos: [m.pos![0], m.pos![1], m.pos![2] + z] as const })) });
  };
  expect(said(deep(-9))).toMatch(/seen from the front, .* stands \d+u out of the mould.*Bring it \d+u back/);
  expect(said(deep(9))).toMatch(/seen from the back, .* stands \d+u out of the mould.*Bring it \d+u ahead/);
  expect(said(deep(9))).toMatch(/seen from the front there is a pit \d+u deep.*Bring it \d+u ahead/);
});
test("a mould is a drawing of a thing, not of the creature", () => {
  const box = { shape: "box", size: [9, 9, 9], pos: [0, 5, 0] } as const;
  expect(said(as({ mould: Array(12).fill(box) }))).toMatch(/12 solids. Draw it with 5 or fewer/);
  expect(said(as({ mould: [{ shape: "free", mesh: free(new SphereGeometry(30, 60, 40)), pos: [0, 30, 0] }] as never }))).toMatch(/its mould/);
  expect(said(as({ mould: [{ shape: "box", size: [64, 58, 31] }] }))).toMatch(/begins 29\.0u under the floor. Lift it/);
  expect(said(as({ mould: [{ shape: "box", size: [3000, 58, 3000], pos: [0, 29, 0] }] }))).toMatch(/3000 x 58 x 3000u/);
  expect(said(as({ mould: [{ shape: "box", size: [64, -58, 31], pos: [0, 29, 0] }] }))).toMatch(/is empty or broken/);
});
test("a creature that does not fold is told so, though its mould is drawn round it", () => {
  expect(said(as({ joints: {} }))).toMatch(/its joints move only 0\.0u/);
});
test("a number that is no number never gets into a game", () => {
  expect(said(moved("chest", { at: [0, Number.NaN, 0] }))).toMatch(/chest needs "at": three numbers/);
  expect(said(moved("chest", { turn: [-6] as never }))).toMatch(/"turn" of chest needs three numbers/);
  expect(said(moved("chest", { via: [0, "8", 0] as never }))).toMatch(/"via" of chest needs three numbers/);
  expect(said(moved("chest", { when: "0.2" as never }))).toMatch(/chest starts at 0.2/);
  expect(said(as({ peek: { head: [Number.NaN, 0, 0] } }))).toMatch(/"peek" of head needs three numbers/);
});
test("a long thin thing in the outline is a fault, not a hint", () => {
  const spiked: Creature = {
    ...monster,
    parts: [...monster.parts, { name: "horn", bone: "head", shape: "cyl", r: 1.4, h: 60, pos: [10, 34, 0], color: Object.keys(monster.palette)[0]! }],
  };
  expect(said(spiked)).toMatch(/"horn" on head stands 20u or more out of the outline/);
});
test("on the floor the hop does not slide, when a game moves it at its speed", () => {
  const { time, speed } = clips["suitcase-hop"]!,
    z = (t: number) => where("suitcase-hop", t, "root").z + speed! * t;
  expect(z(0.1) - z(0)).toBeLessThan(0.6); // it leans on its edge, and that is all
  expect(z(time) - z(0.62)).toBeLessThan(0.6);
  expect(z(time) - z(0)).toBeCloseTo(speed! * time, 1);
});
test("a wrong word is told before anything is drawn", () => {
  expect(said(moved("head", { when: 0.9 }))).toMatch(/head starts at 0.9. "when" goes from 0 to 0.6/);
  expect(said(as({ joints: { wing: { at: [0, 0, 0] } } }))).toMatch(/this body has no joint "wing". It has: root, hips/);
  expect(said(as({ mould: [] }))).toMatch(/it has no mould. Draw the finished thing/);
  expect(said(as({}, "walk"))).toMatch(/this name is taken/);
  expect(said({ ...monster, forms: { suitcase, "suitcase-hop": suitcase } })).toMatch(/this name is taken/);
  expect(said(as({ mould: [{ shape: "box", size: [0, 0, 0] }] }))).toMatch(/solid 1 of the mould \(box\) is empty or broken/);
  expect(said(as({ joints: undefined as never }))).toMatch(/it has no joints/);
  expect(said(as({}, "Hat Box"))).toMatch(/small letters/);
});
test("a game gets the four moves, and every move states every joint, so that it can go from one to the other", () => {
  const all = gameClips(a);
  expect(all.filter((c) => c.userData.form === "suitcase").map((c) => c.name)).toEqual(["to-suitcase", "suitcase", "suitcase-hop", "from-suitcase"]);
  const places = (n: string) => all.find((c) => c.name === n)!.tracks.filter((t) => t.name.endsWith(".position")).length;
  expect(places("walk")).toBe(body.joints.length);
  expect(places("suitcase")).toBe(body.joints.length);
});
test("what clears a clash on the way is tried, so it helps", () => {
  const { via: _, ...head } = (suitcase.joints as Record<string, Place>).head!,
    straight = { ...suitcase.joints, head },
    text = said(as({ joints: straight })),
    [, joint, key, value] = text.match(/on the way .* Give (\S+) (when|via): ([\d.]+|\[[^\]]*\]): tried, and it clears this/)!;
  expect(said(as({ joints: { ...straight, [joint!]: { ...(straight as Record<string, Place>)[joint!]!, [key!]: JSON.parse(value!) } } }))).toBe("");
}, 20_000);
test("a lid that opens into the floor is told", () => {
  expect(said(as({ peek: { hips: [40, 0, 0] } }))).toMatch(/it opens \(peek\), and ".*" on \S+ goes \d+\.\du into the floor/);
});
test("a part just past an edge of the mould is sent back over the edge, not all the way in", () => {
  // A low step behind the case. The creature has it too, but 5u too high: from behind its top is 13u too near.
  const step = as({ mould: [...suitcase.mould, { shape: "box", size: [60, 15, 13], pos: [0, 7.5, -33] }] }),
    plank = { name: "plank", bone: "hips", shape: "box", size: [60, 13, 20], pos: [0, -15, -2.6], color: Object.keys(monster.palette)[0]! },
    high = { ...step, parts: [...monster.parts, plank] } as Creature;
  expect(said(high) + hinted(high)).toMatch(/seen from the back, .* stands \du past the edge of the mould at .*Bring it \du down/);
});
test("armour that has the name of a piece of the frame is still armour", () => {
  const named = { ...monster, parts: monster.parts.map((p) => (p.name === "wardrobe" ? { ...p, name: "spine" } : p)) } as Creature;
  expect(said(named)).toBe("");
});
