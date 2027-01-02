import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { BODIES } from "../bodies/index.ts";
import { type AnyBody, type Creature, assembleCreature, inspectCreature } from "../src/body.ts";
import { type Assembly, assemble } from "../src/build.ts";
import type { Library, Loadout, Mech, Module, Recipe } from "../src/types.ts";
import type { Result } from "../src/checks.ts";
import { validate, validateModule } from "../src/validate.ts";

export const ROOT = `${resolve(import.meta.dir, "..")}/`;
/** The folders with designs: robots, creatures on other bodies, refits, modules. */
export const KINDS = ["mechs", "creatures", "loadouts", "modules"] as const;
type Kind = (typeof KINDS)[number] | "effects";
type Folder = Kind | "parts" | "bodies";
export const names = (kind: Folder = "mechs"): string[] =>
  existsSync(ROOT + kind)
    ? readdirSync(ROOT + kind)
        .filter((f) => f.endsWith(".ts"))
        .map((f) => f.slice(0, -3))
        .sort()
    : [];
export const fail = (text: string): never => {
  console.error(text);
  process.exit(1);
};

type Def = Mech | Module | Loadout | Creature | Recipe;
const parse = <T extends Def>(kind: Kind, name: string, def?: T): T => {
  const file = `${kind}/${name}.ts`;
  if (!def) throw new Error(`${file} has no default export. Write: export default define...({ ... })`);
  if (def.name !== name) throw new Error(`${file} calls itself "${def.name}". The name and the file name must match.`);
  return JSON.parse(JSON.stringify(def)) as T;
};
/** The place is the last line of our own files that ran: not one inside three.js. */
const broken = (kind: Kind, name: string, e: unknown) => {
  const at = /\b(?:mechs|creatures|modules|loadouts|parts|effects)\/[\w-]+\.ts:\d+/.exec((e as Error).stack ?? "")?.[0];
  return `${kind}/${name}.ts does not run: ${(e as Error).message}${at ? ` (${at})` : ""}`;
};
/** Runs a definition file and returns what it exports, as plain data. */
export async function load<T extends Def>(kind: Kind, name: string): Promise<T> {
  const { default: def } = (await import(`${ROOT}${kind}/${name}.ts`).catch((e) => fail(broken(kind, name, e)))) as { default?: T };
  try {
    return parse(kind, name, def);
  } catch (e) {
    return fail((e as Error).message);
  }
}
/** Each file runs when somebody asks for it: a hundred designs must not make the check of one slower. A broken one is left out, and said so. */
const all = <T extends Def>(kind: Kind): Record<string, T> => {
  const out = {} as Record<string, T>;
  for (const name of names(kind))
    Object.defineProperty(out, name, {
      enumerable: true,
      configurable: true,
      get() {
        let def: T | undefined;
        try {
          def = parse<T>(kind, name, require(`${ROOT}${kind}/${name}.ts`).default);
        } catch (e) {
          console.error(`Left out: ${/^\w+\//.test((e as Error).message) ? (e as Error).message : broken(kind, name, e)}`);
        }
        Object.defineProperty(out, name, { value: def, enumerable: true, configurable: true, writable: true });
        return def;
      },
    });
  return out;
};
/** The ones that run. */
export const values = <T>(list: Record<string, T>): T[] => Object.values(list).filter(Boolean);
/** Every mech and module on disk, by name. */
export const library = async (): Promise<Library> => {
  // `require` cannot wait. So what waits runs now: our own free shapes, and a design that reads a file.
  await import("../src/free.ts");
  for (const kind of ["parts", ...KINDS, "effects"] as const)
    for (const name of names(kind))
      if (/\bawait\b/.test(readFileSync(`${ROOT}${kind}/${name}.ts`, "utf8"))) await import(`${ROOT}${kind}/${name}.ts`).catch(() => {}); // said when it is asked for
  return { mechs: all<Mech>("mechs"), modules: all<Module>("modules"), effects: all<Recipe>("effects") };
};

export type Found =
  | { kind: "mech" | "loadout"; mech: Mech; loadout: Partial<Loadout> }
  | { kind: "module"; module: Module }
  | { kind: "creature"; creature: Creature; body: AnyBody };
export const isEffect = (name: string) => names("effects").includes(name);
/** A name on the command line. All designs share one namespace. */
export async function find(name: string): Promise<Found> {
  if (names("mechs").includes(name)) return { kind: "mech", mech: await load<Mech>("mechs", name), loadout: {} };
  if (names("modules").includes(name)) return { kind: "module", module: await load<Module>("modules", name) };
  if (names("creatures").includes(name)) {
    const creature = await load<Creature>("creatures", name);
    return { kind: "creature", creature, body: BODIES[creature.body] ?? fail(`${name}: there is no body "${creature.body}" in bodies/index.ts.`) };
  }
  if (names("loadouts").includes(name)) {
    const loadout = await load<Loadout>("loadouts", name);
    if (!names("mechs").includes(loadout.base)) return fail(`${name}: there is no base mech "${loadout.base}".`);
    return { kind: "loadout", loadout, mech: await load<Mech>("mechs", loadout.base) };
  }
  return fail(
    `Nothing is called "${name}".\n${[...KINDS, "effects" as const].map((k) => `  ${`${k}:`.padEnd(11)}${names(k).join(", ")}`).join("\n")}`,
  );
}
/** What the checker says about it. Without `motion` at once, and only of the thing as it stands. */
export const judge = (f: Found, lib: Library, motion = true): Result =>
  f.kind === "module"
    ? validateModule(f.module, lib.effects)
    : f.kind === "creature"
      ? inspectCreature(f.creature, f.body, { motion, effects: lib.effects })
      : validate(f.mech, { motion, loadout: f.loadout, library: lib });
/** The thing that stands and moves. A module does neither. */
export const assembled = (f: Exclude<Found, { kind: "module" }>, lib: Library): Assembly =>
  f.kind === "creature" ? assembleCreature(f.creature, f.body, lib.effects) : assemble(f.mech, f.loadout, lib);
