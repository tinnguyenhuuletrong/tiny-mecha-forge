// bun run export [name ...]   Mechs and loadouts: out/<name>/<name>.glb, one mesh per breakable piece, sockets, every clip.
//                             Modules: out/modules/<name>.glb, plug at the origin.
// bun run export --clips      out/clips.glb: only the skeleton and the shared clips.
// bun run export --clips <weapon>   the same clips with both hands on that weapon: out/clips-<weapon>.glb.
import { Group, type Object3D } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { assemble, buildMech, buildModule } from "../src/build.ts";
import { type Holds, makeClips } from "../src/modes.ts";
import { makeBones } from "../src/skeleton.ts";
import type { Mech } from "../src/types.ts";
import { validate, validateModule } from "../src/validate.ts";
import { ROOT, find, library, names } from "./lib.ts";

// The exporter is written for browsers; this is the one piece Bun lacks.
class Reader {
  result: ArrayBuffer | null = null;
  onloadend?: () => void;
  readAsArrayBuffer(b: Blob) {
    b.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend?.();
    });
  }
}
(globalThis as { FileReader?: unknown }).FileReader ??= Reader;

/** mech: a mech for its modes too, null for the shared clips, false for no clips. */
export async function glb(object: Object3D, mech: Mech | null | false = null, holds?: Holds): Promise<ArrayBuffer> {
  const animations = mech === false ? [] : makeClips(mech, holds);
  // glTF exporters drop what clips carry, so loop, speed and hit times ride on the top node.
  if (animations.length) object.userData.clips = Object.fromEntries(animations.map((c) => [c.name, c.userData]));
  return (await new GLTFExporter().parseAsync(object, { binary: true, animations, onlyVisible: false })) as ArrayBuffer;
}
const write = async (file: string, data: ArrayBuffer) => {
  await Bun.write(ROOT + file, data);
  console.log(`${file}  ${(data.byteLength / 1024) | 0} KB`);
};

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes("--clips")) {
    const g = new Group();
    g.name = "clips";
    g.add(makeBones().root);
    const n = args.find((a) => !a.startsWith("--")),
      f = n ? await find(n) : null,
      m = f?.kind === "module" ? f.module : null;
    if (n && !m?.second) {
      console.error(`"${n}" is not a two-handed weapon: it has no "second".`);
      process.exit(1);
    }
    await write(`out/clips${n ? `-${n}` : ""}.glb`, await glb(g, null, m ? { "hand.R": { hold: m.hold!, second: m.second } } : undefined));
  } else {
    const lib = await library();
    for (const n of args.length ? args : [...names("mechs"), ...names("modules"), ...names("loadouts")]) {
      const f = await find(n),
        { errors } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { motion: false, loadout: f.loadout, library: lib });
      if (errors.length) {
        console.error(`${n}:\n  ${errors.join("\n  ")}`);
        process.exitCode = 1;
        continue;
      }
      if (f.kind === "module") {
        await write(`out/modules/${n}.glb`, await glb(buildModule(f.module), false));
        continue;
      }
      const a = assemble(f.mech, f.loadout, lib);
      await write(`out/${a.name}/${a.name}.glb`, await glb(buildMech(a).object, f.mech, a.holds));
    }
  }
}
