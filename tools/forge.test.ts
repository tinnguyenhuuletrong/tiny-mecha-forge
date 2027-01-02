import { expect, setDefaultTimeout, test } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import {
  Box3,
  BoxGeometry,
  type BufferAttribute,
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
import { movesOf } from "../fx/events.ts";
import { assemble, buildMech, buildModule, expand, seat, solidGeometry } from "../src/build.ts";
import { aim, cut, faces, free, glb, hull, inlay, put, skin } from "../src/forge.ts";
import { bothOf } from "../src/modes.ts";
import { clipsOf, makeClips, sample } from "../src/moves.ts";
import { leaks } from "../src/leaks.ts";
import { BONES, HOLD_NAMES, SOLE, runtimeName } from "../src/skeleton.ts";
import { SIZES, SLOT_TYPES, slotNames } from "../src/slots.ts";
import type { Bone, Loadout, Mech, MeshPiece, Module, SlotName, Vec3 } from "../src/types.ts";
import { validate, validateModule, worldMatrices } from "../src/validate.ts";
import template from "../templates/mech.ts";
import { glb as exported } from "./export.ts";
import { about, follow } from "./advice.ts";
import { ROOT, library, load } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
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

test("no shared clip puts a foot through the floor, and standing clips keep one on it", () => {
  for (const [name, c] of Object.entries(clipsOf()))
    for (let i = 0; i <= 40; i++) {
      const m = worldMatrices(sample(c, (c.time * i) / 40));
      const low = Math.min(
        ...(["foot.L", "foot.R"] as Bone[]).flatMap((f) => [SOLE.toe, SOLE.heel].map((z) => new Vector3(0, SOLE.y, z).applyMatrix4(m[f]).y)),
      );
      expect(low, `${name} at ${i}/40`).toBeGreaterThan(-0.3);
      if (["idle", "walk", "slash", "sweep", "thrust", "chop", "shoot", "burst", "guard", "shutdown"].includes(name))
        expect(low, `${name} at ${i}/40`).toBeLessThan(0.6);
    }
});
test("loops close, and clips drive only shared bones", () => {
  const known = new Set(BONES.map((b) => runtimeName(b.name)));
  for (const clip of makeClips(assemble(mech("mantle"), {}, lib)))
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

test("a staff stands upright in every clip, in either hand", () => {
  for (const S of ["R", "L"] as const) {
    const a = assemble(
      mech("kestrel"),
      { base: "kestrel", slots: { "hand.R": "none", "arm.L": "none", [`hand.${S}`]: "cay-neu" } } as unknown as Loadout,
      lib,
    );
    for (const [name, c] of Object.entries(clipsOf(a)))
      for (let i = 0; i <= 10; i++) {
        const pole = new Vector3(0, 0, 1).transformDirection(worldMatrices(sample(c, (c.time * i) / 10))[`grip.${S}`]);
        expect(pole.y, `${S}, ${name} at ${i}/10`).toBeGreaterThan(["slash", "chop"].includes(name) ? 0.8 : 0.95);
        expect(pole.x * (S === "R" ? -1 : 1), `${S}, ${name} leans away from the face`).toBeGreaterThan(["slash", "chop"].includes(name) ? -0.5 : 0);
      }
  }
});
test("armour that goes into the floor in a clip is reported", () => {
  const bp = JSON.parse(JSON.stringify(mech("kestrel")));
  bp.parts.push({ name: "pole", bone: "hand.R", shape: "cyl", color: Object.keys(bp.palette)[0], r: 2, h: 40, pos: [0, -24, 0] });
  expect(validate(bp, { library: lib }).warnings.join()).toMatch(/"pole" cuts .* into the floor/);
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
test("a buried part is pointed out, a noted one is not", () => {
  const see = (depth: number, note?: string) => {
    const m = starter();
    m.parts.push({ name: "coin", bone: "chest", shape: "ball", color: Object.keys(m.palette)[0], size: [3, 3, 3], pos: [0, 8, depth], note });
    return validate(m, { motion: false }).warnings.join();
  };
  expect(see(0)).toMatch(/"coin" is \d+% inside/);
  expect(see(0, "the pilot")).not.toMatch(/"coin" is/);
  expect(validate(starter(), { motion: false }).hints).toEqual([]); // plain is no fault: only a picture can tell
});
test("a shield can be turned on its strap, a fist cannot", () => {
  const at = (rot: [number, number, number]) => seat({ slot: "arm.L", mount: { rot } });
  expect(new Vector3(0, 0, 1).transformDirection(at([0, 0, 0])).x).toBeCloseTo(Math.sin(Math.PI / 3));
  expect(new Vector3(0, 0, 1).transformDirection(at([0, -60, 0])).z).toBeCloseTo(1);
  const bad = { ...mech("kestrel"), mounts: { "hand.R": { rot: [0, 40, 0] as const } } };
  expect(validate(bad, { motion: false, library: lib }).errors.join()).toMatch(/fist cannot be/);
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
test("the advice for a part that floats says which way, and it is true", () => {
  const said = (pos: Vec3) => {
    const m = starter();
    m.parts.push({ name: "lost", bone: "head", shape: "box", size: [2, 2, 2], pos, color: "main" });
    return validate(m, { motion: false }).warnings.find((w) => w.includes('"lost') && w.includes("floats"));
  };
  for (const at of [
    [0, 60, 0],
    [40, 12, 0],
    [0, 12, -30],
  ] as Vec3[]) {
    const way = /Add \[(.*?)\] to the "pos" of "lost": tried/.exec(said(at)!)![1]!.split(",").map(Number);
    expect(said(at.map((x, i) => x + way[i]!) as unknown as Vec3)).toBeUndefined();
  }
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
    g = await new GLTFLoader().parseAsync(await exported(buildMech(a).object, a), ""),
    all = nodes(g.scene),
    called = (n: string) => all.some((o) => o.name === n);
  expect(g.animations.map((c) => c.name).sort()).toEqual(Object.keys(clipsOf(a)).sort());
  const info = movesOf(g.animations);
  expect(info.walk!.speed).toBeGreaterThan(0);
  expect(info.slash!.events!.find((e) => e.do === "hurt")!.at).toBeGreaterThan(0);
  expect(info.idle!.loop).toBe(true);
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
  // In a copy of the project: the other tests read its folders at the same time, and a design that comes and goes breaks them.
  const copy = mkdtempSync(`${tmpdir()}/forge-new-`);
  const run = (...a: string[]) => {
    const r = Bun.spawnSync(["bun", ...a], { cwd: copy });
    return { ok: r.success, text: r.stdout.toString() + r.stderr.toString() };
  };
  const made: string[] = [];
  try {
    const left = ["node_modules", ".git", "out", "dist", "docs", "website"];
    for (const f of readdirSync(ROOT)) if (!left.includes(f)) cpSync(ROOT + f, `${copy}/${f}`, { recursive: true });
    symlinkSync(realpathSync(`${ROOT}node_modules`), `${copy}/node_modules`, "dir");
    const { load } = (await import(`${copy}/tools/lib.ts`)) as typeof import("./lib.ts");
    const types = [...new Set(slotNames.map((s) => s.split(".")[0]!))];
    expect(types.sort()).toEqual(Object.keys(SLOT_TYPES).sort());
    for (const t of types.flatMap((k) => (k === "hand" ? HOLD_NAMES : [k])))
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
    rmSync(copy, { recursive: true, force: true });
  }
}, 60000);

test("a free shape may be anything, as wide as it likes, but closed and in known colours", () => {
  const head = (mesh: unknown, more = {}) => {
    const bp = starter();
    bp.parts.push({ name: "horn", bone: "head", shape: "free", color: "accent", mesh, ...more });
    return validate(bp, { motion: false }).errors.join("\n");
  };
  const ball = new SphereGeometry(16, 20, 12),
    hood = cut(ball, put(new BoxGeometry(22, 5, 20), [0, 0, 12]));
  expect(head(free([{ geometry: hood }, { geometry: ball, color: "#d4af37/metal" }]), { pos: [0, 15, 0] })).toBe("");
  expect(head(free(ball), { pos: [30, 15, 0] })).toBe("");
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
  // A list, and a short one: each thing that is in the way gets one line with one move, not a line for all it meets.
  const tried = validate(draft, { library: lib }).warnings.filter((w) => w.includes("tried, and it clears this and"));
  for (const culprit of ['the whole "tailwind"', 'the "pos" of "lump-foreArm.L"', 'the "pos" of "lump-upperLeg.L"'])
    expect(tried.filter((w) => w.includes(culprit)).length).toBe(1);
});
test("when the second fist has to move, the other clashes wait for it", () => {
  const m = starter(),
    pole = block({ name: "pole", fits: ["hand"], size: "L", hold: "blade", second: { at: [0, 0, 12] } });
  pole.parts = [
    { name: "bar", shape: "cyl", color: "main", r: 1.5, h: 60, axis: "z", pos: [0, 0, 8] },
    { name: "disc", shape: "cyl", color: "main", r: 6, h: 3, axis: "z", pos: [0, 0, 17] },
  ];
  m.slots = { "hand.R": "pole" };
  m.parts.push({ name: "lamp", bone: "chest", shape: "box", color: Object.keys(m.palette)[0], size: [6, 6, 12], pos: [10, 10, 14], mirror: true });
  const lines = validate(m, { library: { ...lib, modules: { ...lib.modules, pole } } }).warnings.filter((w) => w.includes(" cuts "));
  expect(lines[0]).toMatch(/Set second: \{ at:/);
  expect(lines.filter((w) => w.includes("The second fist moves already, for a line above")).length).toBe(lines.length - 1);
  expect(lines.length).toBeGreaterThan(1);
});
test("a weapon that cuts into the shoulder of its own arm is a fault, and the length that is told clears it", () => {
  const box = (back: number): Module["parts"] => [
      { name: "barrel", shape: "box", color: "main", size: [6, 6, 30 - back], pos: [0, 6, (30 + back) / 2] },
    ],
    // Pushed flat, a round butt is a disc: all of its rim counts.
    round = (back: number): Module["parts"] => [
      { name: "barrel", shape: "box", color: "main", size: [3, 3, 30 - back], pos: [0, 6, (30 + back) / 2] },
      { name: "butt", shape: "cyl", color: "main", r: 8, h: 2, axis: "z", sides: 48, pos: [0, 6, back + 1] },
    ],
    says = (name: string, slots: SlotName[], parts: Module["parts"]) => {
      const rifle = block({ name: "rifle", fits: ["hand"], size: "L", hold: "gun" });
      rifle.parts = [{ name: "grip", shape: "box", color: "main", size: [3, 8, 4] }, ...parts];
      return validate(
        { ...mech(name), slots: Object.fromEntries(slots.map((s) => [s, "rifle"])) },
        { library: { ...lib, modules: { ...lib.modules, rifle } } },
      ).warnings.filter((w) => /"rifle\/\w+'*" cuts [^"]+"[^"]*'?"/.test(w) && !w.includes("the floor"));
    };
  for (const [name, slots, parts] of [
    ["rookie", ["hand.R"], box],
    ["kestrel", ["hand.R", "hand.L"], box],
    ["cadenza", ["hand.L"], round],
  ] as [string, SlotName[], typeof box][]) {
    const z = says(name, slots, parts(-24)).flatMap((w) => /further back than z = (-\d+) in modules\/rifle.ts/.exec(w)?.[1] ?? [])[0];
    expect(z, name).toBeDefined();
    expect(says(name, slots, parts(+z!)), name).toEqual([]);
  }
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
  const big = (pos: Vec3): Mech => ({
      ...solo([{ name: "cuff", bone: "foreArm.L", shape: "box", color: "cream", size: [15, 8, 15], pos }]),
      slots: { "hand.R": "papercut" },
    }),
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
      const other = [...line.matchAll(/"([^"]+?)(#[^"]*)?"(?= cuts|\.)/g)].map((m) => m[1]!).find((n) => n !== "cuff")!,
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
  const said = (pad: Vec3, z: number, weapon?: string, refit = false) => {
    const m = starter();
    Object.assign(
      m.parts.find((p: any) => p.name === "pauldron"),
      { size: pad, pos: [6, -2, z] },
    );
    m.parts.push({ name: "bicep", bone: "upperArm.L", shape: "box", size: [6, 8, 11], pos: [1, -4, 0], color: "accent" });
    const slots = { "hand.R": weapon ?? "none" };
    if (!refit) m.slots = slots;
    return validate(m, { library: lib, loadout: refit ? { base: m.name, slots } : {} }).warnings.filter((w) => /comes out through/.test(w));
  };
  expect(said([18, 18, 9], 0)).toEqual([]);
  expect(said([18, 18, 2], 5)).toEqual([]); // only two hands on a weapon pull the arm in so far, and he has none
  expect(said([18, 18, 2], 5, "keystone").join()).toMatch(/"bicep" comes out through "pauldron" near \[/);
  // The refit gives him the weapon, and cannot move his armour.
  expect(said([18, 18, 2], 5, "keystone", true).join()).toMatch(/"bicep" comes out through "pauldron".*A refit cannot move armour/);
});

test("there is a head under a helmet, and none of it shows", () => {
  const skull = (m: Mech, options = {}) => {
    const mesh = buildMech(assemble(m, {}, lib), { onlyFrame: true, ...options }).pieces.frame!.mesh.geometry.getAttribute("position"),
      top = Array.from({ length: mesh.count }, (_, i) => mesh.getY(i) / 0.02);
    return Math.max(...top) - BONES.find((b) => b.name === "head")!.world[1];
  };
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

test("a robot is not clean when a part it wears is not, or when its head floats", () => {
  const loose: Module = {
      ...lib.modules.thermal!,
      parts: [...lib.modules.thermal!.parts, { name: "lost", shape: "ball", color: "cream", size: [3, 3, 3], pos: [0, -12, 20] }],
    },
    kestrel = lib.mechs.kestrel!,
    said = validate(
      { ...kestrel, slots: { "hand.R": "thermal" } },
      { motion: false, library: { ...lib, modules: { ...lib.modules, thermal: loose } } },
    ).warnings.join();
  expect(said).toMatch(/modules\/thermal\.ts: "thermal\/lost" floats/);
  const up = (p: Mech["parts"][number]) =>
    p.bone === "head" ? { ...p, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) + 14, p.pos?.[2] ?? 0] as const } : p;
  const floats = (omitFrame: Mech["omitFrame"]) =>
    validate({ ...kestrel, omitFrame, parts: kestrel.parts.map(up) }, { motion: false, library: lib }).warnings.join();
  expect(floats(["neck"])).toMatch(/The head floats: there are 16u of air/); // 2u as he is, and 14 more
  expect(floats([])).toMatch(/The head floats: there are 1?\du of air/); // a neck closes a part of it
});

test("every gun says where its shots start, and nothing of the gun is in the way", () => {
  const thermal = lib.modules.thermal!,
    said = (muzzles: Vec3[]) => validateModule({ ...thermal, muzzles }).warnings.join();
  expect(said(thermal.muzzles as Vec3[])).toBe("");
  expect(said([])).toMatch(/without a muzzle.*muzzles: \[\[/);
  expect(said([[0, 5.5, 10]])).toMatch(/goes through/);
  expect(validateModule({ ...lib.modules.rostrum!, muzzles: [] }).warnings.join()).toMatch(/without a muzzle/); // a sword, and the gun of a ship
});

test("a sign that sinks into a welded card is reported, though the card is made of two solids that overlap", () => {
  const bp = starter();
  bp.parts.push(
    {
      name: "card",
      bone: "chest",
      shape: "plate",
      outline: [
        [-6, 7],
        [6, 7],
        [6, -7],
        [-6, -7],
      ],
      depth: 1.2,
      pos: [0, 9, 12],
      weld: "breastplate",
      inset: { color: "eye", margin: 1.4, face: "front" },
      color: "second",
    },
    { name: "sign", bone: "chest", shape: "box", size: [5, 1.2, 1.2], pos: [0, 9, 10.8], color: "eye" },
  );
  expect(validate(bp, { motion: false }).warnings.join()).toMatch(/"sign" is \d+% inside other solids/);
});
test("the advice for a clash is true: followed, the clash is gone and nothing floats, also for a welded part", () => {
  const bearded = starter(),
    sealed = JSON.parse(JSON.stringify(lib.mechs.aerogram));
  bearded.parts.push(
    { name: "beard", bone: "head", shape: "box", size: [4, 16, 8], pos: [0, -2, 13.9], color: "second" },
    { name: "card", bone: "chest", shape: "box", size: [12, 18, 5], pos: [0, 9, 10.8], color: "second" },
  );
  sealed.parts.find((p: { name: string }) => p.name === "seal").pos[0] += 6;
  for (const [name, bp] of [
    ["beard", bearded],
    ["seal", sealed],
  ] as [string, Mech][]) {
    const cut = (w: string) => w.includes(" cuts ") && w.includes(`"${name}"`),
      before = validate(bp, { library: lib }).warnings;
    expect(before.join()).not.toMatch(/floats/);
    // Of more than one clash, the deepest comes first, and only its own is promised.
    const line = before.find(cut)!,
      by = new RegExp(`Add \\[(.+?)\\] to the "pos" of "${name}": tried`).exec(line)![1]!.split(", ").map(Number),
      moved = { ...bp, parts: bp.parts.map((p) => (p.name === name ? { ...p, pos: p.pos!.map((v, i) => v + by[i]!) as unknown as Vec3 } : p)) },
      pair = line.replace(/^In "[-\w]+" at [\d.]+s, | cuts [\d.]+u|\. Add .*/g, "");
    const after = validate(moved, { library: lib }).warnings;
    expect(after.map((w) => w.replace(/^In "[-\w]+" at [\d.]+s, | cuts [\d.]+u|\. (Add|No|Set) .*/g, ""))).not.toContain(pair);
    expect(after.join()).not.toMatch(/floats/);
  }
});
const shifted = (m: Mech, name: string, by: Vec3): Mech => ({
  ...m,
  parts: m.parts.map((p) => (p.name === name ? { ...p, pos: (p.pos ?? [0, 0, 0]).map((v, i) => v + by[i]!) as unknown as Vec3 } : p)),
});
// Both were found by `bun run advice`, which breaks good robots and does what the checker says.
test("the advice for a clash pushes no part into the others, where it would hardly show", () => {
  // The mask and the cheeks now meet the jacket, and a mask that moves covers the eyes.
  const bp = shifted(lib.mechs.barcarole!, "jacket", [0, 4, 0]),
    hidden = (list: string[]) => list.filter((w) => w.includes("hardly shows")).map((w) => w.split(" is ")[0]);
  const before = validate(bp, { library: lib }).warnings,
    tried = before.filter((w) => w.includes("tried, and it clears"));
  expect(tried.length).toBeGreaterThan(0);
  for (const line of tried) {
    const then = follow(bp, lib.modules, line)!;
    expect(hidden(validate(then.mech, { library: { mechs: lib.mechs, modules: then.modules } }).warnings)).toEqual(hidden(before));
  }
});
test("a part that meets many things gets one move for all of them, and no part gets two", () => {
  const bp = shifted(lib.mechs.dynast!, "elytron-lip", [0, 0, 6]);
  const before = validate(bp, { library: lib }).warnings,
    tried = before.filter((w) => w.includes("tried, and it clears")),
    names = tried.flatMap((w) => [.../the "pos" of ((?:"[^"]+"(?: and )?)+)/.exec(w)![1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  expect(tried.join()).toMatch(/"pos" of "elytron-lip": tried, and it clears this and \d more clashes of it/);
  expect(new Set(names).size).toBe(names.length);
  // So a person may do all of it at once: the moves do not add up.
  let now = { mech: bp, modules: lib.modules };
  for (const line of tried) now = follow(now.mech, now.modules, line)!;
  const after = validate(now.mech, { library: { mechs: lib.mechs, modules: now.modules } }).warnings.map(about);
  for (const line of tried) expect(after).not.toContain(about(line));
});
test("a welded part made again further along keeps its back on the body", () => {
  const bp = starter();
  bp.parts.push({ name: "card", bone: "chest", shape: "box", size: [12, 14, 3], pos: [0, 9, 11], weld: "breastplate", color: "second" });
  const card = expand(assemble(bp)).find((s) => s.id === "card")!,
    reach = (s: typeof card) => {
      const box = new Box3();
      for (const { geometry } of solidGeometry(s)) box.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as BufferAttribute));
      return [box.min.z, box.max.z];
    },
    [back, front] = reach(card),
    [newBack, newFront] = reach(card.remade!(new Vector3(0, 0, 2)));
  expect(Math.abs(newBack! - back!)).toBeLessThan(0.5);
  expect(newFront! - front!).toBeCloseTo(2, 1);
});
test("a refit cannot move the armour of its base, so the message names the file of the base", () => {
  const base = starter();
  base.name = "base";
  base.parts.push(
    { name: "beard", bone: "head", shape: "box", size: [6, 16, 6], pos: [0, -5, 15], color: "second" },
    { name: "card", bone: "chest", shape: "box", size: [16, 14, 6], pos: [0, 9, 13], color: "second" },
  );
  const refit = { name: "refit", title: "Refit", concept: "", base: "base", slots: {} } as unknown as Loadout;
  expect(validate(base, { loadout: refit, library: { ...lib, mechs: { ...lib.mechs, base } } }).warnings.join("\n")).toMatch(
    /Both are armour of base, and a refit cannot move it: mend it in mechs\/base\.ts/,
  );
});
test("armour that is off the body before the fold begins: the advice is its place, not its route", () => {
  const mantle = lib.mechs.mantle!,
    off = {
      ...mantle,
      parts: mantle.parts.map((p) =>
        p.bone === "skirtB" ? { ...p, weld: undefined, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) - 4, (p.pos?.[2] ?? 0) - 14] as const } : p,
      ),
    } as Mech,
    said = validate(off, { library: lib })
      .warnings.filter((w) => w.includes("armour on skirtB"))
      .join();
  expect(said).toMatch(/u off when he stands, so no route can help: change the "pos"/);
});
test("a free shape with one wrong point on one side is reported where its mesh has it, and the even one is not", () => {
  const ball = (dent: boolean) => {
    const g = new SphereGeometry(8, 16, 12),
      at = g.getAttribute("position");
    if (dent) for (let i = 0; i < at.count; i++) if (at.getX(i) > 5 && Math.abs(at.getY(i)) < 1) at.setX(i, 2);
    const bp = starter();
    bp.parts.push({ name: "orb", bone: "head", shape: "free", pos: [0, 30, 0], rot: [90, 0, 0], color: "second", mesh: free(g) });
    return validate(bp, { motion: false }).hints!.join();
  };
  const near = /its mesh near \[(-?\d+), (-?\d+), (-?\d+)\] is not like \[(-?\d+)/.exec(ball(true))!.slice(1).map(Number);
  expect([Math.abs(near[0]!), near[1]]).toEqual([8, 0]);
  expect(near[3]).toBe(-near[0]!);
  expect(ball(false)).not.toMatch(/its mesh near/);
});
test("a cloth and the inlay on it move together", () => {
  const cloth = new BoxGeometry(12, 14, 4),
    bp = starter();
  bp.parts.push(
    { name: "cloth", bone: "chest", shape: "free", pos: [0, 9, 12], color: "second", mesh: free(cloth) },
    { name: "hem", bone: "chest", shape: "free", pos: [0, 9, 12], color: "eye", mesh: free(inlay(cloth, new BoxGeometry(40, 3, 40))) },
    { name: "beard", bone: "head", shape: "box", size: [4, 14, 4], pos: [0, -4, 15], color: "second" },
  );
  const advice = validate(bp).warnings.filter((w) => /tried/.test(w) && /to the "pos" of "(cloth|hem)/.test(w));
  for (const w of advice) expect(w).toContain('"cloth" and "hem"');
  expect(advice.length).toBeGreaterThan(0);
});
test("free parts that only lack a pos are not one thing", () => {
  const box = (w: number, h: number, d: number, y: number, z: number) => free(new BoxGeometry(w, h, d).translate(0, y, z)),
    bp = starter();
  bp.parts.push(
    { name: "cloth", bone: "chest", shape: "free", color: "second", mesh: box(12, 18, 5, 9, 10.8) },
    { name: "pack", bone: "chest", shape: "free", color: "second", mesh: box(12, 10, 6, 9, -10) },
    { name: "beard", bone: "head", shape: "box", size: [4, 16, 8], pos: [0, -2, 13.9], color: "second" },
  );
  const line = validate(bp).warnings.find((w) => w.includes('"beard" cuts') && w.includes("cloth"))!;
  expect(line).toMatch(/tried/);
  expect(line).not.toMatch(/pack/);
});
