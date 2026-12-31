import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type { Library, Loadout, Mech, Module, Recipe } from "../src/types.ts";

export const ROOT = `${resolve(import.meta.dir, "..")}/`;
type Kind = "mechs" | "modules" | "loadouts" | "effects";
type Def = Mech | Module | Loadout | Recipe;
type Folder = Kind | "parts";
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

const parse = <T extends Def>(kind: Kind, name: string, def?: T): T => {
  const file = `${kind}/${name}.ts`;
  if (!def) throw new Error(`${file} has no default export. Write: export default define...({ ... })`);
  if (def.name !== name) throw new Error(`${file} calls itself "${def.name}". The name and the file name must match.`);
  return JSON.parse(JSON.stringify(def)) as T;
};
const broken = (kind: Kind, name: string, e: unknown) => `${kind}/${name}.ts does not run: ${(e as Error).message}`;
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
  for (const kind of ["parts", "mechs", "modules", "effects"] as const)
    for (const name of names(kind))
      if (/\bawait\b/.test(readFileSync(`${ROOT}${kind}/${name}.ts`, "utf8"))) await import(`${ROOT}${kind}/${name}.ts`).catch(() => {}); // said when it is asked for
  return { mechs: all<Mech>("mechs"), modules: all<Module>("modules"), effects: all<Recipe>("effects") };
};

export type Found =
  { kind: "mech" | "loadout"; mech: Mech; loadout: Partial<Loadout>; module?: undefined } | { kind: "module"; module: Module; mech?: undefined };
export const isEffect = (name: string) => names("effects").includes(name);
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
    `Nothing is called "${name}".\n  mechs:    ${names("mechs").join(", ")}\n  modules:  ${names("modules").join(", ")}\n  loadouts: ${names("loadouts").join(", ")}\n  effects:  ${names("effects").join(", ")}`,
  );
}
