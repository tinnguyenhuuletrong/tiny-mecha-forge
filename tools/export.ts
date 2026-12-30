// bun run export [name ...]   Mechs and loadouts: out/<name>/<name>.glb, one mesh per breakable piece, sockets, every clip.
//                             Modules: out/modules/<name>.glb, plug at the origin.
// bun run export <name> --one     for a game: one mesh, one material, low poly. It cannot break. Three files, near to far.
// bun run export <name> --parts   for a game: the same, but one mesh for each piece, so armour still falls off.
// bun run export --clips      out/clips.glb: only the skeleton and the shared clips.
// bun run export --clips <weapon>   the same clips with both hands on that weapon: out/clips-<weapon>.glb.
import { Group, type Object3D } from "three";
import { type Assembly, assemble, buildMech, buildModule } from "../src/build.ts";
import { gameClips } from "../src/facts.ts";
import { type Mover, makeClips } from "../src/modes.ts";
import { type Style, gameFiles, summary } from "../src/game.ts";
import { writeGlb } from "../src/pack.ts";
import { hideForms, makeBones } from "../src/skeleton.ts";
import { validate, validateModule } from "../src/validate.ts";
import { ROOT, find, library, names } from "./lib.ts";

/** An assembly for the moves it has, nothing for every shared move, false for no moves. */
export const glb = (object: Object3D, mover: Assembly | Mover | false = {}): Promise<ArrayBuffer> =>
  writeGlb(object, !mover ? [] : "chunks" in mover ? gameClips(mover) : makeClips(mover));
const write = async (file: string, data: ArrayBuffer) => {
  await Bun.write(ROOT + file, data);
  console.log(`${file}  ${(data.byteLength / 1024) | 0} KB`);
};

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes("--clips")) {
    const g = new Group();
    g.name = "clips";
    const bones = makeBones();
    hideForms(bones.map);
    g.add(bones.root);
    const n = args.find((a) => !a.startsWith("--")),
      f = n ? await find(n) : null,
      m = f?.kind === "module" ? f.module : null;
    if (n && !m?.second && m?.hold !== "staff") {
      console.error(`"${n}" moves like any other: use the plain set, bun run export --clips. Only a weapon with "second" or a staff has its own.`);
      process.exit(1);
    }
    await write(`out/clips${n ? `-${n}` : ""}.glb`, await glb(g, m ? { holds: { "hand.R": { hold: m.hold!, second: m.second } } } : {}));
  } else {
    const lib = await library(),
      styles = (["one", "parts"] as Style[]).filter((s) => args.includes(`--${s}`)),
      wanted = args.filter((a) => !a.startsWith("--"));
    for (const n of wanted.length ? wanted : [...names("mechs"), ...names("modules"), ...names("loadouts")]) {
      const f = await find(n),
        { errors } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { motion: false, loadout: f.loadout, library: lib });
      if (errors.length) {
        console.error(`${n}:\n  ${errors.join("\n  ")}`);
        process.exitCode = 1;
        continue;
      }
      for (const style of f.kind === "module" ? styles.slice(0, 1) : styles) {
        const module = f.kind === "module",
          dir = module ? "out/modules/" : `out/${n}/`,
          made = await gameFiles(module ? f.module : assemble(f.mech, f.loadout, lib), style, `${n}-${module ? "game" : style}`);
        for (const { name, data } of made.files) await Bun.write(ROOT + dir + name, data);
        for (const l of summary(made)) console.log(l.startsWith(n) ? dir + l : l);
      }
      if (styles.length) continue;
      if (f.kind === "module") {
        await write(`out/modules/${n}.glb`, await glb(buildModule(f.module), false));
        continue;
      }
      const a = assemble(f.mech, f.loadout, lib);
      await write(`out/${a.name}/${a.name}.glb`, await glb(buildMech(a).object, a));
    }
  }
}
