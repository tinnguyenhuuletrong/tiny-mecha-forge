---
title: Make it with an AI
description: Which AI you need, what to type, and how to help it.
---

You have an AI subscription and want a tiny mecha for your game or your video. You do not write code here. **You talk, your AI agent works.**

```text
   YOU                      YOUR AI AGENT                     YOU
   "a lighthouse that  -->  reads the skill, writes,    -->   look at the picture:
    turns into a boat"      checks, looks, fixes              "bigger lamp, please"
                                   ^                                  |
                                   +----------------------------------+
```

## 1. Which AI

It must be an **agent on your computer or in the cloud**. It needs three things:

|                        |                                                                              |
| ---------------------- | ---------------------------------------------------------------------------- |
| **Run commands**       | It uses `bun` to check and build                                             |
| **Edit files**         | A robot is a TypeScript file                                                 |
| **Open picture files** | It must see what it made. Without this, robots are correct but not beautiful |

| Yes                                                                                 | No                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------ |
| Claude Code, OpenAI Codex, Gemini CLI, Cursor, GitHub Copilot in agent mode, others | A chat page that can only answer with text |

We tested with Claude models only. Other agents should work, because the guide is plain text. [We want to test them](../next.md#4-tests-with-other-ai-agents).

## 2. Start

Open your agent in an empty folder and paste this. Change the last line to your idea:

```text
Clone https://github.com/tinnguyenhuuletrong/tiny-mecha-forge and go into the folder.
Read README.md and follow the part for AI agents. Install what it needs.
Then make me a new robot: a lighthouse that turns into a boat.
```

Already have the folder? Open the agent **in** it and say only what you want:

```text
Read README.md. Then make a scythe for Rampart. It should look like it belongs in a castle.
```

## 3. Look and talk

After 10 to 15 minutes you get a picture. Then say what you see:

```text
The head is too small, and I cannot see the eyes.
```

```text
Start the hangar so I can play with it.
```

```text
Export it as one GLB file for my game.
```

## What to ask for

| You want         | Say                                                          |
| ---------------- | ------------------------------------------------------------ |
| A robot          | "Make a robot from a kettle. It is a guard."                 |
| A weapon         | "Make a big two-handed hammer for Kestrel."                  |
| A shield, a pack | "Make a rocket backpack, size L, that every robot can wear." |
| A mix            | "Give Kestrel the shoulders and legs of Rampart."            |
| A ship           | "Let Fathom turn into a submarine."                          |
| A change         | "Kestrel looks too thin. Bigger shoulders and heavier feet." |
| A file           | "Export Tocsin for Unity, with parts that can break off."    |

## How to help it

| Do                                                                    | Why                                             |
| --------------------------------------------------------------------- | ----------------------------------------------- |
| Start from a thing that is **not** a robot: a kettle, a crab, a train | You get a robot nobody has seen                 |
| Say the job: scout, guard, diver                                      | The job decides the shape                       |
| Say one thing to change at a time                                     | It can compare before and after                 |
| Send a picture of what you do not like                                | "The face is flat" is good. A picture is better |
| Ask for a second pass on the **head**                                 | The head is what people remember                |

If you show a picture of a famous robot, the agent takes what is good about it into a **new** design. It will not rebuild the famous one.

## If something goes wrong

| You see                              | Say                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------- |
| It writes a robot without the tools  | "Read README.md and the skill first. Use `bun run inspect`."            |
| It says "done", but shows no picture | "Run `bun run shot`, open the picture, and tell me the 3 worst things." |
| Pictures do not work                 | "Run `bun run setup` and tell me what it says."                         |

## For the curious: what it reads

```text
   README.md                      the door: which job is it, how to set up
      |
      +--> skills/chibi-mecha/SKILL.md      how to work
              |
              +--> docs/reference/          the words: bones, shapes, slots
              +--> mechs/  modules/         good examples
```

All plain text, not made for one AI. If your agent has its own skill folder, copy or link `skills/chibi-mecha` into it. But you do not need to.

What happens inside? Read [one robot, minute by minute](../how-it-works/journey.md).
