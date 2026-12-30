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

## What we know

- Heavier weapon: longer lift, a little longer fall. Nobody typed that.
- True forces give about half the blade speed of the moves made by hand. `KNOB.snap = 2` brings it back.
- Rapier must know the unit: `lengthUnit = 50`. Without it, fast joints come apart.
- A joint motor must push each axis by its own inertia, or a long weapon shakes about its length.
- Of the nine robots that have these moves, five pass the clash check. On the other four a loose part swings into the body (before `swing.ts` had limits).
- How strong a joint is (`STRENGTH`, `TUNE` in clock.ts) is a guess, set once for all robots.

Not done: feet and balance forces, jumps, ship and tank.
