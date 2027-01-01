// bun run help     Every command, in the order you need them. docs/how-it-works/tools.md has the same list.
import { BODIES } from "../bodies/index.ts";
import { SHAPES } from "../src/shapes.ts";
import { SLOT_TYPES } from "../src/slots.ts";
import type { SlotType } from "../src/types.ts";

type Command = [command: string, what: string];
export const COMMANDS: Record<string, { why: string; list: Command[] }> = {
  First: { why: "Once, after you clone.", list: [["bun run setup", "makes the pictures work"]] },
  See: { why: "For people.", list: [["bun run dev", "the hangar at http://localhost:5173, reloads when you save"]] },
  Make: {
    why: "A start file that is right already.",
    list: [
      ["bun run new mech <name>", "a plain block on every bone, ready to reshape"],
      ["bun run new creature <name> <body>", `the same on another body: ${Object.keys(BODIES).join(", ")}`],
      ["bun run new module <name> <slot> <S|M|L>", "gun, blade, arm (shield), shoulder, back... of the right size"],
      ["bun run new loadout <name> <mech>", "a refit of a mech"],
      ["bun run new effect <name>", "fire, smoke, sparks: a burst that works, ready to change"],
    ],
  },
  Check: {
    why: "In this order.",
    list: [
      ["bun check", "types: wrong bone, slot, key or colour"],
      ["bun run inspect <name>", "the built thing: floats, clashes, too big, hidden"],
      ["bun run shot <name>", "one sheet to judge it by, in out/<name>/review.png. Then LOOK at it"],
      ["bun run verify", "what your change touches: designs, moves, game files, pages. Run it before a commit"],
      ["bun run verify:all", "the same for every design. GitHub does it every night"],
    ],
  },
  Use: {
    why: "The files you take away.",
    list: [
      ["bun run export <name> --one", "game GLB: one mesh, low poly, 3 levels of detail"],
      ["bun run export <name> --parts", "game GLB: the same, but the parts still break off"],
      ["bun run export <name>", "the full model, for Blender"],
      ["bun run export <effect>", "one effect. A robot brings his own: .fx.json and .fxpack next to the GLB"],
      ["bun run export --clips", "every shared move, without a robot"],
      ["bun run build", "the hangar as one file, dist/index.html"],
    ],
  },
  Docs: {
    why: "For people who change the forge.",
    list: [
      ["bun run site", "this project's website at http://localhost:3000"],
      ["bun run docs", "the pages and pictures that come from the code"],
      ["bun run fx", "fx/fx.wasm, the effect player for games (needs Swift)"],
      ["bun run film [name]", "the short films (needs ffmpeg)"],
      ["bun run films [put]", "gets the films of the docs, which are not in git. `put` sends new ones"],
      ["bun run log <agent.jsonl>", "what an agent did: time, time it waited for tools, tokens, and which messages came back"],
      ["bun run advice [seed] [cases]", "is the advice true? Breaks good robots, does what `inspect` says, and counts"],
    ],
  },
};
export const SHEETS: Command[] = [
  ["review", "shape, face, back, and your round before. The default for a mech and a creature"],
  ["hero", "one big picture, to show to people"],
  ["turn", "all sides. The default for a module"],
  ["clay", "all sides without paint: judge the shapes"],
  ["silhouette", "black on white: can you still tell what it is?"],
  ["rts", "small, from above, on grass, each form, in colour and in black: for a strategy game. Of a mech"],
  ["head", "the head from four sides"],
  ["motion", "every move he has, at its key moment"],
  ["strip:<move>", "eight moments of one move, such as strip:thrust"],
  [
    "fx",
    "his effects, each on him, in a move that plays it. fx:shoot shows one move. Behind it @front, @back, @wide, @rts, or for a great move @far and @plain",
  ],
  ["mode", "half-way, and the ship or the tank from all sides. Of a creature: its thing, with the mould over it"],
  ["break", "the armour comes off, piece by piece"],
  ["sockets", "where add-ons plug in on a mech"],
  ["close:<bone or slot>", "one place from near. In a form: close:head@tank"],
  ["game", "the game files, loaded back, at each level of detail"],
];
if (import.meta.main) {
  const wide = 42,
    slots = Object.keys(SLOT_TYPES) as SlotType[],
    robot = slots.filter((t) => !SLOT_TYPES[t].form && t !== "hand");
  for (const [group, { why, list }] of Object.entries(COMMANDS))
    console.log(`\n  ${group.toUpperCase()}  ${why}\n${list.map(([c, what]) => `    ${c.padEnd(wide)}${what}`).join("\n")}`);
  console.log(`
  SHEETS  (bun run shot <name> <sheet> [<sheet> ...])
${SHEETS.map(([s, what]) => `    ${s.padEnd(wide)}${what}`).join("\n")}
    on:<mech> paints a module in a mech's colours; without:<slot> leaves a slot empty
    an effect: on:<mech> beside him, at:<x>,<y>,<z> there, wall beside a wall: does it bounce? to:1,0,0 shoots it at the wall

  slots:  gun blade staff palm (all four go in the hand) ${robot.join(" ")}
          ${["ship", "tank"].map((f) => `for a ${f}: ${slots.filter((t) => SLOT_TYPES[t].form === f).join(" ")}`).join("   ")}
  shapes: ${Object.keys(SHAPES)
    .filter((x) => x !== "free")
    .join(" ")}, and free: any mesh you make
`);
}
