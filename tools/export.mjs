// npm run export -- [mech ...]   out/<mech>/<mech>.glb: skinned mesh, shared skeleton, every clip.
// npm run export -- --clips      out/clips.glb: only the skeleton and the clips, to share between mechs in an engine.
import { mkdirSync, writeFileSync } from "node:fs";
import { Group } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { buildMech } from "../src/build.js";
import { makeAllClips } from "../src/clips.js";
import { makeBones } from "../src/skeleton.js";
import { validate } from "../src/validate.js";
import { ROOT, load, names } from "./lib.mjs";

// The exporter is written for browsers; this is the one piece Node lacks.
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };
export async function glb(object) {
  const animations = makeAllClips();
  // glTF exporters drop what clips carry, so loop, speed and hit times ride on the top node.
  object.userData.clips = Object.fromEntries(animations.map((c) => [c.name, c.userData]));
  return Buffer.from(await new GLTFExporter().parseAsync(object, { binary: true, animations, onlyVisible: false }));
}

if (process.argv[1]?.endsWith("export.mjs")) {
  const args = process.argv.slice(2);
  if (args.includes("--clips")) { const g = new Group(); g.name = "clips"; g.add(makeBones().root); mkdirSync(ROOT + "out", { recursive: true }); writeFileSync(ROOT + "out/clips.glb", await glb(g)); console.log("out/clips.glb"); }
  else for (const n of args.length ? args : names()) {
    const bp = load(n), { errors } = validate(bp, { motion: false });
    if (errors.length) { console.error(`${n}:\n  ${errors.join("\n  ")}`); process.exitCode = 1; continue; }
    const data = await glb(buildMech(bp).object); mkdirSync(`${ROOT}out/${bp.name}`, { recursive: true }); writeFileSync(`${ROOT}out/${bp.name}/${bp.name}.glb`, data); console.log(`out/${bp.name}/${bp.name}.glb  ${(data.length / 1024) | 0} KB`);
  }
}
