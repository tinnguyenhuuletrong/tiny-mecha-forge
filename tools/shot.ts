// bun run shot <name> [sheet ...]     Pictures without a window, into out/<name>/.
//   hero            one good picture               card   the same, small, for the gallery
//   review          the default for a mech: shape, face, back, and your round before, on one sheet
//   turn            front, left, back, hero (a module: top too)       clay   the same without paint: judge the shapes
//   silhouette      black on white                head   the head from four sides
//   rts             small and from above, on grass, turned eight ways, in each form: is it known at once in a strategy game?
//   motion          every clip at its key moment  strip:<clip>  eight frames of one clip
//   sockets         where add-ons plug in         break  armour coming off piece by piece
//   close:<bone>    one place from near, such as close:back; a slot works too: close:shin; in a form: close:head@ship, close:tank-gun@tank
//   without:<slot>  leaves a slot empty: `motion without:arm.L` shows a two-handed weapon in both hands
//   game            the files for a game, loaded back, at each level of detail
//   fx              his effects, each in a move that plays it   fx:<clip>  those of one move, such as fx:shoot, or fx:shoot@back, @front, @rts (from above, on grass), @wide (from far: a big one fits), @far (from above, a great move fits), @plain (the same without the extras). fx:break  a piece comes off
//   mode            what transforms: as it stands, half-way, and the other form from all sides (a creature: with its mould)
// An effect works too: eight moments of it, by itself. On a robot or a weapon, see it with the sheet fx. at:<x>,<y>,<z>  puts it there, beside on:<mech>. to:<x>,<y>,<z>  the way it goes: what is shot at a wall is `wall to:1,0,0`. wall  a wall stands beside it: does it bounce? A beam ends there, a burn lies on it
// A module name works too and gives its own turn sheet; on:<mech> paints it in that mech's colours.
import { assemble } from "../src/build.ts";
import { BONE } from "../src/skeleton.ts";
import { SLOTS } from "../src/slots.ts";
import type { Bone, Loadout, Recipe, SlotName } from "../src/types.ts";
import { PEEK } from "../src/free-form.ts";
import { FPS } from "../src/pose.ts";
import { clipsOf } from "../src/moves.ts";
import { bundleOf, recipeOf, toShow, validateEffect } from "../src/effects.ts";
import { type Style, gameFiles } from "../src/game.ts";
import { INSTANCE, Player } from "../fx/core.ts";
import { rmSync } from "node:fs";
import type { GameShot, Scene, Shot, Sheet, Subject } from "../viewer/studio.ts";
import { wallOf } from "../viewer/colors.ts";
import { openPage } from "./browser.ts";
import { ROOT, assembled, fail, find, isEffect, judge, library, load, names, values } from "./lib.ts";

const [name, ...rest] = process.argv.slice(2),
  on = rest.find((w) => w.startsWith("on:"))?.slice(3),
  /** at:0.5,1,0 or to:1,0,0 */
  three = (word: string) => {
    const said = rest.find((w) => w.startsWith(word)),
      v = said?.slice(word.length).split(",").map(Number);
    if (v && (v.length !== 3 || !v.every(Number.isFinite) || (word === "to:" && !v.some(Boolean))))
      fail(`"${said}": write three numbers, such as ${word}1,0,0.`);
    return v;
  },
  place = three("at:"),
  without = rest.filter((w) => w.startsWith("without:")).map((w) => w.slice(8)),
  to = three("to:"),
  want = rest.filter((w) => !/^(on|at|to|without):/.test(w));
if (!name) {
  console.error(
    "Usage: bun run shot <name> [review|turn|clay|silhouette|rts|head|motion|sockets|break|mode|fx|game|close:<bone>[@<form>]|strip:<clip> ...] [on:<mech>] [at:<x>,<y>,<z>] [to:<x>,<y>,<z>] [wall] [without:<slot>]",
  );
  process.exit(1);
}
const lib = await library();
if (isEffect(name)) {
  await photographEffect(name);
  process.exit();
}
const f = await find(name),
  robot = "mech" in f ? f : null, // a mech or a refit: it has slots, regions and forms
  { errors } = judge(f, lib, false);
if (errors.length) {
  // Too big or too far out is easier to mend when you can see it, so the picture is made anyway where that is possible.
  console.error(`${errors.join("\n")}\nTrying the picture anyway:`);
}
if (robot && without.length)
  robot.loadout = { ...robot.loadout, slots: { ...robot.loadout.slots, ...Object.fromEntries(without.map((k) => [k, "none"])) } };
const id = f.kind === "module" ? `modules/${f.module.name}` : assembled(f, lib).name;

// A module borrows colours, so show it in those of a mech that carries it.
const carries = (m: { slots?: object }) => f.kind === "module" && Object.values(m.slots ?? {}).includes(f.module.name),
  refit = (await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n)))).find(carries),
  wearer = on ? lib.mechs[on] : (values(lib.mechs).find(carries) ?? (refit && lib.mechs[refit.base]) ?? lib.mechs.kestrel);
if (on && !wearer) {
  console.error(`on:${on}: there is no such mech.`);
  process.exit(1);
}

/** The change step by step, labelled on the clock that `when` and the checker use. */
const changeSteps = ({ fold: [leap, land] = [0, 0] }: { fold?: readonly [number, number] }): [number, string][] => [
  [leap * 0.6, "hide"],
  ...[0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 1].map((f): [number, string] => [leap + (land - leap) * f, `fold ${f.toFixed(2)}`]),
];
const { page, close } = await openPage("viewer/studio.ts");
try {
  const subject: Subject =
      f.kind === "module"
        ? { module: f.module, mech: wearer, library: lib }
        : f.kind === "creature"
          ? { creature: f.creature, library: lib }
          : { mech: f.mech, loadout: f.loadout, library: lib },
    clips = f.kind === "module" ? {} : await page.evaluate((s) => window.clipsFor(s), subject as Subject & object),
    modes = Object.keys((f.kind === "creature" ? f.creature.forms : robot?.mech.modes) ?? {}).filter((m) => m in clips), // a form with an empty slot is off
    /** Its pieces of armour, by name, and where each joint is. */
    regions =
      f.kind === "creature"
        ? assembled(f, lib)
            .chunks.slice(1)
            .map((c) => c.slot as string)
        : [],
    joints: readonly { name: string }[] = f.kind === "creature" ? f.body.joints : Object.values(BONE),
    faced = joints.some((j) => j.name === "head"); // a crab has no head of its own
  const four = (pose: Shot["pose"], focus?: Shot["focus"]): Shot[] =>
    (["front", "left", "back", "hero"] as const).map((view) => ({ view, pose, focus, label: view }));
  const five = (pose: Shot["pose"], focus?: Shot["focus"]): Shot[] => [...four(pose, focus), { view: "top", pose, focus, label: "top" }]; // a wing shows its face only from here
  const gear = robot ? Object.keys(SLOTS) : [],
    before = `${ROOT}out/${id}/.before.jpg`,
    last = (await Bun.file(before).exists())
      ? `data:image/jpeg;base64,${Buffer.from(await Bun.file(before).arrayBuffer()).toString("base64")}`
      : undefined;
  const key: Record<string, number> = { walk: 0.05, run: 0.05, jump: 0.6, hit: 0.08, shutdown: 1.6, victory: 1.1 };
  const sheets: Record<string, [Shot[], Sheet]> =
    f.kind === "module"
      ? {
          hero: [[{ view: "hero", pose: "rest", label: "" }], { cols: 1, cell: 480 }],
          turn: [five("rest"), { cols: 5, cell: 420 }],
          clay: [five("rest"), { cols: 5, cell: 420, look: "clay" }],
        }
      : {
          hero: [
            [{ view: "hero", pose: "ready", ground: wallOf(id, lib, robot?.loadout, "creature" in f ? f.creature : undefined), label: "" }],
            { cols: 1, cell: 640 },
          ],
          review: [
            [
              f.kind === "loadout"
                ? { view: "hero", pose: "ready", look: "silhouette", plain: true, label: `shape of ${f.loadout.base}` }
                : { view: "front", pose: "ready", look: "silhouette", broken: gear, label: robot ? "shape, without gear" : "shape" },
              f.kind === "loadout"
                ? { view: "hero", pose: "ready", look: "silhouette", label: "shape, with gear" }
                : { view: "left", pose: "ready", look: "silhouette", broken: gear, label: "shape from the left" },
              f.kind === "loadout"
                ? { view: "front", pose: "ready", label: "front" }
                : robot
                  ? { view: "front", pose: "ready", broken: gear, label: "without gear" } // a two-handed weapon hides the chest everywhere else
                  : { view: "top", pose: "ready", label: "top" }, // a beast is long and a bird is wide
              f.kind === "loadout"
                ? { view: "hero", pose: "ready", plain: true, label: `${f.loadout.base}, to compare` }
                : { view: "front", pose: "rest", ...(faced && { focus: "head" }), label: faced ? "face" : "front" },
              { view: "hero", pose: "ready", label: "now" },
              { view: "rear", pose: "ready", label: "from behind" },
              { view: "left", pose: "ready", label: "left" },
              ...(last ? [{ view: "hero", pose: "ready", picture: last, label: "your round before" } as const] : []),
              ...modes.flatMap((m) =>
                (["hero", "left", "top", "front"] as const).map((view): Shot => ({
                  view,
                  pose: { clip: m, time: 0 },
                  label: view === "hero" ? m : `${m}, ${view}`,
                })),
              ),
            ],
            { cols: 4, cell: 480, same: f.kind === "loadout" },
          ],
          turn: [four("ready"), { cols: 4, cell: 520 }],
          clay: [four("ready"), { cols: 4, cell: 520, look: "clay" }],
          silhouette: [four("ready"), { cols: 4, cell: 360, look: "silhouette" }],
          rts: [
            (["paint", "silhouette"] as const).flatMap((look) =>
              [null, ...modes].flatMap((m) =>
                [...Array(8).keys()].map((i): Shot => ({
                  view: "rts",
                  pose: m ? { clip: m, time: 0 } : "ready",
                  look,
                  turned: i * 45,
                  label: i ? "" : (m ?? (robot ? "robot" : id)),
                })),
              ),
            ),
            { cols: 8, cell: 160, same: true },
          ],
          ...(faced && { head: [four("rest", "head"), { cols: 4, cell: 520 }] }),
          motion: [
            Object.keys(clips)
              .filter((c) => !clips[c]!.mode)
              .map((clip): Shot => ({
                view: "hero",
                pose: { clip, time: clips[clip]!.hit ?? key[clip] ?? (robot ? 0 : clips[clip]!.time * 0.4) },
                label: clip,
              })),
            { cols: 4, cell: 420 },
          ],
          ...(robot && {
            sockets: [
              (["front", "left", "back"] as const).map((view): Shot => ({ view, pose: "rest", label: view, sockets: true })),
              { cols: 3, cell: 640 },
            ],
          }),
          break: [
            (robot
              ? [
                  [],
                  ["head"],
                  ["head", "pauldron.L", "sleeve.L", "arm.L"],
                  ["head", "chest", "pauldron.L", "pauldron.R", "sleeve.L", "sleeve.R", "waist", "leg.L", "leg.R", "pack", "hand.R", "hand.L", "arm.L", "arm.R"], // prettier-ignore
                ]
              : [[], regions.slice(0, 1), regions.filter((r) => /head|\.R$/.test(r)), regions]
            ).map((broken): Shot => ({
              view: "hero",
              pose: "ready",
              broken,
              label: !broken.length ? "whole" : broken.length === regions.length || broken.length > 5 ? "all of it" : `without ${broken.join(", ")}`,
            })),
            { cols: 4, cell: 460 },
          ],
          ...(modes.length && {
            mode: [
              modes
                .flatMap((m) =>
                  (
                    [
                      ["hero", "ready", robot ? "robot" : id],
                      ...changeSteps(clips[`to-${m}`]!).map(([time, label]) => ["hero", { clip: `to-${m}`, time }, label]),
                      ...changeSteps(clips[`to-${m}`]!)
                        .slice(-6)
                        .map(([time, label]) => ["rear", { clip: `to-${m}`, time }, `${label}, from behind`]),
                      ["low", { clip: m, time: 0 }, `${m} from below`],
                      ["hero", { clip: m, time: 0 }, m],
                      ["front", { clip: m, time: 0 }, `${m} from ahead`],
                      ["left", { clip: m, time: 0 }, `${m} from its left`],
                      ["top", { clip: m, time: 0 }, `${m} from above`],
                      ["back", { clip: m, time: 0 }, `${m} from behind`],
                    ] as [Shot["view"], Shot["pose"], string][]
                  ).map(([view, pose, label]) => ({ view, pose, label })),
                )
                .concat(
                  robot
                    ? []
                    : modes.flatMap((m) =>
                        (["front", "left", "back", "top"] as const)
                          .map((view): Shot => ({
                            view,
                            pose: { clip: m, time: 0 },
                            label: `${m} and its mould, ${view}`,
                            mould: m,
                          }))
                          .concat(
                            { view: "hero", pose: { clip: m, time: PEEK }, label: `${m}, it peeks` },
                            {
                              view: "hero",
                              pose: { clip: m, time: 0 },
                              label: `the mould alone: would a stranger say "${m}"?`,
                              mould: m,
                              alone: true,
                            },
                            { view: "top", pose: { clip: m, time: 0 }, label: "the mould alone, from above", mould: m, alone: true },
                          ),
                      ),
                ),
              { cols: 4, cell: 460 },
            ],
          }),
        };
  for (const w of want.length ? want : [f.kind === "module" ? "turn" : "review"]) {
    if (/^fx\b/.test(w)) {
      await scenes(page, w);
      continue;
    }
    if (w === "game") {
      const styles: Style[] = f.kind === "module" ? ["one"] : ["one", "parts"],
        attack = Object.keys(clips).find((c) => clips[c]!.hit) ?? "",
        shots: GameShot[] = [];
      for (const style of styles) {
        const g = await gameFiles(f.kind === "module" ? f.module : assembled(f, lib), style, id);
        shots.push({
          levels: g.files.map((x) => Buffer.from(x.data).toString("base64")),
          ...(attack && { clip: attack }),
          time: clips[attack]?.hit ?? 0,
          labels: g.levels.map((l, i) => `${f.kind === "module" ? "" : `${style}, `}LOD${i}: ${l.triangles} triangles, ${l.meshes} mesh`),
        });
      }
      const { W, H } = await page.evaluate(([s]) => window.levels(s, 560), [shots] as [GameShot[]]);
      await page.setViewportSize({ width: W, height: H });
      const file = `${ROOT}out/${id}/game.png`;
      await Bun.write(file, await page.screenshot());
      console.log(file);
      continue;
    }
    const clip = w.startsWith("strip:") ? w.slice(6) : "",
      c = clips[clip],
      [place = "", inMode] = w.startsWith("close:") ? w.slice(6).split("@") : [],
      bone = (robot && (SLOTS[place as SlotName] ?? SLOTS[`${place}.L` as SlotName])?.bone) ?? place,
      near = joints.find((j) => j.name === bone || j.name === `${bone}.L`)?.name as Bone | undefined,
      away = near ? gear.filter((g) => SLOTS[g as SlotName].bone !== near) : []; // or a long weapon hides what you came to see
    const sheet: [Shot[], Sheet] | null | undefined = c
      ? null
      : near
        ? [
            (inMode ? five : four)("rest", near).map((s) =>
              inMode && clips[inMode]
                ? { ...s, pose: { clip: inMode, time: 0 }, label: `${s.label}, ${inMode}` }
                : { ...s, broken: away, label: robot ? `${s.label}, arms down, other gear off` : s.label },
            ),
            { cols: inMode ? 5 : 4, cell: inMode ? 416 : 520 },
          ]
        : sheets[w === "card" ? "hero" : w];
    if (!c && !sheet) {
      console.error(
        `No sheet "${w}" for ${name}.${w === "mode" ? ` It turns into nothing yet: write ${f.kind === "creature" ? "forms" : "modes"} first.` : ""} One name at a time; then a sheet: ${[...Object.keys(sheets), "fx", "game"].join(", ")}${f.kind !== "module" ? `, close:<bone${robot ? " or slot" : ""}>${modes.map((m) => ` (or close:<bone>@${m})`).join("")}, or strip:<${Object.keys(clips).join("|")}>` : ""}.`,
      );
      process.exitCode = 1;
      continue;
    }
    const [shots, opt]: [Shot[], Sheet] = sheet ?? [
      (["hero", "rear"] as const).flatMap((view) =>
        [...Array(8).keys()].map((i): Shot => {
          const step = c!.time / (c!.loop ? 8 : 7),
            // A blow falls in three frames, and evenly spaced moments miss it. So the two around it show the fall and the hit.
            early = i * step - (c!.hit ?? NaN), // seconds after the hit
            time = early < 0 && early >= -step ? c!.hit! - 2 / FPS : early >= 0 && early < step ? c!.hit! : i * step;
          return { view, pose: { clip, time }, label: `${time.toFixed(2)}s${view === "rear" ? ", from behind" : ""}` };
        }),
      ),
      { cols: 4, cell: 420 },
    ];
    const variant = [on && `on-${on}`, ...without.map((k) => `without-${k}`)].filter(Boolean).map((v) => `.${v}`), // so it does not replace the plain sheet
      file = `${ROOT}out/${id}/${w.replace(":", "-")}${variant.join("")}.${w === "card" ? "jpg" : "png"}`;
    rmSync(file, { force: true }); // an old picture must not pass for a new one
    const { W, H } = await page.evaluate(([b, s, o]) => window.sheet(b, s, o), [subject, shots, opt] as Parameters<typeof window.sheet>);
    await page.setViewportSize({ width: W, height: H });
    if (w === "card") {
      const url = await page.evaluate((size) => window.small(size), 400);
      await Bun.write(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
    } else await Bun.write(file, await page.screenshot());
    if (w === "review") await Bun.write(before, await page.screenshot({ type: "jpeg", clip: { x: 0, y: 512, width: 480, height: 448 } }));
    console.log(file);
  }
} catch (e) {
  if (!errors.length) throw e;
  process.exitCode = 1;
  console.error("It cannot be drawn yet. Mend the lines above first.");
} finally {
  await close();
}

type Page = Awaited<ReturnType<typeof openPage>>["page"];
async function photograph(page: Page, subject: object, rows: Scene[], cell: number, file: string) {
  rmSync(file, { force: true });
  const { W, H, white } = await page.evaluate(([b, r, c]) => window.scenes(b, r, c), [subject, rows, cell] as Parameters<typeof window.scenes>);
  await page.setViewportSize({ width: W, height: H });
  await Bun.write(file, await page.screenshot());
  console.log(file);
  // Not more than one line for each row: its worst moment.
  for (const [j, row] of white.entries()) {
    const most = Math.max(...row);
    if (most > 0.15)
      console.log(
        `look  ${rows[j]!.label || rows[j - 1]?.label}, ${rows[j]!.times[row.indexOf(most)]!.toFixed(2)}s: ${Math.round(most * 100)}% of the picture is nearly white, so nobody sees the robot, or what is in the effect. Fewer or smaller puffs, less alpha or glow, or a darker colour at the edge.`,
      );
  }
}
/** Each effect of a robot where it plays. A weapon is put on somebody first. */
async function scenes(page: Page, w: string) {
  const slot = f.kind === "module" && Object.keys(SLOTS).find((s) => SLOTS[s as SlotName].type === f.module.fits[0]),
    subject =
      f.kind === "module"
        ? { mech: wearer!, loadout: { slots: { [slot as string]: f.module.name } }, library: lib }
        : f.kind === "creature"
          ? { creature: f.creature, library: lib }
          : { mech: f.mech, loadout: f.loadout, library: lib },
    a = "creature" in subject ? assembled(f as typeof f & { kind: "creature" }, lib) : assemble(subject.mech, subject.loadout, lib),
    all = bundleOf(a),
    own = f.kind === "module" && f.module.effects?.map((c) => c.play),
    [asked = "", from] = w.replace(/^fx:?/, "").split("@"),
    side = from as Scene["side"],
    moves = clipsOf(a),
    // For a break: a piece at the side, and what everybody aims at.
    bits = [f.kind === "creature" ? a.chunks.map((c) => c.slot as string).filter((s) => s.endsWith(".R"))[0]! : "pauldron.R", "head"],
    list = all && !asked ? toShow(all).filter(({ cue }) => !own || own.some((n) => cue.play.startsWith(n))) : [];
  if (asked && asked !== "break" && !moves[asked])
    return fail(`${name} has no move "${asked}". He has ${Object.keys(moves).join(", ")}. Or fx:break: a piece comes off.`);
  if (side && !["back", "front", "rts", "wide", "far", "plain"].includes(side))
    return fail(
      `"@${side}": the sides are @front, @back, @rts (from above, on grass), @wide (from far), @far (from above, for a great move) and @plain (the same without the extras).`,
    );
  for (const n of new Set(all?.cues.map((c) => recipeOf(lib.effects!, c.play)[0]?.name ?? c.play))) {
    const { errors } = lib.effects![n] ? validateEffect(lib.effects![n]) : { errors: [] };
    if (errors.length) console.error(`effects/${n}.ts is not right yet, so the picture may lie:\n  ${errors.join("\n  ")}`);
  }
  if (!all || !(asked || list.length))
    return fail(
      `${name} has no effects. ${f.kind === "creature" ? `Give it one: effects: [{ play: "dust", on: ["${Object.keys(moves)[1]}"] }]` : 'Give a weapon one: effects: [{ play: "muzzle", on: "shot" }]'}. Those we have: ${names("effects").join(", ")}.`,
    );
  const after = [0.02, 0.07, 0.16, 0.35, 0.7],
    /** Until the last particle is gone, but no longer than half a second: the eye wants to see how it fades. */
    fades = (play: string) => Math.min(0.5, Math.max(...all.effects.find((e) => e.name === play)!.layers.map((l) => [l.life].flat().at(-1)!))),
    /** The first layer may wait. */
    waits = (play: string) =>
      Math.min(...all.effects.find((e) => e.name === play)!.layers.flatMap(({ spawn }) => (spawn.onDeathOf ? [] : (spawn.at ?? 0)))),
    /** What goes on and on, and winks now and then: five moments, each when the most of it is to be seen. */
    alive = (play: string, on: number, last: number) => {
      const p = new Player(1),
        run = p.play(
          all.effects.find((e) => e.name === play)!,
          { pos: [0, 0, 0], rot: [0, 0, 0, 1] },
          1,
        ),
        seen: number[] = [];
      for (let t = 0; t < last; t += 1 / 60) {
        p.step(1 / 60);
        if (t >= on) run.stop();
        seen.push(p.batches.reduce((n, b) => n + p.instances(b).data.subarray(0, p.instances(b).count * INSTANCE).filter((_, i) => i % INSTANCE === 7).reduce((a, v) => a + v, 0), 0)); // prettier-ignore
      }
      return after.map((_, i) => {
        const [from, to] = [i, i + 1].map((k) => Math.floor((seen.length * k) / 5)) as [number, number],
          usual = Math.floor(from + (to - from) * 0.7),
          best = seen.indexOf(Math.max(...seen.slice(from, to)), from);
        return ((seen[best]! > 1.5 * seen[usual]! ? best : usual) + 1) / 60;
      });
    },
    rows: Scene[] = list.map(({ cue: { play, on, clip, at: told = 0, until, from, slot } }) => {
      const at = told + waits(play);
      const blow =
        on === "hit" && Object.entries(moves).find(([, m]) => m.hit && (f.kind === "creature" ? m.strikes : m.strikes?.includes(slot as SlotName)));
      if (blow) return { side, label: `${play}: hit, ${blow[0]}`, clip: blow[0], hit: on, blow: { at: blow[1].hit!, slot: slot ?? blow[1].strikes![0]! }, times: after.map((t) => blow[1].hit! + at + t) }; // prettier-ignore
      return {
        side,
        label: `${play}: ${clip ?? on}${from || slot ? `, ${from ?? slot}` : ""}`,
        ...(clip && { clip }),
        from,
        ...(on === "hit" && { hit: on }),
        ...(on === "break" && { hit: on, blow: { at: 0, slot: slot ?? bits[0]! } }),
        times: until
          ? alive(play, until - told, until - told + fades(play)).map((t) => told + t)
          : on === "always"
            ? [0.2, 0.5, 0.8, 1.1, 1.4]
            : after.map((t) => at + t),
      };
    });
  if (asked === "break") {
    const last = Math.max(
      0.95,
      ...all.cues.flatMap(({ on, play }) => (on === "break" ? [all.effects.find((e) => e.name === play)!.duration + fades(play) - 0.1] : [])),
    );
    for (const slot of bits) rows.push({ label: `break: ${slot}`, hit: "break", blow: { at: 0, slot }, side, times: [0.02, 0.07, 0.14, last * 0.32, last * 0.58, last] }); // prettier-ignore
  } else if (asked) {
    // The whole move, with all that plays in it. A flash is short: the moment nearest to the start of an effect is that start.
    // A great move goes on when he is done: you see how the floor gets free.
    const ends = all.cues.map(({ clip, at = 0, play }) =>
        clip === asked ? at + Number(validateEffect(recipeOf(lib.effects!, play)[0]!).report?.seconds ?? 0) : 0,
      ),
      step = (moves[asked]!.group === "Skill" ? Math.max(moves[asked]!.time, ...ends) : moves[asked]!.time) / 12,
      times = Array.from({ length: 12 }, (_, i) => (i + 0.5) * step);
    for (const { clip, at = 0, play } of all.cues) {
      const starts = at + waits(play);
      if (clip === asked && starts) times[Math.min(11, Math.floor(starts / step))] = starts + 0.03;
    }
    for (const half of [times.slice(0, 6), times.slice(6)]) rows.push({ label: half[0] === times[0] ? asked : "", clip: asked, side, times: half }); // prettier-ignore
  }
  // Six rows in one picture: with more, it is made smaller for you, and small things are gone.
  for (let i = 0; i < rows.length; i += 6)
    await photograph(page, subject, rows.slice(i, i + 6), 420, `${ROOT}out/${id}/${w.replace(/[:@]/g, "-")}${i ? `-${i / 6 + 1}` : ""}${on ? `.on-${on}` : ""}.png`); // prettier-ignore
}
async function photographEffect(name: string) {
  const recipe = await load<Recipe>("effects", name),
    { errors, report } = validateEffect(recipe);
  if (!report) return fail(`${name}:\n  ${errors.join("\n  ")}`);
  const has = (as: string) => recipe.layers.some((l) => l.extra?.draw?.as === as),
    [shield, beam, mark] = [has("shield"), has("beam"), has("mark")],
    wall = rest.includes("wall"),
    body = !!on || shield || beam || mark || !!recipe.extra?.sweep || recipe.layers.some((l) => l.extra?.from || l.extra?.sim), // it needs somebody
    // He who plays it, or else the one that every game has.
    own = (list?: readonly { play: string }[]) => !!list?.some((c) => c.play === name),
    owner = values(lib.mechs).find((m) => own(m.effects) || Object.values(m.slots ?? {}).some((s) => own(lib.modules[s as string]?.effects))),
    who = on ?? (body ? (owner?.name ?? "rookie") : undefined),
    mech = who ? (lib.mechs[who] ?? fail(`on:${who}: there is no such mech.`)) : undefined,
    airy = recipe.layers.some((l) => l.extra?.sim?.air),
    long = report.loop ? (airy ? 6 : 1.6) : (report.seconds as number),
    // The start is short and holds most of it, so the moments lie closer together there.
    times = [...Array(8).keys()].map((i) => (report.loop ? 0.1 + (long * i) / 7 : Math.max(0.01, long * ((i + 0.4) / 8) ** 1.7))),
    half = body ? (airy && report.loop ? 1.9 : 1.45) : Math.max(0.35, (report.reach as number) * 0.62),
    rows = [times.slice(0, 4), times.slice(4)].map((times, i): Scene => ({
      label: i ? "" : name,
      times,
      alone: {
        recipe,
        half,
        body,
        wall,
        to,
        at:
          place ??
          (beam ? [0.2, 0.95, 0.7] : wall ? (mark ? [1.23, 0.7, 0.75] : [0.8, 0.3, 0.45]) : shield ? [0, 1, 0] : mark ? [0.8, 0.01, 0.6] : undefined),
      },
    })),
    { page, close } = await openPage("viewer/studio.ts");
  try {
    await photograph(page, { mech, library: lib }, rows, 420, `${ROOT}out/effects/${name}${on ? `.on-${on}` : ""}${wall ? ".wall" : ""}.png`);
  } finally {
    await close();
  }
}
