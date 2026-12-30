// The stories of the films with cards. All words and numbers are from the logs of the agents.
import type { Story } from "./cards.ts";

/** docs/how-it-works/journey.md tells it in words. */
export const TOCSIN: Story = {
  title: ["One robot,", "minute by minute", "The real log of an AI agent.", "21 minutes of work, made short."],
  names: { person: "THE PERSON", agent: "THE AGENT", harness: "THE HARNESS" },
  scenes: [
    {
      time: 4,
      minute: 0,
      head: "One sentence",
      cards: [
        [0.2, "person", "create a model inspired by this picture"],
        [1.6, "agent", "(opens the picture, the skill, the blueprint and some finished robots)"],
      ],
      faults: 0,
      looks: 4,
      wrote: 8,
    },
    {
      time: 6,
      minute: 3.6,
      head: "It writes a robot as code",
      cards: [
        [
          0.2,
          "agent",
          `// The comb: an axe head let into the crown,
// its edge to the sky, leaning back.
const comb = axe({ length: 27, neck: 17,
  flare: 39, thick: 7, thin: 1, bulge: 9, curve: 1.7 });

// Shoulder: the axe faces the front,
// its edge out and up.
const bit = axe({ length: 25, neck: 14,
  flare: 29, thick: 17, thin: 1.4, bulge: 5, curve: 2 });`,
        ],
      ],
      faults: 0,
      looks: 4,
      wrote: 26,
    },
    {
      time: 7,
      minute: 4,
      head: "Three shapes have holes",
      cards: [
        [0.2, "harness", `error "field": the mesh is not closed (near [-6.9, 3.5, 11.1] you can look into it from outside). Close its ends...`],
        [4, "agent", "- [x, y, 0]\n+ [x, y, side * 0.2]"],
      ],
      pictures: [[0, "rounds", 0, 3, "the first draft"]],
      faults: 3,
      looks: 5,
      wrote: 26,
    },
    {
      time: 5,
      minute: 5,
      head: "Our checker crashes",
      cards: [
        [0.2, "harness", "TypeError: undefined is not an object (evaluating 'c.spots[i]')"],
        [2.2, "agent", "inspect crashed inside the harness, so I'll note that. First the picture, then the crash."],
      ],
      pictures: [[0, "rounds", 0, 3, "the first draft"]],
      faults: "?",
      looks: 6,
      wrote: 33,
    },
    {
      time: 8,
      minute: 6,
      head: "It plays all 12 moves",
      cards: [
        [
          0.2,
          "harness",
          `In "boost" at 0.75s, "hatband" cuts 8.4u into "ladder'". Add [4, 0, 0] to the "pos" of "ladder": tried, and it clears this pair in every clip.`,
        ],
        [4.8, "agent", "- pos: [2, -10, -3]\n+ pos: [5.5, -10, -4.5]"],
      ],
      pictures: [
        [0, "rounds", 0, 3, "before"],
        [5.6, "rounds", 1, 3, "after"],
      ],
      faults: 11,
      looks: 8,
      wrote: 35,
    },
    {
      time: 9.5,
      minute: 8,
      head: "It looks. No check named these",
      cards: [
        [
          0.2,
          "agent",
          "The shield edge weaves through its plate, the helmet badge floats, the hatband breaks at the ridges and the waist is muddled.",
        ],
      ],
      pictures: [
        [0, "shield", 0, 2, "the shield, before"],
        [2.6, "shield", 1, 2, "after"],
        [4, "hatband", 0, 2, "the hatband, before"],
        [5.4, "hatband", 1, 2, "after"],
        [6.8, "waist", 0, 2, "the waist, before"],
        [8.1, "waist", 1, 2, "after"],
      ],
      faults: 6,
      looks: 13,
      wrote: 40,
    },
    {
      time: 7,
      minute: 12,
      head: "The last one",
      cards: [
        [
          0.2,
          "harness",
          `In "run" at 0.45s, "gauntlet" cuts 4.8u into "sideskirt". Add [1, 0, 0] to the "pos" of "gauntlet": tried, and it clears this pair in every clip.`,
        ],
        [4, "agent", "+ pos: [1, 0, 0],"],
        [5.2, "harness", "mech tocsin: clean"],
      ],
      pictures: [[0, "rounds", 1, 3, "on the way"]],
      faults: 1,
      clean: 5.2,
      looks: 19,
      wrote: 45,
    },
    {
      time: 6.5,
      minute: 14,
      head: "Clean is not good yet",
      cards: [
        [0.2, "agent", "One flaw inspect didn't report: the red knee axes stab through the front skirts in walk and run."],
        [3.4, "agent", "- pos: [0, -3, 7]\n+ pos: [0, -7.4, 7.4]"],
      ],
      pictures: [
        [0, "knee", 0, 2, "the knee, before"],
        [4.2, "knee", 1, 2, "after"],
      ],
      faults: 0,
      looks: 24,
      wrote: 46,
    },
    {
      time: 7,
      minute: 17,
      till: 21,
      head: "The real game files",
      cards: [
        [0.2, "harness", "(fail) game files are closed: every edge has a face on both sides"],
        [2, "agent", "The shield's two halves share an end face, and the game export's low-poly step tears it. I'll overlap them instead."],
        [5, "harness", "39 pass, 0 fail"],
      ],
      pictures: [[0, "rounds", 2, 3, "done"]],
      faults: 1,
      clean: 5,
      looks: 28,
      wrote: 50,
    },
  ],
  finale: ["Tocsin", "A fire captain. All 12 moves work,", "and every plate can break off."],
  // The second agent had the same photo and model, an empty folder and a long prompt.
  costs: {
    title: "What it cost",
    notes: [
      "The same photo and model.",
      "One run each. The one",
      "without has more small",
      "details and paint. It also",
      "had to build its own",
      "skeleton, moves and checker.",
    ],
    rows: [
      ["Time", "21 minutes", "65 minutes"],
      ["Tokens written", "50,000", "231,000"],
      ["Tokens read, new", "215,000", "468,000"],
      ["Read again, from the cache", "4,100,000", "13,000,000"],
      ["Game file, one mesh", "0.9 MB", "8.7 MB"],
      ["Holes in the mesh", "0", "0"],
    ],
    pair: "pair",
  },
};
