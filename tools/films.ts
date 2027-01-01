// bun run films        Gets the films and GIFs of the docs, into docs/assets/. They are too heavy for git, so they live in a GitHub Release.
// bun run films put    Sends the films that are new there, and writes docs/films.json. Needs `gh`, and the right to write here.
//
//   docs/films.json          "tako.gif": "3fa9c1d2e4b5"      which version belongs to this commit
//   the Release "films"      tako.3fa9c1d2e4b5.gif           every version stays, so an old commit still finds its own
import { existsSync, readdirSync } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = `${resolve(import.meta.dir, "..")}/`, // not from lib.ts: this runs before `bun install`, and lib.ts needs three
  LIST = `${ROOT}docs/films.json`,
  /** The versions that came from the Release or went there. A film that is not one of them was made here. */
  SEEN = `${ROOT}out/films.json`,
  DIR = `${ROOT}docs/assets/`,
  TAG = "films",
  REPO = "tinnguyenhuuletrong/tiny-mecha-forge";
const list: Record<string, string> = existsSync(LIST) ? await Bun.file(LIST).json() : {},
  seen: Record<string, string> = existsSync(SEEN) ? await Bun.file(SEEN).json() : {},
  hash = (data: ArrayBuffer) => new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 12),
  versionOf = async (name: string) => (existsSync(DIR + name) ? hash(await Bun.file(DIR + name).arrayBuffer()) : undefined),
  stored = (name: string, version: string) => name.replace(/\.\w+$/, `.${version}$&`);

async function get(name: string, version: string) {
  const here = await versionOf(name);
  if (here === version) return void (seen[name] = version);
  if (here && here !== seen[name]) return console.log(`docs/assets/${name} is new on your computer, so it stays. Is it good? bun run films put`);
  const url = `https://github.com/${REPO}/releases/download/${TAG}/${stored(name, version)}`,
    answer = await fetch(url),
    data = await answer.arrayBuffer();
  if (!answer.ok || hash(data) !== version) throw new Error(`${name} did not come (${answer.status}) from ${url}`);
  await Bun.write(DIR + name, data);
  seen[name] = version;
  console.log(`docs/assets/${name}  ${(data.byteLength / 1e6).toFixed(1)} MB`);
}

async function put() {
  const gh = (...args: string[]) => Bun.spawnSync(["gh", ...args, "-R", REPO], { stdout: "pipe", stderr: "pipe" });
  if (!Bun.which("gh")) throw new Error("This needs the GitHub command line: https://cli.github.com. Then: gh auth login");
  if (!gh("release", "view", TAG).success) {
    // The tag sits on the first commit: a tag on a later one would keep its whole history alive.
    const first = Bun.spawnSync(["git", "rev-list", "--max-parents=0", "HEAD"], { cwd: ROOT }).stdout.toString().trim().split("\n").at(-1)!,
      notes =
        "The films and GIFs of the docs. The list is docs/films.json, and `bun run films` gets them. Delete nothing: an old commit still needs its own version.",
      made = gh("release", "create", TAG, "--target", first, "--prerelease", "--title", "Films of the docs", "--notes", notes);
    if (!made.success) throw new Error(made.stderr.toString());
  }
  const there = new Set<string>(JSON.parse(gh("release", "view", TAG, "--json", "assets", "--jq", "[.assets[].name]").stdout.toString()));
  await mkdir(`${ROOT}out/films`, { recursive: true });
  for (const name of readdirSync(DIR).filter((f) => /\.(mp4|gif)$/.test(f))) {
    const version = (await versionOf(name))!;
    if (version === seen[name] && list[name] && version !== list[name]) continue; // an old one: `bun run films` gets the new one
    const file = `${ROOT}out/films/${stored(name, version)}`;
    if (!there.has(stored(name, version))) {
      await copyFile(DIR + name, file);
      const sent = gh("release", "upload", TAG, file);
      if (!sent.success) throw new Error(sent.stderr.toString());
      console.log(`sent ${stored(name, version)}`);
    }
    list[name] = seen[name] = version;
  }
  await Bun.write(LIST, `${JSON.stringify(Object.fromEntries(Object.entries(list).sort()), null, 2)}\n`);
  console.log(`All ${Object.keys(list).length} films are in the Release, and docs/films.json names them. Commit that file.`);
}

try {
  if (process.argv[2] === "put") await put();
  else await Promise.all(Object.entries(list).map(([name, version]) => get(name, version)));
  await Bun.write(SEEN, JSON.stringify(seen));
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
