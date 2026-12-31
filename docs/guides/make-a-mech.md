---
title: Make a mech
description: Six passes, from a black shape to a finished robot.
---

```bash
bun run new mech teapot
```

You get `mechs/teapot.ts` with a plain block on every bone. It already walks. Now make it yours.

## A part

```ts
{ name: "cap", bone: "head", shape: "box", size: [32, 28, 30], pos: [0, 15, 0], color: "main" }
```

"A box, on the head, 32 wide, 28 high, 30 deep, 15u above the neck joint."

There are eight shapes:

```text
  box       loft       plate      cyl       lathe     ball     ring     tube
  +---+     /---\      /\         |===|     )   (     .--.     (  )     ~~~~~
  |   |    /     \    /  \        |===|      ) (      (  )      ()      ~~~~~
  +---+    \-----/    \__/        |===|     (   )     '--'     (  )
  armour    helmet    skirt, fin   barrel   nozzle     eye     rim      hose
            chest     blade
```

And one free one, for everything they cannot say:

```text
  free      your own mesh, in any shape and any colours, from code or from a .glb file

     ___/|        { name: "horn", bone: "head", shape: "free", color: "main",
    /    |          mesh: free(skin(sections)) }
   (_____|
```

Use the eight for most parts: they are quick. Use `free` for the two or three forms that people should remember. See [Free shapes](../reference/blueprint.md#free-shapes-anything-you-can-make).

All keys are in the [Blueprint](../reference/blueprint.md).

## Work from big to small

Do one pass, take a picture, then do the next one.

```text
  1 SILHOUETTE    2 VOLUMES     3 FACE        4 COLOUR      5 DETAIL      6 MOTION

     ####          /---\         /---\         60% main      bolts         does it
    ######         \___/         |o o|         25% second    vents         hit itself
     ####         [_____]        \_=_/         10% dark      straps        when it runs?
    ##  ##        /_| |_\                       5% glow
```

```bash
bun run shot teapot
```

**The black shape test:** can a friend say "teapot" when they see only the silhouette? If not, go back to pass 1. Small details will not save it.

## What makes it look right

- The head is 28 to 45% of the height. The chin almost touches the chest.
- Big feet. Shins get wider toward the foot.
- The face has more parts than any other place: brow, dark hole, eyes, cheeks, jaw.
- Let the dark frame show at elbows, knees and waist.
- Look from **behind**. In a game you see the back most.

## When the checker complains

It tells you what to change. It tried the change first:

```text
In "shutdown" at 1.37s, "jaw" cuts 5.5u into "bellbody".
Add [0, 1.5, 0] to the "pos" of "jaw": tried, and it clears this pair in every clip.
```

Lines that start with `look` are not errors. They name a place that may be a slip. Nothing here says "too plain": only you can see that, on the picture. Then do not answer with small rivets. Make a bigger, clearer shape.

## Done?

- `bun run inspect teapot` is clean.
- For a game with the camera high above: `bun run shot teapot rts` shows it small, on grass, turned eight ways. Each form needs its own outline there.
- You looked at `turn`, `head` and `motion`.
- `bun run docs` added it to the [gallery](../reference/gallery.md).
