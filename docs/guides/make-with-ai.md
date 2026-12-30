---
title: One sentence, one robot
sidebar_label: Make it with an AI
description: You say what you want. Your AI agent builds a robot that walks, fights and breaks. See it happen, then paste the same thing.
---

<video src="../../tet.mp4" poster="../../tet.jpg" width="100%" controls muted playsinline></video>

He is **Giao Thừa**, the lion of the Vietnamese New Year. He was made for this page. We typed two messages and no code. The film is one minute, no sound. It does not play here? Open [the film](../assets/tet.mp4).

## Your turn

Open your AI agent in an empty folder. Paste this, and change the last line:

```text
Clone https://github.com/tinnguyenhuuletrong/tiny-mecha-forge and go into the folder.
Read README.md and follow the part for AI agents. Install what it needs.
Then make me a new robot: a Vietnam Lunar New Year robot.
```

Now get a coffee. In 15 to 25 minutes you have a picture. No agent yet? See [which AI](#which-ai), or [play with the robots](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html) first.

## What just happened

| ![The first draft, with an angry face](../assets/tet/draft.jpg) | ![The same robot, clean and with friendly eyes](../assets/tet/ready.jpg) | ![He walks with a tall bamboo pole and a red lantern](../assets/tet/walk-after.jpg) |
| :-------------------------------------------------------------: | :----------------------------------------------------------------------: | :---------------------------------------------------------------------------------: |
|                **Minute 4**<br/>the first draft                 |                 **Minute 21**<br/>"Your robot is ready"                  |                        **Minute 35**<br/>your wish came true                        |

**It had the idea by itself.** We said only "Lunar New Year". It chose the lion dance, yellow _mai_ from the South, pink _đào_ from the North, a _bánh chưng_ for a shield, and a drum for a heart.

**It looked, and changed its mind.** Its first lion was angry. Nobody wants that at Tết, and no checker can say so:

|                              Before                               |                             After                             |
| :---------------------------------------------------------------: | :-----------------------------------------------------------: |
| ![Angry eyebrows and closed teeth](../assets/tet/face-before.jpg) | ![Round eyes and an open smile](../assets/tet/face-after.jpg) |

**The tools found what a picture hides.** When he strikes, the firecrackers cut through the flowers. The checker said when and how deep, and the agent moved the branches.

**Then it was our turn.** This is the part that you do best:

> Wow, I love him! One thing: a real cây nêu is a tall pole, and his looks like a short spear. It also covers his smile when he walks. Can you make it much taller, with a red lantern hanging near the top?

|                              Before                               |                                             After                                             |
| :---------------------------------------------------------------: | :-------------------------------------------------------------------------------------------: |
| ![The short spear covers his face](../assets/tet/walk-before.jpg) | ![A tall bamboo pole with a red lantern, and you see his smile](../assets/tet/walk-after.jpg) |

| What it took          |            |
| --------------------- | ---------: |
| You wrote             | 2 messages |
| Code you wrote        |    0 lines |
| Time                  | 35 minutes |
| Pictures it looked at |         35 |
| Tokens written        |     91,000 |

And he made a card for you:

![A New Year card: Chúc Mừng Năm Mới, Xuân Đinh Mùi 2027, with Giao Thừa and his lantern](../assets/tet/card.jpg)

:::note[What is real here]
One run, one agent, no lucky pick. The second message was also written by an AI, which played the person. He also showed us a hole in our tools: they had no way to hold a **staff**, so his new pole went into the floor when he struck. Now the forge knows how to hold one, and the pole you see in the [gallery](../reference/gallery.md) stands upright in every move.
:::

## Ideas to steal

Start from a thing that is **not** a robot. These all live in the [gallery](../reference/gallery.md):

| ![Lantern](../assets/gallery/lantern.jpg) | ![Tocsin](../assets/gallery/tocsin.jpg) | ![Cadenza](../assets/gallery/cadenza.jpg) |
| :---------------------------------------: | :-------------------------------------: | :---------------------------------------: |
|    "a lighthouse that is also a boat"     |    "a fire captain with his engine"     |        "a cello that plays itself"        |

| ![Fenwarden](../assets/gallery/fenwarden.jpg) | ![Caboose](../assets/gallery/caboose.jpg) | ![Perigee](../assets/gallery/perigee.jpg) |
| :-------------------------------------------: | :---------------------------------------: | :---------------------------------------: |
|     "a Venus flytrap that guards a swamp"     |    "an old steam engine that repairs"     |         "the hare from the moon"          |

No idea? Take one from each:

```text
   A THING        a kettle, a crab, a violin, a cactus, your cat
   A JOB          scout, guard, diver, cook, postman
   A FEELING      proud, sleepy, too brave
```

"A sleepy cactus that guards a hotel." Done.

## Keep talking

The first picture is only the start. Say what you see, one thing at a time:

| You want         | Say                                                     |
| ---------------- | ------------------------------------------------------- |
| a better face    | "I cannot see the eyes. Make the head bigger."          |
| more power       | "He looks too thin. Bigger shoulders and heavier feet." |
| a weapon         | "Make a big two-handed hammer for Kestrel."             |
| a mix            | "Give Kestrel the shoulders and legs of Rampart."       |
| a ship           | "Let him turn into a submarine."                        |
| to play with him | "Start the hangar." Then open http://localhost:5173     |
| a file           | "Export him for Unity, with parts that can break off."  |

Then [use him in a game or a video](use-in-a-game.md).

You can also show a picture of something you like. The agent takes what is good about it into a **new** design. It will not rebuild a famous robot.

## Which AI

It must be an **agent**: it can run commands, edit files, and **open pictures**. Without eyes it makes robots that are correct, but not beautiful.

| Yes                                                                                 | No                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------ |
| Claude Code, OpenAI Codex, Gemini CLI, Cursor, GitHub Copilot in agent mode, others | A chat page that can only answer with text |

We tested with Claude models only. The guide for the agent is plain text, so others should work too. [We want to test them](../next.md#4-tests-with-other-ai-agents).

## If something goes wrong

| You see                              | Say                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------- |
| It writes a robot without the tools  | "Read README.md and the skill first. Use `bun run inspect`."            |
| It says "done", but shows no picture | "Run `bun run shot`, open the picture, and tell me the 3 worst things." |
| Pictures do not work                 | "Run `bun run setup` and tell me what it says."                         |
| A new chat does not know the project | "Read README.md." Then your wish                                        |

Curious how it works inside? Read [one robot, minute by minute](../how-it-works/journey.md).
