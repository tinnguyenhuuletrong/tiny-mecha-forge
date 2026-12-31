// bun run docs             Writes docs/reference/gallery.md from the designs, and the tables in the pages that have a
//                          "written by" mark, from the code. Takes a picture of all that is new or changed.
//                          Writes the values that a page says in a sentence or a drawing (the list: tools/facts.ts), and
//                          checks every name, command, path, link and TypeScript example in the pages.
// bun run docs <name ...>  Also takes these pictures again.
// bun run docs --check     Fails if a page is out of date. `bun run verify` runs this.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { assemble } from "../src/build.ts";
import { CLIPS, GROUPS } from "../src/clips.ts";
import { FPS } from "../src/pose.ts";
import { strikeOf } from "../src/facts.ts";
import { FORMS } from "../src/modes.ts";
import { LOOSE } from "../src/loose.ts";
import { FORM_CLIPS, clipsOf } from "../src/moves.ts";
import { BONES } from "../src/skeleton.ts";
import { SLOT_TYPES } from "../src/slots.ts";
import type { Bone, Fold, FormName, Loadout, SlotType } from "../src/types.ts";
import { LIMITS } from "../src/limits.ts";
import { gameModel } from "../src/game.ts";
import { PINS, lint, pinned } from "./facts.ts";
import { COMMANDS, SHEETS } from "./help.ts";
import { BODIES } from "../bodies/index.ts";
import { type AnyBody, type Creature, regionsOf } from "../src/body.ts";
import { KINDS, ROOT, library, load, names, values } from "./lib.ts";

const PAGE = `${ROOT}docs/reference/gallery.md`,
  PICTURES = "docs/assets/gallery",
  { mechs, modules } = await library(),
  loadouts = await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n))),
  creatures = await Promise.all(names("creatures").map((n) => load<Creature>("creatures", n)));

const cell = (s: string) => s.replace(/\|/g, "\\|"),
  picture = (name: string, title: string) => `![${title}](../assets/gallery/${name}.jpg)`;
const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows.map((r) => r.map(cell))].map((r) => `| ${r.join(" | ")} |`).join("\n");
const gear = (slots: Record<string, unknown> = {}) =>
  Object.entries(slots)
    .map(([slot, m]) => `\`${slot}\` ${m}`)
    .join(", ") || "none";

const page = `---
title: Gallery
description: Every mech, module and refit in this repository, with its idea and its file.
---

<!-- Written by \`bun run docs\`. Do not edit: change the design instead. -->

${Object.keys(mechs).length} mechs, ${creatures.length} creatures, ${Object.keys(modules).length} modules, ${loadouts.length} refits. All of them are original designs. All mechs share one skeleton.

## Mechs

${table(
  ["", "Name", "Idea", "Carries", "Turns into"],
  values(mechs).map((m) => [
    picture(m.name, m.title),
    `**${m.title}**<br/>\`mechs/${m.name}.ts\``,
    m.concept,
    gear(m.slots),
    Object.keys(m.modes ?? {}).join(", ") || "-",
  ]),
)}

## Creatures

Not a robot on two legs: each has [another body](../guides/make-a-creature.md), with its own bones and moves.

${table(
  ["", "Name", "Idea", "Body", "Turns into"],
  creatures.map((c) => [
    picture(c.name, c.title),
    `**${c.title}**<br/>\`creatures/${c.name}.ts\``,
    c.concept,
    c.body,
    Object.keys(c.forms ?? {}).join(", ") || "-",
  ]),
)}

## Modules

A module plugs into any mech that has the slot free. It is tested on the ones that wear it here.

${table(
  ["", "Name", "Idea", "Slot", "Size"],
  values(modules).map((m) => [
    picture(m.name, m.title),
    `**${m.title}**<br/>\`modules/${m.name}.ts\``,
    m.concept,
    m.fits.join(", ") + (m.second ? "<br/>(two hands)" : ""),
    m.size,
  ]),
)}

## Refits

A refit takes one mech and changes its armour or its add-ons.

${table(
  ["", "Name", "Idea", "From", "Changes"],
  loadouts.map((l) => [
    picture(l.name, l.title),
    `**${l.title}**<br/>\`loadouts/${l.name}.ts\``,
    l.concept,
    l.base,
    [l.regions && Object.keys(l.regions).length ? `armour: ${gear(l.regions)}` : "", l.slots ? `slots: ${gear(l.slots)}` : ""]
      .filter(Boolean)
      .join("<br/>"),
  ]),
)}
`;

/** The first sentence of the comment a source file starts with. */
async function purpose(file: string) {
  const text = await Bun.file(ROOT + file).text(),
    comment = (/^(\/\/.*\n)+/.exec(text)?.[0] ?? "").replace(/^\/\/ ?/gm, "").replace(/\s+/g, " "),
    sentence = /^(.+?[.?])( |$)/.exec(comment)?.[1]?.replace(/\.$/, "");
  if (!sentence) throw new Error(`${file} must start with a comment: one sentence that says what the file is for.`);
  return sentence;
}
const pages = new Map([[PAGE, page]]);
/** Puts `text` between <!-- mark: ... --> and <!-- /mark --> in a page that is written by hand. */
async function fill(file: string, mark: string, text: string) {
  const path = `${ROOT}docs/${file}`,
    [before, after] = (pages.get(path) ?? (await Bun.file(path).text())).split(new RegExp(`(?<=<!-- ${mark}: .*-->)[^]*(?=<!-- /${mark} -->)`));
  if (!after) throw new Error(`${path} lost its two marks: <!-- ${mark}: ... --> and <!-- /${mark} -->. The table goes between them.`);
  pages.set(path, `${before}\n\n${text}\n\n${after}`);
}
const forms = Object.keys(FORMS) as FormName[],
  formSlots = table(
    ["Slot", "What goes there", "", "Moves in from here until it touches the body", "In the repository"],
    (Object.keys(SLOT_TYPES) as SlotType[])
      .filter((type) => SLOT_TYPES[type].form)
      .map((type) => {
        const { sides, what, must, line } = SLOT_TYPES[type];
        return [
          `\`${type}${sides ? ".L/R" : ""}\``,
          what,
          must ? "**must**" : "extra",
          line.join(", "),
          values(modules).filter((m) => m.fits.includes(type)).map((m) => `\`${m.name}\``).join(", "), // prettier-ignore
        ];
      }),
  ),
  // The guide shows each slot with a few parts one can put there: those drawn for it first.
  examples = forms
    .map(
      (form) =>
        `**${form[0]!.toUpperCase()}${form.slice(1)}**\n\n${table(
          ["Slot", "", "What goes there", "Try one of these", "", ""],
          (Object.keys(SLOT_TYPES) as SlotType[])
            .filter((type) => SLOT_TYPES[type].form === form)
            .map((type) => {
              const { sides, what, must } = SLOT_TYPES[type],
                fit = values(modules).filter((m) => m.fits.includes(type)).sort((a, b) => a.fits.length - b.fits.length || +b.fits[0]!.startsWith(form) - +a.fits[0]!.startsWith(form)); // prettier-ignore
              return [
                `\`${type}\`${sides ? "<br/>left and right" : ""}`,
                must ? "**must**" : "extra",
                what,
                ...[0, 1, 2].map((k) => (fit[k] ? `${picture(fit[k].name, fit[k].title)}<br/>\`${fit[k].name}\`` : "")),
              ];
            }),
        )}`,
    )
    .join("\n\n"),
  turn = ({ pos, rot, via }: Fold) => [
    pos?.join(", ") ?? "",
    rot?.join(", ") ?? "",
    via ? Object.entries(via).map(([k, v]) => `${k} ${v!.join(", ")}`).join("; ") : "", // prettier-ignore
  ],
  bases = forms
    .map(
      (form) =>
        `**The ready-made ${form}**\n\n${table(
          ["Bone", "Hangs from", "`pos`", "`rot`", "`via`", "`when`"],
          (Object.entries(FORMS[form]) as [Bone, Fold][]).map(([bone, fold]) => [
            `\`${bone}\``,
            BONES.find((b) => b.name === bone)!.parent ?? "",
            ...turn(fold),
            String(fold.when ?? "with the body"),
          ]),
        )}`,
    )
    .join("\n\n");
const sources = readdirSync(`${ROOT}src`)
    .filter((f) => !f.endsWith(".d.ts"))
    .sort()
    .map((f) => `src/${f}`),
  limits = [...(await Bun.file(`${ROOT}src/limits.ts`).text()).matchAll(/^ {2}(\w+): .*, \/\/ (.+)$/gm)]
    .filter(([, key]) => key! in LIMITS)
    .map(([, key, why]) => [String(LIMITS[key as keyof typeof LIMITS]).replace(",", " to "), why!]);
await fill(
  "how-it-works/architecture.md",
  "files",
  table(["File", "Its job"], await Promise.all(sources.map(async (f) => [`\`${f}\``, await purpose(f)]))),
);
await fill("how-it-works/loop.md", "limits", table(["Limit", "Of what"], limits));
await fill("guides/transform.md", "slots", examples);
await fill("reference/transform.md", "slots", formSlots);
await fill("reference/transform.md", "bases", bases);

// The bodies that are no robot: their bones, what breaks off, and their moves.
const bodyPage = (b: AnyBody) => {
  const regions = regionsOf(b),
    /** Limb by limb: a joint, then all that hangs from it. */
    chain = (parent: string | null): AnyBody["joints"][number][] =>
      b.joints.filter((j) => j.parent === parent && !j.name.endsWith(".R")).flatMap((j) => [j, ...chain(j.name)]),
    sole = b.feet.length ? `The sole is ${b.sole}u under the joint of each foot.` : "It flies: nothing of it may touch the floor.";
  return `### ${b.name[0]!.toUpperCase()}${b.name.slice(1)}

${sole} Start: \`bun run new creature <name> ${b.name}\`.

${table(
  ["Bone", "Hangs from", "Joint at", "Breaks off with"],
  chain(null).map((j) => [
    `\`${j.name}\`${j.name.endsWith(".L") ? " and right" : ""}`,
    j.parent ? `\`${j.parent}\`` : "",
    j.world.join(", "),
    regions.find(([, r]) => r.bones.includes(j.name))?.[0].replace(".L", "") ?? "(no armour here)",
  ]),
)}

${table(
  ["Move", "What it does", "Seconds"],
  Object.entries(b.moves).map(([name, m]) => [`\`${name}\``, m.what, `${m.time}${m.loop ? ", again and again" : ""}`]),
)}`;
};
await fill("guides/make-a-creature.md", "bodies", Object.values(BODIES).map(bodyPage).join("\n\n"));

// The moves, and what a game is told about them.
type Told = {
  what: string;
  /** [from, to] if it is not the same for every robot. */
  time: number | [number, number];
  loop?: boolean;
  needs?: readonly string[];
  hit?: number;
  danger?: readonly number[];
  shots?: number[];
  free?: number;
  /** The same move with a weapon in both hands: another clock, the same for every kind of weapon. */
  both?: Told;
};
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1),
  need = (slot: string) => `a gun in \`${slot}\``,
  /** The shortest and the longest among our robots: the mass decides. */
  among = (clip: string): [number, number] => {
    const all = values(mechs).flatMap((m) => clipsOf(assemble(m, {}, { mechs, modules }))[clip]?.time ?? []);
    return [Math.min(...all), Math.max(...all)];
  },
  short = (n: Told["time"]) => [n].flat().map((x) => +x.toFixed(2)).join(" to "), // prettier-ignore
  formMoves = (form: FormName): [string, Told][] => [
    [`to-${form}`, { what: `The robot becomes a ${form}.`, time: among(`to-${form}`) }],
    ...Object.entries(FORM_CLIPS[form]).map(([name, { fire, ...c }]): [string, Told] => [
      name,
      {
        ...c,
        ...(fire && {
          shots: [...new Set(Object.values(fire).flat())].sort(),
          needs: Object.keys(fire).slice(0, 1).map((s) => need(s.replace(/\.[LR]$/, ""))), // prettier-ignore
        }),
      },
    ]),
    [`from-${form}`, { what: "And back to the robot.", time: among(`from-${form}`) }],
  ],
  beat = <T extends { shots?: readonly number[] }>({ shots, ...c }: T) => ({ ...c, ...(shots && { shots: [...shots] }) }),
  told: [string, [string, Told][]][] = [
    ...GROUPS.map((g): [string, [string, Told][]] => [
      g,
      Object.entries(CLIPS)
        .filter(([, c]) => c.group === g)
        .map(([name, { both, ...c }]) => [name, { ...beat(c), ...(both && { both: beat({ what: c.what, ...Object.values(both)[0]! }) }) }]),
    ]),
    ...forms.map((f): [string, [string, Told][]] => [capital(f), formMoves(f)]),
  ];
await fill(
  "guides/moves.md",
  "moves",
  told
    .map(([group, list]) => {
      const needy = list.some(([, c]) => c.needs);
      return `**${group}**\n\n${table(
        ["Move", "What he does", "Seconds", ...(needy ? ["He needs"] : [])],
        list.map(([name, c]) => [
          `\`${name}\``,
          c.what,
          `${short(c.time)}${c.loop ? ", loop" : ""}${c.both ? `, in two hands ${short(c.both.time)}` : ""}`,
          ...(needy ? [c.needs?.join(" or ") ?? ""] : []),
        ]),
      )}`;
    })
    .join("\n\n"),
);
await fill(
  "guides/moves.md",
  "times",
  table(
    ["Move", "`danger`", "`hit`", "`shots`", "`free`"],
    told
      .flatMap(([, list]) => list)
      .flatMap(([name, c]): [string, Told][] => [[`\`${name}\``, c], ...(c.both ? [[`\`${name}\`, two hands`, c.both] as [string, Told]] : [])])
      .filter(([, c]) => c.free)
      .map(([name, c]) => [name, c.danger?.join(" to ") ?? "", String(c.hit ?? c.shots?.[0] ?? ""), c.shots?.join(", ") ?? "", String(c.free)]),
  ),
);
await fill(
  "guides/moves.md",
  "loose",
  table(
    ["Plate", "What it is", "Opens up to", "Swings a second"],
    Object.entries(LOOSE).map(([name, { what, open, hz }]) => [`\`${name}\``, what, `${open}°`, `${hz} times`]),
  ),
);
/** One letter for each frame of a blow. */
const bar = ({ time, hit, danger, free }: Told) =>
  Array.from({ length: Math.round((time as number) * FPS) }, (_, i) => {
    const t = i / FPS + 0.001;
    return Math.round(hit! * FPS) === i ? "H" : t > danger![0] && t < danger![1] + 0.002 ? "#" : t > free! ? ">" : "-";
  }).join("");
await fill(
  "guides/moves.md",
  "bars",
  `\`\`\`text\n${["slash", "chop", "thrust"]
    .flatMap((name) => {
      const c = told.flatMap(([, list]) => list).find(([n]) => n === name)![1];
      return [`   ${name.padEnd(8)}one hand    ${bar(c)}`, `   ${"".padEnd(8)}two hands   ${bar(c.both!)}`, ""];
    })
    .join("\n")
    .trimEnd()}\n\`\`\``,
);
const BLOWS = ["slash", "sweep", "thrust", "chop"],
  FENCERS: [string, string][] = [
    ["caboose", "in one hand"],
    ["lantern", "a pole, both hands"],
    ["sastruga", "a long hilt, both hands"],
  ];
await fill(
  "guides/moves.md",
  "reach",
  table(
    ["Robot", "Weapon", ...BLOWS.map((b) => `\`${b}\``)],
    FENCERS.map(([name, how]) => {
      const a = assemble(mechs[name]!, {}, { mechs, modules }),
        clips = clipsOf(a);
      return [
        mechs[name]!.title,
        `\`${a.chunks.find((c) => c.slot === "hand.R")!.from}\`, ${how}`,
        ...BLOWS.map((b) => {
          const { reach, arc } = strikeOf(a, clips[b]!)!;
          return `${reach.toFixed(1)} m, ${arc.join("° to ")}°`;
        }),
      ];
    }),
  ),
);
const code = (s: string) => `\`${s}\``;
await fill(
  "how-it-works/tools.md",
  "commands",
  Object.entries(COMMANDS)
    .map(
      ([group, { why, list }]) =>
        `## ${group}\n\n${why}\n\n${table(
          ["Command", "What you get"],
          list.map(([c, what]) => [code(c), what]),
        )}`,
    ) // prettier-ignore
    .join("\n\n"),
);
await fill("how-it-works/tools.md", "sheets", table(["Sheet", "What it shows"], SHEETS.map(([s, what]) => [code(s), what]))); // prettier-ignore
// The game files of one robot, counted now.
const kestrel = assemble(mechs.kestrel!, {}, { mechs, modules }),
  [one, parts] = await Promise.all((["one", "parts"] as const).map((style) => gameModel(kestrel, style))),
  count = (n: number) => n.toLocaleString("en");
await fill(
  "guides/use-in-a-game.md",
  "game",
  table(
    ["", "`--one`", "`--parts`"],
    ["Meshes (draw calls)", "near", "middle, `-lod1`", "far, `-lod2`"].map(
      (row, i) =>
      [row, ...[one!, parts!].map((m) => count(i ? m.levels[i - 1]!.triangles : m.levels[0]!.meshes))], // prettier-ignore
    ),
  ),
);
// The values in the middle of a sentence or a drawing: tools/facts.ts has the list.
const old: string[] = [],
  faults: string[] = [];
for (const pin of [...PINS, ["docs/guides/use-in-a-game.md", "the design: {} triangles", count(one!.drawn)] as (typeof PINS)[number]]) {
  const path = ROOT + pin[0];
  pages.set(path, pinned(pin[0], pages.get(path) ?? (await Bun.file(path).text()), pin, old, faults));
}
faults.push(...lint((file) => pages.get(ROOT + file) ?? readFileSync(ROOT + file, "utf8")));
if (limits.length !== Object.keys(LIMITS).length) throw new Error("Each limit in src/limits.ts needs a comment on its line that says what it is.");

const args = process.argv.slice(2),
  everything = KINDS.flatMap((k) => names(k)),
  missing = everything.filter((n) => !existsSync(`${ROOT}${PICTURES}/${n}.jpg`));
if (args.includes("--check")) {
  const read = async (file: string) => (existsSync(file) ? await Bun.file(file).text() : "");
  const plain = (t: string) => t.replace(/-{3,}/g, "---").replace(/\s+/g, " "); // `bun fmt` lines the tables up
  const stale = [];
  for (const [file, text] of pages) if (plain(await read(file)) !== plain(text)) stale.push(file.slice(ROOT.length));
  if (missing.length) stale.push(`${PICTURES} (no picture of ${missing.join(", ")})`);
  for (const line of [...faults, ...old]) console.error(line);
  if (stale.length) console.error(`Out of date: ${stale.join(", ")}. Run: bun run docs`);
  if (faults.length) console.error(`${faults.length} thing(s) that bun run docs cannot repair. Each line above says where it is and what to write.`);
  if (stale.length || faults.length) process.exit(1);
} else {
  for (const [file, text] of pages) await Bun.write(file, text);
  Bun.spawnSync(["bun", "fmt", ...pages.keys()]);
  console.log([...pages.keys()].map((file) => file.slice(ROOT.length)).join("\n"));
  await mkdir(ROOT + PICTURES, { recursive: true });
  // What changed since the last commit gets a new picture, also when only the helper it imports changed.
  const git = Bun.spawnSync(["git", "status", "--porcelain", "-uall"], { cwd: ROOT }).stdout.toString(),
    changed = [...git.matchAll(/(mechs|creatures|modules|loadouts|parts|bodies)\/([\w-]+)\.ts/g)].map(([file]) => file),
    stale = await Promise.all(
      KINDS.flatMap((kind) =>
        names(kind).map(async (n) => {
          const file = `${kind}/${n}.ts`,
            text = await Bun.file(ROOT + file).text();
          return changed.includes(file) || changed.some((c) => /^(parts|bodies)\//.test(c) && text.includes(c)) ? [n] : [];
        }),
      ),
    );
  const todo = [...new Set([...missing, ...stale.flat(), ...args.filter((n) => everything.includes(n))])];
  const shoot = async (n: string) => {
    const shot = Bun.spawn(["bun", "tools/shot.ts", n, "card"], { cwd: ROOT, stdout: "pipe", stderr: "inherit" }),
      file = (await new Response(shot.stdout).text()).trim();
    if (await shot.exited) throw new Error(`no picture of ${n}`);
    await Bun.write(`${ROOT}${PICTURES}/${n}.jpg`, Bun.file(file));
    console.log(`${PICTURES}/${n}.jpg`);
  };
  while (todo.length) await Promise.all(todo.splice(0, 4).map(shoot));
  for (const line of faults) console.error(line);
  if (faults.length) process.exit(1);
}
