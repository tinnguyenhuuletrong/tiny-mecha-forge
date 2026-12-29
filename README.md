# Chibi mecha forge

A harness that lets an LLM agent design super-deformed mecha in TypeScript. The skeleton, inner frame and animations are shared, so a new mech walks, fights and falls apart the moment it builds. Every piece breaks off, swaps between mechs, or plugs into a hardpoint, and a mech can fold into a ship.

![Six mechs on one skeleton](docs/lineup.png)

A fan's learning project about building agent harnesses, not for sale. The mechs are original designs, not models of existing franchise machines.

## Start

Needs [Bun](https://bun.sh) 1.4 or later.

```bash
bun install
```

```bash
bun run dev
```

Open http://localhost:5173. Pick a mech, change its parts, click one to knock it off, play a clip. Saving any file reloads the page.

## Make something with Claude Code

Open this folder in Claude Code and ask, for example:

> Make a scythe for Rampart that belongs in a castle.

> Make a new mech: a lighthouse that turns into a boat.

The skill in `.claude/skills/chibi-mecha/` teaches it the format, the rules and the loop: draft, type-check, inspect, photograph, look, fix. For another LLM, give it `SKILL.md` and the files in `references/`.

## Commands

|                                              |                                                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `bun run new mech <name>`                    | A plain block on every bone                                                                    |
| `bun run new module <name> <slot> <S\|M\|L>` | A block that fills the slot's room, plug in place                                              |
| `bun run new loadout <name> <mech>`          | A refit of a mech                                                                              |
| `bun check`                                  | Types: wrong bone, slot, shape key or colour                                                   |
| `bun run inspect [name]`                     | The built thing: floating parts, proportions, sizes, clashes in motion, broken transformations |
| `bun run shot <name> turn motion mode`       | Pictures without a window, in `out/<name>/`                                                    |
| `bun run export [name]`                      | GLB for Unity, Godot, Unreal, Blender or three.js. `--clips [weapon]` for the clips alone      |
| `bun run build`                              | The viewer as one file, `dist/index.html`                                                      |
| `bun fmt`                                    | Format                                                                                         |
| `bun run verify`                             | Types, format, tests and every inspection                                                      |

Bun has no linter of its own, so the strict compiler flags in `tsconfig.json` (unused code, missing returns, fall-through) do that job. `shot` needs Playwright: `bun add -d playwright && bunx playwright install chromium`.

## How it works

|                                   |                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/types.ts`, `src/forge.ts`    | The language the LLM writes: types and a few helpers                                                          |
| `src/skeleton.ts`                 | The 34 bones. The contract; never edited for one mech                                                         |
| `src/slots.ts`                    | Breakable regions, hardpoints, and the room each size allows                                                  |
| `src/shapes.ts`                   | Eight shapes                                                                                                  |
| `src/build.ts`                    | Data to skinned pieces on one skeleton. Each solid follows exactly one bone, so there are no weights to paint |
| `src/both.ts`                     | Two hands on one weapon: arms solved onto it, shoulders that pull out                                         |
| `src/clips.ts`                    | The shared animations as poses in plain terms; feet are solved onto the floor                                 |
| `src/modes.ts`                    | Transformations: stow, leap, fold, lock                                                                       |
| `src/validate.ts`                 | The checker                                                                                                   |
| `mechs/`, `modules/`, `loadouts/` | The designs                                                                                                   |

## What the harness taught us

- **Give the model a language it knows.** TypeScript catches a mistyped bone or colour in 0.1 s, before anything is built.
- **Say what to do, not only what is wrong.** "cuts 4u into the pauldron; move it toward +y" gets fixed in one round.
- **A false alarm costs more than a miss.** The clash test once filled in hollow shapes, and no edit could satisfy it. An agent keeps trying.
- **Measure what can be measured, photograph the rest.** Floating bolts are the checker's job, an ugly face is the model's.
- **Take away choices that have one right answer.** Modules seat themselves on the armour, weapons dock themselves for a transformation.

The idea of building a character from numbers in a render-and-compare loop comes from [anime-pilot](https://github.com/andrewtdiz/anime-pilot). The code here is new.
