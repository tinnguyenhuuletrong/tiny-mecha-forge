---
title: What the tests showed
description: Three models, one job, the same harness. We read their logs and fixed the harness, not the models.
---

How do you know that a harness is good? Give it to an agent that has never seen it. Then read **everything** it did.

## The test

Three AI models, from small to large, got the same job: a picture for inspiration, and "design an original mech, a long gun and a tall shield". Each worked alone, in its own copy. Nobody helped.

```text
                      the same job
                    /      |       \
              small      medium      large
                |          |           |
              model + log, model + log, model + log
                    \      |       /
                   we read the 3 logs
                           |
                    fix the HARNESS
                           |
                   small model, again
```

## The results

| Model                  | Made                                                 | Time    | Tool calls | Look-and-fix rounds | Armour parts | Checks |
| ---------------------- | ---------------------------------------------------- | ------- | ---------- | ------------------- | ------------ | ------ |
| Medium                 | [Tamamushi](../reference/gallery.md), a jewel beetle | 3.3 min | 33         | 5                   | 72           | clean  |
| Large                  | [Cadenza](../reference/gallery.md), a cello player   | 5.8 min | 38         | 4                   | 76           | clean  |
| Small, first time      | a bell tower                                         | 3.5 min | 38         | 3                   | 28           | clean  |
| Small, after the fixes | [Carillon](../reference/gallery.md), a temple bell   | 4.8 min | 43         | 3                   | 48           | clean  |

_Armour parts: solids on the mech itself, one side counted, without gun and shield._

![First row: medium. Second: large. Third: small, before. Fourth: small, after](../assets/trial.jpg)

All four were "clean". Look at row three. **Clean is not the same as good.**

## What the logs said

| We saw                                                                                        | It was                                          | So we                                                    |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------- |
| Two agents turned the shield, and nothing happened. They read our source code to find out why | **our bug**: the setting was ignored in silence | made it work. A setting that cannot work is now an error |
| Two agents said the colours looked washed out                                                 | our lighting                                    | changed it, so a colour stays close to what you typed    |
| The small model put a dark visor 88% inside the head and did not notice                       | a missing check                                 | "this part is hidden, move it out"                       |
| The small model stopped when all checks were clean                                            | a missing goal                                  | hints for a plain head, chest or back                    |
| After its first look, most of its changes went to the gun and the shield, not the robot       | an unclear guide                                | "at least two rounds must change the mech itself"        |
| Two pages of the guide said different things                                                  | our docs                                        | removed one                                              |

Most problems were **ours**, not the model's. Without the logs we would have said "the small model is not good enough".

## The second time

The small model did better: a clear bell shape, a brow, a visor, a back with something on it. But the log also had this line:

> "Inspect still wants more armour solids, so I'll add detail on the head, chest, pauldron, forearm and pack."

It worked for the **number**, not for the robot. Many of the new parts were tiny rivets. So we took the number out of the hint. That is [the trap](harness.md#and-one-trap).

## Be careful with these results

- One run for each model. Another run can be better or worse.
- We judged "good" with our own eyes.
- The last fix (hints with no number) is not tested yet with a new agent.

## Do it yourself

1. Copy the project to a new folder.
2. Start an agent there with a short job. Tell it to use only the docs, and to say when the docs fail.
3. Read its log. Look for: errors that come back, source files it opened, things it tried twice.
4. For each one ask: _what could the harness have said, so this did not happen?_
