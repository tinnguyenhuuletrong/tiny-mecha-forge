# Chibi mecha forge

A harness for AI agents: TypeScript in, animated chibi robots out. Bun runs everything.

To design a mech, weapon, refit or transformation, use the skill `.claude/skills/chibi-mecha/SKILL.md`.
The rest of this file is for work on the harness itself.

## Rules

1. **Simple.** The smallest thing that works. No option without a second user.
2. **One source of truth.** `docs/reference` is read by people and by the skill. `docs/reference/gallery.md` is written by `bun run docs`.
3. **Never change `src/skeleton.ts` for one mech.** All clips and exported files depend on it.
4. **Messages say what to do:** which part, how far, which way.
5. **No false alarms.** An agent will try to satisfy every line you print. Do not print a number that you do not want as a goal.
6. **Original designs only.** Nothing from an existing franchise, no names, no look-alikes, no photos of kits in the repository.
7. **Simple English** in code, docs, errors and commits. Prefer an ASCII drawing to a long text.

## Commands

`bun run help` lists all. Before a commit: `bun fmt && bun run verify` (about 2 minutes).
After a change in `src/clips.ts`, `src/build.ts` or `src/stage.ts`, look at `bun run shot kestrel turn motion` too: the tests cannot see.

## Conventions

- `printWidth` is 150 (`bunfig.toml`). The compiler flags in `tsconfig.json` do the linter's job.
- Units, axes and bones: `docs/reference/blueprint.md`.
- A new docs page goes into `website/sidebars.ts`.
