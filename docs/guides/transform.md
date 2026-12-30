---
title: Turn a robot into a ship or a tank
description: Four beats, taken from how film animators do it. You design one of them.
---

![Lantern becomes a boat, Testudo becomes a tank](../assets/transform.gif)

## What you need

A robot can change when **its design says so** and **the must parts are there**:

```text
   SHIP   must    a gun
          extra   guns 2 and 3, wings, an engine

   TANK   must    a cannon, wheels or tracks
          extra   a top gun, a front plate
```

These are slots, like the hand is a slot for a sword. So you can swap a cannon the way you swap a sword.

```ts
modes: { tank: {} },
slots: {
  "tank-gun": "drainpipe",
  "tank-wheel": "zip-track",
},
```

That is all. This robot can become a tank.

Take the wheels away, and he stays a robot. Nothing breaks. The checker tells your agent what is missing:

```text
Mode "tank" is off: slot "tank-wheel" is empty (tracks or wheels ...).
Fill it with doughnuts, zip-track, or draw one: bun run new module <name> tank-wheel M.
```

## Four beats

```text
   1 HIDE            2 LEAP           3 FOLD             4 COME OUT

     O                 O                _O_
    /|\--gun          /|\            __/ | \__         ___________
    / \               / \  ^            \_/           <___________>--gun
   crouch, the       jump, tip       part after       wings, wheels and guns
   weapon hides      over            part turns       come out: click!
```

Beats 1, 2 and 4 happen by themselves, for every robot and every weapon. **You design beat 3.**

Why these beats?

- A sword that waves about hides the change. So it goes first.
- A change on the spot looks like a toy in a hand. A jump gives it speed.
- If everything moves together, it looks like melting. If one part follows another, the eye can follow it.
- The last snap makes it feel heavy.

## Make the fold your own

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

What you do not write comes from a ready-made ship or tank:

```text
        ROBOT            SHIP: lies on his face            TANK: sits and leans back

         head            feet  legs  hips  chest  head          head     = turret
      chest  back         ||    |     |      |     |        back |  |
         hips            >>=====================<<==>       ===chest===legs>
         legs            engines                  nose       O     O     O
         feet
```

## Three rules

1. **Draw both ends first.** A good robot and a good ship. Then the way between.
2. **One idea for both.** Mantle's hood _is_ the ray's nose. Testudo's helmet _is_ the shell of a tortoise, and the turret of the tank.
3. **The body never cheats.** Its parts only move. If you cannot tell where a part went, the design is wrong.

## Look at it

```bash
bun run shot testudo mode
```

You get every step in one picture. `inspect` also watches the fold and says when one part goes through another, and which way to bend its path.

All slots, all keys and all ready-made values: [Transformations](../reference/transform.md).
