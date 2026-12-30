# Contributing

Thank you! New robots, weapons and fixes are welcome.

## Set up

```bash
bun install
```

```bash
bun run verify
```

If that is green, you are ready. `bun run help` lists all commands.

For pictures (`shot`, `docs`) you also need Playwright. For the gallery and the films, `ffmpeg` too.

```bash
bun add -d playwright && bunx playwright install chromium
```

Please do not commit that change to `package.json`.

## The loop

```text
   edit --> bun check --> bun run inspect <name> --> bun run shot <name> turn --> look --> edit
```

Before you open a pull request:

```bash
bun fmt && bun run verify
```

GitHub runs the same.

## A new design

- [ ] It is **your own idea**. No machine from a film, game or model kit, also not with other colours.
- [ ] It starts from a thing that is not a robot. Write it in `concept`.
- [ ] `bun run inspect <name>` is clean, or the pull request says why not.
- [ ] You looked at it from behind, and in `motion`.
- [ ] You ran `bun run docs`. It adds the design to the gallery.

## A change in the code

1. **Keep it simple.** No new option without a second user.
2. **One source of truth.** The AI and people read the same `docs/reference`. Do not write it twice.
3. **Never change `src/skeleton.ts` for one mech.** Every move and every exported file depends on it.
4. **An error message says what to do**, not only what is wrong.
5. **No false alarms.** If a check is not sure, it stays quiet.
6. **A comment says why**, in a few words. The code says what.

## Words

Simple English. Short sentences, common words. If a drawing is clearer, draw it with ASCII:

````text
   [box] --> [box]      inside a ```text block, not wider than 76 letters
````

## The website

```bash
bun run site
```

It opens http://localhost:3000 and reloads when you edit `docs/`. A new page must be added to `website/sidebars.ts`. The build fails on a broken link.
