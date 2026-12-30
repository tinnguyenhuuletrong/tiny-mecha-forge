# Tiny mecha forge

A harness for AI agents: TypeScript in, animated chibi robots out. Bun runs everything.

## Which job do you have?

| The person wants                                                                       | Do this                                                                                                                |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| a robot, a weapon, an upgrade, a robot that becomes a ship, a file for a game or video | Set up (below), then read [skills/chibi-mecha/SKILL.md](skills/chibi-mecha/SKILL.md) and follow it                     |
| to look at the robots and play with them                                               | `bun install`, then `bun run dev`. Leave it running, and give them http://localhost:5173                               |
| a change in the harness itself: a check, a shape, a tool, the docs                     | Set up, then read [CONTRIBUTING.md](CONTRIBUTING.md) and follow it. What comes next is in [docs/next.md](docs/next.md) |

## Set up, once

You need [Bun](https://bun.sh) 1.4 or later.

```bash
bun install
```

```bash
bun run setup
```

`setup` makes the pictures work. You **must** be able to open a PNG file and look at it. If you cannot, tell the person before you design anything: the checks can say that a robot is correct, not that it is good.
