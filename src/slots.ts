// What can come off a mech and what can go on it.
//
// REGIONS are the mech's own armour, cut into pieces that break off or swap with another mech's.
// SLOTS are hardpoints where a module (gun, shield, rocket pod...) plugs in.

import type { Bone, Hold, Loadout, Mech, Mount, RegionName, Size, SlotName, SlotType, Vec3 } from "./types.ts";

/** region -> the bones whose armour belongs to it. Hardpoints in `carries` fall with it. */
type Region = { bones: Bone[]; carries: SlotName[]; hp: number };
const side = (s: "L" | "R") =>
  ({
    [`pauldron.${s}`]: { bones: [`shoulder.${s}`], carries: [`shoulder.${s}`], hp: 50 },
    [`sleeve.${s}`]: { bones: [`upperArm.${s}`, `foreArm.${s}`, `hand.${s}`, `shield.${s}`], carries: [`arm.${s}`], hp: 40 },
    [`leg.${s}`]: { bones: [`upperLeg.${s}`, `lowerLeg.${s}`, `foot.${s}`], carries: [`shin.${s}`], hp: 80 },
  }) as Record<`${"pauldron" | "sleeve" | "leg"}.${typeof s}`, Region>;
export const REGIONS: Record<RegionName, Region> = {
  head: { bones: ["head"], carries: ["crest"], hp: 60 },
  chest: { bones: ["chest"], carries: [], hp: 120 },
  waist: { bones: ["hips", "skirtF.L", "skirtF.R", "skirtS.L", "skirtS.R", "skirtB"], carries: ["hip.L", "hip.R"], hp: 60 },
  pack: { bones: ["back", "wing.L", "wing.R"], carries: ["back"], hp: 50 },
  ...side("L"),
  ...side("R"),
};
export const REGION_OF = Object.fromEntries((Object.keys(REGIONS) as RegionName[]).flatMap((r) => REGIONS[r].bones.map((b) => [b, r]))) as Partial<
  Record<Bone, RegionName>
>;

/**
 * The room a "free" shape may fill on each bone: [min, max] from the joint, in u. Roomy enough for the wildest finished
 * mech here, tight enough that a head stays a head. ".R" is the mirror image.
 */
export const ROOMS: Record<string, readonly [Vec3, Vec3]> = {
  head: [
    [-34, -8, -28],
    [34, 58, 28],
  ],
  chest: [
    [-20, -5, -16],
    [20, 20, 19],
  ],
  back: [
    [-28, -24, -34],
    [28, 62, 4],
  ],
  wing: [
    [-9, -50, -34],
    [48, 45, 11],
  ],
  shoulder: [
    [-6, -17, -22],
    [28, 24, 20],
  ],
  upperArm: [
    [-8, -13, -9],
    [9, 7, 9],
  ],
  foreArm: [
    [-10, -14, -12],
    [14, 5, 13],
  ],
  hand: [
    [-9, -8, -9],
    [9, 4, 9],
  ],
  shield: [
    [-18, -28, -18],
    [18, 28, 18],
  ],
  hips: [
    [-14, -11, -14],
    [14, 8, 15],
  ],
  skirtF: [
    [-11, -19, -4],
    [11, 5, 10],
  ],
  skirtS: [
    [-3, -21, -13],
    [10, 6, 13],
  ],
  skirtB: [
    [-18, -34, -18],
    [18, 5, 4],
  ],
  upperLeg: [
    [-9, -15, -10],
    [10, 2, 11],
  ],
  lowerLeg: [
    [-11, -15, -17],
    [14, 11, 14],
  ],
  foot: [
    [-11, -8, -15],
    [12, 7, 21],
  ],
  drone: [
    [-24, -24, -24],
    [24, 24, 24],
  ],
};

export const SIZES: Size[] = ["S", "M", "L"];
export const HP = { S: 20, M: 40, L: 70 };

/**
 * Slot types. A module is drawn once in its own space with its plug at the origin:
 *   shoulder, back, hip, shin, crest   +Y points OUT of the socket, +Z is forward (on the back: up)
 *   hand                               +Z is the muzzle or blade tip, +Y up, origin is the grip
 *   drone                              +Z is forward, +Y up, origin is its middle
 *   arm                                +Z is the face of the shield, +Y up, origin is the strap
 * `box` is the room a module of each size may fill: [min, max] in the module's space, in u.
 * `line` is where the socket sits on the bone; how far out it sits is found by feeling for the armour.
 */
type Room = readonly [Vec3, Vec3];
export interface SlotDef {
  sides: boolean;
  bone: string;
  fixed?: boolean;
  line: Vec3;
  rot: Vec3;
  box: Record<Size, Room>;
  what: string;
}
const O: Vec3 = [0, 0, 0];
export const SLOT_TYPES: Record<SlotType, SlotDef> = {
  hand: {
    sides: true,
    bone: "grip",
    fixed: true,
    line: O,
    rot: O,
    box: {
      S: [
        [-6, -8, -12],
        [6, 15, 20],
      ],
      M: [
        [-9, -15, -18],
        [9, 20, 38],
      ],
      L: [
        [-15, -26, -24], // deep below the bar: the blade of a scythe hangs there
        [15, 18, 62],
      ],
    },
    what: "guns and blades",
  },
  arm: {
    sides: true,
    bone: "shield",
    fixed: true,
    line: O,
    rot: O,
    box: {
      S: [
        [-10, -10, -5],
        [10, 10, 9],
      ],
      M: [
        [-14, -19, -5],
        [14, 19, 12],
      ],
      L: [
        [-17, -26, -5],
        [17, 26, 14],
      ],
    },
    what: "shields, bucklers, wrist weapons",
  },
  shoulder: {
    sides: true,
    bone: "shoulder",
    line: [11, 6, 0],
    rot: [0, 0, 0],
    box: {
      S: [
        [-5, -2, -7],
        [5, 9, 8],
      ],
      M: [
        [-7, -2, -11],
        [7, 15, 15],
      ],
      L: [
        [-9, -2, -22],
        [9, 22, 32],
      ],
    },
    what: "rocket pods, cannons, lamps",
  },
  back: {
    sides: false,
    bone: "back",
    line: [0, -1, -5],
    rot: [-90, 0, 0],
    box: {
      S: [
        [-7, -2, -7],
        [7, 9, 8],
      ],
      M: [
        [-13, -2, -15],
        [13, 15, 13],
      ],
      L: [
        [-27, -2, -26],
        [27, 24, 18],
      ],
    },
    what: "boosters, tanks, launchers",
  },
  hip: {
    sides: true,
    bone: "skirtS",
    line: [3, -5, 0],
    rot: [0, 0, -90],
    box: {
      S: [
        [-4, -2, -6],
        [6, 6, 6],
      ],
      M: [
        [-5, -2, -10],
        [9, 8, 10],
      ],
      L: [
        [-6, -2, -24],
        [12, 10, 24],
      ],
    },
    what: "magazines, grenades, sheaths",
  },
  shin: {
    sides: true,
    bone: "lowerLeg",
    line: [6, -6, 0],
    rot: [0, 0, -90],
    box: {
      S: [
        [-4, -2, -5],
        [4, 5, 5],
      ],
      M: [
        [-6, -2, -7],
        [6, 8, 8],
      ],
      L: [
        [-7, -2, -10],
        [7, 11, 11],
      ],
    },
    what: "micro missiles, side thrusters",
  },
  crest: {
    sides: false,
    bone: "head",
    line: [0, 27, -2],
    rot: [0, 0, 0],
    box: {
      S: [
        [-5, -2, -5],
        [5, 8, 6],
      ],
      M: [
        [-9, -2, -9],
        [9, 15, 10],
      ],
      L: [
        [-14, -2, -14],
        [14, 24, 14],
      ],
    },
    what: "antennae, radar, horns",
  },
  drone: {
    sides: true,
    bone: "drone",
    fixed: true,
    line: O,
    rot: O,
    box: {
      S: [
        [-6, -6, -8],
        [6, 6, 10],
      ],
      M: [
        [-9, -9, -13],
        [9, 9, 16],
      ],
      L: [
        [-12, -12, -18],
        [12, 12, 22],
      ],
    },
    what: "units that float beside the mech",
  },
};
/** The room of a size in a slot. A staff never swings past the floor, so it may stand taller than a blade. */
export function roomOf(type: SlotType, size: Size, hold?: Hold): readonly [Vec3, Vec3] {
  const [lo, hi] = SLOT_TYPES[type].box[size];
  return hold === "staff" ? [lo, [hi[0], hi[1], hi[2] + 20]] : [lo, hi];
}

/** Every slot by full name: {type, side, bone}. */
export interface Slot {
  type: SlotType;
  side: "L" | "R" | null;
  bone: Bone;
}
export const SLOTS = {} as Record<SlotName, Slot>;
for (const [type, t] of Object.entries(SLOT_TYPES) as [SlotType, SlotDef][])
  for (const side of t.sides ? (["L", "R"] as const) : [null])
    SLOTS[(side ? `${type}.${side}` : type) as SlotName] = { type, side, bone: (side ? `${t.bone}.${side}` : t.bone) as Bone };
export const slotNames = Object.keys(SLOTS) as SlotName[];
export const regionNames = Object.keys(REGIONS) as RegionName[];
/** The armour a hardpoint is bolted to, if any. */
export const regionUnder = (slot: SlotName): RegionName | undefined => regionNames.find((r) => REGIONS[r].carries.includes(slot));

/** {"shoulder": "x", "hand.R": "y"} -> one entry per full slot name. A name without a side fills both; an exact name wins. */
export function spread<K extends string, V>(map: Partial<Record<string, V>> | undefined, known: Record<K, unknown>): Partial<Record<K, V>> {
  const out: Partial<Record<K, V>> = {},
    has = (k: string): k is K => k in known,
    all = Object.entries(map ?? {}) as [string, V][];
  for (const [k, v] of all) if (!has(k)) for (const s of [".L", ".R"]) if (has(k + s)) out[(k + s) as K] = v;
  for (const [k, v] of all) if (has(k)) out[k] = v;
  return out;
}
/** How a hardpoint sits: what the mech says, then what the refit changes about it. */
export function mountOf(mech: Pick<Mech, "mounts">, slot: SlotName, refit?: Loadout["mounts"]): Mount | undefined {
  const [own, more] = [mech.mounts, refit].map((m) => spread<SlotName, Mount>(m, SLOTS)[slot]);
  return own && more ? { ...own, ...more } : (more ?? own);
}
