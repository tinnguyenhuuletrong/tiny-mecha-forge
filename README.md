# Tiny mecha forge

[![CI](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-website-c2410c)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**You say "a lighthouse that turns into a boat". Your AI agent builds it: a small 3D robot that walks, fights, breaks apart and turns into a ship.**

```text
   YOU                      YOUR AI AGENT               YOU GET
   an idea, and     --->    with the tools      --->    a tiny mecha, already animated,
   an AI you pay for        in this repository          for your game or your video
   already
```

**For whom?** You have an AI subscription (Claude, ChatGPT, Gemini, Cursor...) and want a small robot for a game, a video or just for fun. You do not need to know 3D modelling, and you do not write code.

It is also a learning project about one question: what do you put around an AI model, so that it does good work by itself?

<img src="docs/assets/one-skeleton.gif" alt="Nine different robots take turns in the same run, without missing a step" width="100%">

One run animation, nine robots. Nobody animated them one by one.

## Start: tell your AI

**1.** Open your AI **agent** in an empty folder: Claude Code, Codex, Gemini CLI, Cursor... It must run commands and open pictures. A chat page alone is not enough.

**2.** Paste this. Change the last line to your idea:

```text
Clone https://github.com/tinnguyenhuuletrong/tiny-mecha-forge and go into the folder.
Read README.md and follow the part for AI agents. Install what it needs.
Then make me a new robot: a lighthouse that turns into a boat.
```

**3.** Wait 10 to 25 minutes, look at the picture, and talk: _"bigger lamp"_, _"I cannot see the eyes"_, _"give it a hammer"_.

```text
   YOU: an idea  -->  AI: writes, checks, looks, fixes  -->  YOU: look, say what is wrong
                             ^                                             |
                             +---------------------------------------------+
```

Then ask for more. In a new chat, start with "Read README.md":

| You want             | Say                                                 |
| :------------------- | :-------------------------------------------------- |
| to play with it      | "Start the hangar." Then open http://localhost:5173 |
| a weapon             | "Make a big two-handed hammer for Kestrel."         |
| a mix                | "Give Kestrel the shoulders and legs of Rampart."   |
| a file for your game | "Export it as GLB, with parts that can break off."  |

More: [Make it with an AI](docs/guides/make-with-ai.md), with what to say when it goes wrong. No agent yet? Play in the [live hangar](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html), nothing to install.

We tested with Claude models only. The guide for the agent is plain text and should work with others. If it does not, [tell us](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/issues).

## For AI agents

You are the agent? This is your part. The person wants:

| Job                                                                                                            | Do this                                                                                 |
| :------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| a robot, an animal or a monster, a weapon, an upgrade, a robot that becomes a ship, a file for a game or video | [Set up](#set-up), then read [the skill](skills/chibi-mecha/SKILL.md) and follow it     |
| to look at the robots and play with them                                                                       | `bun install`, then `bun run dev`. Leave it running and give them http://localhost:5173 |
| a change in this project itself: a check, a shape, a tool, the docs                                            | [Set up](#set-up), then read [CONTRIBUTING.md](CONTRIBUTING.md) and follow it           |

### Set up

Once. You need [Bun](https://bun.sh) 1.4 or later.

```bash
bun install
```

```bash
bun run setup
```

`setup` makes the pictures work. You **must** be able to open a PNG file and look at it. If you cannot, tell the person before you design anything: the checks can say that a robot is correct, not that it is good.

## What it can do

**Everything breaks, everything swaps.** Armour in ten pieces. Slots for weapons, shields, packs and drones, in three sizes. Under the armour is a bare frame.

<img src="docs/assets/break-and-refit.gif" alt="A falcon robot loses all its armour, then comes back with the shoulders and legs of a castle" width="100%">

**Robots become ships and tanks.** Hide the weapon, leap, fold part after part, and the cannon and the tracks come out. The way film animators do it. Cannon, wheels and wings have slots of their own, so you can swap them too.

<img src="docs/assets/transform.gif" alt="A lighthouse robot folds into a boat, a tortoise robot folds into a tank" width="100%">

**Big weapons take two hands.** You say where the second fist closes. The arms find their own way.

<img src="docs/assets/two-hands.gif" alt="An oar, a scythe, a rifle, a greatsword and a gatling gun, each held in two hands" width="100%">

**Not only robots.** A stove that is an ox, shears that are a swift, a suitcase that bites. [Creatures](docs/guides/make-a-creature.md) have bodies of their own, and you break and export them in the same way.

| ![Emberlow](docs/assets/gallery/emberlow.jpg) | ![Seamswift](docs/assets/gallery/seamswift.jpg) | ![Portmanteau](docs/assets/gallery/portmanteau.jpg) |
| :-------------------------------------------: | :---------------------------------------------: | :-------------------------------------------------: |
|                    a beast                    |                     a bird                      |                      a monster                      |

## How it works

```text
   "a lighthouse that          +-----------+        +--------+
    turns into a boat"  -----> | YOUR  AI  | -----> | robot  |
                               +-----------+        +--------+
                                ^         |
                     "cuts 4u   |         |  TypeScript
                      into the  |         v
                      chest,   +-----------+
                      move it  | check     |  is the text right?
                      2u up"   | inspect   |  does the thing work?
                      + a      | shot      |  how does it look?
                      picture  +-----------+
```

A real agent at work. It got a photo, one sentence and a short brief:

[<img src="docs/assets/journey/rounds.jpg" alt="The same fire captain robot three times, better each time. Click for the film" width="100%">](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/docs/how-it-works/journey)

```text
   minute 4                      minute 7                      minute 15
   3 shapes have holes           6 warnings, most from         clean, and it looked
                                 parts that cut each other     at 28 pictures
```

The same photo, the same model, an empty folder and a long prompt? It works too, and costs more:

|                | With the harness |    Without |
| -------------- | ---------------: | ---------: |
| Time           |       21 minutes | 65 minutes |
| Tokens written |           50,000 |    231,000 |
| Game file      |           0.9 MB |     8.7 MB |

**[Watch the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/docs/how-it-works/journey)** (78 seconds). In words, with a fair look at both robots: [one robot, minute by minute](docs/how-it-works/journey.md).

We give jobs to AI agents that never saw the project, read their logs, and fix the harness. Then again, with new agents.

```text
   agents build --> read the logs --> fix the HARNESS --> new agents, same jobs --> ...
```

One agent needs 10 to 15 minutes for a robot with free shapes, a gun and a shield, or for a robot that becomes a ship.

Most problems we found were in our harness, not in the models. The best lesson: **try an advice before you print it.** All rounds: [What the tests showed](docs/how-it-works/trials.md).

## Read more

The docs are a [website](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/docs). Simple English, many drawings.

- [The quickstart](docs/getting-started/quickstart.md): do it by hand once, to see what your agent does
- [The loop](docs/how-it-works/loop.md): all that the harness gives, limits, checks and answers
- [The harness](docs/how-it-works/harness.md): why it is like this
- [The tools](docs/how-it-works/tools.md): every command, and what it says
- [The moves](docs/guides/moves.md): every animation, which robot gets which, and what a game AI is told
- [Make an effect](docs/guides/make-an-effect.md): fire, smoke and streaks for a robot, and [how to play them in any engine](docs/reference/effect-engine.md)
- [Use it in a game or a video](docs/guides/use-in-a-game.md): Unity, Godot, Unreal, three.js, Blender
- [What comes next](docs/next.md): the roadmap. First: own moves for each robot
- [CONTRIBUTING.md](CONTRIBUTING.md): help us, yourself or with your agent. Our principles, and a map of the code

## Originals only

A fan's learning project, not for sale. All robots here are original designs, not models of machines from any film, game or kit. Please keep it like that.

The idea of making a character from numbers, picture by picture, comes from [anime-pilot](https://github.com/andrewtdiz/anime-pilot). The code here is new.

## Who made this

**[Claude Code](https://claude.com/claude-code) did most of the work:** the code, the robots, the tests and these docs. Agents that never saw the project tested it, round after round. [Tin Nguyen](https://github.com/tinnguyenhuuletrong) had the idea, set the direction, and looked at the robots and said what was wrong.

## License

MIT. See [LICENSE](LICENSE).
