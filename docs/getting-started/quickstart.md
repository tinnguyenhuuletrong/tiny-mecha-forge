---
title: Quickstart by hand
description: See it, break it, and make a gun yourself in a few minutes.
---

This page is for people who want to do it **by hand** once. To let an AI do the work, go to [Make it with an AI](../guides/make-with-ai.md).

You need [Bun](https://bun.sh) 1.4 or later. That is all. Bun runs the code, checks the types, formats and tests.

```text
  1. see it  -->  2. break it  -->  3. make a gun  -->  4. take a picture  -->  5. use it
```

## 1. See it

In the project folder:

```bash
bun install
```

```bash
bun run dev
```

Open [http://localhost:5173](http://localhost:5173). This is the **hangar**. Leave it running: it reloads each time you save a file.

## 2. Break it

- Pick a mech.
- Click its head. It falls off, and you see the dark frame under it.
- Change the gun. Change the legs for the legs of another mech.
- Pick **Lantern** or **Mantle** and play the move that turns it into a ship.

## 3. Make a gun

In a second terminal:

```bash
bun run new module pea-shooter gun M
```

You get `modules/pea-shooter.ts`: a grey block, the right size, with a handle in the right place. Open it and change the block. For example, replace the `body` line with these two:

```ts
{ name: "body", shape: "box", color: "body", size: [6, 8, 18], pos: [0, 5, 0] },
{ name: "barrel", shape: "cyl", color: "trim", r: 2, h: 26, axis: "z", pos: [0, 5, 20] },
```

`size` is width, height, depth. `pos` is left, up, forward. The barrel now ends at z = 33. A gun may go to z = 38; longer than that and it cuts the floor.

## 4. Check it, then look at it

```bash
bun check
```

```bash
bun run inspect pea-shooter
```

The first reads your text. The second builds the gun and measures it. If something is wrong, it says **what to do**, for example "move it toward +y".

Now give it to a mech: in the hangar, pick Kestrel and choose **Pea shooter** for the right hand.

For pictures without the hangar:

```bash
bun run shot pea-shooter turn
```

:::note[Pictures need a browser]
`shot` uses Playwright. Once: `bun add -d playwright && bunx playwright install chromium`. The hangar and all checks work without it.
:::

## 5. Use it

```bash
bun run export kestrel
```

You get `out/kestrel/kestrel.glb`: the robot, its skeleton and all its moves in one file. [Use it in a game](../guides/use-in-a-game.md) says how.

## Forgot a command?

```bash
bun run help
```

## Next

- [The six words](concepts.md)
- [Make it with an AI](../guides/make-with-ai.md): the easy way, and the reason for all this.
