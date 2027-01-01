// The checks of a form: does the folded robot read as a ship or a tank, and does every part get there without harm?
import * as THREE from "three";
import { type Chunk, solidGeometry } from "./build.ts";
import { latestStart, toForm } from "./flight.ts";
import { LIMITS } from "./limits.ts";
import type { Lump } from "./mass.ts";
import {
  GROUP,
  type Measured,
  PAIRS,
  type Posed,
  type Say,
  apart,
  axesOf,
  boxOf,
  gapOf,
  hides,
  meet,
  overlap,
  piecesOf,
  plainId,
  shown,
  sunk,
} from "./measure.ts";
import { type Formed, modeAt, modeBones, turretOf, worldMatrices } from "./modes.ts";
import { modeClips, sample } from "./moves.ts";
import { floats } from "./shapes.ts";
import { BONE, isFormBone } from "./skeleton.ts";
import { SLOT_TYPES } from "./slots.ts";
import type { ArmourBone, Bone, Fold, FormName, Mode, Vec3 } from "./types.ts";

type Nest = { a: Measured; b: Measured; depth: number; more: number };
/** Limbs that end up inside each other in a form: for each two of them the deepest place, and how many more there are. */
function nested(solids: Measured[], m: ReturnType<typeof worldMatrices>) {
  const by: Record<string, { s: Measured; pts: THREE.Vector3[]; box: THREE.Box3; axes: THREE.Vector3[] }[]> = {},
    out = new Map<string, Nest>();
  for (const s of solids) {
    const g = GROUP(s.bone);
    if (!g || s.frame || hides(s)) continue;
    const pts = s.pts.map((p) => p.clone().applyMatrix4(m[s.bone]));
    (by[g] ??= []).push({ s, pts, box: boxOf(pts), axes: axesOf(m[s.bone]) });
  }
  for (const [ga, gb] of PAIRS)
    if (ga !== "head")
      for (const A of by[ga] ?? [])
        for (const B of by[gb] ?? []) {
          if (!A.box.intersectsBox(B.box)) continue;
          const { axis, depth } = overlap(A, B);
          if (!axis || depth <= 5 || !meet(A.s, A, m[A.s.bone], B.s, B, m[B.s.bone])) continue;
          const k = `${ga}|${gb}`,
            was = out.get(k),
            more = was ? was.more + 1 : 0;
          out.set(k, was && was.depth >= depth ? { ...was, more } : { a: A.s, b: B.s, depth, more });
        }
  return out;
}
/** The shortest slide of one bone that takes these two limbs apart and puts no others together. */
function apartBy(form: FormName, mode: Mode, solids: Measured[], limbs: Map<string, Nest>, k: string) {
  const { a, b } = limbs.get(k)!,
    all = modeBones(form, mode),
    // The other side is a mirror, unless it was written by hand.
    own = (x: string) => (x.endsWith(".R") && !mode.bones?.[x as ArmourBone] ? x.replace(".R", ".L") : x),
    chain = (x: string) => [x, x.replace(/^(foot|lowerLeg)/, "upperLeg").replace(/^(hand|foreArm)/, "upperArm")],
    bones = [...new Set([a.bone, b.bone].flatMap(chain).map(own))].filter((x) => all[x as Bone]) as Bone[];
  for (const far of [2, 4, 6, 8, 11])
    for (const bone of bones)
      for (const i of [0, 1, 2])
        for (const by of [far, -far]) {
          const pos = all[bone]!.pos.map((v, n) => +(n === i ? v + by : v).toFixed(1)) as unknown as Vec3,
            now = nested(
              solids,
              worldMatrices(modeAt(form, { ...mode, bones: { ...mode.bones, [bone]: { ...mode.bones?.[bone as ArmourBone], pos } } })),
            );
          if (!now.has(k) && [...now.keys()].every((o) => limbs.has(o))) return { bone, pos };
        }
  return null;
}
/** Does the folded mech read as the other thing? */
export function checkMode(form: FormName, mode: Formed, solids: Measured[], body: Lump[], warn: Say) {
  const m = worldMatrices(modeAt(form, mode)),
    say: Say = (t) => warn(`Mode "${form}": ${t}`);
  const put = solids
    .filter((s) => !hides(s))
    .map((s) => {
      const pts = s.pts.map((p) => p.clone().applyMatrix4(m[s.bone]));
      return { s, pts, box: boxOf(pts), axes: axesOf(m[s.bone]) };
    });
  const armour = put.filter((p) => !p.s.gear),
    all = put.reduce((b, p) => b.union(p.box), new THREE.Box3()),
    z = all.getSize(new THREE.Vector3());
  const [wide, tall, long] = z.toArray().map(Math.round) as [number, number, number];
  let drags = false;
  if (form === "ship") {
    if (long < tall * 1.6)
      say(
        `it is ${long}u long but ${tall}u tall, so it still reads as a robot lying down. Flatten it: length should be 1.6 times the height or more.`,
      );
  } else {
    // The top gun and a horn may stick out; the body has to lie low and wide.
    const hull = armour.reduce((b, p) => b.union(p.box), new THREE.Box3()),
      lowest = armour.reduce((a, b) => (b.box.min.y < a.box.min.y ? b : a)).s,
      low = hull.min.y,
      { pos } = modeBones(form, mode).hips!;
    drags = low < 1;
    if (drags)
      say(
        `the body drags on the ground: "${plainId(lowest)}" on ${lowest.bone} is at y = ${low.toFixed(1)}. If only this part hangs low, fold ${lowest.bone} up. If the whole body does, raise it: hips: { pos: [${pos[0]}, ${Math.ceil(pos[1] + 3 - low)}, ${pos[2]}] }.`,
      );
    if (hull.max.y > Math.max(wide, long))
      say(
        `the body is ${Math.round(hull.max.y)}u high, and the tank only ${wide}u wide and ${long}u long, so it reads as a robot that sits. Fold down what stands up.`,
      );
  }

  // Look from dead ahead: what does the eye meet? A face there gives the trick away.
  const seen: Record<string, number> = {},
    a = new THREE.Vector3(),
    dir = new THREE.Vector3(0, 0, -1),
    hit = new THREE.Vector3(),
    N = 15;
  let hits = 0;
  const front = armour.reduce((b, p) => b.union(p.box), new THREE.Box3());
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      a.set(-16 + (32 * (i + 0.5)) / N, front.min.y + ((front.max.y - front.min.y) * (j + 0.5)) / N, 300);
      const ray = new THREE.Ray(a, dir);
      let best = -Infinity,
        who: Measured | null = null;
      for (const p of armour) {
        if (!ray.intersectBox(p.box, hit)) continue;
        if (hit.z > best) {
          best = hit.z;
          who = p.s;
        }
      }
      if (who) {
        hits++;
        seen[who.slot] = (seen[who.slot] ?? 0) + 1;
      }
    }
  const lead = Object.entries(seen).sort((x, y) => y[1] - x[1])[0]?.[0],
    want = mode.nose;
  if (form === "ship" && !want && (seen.head ?? 0) / hits > 0.35)
    say(
      `the robot's head is ${Math.round((seen.head / hits) * 100)}% of the view from ahead. Slide a cowl over it (often "back" or "chest"), tuck it in, or say "nose": "head" if it is meant to be the figurehead.`,
    );

  // Its own moves must not go through the ground.
  let sunk: { by: number; s?: Measured; clip: string } = { by: 0, clip: "" };
  for (const [clip, c] of Object.entries(modeClips({ modes: { [form]: mode }, body: () => body })).filter(([k]) => !/^(to|from)-/.test(k)))
    for (let i = 0; i <= 12; i++) {
      const M = worldMatrices(sample(c, (c.time * i) / 12));
      for (const { s } of put) {
        const low = Math.min(...s.pts.map((p) => p.clone().applyMatrix4(M[s.bone]).y));
        if (-low > sunk.by) sunk = { by: -low, s, clip };
      }
    }
  if (sunk.s && sunk.by > 1 && !drags)
    say(
      `in "${sunk.clip}", "${plainId(sunk.s)}" on ${sunk.s.bone} goes ${sunk.by.toFixed(1)}u through the ground. ${
        form === "ship"
          ? `Let him fly higher: hips: { pos: [${modeBones(form, mode)
              .hips!.pos.map((v, i) => (i === 1 ? Math.ceil(v + sunk.by) : v))
              .join(", ")}] }${sunk.s.gear ? ", or give him a smaller part" : ""}.`
          : sunk.s.gear
            ? "Give him a smaller part, or move its place with mounts."
            : `Fold ${sunk.s.bone} higher.`
      }`,
    );

  const told = new Set<Chunk>();
  for (const p of put)
    if (isFormBone(p.s.bone) && p.s.chunk.module?.muzzles?.length && p.s.chunk.at && !told.has(p.s.chunk)) {
      told.add(p.s.chunk);
      const d = new THREE.Vector3(0, 0, 1).transformDirection(m[p.s.bone].clone().multiply(p.s.chunk.at));
      if (d.z < 0.7)
        say(
          `"${p.s.gear}" on ${p.s.slot} points ${Math.abs(d.y) > 0.7 ? (d.y > 0 ? "up" : "down") : d.z < -0.7 ? "backward" : "sideways"}; guns should face forward. Turn it: mounts: { "${p.s.slot}": { rot: [...] } }, degrees.`,
        );
    }

  // Pieces may nest, but limbs must not end up inside each other. One line for two limbs: four plates that meet are one fault.
  const limbs = nested(solids, m),
    pairs = new Map([...limbs].sort((x, y) => x[1].depth - y[1].depth).map((l) => [`${plainId(l[1].a)}|${plainId(l[1].b)}`, l])); // left and right are one fault
  for (const [k, w] of [...pairs.values()].reverse().slice(0, 4)) {
    const slide = apartBy(form, mode, solids, limbs, k);
    say(
      `"${w.a.id}" ends ${w.depth.toFixed(1)}u inside "${w.b.id}"${w.more ? ` (and ${w.more} more like it between these two limbs)` : ""}. ${
        slide
          ? `Give ${slide.bone} pos: [${slide.pos.join(", ")}]: tried, and it clears ${w.more ? "them all" : "this"}.`
          : `No short slide clears it: turn ${w.a.bone} away, or make one of the two smaller.`
      }`,
    );
  }
  // What the form adds: it has to sit on the body, and it has to show.
  const added = Map.groupBy(
      put.filter((p) => isFormBone(p.s.bone)),
      (p) => p.s.slot,
    ),
    skin = armour.map(({ s }) => solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry.applyMatrix4(m[s.bone]))]));
  for (const [slot, parts] of added) {
    if (slot.startsWith("tank-wheel") && Math.abs(parts[0]!.s.chunk.at!.elements[12]!) < 1) {
      say(
        `"${parts[0]!.s.gear}" on ${slot} found no hull at its side, so it stands under the middle. Lower the body (hips pos y), or hang armour beside the hips.`,
      );
      continue;
    }
    // Only a gap wider than the limit is told, so the search ends at the first pair that is nearer.
    let gap = Infinity;
    near: for (const p of parts)
      for (const b of armour) {
        gap = Math.min(gap, apart(p, b));
        if (gap <= LIMITS.loose) break near;
      }
    const name = `"${parts[0]!.s.gear}" on ${slot}`;
    if (gap > LIMITS.loose) say(`${name} hangs in the air, ${gap.toFixed(1)}u from the body. Give it a longer foot, or put armour under it.`);
    const home = m[parts[0]!.s.bone].clone().invert(),
      hull = skin.map((t) => {
        const pts = Array.from({ length: t.length / 3 }, (_, i) => new THREE.Vector3().fromArray(t, i * 3).applyMatrix4(home));
        return { tris: pts.flatMap((p) => p.toArray()), box: boxOf(pts) };
      }),
      open = parts.reduce((sum, p) => sum + shown(p.s, hull), 0) / parts.length;
    if (open < LIMITS.sunk)
      say(
        `${name} is ${Math.round((1 - open) * 100)}% inside the body, so it hardly shows. Make it bigger or taller, or slide it along the hull to a place with less armour: mounts: { "${slot}": { pos: [...] } }.`,
      );
  }
  if (form === "tank") checkTurn(put, mode, m, say);
  checkChange(form, mode, solids, body, say);
  // Where the big parts are now, so that shapes on different bones can be made to meet without sums by hand.
  const at: Record<string, string> = {};
  for (const p of put
    .filter((p) => !p.s.frame && !p.s.mirrored)
    .toSorted((a, b) => b.box.getSize(new THREE.Vector3()).length() - a.box.getSize(new THREE.Vector3()).length())
    .slice(0, 8))
    at[p.s.id] = (["x", "y", "z"] as const).map((k) => `${k} ${p.box.min[k].toFixed(0)}..${p.box.max[k].toFixed(0)}`).join(" ");
  return { size: z.toArray().map(Math.round), nose: want ?? lead, at };
}

/**
 * A game turns the turret all the way round, and no clip shows that. So this one does not turn it: at each distance from the
 * neck, the lowest point of the turret must be above the highest point of the hull. At the neck itself the two must touch.
 */
function checkTurn(put: { s: Measured }[], mode: Formed, m: Record<Bone, THREE.Matrix4>, say: Say) {
  const roots = [...new Set<Bone>(["tank-gun", ...turretOf(mode)])],
    /** The gun, the head or the pack, if it hangs from one. */
    rootOf = (bone: Bone | null): Bone | null => (!bone || roots.includes(bone) ? bone : rootOf(BONE[bone].parent)),
    NECK = 12, // nearer than this the two are joined
    RING = 2,
    neck = new THREE.Vector3().setFromMatrixPosition(m.head).add(new THREE.Vector3(...(mode.pivot ?? [0, 0, 0]))),
    hull = new Map<number, { y: number; s: Measured }>(),
    turret = new Map(roots.map((r) => [r, new Map<number, { y: number; s: Measured }>()]));
  for (const { s } of put) {
    const mine = rootOf(s.bone),
      to = mine ? turret.get(mine)! : hull;
    for (const { geometry } of solidGeometry(s)) {
      const t = floats(geometry.applyMatrix4(m[s.bone]));
      for (let i = 0; i < t.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(t, i + k)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3],
          n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / RING) || 1;
        for (let u = 0; u <= n; u++)
          for (let v = 0; v <= n - u; v++) {
            const p = a
                .clone()
                .multiplyScalar(1 - (u + v) / n)
                .addScaledVector(b, u / n)
                .addScaledVector(c, v / n),
              far = Math.hypot(p.x - neck.x, p.z - neck.z),
              ring = Math.floor(far / RING),
              now = to.get(ring);
            if (!now || (mine ? p.y < now.y : p.y > now.y)) to.set(ring, { y: p.y, s });
          }
      }
    }
  }
  const hits = new Map<Bone, { by: number; low: Measured; high: Measured }>(),
    lift = new Map<Bone, number>();
  let air = Infinity;
  for (const [root, under] of turret)
    for (const [ring, { y, s }] of hull) {
      const over = under.get(ring),
        by = over ? y - over.y : 0;
      if (ring * RING < NECK) {
        if (over) air = Math.min(air, -by);
        continue;
      }
      if (by <= LIMITS.turn) continue;
      lift.set(root, Math.max(Math.ceil(by), lift.get(root) ?? 0));
      if (by > (hits.get(s.bone)?.by ?? 0)) hits.set(s.bone, { by, low: over!.s, high: s });
    }
  const worst = [...hits].sort((p, q) => q[1].by - p[1].by);
  if (worst.length) {
    const bones = modeBones("tank", mode),
      up = new THREE.Vector3(0, 1, 0).transformDirection(m.chest.clone().invert()),
      gun = lift.get("tank-gun"),
      place = put.find(({ s }) => s.slot === "tank-gun")?.s.chunk.mount || undefined,
      [x, y, z] = place?.pos ?? SLOT_TYPES["tank-gun"].line,
      lifted = [...lift]
        .filter(([b]) => b !== "tank-gun")
        .map(([b, by]) => `${b}: { pos: [${bones[b]?.pos.map((v, i) => +(v + up.getComponent(i) * by).toFixed(1)).join(", ")}] }`);
    say(
      `the turret cannot turn all the way round: ${worst
        .slice(0, 4)
        .map(([bone, { by, low, high }]) => `"${plainId(high)}" on ${bone} stands ${by.toFixed(1)}u higher than the underside of "${plainId(low)}"`)
        .join(", ")}. Lay those bones lower, and lift the turret by what is left. By lifting alone it would be ${[
        ...(lifted.length ? [`bones: { ${lifted.join(", ")} }`] : []),
        ...(gun ? [`mounts: { "tank-gun": { pos: [${x}, ${+(y + gun).toFixed(1)}, ${z}] } }, where y is how far it stands off the armour`] : []),
      ].join(" and ")}.`,
    );
  }
  if (air > LIMITS.loose && air < Infinity)
    say(
      `the turret floats: there are ${air.toFixed(1)}u of air between it and the hull. Give the head a round neck that goes down into the hull, less than ${NECK}u from its middle, or lower the head.`,
    );
}

/** Would the change work as a machine? Films it from the leap to the landing and looks for parts that pass through each other. */
type Through = { key: string; a: Measured; b: Measured; depth: number; at: number };
/** `start` is how far off it is already when he stands. */
type Thrown = { bone: Bone; gap: number; at: number; start: number };
/** Films the fold: which parts pass through each other on the way, and which leave the machine. */
function filmOf(form: FormName, mode: Mode, solids: Measured[], body: Lump[]): { through: Through[]; thrown: Thrown[] } {
  const N = 14,
    { leap, land, sample } = toForm(form, mode, {}, body);
  const by: Record<string, Measured[]> = {};
  for (const s of solids) {
    const g = s.frame || hides(s) ? null : GROUP(s.bone);
    if (g) (by[g] ??= []).push(s);
  }
  const look = (time: number) => {
    const m = worldMatrices(sample(time)),
      live = new Map<Measured, Posed>();
    return {
      m,
      get: (s: Measured) => {
        let p = live.get(s);
        if (!p) {
          const pts = s.pts.map((v) => v.clone().applyMatrix4(m[s.bone]));
          live.set(s, (p = { pts, box: boxOf(pts), axes: axesOf(m[s.bone]) }));
        }
        return p;
      },
    };
  };
  const film = Array.from({ length: N + 1 }, (_, i) => look(leap + ((land - leap) * i) / N));
  const worst = new Map<string, Through>();
  for (const [ga, gb] of PAIRS)
    for (const a of by[ga] ?? [])
      for (const b of by[gb] ?? []) {
        const deep = film.map(({ m, get }, i) => {
          const A = get(a),
            B = get(b);
          if (!A.box.intersectsBox(B.box)) return 0;
          const d = overlap(A, B).depth;
          if ((d <= LIMITS.pass && i % N) || !meet(a, A, m[a.bone], b, B, m[b.bone])) return 0;
          // The hull of a curved shell also fills its hollow, so a free shape is measured on its skin.
          if (a.part.shape !== "free" && b.part.shape !== "free") return d;
          const real = sunk(a, m[a.bone], b, m[b.bone]);
          return real > LIMITS.clip ? real : 0;
        });
        // Nesting at either end is the design, also if it is only just let pass; only what happens on the way counts.
        const top = Math.max(...deep),
          over = top - Math.max(deep[0]!, deep[N]!);
        if (top <= LIMITS.pass || over < 2.5) continue; // a little deeper than it ends is no fault
        const key = `${a.bone.slice(0, -2)}|${b.bone.slice(0, -2)}`;
        if (!worst.has(key) || worst.get(key)!.depth < top) {
          worst.set(key, { key, a, b, depth: top, at: deep.indexOf(top) / N });
        }
      }
  // Nothing may leave the machine: each moving bone's armour has to stay close to the rest of it all the way.
  const far = new Map<Bone, Thrown>();
  for (const bone of ["head", "back", "wing.L", "wing.R", "skirtB", "shoulder.L", "foreArm.L", "lowerLeg.L", "foot.L"] as Bone[]) {
    const own = solids.filter((s) => s.bone === bone && !s.gear),
      rest = solids.filter((s) => s.bone !== bone && !hides(s) && !s.bone.startsWith("drone"));
    if (!own.length) continue;
    const gapIn = ({ get, m }: ReturnType<typeof look>): number => {
      const bits = new Map<Measured, Posed[]>(),
        split = (s: Measured): Posed[] => {
          if (!bits.has(s))
            bits.set(
              s,
              piecesOf(s).map((q) => {
                const pts = q.map((v) => v.clone().applyMatrix4(m[s.bone]));
                return { pts, box: boxOf(pts), axes: get(s).axes };
              }),
            );
          return bits.get(s)!;
        };
      let gap = Infinity;
      search: for (const s of own)
        for (const o of rest) {
          if (gapOf(get(s).box, get(o).box) >= gap) continue;
          const d = Math.min(...split(s).flatMap((x) => split(o).map((y) => (gapOf(x.box, y.box) >= gap ? Infinity : apart(x, y)))));
          gap = Math.min(gap, d);
          if (gap <= LIMITS.loose) break search;
        }
      return gap;
    };
    for (const [i, view] of film.entries()) {
      const gap = gapIn(view);
      if (gap > LIMITS.loose && gap > (far.get(bone)?.gap ?? 0)) far.set(bone, { bone, gap, at: i / N, start: 0 });
    }
    if (far.has(bone)) far.get(bone)!.start = gapIn(look(0));
  }
  if (far.has("wing.L")) far.delete("wing.R");
  return { through: [...worst.values()].sort((x, y) => y.depth - x.depth), thrown: [...far.values()] };
}
function checkChange(form: FormName, mode: Mode, solids: Measured[], body: Lump[], say: Say) {
  const { through, thrown } = filmOf(form, mode, solids, body),
    before = through.length + thrown.length,
    all = modeBones(form, mode),
    latest = latestStart(form, mode, body);
  for (const [bone, { when }] of Object.entries(mode.bones ?? {}) as [Bone, Fold][])
    if (when !== undefined && when > latest(bone) + 0.02)
      say(
        `${bone} cannot start at ${when}: it is so heavy, or goes so far, that it would not be home when he lands. It starts at ${latest(bone)}, so write when: ${latest(bone)}, or start other parts earlier.`,
      );
  /** Tries one change on one of the bones, before anybody is told to make it. `good` looks at the new film. */
  const mend = (bones: Bone[], good: (now: ReturnType<typeof filmOf>) => boolean): string => {
    for (const [what, value] of TRIES)
      for (const bone of bones) {
        const own = all[bone];
        if (!own) continue;
        const edit: Partial<Fold> =
          typeof value !== "number"
            ? { via: { ...own.via, pos: value } }
            : { when: Math.min(latest(bone), +((what === "later" ? (own.when ?? NaN) : 0) + value).toFixed(2)) };
        if (edit.when !== undefined && (bone === "hips" || !(edit.when >= 0 && edit.when <= 1))) continue;
        const now = filmOf(form, { ...mode, bones: { ...mode.bones, [bone]: { ...mode.bones?.[bone as ArmourBone], ...edit } } }, solids, body);
        if (now.through.length + now.thrown.length < before && good(now))
          return `Give "${bone}" ${edit.via ? `via: { pos: [${edit.via.pos!.join(", ")}] }` : `when: ${edit.when}`}: tried, and it clears this.${what === "when" ? " It then moves alone, so look at the film. If that looks odd, change where it ends (pos) instead." : ""}`;
      }
    return "";
  };
  for (const [i, w] of through.slice(0, 4).entries()) {
    const bones = [...new Set([w.a, w.b].filter((s) => !s.gear).map((s) => s.bone.replace(/R$/, "L") as Bone))],
      fix = i < 2 && mend(bones, (now) => now.through.every((t) => t.key !== w.key && through.some((o) => o.key === t.key)));
    say(
      `on the way (${w.at.toFixed(2)} of the fold), "${w.a.id}" passes ${w.depth.toFixed(1)}u through "${w.b.id}". ${fix || (i < 2 ? `No other "via" or "when" on ${bones.join(" or ")} clears it, so the shapes are in each other's way: make one smaller where they meet, or end it in another place.` : "Settle the lines above first.")}`,
    );
  }
  // A part on a wrong route is often far out too. One fault, one line: first the route.
  let tried = 0;
  for (const w of through.length ? [] : thrown) {
    const off = w.start > LIMITS.loose,
      more = !off && w.at < 1 && ++tried <= 2,
      fix = more && mend([w.bone], (now) => !now.through.length && now.thrown.every((t) => t.bone !== w.bone));
    say(
      `on the way (${w.at.toFixed(2)} of the fold), the armour on ${w.bone} hangs ${w.gap.toFixed(1)}u from anything else, so it looks thrown, not hinged. ${
        off
          ? `It is ${w.start.toFixed(1)}u off when he stands, so no route can help: change the "pos" of its parts, or add one that reaches the body.`
          : w.at === 1
            ? "It ends there: change where it ends (pos)."
            : !more
              ? "Settle the lines above first."
              : fix || `No other "via" or "when" clears it: make its armour reach closer to the body, or end it in another place (pos).`
      }`,
    );
  }
}
const TRIES: ["via" | "when" | "later", Vec3 | number][] = [
  ...[-0.08, 0.08, -0.16, 0.16].map((d): ["later", number] => ["later", d]),
  ...[8, 18].flatMap((n) =>
    [
      [0, 0, -n],
      [0, n / 4, -n],
      [0, n, 0],
      [0, 0, n],
      [0, -n, 0],
      [0, n / 2, -n],
      [0, -n / 2, -n],
      [n, 0, 0],
      [-n, 0, 0],
    ].map((v): ["via", Vec3] => ["via", v as unknown as Vec3]),
  ),
  ["when", 0], // or out of the way before anything else moves, or after all of it
  ["when", 1],
];
