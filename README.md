# Tiny mecha forge

[![CI](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-website-c2410c)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**You say "a lighthouse that turns into a boat". Your AI agent builds it: a small 3D robot, or a creature, that walks, fights and breaks apart. Ready for your game or your video.**

[<img src="https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/dinh-mui.gif" alt="A white goat with big curled horns carries a yellow mai tree in bloom on its back, in a blue and white pot, and a lit lantern. It laughs. It walks, then rams. Words: Chúc mừng năm mới, 2027" width="100%">](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#dinh-mui)

**Chúc mừng năm mới! 2027 is Đinh Mùi, the year of the goat.** Somebody asked it to carry the best mai tree of the market home. It laughs all the way to your door. [Play with it in your browser](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#dinh-mui), next to [Giao Thừa](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#giao-thua), our lion of the New Year.

```text
   YOU                      YOUR AI AGENT               YOU GET
   an idea, and     --->    with the tools      --->    a tiny mecha, already animated,
   an AI you pay for        in this repository          as a file for your game
   already
```

You do not need to know 3D modelling, and you do not write code. You need an AI subscription: Claude, ChatGPT, Gemini, Cursor...

## Start: tell your AI

**1.** Open your AI **agent** in an empty folder: Claude Code, Codex, Gemini CLI, Cursor... It must run commands and open pictures. A chat page alone is not enough.

**2.** Paste this. Change the last line to your idea:

```text
Clone https://github.com/tinnguyenhuuletrong/tiny-mecha-forge and go into the folder.
Read README.md and follow the part for AI agents. Install what it needs.
Then make me a new robot: a lighthouse that turns into a boat.
```

**3.** Wait 10 to 25 minutes, look at the picture, and talk: _"bigger lamp"_, _"I cannot see the eyes"_, _"give it a hammer"_.

Then ask for more. In a new chat, start with "Read README.md":

| You want             | Say                                                                  |
| :------------------- | :------------------------------------------------------------------- |
| to play with it      | "Start the hangar." Then open http://localhost:5173                  |
| an animal            | "Make a creature: a teapot that is a hedgehog."                      |
| a weapon             | "Make a big two-handed hammer for Kestrel."                          |
| a stronger version   | "Make a refit of Kestrel for a siege: heavy shoulders and a shield." |
| a file for your game | "Export it as GLB, with parts that can break off."                   |

More, and what to say when it goes wrong: [Make it with an AI](docs/guides/make-with-ai.md). We tested with Claude models only. If another one has a problem, [tell us](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/issues).

No agent yet? Play in the [live hangar](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html), nothing to install. Or drive one through the [effects arena](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/arena/index.html): lasers, explosions and smoke that know the walls.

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

## Who lives here

Press one to play with it. All of them, and their weapons: [the gallery](docs/reference/gallery.md).

|  [![Kestrel](docs/assets/gallery/kestrel.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#kestrel)   |       [![Lantern](docs/assets/gallery/lantern.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#lantern)       |     [![Tocsin](docs/assets/gallery/tocsin.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#tocsin)      |    [![Giao Thừa](docs/assets/gallery/giao-thua.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#giao-thua)    |
| :------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------: |
|                                                     **Kestrel**<br>a falcon                                                      |                                                  **Lantern**<br>a lighthouse, and a boat                                                  |                                                    **Tocsin**<br>a fire captain                                                     |                                                 **Giao Thừa**<br>the lion of the New Year                                                 |
| [![Emberlow](docs/assets/gallery/emberlow.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#emberlow) | [![Postmastiff](docs/assets/gallery/postmastiff.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#postmastiff) | [![Seamswift](docs/assets/gallery/seamswift.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#seamswift) | [![Portmanteau](docs/assets/gallery/portmanteau.jpg)](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#portmanteau) |
|                                              **Emberlow**<br>a stove that is an ox                                               |                                             **Postmastiff**<br>a mailbox that is a guard dog                                              |                                              **Seamswift**<br>shears that are a swift                                               |                                                 **Portmanteau**<br>a suitcase that bites                                                  |

## What it can do

**It moves at once.** One run animation, nine robots. Nobody animated them one by one. [The moves](docs/guides/moves.md)

<img src="https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/one-skeleton.gif" alt="Nine different robots take turns in the same run, without missing a step" width="100%">

**It breaks, and it can be armed again.** Armour in ten pieces. Slots for weapons, shields, packs and drones, in three sizes. Under the armour is a bare frame. [Refits](docs/guides/refit.md)

<img src="https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/break-and-refit.gif" alt="A falcon robot loses all its armour, then comes back with the shoulders and legs of a castle" width="100%">

**Robots become ships and tanks.** Hide the weapon, leap, fold part after part, and the cannon and the tracks come out. [How to fold](docs/guides/transform.md)

<img src="https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/transform.gif" alt="A lighthouse robot folds into a boat, a tortoise robot folds into a tank" width="100%">

**Creatures have bodies of their own:** a beast, a bird and a monster, each with its own bones and attacks. [Make a creature](docs/guides/make-a-creature.md)

**Creatures become any thing.** Your agent draws the thing in a few plain blocks and says where each joint goes. The forge holds the folded creature against the drawing from five sides, and says what sticks out. [How it works](docs/guides/make-a-creature.md#make-it-turn-into-a-thing)

<img src="https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/suitcase.gif" alt="A monster made of old luggage falls on its back, its tail cases slide into each other, and one big suitcase lies on the floor. Then it jumps up again" width="100%">

**It goes into your game.** GLB files for Unity, Godot, Unreal, Blender and three.js: one light mesh, or parts that break off, each in three levels of detail. [Use it in a game](docs/guides/use-in-a-game.md)

> The forge checks each design as its author made it. In the hangar you can also mix the armour and weapons of all robots. That is for fun, and nobody tested your mix.

## The first wish from outside

A friend makes a strategy game and wrote us five sentences about a farm robot. Three agents made him in 40 minutes: a tractor by day, a giant with a glowing plow at night, and a crop duster.

[<img src="docs/assets/iron-plow/film.jpg" alt="Iron Plow as a green tractor, as a robot that shoots fire, and as an airplane. Click for the film" width="100%">](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/docs/how-it-works/trials#the-first-wish-from-outside)

[Play with him, and take him for your game](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#iron-plow): open **Export** and press a button. You get a zip with the models and his effects. [How to use it](docs/guides/use-in-a-game.md)

## How it works

An AI that writes 3D code works blind. Here it gets a small language, a body that already moves, a ruler and eyes:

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

[<img src="docs/assets/journey/rounds.jpg" alt="The same fire captain robot three times, better each time. Click for the film" width="100%">](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/docs/how-it-works/journey)

One photo, one model, two agents: one had these tools, the other an empty folder and a long prompt. Both made a robot.

|                | With the harness |    Without |
| -------------- | ---------------: | ---------: |
| Time           |       21 minutes | 65 minutes |
| Tokens written |           50,000 |    231,000 |
| Game file      |           0.9 MB |     8.7 MB |

[The film and a fair look at both](docs/how-it-works/journey.md). This is also a learning project about one question: what do you put around an AI model, so that it does good work by itself? Agents that never saw the project try it, we read their logs, and we fix the tools. [What the tests showed](docs/how-it-works/trials.md).

## Read more

The docs are a [website](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/docs). Simple English, many drawings.

| You want to                        | Read                                                                                                          |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| do it by hand once                 | [The quickstart](docs/getting-started/quickstart.md)                                                          |
| know why it works                  | [The harness](docs/how-it-works/harness.md), and [all it checks](docs/how-it-works/loop.md)                   |
| give a robot fire and smoke        | [Make an effect](docs/guides/make-an-effect.md), and [play it in any engine](docs/reference/effect-engine.md) |
| find a command                     | [The tools](docs/how-it-works/tools.md)                                                                       |
| see what comes next                | [The roadmap](docs/next.md)                                                                                   |
| help us, yourself or by your agent | [CONTRIBUTING.md](CONTRIBUTING.md): our principles, and a map of the code                                     |

## Originals only

A fan's learning project, not for sale. All robots here are original designs, not models of machines from any film, game or kit. Please keep it like that.

The idea of making a character from numbers, picture by picture, comes from [anime-pilot](https://github.com/andrewtdiz/anime-pilot). The code here is new.

## Who made this

**[Claude Code](https://claude.com/claude-code) did most of the work:** the code, the robots, the tests and these docs. Agents that never saw the project tested it, round after round. [Tin Nguyen](https://github.com/tinnguyenhuuletrong) had the idea, set the direction, and looked at the robots and said what was wrong.

## License

MIT. See [LICENSE](LICENSE).
