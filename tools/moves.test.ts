// The moves: who gets which, and what a game is told about them.
import { expect, setDefaultTimeout, test } from "bun:test";
import { AnimationMixer, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { type Assembly, assemble, buildMech, expand, solidGeometry } from "../src/build.ts";
import { CLIPS } from "../src/clips.ts";
import { movesOf } from "../fx/events.ts";
import { strikeOf } from "../src/facts.ts";
import { clipsOf, makeClips, sample } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { floats } from "../src/shapes.ts";
import type { Bone, Loadout } from "../src/types.ts";
import { validate, worldMatrices } from "../src/validate.ts";
import { glb } from "./export.ts";
import { assembled, find, library } from "./lib.ts";

setDefaultTimeout(60_000);
const lib = await library(),
  // Good examples of each kind. Every robot by itself is tested in tools/designs.test.ts.
  robots = await Promise.all(
    ["kestrel", "testudo", "tako", "caboose", "lantern", "sastruga", "pepper-stoker", "regatta-lantern"].map(async (n) => {
      const f = await find(n);
      if (f.kind === "module") throw new Error(`${n} is no robot`);
      return assembled(f, lib);
    }),
  ),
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
test("a great move belongs to one", () => {
  const great = (n: string) => Object.entries(clipsOf(robots.find((r) => r.name === n)!)).flatMap(([c, { group }]) => (group === "Skill" ? [c] : [])); // prettier-ignore
  expect(great("sastruga")).toEqual(["stomp"]);
  expect(great("kestrel")).toEqual(["open"]);
  const plain = { ...lib.mechs.sastruga!, name: "x", effects: [] };
  expect(validate(plain, { library: lib }).errors.join()).toContain('nothing is seen in "stomp"');
  expect(validate({ ...plain, skill: { move: "dance" as "stomp", title: "" } }, { library: lib }).errors.join()).toMatch(
    /Use stomp, call, whirl, open/,
  );
});
test("an open hand shoots: the palm looks straight ahead as long as the ray burns, and two palms shoot together", () => {
  const one = kestrel({ "hand.L": "hex-palm" }),
    both = kestrel({ hand: "hex-palm" });
  expect(attacks(one)).toEqual(["palm"]);
  expect(clipsOf(one).palm!.shots!.map((s) => s.from)).toEqual(["muzzle_hand_L_0"]);
  expect(attacks(both)).toEqual(["palm", "palm-both"]);
  expect(
    clipsOf(both)
      ["palm-both"]!.shots!.map((s) => s.from)
      .sort(),
  ).toEqual(["muzzle_hand_L_0", "muzzle_hand_R_0"]);
  for (const name of attacks(both))
    for (const { at, from } of clipsOf(both)[name]!.shots!)
      for (const way of barrel(both, name, [at, at + 0.2, at + 0.44], from)) expect(way.z, `${name} ${from}`).toBeGreaterThan(0.99);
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
test("a blow lands while it hurts", () => {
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
  const moves = movesOf(animations),
    shots = (move: string) => moves[move]!.events!.flatMap((e) => (e.do === "shot" ? e.from : []));
  expect(moves.thrust!.events).toMatchObject([{ do: "hurt", how: "fan", at: 0.633, share: 1 }, { do: "free", at: 1.033 }]); // prettier-ignore
  const [thrust] = moves.thrust!.events as unknown as [{ reach: number; arc: number[] }];
  expect(thrust.reach).toBeGreaterThan(1);
  expect(thrust.arc).toHaveLength(2);
  expect(shots("ship-fire-side")).toEqual([
    "muzzle_ship-side-gun_L_0",
    "muzzle_ship-side-gun_R_0",
    "muzzle_ship-side-gun_L_1",
    "muzzle_ship-side-gun_R_1",
  ]);
  for (const from of Object.keys(moves).flatMap((m) => (moves[m]!.events ?? []).flatMap((e) => ("from" in e ? e.from : [])))) expect(scene.getObjectByName(from), from).toBeDefined(); // prettier-ignore
  // The recipe of docs/guides/use-in-a-game.md
  const choices = (metres: number, form?: string) =>
    Object.keys(moves).filter(
      (n) =>
        moves[n]!.form === form &&
        moves[n]!.events?.some((e) => e.do === "shot" || (e.do === "hurt" && (e.how === "ray" || (e.how === "fan" && e.reach > metres)))),
    );
  expect(choices(1.8)).toEqual(["thrust", "chop", "whirl"]); // two of them with the light of his lamp
  expect(choices(1)).toEqual(["slash", "sweep", "thrust", "chop", "whirl"]);
  expect(choices(20, "ship")).toEqual(["ship-fire", "ship-fire-side"]);
});
