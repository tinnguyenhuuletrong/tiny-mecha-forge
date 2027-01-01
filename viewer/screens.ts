// Two ways to draw the same robots, walls and effects. The arena does not know which one it has.
//
//   chip()   all of it on the graphics chip, with WebGPU: the host of fx/demo. A hundred thousand sparks
//   old()    three.js, and the processor moves the sparks: for every other browser
import * as THREE from "three";
import type { Player } from "../fx/core.ts";
import { type Skin, scatter } from "../fx/extra/skin.ts";
import type { Solid } from "../fx/extra/solids.ts";
import { Host, camera } from "../fx/demo/host.ts";
import { solidMesh } from "../fx/meshes.ts";
import { QUALITY } from "../fx/plan.ts";
import type { BuiltMech } from "../src/build.ts";
import type { Effect } from "../fx/format.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import { Particles } from "./particles.ts";
import type { Chunk } from "./yard.ts";
import { bakeRoom } from "./room.ts";
import { type Burn, burnOf, cornersOf, finishOf, inkOf } from "./skin.ts";
import { FINISH, Solids } from "./solid.ts";

/** Somebody to draw. `skin` says where each group is now, also of what broke off and flies. */
export interface Actor {
  mech: BuiltMech;
  skin: Skin;
}
export interface Screen {
  /** The most sparks in one layer. */
  most: number;
  /** `chunks`: all that the yard is made of. Each one is drawn where its `m` says. */
  put(actors: readonly Actor[], chunks: readonly Chunk[]): void;
  use(player: Player): void;
  /** `told`: the walls that the particles know. `lined`: the only one that a line goes over now, as in warp-in. */
  draw(cam: THREE.PerspectiveCamera, told: readonly Solid[], lined?: Actor): void;
  /** A piece that flies. The chip draws it with its robot. */
  loose(mesh: THREE.Mesh, there: boolean): void;
  size(w: number, h: number, sharp: number): void;
  /** The graphics chip went away, and this picture stands still for ever. */
  lost?: Promise<unknown>;
}
/** How rough the walls are. */
const STONE = 0.8;
function joined<T extends Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>>(Kind: new (length: number) => T, lists: readonly T[]): T {
  const out = new Kind(lists.reduce((n, l) => n + l.length, 0));
  lists.reduce((n, l) => (out.set(l, n), n + l.length), 0);
  return out;
}
/** The triangles of a chunk where it was built: place 3, normal 3, paint 3, group. */
function triangles({ mid, half, turn, paint }: Chunk, group: number): number[] {
  const out: number[] = [],
    box = solidMesh("box"),
    [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < box.length; i += 6) {
    const [x, y, z] = half.map((v, k) => Math.sign(box[i + k]!) * v) as [number, number, number],
      [n, m, o] = [box[i + 3]!, box[i + 4]!, box[i + 5]!];
    out.push(c * x + s * z + mid[0], y + mid[1], c * z - s * x + mid[2], c * n + s * o, m, c * o - s * n, ...paint, group);
  }
  return out;
}
export async function chip(canvas: HTMLCanvasElement): Promise<Screen> {
  const host = await Host.create(canvas),
    small = matchMedia("(pointer: coarse)").matches,
    quality = { ...(small ? QUALITY.medium : QUALITY.high), half: true },
    solids = new Solids(host.device, bakeRoom(), small ? 1 : 4),
    ahead = new THREE.Vector3();
  let from = new Map<Actor, [number, number]>();
  host.show(solids);
  return {
    most: Infinity,
    lost: host.device.lost,
    put(actors, chunks) {
      const lists: Float32Array<ArrayBuffer>[] = [],
        finish: Uint8Array<ArrayBuffer>[] = [],
        ink: Float32Array<ArrayBuffer>[] = [],
        owner: [Skin, number][] = [];
      from = new Map();
      for (const a of actors) {
        const corners = cornersOf(a.mech),
          lines = inkOf(a.mech),
          first = owner.length,
          many = Object.keys(a.mech.pieces).length * a.mech.skeleton.bones.length;
        for (let i = 9; i < corners.length; i += 10) corners[i]! += first;
        for (let i = 3; i < lines.length; i += 4) lines[i]! += first;
        for (let i = 0; i < many; i++) owner.push([a.skin, i]);
        lists.push(corners);
        finish.push(finishOf(a.mech));
        ink.push(lines);
        from.set(a, [first, owner.length]);
      }
      const first = owner.length;
      const stones = new Float32Array(chunks.flatMap((c, i) => triangles(c, first + i)));
      lists.push(stones);
      finish.push(new Uint8Array((stones.length / 10) * FINISH).map((_, i) => (i % FINISH ? 0 : STONE * 255)));
      const corners = joined(Float32Array, lists);
      solids.stand({
        corners,
        finish: joined(Uint8Array, finish),
        ink: joined(Float32Array, ink),
        groups: first + chunks.length,
        skin: { spots: scatter(corners, 1), group: (i) => (owner[i] ? owner[i][0].group(owner[i][1]) : chunks[i - first]!.m.elements) },
      });
    },
    use: (player) => host.use(player),
    draw(cam, told, lined) {
      host.solids = told;
      solids.only = (lined && from.get(lined)) ?? [0, 0]; // no line for nobody
      host.draw(camera(cam.position.toArray(), cam.getWorldDirection(ahead).add(cam.position).toArray(), cam.aspect), quality);
    },
    loose() {},
    size(w, h, sharp) {
      Object.assign(canvas, { width: Math.max(2, Math.round(w * sharp)), height: Math.max(2, Math.round(h * sharp)) });
    },
  };
}
/** `lines`: the effects that have a line, as warp-in does. */
export function old(canvas: HTMLCanvasElement, lines: readonly Effect[]): Screen {
  const stage = makeStage(canvas, { ground: "#3a4552" }),
    /** Everybody who was here once: he has his ink, and his shader with the line. */
    known = new Map<Actor, Burn | undefined>(),
    burns = new Map<Actor, Burn | undefined>(),
    nobody = { playing: [] } as unknown as Player,
    BOX = new THREE.BoxGeometry(2, 2, 2),
    stone = new THREE.MeshStandardMaterial({ roughness: STONE }),
    [built, turn] = [new THREE.Matrix4(), new THREE.Quaternion()],
    UP = new THREE.Vector3(0, 1, 0);
  let yard: THREE.InstancedMesh | undefined,
    stones: readonly Chunk[] = [],
    player: Player,
    particles: Particles | undefined;
  stage.shade(6.5);
  return {
    most: 5000,
    put(actors, chunks) {
      for (const a of burns.keys()) stage.scene.remove(a.mech.object);
      burns.clear();
      for (const a of known.keys()) {
        if (actors.includes(a)) continue;
        known.delete(a);
        a.mech.object.traverse((o) => {
          if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
          o.geometry.dispose();
          for (const m of [o.material].flat() as THREE.Material[]) m.dispose();
        });
      }
      for (const a of actors) {
        if (!known.has(a)) {
          inkLines(a.mech);
          known.set(a, burnOf(a.mech, lines));
        }
        burns.set(a, known.get(a));
        stage.scene.add(a.mech.object);
      }
      if (yard) {
        stage.scene.remove(yard);
        yard.dispose();
      }
      stones = chunks;
      yard = new THREE.InstancedMesh(BOX, stone, chunks.length);
      chunks.forEach((c, i) => yard!.setColorAt(i, new THREE.Color(...c.paint)));
      yard.castShadow = yard.receiveShadow = true;
      yard.frustumCulled = false; // they fly
      stage.scene.add(yard);
    },
    use(p) {
      particles?.dispose();
      player = p;
      particles = new Particles();
      stage.scene.add(particles.group);
    },
    draw(cam, told, lined) {
      particles!.around = told;
      particles!.update(player, cam.position);
      for (const [a, burn] of burns) burn?.(a === lined ? player : nobody, a === lined);
      stones.forEach((c, i) => {
        built.compose(new THREE.Vector3(...c.mid), turn.setFromAxisAngle(UP, c.turn), new THREE.Vector3(...c.half));
        yard!.setMatrixAt(i, built.premultiply(c.m));
      });
      if (yard) yard.instanceMatrix.needsUpdate = true;
      stage.draw(cam, undefined, particles!.bends);
      stage.show();
    },
    loose(mesh, there) {
      if (there) stage.scene.add(mesh);
      else {
        stage.scene.remove(mesh);
        mesh.geometry.dispose();
      }
    },
    size(w, h, sharp) {
      stage.renderer.setPixelRatio(sharp);
      stage.renderer.setSize(w, h, false);
    },
  };
}
