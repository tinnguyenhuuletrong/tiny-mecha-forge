// bun run docs             Writes docs/reference/gallery.md from the designs and the file list in architecture.md from the code,
//                          and takes a picture of all that is new or changed.
// bun run docs <name ...>  Also takes these pictures again.
// bun run docs --check     Fails if a page is out of date. `bun run verify` runs this.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import type { Loadout } from "../src/types.ts";
import { ROOT, library, load, names, values } from "./lib.ts";

const PAGE = `${ROOT}docs/reference/gallery.md`,
  PICTURES = "docs/assets/gallery",
  { mechs, modules } = await library(),
  loadouts = await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n)));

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

${Object.keys(mechs).length} mechs, ${Object.keys(modules).length} modules, ${loadouts.length} refits. All of them are original designs. All of them share one skeleton.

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

## Modules

A module fits any mech that has the slot free.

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
const sources = [...new Bun.Glob("src/*.ts").scanSync(ROOT)].filter((f) => !f.endsWith(".d.ts")).sort(),
  CODE = `${ROOT}docs/how-it-works/architecture.md`,
  files = table(["File", "Its job"], await Promise.all(sources.map(async (f) => [`\`${f}\``, await purpose(f)]))),
  code = (await Bun.file(CODE).text()).replace(/(<!-- files: .*-->\n)[^]*?(<!-- \/files -->)/, (_, start, end) => `${start}\n${files}\n\n${end}`);

const args = process.argv.slice(2),
  everything = [...names("mechs"), ...names("modules"), ...names("loadouts")],
  missing = everything.filter((n) => !existsSync(`${ROOT}${PICTURES}/${n}.jpg`));
if (args.includes("--check")) {
  const read = async (file: string) => (existsSync(file) ? await Bun.file(file).text() : "");
  const plain = (t: string) => t.replace(/-{3,}/g, "---").replace(/\s+/g, " "); // `bun fmt` lines the tables up
  const old = [];
  for (const [file, text] of [
    [PAGE, page],
    [CODE, code],
  ] as const)
    if (plain(await read(file)) !== plain(text)) old.push(file.slice(ROOT.length));
  if (missing.length) old.push(`${PICTURES} (no picture of ${missing.join(", ")})`);
  if (old.length) {
    console.error(`Out of date: ${old.join(", ")}. Run: bun run docs`);
    process.exit(1);
  }
} else {
  await Bun.write(PAGE, page);
  await Bun.write(CODE, code);
  Bun.spawnSync(["bun", "fmt", PAGE, CODE]);
  console.log("docs/reference/gallery.md\ndocs/how-it-works/architecture.md");
  await mkdir(ROOT + PICTURES, { recursive: true });
  // What changed since the last commit gets a new picture, also when only the helper it imports changed.
  const git = Bun.spawnSync(["git", "status", "--porcelain", "-uall"], { cwd: ROOT }).stdout.toString(),
    changed = [...git.matchAll(/(mechs|modules|loadouts|parts)\/([\w-]+)\.ts/g)].map(([file]) => file),
    stale = await Promise.all(
      (["mechs", "modules", "loadouts"] as const).flatMap((kind) =>
        names(kind).map(async (n) => {
          const file = `${kind}/${n}.ts`,
            text = await Bun.file(ROOT + file).text();
          return changed.includes(file) || changed.some((c) => c.startsWith("parts/") && text.includes(c)) ? [n] : [];
        }),
      ),
    );
  const todo = [...new Set([...missing, ...stale.flat(), ...args.filter((n) => everything.includes(n))])];
  const shoot = async (n: string) => {
    const shot = Bun.spawn(["bun", "tools/shot.ts", n, "hero"], { cwd: ROOT, stdout: "pipe", stderr: "inherit" }),
      file = (await new Response(shot.stdout).text()).trim();
    if (await shot.exited) throw new Error(`no picture of ${n}`);
    const small = Bun.spawnSync([
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-i",
      file,
      "-vf",
      "scale=400:-1",
      "-q:v",
      "4",
      `${ROOT}${PICTURES}/${n}.jpg`,
    ]);
    if (small.exitCode) throw new Error(`ffmpeg: ${small.stderr}`);
    console.log(`${PICTURES}/${n}.jpg`);
  };
  while (todo.length) await Promise.all(todo.splice(0, 4).map(shoot));
}
