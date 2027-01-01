// bun run dev     Viewer at http://localhost:5173, rebuilt and reloaded when any source file changes.
// bun run build   The same page as one file, dist/index.html, or the path given after it.
//                 With --arena: the arena of the effects (viewer/arena.ts). While you work on it: http://localhost:5173/arena
import type { BunPlugin } from "bun";
import { watch } from "node:fs";
import { resolve } from "node:path";
import { KINDS, ROOT, library, load, names } from "./lib.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import type { Loadout } from "../src/types.ts";
import { assemble } from "../src/build.ts";
import { bundleOf } from "../src/effects.ts";
import { BODIES } from "../bodies/index.ts";

/** The welding engine as text inside the page, so the page stays one file. */
const inside: BunPlugin = {
  name: "wasm inside",
  setup: (b) =>
    void b.onLoad({ filter: /\.wasm$/ }, async ({ path }) => ({
      contents: `export default "data:application/wasm;base64,${Buffer.from(await Bun.file(path).arrayBuffer()).toString("base64")}"`,
      loader: "js",
    })),
};

async function page(extra = ""): Promise<string> {
  const lib = await library(),
    loadouts = Object.fromEntries(await Promise.all(names("loadouts").map(async (n) => [n, await load<Loadout>("loadouts", n)] as const))),
    creatures = Object.fromEntries(await Promise.all(names("creatures").map(async (n) => [n, await load<Creature>("creatures", n)] as const))),
    pictures: Record<string, string> = {};
  // The wall shows the gallery's pictures. A design that has none yet is drawn in the page.
  for (const n of [...Object.keys(lib.mechs), ...Object.keys(loadouts), ...Object.keys(creatures)]) {
    const file = Bun.file(`${ROOT}docs/assets/gallery/${n}.jpg`);
    if (await file.exists()) pictures[n] = `data:image/jpeg;base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }
  return whole("viewer/index.html", "viewer/main.ts", "FORGE", { ...lib, loadouts, creatures, pictures }, extra);
}
/** The arena has every robot and creature with its gear and its effects, and how many effects each one brings. */
async function arena(extra = ""): Promise<string> {
  const lib = await library(),
    creatures = Object.fromEntries(await Promise.all(names("creatures").map(async (n) => [n, await load<Creature>("creatures", n)] as const))),
    all = [
      ...Object.values(lib.mechs).map((m) => assemble(m, {}, lib)),
      ...Object.values(creatures).map((c) => assembleCreature(c, BODIES[c.body]!, lib.effects)),
    ],
    many = Object.fromEntries(all.map((a) => [a.name, bundleOf(a)?.effects.length ?? 0]));
  return whole("viewer/arena.html", "viewer/arena.ts", "ARENA", { ...lib, creatures, many }, extra);
}
/** One page as one file: its script, and what it shows as data. */
async function whole(html: string, script: string, name: string, what: object, extra: string): Promise<string> {
  // The welding engine (manifold-3d) needs a module script, and asks for "module" only when it runs in Node.
  const out = await Bun.build({
    entrypoints: [ROOT + script],
    minify: true,
    format: "esm",
    target: "browser",
    loader: { ".wasm": "dataurl" },
    external: ["module"],
    plugins: [inside],
  });
  const js = (await out.outputs[0]!.text()).replace(/<\/(script)/gi, "<\\/$1"),
    data = JSON.stringify(what).replace(/</g, "\\u003c");
  return (await Bun.file(ROOT + html).text()).replace(
    "<!--SCRIPT-->",
    () => `<script>window.${name}=${data}</script>\n<script type="module">${js}</script>${extra}`,
  );
}

if (process.argv.includes("--build")) {
  const to = process.argv.slice(process.argv.indexOf("--build") + 1).find((w) => w !== "--arena") ?? "dist/index.html";
  await Bun.write(resolve(ROOT, to), await (process.argv.includes("--arena") ? arena() : page())); // an absolute path is kept as it is
  console.log(to);
} else if (process.argv.includes("--page")) {
  process.stdout.write(
    await (process.argv.includes("--arena") ? arena : page)('<script>new EventSource("/live").onmessage=()=>location.reload()</script>'),
  );
} else {
  const open = new Set<ReadableStreamDefaultController>(),
    port = Number(process.env.PORT ?? 5173);
  let timer: Timer;
  for (const d of [...KINDS, "parts", "bodies", "effects", "src", "fx", "viewer"])
    watch(ROOT + d, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const c of open)
          try {
            c.enqueue("data: go\n\n");
          } catch {
            open.delete(c);
          }
      }, 80);
    });
  Bun.serve({
    port,
    hostname: "127.0.0.1",
    idleTimeout: 0,
    async fetch(q) {
      const { pathname } = new URL(q.url);
      if (pathname === "/live") {
        let me: ReadableStreamDefaultController;
        return new Response(
          new ReadableStream({
            start(c) {
              me = c;
              open.add(c);
            },
            cancel() {
              open.delete(me);
            },
          }),
          { headers: { "content-type": "text/event-stream" } },
        );
      }
      if (pathname !== "/" && pathname !== "/arena") return new Response(null, { status: 404 });
      // A fresh process per build, so edited files are read again.
      const p = Bun.spawn(["bun", import.meta.path, "--page", ...(pathname === "/arena" ? ["--arena"] : [])], { stdout: "pipe", stderr: "pipe" }),
        [html, bad] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
      return new Response(
        html || `<pre>${bad.replace(/</g, "&lt;")}</pre><script>new EventSource("/live").onmessage=()=>location.reload()</script>`,
        { headers: { "content-type": "text/html" } },
      );
    },
  });
  console.log(`http://localhost:${port}`);
}
