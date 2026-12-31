// Other bodies than the biped. The build, the checks and the files are shared; a body only brings its joints and its moves.
import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature, inspectCreature, regionsOf, worldOf } from "../src/body.ts";
import { buildMech, expand } from "../src/build.ts";
import { strikeOf } from "../src/facts.ts";
import { clipsOf, makeClips } from "../src/moves.ts";
import type { Turned } from "../src/rig.ts";

const bodies = Object.entries(BODIES).map(([name, b]) => [name, b] as const),
  colors = { main: "#8d99a6", second: "#e6e2d8", accent: "#d9822b", eye: "#8ff0ff" },
  /** What `bun run new creature` writes: a plain block on every bone. */
  plain = (body: string) =>
    JSON.parse(JSON.stringify({ name: "plain", title: "Plain", concept: "", body, palette: colors, parts: BODIES[body]!.start })) as Creature,
  made = (c: Creature) => assembleCreature(c, BODIES[c.body]!),
  said = (c: Creature) => {
    const { errors, warnings } = inspectCreature(c, BODIES[c.body]!);
    return [...errors, ...warnings].join("\n");
  };

test.each(bodies)("the names in %s fit together: its own, its regions, and what its attacks hit with", (name, body) => {
  expect(body.name).toBe(name);
  expect(name).toMatch(/^[a-z]+$/); // `bun run new creature` imports it as CRAB from bodies/crab.ts
  const regions = regionsOf(body).map(([r]) => r);
  for (const m of Object.values(body.moves as typeof BODIES.beast.moves)) for (const s of m.strikes ?? []) expect(regions).toContain(s);
  // Shared code reads these in the name of a bone: a drone weighs nothing, a gun is steel, a form is hidden.
  for (const j of body.joints) expect(j.name).not.toMatch(/^(drone|ship-|tank-)|gun/);
});
test.each(bodies)("a plain %s is clean, and all of it is armour that can break off", (name) => {
  const c = plain(name),
    a = made(c);
  expect(said(c)).toBe("");
  const ids = expand(a).map((s) => s.id);
  expect(ids.length).toBe(new Set(ids).size); // no part in two regions
  for (const p of c.parts)
    expect(
      ids.some((i) => i.startsWith(p.name)),
      p.name,
    ).toBe(true); // none left out
  const built = buildMech(a),
    slots = Object.keys(built.pieces).filter((s) => s !== "frame");
  for (const s of slots) built.detach(s as never);
  expect(slots.filter((s) => built.pieces[s as "head"]!.mesh.visible)).toEqual([]);
});
test.each(bodies)("the moves of a %s have no seam, keep its feet on the floor, and an attack hits something", (name, body) => {
  const a = made(plain(name));
  expect(makeClips(a).map((c) => c.name)).toEqual(Object.keys(body.moves));
  for (const [move, m] of Object.entries(clipsOf(a))) {
    const at = (t: number, joint: string) => new Vector3().setFromMatrixPosition(worldOf(body, m.sample(t) as unknown as Turned)[joint]!);
    if (m.loop) for (const j of body.joints) expect(at(0, j.name).distanceTo(at(m.time, j.name)), `${move} ${j.name}`).toBeLessThan(0.05);
    for (let i = 0; i <= 20; i++) for (const f of body.feet) expect(at((m.time * i) / 20, f).y - body.sole!, `${move} ${f}`).toBeGreaterThan(-0.01);
    if (m.danger) expect(strikeOf(a, m)!.reach, move).toBeGreaterThan(0.5);
  }
});
test("faults are told in the words of the body: a bone it does not have, a hoof in the air, a bird on the floor", () => {
  const wrong = plain("beast");
  (wrong.parts[0] as { bone: string }).bone = "upperArm.L";
  expect(said(wrong)).toMatch(/the body "beast" has no bone "upperArm.L". Put it on one of: head, jaw, neck/);
  (wrong.parts[0] as { bone: string }).bone = "root";
  expect(said(wrong)).toMatch(/takes no armour on the bone "root". Put it on one of/);
  expect(said({ ...plain("beast"), size: 0 })).toMatch(/size is 0. It must be more than 0/);
  const lifted = plain("beast");
  for (const p of lifted.parts as unknown as { bone: string; pos: number[] }[]) if (p.bone === "forePaw.L") p.pos[1]! += 2;
  expect(said(lifted)).toMatch(/The foot on forePaw.L hovers 2.0u above the floor/);
  const low = plain("bird");
  (low.parts as unknown[]).push({ name: "anchor", bone: "body", shape: "box", color: "main", size: [3, 50, 3], pos: [0, -24, 0] });
  expect(said(low)).toMatch(/It flies, and its lowest part is|"anchor" cuts .* into the floor/);
});
test("a giant is the same design, twice as big in the file, and so are its steps", () => {
  const ox = plain("beast"),
    tall = (c: Creature) => new Box3().setFromObject(buildMech(made(c)).object).getSize(new Vector3()).y,
    step = (c: Creature) => makeClips(made(c)).find((k) => k.name === "walk")!.userData.speed as number;
  expect(tall({ ...ox, size: 2 }) / tall(ox)).toBeCloseTo(2, 3);
  expect(step({ ...ox, size: 2 }) / step(ox)).toBeCloseTo(2, 1);
});
