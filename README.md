# Chibi mecha forge

**An AI agent writes TypeScript. You get a small robot that walks, fights, breaks apart and turns into a ship.**
It is a learning project about one question: what do you put around an AI model, so that it does good work by itself?

[![CI](https://github.com/tinnguyenhuuletrong/chibi-mecha-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/tinnguyenhuuletrong/chibi-mecha-forge/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-website-c2410c)](https://tinnguyenhuuletrong.github.io/chibi-mecha-forge/)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

<img src="docs/assets/one-skeleton.gif" alt="Nine different robots take turns in the same run, without missing a step" width="100%">

One run animation, nine robots. Nobody animated them one by one.

```text
   "a lighthouse that          +-----------+        +--------+
    turns into a boat"  -----> | THE MODEL | -----> | robot  |
                               +-----------+        +--------+
                                ^         |
                     "cuts 4u   |         |  TypeScript
                      into the  |         v
                      chest,   +-----------+
                      move it  | check     |  0.1 s   is the text right?
                      2u up"   | inspect   |  0.4 s   does the thing work?
                      + a      | shot      |  3 s     how does it look?
                      picture  +-----------+
```

## Quick start

You need [Bun](https://bun.sh) 1.4 or later. In a clone:

```bash
bun install
```

```bash
bun run dev
```

Open http://localhost:5173. Pick a robot, click its head to knock it off, swap its gun, turn it into a ship.

| I want to...               | Do this                                                                                                        |
| :------------------------- | :------------------------------------------------------------------------------------------------------------- |
| play first                 | the [live hangar](https://tinnguyenhuuletrong.github.io/chibi-mecha-forge/play/index.html), nothing to install |
| make a gun in 5 minutes    | the [quickstart](docs/getting-started/quickstart.md)                                                           |
| let an AI make a robot     | open the folder in Claude Code and ask. [What to type](docs/guides/make-with-ai.md)                            |
| use one in my game         | `bun run export kestrel`, then [this page](docs/guides/use-in-a-game.md)                                       |
| know how the harness works | [The harness](docs/how-it-works/harness.md)                                                                    |

## What it can do

**Everything breaks, everything swaps.** Ten armour regions, 13 slots, three sizes. Under the armour is a bare frame.

<img src="docs/assets/break-and-refit.gif" alt="A falcon robot loses all its armour, then comes back with the shoulders and legs of a castle" width="100%">

**Robots become ships.** Stow the gun, leap, fold part after part, lock. The way film animators do it.

<img src="docs/assets/transform.gif" alt="A lighthouse robot folds into a boat, a manta ray robot folds into a flying ship" width="100%">

**Big weapons take two hands.** You say where the second fist closes. The arms find their own way.

<img src="docs/assets/two-hands.gif" alt="An oar, a scythe, a rifle, a greatsword and a gatling gun, each held in two hands" width="100%">

## Commands

`bun run help` prints this list.

|                                              |                                                   |
| :------------------------------------------- | :------------------------------------------------ |
| `bun run dev`                                | The hangar. Reloads when you save                 |
| `bun run new mech <name>`                    | A plain block on every bone                       |
| `bun run new module <name> <slot> <S\|M\|L>` | A gun, blade, shield... of the right size         |
| `bun run new loadout <name> <mech>`          | A refit of a mech                                 |
| `bun check`                                  | Types: wrong bone, slot, key or colour            |
| `bun run inspect <name>`                     | The built thing: floats, clashes, too big, hidden |
| `bun run shot <name>`                        | One sheet to judge it by, in `out/<name>/`        |
| `bun run export <name>`                      | GLB for Unity, Godot, Unreal, Blender, three.js   |
| `bun run verify`                             | Everything. Run it before a commit                |

`shot` needs Playwright once: `bun add -d playwright && bunx playwright install chromium`.

## Documentation

The full docs are at **[tinnguyenhuuletrong.github.io/chibi-mecha-forge](https://tinnguyenhuuletrong.github.io/chibi-mecha-forge/)** (sources in [`docs/`](docs)). Simple English, many drawings.

|              |                                                                                                                                                                                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Get started  | [What is this](docs/intro.md) · [Quickstart](docs/getting-started/quickstart.md) · [The six words](docs/getting-started/concepts.md)                                                                                                                                             |
| Guides       | [Make it with an AI](docs/guides/make-with-ai.md) · [Make a mech](docs/guides/make-a-mech.md) · [Make a weapon](docs/guides/make-a-weapon.md) · [Mix parts](docs/guides/refit.md) · [Robot to ship](docs/guides/transform.md) · [Use it in a game](docs/guides/use-in-a-game.md) |
| How it works | [The harness](docs/how-it-works/harness.md) · [What the tests showed](docs/how-it-works/trials.md) · [The checker](docs/how-it-works/checker.md) · [Inside the code](docs/how-it-works/architecture.md) · [Limits](docs/how-it-works/limits.md)                                  |
| Reference    | [Blueprint](docs/reference/blueprint.md) · [Transformations](docs/reference/transform.md) · [The genre](docs/reference/genre.md) · [Gallery](docs/reference/gallery.md)                                                                                                          |

## Does the harness work?

We gave the same job to three AI models that had never seen the project, and read their logs.

| Model                             | Time    | Result                                       |
| --------------------------------- | ------- | -------------------------------------------- |
| Medium                            | 3.3 min | a jewel beetle, clean and rich               |
| Large                             | 5.8 min | a cello player, clean and rich               |
| Small                             | 3.5 min | clean, but plain                             |
| Small, after we fixed the harness | 4.8 min | clean, and a clear shape. Still the plainest |

One run each, so take it as a hint, not as proof. Most problems we found were in our harness, not in the models: [What the tests showed](docs/how-it-works/trials.md).

## The folders

```text
  mechs/  modules/  loadouts/    the designs. This is where you work
  src/                           skeleton, shapes, moves, builder, checker
  tools/                         one small file for each command
  viewer/                        the hangar
  docs/                          these docs. The AI reads docs/reference too
  website/                       the site made from docs/
  .claude/skills/chibi-mecha/    how an AI should work here
```

To change something: [CONTRIBUTING.md](CONTRIBUTING.md).

## Originals only

A fan's learning project, not for sale. All robots here are original designs, not models of machines from any film, game or kit. Please keep it like that.

The idea of making a character from numbers, picture by picture, comes from [anime-pilot](https://github.com/andrewtdiz/anime-pilot). The code here is new.

## License

Apache-2.0. See [LICENSE](LICENSE).
