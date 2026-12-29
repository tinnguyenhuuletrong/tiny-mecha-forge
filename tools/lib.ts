import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type { Library, Loadout, Mech, Module } from "../src/types.ts";

export const ROOT = `${resolve(import.meta.dir, "..")}/`;
type Kind = "mechs" | "modules" | "loadouts";
export const names = (kind: Kind = "mechs"): string[] =>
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

async function read<T extends Mech | Module | Loadout>(kind: Kind, name: string): Promise<T> {
  const file = `${kind}/${name}.ts`,
    { default: def } = (await import(ROOT + file).catch((e: Error) => {
      throw new Error(`${file} does not run: ${e.message}`);
    })) as { default?: T };
  if (!def) throw new Error(`${file} has no default export. Write: export default define...({ ... })`);
  if (def.name !== name) throw new Error(`${file} calls itself "${def.name}". The name and the file name must match.`);
  return JSON.parse(JSON.stringify(def)) as T;
}
/** Runs a definition file and returns what it exports, as plain data. */
export const load = <T extends Mech | Module | Loadout>(kind: Kind, name: string): Promise<T> =>
  read<T>(kind, name).catch((e: Error) => fail(e.message));
/** One broken file must not stop work on the others: it is left out, and said so. */
const all = async <T extends Mech | Module>(kind: Kind): Promise<Record<string, T>> => {
  const made = await Promise.all(names(kind).map((n) => read<T>(kind, n).catch((e: Error) => console.error(`Left out: ${e.message}`))));
  return Object.fromEntries(made.flatMap((d) => (d ? [[d.name, d]] : [])));
};
/** Every mech and module on disk, by name. */
export const library = async (): Promise<Library> => ({ mechs: await all<Mech>("mechs"), modules: await all<Module>("modules") });

export type Found =
  { kind: "mech" | "loadout"; mech: Mech; loadout: Partial<Loadout>; module?: undefined } | { kind: "module"; module: Module; mech?: undefined };
/** A name on the command line. Mechs, modules and loadouts share one namespace. */
export async function find(name: string): Promise<Found> {
  if (names("mechs").includes(name)) return { kind: "mech", mech: await load<Mech>("mechs", name), loadout: {} };
  if (names("modules").includes(name)) return { kind: "module", module: await load<Module>("modules", name) };
  if (names("loadouts").includes(name)) {
    const loadout = await load<Loadout>("loadouts", name);
    if (!names("mechs").includes(loadout.base)) return fail(`${name}: there is no base mech "${loadout.base}".`);
    return { kind: "loadout", loadout, mech: await load<Mech>("mechs", loadout.base) };
  }
  return fail(
    `Nothing is called "${name}".\n  mechs:    ${names("mechs").join(", ")}\n  modules:  ${names("modules").join(", ")}\n  loadouts: ${names("loadouts").join(", ")}`,
  );
}
