# Physics gives the time

An experiment, not part of the harness yet.

```
 4 key poses -> mass from volume -> clock.ts        -> Rapier (sim.ts)      -> keyframes
 (src/clips.ts)  body.ts            how long to lift,   skirts, wings, head,    30 a second
                                    how fast to fall    one-hand weapon swing
```

Run it:

```bash
bun install && bun experiments/physics/try.ts
```

It prints, for each move and weapon weight: whole time, moment of the hit, time of the fall, and
the share of his strength that the lift takes.

## Loose parts on every move

`swing.ts` needs no solver for the time. The move stays as it was drawn; what hangs on the body follows late.

```
 body (drawn)     ____/^^^^\____
 skirt, wing,        ____/^^^\_/\__     late, swings past, then still
 shoulder, back,
 shield, blade    out: far    in: a little, the body is there
```

```bash
bun experiments/physics/loose.ts rampart lantern
```

- Same time and same poses, so a game may still set the speed of a run.
- Loops close: a loop runs until each round is like the one before (all robots: under 2 degrees).
- 15 of 22 robots pass the clash check on all their moves, with no change to a design.
- The clash check does not look at skirts against legs.
- After a sudden move (a hit, a dodge) a plate can go its whole way in one frame.

## A transformation with weight

`transform.ts` keeps the fold of the robot (what goes where, in which order) and gives it another clock.

```
 GATHER    PUSH     AIR                         TANK: LAND        SHIP: CAUGHT
 sinks     legs     centre of mass flies a      springs squash,   engines stop the fall,
 0.42 s    0.13 s   true curve; he turns        hull rocks        it dips and rises
                    faster when he is tucked in
```

- Small parts fold fast, heavy ones slowly. Each hits its stop and bounces a little.
- Somebody chooses only the seconds (`PLAN`). Time in the air gives the height, through gravity.
- 8 of 9 robots pass the fold check. On Lantern the head goes through a wing on the way.

## The kick of a gun

`kick.ts` writes only one thing: a shot throws the barrel back. The rest follows.

```
 shot -> barrel back -> its spring pushes the hull -> TANK: rocks on its springs, slides if the tracks slip
         frame 0        frame 1, by itself           SHIP: pushed back, turns, its engines bring it home
```

- A heavy gun on a light body kicks more. Shots that come fast add up.
- A gun above the middle lifts the nose, one below the middle pushes it down.
- A turret turned to the side rocks the tank to the side.
- `KICK.punch` is the dial for taste. A move is 0.2 s (tank) or 0.6 s (ship) longer, to come home slowly.

## What we know

- Heavier weapon: longer lift, a little longer fall. Nobody typed that.
- True forces give about half the blade speed of the moves made by hand. `KNOB.snap = 2` brings it back.
- Rapier must know the unit: `lengthUnit = 50`. Without it, fast joints come apart.
- A joint motor must push each axis by its own inertia, or a long weapon shakes about its length.
- Of the nine robots that have these moves, five pass the clash check. On the other four a loose part swings into the body (before `swing.ts` had limits).
- How strong a joint is (`STRENGTH`, `TUNE` in clock.ts) is a guess, set once for all robots.

Not done: feet and balance forces, the way back to the robot, the kick of a gun in the hand.
