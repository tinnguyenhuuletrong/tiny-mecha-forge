// What an author writes. tsc rejects a wrong shape key, bone, slot or colour before anything is drawn.

import type { Effect } from "../fx/format.ts";

/** [x, y, z] in u (a mech is about 100u tall). +x is the mech's own left, +y up, +z forward. */
export type Vec3 = readonly [number, number, number];
export type Vec2 = readonly [number, number];
type Side = "L" | "R";

export type Bone =
  | "root"
  | "hips"
  | "skirtB"
  | "chest"
  | "head"
  | "back"
  | `${"skirtF" | "skirtS" | "wing" | "shoulder" | "upperArm" | "foreArm" | "hand" | "grip" | "shield" | "upperLeg" | "lowerLeg" | "foot" | "drone"}.${Side}`
  | FormSlot;

export type Finish = "gloss" | "armor" | "matte" | "frame" | "metal" | "glow";
export type Paint = string | { color: string; finish?: Finish };
export type Palette = Readonly<Record<string, Paint>>;

/** A raised panel in a second colour. */
export interface Inset<C extends string = string> {
  color: C;
  margin?: number;
  lift?: number;
  face?: "front" | "back" | "both" | "left" | "right" | "top";
}
export type Axis = "x" | "y" | "z";
/** One cross-section of a loft. */
export interface Ring {
  y: number;
  w: number;
  d: number;
  x?: number;
  z?: number;
  corner?: number;
}

interface Common<C extends string> {
  /** Unique and plain: the checker talks about parts by name. */
  name: string;
  color: C;
  pos?: Vec3;
  /** Degrees about x, y, z. */
  rot?: Vec3;
  /** Also copy across x = 0 of the same bone (eyes, twin nozzles). */
  mirror?: boolean;
  /** On a ".L" bone: do not copy to ".R". */
  side?: "only";
  /** The name of a part on the same bone: this one's near side is pulled onto it, so no air is left along the seam. */
  weld?: string;
  /** step, turn and scale go from copy to copy; orbit turns each copy round orbitAt (the joint if left out). */
  copies?: { n: number; step?: Vec3; turn?: Vec3; scale?: number; orbit?: Vec3; orbitAt?: Vec3 };
  note?: string;
}

/** A colour written out instead of taken from the palette: "#d4af37", or with a finish, "#d4af37/metal". */
export type FreeColor = `#${string}`;
/** Baked triangles: free() in forge.ts makes these. No colour means the part's own. */
export interface MeshPiece<C extends string = string> {
  color?: C | FreeColor;
  at: readonly number[];
  tri: readonly number[];
}

/** Eight ready shapes and one free one. `size` is always [width, height, depth]. */
export type Shape<C extends string = string> =
  | { shape: "box"; size: Vec3; chamfer?: number; taper?: Vec2; shear?: Vec2; inset?: Inset<C> }
  | { shape: "plate"; outline: readonly Vec2[]; depth: number; bevel?: number; bend?: number; inset?: Inset<C> }
  | { shape: "loft"; rings: readonly Ring[]; corner?: number }
  | { shape: "cyl"; r: number; r2?: number; h: number; sides?: number; axis?: Axis; bevel?: number }
  | { shape: "lathe"; profile: readonly Vec2[]; sides?: number; axis?: Axis }
  | { shape: "ball"; size: Vec3; cut?: number }
  | { shape: "ring"; r: number; thick: number; axis?: Axis; arc?: number }
  | { shape: "tube"; path: readonly Vec3[]; r: number | readonly number[]; ribs?: number; straight?: boolean }
  | { shape: "free"; mesh: readonly MeshPiece<C>[] };

/** A solid of a module: the slot decides the bone. */
export type Solid<C extends string = string> = Common<C> & Shape<C>;
/** Bones armour may sit on. The others belong to what the hand holds, and to the parts of a form. */
export type ArmourBone = Exclude<Bone, `grip.${Side}` | FormSlot>;
/** A solid of a mech, pinned to a bone. */
export type Part<C extends string = string> = Solid<C> & { bone: ArmourBone };

export type Size = "S" | "M" | "L";
export type SlotType = "hand" | "arm" | "shoulder" | "back" | "hip" | "shin" | "crest" | "drone" | FormSlotType;
/** Slots of a form. What sits there is hidden on the robot, and comes out when he has become that form. Each has a bone of its own. */
type FormSlotType = "ship-gun" | "ship-side-gun" | "ship-wing" | "ship-engine" | "tank-gun" | "tank-wheel" | "tank-top-gun" | "tank-plate";
export type FormSlot =
  "ship-gun" | "ship-engine" | "tank-gun" | "tank-top-gun" | "tank-plate" | `${"ship-side-gun" | "ship-wing" | "tank-wheel"}.${Side}`;
export type SlotName = "back" | "crest" | `${"hand" | "arm" | "shoulder" | "hip" | "shin" | "drone"}.${Side}` | FormSlot;
/** What a robot can become. */
export type FormName = "ship" | "tank";
export type RegionName = "head" | "chest" | "waist" | "pack" | `${"pauldron" | "sleeve" | "leg"}.${Side}`;
/** A name without a side means both. */
export type SlotKey = SlotName | SlotType;
export type RegionKey = RegionName | "pauldron" | "sleeve" | "leg";
export type SlotMap = Partial<Record<SlotKey, string>>;
export type Mount = false | { pos?: Vec3; rot?: Vec3; max?: Size };

/** Where a bone goes in another form. */
export interface Fold {
  pos?: Vec3;
  rot?: Vec3;
  /** When it starts, as a share of the jump, 0 to 1. Its mass says how long it takes. Left out: it turns with the body. */
  when?: number;
  /** Bends the route: the part swings out through here before it closes. Same axes as pos and rot. */
  via?: { pos?: Vec3; rot?: Vec3 };
  note?: string;
}
export interface Mode {
  /** What leads the way. Say "head" only if the face is meant to be a figurehead. */
  nose?: RegionName;
  bones?: Partial<Record<ArmourBone, Fold>>;
  /** What a tank turns towards the enemy: the head with the pack if left out. "gun" is for a machine with a cab, and turns only its main gun. */
  turret?: "gun";
}

export interface Mech<C extends string = string> {
  name: string;
  title: string;
  /** What it is, its job, and the shape it repeats. */
  concept: string;
  palette: Readonly<Record<C, Paint>>;
  /** Which colours modules borrow as "@main", "@second", "@accent". The first three if left out. */
  theme?: { main?: NoInfer<C>; second?: NoInfer<C>; accent?: NoInfer<C> };
  /** Pieces of the inner frame to leave out. The head always stays: it is made to fit under the helmet. */
  omitFrame?: readonly FramePart[];
  slots?: SlotMap;
  mounts?: Partial<Record<SlotKey, Mount>>;
  hp?: Partial<Record<RegionName, number>>;
  /** What this body can become. It does so when the slots that the form needs are filled too, see SLOT_TYPES. */
  modes?: Readonly<Partial<Record<FormName, Mode>>>;
  /** How loose the plates hang: 1 if left out, 0 is bolted on, 0.5 swings half as far. */
  loose?: Partial<Record<LooseName, number>>;
  /** His one great move: how the body does it, and what people call it. What is seen and who is hurt comes from his effects on that move. */
  skill?: { move: Skill; title: string };
  /** Effects of the body itself: dust when he lands, steam from the chest. A weapon brings its own. */
  effects?: readonly (Cue & { bone?: ArmourBone })[];
  parts: readonly Part<NoInfer<C> | "frame">[];
}
/** How a body does its great move: leaps and lands on his fists, calls it down from the sky, turns like a top, or opens his chest. */
export type Skill = "stomp" | "call" | "whirl" | "open";
/** An effect, and when it plays. The effect is effects/<name>.ts. */
export interface Cue {
  play: string;
  /**
   * "shot": each time it fires, at its muzzle. "swing": as long as the weapon hurts. "land": he comes down, from a jump or as something else.
   * "always": it never stops. A list of moves, ["run", "to-ship"]: as long as one of them plays.
   * An effect without `loop` plays once instead, when the blow or the move begins, or at a moment in it: ["thrust@hit"], ["jump@leap"], ["slash@swing"].
   * "hit" and "break": the game knows where: a blow or a shot lands, a piece falls off.
   */
  on: "shot" | "swing" | "land" | "always" | "hit" | "break" | readonly string[];
  /** Where, in u: in the module's own space, or on a mech in the space of `bone`. A shot does not need it. */
  at?: Vec3;
  /** Which way it points: +z if left out. */
  toward?: Vec3;
  /** Also across x = 0 (twin nozzles), and on the other foot if `bone` is a foot. */
  mirror?: boolean;
  /** 2: twice as big. */
  size?: number;
  /** A colour of this module's own palette, such as "edge": the effect uses it where it says "@accent". */
  color?: string;
}
/** What swings by itself when he moves. */
export type LooseName = "skirtF" | "skirtS" | "skirtB" | "shoulder" | "wing" | "back" | "shield";
/**
 * In a hand: a gun runs along the forearm, a blade stands across the fist, a staff too, and it stays upright in every clip.
 * A palm is worn on the open hand: the wrist bends back, and it shoots out of the palm.
 */
export type Hold = "gun" | "blade" | "staff" | "palm";
export interface Module<C extends string = string> {
  name: string;
  title: string;
  concept: string;
  fits: readonly SlotType[];
  size: Size;
  hold?: Hold;
  /**
   * For a two-handed weapon: where the other fist closes, 7 to 20u from the grip, and which way the bar it closes on runs
   * ("z" if left out). Used when the other hand is empty and its arm carries nothing; otherwise the weapon is held in one.
   */
  second?: { at: Vec3; along?: "x" | "y" | "z" };
  hp?: number;
  /** Where shots leave, in the module's own space. */
  muzzles?: readonly Vec3[];
  effects?: readonly Cue[];
  palette: Readonly<Record<C, Paint>>;
  parts: readonly Solid<NoInfer<C> | "frame">[];
}
export interface Loadout {
  name: string;
  title: string;
  concept: string;
  /** The mech this starts from. */
  base: string;
  /** Armour borrowed from other mechs, or "none" for the bare frame. */
  regions?: Partial<Record<RegionKey, string>>;
  slots?: SlotMap;
  /** Moves a hardpoint for this refit only, such as a shield that meets a borrowed shoulder. */
  mounts?: Partial<Record<SlotKey, Mount>>;
}
export type FramePart =
  | "pelvis"
  | "waist"
  | "core"
  | "neck"
  | "backplate"
  | "wingmount"
  | "shoulderball"
  | "upperarm"
  | "elbow"
  | "forearm"
  | "fist"
  | "knuckles"
  | "thumb"
  | "hipball"
  | "thigh"
  | "knee"
  | "shin"
  | "ankle"
  | "footcore";
export interface Library {
  mechs: Record<string, Mech>;
  modules: Record<string, Module>;
  effects?: Record<string, Recipe>;
}
/** An effect as an author writes it. Its colours may also be "@main", "@second" and "@accent", of the mech that plays it. */
export interface Recipe extends Omit<Effect, "fx"> {
  title: string;
  concept: string;
}
