---
title: What comes next
description: The roadmap. What we do next, why, and when it is done.
---

For whom do we build? For people with an AI subscription who want a tiny mecha in their **game or video**. So each step must help them, not only us.

```text
  NOW            1. own moves for each robot
                      |
  THEN           2. big backs, fast ships
                      |
                 3. a film of your robot
                      |
                 4. tests with other AI agents
                      |
  LATER          5. more bodies      6. damage steps       7. paint
                 8. effects in other engines
```

One step at a time. Each step ends the same way: new agents that never saw the project try it, we read their logs, and we fix the **harness**.

## 1. Own moves for each robot

Today all robots share [one set of moves](guides/moves.md). That is why they work at once, but a hare and a castle also **move** the same.

```text
   today                              next

   hare   --+                         hare   --> hops from foot to foot
            +--> the same idle        castle --> stands like a wall
   castle --+                         both   --> the same walk, run, jump...
```

- The agent may write **one idle** and **one attack** for a robot. The shared moves stay as they are.
- It writes a few key poses. The harness fills in the rest.
- The checker looks for: feet in the floor, a fist through the chest, a jump in the loop, a second hand that lets go of its weapon.

**Done when** you can tell two robots apart in the dark, only from how they move.

## 2. Big backs, fast ships

These came out weakest in [our tests](how-it-works/trials.md). A backpack hides behind the robot, and many ships look like a robot that lies down.

- Backpacks that you see from the **front**: over the shoulders, out to the sides.
- A ship that is long and pointed. The checker shows its black shape next to the robot's.

**Done when** a stranger sees only the black shape and says "that one flies".

## 3. A film of your robot

A game takes the GLB file. A video still needs Blender, and that is a lot to learn.

```text
   "a film: it runs in, turns, shoots"  -->  mp4, or pictures with no background
```

The films on our front page are made in this repository already, but each one is written by hand.

**Done when** your agent makes a 10-second clip that you can drop into your video.

## 4. Tests with other AI agents

The skill is plain text and should work with any agent that can run commands and look at pictures. But all our tests were done with Claude models. So we do not **know** yet.

- Give the same three jobs to agents from other makers.
- `bun run log` reads only the logs of Claude Code today. Teach it the others.

**Done when** the table with the results has more than one maker in it.

## 5. More bodies

There are [a beast, a bird and a monster](guides/make-a-creature.md). They walk and attack, and they are still simple:

- A bird that lands, and more than one attack for each.
- A gun on a back, a rider on a beast: slots for creatures.
- For robots: tall and heavy, with the same bone names, so all moves and all weapons still fit.

**Done when** the same gun works on a robot and on an ox.

## 6. Damage steps

Today a part is there, or it is gone. Between the two: scratched, then cracked, then off.

**Done when** the agent has to do nothing for it. The harness makes the cracks.

## 7. Paint

A robot made [without our harness](how-it-works/journey.md#what-it-cost-and-what-it-costs-without-a-harness) had one thing that ours do not: small painted marks, warning stripes, darker corners. Our colours are flat.

- A number, a stripe, a sign on a plate, with one line for each.
- Darker corners, painted in at the export, so the game file stays small.

**Done when** you put the two fire captains side by side and like ours more.

## 8. Effects in other engines

A robot has [fire, smoke and streaks](guides/make-an-effect.md) now, and they go into the export. The player is ready for the web. For the others there is a [spec with an exam](reference/effect-engine.md).

- **TypeScript here is the reference, WebAssembly in our tank game is the official one.** What is good here goes into the Swift core of the tank game, and is tested there on each platform. [How far each part is](reference/effect-engine.md#reference-and-official).
- A test on a real old Android phone. The [way without compute shaders](reference/effect-engine.md#old-phones) works in a browser on a computer.
- A measurement on a phone: is smoke that reads the depth worth one more pass there? By [arithmetic](reference/render-order.md) it costs 24 bytes for each pixel.
- Steps of your own in `plan()`, so that a game can order the whole picture anew round the effects. When the tank game needs it.
- A budget: when it is used up, effects that are far away do not start.
- A player for Godot and Unity: the core is a C library already.
- Effects for the weapons that have none yet. Most guns of the gallery still fire without a flash.

**Done when** you drop a robot into Godot, press play, and he shoots with his own fire.

## Not planned

Robots with wheels for feet, robots that join into one, cloth. See [Limits](how-it-works/limits.md).

## You have a better idea?

[Open an issue](https://github.com/tinnguyenhuuletrong/tiny-mecha-forge/issues) and say what you wanted to make, and what stopped you.
