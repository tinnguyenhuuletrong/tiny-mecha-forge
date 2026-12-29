# Chibi mecha forge

A modelling harness that lets an LLM design super-deformed mecha. A mech is **one JSON file of armour plates**. The skeleton, inner frame and eleven animations are shared, so a new mech walks, boosts, guards and fights the moment it builds.

![Kestrel, Rampart and Fathom](docs/lineup.png)

A fan's learning project, not for sale. The mechs are original designs, not models of existing franchise machines.

## Start

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. Pick a mech, play a clip, edit its blueprint in the page. Saving a file in `mechs/` reloads it.

## Make a mech with Claude Code

Open this folder in Claude Code and ask, for example:

> Make a new mech: a grumpy steam locomotive that fights with a giant spanner.

The skill in `.claude/skills/chibi-mecha/` teaches it the format and the loop: draft, check, photograph, look, fix. With another LLM, give it `SKILL.md` and `references/blueprint.md` and paste the JSON it writes into the viewer.

## Commands

| | |
|---|---|
| `npm run new -- <name>` | Start a blueprint with a plain block on every bone |
| `npm run check -- <name>` | Explain what is wrong: typos, floating parts, proportions, colour balance, plates that cut into each other in motion |
| `npm run shot -- <name> turn motion` | Pictures without a window, in `out/<name>/`. Also `clay`, `silhouette`, `head`, `strip:<clip>` |
| `npm run export -- <name>` | `out/<name>/<name>.glb` for Unity, Godot, Unreal, Blender or three.js |
| `npm run export -- --clips` | `out/clips.glb`: just the skeleton and the clips |
| `npm run build` | The viewer as one file, `dist/index.html` |
| `npm test` | Shared skeleton, planted feet, closed loops, GLB round trip |

`shot` needs Playwright: `npm i -D playwright && npx playwright install chromium`.

## How it works

| | |
|---|---|
| `src/skeleton.js` | The 28 bones and the mounts for weapons. The contract; never edited for one mech |
| `src/frame.json` | The inner frame every mech wears its armour on |
| `src/shapes.js` | Eight shapes: box, loft, plate, cyl, lathe, ball, ring, tube |
| `src/build.js` | Blueprint to one skinned mesh. Each plate follows exactly one bone, so there are no weights to paint |
| `src/clips.js` | The animations, as poses in plain terms. Feet are solved onto the floor; skirts and shoulders follow by themselves |
| `src/validate.js` | The checker |
| `mechs/` | The blueprints |

The idea of building a character from numbers in a render-and-compare loop comes from [anime-pilot](https://github.com/andrewtdiz/anime-pilot). The code here is new.
