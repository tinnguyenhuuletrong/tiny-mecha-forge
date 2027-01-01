---
title: What the tests showed
description: Agents that never saw the harness get a job. We read their logs and fix the harness, not the models.
---

How do you know that a harness is good? Give it to an agent that has never seen it. Then read **everything** it did.

## The first test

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

## The later rounds: strong agents only

Then we did it as a loop. The agent may make [any shape](../reference/blueprint.md#free-shapes-anything-you-can-make), the skill is short (principles only), and the checker does the teaching. Each round has the same three jobs: a robot from a photo, a robot that becomes a ship, and an upgrade set for Kestrel.

```text
   agents build --> we read the logs --> we fix the harness --> new agents, same jobs
        ^                                                              |
        +--------------------------------------------------------------+
```

| Lines from the checker | Round 3       | Round 4      | Round 5          | Round 6           | Round 7        |
| ---------------------- | ------------- | ------------ | ---------------- | ----------------- | -------------- |
| Robot                  | 60 (Colophon) | 37 (Rubric)  | 45 (a shoe)      | 39 (Fenwarden)    | 38 (Tocsin)    |
| Transformer            | 32 (Sastruga) | 19 (Riposte) | 42 (a flat iron) | 25 (Perigee)      | 60 (Aerogram)  |
| Upgrade set            | 42 (Stoop)    | 53 (Talon)   | 30 (a smithy)    | 24 (Giant's Heir) | 25 (Windhover) |
| **Marks of a judge**   | 60 of 90      | **68**       | 43               | 61                | **67**         |

The judge is a strong model that sees only pictures and does not know which round is which. It gives marks for hero, idea and craft. A second judge gave rounds 3 to 6 nearly the same: 57, 69, 41, 56. **Fewer lines is not a better robot:** lines count the trouble on the way, marks count what came out.

What these rounds taught us:

| We saw                                                                                                                               | So we                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| "Move it toward -z" did not work, four times                                                                                         | the checker **tries** a change first, and prints it only if it works                                                                |
| Parts that touch with one corner, and nobody noticed                                                                                 | a check for seams, `weld`, and `inlay()`                                                                                            |
| One small error, and no picture at all: 13 blind rounds                                                                              | there is always a picture                                                                                                           |
| A part 0.3u too big hid all the clashes                                                                                              | one error does not stop the other checks                                                                                            |
| A shoulder cut a shield in two. We tested 12 animations, and never the robot that stands still                                       | the check "as it stands"                                                                                                            |
| Five lines for one shoulder, each with a small change. The answer was to move the whole thing                                        | one line: where to put the hardpoint. Five clashes gone                                                                             |
| An agent wrote its own search script                                                                                                 | **the best hint of all**: what an agent must search for, the checker should search for                                              |
| Two agents, the same photo, the same idea: a knight made of pen nibs                                                                 | the skill asks for five ideas first                                                                                                 |
| A judge who did not know the rounds put **round 5 last in all three jobs**. "The idea nobody expects" gave us a shoe and a flat iron | first we asked for "the strongest **fighter** nobody expects": better, not enough. Now "nobody expects" is gone: take the best hero |
| One warning cost an agent five rounds. The parts only rubbed: the checker measured the filled hull of a hollow shell                 | it measures the real skins now                                                                                                      |
| "Move the shield out", we said. Out it went, off the arm                                                                             | a shield must touch its arm                                                                                                         |
| The skill said "what they ask for is big first" and "take the best hero". The judge put the new robot first of all five              | keep it. And one more: a child names it in one second                                                                               |
| A white panel on a pointed hat came out torn. Our `inlay()` and our cutting tool made holes: 9 of 100 cuts                           | an exact lift, another way of cutting, and a test. **An agent calls it "torn" and goes around it. Read the log, or you never know** |
| `inspect` crashed on a first draft with many clashes, the moment it was needed most                                                  | fixed. Test the tools with bad designs, not only with finished ones                                                                 |
| Every new robot made each check slower: 3.8 s for one                                                                                | only the files it needs are run: 0.9 s                                                                                              |

The skill got shorter each time, and the checker got smarter. That is the right direction: a rule in a text is forgotten, a message at the right moment is not.

## An octopus for both shapes

The slots for ships and tanks were new. So a small model got this job: "an octopus mecha that becomes a ship **and** a tank". It had the repository and nothing else, and nobody helped.

![First row: round 1. Second row: round 2](../assets/octopus.jpg)

|                    | Round 1      | Round 2                                        |
| ------------------ | ------------ | ---------------------------------------------- |
| Time               | 7 min        | 6 min                                          |
| Tokens written     | 42,000       | 24,000                                         |
| Calls of `inspect` | 5            | 10                                             |
| Checker at the end | clean        | clean                                          |
| Our eyes           | **3 faults** | nothing floats. The back is still a plain ball |

Look at the first row again. The barrel floats in front of the gun, a ring floats behind the engine, the head floats over the body. And the checker said "clean".

| We saw                                                                                  | It was            | So we                                                                                               |
| --------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| The gun was checked only when you asked for the gun. The agent asked only for the robot | **our** hole      | the check of a robot now says the faults of all parts it wears                                      |
| Nothing looked at the air under a head                                                  | a missing check   | "The head floats: there are 10u of air". The finished designs have 2.5u or less, so 4u is the limit |
| The full check said "All good." with warnings in it                                     | an unclear answer | it ends with a list: `Not clean: tako, ink-cannon, ink-jet`                                         |
| The first command of all failed                                                         | **our bug**       | `setup` now installs everything first                                                               |

Then the same agent got the better checker, and a few words about what we saw: the three faults, a friendlier face, a lower head. So round 2 is not the checker alone. A person who looks at the picture and says what is wrong still helps a lot.

## A champion from Egypt

The harness had learned a lot: slots, moves for each weapon, armour that swings. So small agents got two new jobs: "a duelist called him onto the field, from ancient Egypt, with his own sword and shield", and "a guardian beast that sleeps in a card and turns into a ship". Two rounds, a fresh agent and a fresh copy each time.

![The duelist. From left to right: old harness, mended harness, our notes, a strong agent](../assets/egypt.jpg)

|                    | Round 1: Senet | Round 1: Sekhemka | Round 2: Sekhem             | Round 2: Sahet      |
| ------------------ | -------------- | ----------------- | --------------------------- | ------------------- |
| Job                | duelist        | beast and ship    | duelist                     | beast and ship      |
| Time               | 18 min         | 14 min            | 14 min                      | 11 min              |
| Tokens written     | 63,000         | 61,000            | 65,000                      | 59,000              |
| Checker at the end | clean          | 3 warnings        | **10 warnings**             | 3 warnings          |
| Our eyes           | a plain box    | a weak face       | **the sun behind his head** | a hero, small wings |

**Clean is not good, and good is not clean.** Senet had no warnings and no idea in his shape. Sekhem had the best shape of all, and his own sword went through his sun.

| We saw                                                                              | It was            | So we                                                                        |
| ----------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------- |
| "Clean", and the file for a game had holes                                          | **our bug**       | corners closer than a hair are one before the file gets fewer triangles      |
| A gold sign was hidden inside the chest, and nobody said so                         | **our bug**       | the check for hidden parts also understands a solid made of several          |
| "Move the beard 3u." It helped, and then the beard floated                          | bad advice        | advice never takes a part off its body                                       |
| "Keep its route closer in." Five tries, no luck: the part hung off the body already | bad advice        | the message says the real reason: its place, not its route                   |
| "Make the backplate longer": that is our inner frame, and no agent can change it    | bad advice        | the message says what is the frame                                           |
| "Move the headband": the cloth under it would stay behind                           | bad advice        | a shape and the inlay on it move together                                    |
| The cloth was torn on one side. The agent did not see it, and we said nothing       | a missing check   | a shape that is even on both sides, but not in one place, gets a `look` line |
| The agent read "clean" and stopped, with three `look` lines under it                | an unclear answer | it says "clean, but not good yet"                                            |

Then Sekhem's agent got five notes from us, like a person gives them: the sword must miss the sun, make the headcloth one shape, a thicker sword, a better back, a shield like a card. 11 minutes later 10 warnings were 4, and the shield was right. But the cloth looked like an egg. There a strong agent took over, drew the head, the collar and the sword again, and he went into the [gallery](../reference/gallery.md).

So a small agent brings an idea and a first shape for little. For the face, use a strong one.

## Two agents, one robot

Giao Thừa was made before there were slots for ships and tanks. Two strong agents gave him both forms at the same time, each in its own copy: 18 minutes for the ship, 13 for the tank. We put the two files together, and it was clean at once: the slots do not touch each other.

Both did very well. Their logs still had something for us:

| We saw                                                                                                 | So we                                                                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| "Guns should face forward", said the checker about an **engine**. The agent read our source to see why | fixed: only a part that shoots is told to aim                                   |
| Four of our seven older ships went through the ground in their roll                                    | the roll goes higher, and the checker watches the ground in all moves of a form |
| "The body drags on the ground." Which part? It was a piece of cloth                                    | the message names the part                                                      |
| No picture showed the face of a wing                                                                   | each part is now also seen from above                                           |
| The mouth of a long gun was cut off in the picture                                                     | the camera makes room for it                                                    |
| "He has 29,000 triangles of 30,000, so a tank is impossible"                                           | the docs say that the parts of a form do not count                              |

## Effects, by the same three agents again and again

Can an agent make effects too? Three agents, a small, a medium and a large model, each got a finished robot and one wish: effects made of what he is. This time each agent stayed for all rounds and remembered what it had learned. After two rounds each got a second robot, one that turns into a ship or a tank.

```text
   robot 1            the agents say       robot 1             robot 2, with      robot 2, better,
   from nothing  -->  what is bad: we -->  better         -->  a ship or tank --> and a break that
                      fix the harness      (fixes again)       (fixes again)      looks great
```

At the end two judges saw only pictures, without names or order, all made with the same harness. 30 is the most.

| Robot     | Model  | First version | Last version |
| --------- | ------ | ------------- | ------------ |
| Tocsin    | small  | 11            | **21**       |
| Sekhem    | medium | 17            | **23.5**     |
| Perigee   | large  | 15            | **21**       |
| Testudo   | small  | 9.5           | **19.5**     |
| Riposte   | medium | 18.5          | **24.5**     |
| Giao Thừa | large  | 19            | **23.5**     |

Both judges chose the later version of every robot. They like best the ring of firecrackers that Giao Thừa draws in his roll, and the way Riposte breaks: a splash, scales, then bubbles.

| We saw                                                                                           | So we                                                                            |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Every cut began in the middle of its arc. An agent measured the tip of the blade and told us why | `"swing"` starts one picture earlier. All swords of the forge look better now    |
| Effects on the right side of a robot never played, and the checker said that they do             | fixed: a mirrored piece has a size below zero, and we took it for a folded one   |
| Guns fired and showed nothing. The agent looked at the other moves and was happy                 | the checker names each gun that fires in silence                                 |
| An agent wrote the second of a landing by hand, and it was wrong in the next move                | moments with a name: `jump@land`, `slash@swing`                                  |
| A picture cut off the best part, or fell between two flashes                                     | the camera makes room for all that plays, and each effect shows its first moment |
| "It should look cool", we said, and the small model let the broken plate **cool down**           | our words. Say what you mean: strong, spectacular                                |
| A test failed as soon as an agent made that robot better                                         | tests use a robot of their own                                                   |
| Paper made of splinters looked like needles, envelopes made of boxes like bricks                 | a flat `card`, and a [picture of every look](../reference/effect.md#draw)        |

Still weak, say the judges: a wide cut looks like a flat bar when it has no bright edge, and a jet of water leaves the nozzle when the arm kicks back.

## The wilder tools, and nobody told them

[The experiments](../reference/effect-experiments.md) are new: a ray that ends at a wall, sparks that bounce, smoke that parts. Do agents find them, and do they use them well? Five agents got a robot and a wish, as a player would write it. Nobody told them about the new tools: that is the job of the guide. After the first round the player said what was missing, and four of them went on.

| Robot     | The wish, in short                                       | Agent  | Minutes | What came out                                                                                           |
| --------- | -------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------------- |
| Lantern   | a finishing move with his lamp, and a real end           | small  | 8       | a ray out of the lamp room, a burn on the wall, panes that break                                        |
| Sekhem    | the power of the sun, for his big moment                 | medium | 9       | he gathers a small sun, a gold ray, a sun burnt into the wall, and sand when he falls                   |
| Caboose   | "an old steam engine but there is no steam", also a tank | small  | 14      | steam, a fire in the box, a locomotive on tracks, a boiler that bursts                                  |
| Fenwarden | "swamp stuff, plants, bites", one big special            | medium | 18      | a mouth of leaves out of the swamp that drinks in mud and water and snaps shut, mist that parts for him |
| Cadenza   | "I want to SEE the sound"                                | large  | 18      | four strings behind the bow, and the sand on the floor jumps into the real figure of a note             |

![Nine moments of a fight: he bows, sound runs out as strings, the blue armour sings and bursts, and the sand lies in a flower](../assets/cadenza-duel.jpg)

Cadenza's agent staged this fight by itself, to see its own hits. You can fight with all of them [in the arena](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/arena/index.html).

All five used the new tools in the end. The medium agent read about them for Fenwarden and first made everything from plain layers, and it was good: a tool that you may leave out. It took them when the player asked for a pull and for walls.

| We saw                                                                                               | So now                                                                                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| The boiler was a white wall for a second. The agent looked at the picture, and said "very bright"    | `shot` counts: "52% of the picture is nearly white, so nobody sees the robot". Our good effects have less than 12% |
| A ray in every colour had a white heart, and the agent found out why in the shader                   | `heat` of a beam says how white it is                                                                              |
| The picture of a ray showed the ray in the air, and a burn in the air                                | there is a wall: the ray ends there, the burn lies on it. `wall to:1,0,0` for what flies at it                     |
| The mouth was larger than the picture                                                                | `fx:launch@wide`                                                                                                   |
| "It has a memory", said the checker, and no page said what that is                                   | the message says it                                                                                                |
| "There is no effects/wolf-note.ts. There are:" and 140 names, for each one that was still to be made | one line, and how to make it                                                                                       |
| Eleven times: "the layer starts at 0.2 s, but the effect is over after 0.05 s"                       | the first example in the guide says it                                                                             |
| `"hit"` is his blow, and `["hit"]` is the move when he takes one                                     | the guide says it at that place                                                                                    |

Not mended yet: a ribbon has no speed of its own, so a wave that runs out from a stroke has to be made of dots.

## Five animals, five things

Five new authors had only the guide and the tools. Each took one creature and folded it into a thing: a dog into a mailbox, a bird into shears, an ox into a stove, a monster into a suitcase, a goat into a vase. 5 to 8 rounds of pictures each. Then two judges, who knew nothing, saw one picture of each and were asked what it is. 7 of 10 answers were right. The stove was a walking machine for one of them, and in the vase both still saw a goat: hooves, horns and round wool do not hide well.

| We saw                                                                                           | It was          | So we                                                                           |
| ------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------------- |
| "Start one of them earlier or later, or send it round." One author guessed about 20 times        | bad advice      | the forge tries small changes, and names one that helps                         |
| "Clean", after a script had tried 160 values: the clash of 15u was between two looks at the fold | **our bug**     | it looks twice as often                                                         |
| "Bring it 19u back", and the part was only 2u too wide                                           | bad advice      | past an edge of the mould, it says the short way                                |
| Armour with the name of a frame rod was called bare frame                                        | **our bug**     | the frame is known by what it is, not by its name                               |
| The lid opened 2u into the floor                                                                 | a missing check | what opens is checked too                                                       |
| A mould drawn round the creature as it stands was "clean", and nothing had folded                | a missing check | the joints must move, the mould is 5 plain solids, and the sheet shows it alone |

What the numbers still do not see: a slot between two blocks, a tip that pokes through a wall, a head that floats alone half way.

## The first wish from outside

A friend makes a strategy game and wrote us five sentences: a muddy green tractor by day, an armoured giant at night, with a glowing plow-blade, headlights for eyes and fire out of his exhausts. He must be a tank and an airplane too, and you must know him from above.

Three agents worked at the same time: one drew the body and both folds, one drew the parts, one made the effects. A fourth gave out the work, repaired the forge while they used it, and joined the pieces. That took 40 minutes, and the result is [Iron Plow](../reference/gallery.md).

<video src="../../iron-plow.mp4" poster="../../iron-plow/film.jpg" width="100%" controls muted playsinline></video>

Does it not play here? Open [the film](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/iron-plow.mp4).

**Take him for your game:** open [his page](https://tinnguyenhuuletrong.github.io/tiny-mecha-forge/play/index.html#iron-plow), then **Export**, and press a button. You get a zip with the models and his effects. [How to use it](../guides/use-in-a-game.md).

| Agent   | Time   | Tokens written | New to the cache | Read from the cache |
| ------- | ------ | -------------- | ---------------- | ------------------- |
| Body    | 38 min | 64,000         | 474,000          | 7.0 million         |
| Parts   | 34 min | 63,000         | 518,000          | 7.5 million         |
| Effects | 17 min | 46,000         | 310,000          | 5.2 million         |

More than half of the time an agent only waits for a tool. And their logs had this for us:

| We saw                                                                                                   | It was            | So we                                                                                                                   |
| -------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `inspect` crashed four times, for two of the three agents                                                | **our bug**       | fixed. And `bun run log` now counts crashes, and warnings that nobody can mend                                          |
| No picture showed what a player of a strategy game sees                                                  | a missing view    | `bun run shot <name> rts`, and `fx@rts` for effects                                                                     |
| Many lines for one cause: each finger that touches the hull had its own                                  | an unclear answer | one line for two limbs, with one step that was tried                                                                    |
| "Move it closer": closer to what, and how far?                                                           | bad advice        | the exact step, after trying it                                                                                         |
| "Clean", and in the film a person saw the blade cut through his shoulder. Up to 15u deep, in seven moves | **our bug**       | a weapon and the shoulder of its own arm were never compared. Now they are, and 15 older designs have a `look` line too |
| A wheel moved to the side did not move at all, and nothing said so. Two agents lost rounds to it         | **wrong docs**    | the page is right now, and `inspect` says that only z moves a wheel                                                     |
| A propeller cannot sit in the middle of a nose                                                           | a limit           | the page shows the way round it                                                                                         |
| Two agents wrote notes to each other in two different files, and waited                                  | our plan          | next time the file is there before they start                                                                           |

## The advice, tested without an agent

The checker says "tried, and it clears this pair". Is that true? An agent needs minutes for one answer. So a script asks: `bun run advice`. It takes a good robot and moves one part, or makes it bigger. It reads what `inspect` says, **does** it, and looks again. A seed chooses the cases, so you can run the same ones again.

```text
   a good robot --> one part moved --> inspect --> do what it says --> inspect again
                    (the seed says                                     the clash is gone?
                     which, and how far)                               is there a new fault?
```

Of 800 broken robots, 77 got tried advice that the script could follow. The clash was always gone. But was the robot better?

|                                           | Seed 1: we mended the checker with these | Seed 2: cases it had never seen |
| ----------------------------------------- | ---------------------------------------- | ------------------------------- |
| Cases with tried advice                   | 34                                       | 43                              |
| First line followed, no new fault: before | 25                                       | 37                              |
| The same, after                           | **31**                                   | **39**                          |
| Every tried line followed at once: before | 23                                       | 35                              |
| The same, after                           | **31**                                   | **39**                          |

| We saw                                                                                                           | So we                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| "Move the mask 4u up." The clash was gone, and the eyes were inside the mask                                     | advice never pushes a part into the others                                                                     |
| One shoulder met three things and got three moves. An agent in a hurry makes all three, and nobody tried the sum | one move for all of them. If there is none: one move, and the other lines say "do that first, then look again" |

Seven cases are still wrong: the move opens a seam, shows the inner head, or cuts something in the other form. The script finds them, so the next person can start there.

## Be careful with these results

- One run for each job. Another run can be better or worse. The upgrade set got more lines in round 4, because the claws are bigger.
- In the trial with effects the later version came from an agent that had practised. So the marks show the harness **and** the practice.
- The script for advice breaks robots in two ways only: it moves a part, or makes it bigger. An agent finds more ways.
- The marks come from one judge at a time. Two judges differ by a few points, so 67 and 68 are the same.

## Do it yourself

1. Copy the project to a new folder.
2. Start an agent there with a short job. Tell it to use only the docs, and to say when the docs fail.
3. Read its log: `bun run log <file.jsonl>` gives the time, the tokens and the messages that came back. Look for: errors that come back, source files it opened, things it tried twice.
4. For each one ask: _what could the harness have said, so this did not happen?_
