// npm run dev     Viewer at http://localhost:5173, reloading when a blueprint or source file changes.
// npm run build   The same page as one file, dist/index.html.
import { createServer } from "node:http";
import { mkdirSync, readFileSync, watch, writeFileSync } from "node:fs";
import esbuild from "esbuild";
import { ROOT, load, names } from "./lib.mjs";

const mechs = { name: "mechs", setup(b) {
  b.onResolve({ filter: /^virtual:mechs$/ }, () => ({ path: "mechs", namespace: "mechs" }));
  b.onLoad({ filter: /.*/, namespace: "mechs" }, () => ({ loader: "json", contents: JSON.stringify(Object.fromEntries(names().map((n) => [n, { bp: load(n), text: readFileSync(`${ROOT}mechs/${n}.json`, "utf8") }]))) }));
} };
async function page(extra = "") {
  const js = (await esbuild.build({ entryPoints: [ROOT + "viewer/main.js"], bundle: true, write: false, format: "iife", minify: true, legalComments: "none", plugins: [mechs] })).outputFiles[0].text.replace(/<\/(script)/gi, "<\\/$1");
  return readFileSync(ROOT + "viewer/index.html", "utf8").replace("<!--SCRIPT-->", () => `<script>${js}</script>${extra}`);
}
if (process.argv.includes("--build")) { mkdirSync(ROOT + "dist", { recursive: true }); writeFileSync(ROOT + "dist/index.html", await page()); console.log("dist/index.html"); } else {
  const open = new Set(), port = +(process.env.PORT ?? 5173); let timer;
  for (const d of ["mechs", "src", "viewer"]) watch(ROOT + d, () => { clearTimeout(timer); timer = setTimeout(() => open.forEach((r) => r.write("data: go\n\n")), 80); });
  createServer(async (q, r) => {
    if (q.url === "/live") { r.writeHead(200, { "content-type": "text/event-stream" }); open.add(r); q.on("close", () => open.delete(r)); return; }
    if (q.url !== "/") { r.writeHead(404); return r.end(); }
    try { const html = await page(`<script>new EventSource("/live").onmessage=()=>location.reload()</script>`); r.writeHead(200, { "content-type": "text/html" }); r.end(html); } catch (e) { r.writeHead(500); r.end(`<pre>${String(e.message).replace(/</g, "&lt;")}</pre><script>new EventSource("/live").onmessage=()=>location.reload()</script>`); }
  }).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
}
