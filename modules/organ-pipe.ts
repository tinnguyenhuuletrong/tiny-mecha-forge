import { defineModule, each } from "../src/forge.ts";

// Room for size M on "hand": x -9 to 9, y -17 to 17, z -18 to 35 (a gun ends at z = 38 or it cuts the floor).
// +z is the muzzle or blade tip, +y up, the origin is the grip.
// The gun ends at z = 38 so it does not cut the floor.
const tubes = [
  { x: -6, r: 1.4, end: 30 },
  { x: -3, r: 1.6, end: 34 },
  { x: 0, r: 1.8, end: 38 },
  { x: 3, r: 1.6, end: 34 },
  { x: 6, r: 1.4, end: 30 },
];

export default defineModule({
  name: "organ-pipe",
  title: "Organ rifle",
  concept:
    "A church organ's pipes, bundled into a rifle: five bronze tubes, the tallest in the middle, standing on one windchest. The centre pipe fires; the others make it look like an instrument.",
  fits: ["hand", "ship-gun", "tank-gun"],
  size: "M",
  hold: "gun",
  second: { at: [0, -3, 16], along: "y" },
  muzzles: [[0, 5, 38]],
  effects: [{ play: "low-note", on: "shot", color: "trim" }],
  palette: {
    pipe: "@second",
    trim: "@accent",
    dark: { color: "#24272e", finish: "matte" },
  },
  parts: [
    { name: "grip", shape: "box", color: "dark", size: [2.8, 7, 3.6], pos: [0, -0.5, 0] },
    { name: "windchest", shape: "box", color: "dark", size: [16, 10, 8], chamfer: 1, pos: [0, 5, 4] },
    { name: "rail", shape: "box", color: "dark", size: [5, 3.2, 24], pos: [0, 1.2, 17] },
    { name: "foregrip", shape: "cyl", color: "dark", r: 1.5, h: 7, axis: "y", sides: 10, pos: [0, -3, 16] },
    ...each(tubes, (t, i) => ({
      name: `pipe-${i}`,
      shape: "cyl" as const,
      color: "pipe" as const,
      r: t.r,
      h: t.end - 6,
      axis: "z" as const,
      sides: 12,
      pos: [t.x, 5, (6 + t.end) / 2] as [number, number, number],
    })),
    ...each(tubes, (t, i) => ({
      name: `lip-${i}`,
      shape: "cyl" as const,
      color: "trim" as const,
      r: t.r + 0.5,
      h: 2.2,
      axis: "z" as const,
      sides: 12,
      pos: [t.x, 5, 9] as [number, number, number],
    })),
    ...each(tubes, (t, i) => ({
      name: `band-${i}`,
      shape: "cyl" as const,
      color: "trim" as const,
      r: t.r + 0.25,
      h: 1.2,
      axis: "z" as const,
      sides: 12,
      pos: [t.x, 5, 24] as [number, number, number],
    })),
  ],
});
