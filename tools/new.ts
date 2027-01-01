// bun run new mech <name>                     a plain block on every bone, ready to reshape
// bun run new creature <name> <body>         the same on another body: one of bodies/
// bun run new module <name> <slot> <S|M|L>    a block that fills the slot's room, with its plug in the right place.
//                                             For the hand, say "gun", "blade", "staff" or "palm" as the slot
// bun run new effect <name>                   a burst with a flash, a body and bits, ready to change
// bun run new loadout <name> <mech>           a mech with every region and slot written out
import { existsSync } from "node:fs";
import { SIZES, SLOT_TYPES, roomOf, regionNames } from "../src/slots.ts";
import { HOLD_NAMES } from "../src/skeleton.ts";
import type { Size, SlotType } from "../src/types.ts";
import { BODIES } from "../bodies/index.ts";
import { KINDS, ROOT, fail, names } from "./lib.ts";

const [kind, name = "", a = "", b = "M"] = process.argv.slice(2),
  title = name.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const dir = { mech: "mechs", creature: "creatures", module: "modules", loadout: "loadouts", effect: "effects" }[kind ?? ""];
if (!dir) fail("Usage: bun run new mech <name> | creature <name> <body> | module <name> <slot> <S|M|L> | loadout <name> <mech> | effect <name>");
if (!name)
  fail(
    `Give it a name: bun run new ${kind} <name>${{ mech: "", creature: ` <${Object.keys(BODIES).join("|")}>`, module: " <slot> <S|M|L>", loadout: " <mech>", effect: "" }[kind!]}`,
  );
if (!/^[a-z][a-z0-9-]*$/.test(name)) fail("The name must be lower-case letters, digits and dashes.");
if ([...KINDS, "effects" as const].flatMap((k) => names(k)).includes(name)) fail(`"${name}" is taken.`);
const file = `${ROOT}${dir}/${name}.ts`;
if (existsSync(file)) fail(`${file} is already there.`);

let text = "";
const DOWN = "+y points out of the socket, which is DOWN under the ship, +z is the muzzle, to the front, the origin is the plug.";
/** The slots whose space is not the usual one. */
const WAYS: Partial<Record<SlotType, string>> = {
  hand: "+z is the muzzle or blade tip, +y up, the origin is the grip.",
  arm: "+z is the face, +y up, the origin is the strap on the forearm.",
  drone: "+z is forward, +y up, the origin is its middle.",
  back: "+y points out of the socket, +z is up, the origin is the plug.",
  "ship-gun": DOWN,
  "ship-side-gun": DOWN,
  "ship-engine": "+y points out of the socket, to the back, +z is up, the origin is the plug.",
  "tank-plate": "+y points out of the socket, to the front, +z is up, +x is his right, the origin is the plug.",
  "tank-wheel": "+x points away from the tank, +z is forward, y = 0 is the ground. The inner side is at x = 0.",
};
if (kind === "mech") {
  text = (await Bun.file(`${ROOT}templates/mech.ts`).text())
    .replace('name: "starter"', `name: "${name}"`)
    .replace(/title: "[^"]*"/, `title: "${title}"`)
    .replace(/concept: "[^"]*"/, 'concept: "One sentence: what is it, what is its job, what shape does it repeat?"');
} else if (kind === "creature") {
  const body = BODIES[a] ?? fail(`Body must be one of ${Object.keys(BODIES).join(", ")}: bun run new creature ${name} <body>.`);
  text = `import { defineCreature } from "../src/body.ts";
import { ${a.toUpperCase()} } from "../bodies/${a}.ts";

// The bones, and where each joint is: bodies/${a}.ts. The shapes and colours are those of a mech: docs/reference/blueprint.md.
export default defineCreature(${a.toUpperCase()}, {
  name: "${name}",
  title: "${title}",
  concept: "One sentence: what is it, what is its job, what shape does it repeat?",
  palette: { main: "#8d99a6", second: "#e6e2d8", accent: "#d9822b", eye: { color: "#8ff0ff", finish: "glow" } },
  parts: ${JSON.stringify(body.start, null, 2)},
});
`;
} else if (kind === "module") {
  const hold = HOLD_NAMES.find((h) => h === a) ?? null,
    type = (hold ? "hand" : a) as SlotType,
    size = b as Size,
    t = SLOT_TYPES[type];
  if (type === "hand" && !hold) fail(`Say what the hand holds: bun run new module ${name} gun ${size}, or blade, staff, palm.`);
  if (!t)
    fail(
      `Slot must be gun, blade, staff, palm, or one of ${Object.keys(SLOT_TYPES)
        .filter((k) => k !== "hand")
        .join(", ")}.`,
    );
  if (!SIZES.includes(size)) fail("Size must be S, M or L.");
  const [lo, top] = roomOf(type, size, hold ?? undefined),
    hi = hold === "gun" ? [top[0], top[1], Math.min(top[2], 35)] : top, // further, and it cuts the floor when the arm hangs
    mid = [0, 1, 2].map((i) => (i === 0 ? 0 : +((lo[i]! + hi[i]!) / 2).toFixed(1))),
    room = [Math.min(-lo[0], hi[0]) * 1.7, (hi[1] - lo[1]) * 0.86, (hi[2]! - lo[2]) * 0.86].map((v) => +v.toFixed(1));
  const gun = hold === "gun" || hold === "palm" || type.endsWith("-gun");
  const plug =
    type === "hand"
      ? hold === "gun"
        ? '{ name: "grip", shape: "box", color: "dark", size: [2.8, 7, 3.6], pos: [0, -0.5, 0] }'
        : hold === "palm"
          ? '{ name: "glove", shape: "box", color: "dark", size: [8, 8, 9], pos: [0, 4, 0] }' // round the fist
          : '{ name: "grip", shape: "cyl", color: "dark", axis: "z", r: 1.5, h: 12, pos: [0, 0, 0] }'
      : type === "drone"
        ? '{ name: "core", shape: "ball", color: "dark", size: [6, 6, 6] }'
        : type === "arm"
          ? '{ name: "strap", shape: "box", color: "dark", size: [6, 8, 5], pos: [0, 0, -0.5] }'
          : type === "tank-wheel"
            ? '{ name: "tyre", shape: "box", color: "dark", size: [8, 3, 30], pos: [4, 1.5, 0] }'
            : '{ name: "foot", shape: "cyl", color: "dark", r: 3, h: 4, pos: [0, 0.4, 0] }';
  text = `import { defineModule } from "../src/forge.ts";

// Room for size ${size} on "${type}" (${t.what}): x ${lo[0]} to ${hi[0]}, y ${lo[1]} to ${hi[1]}, z ${lo[2]} to ${hi[2]}.
// ${WAYS[type] ?? "+y points out of the socket, +z is forward, the origin is the plug."}
export default defineModule({
  name: "${name}",
  title: "${title}",
  concept: "One sentence: what everyday thing is it made from, and what does it do?",
  fits: ["${type}"],${hold === "gun" ? ' // add "ship-gun" or "tank-gun", and it is also the gun of his ship or tank' : ""}
  size: "${size}",${type === "hand" ? `\n  hold: "${hold}",${hold === "gun" ? " // it ends by z = 35, or it cuts the floor" : ""}${hold === "staff" || hold === "palm" ? "" : "\n  // second: { at: [0, 0, 16] }, // for two hands: where the other fist closes, on a bar about 3u thick"}` : ""}${hold === "staff" ? "" : `\n  muzzles: [${gun ? `[0, ${mid[1]}, ${(mid[2]! + room[2]! / 2).toFixed(1)}]` : ""}], // where shots leave, along +z${gun ? ". Keep it at the front end" : ", if it shoots"}`}
  palette: { body: "@main", trim: "@accent", dark: { color: "#24272e", finish: "matte" } },
  parts: [
    ${plug},
    { name: "body", shape: "box", color: "body", size: [${room.join(", ")}], pos: [${mid.join(", ")}] },
  ],
});
`;
} else if (kind === "effect") {
  text = `import { defineEffect } from "../src/forge.ts";

// Metres and seconds. +z is the way it points: out of a muzzle, up from the floor. Every word: docs/reference/effect.md
// Colours: a hex, or "@main", "@second", "@accent" of the mech that plays it.
export default defineEffect({
  name: "${name}",
  title: "${title}",
  concept: "One sentence: what is it made of, and what should a player feel?",
  duration: 0.05, // how long it gives birth, not how long you see it. For a flame or a trail: 1, and loop: true
  layers: [
    // Drawn in this order: what is at the back first.
    {
      name: "cloud",
      spawn: { count: 10 },
      life: [0.4, 0.8],
      from: { shape: "cone", radius: 0.03, angle: 24 },
      speed: [0.6, 2.4],
      move: { drag: 5 },
      size: [0.1, 0.2],
      sizeOverLife: [[0, 0.4], [0.3, 1], [1, 1.5]],
      color: ["#d8d2c8", "#a39c94"],
      alphaOverLife: [[0, 0.9], [0.5, 0.6], [1, 0]],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "bits",
      spawn: { count: 12 },
      life: [0.2, 0.5],
      from: { shape: "cone", angle: 30 },
      speed: [2, 6],
      move: { gravity: 9.8, drag: 2, floor: 0.02 },
      size: [0.012, 0.022],
      sizeOverLife: [[0, 1], [1, 0]],
      color: ["#ffffff", "@accent"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.08,
      size: 0.3,
      sizeOverLife: [[0, 0.6], [0.3, 1], [1, 0]],
      color: "@accent",
      glow: 4,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    { name: "lamp", spawn: { count: 1 }, life: 0.1, size: 2.5, color: "@accent", glow: 5, alphaOverLife: [[0, 1], [1, 0]], draw: { as: "light" } },
  ],
});
`;
} else {
  if (!names("mechs").includes(a)) fail(`Base must be one of ${names("mechs").join(", ")}.`);
  text = `import { defineLoadout } from "../src/forge.ts";

// Regions: ${regionNames.join(", ")} (no side = both). Each takes a mech's name, or "none" for the bare frame.
// Slots: ${Object.keys(SLOT_TYPES).join(", ")}, with .L or .R where there are two. Each takes a module's name, or "none".
export default defineLoadout({
  name: "${name}",
  title: "${title}",
  concept: "One sentence: what is this version for?",
  base: "${a}",
  regions: {},
  slots: {},
});
`;
}
await Bun.write(file, text);
Bun.spawnSync([process.execPath, "fmt", file], { cwd: ROOT });
console.log(`Wrote ${dir}/${name}.ts. Next: bun check && bun run inspect ${name}`);
