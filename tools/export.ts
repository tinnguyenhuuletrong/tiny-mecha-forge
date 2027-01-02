// bun run export [name ...]   Mechs, creatures and loadouts: out/<name>/<name>.glb, one mesh per breakable piece, sockets, his moves.
//                             Modules: out/modules/<name>.glb, plug at the origin.
// bun run export <name> --one     for a game: one mesh, one material, low poly. It cannot break. Three files, near to far.
// bun run export <name> --parts   for a game: the same, but one mesh for each piece, so armour still falls off.
// bun run export <name> --form tank   for a game without the robot: one form, no bones, at most 1800 triangles (--most 1200: fewer).
// bun run export <name> --form all    for a game that moves stiff parts: a mesh on each bone, no skin, and the moves from form to form.
// bun run export <name> --form all --moves   the same with all his moves, also those with which he shoots.
//                             A creature too: bun run export broodheart --form all --most 1500. It brings all its moves.
//                             Effects: <name>.fx.json and <name>.fxpack next to it, if he has any. See docs/reference/effect.md
// bun run export <name> ... --plain   effects without the word "extra", for an engine that does not know it, such as Treadline.
//                             What happens when is in the GLB, on each animation. See docs/guides/use-in-a-game.md
// bun run export <effect>         out/effects/<effect>.fx.json and .fxpack, in plain colours.
// bun run export --clips      out/clips.glb: only the skeleton and the shared clips.
// bun run export --clips <weapon>   the same clips with both hands on that weapon: out/clips-<weapon>.glb.
import { type Bundle, bare } from "../fx/format.ts";
import { Group, type Object3D } from "three";
import { type Assembly, buildMech, buildModule } from "../src/build.ts";
import { gameClips } from "../src/facts.ts";
import { type Mover, makeClips } from "../src/moves.ts";
import { type Played, bundleOf, bundleOfModule, dress, validateEffect } from "../src/effects.ts";
import type { FormName, Recipe } from "../src/types.ts";
import { type Style, effectFiles, formModel, gameFiles, stiffModel, summary } from "../src/game.ts";
import { writeGlb } from "../src/pack.ts";
import { bonesOf, rigOf } from "../src/rig.ts";
import { hideForms } from "../src/skeleton.ts";
import { KINDS, ROOT, assembled, find, isEffect, judge, library, load, names } from "./lib.ts";

/** An assembly for the moves it has, nothing for every shared move, false for no moves. */
export const glb = (object: Object3D, mover: Assembly | Mover | false = {}, effects?: Played | null): Promise<ArrayBuffer> =>
  writeGlb(object, !mover ? [] : "chunks" in mover ? gameClips(mover) : makeClips(mover), undefined, effects);
const write = async (file: string, data: ArrayBuffer) => {
  await Bun.write(ROOT + file, data);
  console.log(`${file}  ${(data.byteLength / 1024) | 0} KB`);
};

const isPlain = process.argv.includes("--plain"),
  said = <B extends Bundle | null>(fx: B) => (fx && isPlain ? bare(fx) : fx);
/** His effects, next to the model: the same for each model of him. */
const beside = async (a: Assembly) => {
  for (const { name, data } of effectFiles(said(bundleOf(a)), a.name)) await write(`out/${a.name}/${name}`, data);
};

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes("--clips")) {
    const g = new Group();
    g.name = "clips";
    const bones = bonesOf(rigOf({}));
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
      after = (flag: string) => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : undefined),
      form = after("--form") as FormName | "all" | undefined,
      most = Number(after("--most") ?? 1800),
      wanted = args.filter((a) => !a.startsWith("--"));
    for (const n of wanted.length ? wanted : KINDS.flatMap((k) => names(k))) {
      if (isEffect(n)) {
        const recipe = await load<Recipe>("effects", n),
          { errors } = validateEffect(recipe);
        if (errors.length) {
          console.error(`${n}:\n  ${errors.join("\n  ")}`);
          process.exitCode = 1;
        } else for (const { name, data } of effectFiles(said({ fx: 1, effects: [dress(recipe)] }), n)) await write(`out/effects/${name}`, data);
        continue;
      }
      const f = await find(n),
        { errors } = judge(f, lib, false);
      if (errors.length) {
        console.error(`${n}:\n  ${errors.join("\n  ")}`);
        process.exitCode = 1;
        continue;
      }
      if (form === "all" && f.kind !== "module") {
        const a = assembled(f, lib),
          { object, clips, triangles } = await stiffModel(a, most, args.includes("--moves"));
        await write(`out/${n}/${n}-all.glb`, await writeGlb(object, clips, undefined, said(bundleOf(a))));
        await beside(a);
        console.log(`${triangles} triangles, moves: ${clips.map((c) => c.name).join(" ")}`);
        continue;
      }
      if (form && form !== "all" && f.kind !== "module") {
        const a = assembled(f, lib),
          { object, triangles } = await formModel(a, form, most);
        await write(`out/${n}/${n}-${form}.glb`, await writeGlb(object, []));
        await beside(a);
        console.log(
          Object.entries(triangles)
            .map(([piece, t]) => `${piece} ${t}`)
            .join(", "),
          "triangles",
        );
        continue;
      }
      for (const style of f.kind === "module" ? styles.slice(0, 1) : styles) {
        const module = f.kind === "module",
          dir = module ? "out/modules/" : `out/${n}/`,
          made = await gameFiles(f.kind === "module" ? f.module : assembled(f, lib), style, `${n}-${module ? "game" : style}`, lib.effects, isPlain);
        for (const { name, data } of [...made.files, ...made.effects]) await Bun.write(ROOT + dir + name, data);
        for (const l of summary(made)) console.log(l.startsWith(n) ? dir + l : l);
      }
      if (styles.length) continue;
      if (f.kind === "module") {
        const fx = said(bundleOfModule(f.module, lib.effects!));
        await write(`out/modules/${n}.glb`, await glb(buildModule(f.module), false, fx));
        for (const { name, data } of effectFiles(fx, n)) await write(`out/modules/${name}`, data);
        continue;
      }
      const a = assembled(f, lib);
      await write(`out/${a.name}/${a.name}.glb`, await glb(buildMech(a).object, a, said(bundleOf(a))));
      await beside(a);
    }
  }
}
