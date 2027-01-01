// The yard of the arena: what stands there, what breaks, and how to walk round it.
//
//   block    a thing that breaks as one: a piece of a wall, a crate, a drum of fuel
//   chunk    a piece of a block. It stands, it flies, it lies there, and later it flies home
//   solids   what stands now, as few boxes as it can: for robots, rays and sparks
//
// No picture here: screens.ts draws the chunks, and arena.ts says what hits them.
import * as THREE from "three";
import { type Solid, pack, strike } from "../fx/extra/solids.ts";
import type { Vec3 } from "../fx/format.ts";

export type Stuff = "edge" | "stone" | "wood" | "fuel";
export interface Chunk {
  mid: Vec3;
  half: Vec3;
  turn: number;
  paint: Vec3;
  /** Where it is now, seen from where it was built. */
  m: THREE.Matrix4;
}
interface Loose extends Chunk {
  pos: THREE.Vector3;
  rot: THREE.Quaternion;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  from?: [THREE.Vector3, THREE.Quaternion];
}
interface Block {
  stuff: Stuff;
  solid: Solid;
  /** The wall it belongs to: neighbours that stand are one box. */
  wall: number;
  hp: number;
  chunks: Loose[];
  /** Seconds since it broke. */
  down?: number;
}
const PAINT: Record<Stuff, readonly Vec3[]> = {
    edge: [
      [0.4, 0.45, 0.53],
      [0.46, 0.51, 0.59],
    ],
    stone: [
      [0.55, 0.6, 0.68],
      [0.61, 0.65, 0.72],
    ],
    wood: [
      [0.55, 0.33, 0.16],
      [0.63, 0.4, 0.2],
    ],
    fuel: [
      [0.8, 0.13, 0.07],
      [0.92, 0.72, 0.2],
    ],
  },
  TOUGH: Record<Stuff, number> = { edge: Infinity, stone: 2, wood: 1, fuel: 1 },
  /** So long the pieces lie there, and so long they fly home. */
  REST = 9,
  HOME = 0.7,
  /** How thick a robot is for a wall. */
  THICK = 0.5,
  CELL = 0.25,
  SIZE = { x: 5.5, z: 3.6 };

/** From here to there in blocks of half a metre, `high` metres. */
const row = (stuff: Stuff, x: number, z: number, along: "x" | "z", many: number, high = 0.8) =>
    Array.from({ length: many }, (_, i): [Stuff, Solid] => {
      const k = (i - (many - 1) / 2) * 0.5;
      return [stuff, { pos: [along === "x" ? x + k : x, high / 2, along === "z" ? z + k : z], half: [0.25, high / 2, 0.25] }];
    }),
  crate = (x: number, z: number, turn: number, half = 0.34, y = 0): [Stuff, Solid] => [
    "wood",
    { pos: [x, y + half, z], half: [half, half, half], turn },
  ],
  drum = (x: number, z: number): [Stuff, Solid] => ["fuel", { pos: [x, 0.36, z], half: [0.2, 0.36, 0.2] }];
const PLAN: [Stuff, Solid][][] = [
  row("edge", 0, -3.85, "x", 23),
  row("edge", 0, 3.85, "x", 23),
  row("edge", -5.75, 0, "z", 15),
  row("edge", 5.75, 0, "z", 15),
  row("stone", -2.8, -1.2, "z", 4),
  row("stone", 2.9, 1.2, "z", 4),
  row("stone", 0.6, -1.6, "x", 4),
  row("stone", -0.9, 1.6, "x", 4),
  row("stone", -3.5, 1.3, "x", 1, 1.3), // pillars
  row("stone", 3.4, -1.5, "x", 1, 1.3),
  ...[
    crate(5.05, -1.2, 0.5),
    crate(4.9, -0.45, 0.1, 0.28),
    crate(-5, 1.4, -0.3),
    crate(-4.4, 1.75, 0.35, 0.28),
    crate(0.35, 3.25, 0.25, 0.28),
    crate(-3.1, -3.15, -0.2, 0.3),
    drum(-2.3, -1.75),
    drum(2.35, 1.75),
    drum(3.95, -1.75),
    drum(-0.15, 3.3),
    drum(-3.6, -3.25),
  ].map((b) => [b]),
];
/** Where somebody may stand, and where he comes back. */
export const SPOTS = [[-4.5, -2.6], [-1.3, -2.7], [2, -2.7], [4.8, -2.7], [4.6, 0.6], [4.4, 2.6], [1.5, 2.6], [-2.6, 2.7], [-4.6, 2.8], [-4.5, -0.3], [-1.3, 0], [1.3, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z)); // prettier-ignore
/** Cuts a block into stones of different sizes. A crate is planks round nothing, and a drum is rings. */
function cut(stuff: Stuff, { pos, half, turn = 0 }: Solid, odd: number, lot: () => number): Loose[] {
  const paint = PAINT[stuff],
    piece = (at: Vec3, size: Vec3, spun: number, colour: Vec3): Loose => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)],
        mid: Vec3 = [pos[0] + c * at[0] + s * at[2], pos[1] + at[1], pos[2] + c * at[2] - s * at[0]],
        shade = stuff === "edge" ? 1 : 0.94 + 0.1 * lot();
      return {
        mid,
        half: size,
        turn: turn + spun,
        paint: colour.map((v) => v * shade) as unknown as Vec3,
        m: new THREE.Matrix4(),
        pos: new THREE.Vector3(...mid),
        rot: new THREE.Quaternion(),
        v: new THREE.Vector3(),
        spin: new THREE.Vector3(),
      };
    };
  if (stuff === "edge") return [piece([0, 0, 0], [half[0] * 0.965, half[1], half[2] * 0.965], 0, paint[odd]!)];
  if (stuff === "fuel")
    return [-1, 0, 1].flatMap((ring) =>
      [0, Math.PI / 4].map((spun) => piece([0, (ring * half[1] * 2) / 3, 0], [half[0] * (ring ? 0.84 : 0.88), half[1] / 3, half[2] * (ring ? 0.84 : 0.88)], spun, paint[ring ? 0 : 1]!)),
    ); // prettier-ignore
  if (stuff === "wood") {
    const [h, thin] = [half[0], half[0] * 0.13],
      side = (spun: 0 | 1, sign: 1 | -1) =>
        [-1, 0, 1].map((k) => {
          const out = sign * (h - thin);
          return piece(spun ? [out, (k * h * 2) / 3, 0] : [0, (k * h * 2) / 3, out], spun ? [thin, h * 0.31, h * 0.98] : [h * 0.72, h * 0.31, thin], 0, paint[k ? 0 : 1]!);
        }); // prettier-ignore
    return [...side(0, 1), ...side(0, -1), ...side(1, 1), ...side(1, -1), ...[-1, 0, 1].map((k) => piece([(k * h * 2) / 3, h - thin, 0], [h * 0.31, thin, h * 0.74], 0, paint[k ? 1 : 0]!))]; // prettier-ignore
  }
  // Each side is cut once, not in the middle. A pillar is cut more often from top to bottom.
  const cuts = (long: number, many: number) => {
      const at = [-long, ...Array.from({ length: many - 1 }, (_, i) => -long + (2 * long * (i + 1 + (lot() - 0.5) * 0.5)) / many), long];
      return at.slice(1).map((v, i) => [(v + at[i]!) / 2, (v - at[i]!) / 2] as const);
    },
    [xs, ys] = [cuts(half[0] * 0.965, 2), cuts(half[1], half[1] > 0.5 ? 4 : 2)];
  return ys.flatMap(([y, h]) => xs.flatMap(([x, w]) => cuts(half[2] * 0.965, 2).map(([z, d]) => piece([x, y, z], [w, h, d], 0, paint[odd]!)))); // prettier-ignore
}

export class Yard {
  readonly blocks: Block[];
  readonly chunks: Chunk[];
  /** What stands now. */
  solids: Solid[] = [];
  /** The walls round the yard: a ship flies over the rest, and what runs over the floor goes through the rest. */
  readonly edge: Solid[];
  private packed = new Float32Array();
  private readonly outside: Float32Array;
  constructor(private readonly lot: () => number = Math.random) {
    this.blocks = PLAN.flatMap((wall, n) =>
      wall.map(([stuff, solid], i) => ({ stuff, solid, wall: n, hp: TOUGH[stuff], chunks: cut(stuff, solid, i % 2, lot) })),
    );
    this.chunks = this.blocks.flatMap((b) => b.chunks);
    this.build();
    this.edge = this.solids.filter((s) => Math.abs(s.pos[0]) > 5.7 || Math.abs(s.pos[2]) > 3.8);
    this.outside = pack(this.edge);
  }
  /** Neighbours that stand in one wall become one box. */
  private build() {
    this.solids = [];
    let [last, wall]: [Solid | undefined, number] = [undefined, -1];
    for (const b of this.blocks) {
      if (b.down !== undefined) last = undefined;
      else if (last && b.wall === wall) {
        const k = b.solid.pos[0] === last.pos[0] ? 2 : 0,
          [from, to] = [last.pos[k] - last.half[k], b.solid.pos[k] + b.solid.half[k]],
          [pos, half] = [[...last.pos], [...last.half]] as [[number, number, number], [number, number, number]];
        [pos[k], half[k]] = [(from + to) / 2, (to - from) / 2];
        this.solids[this.solids.length - 1] = last = { pos, half };
      } else this.solids.push((last = b.solid));
      wall = b.wall;
    }
    this.packed = pack(this.solids);
  }
  /** The first thing that stands on a way. `over`: he flies over all but the edge. */
  hit = (from: Vec3, to: Vec3, body = THICK, over = false) => strike(over ? this.outside : this.packed, from, to, body);
  free = (a: THREE.Vector3, b: THREE.Vector3, body = THICK) => !this.hit([a.x, 0.3, a.z], [b.x, 0.3, b.z], body);
  /** Something hits what stands so near to a place. Returns what broke. */
  smash(at: THREE.Vector3, far: number, much = 1, push = 3): Block[] {
    const broken = this.blocks.filter((b) => {
      if (b.down !== undefined || b.stuff === "edge") return false;
      const { pos, half } = b.solid,
        gap = Math.hypot(Math.max(0, Math.abs(at.x - pos[0]) - half[0]), Math.max(0, Math.abs(at.z - pos[2]) - half[2]));
      return gap < far && (b.hp -= much) <= 0;
    });
    for (const b of broken) {
      b.down = 0;
      for (const c of b.chunks) {
        const out = c.pos.clone().sub(at).setY(0);
        if (out.lengthSq() < 1e-6) out.set(this.lot() - 0.5, 0, this.lot() - 0.5);
        c.v.copy(out.normalize().multiplyScalar(push * (0.5 + 0.6 * this.lot()))).setY(push * (0.5 + 0.6 * this.lot()));
        c.v.x += this.lot() - 0.5;
        c.v.z += this.lot() - 0.5;
        c.spin.set(this.lot() - 0.5, this.lot() - 0.5, this.lot() - 0.5).multiplyScalar(4 * push);
      }
    }
    if (broken.length) this.build();
    return broken;
  }
  /** `stands`: who is there now. A wall does not grow through somebody. `holes` pull on all that is loose. */
  step(dt: number, stands: readonly THREE.Vector3[] = [], holes: readonly THREE.Vector3[] = []) {
    let changed = false;
    for (const b of this.blocks) {
      if (b.down === undefined) continue;
      const { pos, half } = b.solid,
        taken = stands.some((p) => Math.abs(p.x - pos[0]) < half[0] + THICK + 0.1 && Math.abs(p.z - pos[2]) < half[2] + THICK + 0.1);
      // On the way home nothing stops it. But it does not start as long as somebody stands there.
      if (b.down < REST || (taken && !b.chunks[0]!.from)) {
        b.down = Math.min(REST, b.down + dt);
        for (const c of b.chunks) this.fly(c, dt, holes);
      } else {
        b.down += dt;
        const k = Math.min(1, (b.down - REST) / HOME),
          ease = k * k * (3 - 2 * k);
        for (const c of b.chunks) {
          c.from ??= [c.pos.clone(), c.rot.clone()];
          c.pos.lerpVectors(c.from[0], new THREE.Vector3(...c.mid), ease);
          c.pos.y += Math.sin(Math.PI * k) * 0.5;
          c.rot.slerpQuaternions(c.from[1], new THREE.Quaternion(), ease);
        }
        if (k === 1) {
          this.home(b);
          changed = true;
        }
      }
      for (const c of b.chunks) place(c);
    }
    if (changed) this.build();
  }
  /** All stands again, at once. */
  mend() {
    for (const b of this.blocks) this.home(b);
    this.build();
  }
  private home(b: Block) {
    Object.assign(b, { down: undefined, hp: TOUGH[b.stuff] });
    for (const c of b.chunks) {
      c.pos.set(...c.mid);
      c.rot.identity();
      c.from = undefined;
      place(c);
    }
  }
  private fly(c: Loose, dt: number, holes: readonly THREE.Vector3[]) {
    for (const h of holes) {
      const to = h.clone().setY(0.7).sub(c.pos),
        far = to.length();
      if (far < 2.4 && far > 0.05) c.v.addScaledVector(to, (dt * 26) / far).multiplyScalar(1 - dt * 1.5);
    }
    const low = Math.min(...c.half);
    if (c.v.lengthSq() < 1e-4 && c.pos.y <= low + 1e-3) return; // it lies there
    c.v.y -= 9 * dt;
    c.pos.addScaledVector(c.v, dt);
    const turn = c.spin.length();
    if (turn > 0.01) c.rot.premultiply(new THREE.Quaternion().setFromAxisAngle(c.spin.clone().divideScalar(turn), turn * dt));
    if (c.pos.y < low) {
      c.pos.y = low;
      c.v.set(c.v.x * 0.6, Math.abs(c.v.y) > 0.6 ? -c.v.y * 0.3 : 0, c.v.z * 0.6);
      c.spin.multiplyScalar(0.5);
    }
    for (const [k, most] of [["x", SIZE.x - low], ["z", SIZE.z - low]] as const)
      if (Math.abs(c.pos[k]) > most) {
        c.pos[k] = Math.sign(c.pos[k]) * most;
        c.v[k] *= -0.4;
      } // prettier-ignore
  }
  /** The nearest place where a robot can stand, if only the edge is there. */
  within = (p: THREE.Vector3) => {
    const [x, z] = [SIZE.x - THICK - 0.02, SIZE.z - THICK - 0.02];
    return new THREE.Vector3(THREE.MathUtils.clamp(p.x, -x, x), 0, THREE.MathUtils.clamp(p.z, -z, z));
  };
  /** A way round all that stands: the corners he walks to, the last one is the goal. A goal inside a wall is moved out of it. */
  path(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    let goal = this.within(to);
    const stands = this.free(goal, goal);
    if (stands && this.free(from, goal)) return [goal];
    const [nx, nz] = [Math.floor((2 * SIZE.x) / CELL), Math.floor((2 * SIZE.z) / CELL)],
      at = (i: number) => new THREE.Vector3(-SIZE.x + ((i % nx) + 0.5) * CELL, 0, -SIZE.z + (Math.floor(i / nx) + 0.5) * CELL),
      cell = (p: THREE.Vector3) =>
        THREE.MathUtils.clamp(Math.floor((p.z + SIZE.z) / CELL), 0, nz - 1) * nx +
        THREE.MathUtils.clamp(Math.floor((p.x + SIZE.x) / CELL), 0, nx - 1),
      shut = Array.from({ length: nx * nz }, (_, i) => !this.free(at(i), at(i)));
    // On a wall: the nearest place beside it where he can stand.
    if (!stands) goal = shut.flatMap((no, i) => (no ? [] : [at(i)])).reduce((a, b) => (b.distanceTo(goal) < a.distanceTo(goal) ? b : a), from);
    if (!stands && this.free(from, goal)) return [goal];
    const [a, b] = [cell(from), cell(goal)],
      came = new Map([[b, b]]),
      cost = new Map([[b, 0]]);
    // From the goal back to him. The yard is small: the next cell is found by looking at all that are open.
    const open = new Set([b]);
    while (open.size && !came.has(a)) {
      let i = -1;
      for (const k of open) if (i < 0 || cost.get(k)! < cost.get(i)!) i = k;
      open.delete(i);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const [x, z] = [(i % nx) + dx, Math.floor(i / nx) + dz],
          j = z * nx + x,
          far = cost.get(i)! + Math.hypot(dx, dz);
        if (x < 0 || z < 0 || x >= nx || z >= nz || (shut[j] && j !== a) || (dx && dz && (shut[i + dx] || shut[i + dz * nx])) || far >= (cost.get(j) ?? Infinity)) continue;
        cost.set(j, far);
        came.set(j, i);
        open.add(j);
      } // prettier-ignore
    }
    if (!came.has(a)) return [from.clone()]; // walled in
    const cells = [from];
    for (let i = a; i !== b; i = came.get(i)!) cells.push(at(came.get(i)!));
    cells[cells.length - 1] = goal;
    // Only the corners: as far as he sees, he goes straight.
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < cells.length - 1;) {
      let k = cells.length - 1;
      while (k > i + 1 && !this.free(cells[i]!, cells[k]!)) k--;
      out.push(cells[k]!);
      i = k;
    }
    return out;
  }
}
const back = new THREE.Matrix4(),
  ONE = new THREE.Vector3(1, 1, 1);
function place(c: Loose) {
  c.m.compose(c.pos, c.rot, ONE).multiply(back.makeTranslation(-c.mid[0], -c.mid[1], -c.mid[2]));
}
