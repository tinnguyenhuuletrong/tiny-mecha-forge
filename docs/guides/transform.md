---
title: Turn a robot into a ship or a tank
description: Five beats, taken from how film animators do it. You design one of them.
---

![Lantern becomes a boat, Testudo becomes a tank](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/transform.gif)

## Watch it

**Robot to tank.** First the fold in slow motion, then each slot, then the moves:

<video src="../../tank.mp4" poster="../../tank.jpg" width="100%" controls autoplay loop muted playsinline></video>

**Robot to ship:**

<video src="../../ship.mp4" poster="../../ship.jpg" width="100%" controls autoplay loop muted playsinline></video>

They do not play here? Open [the tank](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/tank.mp4) and [the ship](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/ship.mp4).

## Five beats

```text
   1 HIDE            2 LEAP           3 FOLD             4 COME OUT

     O                 O                _O_
    /|\--gun          /|\            __/ | \__         ___________
    / \               / \  ^            \_/           <___________>--gun
   crouch, the       jump, tip       part after       wings, wheels and guns
   weapon hides      over            part turns       come out: click!

   5 LAND    a tank falls on its springs and rocks. The engines of a ship stop the fall
```

Beats 1, 2, 4 and 5 happen by themselves, for every robot and every weapon. **You design beat 3.**

Why these beats?

- A sword that waves about hides the change. So it goes first.
- A change on the spot looks like a toy in a hand. A jump gives it speed.
- If everything moves together, it looks like melting. If one part follows another, the eye can follow it.
- The last snap makes it feel heavy.

### Nobody types the seconds

Every robot has a volume, so he has a mass. The mass gives the time:

```text
   small, light part    ->  flips over in 0.2 s
   big, heavy head      ->  needs 0.4 s
   heavy robot          ->  gathers longer, lands harder, rocks slower
   long time in the air ->  he must jump higher: gravity says how high
```

So two robots never change in the same way, and you did nothing for it.

## The slot list

A form has its own slots, like the hand is a slot for a sword. A robot can change when **its design says so** and **every "must" slot is filled**. The extras are up to you.

```text
   SHIP, from its left

                    ship-engine
                         \    ______
     feet = engines   ____[>]_/ head \______
        >>===========|____ hull ____________>   front
                       /     |          |
               ship-wing  ship-side-gun  ship-gun
                L and R   L and R         (must)


   TANK, from its left

                    tank-top-gun
                        [=]==
                      __/___\__
                     |  head   |=========O      tank-gun (must)
                  ___|_________|_____
                 |_______ hull ______|\
                  (O)     (O)     (O)  \        tank-plate
                     tank-wheel
                     L and R (must)
```

<!-- slots: written by `bun run docs` from src/slots.ts and modules/. Do not edit. -->

**Ship**

| Slot                               |          | What goes there                                   | Try one of these                                                    |                                                                     |                                                            |
| ---------------------------------- | -------- | ------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------- |
| `ship-gun`                         | **must** | gun 1, under the nose                             | ![Bánh tét cannon](../assets/gallery/banh-tet.jpg)<br/>`banh-tet`   | ![Duster prop](../assets/gallery/duster-prop.jpg)<br/>`duster-prop` | ![Hex prow](../assets/gallery/hex-prow.jpg)<br/>`hex-prow` |
| `ship-side-gun`<br/>left and right | extra    | guns 2 and 3, under each side                     | ![Băng pháo](../assets/gallery/bang-phao.jpg)<br/>`bang-phao`       | ![Hex pod](../assets/gallery/hex-pod.jpg)<br/>`hex-pod`             | ![Sidecar](../assets/gallery/sidecar.jpg)<br/>`sidecar`    |
| `ship-wing`<br/>left and right     | extra    | wings, sails, fins                                | ![Duster wing](../assets/gallery/duster-wing.jpg)<br/>`duster-wing` | ![Fan wing](../assets/gallery/fan-wing.jpg)<br/>`fan-wing`          | ![Hex wing](../assets/gallery/hex-wing.jpg)<br/>`hex-wing` |
| `ship-engine`                      | extra    | a booster above the legs, at the back of the deck | ![Hex drive](../assets/gallery/hex-drive.jpg)<br/>`hex-drive`       | ![Ink jet](../assets/gallery/ink-jet.jpg)<br/>`ink-jet`             | ![Pháo hoa](../assets/gallery/phao-hoa.jpg)<br/>`phao-hoa` |

**Tank**

| Slot                            |          | What goes there                              | Try one of these                                                    |                                                                           |                                                                         |
| ------------------------------- | -------- | -------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `tank-gun`                      | **must** | the cannon, at the front of the turret       | ![Ống lói](../assets/gallery/ong-loi.jpg)<br/>`ong-loi`             | ![Drainpipe](../assets/gallery/drainpipe.jpg)<br/>`drainpipe`             | ![Zero Horizon twin laser](../assets/gallery/horizon.jpg)<br/>`horizon` |
| `tank-wheel`<br/>left and right | **must** | tracks or wheels, on both sides              | ![Doughnuts](../assets/gallery/doughnuts.jpg)<br/>`doughnuts`       | ![Eclipse track](../assets/gallery/eclipse-track.jpg)<br/>`eclipse-track` | ![Field tyres](../assets/gallery/field-tyre.jpg)<br/>`field-tyre`       |
| `tank-top-gun`                  | extra    | a small gun, a lamp or a hatch on the turret | ![Cây quất](../assets/gallery/cay-quat.jpg)<br/>`cay-quat`          | ![Pepper mill](../assets/gallery/pepper-mill.jpg)<br/>`pepper-mill`       | ![Siphon gun](../assets/gallery/siphon-gun.jpg)<br/>`siphon-gun`        |
| `tank-plate`                    | extra    | a front plate, a plow, a bumper              | ![Dozer share](../assets/gallery/dozer-share.jpg)<br/>`dozer-share` | ![Mâm ngũ quả](../assets/gallery/mam-ngu-qua.jpg)<br/>`mam-ngu-qua`       | ![Snow shovel](../assets/gallery/snow-shovel.jpg)<br/>`snow-shovel`     |

<!-- /slots -->

A name without a side fills both sides: `"tank-wheel"` is the left **and** the right one.

### Examples

A tank with only what it must have:

```ts
modes: { tank: {} },
slots: { "tank-gun": "drainpipe", "tank-wheel": "zip-track" },
```

A ship with every slot filled. This is the one in the film, [Regatta Lantern](../reference/gallery.md):

```ts
modes: { ship: {} },
slots: {
  "ship-gun": "mooring-gun",
  "ship-side-gun": "sidecar",
  "ship-wing": "fan-wing",
  "ship-engine": "samovar",
},
```

One robot for both:

```ts
modes: { ship: {}, tank: {} },
slots: {
  "hand.R": "gatling",                 // his weapon as a robot. It hides in both forms
  "ship-gun": "undertow",
  "tank-gun": "drainpipe",
  "tank-wheel": "doughnuts",
},
```

**Tako**, an octopus with every slot but the side guns. A small model made him and all his parts. [How that went](../how-it-works/trials.md#an-octopus-for-both-shapes):

![Tako, the octopus, becomes a ship and then a tank](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/tako.gif)

```ts
modes: { ship: { nose: "head" }, tank: {} },   // his file also moves a few bones by hand
slots: {
  "hand.R": "ink-cannon",              // one gun, three places
  "ship-gun": "ink-cannon",
  "ship-wing": "tentacle-fin",
  "ship-engine": "ink-jet",
  "tank-gun": "ink-cannon",
  "tank-wheel": "sucker-track",
  "tank-top-gun": "siphon-gun",
  "tank-plate": "tentacle-plow",
},
```

**Giao Thừa**, the robot of Vietnamese New Year, fills all eight. As a ship he is the flower boat that comes up the river before Tết. As a tank he is the first guest of the year, on festival drums:

<video src="../../giao-thua.mp4" poster="../../giao-thua.jpg" width="100%" controls autoplay loop muted playsinline></video>

It does not play here? Open [the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/giao-thua.mp4).

One part can fit many slots. The gun says so in its own file: `fits: ["hand", "ship-gun", "tank-gun"]`.

A part of your own, for example a tentacle for a wing:

```bash
bun run new module tentacle-wing ship-wing M
```

### A slot is empty?

He stays a robot, and nothing breaks. The checker tells your agent what is missing:

```text
Mode "tank" is off: slot "tank-wheel" is empty (tracks or wheels, on both sides).
Fill it with doughnuts, sucker-track, zip-track, or draw one: bun run new module <name> tank-wheel M.
```

## Make the fold your own

```ts
modes: {
  ship: {
    nose: "pack",
    bones: {
      back: { pos: [0, 0, 20], when: 0.24 },
      "wing.L": { pos: [5, 4, -6], rot: [0, 0, 76], when: 0.21 },
    },
  },
},
```

`pos`: how far the part slides. `rot`: how it turns. `when`: when it starts, from 0 (he leaves the ground) to 1 (he lands). How long it takes comes from its mass.

What you do not write comes from a ready-made ship or tank:

```text
        ROBOT            SHIP: lies on his face            TANK: sits and leans back

         head            feet  legs  hips  chest  head          head     = turret
      chest  back         ||    |     |      |     |        back |  |
         hips            >>=====================<<==>       ===chest===legs>
         legs            engines                  nose       O     O     O
         feet
```

There is a third way, good for cars and airplanes: he **stays upright**. The chest looks ahead in every form, the head slides back behind it, and the legs kick back. Iron Plow does it: his chest is the hood of a tractor and the nose of an airplane, his head is the cab.

```text
        ROBOT                TRACTOR                     AIRPLANE

        [cab]                     [cab]                     [cab]
     [ hood  ]             plow [ hood ] legs     propeller [ hood ] legs = tail
      legs                      o      O               ===== wings =====
```

Is he for a game that looks from above? Look at him like that, small and on grass: `bun run shot iron-plow rts`. If you cannot tell the three black shapes apart, change the shapes, not the paint.

## Three rules

1. **Draw both ends first.** A good robot and a good ship. Then the way between.
2. **One idea for both.** Mantle's hood _is_ the ray's nose. Testudo's helmet _is_ the shell of a tortoise, and the turret of the tank.
3. **The body never cheats.** Its parts only move. If you cannot tell where a part went, the design is wrong.

## The moves

```text
   ship   to-ship   ship   ship-roll   ship-boost   ship-fire   ship-fire-side                     from-ship
   tank   to-tank   tank   tank-drive  tank-turn    tank-fire   tank-fire-top   tank-ram  tank-hit  from-tank
```

What each one does: [the moves](moves.md#the-list). A gun has its move only if its slot holds something with `muzzles`: no `ship-side-gun`, no `ship-fire-side`.

You write none of them. Every robot with the form gets them, also in the [game file](use-in-a-game.md).

## Look at it

```bash
bun run shot testudo mode
```

You get every step in one picture. `inspect` also watches the fold and says when one part goes through another, and which way to bend its path.

All slots, all keys and all ready-made values: [Transformations](../reference/transform.md).
