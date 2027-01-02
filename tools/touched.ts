// Which designs a change can break, so that a new robot costs seconds, also when there are a thousand.
//   a design changed        -> that one, and every design that wears it
//   the forge changed       -> the core designs and what they wear
//   ALL=1, or git is no help -> all of them. GitHub does this every night
import { readFileSync } from "node:fs";
import { KINDS, ROOT, names } from "./lib.ts";

/** The robots we promise stay good: no change of the forge gets in before they are checked. A new robot is not in here by
 * itself: the owner of the project adds one that everybody should wait for. */
export const CORE = [
  "aerogram", "barcarole", "caboose", "cadenza", "carillon", "dynast", "fathom", "fenwarden", "giao-thua", "kestrel", "lantern",
  "mantle", "perigee", "rampart", "riposte", "rubric", "sastruga", "sekhem", "tako", "testudo", "tocsin",
  "emberlow", "seamswift", "portmanteau", "broodheart", "clawstar", // one creature for each body
]; // prettier-ignore

const FOLDERS = [...KINDS, "parts", "bodies", "effects"] as const;
type Folder = (typeof FOLDERS)[number];
export type Changed = { file: string; added: boolean };
type Touched = Record<(typeof KINDS)[number], string[]> & {
  /** Must the tests of the forge run too? Not when somebody only adds designs or writes docs: neither can break them. */
  forge: boolean;
  why: string;
};
/** What a built robot depends on besides its own files, and the checks that judge it. */
const FORGE = /^(src\/|package\.json$|bun\.lock$|templates\/|tools\/(lib|inspect|edges|touched|designs[\w.-]*)\.ts$)/,
  DOCS = /^(docs|website|skills)\/|\.md$/,
  folderOf = (file: string) => FOLDERS.find((f) => file.startsWith(`${f}/`)),
  stem = (file: string) => file.replace(/^.*\//, "").replace(/\.ts$/, "");

const perKind = (list: (kind: (typeof KINDS)[number]) => string[]) => ({
  mechs: list("mechs"),
  creatures: list("creatures"),
  loadouts: list("loadouts"),
  modules: list("modules"),
});
/** The designs that `changed` can break. `text` holds the source of every design, by its file: who names another one, wears it. */
export function touchedBy(changed: Changed[], text: Record<string, string>): Touched {
  const files = Object.keys(text),
    hit = new Set(changed.map((c) => c.file).filter(folderOf)),
    forge = changed.some((c) => FORGE.test(c.file));
  // Up: a changed part is in a module, the module is on a mech, a refit starts from the mech. A body is in its creatures.
  for (const file of hit) {
    const name = stem(file),
      uses = (source: string) => source.includes(`"${name}"`) || source.includes(`/${name}.ts"`) || source.includes(`/${name}"`);
    for (const f of files) if (uses(text[f]!)) hit.add(f);
  }
  if (forge) {
    const core = CORE.flatMap((n) => ["mechs", "creatures"].map((k) => `${k}/${n}.ts`));
    for (const f of core) hit.add(f);
    for (const f of files) if (f.startsWith("modules/") && core.some((c) => text[c]?.includes(`"${stem(f)}"`))) hit.add(f);
  }
  const on = (folder: Folder) => files.filter((f) => f.startsWith(`${folder}/`) && hit.has(f)).map(stem);
  return {
    ...perKind(on),
    forge: changed.some((c) => !DOCS.test(c.file) && !(c.added && folderOf(c.file))),
    why: forge ? "the forge changed: the core designs, and what you changed" : "what you changed, and what wears it",
  };
}
const git = (...args: string[]) => {
  const run = Bun.spawnSync(["git", ...args], { cwd: ROOT, stderr: "ignore" });
  return run.success ? run.stdout.toString().split("\n").filter(Boolean) : null;
};
/** Everything that is not in main yet, committed or not. `BASE` is another commit to compare with. Null: git cannot say. */
function changes(): Changed[] | null {
  const from = git("merge-base", "HEAD", process.env.BASE || "origin/main")?.[0],
    diff = from && git("diff", "--name-status", "--no-renames", from),
    fresh = git("ls-files", "--others", "--exclude-standard");
  if (!diff || !fresh) return null;
  return [...diff.map((l) => ({ file: l.split("\t")[1]!, added: l.startsWith("A") })), ...fresh.map((file) => ({ file, added: true }))];
}
export function touched(): Touched {
  const everything = (why: string): Touched => ({
      ...perKind(names),
      forge: true,
      why,
    }),
    changed = process.env.ALL ? null : changes();
  if (!changed)
    return everything(
      process.env.ALL
        ? "all of them"
        : "all of them: git does not know what changed since origin/main. Say it yourself: BASE=<commit> bun run verify",
    );
  return touchedBy(
    changed,
    Object.fromEntries(FOLDERS.flatMap((f) => names(f).map((n) => [`${f}/${n}.ts`, readFileSync(`${ROOT}${f}/${n}.ts`, "utf8")]))),
  );
}
