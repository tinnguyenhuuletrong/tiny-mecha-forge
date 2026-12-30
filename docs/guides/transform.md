---
title: Turn a robot into a ship
description: Four beats, taken from how film animators do it. You design one of them.
---

![Lantern becomes a boat, Mantle becomes a manta ray](../assets/transform.gif)

## Four beats

```text
   1 STOW            2 LEAP           3 FOLD             4 LOCK

     O                 O                _O_
    /|\--gun          /|\            __/ | \__         ___________
    / \               / \  ^            \_/           <___________>
   crouch, put       jump, tip       part after       wings and tail
   the gun away      over            part turns       snap: click!
```

Beats 1, 2 and 4 happen by themselves, for every robot and every weapon. **You design beat 3.**

Why these beats?

- A gun that waves about hides the change. So it goes first.
- A change on the spot looks like a toy in a hand. A jump gives it speed.
- If everything moves together, it looks like melting. If one part follows another, the eye can follow it.
- The last snap makes it feel heavy.

## Write it

```ts
modes: {
  ship: {
    nose: "pack",
    bones: {
      back: { pos: [0, 0, 20], when: [0.4, 0.74] },
      "wing.L": { pos: [5, 4, -6], rot: [0, 0, 76], when: [0.36, 0.94] },
    },
  },
},
```

`pos`: how far the part slides. `rot`: how it turns. `when`: start and end, from 0 to 1.

What you do not write comes from a ready-made ship: face down, back up, feet as engines.

```text
        ROBOT                                   SHIP

         head                       feet  legs  hips  chest  head
         chest  back                 ||    |     |      |     |
         hips              --->     >>=====================<<==>   front
         legs                       engines                  nose
         feet
```

## Three rules

1. **Draw both ends first.** A good robot and a good ship. Then the way between.
2. **One idea for both.** Mantle's hood _is_ the ray's nose. Lantern's coat _is_ the bow of the boat.
3. **Nothing appears, nothing goes away.** The bones only move. If you cannot tell where a part went, the design is wrong.

## Look at it

```bash
bun run shot mantle mode
```

You get every step in one picture. `inspect` also watches the fold and says when one part goes through another, and which way to bend its path.

All keys and all ready-made values: [Transformations](../reference/transform.md).
