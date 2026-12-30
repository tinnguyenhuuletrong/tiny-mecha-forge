// The moves: who gets which, and what a game is told about them.
import { expect, setDefaultTimeout, test } from "bun:test";
import { AnimationMixer, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { type Assembly, assemble, buildMech, expand, solidGeometry } from "../src/build.ts";
import { CLIPS } from "../src/clips.ts";
import { strikeOf } from "../src/facts.ts";
import { clipsOf, makeClips, sample } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { floats } from "../src/shapes.ts";
import { SLOTS, SLOT_TYPES } from "../src/slots.ts";
import type { Bone, Loadout, SlotName } from "../src/types.ts";
import { worldMatrices } from "../src/validate.ts";
import { glb } from "./export.ts";
import { library, load, names } from "./lib.ts";

setDefaultTimeout(60_000);
const lib = await library(),
  refits = await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n))),
  robots = [...Object.values(lib.mechs).map((m) => assemble(m, {}, lib)), ...refits.map((l) => assemble(lib.mechs[l.base]!, l, lib))],
  kestrel = (slots: Loadout["slots"]) => assemble(lib.mechs.kestrel!, { slots: { arm: "none", hand: "none", ...slots } }, lib),
  attacks = (a: Assembly) => Object.entries(clipsOf(a)).filter(([, c]) => c.group === "Attack").map(([n]) => n); // prettier-ignore
const triples = (n: ArrayLike<number>) => Array.from({ length: n.length / 3 }, (_, i) => new Vector3(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]));
/** Plays the baked move as a game does, and returns which way a barrel points at each time. */
function barrel(a: Assembly, name: string, times: number[], from: string) {
  const { object } = buildMech(a),
    mixer = new AnimationMixer(object);
  mixer.clipAction(makeClips(a).find((c) => c.name === name)!).play();
  return times.map((t) => {
    mixer.setTime(t);
    object.updateMatrixWorld(true);
    return object.getObjectByName(from)!.getWorldDirection(new Vector3());
  });
}

test("a robot has the moves that fit what he carries, and no others", () => {
  expect(attacks(kestrel({ "hand.R": "ember-saber", "arm.L": "gong-shield" }))).toEqual(["slash", "sweep", "thrust", "chop"]);
  expect(attacks(kestrel({ "hand.R": "thermal" }))).toEqual(["shoot", "burst"]);
  expect(attacks(kestrel({ "hand.R": "cay-neu" }))).toEqual(["slash", "chop"]); // a staff stays upright
  const pod = kestrel({ shoulder: "rocket-pod" });
  expect(attacks(pod)).toEqual(["launch"]);
  expect(new Set(clipsOf(pod).launch!.shots!.map((s) => s.from)).size).toBe(Object.values(pod.guns).reduce((n, k) => n + k, 0)); // every barrel
  expect(attacks(kestrel({ "hand.R": "papercut" }))).not.toContain("shoot"); // its muzzle is for the ship
  expect(attacks(kestrel({}))).toEqual([]);
  expect(Object.keys(clipsOf()).sort()).toEqual(Object.keys(CLIPS).sort()); // any robot: the shared file has them all
});
test("every gun on every robot has a move that fires it, from a muzzle that is there", () => {
  for (const a of robots) {
    const nodes = new Set<string>();
    buildMech(a).object.traverse((o) => o.name.startsWith("muzzle_") && nodes.add(o.name));
    const fired = Object.values(clipsOf(a)).flatMap((c) => c.shots ?? []);
    for (const { from } of fired) expect(nodes.has(from), `${a.name}: ${from}`).toBe(true);
    for (const slot of Object.keys(a.guns) as SlotName[]) {
      const { form } = SLOT_TYPES[SLOTS[slot].type];
      if (form && !a.modes?.[form]) continue; // it never takes that form
      if (slot === "hand.L" && a.guns["hand.R"]) continue; // the right one fires
      expect(
        fired.some((s) => s.from === `muzzle_${slot.replace(".", "_")}_0`),
        `${a.name}: nothing fires ${slot}`,
      ).toBe(true);
    }
  }
});
test("a gun is level and points ahead when it fires, in either hand, in both, and on a ship or a tank", () => {
  const left = kestrel({ "hand.L": "thermal" });
  expect(clipsOf(left).shoot!.shots).toEqual([{ at: 0.267, from: "muzzle_hand_L_0" }]);
  for (const a of [left, ...["kestrel", "testudo", "tako", "pepper-stoker", "regatta-lantern"].map((n) => robots.find((r) => r.name === n)!)])
    for (const [name, c] of Object.entries(clipsOf(a)))
      if (name !== "launch")
        for (const { at, from } of c.shots ?? [])
          for (const way of barrel(a, name, [at, at + 1 / 60], from))
            // a game may be a frame late
            expect(way.z, `${a.name}, ${name} at ${at}`).toBeGreaterThan(Math.cos((3 * Math.PI) / 180));
});
test("a blade in the left hand cuts with the left hand, as in a mirror", () => {
  const facts = (S: "L" | "R") => {
    const a = kestrel({ [`hand.${S}`]: "spanner" });
    return Object.fromEntries(Object.entries(clipsOf(a)).flatMap(([n, c]) => (c.strikes ? [[n, strikeOf(a, c)!]] : [])));
  };
  const [L, R] = [facts("L"), facts("R")];
  expect(Object.keys(L)).toEqual(["slash", "sweep", "thrust", "chop"]);
  for (const [n, { reach, arc }] of Object.entries(L)) {
    expect(reach, n).toBeCloseTo(R[n]!.reach, 1);
    expect(Math.abs(arc[0] + R[n]!.arc[1]), n).toBeLessThan(4);
  }
});
test("dodge-left goes to the left, whatever he holds and in whichever hand", () => {
  for (const slots of [{}, { "hand.L": "thermal" }, { "hand.R": "tide-scythe" }, { "hand.L": "tide-scythe" }]) {
    const c = clipsOf(kestrel(slots));
    expect(sample(c["dodge-left"]!, 0.2).at.hips!.x, JSON.stringify(slots)).toBeGreaterThan(1);
    expect(sample(c["dodge-right"]!, 0.2).at.hips!.x, JSON.stringify(slots)).toBeLessThan(-1);
  }
});
test("a thrust reaches farther than a cut, and a blow lands while it hurts", () => {
  for (const a of robots) {
    const c = clipsOf(a);
    if (!c.thrust) continue;
    expect(strikeOf(a, c.thrust)!.reach, a.name).toBeGreaterThan(strikeOf(a, c.slash!)!.reach);
    expect(Math.abs(strikeOf(a, c.thrust)!.arc[0]), a.name).toBeLessThan(35); // straight ahead
  }
  for (const [name, c] of Object.entries(CLIPS)) {
    if (!c.needs) continue;
    for (const { hit, danger, free, time, shots } of [c, ...Object.values(c.both ?? {})]) {
      expect(danger ? danger[0] < hit! && hit! < danger[1] : shots!.length > 0, name).toBe(true);
      expect(free! > (danger?.[1] ?? shots!.at(-1)!) && free! < time, name).toBe(true);
    }
  }
});
test("a heavy weapon goes up slowly and comes down fast", () => {
  /** How fast the far end moves, in u for each frame, on the way up and in the fall. */
  const speeds = (name: string, move: string) => {
    const a = robots.find((r) => r.name === name)!,
      c = clipsOf(a)[move]!,
      blade = expand(a)
        .filter((s) => s.slot === "hand.R")
        .flatMap((s) => solidGeometry(s).flatMap(({ geometry }) => triples(floats(geometry)).map((p) => ({ p, bone: s.bone })))),
      place = ({ p, bone }: (typeof blade)[number], t: number) => p.clone().applyMatrix4(worldMatrices(sample(c, t))[bone]),
      at = worldMatrices(sample(c, c.hit!)),
      tip = blade.reduce((x, y) => (far(y, at) > far(x, at) ? y : x)),
      steps = Array.from({ length: Math.round(c.hit! * FPS) }, (_, i) => place(tip, i / FPS).distanceTo(place(tip, (i + 1) / FPS)));
    return { lift: Math.max(...steps.slice(0, -5)), fall: Math.max(...steps.slice(-4)), hit: c.hit! };
  };
  const far = ({ p, bone }: { p: Vector3; bone: Bone }, m: ReturnType<typeof worldMatrices>) => {
    const { x, z } = p.clone().applyMatrix4(m[bone]);
    return Math.hypot(x, z);
  };
  const light = speeds("caboose", "chop");
  for (const name of ["lantern", "sastruga"]) {
    const heavy = speeds(name, "chop");
    expect(heavy.fall / heavy.lift, name).toBeGreaterThan(4);
    expect(heavy.lift, name).toBeLessThan(light.lift);
    expect(heavy.hit, name).toBeGreaterThan(light.hit * 1.5);
  }
});
test("what a ship or a tank does starts and ends on its own pose, and its wheels stay on the ground", () => {
  for (const n of ["tako", "regatta-lantern"]) {
    const clips = clipsOf(robots.find((r) => r.name === n)!);
    for (const form of ["ship", "tank"] as const) {
      const own = Object.entries(clips).filter(([, c]) => c.group === form);
      if (!own.length) continue;
      const rest = worldMatrices(sample(clips[form]!, 0));
      for (const [name, c] of own.filter(([k]) => !/^(to|from)-/.test(k))) {
        for (const t of [0, c.time]) {
          const m = worldMatrices(sample(c, t));
          for (const b of ["hips", "head", "back", `${form}-gun`] as Bone[])
            for (const [i, v] of m[b].elements.entries())
              expect(Math.abs(v - rest[b].elements[i]!), `${n}, ${name} at ${t}: ${b}`).toBeLessThan(0.05);
        }
        for (let i = 0; i <= 12; i++) {
          const m = worldMatrices(sample(c, (c.time * i) / 12));
          for (const b of ["tank-wheel.L", "tank-wheel.R"] as Bone[]) if (form === "tank") expect(m[b].elements[13], name).toBeCloseTo(0);
        }
      }
    }
  }
});
test("the file tells a game all of it", async () => {
  const a = robots.find((r) => r.name === "regatta-lantern")!,
    { scene, animations } = await new GLTFLoader().parseAsync(await glb(buildMech(a).object, a), "");
  let facts: Record<
    string,
    { form?: string; hit?: number; free?: number; reach?: number; arc?: number[]; danger?: number[]; shots?: { from: string }[] }
  > = {};
  scene.traverse((o) => {
    if (o.userData.clips) facts = o.userData.clips;
  });
  expect(Object.keys(facts).sort()).toEqual(animations.map((c) => c.name).sort());
  expect(facts.thrust).toMatchObject({ hit: 0.633, free: 1.033, danger: [0.6, 0.9] });
  expect(facts.thrust!.reach).toBeGreaterThan(1);
  expect(facts.thrust!.arc).toHaveLength(2);
  expect(facts["ship-fire-side"]!.shots!.map((s) => s.from)).toEqual([
    "muzzle_ship-side-gun_L_0",
    "muzzle_ship-side-gun_R_0",
    "muzzle_ship-side-gun_L_1",
    "muzzle_ship-side-gun_R_1",
  ]);
  for (const { from } of Object.values(facts).flatMap((f) => f.shots ?? [])) expect(scene.getObjectByName(from), from).toBeDefined();
  // The recipe of docs/guides/use-in-a-game.md
  const choices = (metres: number, form?: string) =>
    Object.keys(facts).filter((n) => facts[n]!.form === form && (facts[n]!.shots || facts[n]!.reach! > metres));
  expect(choices(1.8)).toEqual(["thrust"]);
  expect(choices(1)).toEqual(["slash", "sweep", "thrust", "chop"]);
  expect(choices(20, "ship")).toEqual(["ship-fire", "ship-fire-side"]);
});
