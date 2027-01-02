---
title: The six words
description: Bone, region, slot, module, refit, mode. Learn these six and you can read everything else.
---

## 1. Bone

Every robot has the **same 32 bones**. You never move them. You hang armour on them.

```text
                 head
                  |
   shoulder ---- chest ---- shoulder        back, wings: behind the chest
      |           |            |
   upper arm      |         upper arm
      |           |            |
   fore arm     hips        fore arm
      |         /    \         |
    hand   upper leg  upper leg  hand
              |          |
          lower leg  lower leg
              |          |
            foot        foot
```

We measure in **u**. A robot is about 100u tall. `+y` is up, `+z` is forward, `+x` is the robot's own left.

You draw only the **left** arm and leg. The right side is a mirror.

## 2. Region

Armour is cut into **ten regions**. Each one breaks off in one piece, and each can go to another mech.

```text
              [ head ]
  [pauldron]  [ chest ]  [pauldron]     + [ pack ] on the back
  [ sleeve ]  [ waist ]  [ sleeve ]
              [leg][leg]
```

Under the armour is the dark **inner frame**. You see it at the joints, and when armour is gone.

![Kestrel loses its armour, then comes back with parts of a castle](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/break-and-refit.gif)

## 3. Slot and size

A **slot** is a socket. Each slot takes size S, M or L.

```text
                  crest
      shoulder  .-------.  shoulder
           \___/  head   \___/            drone  (floats beside)
        arm |  |  chest  |  | arm
            |  |_________|  |  back  (behind)
       hand *    hip  hip    * hand
                 |      |
               shin    shin
```

A size is a **box**. Everything in the module must stay inside it:

```text
   hand S           hand M                 hand L
   +-----+          +-----------+          +-------------------+
   | 32  |          |    56     |          |        86         |   u long
   +-----+          +-----------+          +-------------------+
   pistol           rifle, bazooka         sword, scythe, hammer
```

So a new gun plugs into every mech, also the ones not made yet. If it looks good there, nobody knows: we test a gun on the mech it was made for.

## 4. Module

A **module** is a thing for a slot: gun, blade, shield, rocket pod, booster, drone. It can borrow the colours of the mech that wears it, so it looks like it belongs.

## 5. Refit

A **refit** (in code: `loadout`) is a list of changes to one mech. "Kestrel, with the legs and shoulders of Rampart, and a gatling."

## 6. Mode

A **mode** is a second shape of the same robot: a **ship** or a **tank**. The body only folds. It also needs some parts of its own, such as a cannon and wheels, and they have their own slots. See [Turn a robot into a ship or a tank](../guides/transform.md).

## All six in one picture

```text
   mechs/kestrel.ts  ---- armour in 10 regions ----+
                                                   |
   mechs/rampart.ts  ---- lends its legs ----------+---->  a robot
                                                   |       that moves,
   modules/gatling.ts --- plugs into hand.R -------+       breaks,
                                                   |       exports
   32 bones + the moves - the same for all --------+
```
