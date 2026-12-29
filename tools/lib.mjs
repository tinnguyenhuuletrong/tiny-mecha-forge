import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const ROOT = fileURLToPath(new URL("..", import.meta.url));
const list = (dir) => (existsSync(ROOT + dir) ? readdirSync(ROOT + dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort() : []);
export const names = (kind = "mechs") => list(kind);
function read(file) { try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { console.error(`${file} is not valid JSON: ${e.message}`); process.exit(1); } }
export const load = (name, kind = "mechs") => read(name.endsWith(".json") ? name : `${ROOT}${kind}/${name}.json`);
/** Every mech and module on disk, by name. */
export const library = () => Object.fromEntries(["mechs", "modules"].map((k) => [k, Object.fromEntries(list(k).map((n) => [n, load(n, k)]))]));
/** A name on the command line -> {kind, mech, loadout, module}. Mechs, modules and loadouts share one namespace. */
export function find(name) {
  if (name.endsWith(".json") && existsSync(name)) { const o = read(name); return o.fits ? { kind: "module", module: o } : o.base ? { kind: "loadout", loadout: o, mech: load(o.base) } : { kind: "mech", mech: o, loadout: {} }; }
  if (list("mechs").includes(name)) return { kind: "mech", mech: load(name), loadout: {} };
  if (list("modules").includes(name)) return { kind: "module", module: load(name, "modules") };
  if (list("loadouts").includes(name)) { const loadout = load(name, "loadouts"); if (!list("mechs").includes(loadout.base)) { console.error(`${name}: there is no base mech "${loadout.base}".`); process.exit(1); } return { kind: "loadout", loadout, mech: load(loadout.base) }; }
  console.error(`Nothing is called "${name}".\n  mechs:    ${list("mechs").join(", ")}\n  modules:  ${list("modules").join(", ")}\n  loadouts: ${list("loadouts").join(", ")}`); process.exit(1);
}

/** Blueprint text with one part per line, so a diff or an edit touches one part. */
export function format(bp) {
  const line = (v) => Array.isArray(v) ? `[${v.map(line).join(", ")}]` : v && typeof v === "object" ? `{ ${Object.entries(v).map(([a, b]) => `${JSON.stringify(a)}: ${line(b)}`).join(", ")} }` : JSON.stringify(v);
  const list = (a, pad) => `[\n${a.map((v) => pad + "  " + line(v)).join(",\n")}\n${pad}]`;
  const rows = Object.entries(bp).map(([k, v]) => {
    if (k === "parts") return `  "parts": ${list(v, "  ")}`;
    return `  ${JSON.stringify(k)}: ${line(v)}`;
  });
  return `{\n${rows.join(",\n")}\n}\n`;
}
