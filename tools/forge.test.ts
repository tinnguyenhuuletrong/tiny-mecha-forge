import { expect, setDefaultTimeout, test } from "bun:test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import {
  Box3,
  type BufferAttribute,
  BoxGeometry,
  Euler,
  LineCurve3,
  TubeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assemble, buildMech, buildModule, expand, seat } from "../src/build.ts";
import { aim, cut, faces, free, glb, hull, inlay, put, skin } from "../src/forge.ts";
import { gameFiles, gameModel } from "../src/game.ts";
import { bothOf, clipsOf, makeClips, modeAt, sample } from "../src/modes.ts";
import { leaks } from "../src/leaks.ts";
import { BONES, HOLDS, SOLE, runtimeName } from "../src/skeleton.ts";
import { SIZES, SLOT_TYPES, slotNames } from "../src/slots.ts";
import type { Bone, Loadout, Mech, MeshPiece, Module, Vec3 } from "../src/types.ts";
import { floats } from "../src/shapes.ts";
import { union } from "../src/union.ts";
import { LIMITS, stowing, validate, validateModule, worldMatrices } from "../src/validate.ts";
import template from "../templates/mech.ts";
import { glb as exported } from "./export.ts";
import { ROOT, library, load, names } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library(),
  loadouts = await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n)));
const mech = (n: string): Mech => lib.mechs[n]!;
/** A copy of the template that a test may spoil, wrong keys and all. */
// biome-ignore lint: spoiling it is the point
const starter = (): any => JSON.parse(JSON.stringify(template));
const block = (over: Partial<Module> = {}): Module => ({
  name: "block",
  title: "Block",
  concept: "A test block.",
  fits: ["shoulder"],
  size: "S",
  palette: { main: "#888888" },
  parts: [{ name: "body", shape: "box", color: "main", size: [6, 6, 6], pos: [0, 2.5, 0] }],
  ...over,
});
const nodes = (o: Object3D) => {
  const out: Object3D[] = [];
  o.traverse((x) => out.push(x));
  return out;
};
const pose = (m: ReturnType<typeof buildMech>) => m.skeleton.bones.map((b) => [b.name, ...b.position.toArray().map((v) => +v.toFixed(4))]);

test("every mech and loadout builds without errors, on the same skeleton", () => {
  const same = pose(buildMech(assemble(template, {}, lib)));
  expect(same.length).toBe(BONES.length);
  for (const [bp, loadout] of [...Object.values(lib.mechs).map((m) => [m, {}] as const), ...loadouts.map((l) => [mech(l.base), l] as const)]) {
    expect(validate(bp, { motion: false, loadout, library: lib }).errors).toEqual([]);
    expect(pose(buildMech(assemble(bp, loadout, lib)))).toEqual(same);
  }
});
test("every module fits its size", () => {
  for (const m of Object.values(lib.modules)) expect(validateModule(m).errors).toEqual([]);
});

test("no shared clip puts a foot through the floor, and standing clips keep one on it", () => {
  for (const [name, c] of Object.entries(clipsOf()))
    for (let i = 0; i <= 40; i++) {
      const m = worldMatrices(sample(c, (c.time * i) / 40));
      const low = Math.min(
        ...(["foot.L", "foot.R"] as Bone[]).flatMap((f) => [SOLE.toe, SOLE.heel].map((z) => new Vector3(0, SOLE.y, z).applyMatrix4(m[f]).y)),
      );
      expect(low, `${name} at ${i}/40`).toBeGreaterThan(-0.3);
      if (["idle", "walk", "slash", "shoot", "guard", "shutdown"].includes(name)) expect(low, `${name} at ${i}/40`).toBeLessThan(0.6);
    }
});
test("loops close, and clips drive only shared bones", () => {
  const known = new Set(BONES.map((b) => runtimeName(b.name)));
  for (const clip of makeClips(mech("mantle")))
    for (const t of clip.tracks) {
      expect(known.has(t.name.split(".")[0]!), t.name).toBe(true);
      if (!clip.userData.loop) continue;
      const n = t.getValueSize(),
        a = [...t.values.slice(0, n)],
        b = [...t.values.slice(-n)];
      expect(
        n === 4 ? Math.abs(a.reduce((s, v, i) => s + v * b[i]!, 0)) > 0.9999 : a.every((v, i) => Math.abs(v - b[i]!) < 1e-3),
        `${clip.name} ${t.name}`,
      ).toBe(true);
    }
});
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
test("no weapon goes through the head or drifts off while it is stowed, on any robot that transforms", () => {
  const hands = Object.values(lib.modules).filter((m) => m.fits.includes("hand"));
  for (const bp of Object.values(lib.mechs).filter((m) => m.modes)) {
    const body = expand(assemble(bp, {}, lib)).filter((s) => !s.gear);
    for (const m of hands) {
      const a = assemble(bp, { slots: { "hand.R": m.name } }, lib);
      for (const { deep, gap, k, into } of stowing(bp, [...body, ...expand(a).filter((s) => s.gear)], a.holds)) {
        expect(deep, `${bp.name} with ${m.name}: into "${into?.id}" at ${k.toFixed(2)}`).toBeLessThan(LIMITS.clip);
        expect(gap, `${bp.name} with ${m.name}: adrift`).toBe(0);
      }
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

test("a staff stands upright in every clip, in either hand, on any mech", () => {
  for (const S of ["R", "L"] as const) {
    const a = assemble(
      mech("kestrel"),
      { base: "kestrel", slots: { "hand.R": "none", "arm.L": "none", [`hand.${S}`]: "cay-neu" } } as unknown as Loadout,
      lib,
    );
    for (const [name, c] of Object.entries(clipsOf(null, a.holds)))
      for (let i = 0; i <= 10; i++) {
        const pole = new Vector3(0, 0, 1).transformDirection(worldMatrices(sample(c, (c.time * i) / 10))[`grip.${S}`]);
        expect(pole.y, `${S}, ${name} at ${i}/10`).toBeGreaterThan(name === "slash" ? 0.8 : 0.95);
        expect(pole.x * (S === "R" ? -1 : 1), `${S}, ${name} leans away from the face`).toBeGreaterThan(name === "slash" ? -0.5 : 0);
      }
  }
});
test("armour that goes into the floor in a clip is reported", () => {
  const bp = JSON.parse(JSON.stringify(mech("kestrel")));
  bp.parts.push({ name: "pole", bone: "hand.R", shape: "cyl", color: Object.keys(bp.palette)[0], r: 2, h: 40, pos: [0, -24, 0] });
  expect(validate(bp, { library: lib }).warnings.join()).toMatch(/"pole" cuts .* into the floor/);
});

test("two hands stay on a two-handed weapon in every clip, on any mech", () => {
  for (const w of Object.values(lib.modules).filter((m) => m.second))
    for (const S of ["R", "L"] as const) {
      const T = S === "R" ? "L" : "R",
        a = assemble(mech("kestrel"), { base: "kestrel", slots: { "hand.R": "none", [`hand.${S}`]: w.name } } as unknown as Loadout, lib);
      expect(bothOf(a.holds)?.main).toBe(S);
      for (const [name, c] of Object.entries(clipsOf(null, a.holds))) {
        if (["shutdown", "victory", w.hold === "gun" ? "slash" : "shoot"].includes(name)) continue;
        for (let i = 0; i <= 10; i++) {
          const m = worldMatrices(sample(c, (c.time * i) / 10)),
            hold = new Euler(...(HOLDS[w.hold!][S].map((v) => (v * Math.PI) / 180) as [number, number, number])),
            bar = new Vector3(...w.second!.at).applyEuler(hold).applyMatrix4(m[`grip.${S}`]),
            fist = new Vector3().setFromMatrixPosition(m[`grip.${T}`]);
          expect(fist.distanceTo(bar), `${w.name} in ${S}, ${name} at ${i}/10`).toBeLessThan(1.2);
        }
      }
    }
});
test("a two-handed weapon is held in one hand when the other is busy", () => {
  const holds = (slots: object) => assemble(mech("rampart"), { base: "rampart", slots } as unknown as Loadout, lib).holds;
  expect(bothOf(holds({ "arm.L": "drawbridge", "hand.R": "keystone" }))).toBeNull();
  expect(bothOf(holds({ "arm.L": "none", "hand.R": "keystone", "hand.L": "spanner" }))).toBeNull();
  expect(bothOf(holds({ "arm.L": "none", "hand.R": "keystone" }))?.main).toBe("R");
});
test("a bad second grip is explained", () => {
  const pole = (at: [number, number, number], r = 1.5) =>
    validateModule(
      block({
        fits: ["hand"],
        size: "L",
        hold: "blade",
        second: { at },
        parts: [{ name: "pole", shape: "cyl", color: "main", r, h: 80, axis: "z", pos: [0, 0, 18] }],
      }),
    );
  expect(pole([0, 0, 16]).errors).toEqual([]);
  expect(pole([0, 0, 40]).errors.join()).toMatch(/40.0u from the grip/);
  expect(pole([8, 0, 12]).warnings.join()).toMatch(/Nothing to hold/);
  expect(pole([0, 0, 16], 5).warnings.join()).toMatch(/thick/);
});
test("a buried part and a bare head are pointed out, a noted one is not", () => {
  const see = (depth: number, note?: string) => {
    const m = starter();
    m.parts.push({ name: "coin", bone: "chest", shape: "ball", color: Object.keys(m.palette)[0], size: [3, 3, 3], pos: [0, 8, depth], note });
    return validate(m, { motion: false }).warnings.join();
  };
  expect(see(0)).toMatch(/"coin" is \d+% inside/);
  expect(see(0, "the pilot")).not.toMatch(/"coin" is/);
  expect(validate(starter(), { motion: false }).hints?.join()).toMatch(/The head is plain/);
  expect(validate(mech("kestrel"), { motion: false, library: lib }).hints).toEqual([]);
});
test("a shield can be turned on its strap, a fist cannot", () => {
  const at = (rot: [number, number, number]) => seat({ slot: "arm.L", mount: { rot } });
  expect(new Vector3(0, 0, 1).transformDirection(at([0, 0, 0])).x).toBeCloseTo(Math.sin(Math.PI / 3));
  expect(new Vector3(0, 0, 1).transformDirection(at([0, -60, 0])).z).toBeCloseTo(1);
  const bad = { ...mech("kestrel"), mounts: { "hand.R": { rot: [0, 40, 0] as const } } };
  expect(validate(bad, { motion: false, library: lib }).errors.join()).toMatch(/fist cannot be/);
});
test("a part thrown clear of the mech on the way is reported, a hinged one is not", () => {
  const thrown = JSON.parse(JSON.stringify(mech("mantle")));
  thrown.modes.ship.bones["wing.L"].via = { pos: [70, 10, -60] };
  expect(validate(thrown, { motion: false, library: lib }).warnings.join()).toMatch(/wing.*hangs .*u from anything/);
  for (const n of ["mantle", "lantern"]) expect(validate(mech(n), { motion: false, library: lib }).warnings).toEqual([]);
});
test("mistakes are explained", () => {
  const bp = starter();
  bp.parts[0].bone = "haed";
  bp.parts[1].colour = "eye";
  bp.parts[2].size = [1, 2];
  bp.parts[3].color = "gold";
  const e = validate(bp).errors.join("\n");
  expect(e).toMatch(/Did you mean "head"/);
  expect(e).toMatch(/"colour" means nothing.*"color"/);
  expect(e).toMatch(/must be \[x, y, z\]/);
  expect(e).toMatch(/not in the palette/);
  const hover = starter();
  hover.parts.push({ name: "lost", bone: "head", shape: "box", size: [2, 2, 2], pos: [0, 60, 0], color: "main" });
  expect(validate(hover, { motion: false }).warnings.join()).toMatch(/"lost".*floats/);
});
test("a hood that curves round the head is no clash, a wall through it is", () => {
  const cowl = (z: number) => ({
    name: "cowl",
    bone: "back",
    shape: "loft",
    color: "main",
    rings: [
      { y: -9, w: 14, d: 9, z: -6 },
      { y: 4, w: 20, d: 6, z: z },
      { y: 42, w: 30, d: 6, z: z },
      { y: 60, w: 30, d: 30, z: -4 },
    ],
  });
  const said = (z: number) => {
    const bp = starter();
    bp.parts.push(cowl(z));
    return validate(bp, { library: lib }).warnings.filter((w) => /cowl/.test(w) && /helmet/.test(w));
  };
  expect(said(-26)).toEqual([]);
  expect(said(4).length).toBeGreaterThan(0);
});
test("a module too big for its size, or in the wrong slot, is refused", () => {
  expect(validateModule(block()).errors).toEqual([]);
  expect(validateModule(block({ parts: [{ name: "body", shape: "box", color: "main", size: [6, 40, 6], pos: [0, 19, 0] }] })).errors.join()).toMatch(
    /size S|S /,
  );
  const l = { mechs: lib.mechs, modules: { ...lib.modules, block: block() } };
  expect(validate(mech("kestrel"), { motion: false, library: l, loadout: { slots: { shoulder: "block" } } }).errors).toEqual([]);
  expect(validate(mech("kestrel"), { motion: false, library: l, loadout: { slots: { hip: "block" } } }).errors.join()).toMatch(/block/);
  expect(validate(mech("mantle"), { motion: false, library: l, loadout: { slots: { back: "booster" } } }).errors.join()).toMatch(/back/);
});
test("a ship must be long, and its head must not lead by accident", () => {
  const bp = starter();
  bp.modes = { ship: { bones: { head: { rot: [0, 0, 0] } } } };
  const r = validate(bp, { motion: false, library: lib });
  expect([...r.errors, ...r.warnings].join()).toMatch(/head/);
});

test("pieces break off with what they carry, and go back on", () => {
  const m = buildMech(assemble(mech("kestrel"), { slots: { shoulder: "rocket-pod" } }, lib)),
    p = m.pieces;
  expect(m.damage("pauldron.L", 1)).toEqual([]);
  const loose = m.damage("pauldron.L", 999);
  expect(new Set(loose.map((l) => l.userData.slot))).toEqual(new Set(["pauldron.L", "shoulder.L"]));
  expect([p["pauldron.L"]!.mesh.visible, p["shoulder.L"]!.mesh.visible, p["pauldron.R"]!.mesh.visible]).toEqual([false, false, true]);
  expect(m.detach("frame")).toEqual([]);
  m.attach("pauldron.L");
  expect(p["pauldron.L"]!.mesh.visible).toBe(true);
  expect(p["pauldron.L"]!.hp).toBe(p["pauldron.L"]!.maxHp);
});

test("the GLB opens again with pieces, sockets, bones and clips", async () => {
  const bp = mech("mantle"),
    a = assemble(bp, {}, lib),
    g = await new GLTFLoader().parseAsync(await exported(buildMech(a).object, bp, a.holds), ""),
    all = nodes(g.scene),
    called = (n: string) => all.some((o) => o.name === n);
  expect(g.animations.map((c) => c.name).sort()).toEqual(Object.keys(clipsOf(bp)).sort());
  const info = all.find((o) => o.userData.clips)!.userData.clips;
  expect(info.walk.speed).toBeGreaterThan(0);
  expect(info.slash.hit).toBeGreaterThan(0);
  expect(info.idle.loop).toBe(true);
  for (const b of BONES) expect(called(runtimeName(b.name)), b.name).toBe(true);
  expect(called("socket_hand_R")).toBe(true);
  expect(called("piece_head")).toBe(true);
  expect(called("socket_back")).toBe(false);
  expect(new Set(all.filter((o): o is SkinnedMesh => o instanceof SkinnedMesh).map((o) => o.skeleton.bones.length))).toEqual(new Set([BONES.length]));
});
test("a module exports with its muzzles", async () => {
  const m = lib.modules["rocket-pod"]!,
    g = await new GLTFLoader().parseAsync(await exported(buildModule(m), false), "");
  expect(nodes(g.scene).filter((o) => o.name.startsWith("muzzle_")).length).toBe(m.muzzles!.length);
  expect(g.animations.length).toBe(0);
});

test("`new` writes files that check clean, for every slot and size", async () => {
  const run = (...a: string[]) => {
    const r = Bun.spawnSync(["bun", ...a], { cwd: ROOT });
    return { ok: r.success, text: r.stdout.toString() + r.stderr.toString() };
  };
  const made: string[] = [];
  try {
    const types = [...new Set(slotNames.map((s) => s.split(".")[0]!))];
    expect(types.sort()).toEqual(Object.keys(SLOT_TYPES).sort());
    for (const t of types.flatMap((k) => (k === "hand" ? ["gun", "blade"] : [k])))
      for (const s of SIZES) {
        const n = `zz-${t}-${s.toLowerCase()}`;
        made.push(`modules/${n}.ts`);
        expect(run("tools/new.ts", "module", n, t, s).ok).toBe(true);
        expect(validateModule(await load<Module>("modules", n)), n).toMatchObject({ errors: [], warnings: [] });
      }
    made.push("mechs/zz-mech.ts", "loadouts/zz-set.ts");
    expect(run("tools/new.ts", "mech", "zz-mech").ok).toBe(true);
    expect(validate(await load<Mech>("mechs", "zz-mech"), { library: lib })).toMatchObject({ errors: [], warnings: [] });
    expect(run("tools/new.ts", "loadout", "zz-set", "kestrel").ok).toBe(true);
    expect((await load<Loadout>("loadouts", "zz-set")).base).toBe("kestrel");
    expect(run("tools/new.ts", "mech", "kestrel").ok).toBe(false);
    expect(run("check", "--no-pretty", ...made).ok).toBe(true);
  } finally {
    for (const f of made) rmSync(ROOT + f, { force: true });
  }
}, 60000);

test("a free shape may be anything, but closed, in its room and in known colours", () => {
  const head = (mesh: unknown, more = {}) => {
    const bp = starter();
    bp.parts.push({ name: "horn", bone: "head", shape: "free", color: "accent", mesh, ...more });
    return validate(bp, { motion: false }).errors.join("\n");
  };
  const ball = new SphereGeometry(16, 20, 12),
    hood = cut(ball, put(new BoxGeometry(22, 5, 20), [0, 0, 12]));
  expect(head(free([{ geometry: hood }, { geometry: ball, color: "#d4af37/metal" }]), { pos: [0, 15, 0] })).toBe("");
  expect(head(free(ball), { pos: [30, 15, 0] })).toContain("leaves the room of a free shape on head: x reaches 46.0, limit 34");
  expect(head(free([{ geometry: ball, color: "#d4af37/shiny" }]))).toContain("with one of");
  expect(head(free(new SphereGeometry(16, 80, 60)))).toContain("4000 is the limit");
  const [m] = free(new BoxGeometry(8, 8, 8));
  expect(head([{ ...m!, tri: m!.tri.slice(0, 18) }])).toContain("is not closed");
});
test("free() turns faces outward, thickens sheets and reads a GLB back at the right size", async () => {
  const volume = ({ at, tri }: MeshPiece) => {
    let v = 0;
    const p = (i: number) => new Vector3(at[tri[i]! * 3], at[tri[i]! * 3 + 1], at[tri[i]! * 3 + 2]);
    for (let i = 0; i < tri.length; i += 3) v += p(i).dot(p(i + 1).cross(p(i + 2))) / 6;
    return v;
  };
  const box: Vec3[] = [
    [0, 0, 0],
    [4, 0, 0],
    [4, 4, 0],
    [0, 4, 0],
    [0, 0, 4],
    [4, 0, 4],
    [4, 4, 4],
    [0, 4, 4],
  ];
  // Every face listed carelessly, some one way round and some the other.
  const careless = faces(box, [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [3, 2, 6, 7],
    [0, 3, 7, 4],
    [1, 2, 6, 5],
  ]);
  expect(volume(free(careless)[0]!)).toBeCloseTo(64);
  expect(volume(free(new PlaneGeometry(10, 10), { thick: 2 })[0]!)).toBeCloseTo(200);
  const file = `${tmpdir()}/forge-${process.pid}.glb`;
  await Bun.write(
    file,
    await exported(new Group().add(new Mesh(new BoxGeometry(1, 2, 1), new MeshStandardMaterial({ color: "#ff8800", metalness: 1 }))), false),
  );
  const [back] = free(await glb(file, { size: 30 }));
  expect(back!.color).toBe("#ff8800/metal");
  expect(Math.max(...back!.at) - Math.min(...back!.at)).toBeCloseTo(30);
});
test("game files are closed: every edge has a face on both sides, in every robot, at every level", async () => {
  for (const m of Object.values(lib.mechs))
    for (const style of ["one", "parts"] as const) {
      const { levels, loose } = await gameModel(assemble(m, {}, lib), style);
      expect([m.name, loose]).toEqual([m.name, 0]);
      for (const [i, { object }] of levels.entries())
        object.traverse((o) => {
          if (!(o instanceof SkinnedMesh)) return;
          const { position, skinIndex } = o.geometry.attributes as Record<string, BufferAttribute>,
            index = o.geometry.index!.array,
            at = (k: number) => [position!.getX(k), position!.getY(k), position!.getZ(k), skinIndex!.getX(k)].join(),
            edges = new Map<string, number>();
          for (let k = 0; k < index.length; k++) {
            const [a, b] = [at(index[k]!), at(index[k % 3 === 2 ? k - 2 : k + 1]!)];
            edges.set(`${a}/${b}`, (edges.get(`${a}/${b}`) ?? 0) + 1);
            edges.set(`${b}/${a}`, (edges.get(`${b}/${a}`) ?? 0) - 1);
          }
          expect([m.name, style, i, o.name, [...edges.values()].filter((n) => n !== 0).length]).toEqual([m.name, style, i, o.name, 0]);
        });
    }
});
test("game files: fewer triangles at each level, one material, whole when loaded back", async () => {
  const design = assemble(mech("kestrel"), {}, lib);
  for (const style of ["one", "parts"] as const) {
    const { files, drawn, levels } = await gameFiles(design, style, "kestrel"),
      data = files[0]!.data,
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, new DataView(data).getUint32(12, true))));
    expect(levels[0]!.triangles).toBeLessThan(drawn);
    expect(levels[1]!.triangles).toBeLessThan(levels[0]!.triangles * 0.65);
    expect(levels[2]!.triangles).toBeLessThan(levels[1]!.triangles * 0.6);
    expect(levels[0]!.meshes === 1).toBe(style === "one");
    expect([json.materials.length, json.skins.length, json.animations.length]).toEqual([1, 1, 12]);
  }
  // Skinned, it must fill the same space as the full model.
  const { object } = (await gameModel(design, "one")).levels[0]!,
    size = (o: Object3D) => new Box3().setFromObject(o, true),
    [game, full] = [size(object.getObjectByName("kestrel_body")!), size(buildMech(design).object)];
  expect(game.min.distanceTo(full.min)).toBeLessThan(0.02);
  expect(game.max.distanceTo(full.max)).toBeLessThan(0.02);
});

// --- seams ---
const solo = (parts: Mech["parts"]): Mech => ({ ...lib.mechs.kestrel!, modes: undefined, slots: {}, parts: [...lib.mechs.kestrel!.parts, ...parts] });
const badge = { name: "badge", bone: "shoulder.L", shape: "box", color: "cream", size: [10, 10, 2], pos: [21, 5, 0] } as const;

test("a part that hardly touches its body is named, and weld closes the seam", () => {
  const ball = { name: "ball", bone: "head", shape: "ball", color: "cream", size: [44, 44, 44], pos: [0, 16, 0] } as const,
    plate = { name: "plate", bone: "head", shape: "box", color: "ink", size: [26, 14, 2], pos: [0, 16, 22.7] } as const,
    about = (p: Mech["parts"][number]) => validate(solo([ball, p]), { motion: false, library: lib }).warnings.filter((w) => w.startsWith('"plate"'));
  expect(about(plate).join()).toContain('weld: "ball"');
  expect(about({ ...plate, weld: "ball" })).toEqual([]);
});

test("weld names a part on the same bone", () => {
  expect(validate(solo([{ ...badge, weld: "beak" }]), { motion: false }).errors.join()).toContain('"weld" must name');
});

test("an inlay on a sharp hull rises by its lift on every face", () => {
  const roof = hull([[-20, 0, 10], [20, 0, 10], [0, 0, -14], [0, 30, 0]]), // prettier-ignore
    [panel] = free(inlay(roof, put(new BoxGeometry(16, 14, 40), [0, 11, 20]), 1)),
    n = new Vector3(0, 10, 30).normalize(); // the front face goes from y 0, z 10 to the top at y 30, z 0
  const up = panel!.at.flatMap((x, i, at) => (i % 3 ? [] : [new Vector3(x, at[i + 1], at[i + 2]! - 10).dot(n)]));
  expect(Math.max(...up)).toBeCloseTo(1, 1);
  expect(panel!.at.length).toBeGreaterThan(0);
});
test("an inlay lies on its body, closed and with no air behind it", () => {
  const ball = new SphereGeometry(10, 24, 16),
    [strip] = free(inlay(ball, put(new BoxGeometry(4, 30, 30), [0, 12, 0])));
  expect(leaks(strip!.at, strip!.tri).share).toBeLessThan(0.01);
  for (let i = 0; i < strip!.at.length; i += 3) expect(Math.hypot(strip!.at[i]!, strip!.at[i + 1]!, strip!.at[i + 2]!)).toBeLessThan(10.8);
});

test("a first draft with many clashes gets a list, not a crash", () => {
  const draft = structuredClone(mech("kestrel")),
    color = Object.keys(draft.palette)[0]!,
    lumps = (["foreArm.L", "upperLeg.L", "shoulder.L"] as const).map(
      (bone) => ({ name: `lump-${bone}`, bone, shape: "box", size: [18, 9, 18], pos: [6, 4, 0], color }) as const,
    );
  draft.parts = [...draft.parts, ...lumps];
  draft.slots = { ...draft.slots, back: "tailwind", "hand.R": "stoop" };
  draft.mounts = { ...draft.mounts, back: { pos: [0, 14, 0] } };
  expect(validate(draft, { library: lib }).warnings.length).toBeGreaterThan(4);
});
test("skin() closes the end of a bent plate along its outline", () => {
  const row = (r: number, y: number) => Array.from({ length: 9 }, (_, i): Vec3 => [r * Math.sin(i * 0.26 - 1.04), y, r * Math.cos(i * 0.26 - 1.04)]),
    [m] = free(skin([0, 10].map((y) => [...row(20, y), ...row(18, y).reverse()])));
  let least = 99; // the middle of a face is never in the hollow of the bend
  for (let i = 0; i < m!.tri.length; i += 3) {
    const [x, z] = [0, 2].map((k) => (m!.at[m!.tri[i]! * 3 + k]! + m!.at[m!.tri[i + 1]! * 3 + k]! + m!.at[m!.tri[i + 2]! * 3 + k]!) / 3) as [
      number,
      number,
    ];
    least = Math.min(least, Math.hypot(x, z));
  }
  expect(least).toBeGreaterThan(17);
});
test("two solids in one shape that share an end face are one skin in the game file", async () => {
  const box = (y: number, w: number) => [...floats(put(new BoxGeometry(w, 10, 2), [0, y, 0]).toNonIndexed())],
    skin = await union([[{ paint: 0, tri: [...box(0, 6), ...box(10, 6)] }]]);
  const flat = skin.tri.filter((_, i) => i % 3 === 0 && [0, 1, 2].every((k) => Math.abs(skin.at[skin.tri[i + k]! * 3 + 1]! - 5) < 0.01)); // on the seam
  expect([skin.loose, Math.max(...skin.at.filter((_, i) => i % 3 === 1)), flat.length]).toEqual([0, 15, 0]);
});
test("a tube closed by hand has no slit", () => {
  const ring = (z: number) => Array.from({ length: 13 }, (_, i): Vec3 => [5 * Math.cos((i / 12) * 6.283), 5 * Math.sin((i / 12) * 6.283), z]),
    at = [...ring(0), ...ring(10)],
    [m] = free(
      faces(
        at,
        [...Array(12).keys()]
          .flatMap((i) => [[i, i + 1, i + 14, i + 13]])
          .concat([[...Array(12).keys()].reverse(), [...Array(12).keys()].map((i) => i + 13)]),
      ),
    );
  expect(m!.at.length / 3).toBe(24);
});

test("clash advice works when it is followed", () => {
  const big = (pos: Vec3): Mech => solo([{ name: "cuff", bone: "foreArm.L", shape: "box", color: "cream", size: [18, 8, 18], pos }]),
    say = (m: Mech) => validate(m, { library: lib }).warnings.filter((w) => w.includes('"cuff"') && w.includes("cuts"));
  let tried = 0;
  for (const x of [-3, 0]) {
    const lines = say(big([x, -7, 0]));
    for (const line of lines) {
      const add = line
        .match(/Add \[(.+?)\] to the "pos" of "cuff"/)?.[1]
        ?.split(",")
        .map(Number);
      if (!add) continue;
      tried++;
      const other = line.match(/into "(.+?)[#'"]/)![1]!,
        left = say(big([x + add[0]!, -7 + add[1]!, add[2]!])).filter((w) => w.includes(`"${other}`));
      expect(left).toEqual([]);
    }
  }
  expect(tried).toBeGreaterThan(0);
});

test("two bodies that share an edge are both turned to face out", () => {
  const box = (x: number) => new BoxGeometry(4, 4, 4).translate(x, x, 0),
    pair = mergeGeometries([box(0), box(4)]),
    index = pair.index!.array as Uint16Array;
  for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1]!, index[i]!]; // inside out
  const m = free(pair)[0]!,
    corner = (i: number) => new Vector3().fromArray(m.at as number[], m.tri[i]! * 3);
  let volume = 0;
  for (let i = 0; i < m.tri.length; i += 3) volume += corner(i).dot(corner(i + 1).cross(corner(i + 2))) / 6;
  expect(volume).toBeCloseTo(128, 0);
});
test("the open ends of a pipe get a lid", () => {
  const [pipe] = free(new TubeGeometry(new LineCurve3(new Vector3(0, 0, 0), new Vector3(0, 20, 0)), 4, 2, 10, false));
  expect(leaks(pipe!.at, pipe!.tri).share).toBeLessThan(0.01);
  expect(new Box3().setFromArray(pipe!.at as number[]).max.x).toBeLessThan(2.01); // a lid, not a thick wall
});
test("aim() points a part where it is told", () => {
  const way = new Vector3(0, 1, 0).applyEuler(new Euler(...(aim([1, 1, 0], [0, 0, 1]).map((d) => (d * Math.PI) / 180) as [number, number, number])));
  expect(way.distanceTo(new Vector3(1, 1, 0).normalize())).toBeLessThan(0.001);
});
test("two colours in one plane are told, and a shield that is cut in two", () => {
  const m = structuredClone(mech("kestrel")) as Mech;
  (m.parts as unknown[]).push(
    { name: "one", bone: "chest", shape: "box", color: "cream", size: [8, 8, 8], pos: [0, 6, 14] },
    { name: "two", bone: "chest", shape: "box", color: "teal", size: [4, 4, 8], pos: [0, 6, 14] },
  );
  m.slots = { "arm.L": "leaf-buckler" };
  m.mounts = { "arm.L": { pos: [0, 8, -4] } };
  const said = validate(m, { library: lib }).warnings;
  expect(said.some((w) => /"one" and "two".*flicker/.test(w))).toBe(true);
  const [, at] =
    /"leaf-buckler" is inside.*Set mounts: \{ "arm.L": \{ pos: \[(.*?)\]/.exec(said.find((w) => w.startsWith("As it stands")) ?? "") ?? [];
  m.mounts = { "arm.L": { pos: at!.split(",").map(Number) as unknown as Vec3 } };
  expect(validate(m, { library: lib }).warnings.some((w) => w.startsWith("As it stands"))).toBe(false);
});
test("a shield that left the arm and a weapon that hides the eyes are told", () => {
  const m = structuredClone(mech("dynast")) as Mech;
  m.mounts = { "arm.L": { pos: [-3, -2, 16] } };
  expect(validate(m, { library: lib }).warnings.some((w) => w.includes("does not touch the arm"))).toBe(true);
  const wall = structuredClone(lib.modules.furrow!);
  (wall.parts as unknown[]).push({ name: "wall", shape: "box", color: Object.keys(wall.palette)[0], size: [30, 4, 40], pos: [0, 0, 30] });
  const said = (furrow: typeof wall) =>
    validate(mech("kestrel"), {
      loadout: { base: "kestrel", slots: { "hand.R": "furrow" } },
      library: { ...lib, modules: { ...lib.modules, furrow } },
    }).warnings;
  expect(said(wall).some((w) => /"furrow" hides \d+% of the eyes/.test(w))).toBe(true);
  expect(said(lib.modules["sweep-oar"]!).some((w) => w.includes("of the eyes"))).toBe(false);
});
test("a module that meets many things gets one line: where to put its hardpoint", async () => {
  const { mounts: _, ...bare } = structuredClone(await load("loadouts", "stormstoop-kestrel")) as Loadout,
    lines = (l: Loadout) => validate(mech("kestrel"), { loadout: l, library: lib }).warnings.filter((w) => w.includes("cuts")),
    [line, ...rest] = lines(bare as Loadout),
    pos = /shoulder: \{ pos: \[(.*?)\].*more clashes/.exec(line!)![1]!.split(",").map(Number) as unknown as Vec3;
  expect(rest).toEqual([]);
  expect(lines({ ...(bare as Loadout), mounts: { shoulder: { pos } } })).toEqual([]);
});
test("a module that is a little too big is still tested in motion", () => {
  const m = structuredClone(lib.modules["talon-scythe"]!);
  (m.parts as unknown[]).push({ name: "far", shape: "box", color: Object.keys(m.palette)[0], size: [26, 8, 30], pos: [0, 0, -14] });
  const r = validate(mech("kestrel"), {
    loadout: { base: "kestrel", slots: { "hand.R": "talon-scythe" } },
    library: { ...lib, modules: { ...lib.modules, "talon-scythe": m } },
  });
  expect(r.errors.some((e) => e.includes("Too big"))).toBe(true);
  expect(r.warnings.some((w) => w.includes("cuts"))).toBe(true);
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

test("two colours in one plane are named wherever a camera can see them, and nowhere else", () => {
  const said = (edit: (parts: any[]) => void) => {
    const m = starter();
    edit(m.parts);
    return validate(m).warnings.filter((w) => /flicker/.test(w));
  };
  expect(said(() => {})).toEqual([]);
  // The end of a sleeve faces down at rest, and the camera when the arm bends. The forearm of the frame ends at -11.5.
  const cuff = said((parts) =>
    Object.assign(
      parts.find((p) => p.name === "gauntlet")!,
      { size: [11, 11, 12] },
    ),
  );
  expect(cuff).toHaveLength(1);
  expect(cuff[0]).toMatch(/"gauntlet" and the frame's "forearm".*0\.3u toward -y/);
  // A sole shows when the mech kneels. It may not go into the floor, so the other one has to go up.
  const sole = said((parts) => parts.push({ name: "tread", bone: "foot.L", shape: "box", size: [10, 3, 12], pos: [0, -6.5, 3], color: "main" }));
  expect(sole).toHaveLength(1);
  expect(sole[0]).toMatch(/"tread".*raise the bottom/);
  // The end of the frame's shin is always in the boot.
  expect(
    said((parts) =>
      Object.assign(
        parts.find((p) => p.name === "shinplate")!,
        { size: [13, 13, 14], pos: [0, -7, 0] },
      ),
    ),
  ).toEqual([]);
});

test("a corner of the arm that comes out through a thin shoulder plate is named, an arm that leaves a solid pad is not", () => {
  const said = (pad: Vec3, z: number) => {
    const m = starter();
    Object.assign(
      m.parts.find((p: any) => p.name === "pauldron"),
      { size: pad, pos: [6, -2, z] },
    );
    m.parts.push({ name: "bicep", bone: "upperArm.L", shape: "box", size: [6, 8, 11], pos: [1, -4, 0], color: "accent" });
    return validate(m).warnings.filter((w) => /comes out through/.test(w));
  };
  expect(said([18, 18, 9], 0)).toEqual([]);
  expect(said([18, 18, 2], 5).join()).toMatch(/"bicep" comes out through "pauldron" near \[/);
});

test("every robot has a head under its helmet, and none of it shows", () => {
  const skull = (m: Mech, options = {}) => {
    const mesh = buildMech(assemble(m, {}, lib), { onlyFrame: true, ...options }).pieces.frame!.mesh.geometry.getAttribute("position"),
      top = Array.from({ length: mesh.count }, (_, i) => mesh.getY(i) / 0.02);
    return Math.max(...top) - BONES.find((b) => b.name === "head")!.world[1];
  };
  for (const m of Object.values(lib.mechs)) expect([m.name, skull(m) > 14]).toEqual([m.name, true]);

  const small = starter(),
    helmet = small.parts.find((p: any) => p.name === "helmet");
  Object.assign(helmet, { size: [22, 20, 22], chamfer: 2, pos: [0, 12, 0] });
  expect(skull(starter())).toBeCloseTo(25, 1);
  expect(skull(small)).toBeLessThan(22); // the helmet ends there
  expect(validate(small, { motion: false }).warnings.join()).not.toMatch(/inner head/);
  Object.assign(helmet, { size: [10, 20, 8] });
  expect(validate(small, { motion: false }).warnings.join()).toMatch(/inner head shows through the helmet near \[/);

  const bald = { ...starter(), omitFrame: ["neck", "skull"] };
  expect(validate(bald).errors.join()).toMatch(/"skull" stays/);
  expect(validate({ ...starter(), omitFrame: ["nek"] } as any).errors.join()).toMatch(/no "nek".*"neck"/);
});
