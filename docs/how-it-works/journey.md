---
title: One robot, minute by minute
description: The real log of an agent that made Tocsin, a fire captain. What it wrote, what the harness said, and how the robot got better.
---

<video src="../../journey.mp4" poster="../../journey.jpg" width="100%" controls muted playsinline></video>

78 seconds, no sound. It does not play here? Open [the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/journey.mp4).

This is a real log, from our seventh round of tests. The agent never saw the project before. It got a photo of a toy robot and one sentence:

> create a model inspired by this picture

And a short brief for the test: your own invention, not a copy, and please with a big gun and a tall shield.

21 minutes later there was **Tocsin**, a fire captain. It is in the [gallery](../reference/gallery.md).

![The same robot three times: at minute 4, minute 7 and minute 15](../assets/journey/rounds.jpg)

Minute 4, the first draft. Minute 7. Minute 15, done.

The first draft is good already. The model is strong. But look at the shield, and then read what was wrong with it.

```text
   faults the checker named

   minute   4   ###             3 errors      the shapes have holes
            6   ###########    11 warnings    parts cut each other when it moves
            7   ######          6
            9   ######          6             all new: from parts it just made
           10   ###             3
           11   #               1 error       its own repair made a hole in the shield
           12   #               1 warning
           13                   clean
```

## Minute 0 to 2: it reads

It opens the photo, the skill, the blueprint, and some finished designs. Then it takes the start files:

```text
   bun run new mech tocsin
   bun run new module firebranch gun L          the gun: a fire hose
   bun run new module double-bit arm L          the shield: a double axe
```

**What the harness gave:** bones, moves, slots, and files with the limits written in them. It did not start from nothing.

## Minute 4: "you can look into it"

It wrote one shape, the head of a fire axe, and used it everywhere: helmet, shoulders, knees, gun, shield. That is the skill's advice: _one shape, from the head to the weapon_.

Three of these shapes had holes:

```text
   error  parts[2] "field": the mesh is not closed (near [-6.9, 3.5, 11.1] you can
          look into it from outside). Close its ends, or let solids overlap
          instead of sharing half a wall.
```

It fixed the one helper, and all three were closed. The picture came **although** there were errors, so it could look at the same time.

## Minute 5: we crash

```text
   TypeError: undefined is not an object (evaluating 'c.spots[i]')
```

That is **our** bug. With more than eight clashes, `inspect` fell over: with a first draft, when it is needed most. The agent read our source, repaired a private copy of the tool, and went on. That cost it two rounds. In its report at the end, this was problem number one. Now there is a test for it.

## Minute 6: eleven faults it could not see

The picture looked fine. But a picture stands still, and the checker plays all 12 moves:

```text
   In "boost" at 0.75s, "hatband" cuts 8.4u into "ladder'". Add [4, 0, 0] to the
   "pos" of "ladder": tried, and it clears this pair in every clip.

   In "hit" at 0.24s, "firebranch/nozzle" cuts 7.1u into the floor. Make it 4u shorter.
```

The agent moved the ladders and made the gun shorter. Eleven became six.

## Minute 8: four faults we could not see

Now the other way round. It asked for close pictures of the waist, the head and the shield, and wrote:

> The shield edge weaves through its plate, the helmet badge floats, the hatband breaks at the ridges and the waist is muddled.

**No check had named these.** Before and after:

![The back of the shield. Left: the grey edge and the yellow plate tear through each other. Right: clean](../assets/journey/shield.jpg)

![The helmet from behind. Left: the dark band has gaps. Right: it goes all the way round](../assets/journey/hatband.jpg)

![The waist. Left: the coat hides it. Right: a belt with a red buckle](../assets/journey/waist.jpg)

```text
   THE RULER found                    THE EYES found
   11 clashes in motion               a torn shield
   holes in the mesh                  a broken hatband
   a gun in the floor                 a waist that says nothing

              neither one is enough alone
```

## Minute 9 to 13: down to zero

New parts made new faults: a cape at the neck cut into the collar. Then 3, then this last one:

```text
   In "run" at 0.45s, "gauntlet" cuts 4.8u into "sideskirt". Add [1, 0, 0] to the
   "pos" of "gauntlet": tried, and it clears this pair in every clip.
```

The agent wrote exactly `pos: [1, 0, 0]`. The next answer was `mech tocsin: clean`.

This is why the checker tries its own advice. One line, one edit, done.

## Minute 14: clean, and still not good

`inspect` said clean. The agent opened the motion sheet anyway:

> One flaw `inspect` didn't report: the red knee axes stab through the front skirts in walk and run.

It made them smaller and lower. If it had stopped at "clean", you would see this in your game.

## Minute 17: the last gate

`verify` makes the real game files and looks for open edges. One test failed: the two halves of the shield met in exactly one plane, and the low-poly version tore there. The agent let them overlap by 0.6u.

That was half our fault too. Now the export welds such halves by itself.

## What it cost, and what it costs without a harness

"A strong model can do this alone." Can it? We tried. A second agent got the same photo and the same model, but an **empty folder** and a long, friendly prompt:

> Do me a 3D robot inspired by this picture! I love these small chibi mecha: big head, short legs, big hands, super cute but also super cool. The theme I want is a FIRE CAPTAIN...

It asked for the same things: a robot, a gun, a shield, 12 moves, parts that break off, files for a game, and a page to look at it.

![Left: Tocsin, made with the harness. Right: the robot made without it, with more small details](../assets/journey/pair.jpg)

|                                          | With the harness |    Without |           |
| ---------------------------------------- | ---------------: | ---------: | --------: |
| Time                                     |       21 minutes | 65 minutes |   3 times |
| Tokens written                           |           50,000 |    231,000 | 4.6 times |
| Tokens read, new                         |          215,000 |    468,000 | 2.2 times |
| Tokens read again, from the cache        |        4,100,000 | 13,000,000 | 3.1 times |
| Steps                                    |               57 |         82 |           |
| Pictures opened                          |               28 |         19 |           |
| Holes in the game files                  |                0 |          0 |           |
| Pieces that cut deep into others, moving |                1 |          0 |           |
| Game file, one mesh, near                |           0.9 MB |     8.7 MB |  10 times |
| Triangles in it                          |            9,000 |     29,100 |           |

We measured both robots with one ruler, not with our checker. "Deep" is more than 4.5% of the height, compared to standing still. Ours has one: the hand and the shoulder, 4.8%, in `run`.

**Yes, it can.** The second robot is clean too, and it has more: painted numbers and stripes, darker corners, and a slash made for its own weapon. If you want one robot and you have an hour, you do not need us.

But look at where its tokens went. Next to the robot it built a skeleton, 12 moves, a kit of shapes, an exporter, a checker for holes, a checker for clashes, and a page to look at it all:

```text
   WITHOUT    [ skeleton, moves, shapes, export, checkers, viewer ][ robot ]    231k
   WITH                                                      given [ robot ]     50k
```

It built a small harness. Keep it, and the second robot gets cheaper. That is how ours began.

**To be fair:**

- One run each is an example, not a proof.
- The second agent got the theme "fire captain" for free. Ours had to find it.
- Our harness was not free. All its code, tests and robots took about 2 million written tokens. It pays back after about 12 robots.
- What the second robot does better is now on our list: paint, and [own moves](../next.md).

## What we learned from it

Each test agent also tells us what was annoying. This one had seven points. The log shows if it is true.

| The agent said                                                        | So we                                                                                       |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `inspect` crashes when there are many clashes                         | fixed it, and test our tools with **bad** designs                                           |
| "`skin()` closes a long bent end with straight chords"                | close the end of a bent plate along its outline                                             |
| a shared face passes every check, then `verify` fails after 2 minutes | weld such faces in the export                                                               |
| the rule for the length of a gun is wrong for a wide muzzle           | corrected the rule                                                                          |
| the knees went through the skirt, and `inspect` was silent            | left it. Neighbours may overlap, or every knee would be a fault. For this there is `motion` |

```text
   the agent's loop made one robot better.
   the harness loop makes the next hundred robots better.
```

Do it with your own agent: `bun run log <file.jsonl>` reads a log and counts the lines that came back.
