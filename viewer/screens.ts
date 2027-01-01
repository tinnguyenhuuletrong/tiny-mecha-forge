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
import { type Burn, burnOf, cornersOf } from "./skin.ts";

/** Somebody to draw. `skin` says where each group is now, also of what broke off and flies. */
export interface Actor {
  mech: BuiltMech;
  skin: Skin;
}
export interface Screen {
  /** The most sparks in one layer. */
  most: number;
  put(actors: readonly Actor[], walls: readonly Solid[]): void;
  use(player: Player): void;
  /** `told`: the walls that the particles know. `lined`: the only one that a line goes over now, as in warp-in. */
  draw(cam: THREE.PerspectiveCamera, told: readonly Solid[], lined?: Actor): void;
  /** A piece that flies. The chip draws it with its robot. */
  loose(mesh: THREE.Mesh, there: boolean): void;
  size(w: number, h: number, sharp: number): void;
  /** The graphics chip went away, and this picture stands still for ever. */
  lost?: Promise<unknown>;
}
const HERE = new THREE.Matrix4().elements,
  PAINT = [
    [0.62, 0.68, 0.78],
    [0.7, 0.75, 0.84],
  ],
  WOOD = [0.55, 0.33, 0.16];
/** The triangles of a wall in blocks of half a metre, with a gap between them: place 3, normal 3, paint 3, group. What stands crooked is a crate. */
function blocks({ pos, half, turn = 0 }: Solid, group: number): number[] {
  const out: number[] = [],
    box = solidMesh("box"),
    [nx, nz] = [half[0], half[2]].map((h) => (turn ? 1 : Math.max(1, Math.round(h / 0.25)))) as [number, number],
    size = [half[0] / nx, half[1], half[2] / nz],
    [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (let a = 0; a < nx; a++)
    for (let b = 0; b < nz; b++)
      for (let i = 0; i < box.length; i += 6) {
        const at = [-half[0] + size[0]! * (2 * a + 1), 0, -half[2] + size[2]! * (2 * b + 1)],
          [x, y, z] = at.map((v, k) => v + Math.sign(box[i + k]!) * size[k]! * (k === 1 ? 1 : 0.965)) as [number, number, number],
          [n, m, o] = [box[i + 3]!, box[i + 4]!, box[i + 5]!];
        out.push(
          c * x + s * z + pos[0],
          y + pos[1],
          c * z - s * x + pos[2],
          c * n + s * o,
          m,
          c * o - s * n,
          ...(turn ? WOOD : PAINT[(a + b) % 2]!),
          group,
        );
      }
  return out;
}
export async function chip(canvas: HTMLCanvasElement): Promise<Screen> {
  const host = await Host.create(canvas),
    quality = { ...(matchMedia("(pointer: coarse)").matches ? QUALITY.medium : QUALITY.high), half: true },
    ahead = new THREE.Vector3();
  let from = new Map<Actor, [number, number]>();
  return {
    most: Infinity,
    lost: host.device.lost,
    put(actors, walls) {
      const lists: Float32Array[] = [],
        owner: [Skin, number][] = [];
      from = new Map();
      for (const a of actors) {
        const corners = cornersOf(a.mech),
          first = owner.length,
          many = Object.keys(a.mech.pieces).length * a.mech.skeleton.bones.length;
        for (let i = 9; i < corners.length; i += 10) corners[i]! += first;
        for (let i = 0; i < many; i++) owner.push([a.skin, i]);
        lists.push(corners);
        from.set(a, [first, owner.length]);
      }
      lists.push(new Float32Array(walls.flatMap((w) => blocks(w, owner.length))));
      const corners = new Float32Array(lists.reduce((n, l) => n + l.length, 0));
      lists.reduce((n, l) => (corners.set(l, n), n + l.length), 0);
      host.stand({
        corners,
        groups: owner.length + 1,
        skin: { spots: scatter(corners, 1), group: (i) => (owner[i] ? owner[i][0].group(owner[i][1]) : HERE) },
      });
    },
    use: (player) => host.use(player),
    draw(cam, told, lined) {
      host.solids = told;
      host.only = (lined && from.get(lined)) ?? [0, 0]; // no line for nobody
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
    nobody = { playing: [] } as unknown as Player;
  let yard: THREE.Mesh | undefined, player: Player, particles: Particles | undefined;
  stage.shade(6.5);
  return {
    most: 5000,
    put(actors, walls) {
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
        yard.geometry.dispose();
        (yard.material as THREE.Material).dispose();
      }
      const data = new THREE.InterleavedBuffer(new Float32Array(walls.flatMap((w) => blocks(w, 0))), 10),
        shape = new THREE.BufferGeometry();
      for (const [name, at] of [["position", 0], ["normal", 3], ["color", 6]] as const) shape.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 3, at)); // prettier-ignore
      yard = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
      yard.castShadow = yard.receiveShadow = true;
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
