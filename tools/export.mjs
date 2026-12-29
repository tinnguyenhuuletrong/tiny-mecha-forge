// npm run export -- [name ...]   Mechs and loadouts: out/<name>/<name>.glb, one mesh per breakable piece, sockets, every clip.
//                                Modules: out/modules/<name>.glb, plug at the origin.
// npm run export -- --clips      out/clips.glb: only the skeleton and the clips, to share between mechs in an engine.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Group } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { assemble, buildMech, buildModule } from "../src/build.js";
import { makeClips } from "../src/modes.js";
import { makeBones } from "../src/skeleton.js";
import { validate, validateModule } from "../src/validate.js";
import { ROOT, find, library, names } from "./lib.mjs";

// The exporter is written for browsers; this is the one piece Node lacks.
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };
/** mech: a mech blueprint for its modes too, null for the shared clips, false for none. */
export async function glb(object, mech = null, holds) {
  const animations = mech === false ? [] : makeClips(mech, holds);
  // glTF exporters drop what clips carry, so loop, speed and hit times ride on the top node.
  if (animations.length) object.userData.clips = Object.fromEntries(animations.map((c) => [c.name, c.userData]));
  return Buffer.from(await new GLTFExporter().parseAsync(object, { binary: true, animations, onlyVisible: false }));
}

if (process.argv[1]?.endsWith("export.mjs")) {
  const args = process.argv.slice(2);
  if (args.includes("--clips")) { const g = new Group(); g.name = "clips"; g.add(makeBones().root); mkdirSync(ROOT + "out", { recursive: true }); writeFileSync(ROOT + "out/clips.glb", await glb(g)); console.log("out/clips.glb"); }
  else {
    const lib = library();
    for (const n of args.length ? args : [...names("mechs"), ...names("modules"), ...names("loadouts")]) {
      const f = find(n), { errors } = f.module ? validateModule(f.module) : validate(f.mech, { motion: false, loadout: f.loadout, library: lib });
      if (errors.length) { console.error(`${n}:\n  ${errors.join("\n  ")}`); process.exitCode = 1; continue; }
      const a = f.mech && assemble(f.mech, f.loadout, lib), data = f.module ? await glb(buildModule(f.module), false) : await glb(buildMech(a).object, f.mech, a.holds);
      const file = f.module ? `out/modules/${n}.glb` : `out/${a.name}/${a.name}.glb`; mkdirSync(dirname(ROOT + file), { recursive: true }); writeFileSync(ROOT + file, data); console.log(`${file}  ${(data.length / 1024) | 0} KB`);
    }
  }
}
