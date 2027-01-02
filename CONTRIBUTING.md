# Contributing

For people **and** for AI agents. Most of this project is written by agents, so both follow the same rules.

```text
   YOU: an idea, or a fault you saw
        |
        v
   YOUR AI AGENT: reads this page, changes the code, runs the checks
        |
        v
   YOU: look at the result  -->  pull request  -->  GitHub runs the same checks
```

Paste this into your agent, with your idea at the end:

```text
Clone https://github.com/tinnguyenhuuletrong/tiny-mecha-forge and go into the folder.
Read CONTRIBUTING.md and follow it. Run `bun install` and `bun run setup`.
Then: make the wheels of a tank turn when it drives.
```

You want to **make a robot**, not change the code? Go to [Make it with an AI](docs/guides/make-with-ai.md).

## Principles

### 1. We promise the set. Everything else is play

A design with the gear its author gave it must be **super good**. That is what the harness is for. A mix of parts from different robots is fun, and nobody tests it: the hangar says so.

```text
   the set   mechs/, creatures/, loadouts/   checked: every move, every clash
   a mix     the "Crazy mix" tab             not checked: you are the tester
```

- No rule that stops a good shape only because a mix with it could look bad.
- No test that tries parts of one robot on another. There are more mixes than anybody can count.

### 2. The code explains itself

Good names, small functions, one job for each file. A comment says **why**, in a few words. The code says what.

### 3. Simple and straight. Never over-engineer

```text
   needed today?  -- no -->  do not write it (YAGNI)
        |
       yes
        |
   the smallest thing that works  -->  done
```

- No option without a second user. No layer "for later". Delete what nobody uses.
- **Composition over inheritance.** Plain data and small functions that you put together. There is no class tree here, and we want no first one.

```text
   not this                      this

   Robot                         a mech   = armour + modules + a palette
     '-- FlyingRobot             a refit  = a mech + other parts
           '-- FlyingGunRobot    a creature = a body + armour + a palette
```

### 4. Docs in simple English, with ASCII drawings

Short sentences, common words. This goes for errors and commits too. If a drawing is clearer, draw it:

````text
   [box] --> [box]      inside a ```text block, not wider than 76 letters
````

### 5. Docs come from the source when possible, so they are never old

```text
   mechs/ creatures/ bodies/ --+                    tables between two marks
                               +--> bun run docs --> values in a sentence
   src/*.ts, tools/help.ts   --+                    or in a drawing

   it also checks: every `name`, command, path, link and TypeScript example
   in a page must be right        `bun run verify` fails if a page is old
```

- Do not edit a generated part. Change the source, then run `bun run docs`.
- A number from the code in a sentence or a drawing? Add one line to `PINS` in `tools/facts.ts`. Then the page follows the code.
- A time is not a fact: it is another on every machine. Write "at once", "seconds", "minutes".
- What cannot be generated is written **once**. Other pages link to it. `docs/reference` is read by people and by agents: there is no second copy.

### 6. The harness is the product

- **A message says what to do:** which part, how far, which way. Try the advice in code before you print it. Then `bun run advice` follows it on broken robots and counts how often it was true.
- **No false alarms.** An agent tries to satisfy every line you print. If a check is not sure, it stays quiet. Do not print a number that you do not want as a goal.
- **Never change `src/skeleton.ts` for one mech.** Every move and every exported file depends on it.

### 7. Original designs only

Nothing from an existing film, game or model kit: no names, no look-alikes, also not in other colours. No photos of kits in the repository.

## Find your way

| You want to know              | Read                                                        |
| ----------------------------- | ----------------------------------------------------------- |
| which file does what          | [Inside the code](docs/how-it-works/architecture.md)        |
| why the harness is like this  | [The harness](docs/how-it-works/harness.md)                 |
| what it gives, limits, checks | [The loop](docs/how-it-works/loop.md)                       |
| how an agent works with it    | [One robot, minute by minute](docs/how-it-works/journey.md) |
| what went wrong before        | [What the tests showed](docs/how-it-works/trials.md)        |
| every command                 | [The tools](docs/how-it-works/tools.md)                     |
| the moves, and their facts    | [The moves](docs/guides/moves.md)                           |
| bones, units, shapes, slots   | [The blueprint](docs/reference/blueprint.md)                |
| what we do next               | [The roadmap](docs/next.md)                                 |

## Work on it

Set up as in the [README](README.md#set-up). Then `bun run help` lists all commands. Only the films need more: `ffmpeg`.

Before you commit (GitHub runs the same):

```bash
bun fmt && bun run verify
```

It checks what your change can break, and says what that is. So a new robot takes the same time with twenty others in the gallery, or with a thousand:

```text
   you add a design         -->  only that design
   you change a design      -->  that one, all that wear it, and the tests
   you change src/          -->  the 24 core designs, and the tests
   every night, on GitHub   -->  all of them, the refits too
```

The core designs are the list `CORE` in `tools/touched.ts`: robots, and one creature for each body. A new design is not in it by itself: the owner adds one that every change of the code should wait for. All of them, now: `bun run verify:all`.

**The tests cannot see.** After a change in `src/clips.ts`, `src/build.ts` or `src/stage.ts`, look at the picture too:

```bash
bun run shot kestrel turn motion
```

A bug fix comes with a test that fails without the fix. Test the tools with **bad** designs, not only with finished ones.

All tests take minutes. One alone takes seconds:

```bash
bun test tools/forge.test.ts -t "mistakes are explained"
```

## Change a film or a GIF

The films and GIFs of the docs are not in git, so a clone stays small. They live in a GitHub Release, and `docs/films.json` says which version belongs to a commit. Pictures (`.jpg`) stay in git.

1. Make it: `bun run film <name>`, or put your own file into `docs/assets/`.
2. Send it: `bun run films put`. This needs `gh`, logged in, and the right to write to this repository. You do not have that? Drop the file into the text of your pull request, and a maintainer sends it.
3. Commit `docs/films.json` with the page.

In a page, a film is a path and a GIF is a full address, because the README on GitHub shows it too:

```html
<video src="../../<name>.mp4" poster="../../<name>.jpg" width="100%" controls muted playsinline></video>
<img src="https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/<name>.gif" alt="What happens in it" width="100%" />
```

- **Did you change an old film? Do not forget step 2.** Git does not see the film, so nothing turns red, and the website keeps the old one. `bun run films` tells you which films are new on your computer.
- A new GIF shows in the README only after the merge, when the website is out.
- You want to see the films on your computer? `bun run films` gets them. The website does it by itself, here and on GitHub.

## Five common jobs

| Job                      | Write it in                                                                                                       | See it                              | Prove it                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------- |
| a new check              | a small function in `CHECKS` in `src/checks.ts`, for robots and creatures. Only robots have it? `src/validate.ts` | `bun run inspect <name>`            | a bad design in `tools/forge.test.ts`         |
| a new way out of a clash | a function that tries, and its name in `ROBOT` or `BODY` in `src/clash-ways.ts`                                   | `bun run inspect <name>`            | `bun run advice`: followed, is it true?       |
| a new move               | one entry in `CLIPS` in `src/clips.ts`: a group, a sentence, a time, a few poses                                  | `bun run shot kestrel strip:<move>` | `bun test tools/moves.test.ts`                |
| a new body               | a file in `bodies/`, see [A new body](docs/guides/make-a-creature.md#a-new-body)                                  | `bun run shot <creature> motion`    | `bun test tools/body.test.ts`                 |
| a new physics effect     | a function that takes a move and gives a move, like `swinging()` in `src/loose.ts`, and its line in `LAYERS`      | `bun run shot kestrel strip:run`    | a test file of its own: `tools/loose.test.ts` |

`LAYERS` in `src/moves.ts` is the one list of what physics adds to a drawn move, one after the other:

```text
   drawn move --> arms and feet --> [layer] --> [layer] --> what you see
```

After a new move or limit, `bun run docs` writes it into the tables.

## Checklists

A new design:

- [ ] It is your own idea and starts from a thing that is not a robot. Write it in `concept`.
- [ ] `bun run inspect <name>` is clean, or the pull request says why not.
- [ ] You looked at it from behind, and in `motion`.
- [ ] You ran `bun run docs`.

A change in the code:

- [ ] It is the smallest change that works.
- [ ] `bun run verify` says `Every design is clean` and then `Nothing is broken.`
- [ ] The docs say the same as the code.
- [ ] The pull request says **what you saw** before, and what is better now.

## The website

```bash
bun run site
```

It opens http://localhost:3000 and reloads when you edit `docs/`. A new page must be added to `website/sidebars.ts`. The build fails on a broken link.
