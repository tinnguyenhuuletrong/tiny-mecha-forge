import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const names = () => readdirSync(ROOT + "mechs").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
/** Accepts "kestrel" or a path. */
export function load(name) {
  const file = existsSync(name) && name.endsWith(".json") ? name : `${ROOT}mechs/${name}.json`;
  if (!existsSync(file)) { console.error(`No mech "${name}". There are: ${names().join(", ")}`); process.exit(1); }
  try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { console.error(`${file} is not valid JSON: ${e.message}`); process.exit(1); }
}

/** Blueprint text with one part per line, so a diff or an edit touches one part. */
export function format(bp) {
  const line = (v) => JSON.stringify(v).replace(/([:,])(?=(?:[^"]*"[^"]*")*[^"]*$)/g, "$1 ").replace(/^\{(.*)\}$/, "{ $1 }");
  const list = (a, pad) => `[\n${a.map((v) => pad + "  " + line(v)).join(",\n")}\n${pad}]`;
  const rows = Object.entries(bp).map(([k, v]) => {
    if (k === "parts") return `  "parts": ${list(v, "  ")}`;
    if (k === "gear") return `  "gear": [\n${v.map(({ parts, ...g }) => `    { ${Object.entries(g).map(([a, b]) => `${JSON.stringify(a)}: ${line(b)}`).join(", ")}, "parts": ${list(parts, "    ")} }`).join(",\n")}\n  ]`;
    return `  ${JSON.stringify(k)}: ${line(v)}`;
  });
  return `{\n${rows.join(",\n")}\n}\n`;
}
