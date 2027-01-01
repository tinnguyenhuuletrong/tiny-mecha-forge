// Runs inside headless Chromium for tools/shot.ts. Same picture every time: fixed poses, no clock.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BODIES } from "../bodies/index.ts";
import { INSTANCE, Player, aimed } from "../fx/core.ts";
import { extra } from "../fx/extra/core.ts";
import { Show } from "../fx/show.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, type BuiltMech, assemble, buildMech, buildModule, solidGeometry } from "../src/build.ts";
import { bundleOf, dress } from "../src/effects.ts";
import { READY } from "../src/pose.ts";
import { posed } from "../src/modes.ts";
import { formOf } from "../src/clips.ts";
import { mouldOf } from "../src/mould.ts";
import { clipsOf, sample } from "../src/moves.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import { type Bit, fall, knock, placeIn } from "./bits.ts";
import { GRASS } from "./colors.ts";
import { burnOf, skinOf } from "./skin.ts";
import { rounds, stand } from "./stand.ts";
import { rigOf } from "../src/rig.ts";
import { U, isFormBone, runtimeName } from "../src/skeleton.ts";
import { SLOTS, SLOT_TYPES, slotNames } from "../src/slots.ts";
import type { Bone, Library, Loadout, Mech, Module, Recipe, SlotName } from "../src/types.ts";
import { Particles } from "./particles.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import { type Solid, ray as shot } from "../fx/extra/solids.ts";

export interface Shot {
  view: keyof typeof VIEWS;
  pose: "rest" | "ready" | { clip: string; time: number };
  focus?: Bone;
  broken?: string[];
  sockets?: boolean;
  /** Draws the mould of this form over the creature. */
  mould?: string;
  /** The mould by itself, as solids: is the drawing itself like the thing? */
  alone?: true;
  /** For this shot only; the sheet's look if left out. */
  look?: Look;
  /** The mech without its refit. */
  plain?: boolean;
  /** Turned on the spot by so many degrees. */
  turned?: number;
  /** The colour behind it; grey if left out. */
  ground?: string;
  /** A finished picture to put here instead (a data URL). */
  picture?: string;
  label: string;
}
type Look = "paint" | "clay" | "silhouette";
export interface Sheet {
  cols: number;
  cell: number;
  look?: Look;
  /** All at one scale, to compare them. */
  same?: boolean;
}
export interface GameShot {
  /** One file for each level, near to far. The moves are in the first. */
  levels: string[];
  clip?: string;
  time: number;
  labels: string[];
}
/** One effect in a row of moments: in a move of the robot, where a hit lands, or by itself. */
export interface Scene {
  /** Left out: he stands, and what plays always is on. */
  clip?: string;
  /** Seconds in the clip, or since the hit. */
  times: number[];
  hit?: "hit" | "break";
  /** The blow that hits: `at` is its second in the clip, and there it plays at the weapon in this slot. For a break: this piece comes off. */
  blow?: { at: number; slot: string };
  /** The node it plays at. If it points to the back, so do we look from there. */
  from?: string;
  /**
   * From where. `back`: as in most games. `rts`: from above and on grass, as in a strategy game. `wide`: from the usual side, twice as far away.
   * `far`: from above, with all that a great move reaches. `plain`: the same, as an engine without the extras shows it.
   */
  side?: "back" | "front" | "rts" | "wide" | "far" | "plain";
  /** Only the effect. `half` is how much to show, in metres. `body`: he stands there too, and it plays at `at`, for him at 0 0 0 if you say nothing. `wall`: one stands beside it. */
  alone?: { recipe: Recipe; half: number; body?: boolean; at?: readonly number[]; to?: readonly number[]; wall?: boolean };
  label: string;
}
export interface Subject {
  creature?: Creature;
  mech?: Mech;
  loadout?: Partial<Loadout>;
  module?: Module;
  library: Library;
}
declare global {
  interface Window {
    sheet: (subject: Subject, shots: Shot[], how: Sheet) => { W: number; H: number };
    /** `white`: how much of each picture is burnt out, row by row. */
    scenes: (subject: Subject, rows: Scene[], cell: number) => { W: number; H: number; white: number[][] };
    levels: (files: GameShot[], cell: number) => Promise<{ W: number; H: number }>;
    /** What is on the canvas now, as a small JPEG (a data URL). */
    small: (size: number) => string;
    clipsFor: (subject: Subject) => Record<string, { time: number; hit?: number; loop?: boolean; fold?: readonly [number, number]; mode: boolean }>;
  }
}

const stage = makeStage(document.querySelector("canvas")!, { ground: "#7d8b99", preserve: true }),
  cam = new THREE.PerspectiveCamera(12, 1, 0.5, 200),
  NARROW = Math.tan((6 * Math.PI) / 180);
const VIEWS = {
  front: [0, 6],
  left: [90, 4],
  back: [180, 6],
  hero: [-32, 9],
  rear: [148, 14],
  top: [0, 89],
  low: [28, -2],
  deck: [-38, 34],
  rts: [0, 52],
} as const;

const designOf = ({ creature, mech, loadout, library }: Subject): Assembly => {
    if (creature) return assembleCreature(creature, BODIES[creature.body]!, library.effects);
    if (mech) return assemble(mech, loadout, library);
    throw new Error("nothing to draw");
  },
  /** How it stands for a picture. A creature: a moment in its first move, when a bird has its wings up. */
  standing = (a: Assembly, clips: ReturnType<typeof clipsOf>) => {
    const first = Object.values(clips)[0]!;
    return a.rig ? sample(first, first.time * 0.2) : posed(READY, a.holds);
  };
const tag = (text: string) => Object.assign(document.createElement("div"), { textContent: text, style: "padding:8px" });

window.small = (size) => {
  const to = Object.assign(document.createElement("canvas"), { width: size, height: size }),
    pen = to.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(stage.renderer.domElement, 0, 0, size, size);
  return to.toDataURL("image/jpeg", 0.88);
};
window.sheet = ({ creature, mech: bp, loadout, module, library }, shots, { cols, cell, look = "paint", same }) => {
  const W = cols * cell,
    H = Math.ceil(shots.length / cols) * cell,
    r = stage.renderer;
  r.setPixelRatio(1);
  r.setSize(W, H, true);
  r.setScissorTest(true);
  const clay = new THREE.MeshStandardMaterial({ color: "#c9c6bf", roughness: 0.8 }),
    black = new THREE.MeshBasicMaterial({ color: "#0b0d11" });
  const make = (loadout?: Partial<Loadout>) => {
    let object: THREE.Object3D,
      mech: BuiltMech | null = null,
      clips: ReturnType<typeof clipsOf> = {},
      a: Assembly | null = null;
    if (module) {
      object = buildModule(module, bp);
      const [x, y, z] = SLOT_TYPES[module.fits[0]!].rot; // as it is worn: a pack stands up, a shoulder pod leans out
      object.rotation.set((x * Math.PI) / 180, (y * Math.PI) / 180, (z * Math.PI) / 180);
    } else {
      a = designOf({ creature, mech: bp, loadout, library });
      mech = buildMech(a);
      inkLines(mech);
      clips = clipsOf(a);
      object = mech.object;
    }
    const meshes: THREE.Mesh[] = [],
      lines: THREE.Object3D[] = [];
    object.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes.push(o);
      if (o instanceof THREE.LineSegments) lines.push(o);
    });
    if (module)
      for (const o of meshes)
        o.add(
          new THREE.LineSegments(
            new THREE.EdgesGeometry(o.geometry, 34),
            new THREE.LineBasicMaterial({ color: "#14161c", transparent: true, opacity: 0.55 }),
          ),
        );
    return { object, mech, clips, a, lines, paint: new Map(meshes.map((o) => [o, o.material])) };
  };
  const full = make(loadout),
    plain = shots.some((s) => s.plain) ? make() : full;
  const sockets: [string, number, number][] = [];
  /** Poses and dresses the scene for a shot; says where to look, and how much there is to see. */
  const place = (s: Shot) => {
    const { object, mech, clips, a, lines, paint } = s.plain ? plain : full;
    stage.scene.remove(full.object, plain.object).add(object);
    if (mech && a) {
      stand(mech, s.pose === "rest" ? null : s.pose === "ready" ? standing(a, clips) : sample(clips[s.pose.clip]!, s.pose.time), a);
      const pieces = (Object.keys(mech.pieces) as (keyof BuiltMech["pieces"])[]).filter((k) => k !== "frame");
      for (const k of pieces) mech.attach(k);
      for (const k of pieces) if (s.broken?.includes(k)) mech.detach(k); // after the rest: a leg takes its shin module along
    }
    const as = s.look ?? look,
      flat = as === "clay" ? clay : as === "silhouette" ? black : null;
    for (const [o, own] of paint) o.material = flat ? (Array.isArray(own) ? own.map(() => flat) : flat) : own;
    for (const l of lines) if (as === "silhouette") l.visible = false;
    stage.setGround(as === "silhouette" ? "#f2f2ee" : (s.ground ?? (s.view === "rts" ? GRASS : "#7d8b99")));
    stage.floor.visible = !module && as !== "silhouette";
    r.toneMapping = as === "silhouette" ? THREE.NoToneMapping : THREE.NeutralToneMapping;
    const box = new THREE.Box3(),
      big = rigOf(a ?? {}).u / U; // a giant is seen from farther
    if (mech)
      for (const p of Object.values(mech.pieces)) {
        if (p.mesh.visible) {
          p.mesh.computeBoundingBox();
          box.union(p.mesh.boundingBox!);
        }
      }
    else box.setFromObject(object);
    const at =
      s.focus && mech
        ? isFormBone(s.focus)
          ? mech.object.getObjectByName(`socket_${runtimeName(s.focus)}`)!.getWorldPosition(new THREE.Vector3()) // where the part sits on the hull
          : mech.bones[s.focus].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3 * big, 0))
        : box.getCenter(new THREE.Vector3());
    const yaw = ((VIEWS[s.view][0] - (s.turned ?? 0)) * Math.PI) / 180,
      up = (VIEWS[s.view][1] * Math.PI) / 180,
      eye = new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
    // Fit what this camera sees, not the box's longest side: a long blade held at a slant needs more room.
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
      above = new THREE.Vector3().crossVectors(eye, right);
    let half = s.sockets ? 1.6 : mech ? 1.1 : 0.05;
    if (mech && typeof s.pose === "object" && !s.focus) {
      // A folded ship is much smaller than its box, so in a clip the real points count.
      const v = new THREE.Vector3(),
        fit = new THREE.Box2();
      for (const { mesh } of Object.values(mech.pieces))
        if (mesh.visible)
          for (let i = 0; i < mesh.geometry.attributes.position!.count; i++) {
            mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(at);
            fit.expandByPoint(new THREE.Vector2(v.dot(right), v.dot(above)));
          }
      const mid = fit.getCenter(new THREE.Vector2());
      at.addScaledVector(right, mid.x).addScaledVector(above, mid.y);
      half = Math.max(0.8, fit.getSize(new THREE.Vector2()).length() * 0.36, (fit.max.x - fit.min.x) / 2, (fit.max.y - fit.min.y) / 2);
    } else
      for (let c = 0; c < 8; c++) {
        const v = new THREE.Vector3(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).sub(at);
        const near = module ? Math.max(0, v.dot(eye)) * NARROW : 0; // the mouth of a long gun is close to the camera, so it looks bigger
        half = Math.max(half, Math.abs(v.dot(right)) + near, Math.abs(v.dot(above)) + near);
      }
    return { object, at, eye, half, big };
  };
  const reach = same ? Math.max(...shots.filter((s) => !s.focus && !s.picture).map((s) => place(s).half)) : 0;
  shots.forEach((s, i) => {
    const { object, at, eye, half: own, big } = place(s),
      half = Math.max(own, reach);
    const dist = (s.focus ? 0.575 * big : half * 1.08) / NARROW;
    cam.position.copy(eye).multiplyScalar(dist).add(at);
    cam.near = dist * 0.3;
    cam.far = dist * 3;
    cam.updateProjectionMatrix();
    cam.lookAt(at);
    cam.updateMatrixWorld();
    const x = (i % cols) * cell,
      row = Math.floor(i / cols);
    r.setViewport(x, H - cell * (1 + row), cell, cell);
    r.setScissor(x, H - cell * (1 + row), cell, cell);
    const rooms: THREE.Object3D[] = [];
    if (s.sockets)
      for (const slot of slotNames) {
        const o = object.getObjectByName(`socket_${slot.replace(".", "_")}`);
        if (!o) continue;
        const { type, side } = SLOTS[slot],
          [lo, hi] = SLOT_TYPES[type].box.L.map((p) => new THREE.Vector3(...p).multiplyScalar(U)) as [THREE.Vector3, THREE.Vector3];
        if (!SLOT_TYPES[type].fixed && side !== "R") {
          // The room of the largest size, so that nobody has to work out how high a backpack can go.
          const room = new THREE.Box3Helper(new THREE.Box3(lo, hi), "#ffd23f");
          o.add(room);
          rooms.push(room);
        }
        const v = o.getWorldPosition(new THREE.Vector3()).project(cam);
        sockets.push([slot, x + ((v.x + 1) / 2) * cell, row * cell + ((1 - v.y) / 2) * cell]);
      }
    // The mould over the folded creature: what sticks out of the lines is wrong, and so is air inside them.
    if (s.mould)
      for (const part of mouldOf(creature!.forms![s.mould]!))
        for (const { geometry } of solidGeometry(part)) {
          const lines = s.alone
            ? new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: "#e9c46a", flatShading: true }))
            : new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), new THREE.LineBasicMaterial({ color: "#ffd23f", depthTest: false }));
          lines.scale.setScalar(rigOf(full.a ?? {}).u);
          stage.scene.add(lines);
          rooms.push(lines);
        }
    object.visible = !s.alone;
    r.render(stage.scene, cam);
    object.visible = true;
    for (const o of rooms) o.removeFromParent();
  });
  const names = document.querySelector<HTMLElement>("#names")!;
  names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:#fff`;
  names.replaceChildren(
    ...shots.map((s) => {
      const t = tag(s.label);
      if ((s.look ?? look) === "silhouette") t.style.color = "#333";
      if (s.picture) t.style.background = `url(${s.picture}) center/cover`;
      return t;
    }),
    ...sockets.map(([n, x, y]) =>
      Object.assign(tag(n!), {
        style: `position:absolute;left:${x - 4}px;top:${y - 9}px;font:600 12px sans-serif;background:#111c;border-left:8px solid #ffd23f;padding:1px 5px`,
      }),
    ),
  );
  stage.scene.remove(full.object, plain.object);
  return { W, H };
};
/** Whom he means, for effects that fly at somebody: three posts stand there. */
const POSTS = [[-0.75, 0.55, 2], [0.75, 0.55, 2.3], [0, 0.55, 2.9]] as const, // prettier-ignore
  aims = (e: Effect) => e.layers.some((l) => l.extra?.seek || l.extra?.from === "target"),
  posts = new THREE.Group().add(
    ...POSTS.map(([x, y, z]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 8), new THREE.MeshStandardMaterial({ color: "#7d8894", roughness: 0.9 }));
      m.position.set(x, y, z);
      m.castShadow = true;
      return m;
    }),
  );
/** Effects at exact moments: each row is played from its start, 60 steps a second. */
/** Where a hit lands that no weapon of his makes: in front of him. */
const HIT = [0, 1.1, 1.5] as const;
/** Stands beside what plays by itself, if you ask for it. */
const WALL: Solid = { pos: [1.35, 0.6, 0.3], half: [0.12, 0.6, 1.1] };
window.scenes = (subject, rows, cell) => {
  const cols = Math.max(...rows.map((r) => r.times.length)),
    W = cols * cell,
    H = rows.length * cell,
    r = stage.renderer,
    { mech: bp, creature } = subject,
    a = (bp || creature) && designOf(subject),
    mech = a && buildMech(a),
    clips = a ? clipsOf(a) : {},
    bundle = (a && bundleOf(a)) ?? { fx: 1 as const, effects: [], cues: [] };
  if (mech) inkLines(mech);
  const burn = mech && burnOf(mech, [...bundle.effects, ...rows.flatMap((r) => r.alone?.recipe ?? [])]);
  r.setPixelRatio(1);
  r.setSize(W, H, true);
  stage.shade(4);
  rows.forEach((row, j) => {
    stage.setGround(row.side === "rts" ? GRASS : "#3a4552");
    const alone = row.alone && dress(row.alone.recipe, bp),
      clip = row.clip && clips[row.clip];
    const place = mech && placeIn(mech, a!),
      meant = bundle.effects.filter(aims).map((e) => e.name),
      aimed3 = alone ? aims(alone) : !!row.clip && bundle.cues.some((c) => c.clip === row.clip && meant.includes(c.play)),
      seen = (n: string) => {
        const at = place!(n);
        return at && aimed3 ? { ...at, targets: POSTS } : at;
      };
    if (aimed3) stage.scene.add(posts);
    else posts.removeFromParent();
    const body = mech && (!alone || row.alone!.body) ? mech : null; // some effects are nothing without a body
    if (body) stage.scene.add(body.object);
    const runs = !!body && !!alone?.loop && alone.layers.some((l) => l.extra?.sim?.air) && clips.run; // else nothing moves the air
    const pose = (t: number) => {
      if (!mech) return;
      if (runs) rounds(mech, t * runs.speed! * rigOf(a!).u);
      else (mech.object.position.set(0, 0, 0), mech.object.rotation.set(0, 0, 0));
      const now = runs || clip;
      stand(mech, now ? sample(now, now.loop ? t % now.time : Math.min(t, now.time)) : standing(a, clips), a);
    };
    const as = (what: string) => alone!.layers.some((l) => l.extra?.draw?.as === what),
      ray: Vec3 = row.alone?.to ? (row.alone.to as unknown as Vec3) : row.alone?.wall ? [1, -0.25, 0.05] : [0.75, -0.6, 0.3];
    const from = alone
      ? {
          pos: (row.alone!.at ?? [0, alone.loop || body || !row.alone!.half ? 0 : row.alone!.half * 0.8, 0]) as unknown as readonly [
            number,
            number,
            number,
          ],
          rot: row.alone!.to
            ? aimed([0, 0, 0], row.alone!.to as unknown as Vec3).rot
            : as("shield")
              ? aimed([0, 0, 0], [-0.3, 0.3, 1]).rot
              : as("beam")
                ? aimed([0, 0, 0], ray).rot // down to the floor beside him, or into the wall
                : as("mark") && row.alone!.wall
                  ? aimed([0, 0, 0], [-1, 0, 0]).rot
                  : ([-Math.SQRT1_2, 0, 0, Math.SQRT1_2] as const), // a blow comes from the front, all else goes up
          skin: body && skinOf(body),
          ...(aimed3 && { targets: POSTS }),
          ...(row.alone!.wall && as("beam") && { reach: shot([WALL], row.alone!.at as unknown as Vec3, ray)?.reach }),
        }
      : null;
    /** The far end of the weapon. */
    const tip = (slot: string) => {
      const box = new THREE.Box3().setFromObject(mech!.pieces[slot as SlotName]!.mesh, true),
        [x, y, z] = box.getCenter(new THREE.Vector3()).toArray();
      return [x, y, (z + box.max.z) / 2] as const;
    };
    let bits: Bit[] = [];
    /** All that broke off is on him again. */
    const sweep = () => {
      for (const b of bits) b.mesh.removeFromParent();
      bits = [];
      for (const [slot, p] of Object.entries(mech?.pieces ?? {})) if (p.kind !== "frame" && !p.mesh.visible) mech!.attach(slot as SlotName);
    };
    /** Plays the row from its start, and stops at each of its times. */
    const run = (visit: (player: Player, i: number) => void, between?: (player: Player) => void) => {
      sweep();
      pose(0);
      const cues = row.hit && !row.blow ? bundle.cues.filter((c) => c.on === row.hit) : bundle.cues,
        show = new Show({ ...bundle, cues }, new Player(24, row.side === "plain" ? undefined : extra), (n) => mech && seen(n));
      if (alone) show.player.play(alone, from!, 1);
      if (row.hit && !row.blow) show.tell(row.hit, { pos: HIT, rot: [0, 1, 0, 0] });
      let now = 0,
        struck = !row.blow;
      show.step(0, row.clip ?? "", 0);
      row.times.forEach((t, i) => {
        while (now < t - 1e-6) {
          const dt = Math.min(1 / 60, t - now);
          now += dt;
          pose(now);
          if (!struck && now >= row.blow!.at) {
            struck = true;
            if (row.hit === "break") {
              let n = 0;
              bits = knock(mech!, row.blow!.slot, show, () => (n++ * 0.618) % 1);
              for (const b of bits) stage.scene.add(b.mesh);
            } else show.tell("hit", { pos: tip(row.blow!.slot), rot: [0, 1, 0, 0] }, row.blow!.slot);
          }
          fall(bits, dt);
          show.step(dt, row.clip ?? "", clip && clip.loop ? now % clip.time : now);
          between?.(show.player);
        }
        visit(show.player, i);
      });
    };
    // A burn needs something to lie on: a wall, right behind the place of the hit. Then we look from his back.
    const burns =
      row.hit === "hit" &&
      bundle.cues.some(
        (c) =>
          c.on === "hit" &&
          bundle.effects.some((e) => e.name === c.play && e.layers.some((l) => l.extra?.draw?.as === "mark")) &&
          (!row.blow || !c.slot || c.slot === row.blow.slot),
      );
    if (burns && row.blow) pose(row.blow.at);
    const [x, y, z] = burns && row.blow ? tip(row.blow.slot) : HIT,
      wall: Solid | undefined = row.alone?.wall ? WALL : burns ? { pos: [x, Math.max(0.7, y), z + 0.1], half: [0.6, 0.7, 0.1] } : undefined;
    const node = row.from && mech?.object.getObjectByName(row.from),
      above = row.side === "far" || row.side === "plain",
      behind = row.side && row.side !== "wide" ? row.side === "back" : burns || (!!node && node.getWorldDirection(new THREE.Vector3()).z < -0.2),
      [yaw, up] = alone
        ? [-0.5, 0.2]
        : row.side === "front"
          ? [-0.12, 0.12]
          : row.side === "rts" || above
            ? [-0.56, (VIEWS.rts[1] * Math.PI) / 180]
            : behind
              ? [burns ? -1.95 : -2.3, 0.22]
              : [-1.02, 0.17],
      eye = new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)),
      at = new THREE.Vector3(row.alone?.wall ? 0.6 : 0, (row.alone?.half ?? 0) * 0.8, 0);
    let half = row.alone?.half ?? 0;
    if (above) {
      half = 3.4;
      at.set(0, 0.4, 2.1);
    } else if (mech && !alone) {
      // He is in the picture, and so is what plays: up to 2.4 m on each side of the middle. A shot may fly out of it.
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        top = new THREE.Vector3().crossVectors(eye, right),
        him = new THREE.Box2(),
        all = new THREE.Box2(),
        flat = (v: THREE.Vector3) => new THREE.Vector2(v.dot(right), v.dot(top));
      run((player) => {
        const box = new THREE.Box3().setFromObject(mech.object, true);
        for (let k = 0; k < 8; k++)
          him.expandByPoint(flat(new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z)));
        for (const b of bits) all.expandByPoint(flat(b.mesh.position));
        for (const b of player.batches) {
          if (b.layer.draw.as === "light") continue;
          const { data, count } = player.instances(b);
          for (let k = 0; k < count; k++) {
            const [x, y, z, size] = data.subarray(k * INSTANCE, k * INSTANCE + 4) as unknown as [number, number, number, number];
            if (data[k * INSTANCE + 7]! > 0.05) all.union(new THREE.Box2().setFromCenterAndSize(flat(new THREE.Vector3(x, y, z)), new THREE.Vector2(size, size).multiplyScalar(1.6))); // prettier-ignore
          }
        }
      });
      const most = him.clone().expandByScalar(1.4);
      all.intersect(most).union(him);
      const size = all.getSize(new THREE.Vector2());
      half = Math.min(2.4 * (creature?.size ?? 1), Math.max(1.5, Math.max(size.x, size.y) * 0.52)) * (row.side === "wide" ? 2 : 1);
      const mid = all.getCenter(new THREE.Vector2()).clamp(him.max.clone().subScalar(half), him.min.clone().addScalar(half));
      at.copy(right).multiplyScalar(mid.x).addScaledVector(top, mid.y);
    }
    const particles = new Particles();
    stage.scene.add(particles.group);
    if (wall) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(...wall.half.map((h) => h * 2)), new THREE.MeshStandardMaterial({ color: "#8b95a3" }));
      particles.around = [wall];
      block.position.set(...wall.pos);
      block.castShadow = block.receiveShadow = true;
      particles.group.add(block);
    }
    cam.position
      .copy(eye)
      .multiplyScalar(half / NARROW)
      .add(at);
    cam.near = 0.5;
    cam.far = 200;
    cam.updateProjectionMatrix();
    cam.lookAt(at);
    cam.updateMatrixWorld();
    run(
      (player, i) => {
        particles.update(player, cam.position);
        burn?.(player, !!alone); // by itself, the last picture holds: who is ash stays ash
        stage.floor.visible = true;
        stage.draw(cam, [i * cell, H - cell * (j + 1), cell, cell], particles.bends);
      },
      (player) => particles.step(player),
    );
    particles.dispose();
    sweep();
    if (mech) stage.scene.remove(mech.object);
  });
  stage.show(cell);
  const names = document.querySelector<HTMLElement>("#names")!;
  names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:#fff`;
  names.replaceChildren(
    ...rows.flatMap((row) =>
      Array.from({ length: cols }, (_, i) => tag(row.times[i] === undefined ? "" : `${i ? "" : `${row.label}  `}${row.times[i]!.toFixed(2)}s`)),
    ),
  );
  // Steam or fire that is white to the last pixel hides the robot, and nobody sees what is in it. So count.
  const small = 84,
    pen = Object.assign(document.createElement("canvas"), { width: cols * small, height: rows.length * small }).getContext("2d")!;
  pen.drawImage(r.domElement, 0, 0, cols * small, rows.length * small);
  const white = rows.map((row, j) =>
    row.times.map((_, i) => {
      const { data } = pen.getImageData(i * small, j * small, small, small);
      let n = 0;
      for (let k = 0; k < data.length; k += 4) if (Math.min(data[k]!, data[k + 1]!, data[k + 2]!) > 180) n++;
      return n / small ** 2;
    }),
  );
  return { W, H, white };
};
/** Photographs finished game files: loaded back from the bytes, one level at a time, in the middle of a move. */
window.levels = async (files, cell) => {
  const cols = files[0]!.levels.length,
    W = cols * cell,
    H = files.length * cell,
    r = stage.renderer;
  r.setPixelRatio(1);
  r.setSize(W, H, true);
  r.setScissorTest(true);
  stage.setGround("#7d8b99");
  for (const [row, f] of files.entries()) {
    let clip: THREE.AnimationClip | undefined;
    for (const [i, file] of f.levels.entries()) {
      const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(atob(file), (c) => c.charCodeAt(0)).buffer, ""),
        mixer = new THREE.AnimationMixer(scene);
      clip ??= animations.find((a) => a.name === f.clip);
      if (clip) mixer.clipAction(clip).play();
      mixer.setTime(f.time);
      stage.scene.add(scene);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false;
      });
      scene.updateMatrixWorld(true);
      if (!i) {
        const box = new THREE.Box3().setFromObject(scene, true),
          at = box.getCenter(new THREE.Vector3()),
          half = box.getSize(new THREE.Vector3()).length() / 2,
          dist = (half * 0.74) / Math.tan((6 * Math.PI) / 180);
        cam.position.set(-0.52, 0.16, 0.84).normalize().multiplyScalar(dist).add(at);
        cam.near = dist * 0.3;
        cam.far = dist * 3;
        cam.updateProjectionMatrix();
        cam.lookAt(at);
      }
      r.setViewport(i * cell, H - cell * (row + 1), cell, cell);
      r.setScissor(i * cell, H - cell * (row + 1), cell, cell);
      r.render(stage.scene, cam);
      stage.scene.remove(scene);
    }
  }
  const names = document.querySelector<HTMLElement>("#names")!;
  names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:#fff`;
  names.replaceChildren(...files.flatMap((f) => f.labels.map(tag)));
  return { W, H };
};
window.clipsFor = (subject) =>
  Object.fromEntries(
    Object.entries(clipsOf(designOf(subject))).map(([k, c]) => [k, { time: c.time, hit: c.hit, loop: c.loop, fold: c.fold, mode: !!formOf(c) }]),
  );
