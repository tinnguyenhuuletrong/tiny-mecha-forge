// bun run dev     Viewer at http://localhost:5173, rebuilt and reloaded when any source file changes.
// bun run build   The same page as one file, dist/index.html, or the path given after it.
import { watch } from "node:fs";
import { ROOT, library, load, names } from "./lib.ts";
import type { Loadout } from "../src/types.ts";

async function page(extra = ""): Promise<string> {
  const lib = await library(),
    loadouts = Object.fromEntries(await Promise.all(names("loadouts").map(async (n) => [n, await load<Loadout>("loadouts", n)] as const)));
  const out = await Bun.build({ entrypoints: [`${ROOT}viewer/main.ts`], minify: true, format: "iife", target: "browser" });
  const js = (await out.outputs[0]!.text()).replace(/<\/(script)/gi, "<\\/$1"),
    data = JSON.stringify({ ...lib, loadouts }).replace(/</g, "\\u003c");
  return (await Bun.file(`${ROOT}viewer/index.html`).text()).replace(
    "<!--SCRIPT-->",
    () => `<script>window.FORGE=${data}</script>\n<script>${js}</script>${extra}`,
  );
}

if (process.argv.includes("--build")) {
  const to = process.argv[process.argv.indexOf("--build") + 1] ?? "dist/index.html";
  await Bun.write(ROOT + to, await page());
  console.log(to);
} else if (process.argv.includes("--page")) {
  process.stdout.write(await page('<script>new EventSource("/live").onmessage=()=>location.reload()</script>'));
} else {
  const open = new Set<ReadableStreamDefaultController>(),
    port = Number(process.env.PORT ?? 5173);
  let timer: Timer;
  for (const d of ["mechs", "modules", "loadouts", "src", "viewer"])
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
      if (pathname !== "/") return new Response(null, { status: 404 });
      // A fresh process per build, so edited files are read again.
      const p = Bun.spawn(["bun", import.meta.path, "--page"], { stdout: "pipe", stderr: "pipe" }),
        [html, bad] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
      return new Response(
        html || `<pre>${bad.replace(/</g, "&lt;")}</pre><script>new EventSource("/live").onmessage=()=>location.reload()</script>`,
        { headers: { "content-type": "text/html" } },
      );
    },
  });
  console.log(`http://localhost:${port}`);
}
