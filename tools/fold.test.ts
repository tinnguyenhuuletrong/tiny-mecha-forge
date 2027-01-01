// The folds, robot to ship and back. The slowest tests, so they have a file of their own: `bun test --parallel` runs it next to the others.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Vector3 } from "three";
import { assemble, expand } from "../src/build.ts";
import { CLIPS } from "../src/clips.ts";
import { modeAt, posed, turnTurret } from "../src/modes.ts";
import { clipsOf, sample } from "../src/moves.ts";
import { READY } from "../src/pose.ts";
import { BONES, isFormBone } from "../src/skeleton.ts";
import type { Bone, Loadout, Mech, Vec3 } from "../src/types.ts";
import { validate, worldMatrices } from "../src/validate.ts";
import { library } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
const mech = (n: string): Mech => lib.mechs[n]!;

test("a transform starts and ends exactly on the clips either side of it", () => {
  const ship = mech("mantle").modes!.ship!,
    a = assemble(mech("mantle"), {}, lib),
    clips = clipsOf(a),
    robot = posed(READY, a.holds),
    near = (a: ReturnType<typeof modeAt>, b: ReturnType<typeof modeAt>) => {
      for (const x of BONES) expect(a.q[x.name].angleTo(b.q[x.name]), x.name).toBeLessThan(0.01);
    };
  near(sample(clips["to-ship"]!, clips["to-ship"]!.time), modeAt("ship", ship));
  near(sample(clips["from-ship"]!, 0), modeAt("ship", ship));
  near(sample(clips["ship-roll"]!, 0), modeAt("ship", ship));
  near(sample(clips["from-ship"]!, clips["from-ship"]!.time), sample(clips["to-ship"]!, 0));
  for (const { name } of BONES) if (!isFormBone(name)) expect(sample(clips["to-ship"]!, 0).q[name].angleTo(robot.q[name]), name).toBeLessThan(0.01);
  // And in either hand, from the way he stands.
  for (const hand of ["hand.L", "hand.R"]) {
    const { idle, "to-ship": go } = clipsOf(assemble(mech("mantle"), { slots: { hand: "none", arm: "none", [hand]: "bassoon" } }, lib));
    for (const { name } of BONES)
      if (!isFormBone(name)) expect(sample(idle!, 0).q[name].angleTo(sample(go!, 0).q[name]), `${hand}, ${name}`).toBeLessThan(0.1);
  }
});

test("what he carries hides before anything folds, and the parts of the form come out after it", () => {
  for (const slots of [{}, { "hand.R": "stoop-scythe", arm: "none" }, { "hand.R": "snout-rifle", "hand.L": "ember-saber", "arm.L": "gong-shield" }]) {
    const c = clipsOf(assemble(mech("mantle"), { slots }, lib))["to-ship"]!,
      size = (t: number, b: Bone) => sample(c, t).size![b]!.length();
    for (const b of ["grip.L", "grip.R", "shield.L", "shield.R"] as Bone[]) {
      expect(size(0, b), b).toBeGreaterThan(1);
      expect(size(c.fold![0], b), b).toBeLessThan(0.01);
      expect(size(c.time, b), b).toBeLessThan(0.01);
    }
    expect(size((c.fold![0] + c.fold![1]) / 2, "ship-gun")).toBeLessThan(0.01);
    expect(size(c.time, "ship-gun")).toBeCloseTo(Math.sqrt(3));
  }
});

test("no bone of the body ever changes size, and no clip shows a part of a form too early", () => {
  for (const [name, c] of Object.entries(clipsOf(assemble(mech("mantle"), {}, lib))))
    for (let i = 0; i <= 10; i++) {
      const m = worldMatrices(sample(c, (c.time * i) / 10));
      for (const { name: b } of BONES) {
        const wide = new Vector3().setFromMatrixScale(m[b]).x;
        if (isFormBone(b)) name in CLIPS && expect(wide, `${name}: ${b}`).toBeLessThan(0.01);
        else if (!/^(grip|shield)/.test(b)) expect(wide, `${name}: ${b}`).toBeCloseTo(1);
      }
    }
});

test("a form needs its body and its gun", () => {
  const can = (n: string, slots: Loadout["slots"]) => Object.keys(assemble(mech(n), { slots }, lib).modes ?? {}),
    said = (n: string, slots: Loadout["slots"]) => validate(mech(n), { motion: false, loadout: { slots }, library: lib });
  expect(can("mantle", {})).toEqual(["ship"]);
  expect(can("mantle", { "ship-gun": "none" })).toEqual([]);
  expect(said("mantle", { "ship-gun": "none" }).warnings.join()).toMatch(/Mode "ship" is off: slot "ship-gun" is empty/);
  expect(can("rampart", { "ship-gun": "long-cannon" })).toEqual([]);
  expect(said("rampart", { "ship-gun": "long-cannon" }).errors.join()).toMatch(/cannot become a ship/);
});

test("a ship that flies too low is told how high to fly", () => {
  const { ship } = mech("lantern").modes!,
    low = { ...mech("lantern"), modes: { ship: { ...ship, bones: { ...ship!.bones, hips: { pos: [0, -22, 0] as const } } } } };
  expect(validate(low, { library: lib, motion: false }).warnings.join()).toMatch(
    /through the ground\. Let him fly higher: hips: \{ pos: \[0, -?\d+, 0\] \}/,
  );
});

test("only a part that shoots must face forward", () => {
  const said = (muzzles: [number, number, number][]) =>
    validate(mech("lantern"), {
      loadout: { slots: { "ship-engine": "samovar" } },
      library: { ...lib, modules: { ...lib.modules, samovar: { ...lib.modules.samovar!, muzzles } } },
      motion: false,
    }).warnings.join();
  expect(said([])).not.toMatch(/guns should face forward/); // `bun run new` writes an empty list
  expect(said([[0, 10, 0]])).toMatch(/guns should face forward/);
});

test("a part that swings through another on the way is reported", () => {
  const bp = JSON.parse(JSON.stringify(mech("mantle")));
  bp.modes.ship.bones["wing.L"] = { pos: [5, 4, -6], rot: [0, 0, 76], when: 0.6 };
  expect(validate(bp, { motion: false, library: lib }).warnings.join()).toMatch(/on the way .*wing/);
});

test("a part thrown clear of the mech on the way is reported, a hinged one is not", () => {
  const thrown = JSON.parse(JSON.stringify(mech("mantle")));
  thrown.modes.ship.bones["wing.L"].via = { pos: [70, 10, -60] };
  expect(validate(thrown, { motion: false, library: lib }).warnings.join()).toMatch(/wing.*hangs .*u from anything/);
  for (const n of ["mantle", "lantern"]) expect(validate(mech(n), { motion: false, library: lib }).warnings).toEqual([]);
});

test("the advice about a fold works when it is followed", () => {
  const m = structuredClone(mech("lantern")),
    head = m.modes!.ship!.bones!.head!;
  head.when = 0.4;
  const line = validate(m, { library: lib }).warnings.find((w) => w.includes("tried"))!;
  head.when = JSON.parse(/Give "head" when: ([\d.]+)/.exec(line)![1]!);
  expect(validate(m, { library: lib }).warnings).toEqual([]);
});

test("a tank stands on its wheels, and its parts sit on the body and show", () => {
  const m = mech("testudo"),
    says = (change: Partial<Mech>) => validate({ ...m, ...change }, { motion: false, library: lib }).warnings.join("\n");
  expect(says({})).toBe("");
  expect(says({ modes: { tank: { bones: { hips: { pos: [0, -30, 2] } } } } })).toMatch(
    /drags on the ground: "\w+" on \w+(\.L)? is .* hips: \{ pos: \[0, -1\d, 2\] \}/,
  );
  expect(says({ mounts: { ...m.mounts, "tank-top-gun": { pos: [60, 4, 0] } } })).toContain('"pepper-mill" on tank-top-gun hangs in the air');
  // A hull that hangs high still has its wheels at its sides, and with none in reach the checker says so.
  const wheel = (y: number) => {
    const a = assemble({ ...m, modes: { tank: { bones: { hips: { pos: [0, y, 2] } } } } }, {}, lib);
    expand(a);
    return a.chunks.find((c) => c.slot === "tank-wheel.L")!.at!.elements[12]!;
  };
  expect(wheel(-9)).toBeGreaterThan(10);
  expect(says({ modes: { tank: { bones: { hips: { pos: [0, 40, 2] } } } } })).toContain("found no hull at its side");
  const moved = { ...m, mounts: { ...m.mounts, "tank-wheel": { pos: [15, 4, -5] } } } as Mech;
  expect(validate(moved, { motion: false, library: lib }).errors.join()).toContain("only z moves a wheel");
  expect(says({ slots: { ...m.slots, "tank-wheel.R": "none" } })).toContain('slot "tank-wheel.R" is empty');
  expect(says({ slots: { ...m.slots, shoulder: "long-cannon" } })).not.toContain("points up");
  const lantern = mech("lantern");
  expect(validate({ ...lantern, mounts: { crest: false, back: false } }, { motion: false, library: lib }).warnings.join()).toMatch(
    /on ship-gun is \d+% inside the body/,
  );
});

test("a turret can turn all the way round when nothing on the hull is higher than its underside", () => {
  const rookie = mech("rookie"),
    says = (m: Mech) => validate(m, { motion: false, library: lib }).warnings.filter((h) => h.includes("all the way round"));
  expect(says(rookie)).toEqual([]);
  const mast = { name: "mast", bone: "hips", shape: "box", color: "dark", size: [3, 3, 30], pos: [0, 0, 20] } as const;
  expect(says({ ...rookie, parts: [...rookie.parts, mast] }).join()).toContain('"mast" on hips stands');
  // The numbers it tells are the cure: the gun, the head and the pack go up, and it is silent.
  const testudo = mech("testudo"),
    low = { ...testudo, mounts: { ...testudo.mounts, "tank-gun": { pos: [0, 0, 20] } } } as Mech,
    told = /"tank-gun": \{ pos: \[(.*?)\]/.exec(says(low).join())![1]!.split(",").map(Number) as unknown as Vec3;
  expect(says({ ...low, mounts: { ...low.mounts, "tank-gun": { pos: told } } })).toEqual([]);
});

test("a machine with a cab turns only its gun, about the foot of the gun", () => {
  const plow = assemble(mech("iron-plow"), {}, lib),
    tank = plow.modes!.tank!,
    still = modeAt("tank", tank),
    [a, b] = [worldMatrices(still), worldMatrices(turnTurret(still, tank, 180))],
    at = (m: typeof a, p: Vector3) => p.clone().applyMatrix4(m["tank-gun"]),
    foot = new Vector3(0, 0, 44);
  expect(at(b, foot).distanceTo(at(a, foot))).toBeLessThan(1e-6);
  expect(at(b, new Vector3(0, 10, 54)).distanceTo(at(a, new Vector3(0, 10, 34)))).toBeLessThan(1e-6); // level, and to the back
  expect(b.head.equals(a.head)).toBe(true);
  expect(validate({ ...mech("iron-plow"), modes: { ship: { turret: "gun" } } } as Mech, { motion: false, library: lib }).errors.join()).toContain(
    "only a tank has one",
  );
});

test("a turret must rest on its hull: without the neck there is air under it", () => {
  const rookie = mech("rookie"),
    says = (m: Mech) => validate(m, { motion: false, library: lib }).warnings.filter((h) => h.includes("the turret floats"));
  expect(says(rookie)).toEqual([]);
  expect(says({ ...rookie, parts: rookie.parts.filter((p) => p.name !== "neck") })).toHaveLength(1);
});
test("two limbs that end inside each other are one fault, and the slide that is told clears it", () => {
  const says = (n: string, bone: "foot.L" | "lowerLeg.L", pos: Vec3) => {
    const m = mech(n),
      ship = m.modes!.ship!;
    return validate(
      { ...m, modes: { ship: { ...ship, bones: { ...ship.bones, [bone]: { ...ship.bones?.[bone], pos } } } } },
      { library: lib },
    ).warnings.filter((w) => w.includes(" ends "));
  };
  for (const [n, bone, x] of [
    ["perigee", "foot.L", -9],
    ["perigee", "lowerLeg.L", -9],
    ["lantern", "lowerLeg.L", -6],
  ] as const) {
    const lines = says(n, bone, [x, 0, 0]);
    expect(lines).toHaveLength(1);
    const [, told, to] = /Give ([\w.]+) pos: \[(.*?)\]: tried/.exec(lines[0]!)!;
    expect(told).toBe(bone);
    expect(says(n, bone, to!.split(",").map(Number) as unknown as Vec3)).toEqual([]);
  }
});
