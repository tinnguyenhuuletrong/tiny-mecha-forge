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

/** The film of docs/guides/make-with-ai.md. The words in brackets tell what the agent did, all others are quotes. */
export const TET: Story = {
  title: ["A robot for Tết", "from one sentence", "A real chat with an AI agent.", "35 minutes of work, made short."],
  names: { person: "YOU", agent: "YOUR AI", harness: "THE TOOLS" },
  scenes: [
    {
      time: 4.5,
      minute: 0,
      head: "You ask",
      cards: [
        [0.2, "person", "Then make me a new robot: a Vietnam Lunar New Year robot."],
        [2, "agent", "(clones the project, reads the guide, looks at the other robots)"],
      ],
      looks: 3,
      wrote: 1,
    },
    {
      time: 7,
      minute: 3,
      head: "It has an idea",
      cards: [
        [
          0.2,
          "agent",
          "The lion of the lion dance on New Year's Eve: at midnight he wakes, plants the bamboo pole at the gate, and lets no bad luck in until the seventh day. His heart is a drum. He carries yellow mai from the South and pink peach from the North, so it is Tết in every home.",
        ],
      ],
      looks: 3,
      wrote: 20,
    },
    {
      time: 5,
      minute: 4,
      head: "The first draft",
      cards: [
        [0.2, "harness", "mech giao-thua: builds, 16 warning(s)"],
        [1.8, "harness", `"collarcloth" hardly touches "saddle": there is up to 5.0u of air behind it.`],
      ],
      pictures: [[0, "steps", 0, 4, "minute 4"]],
      looks: 4,
      wrote: 27,
    },
    {
      time: 5,
      minute: 5,
      head: "He looks angry. At Tết?",
      cards: [[0.6, "agent", "(looks at the picture, and gives him round eyes and an open smile)"]],
      pictures: [
        [0, "face", 0, 2, "before"],
        [2.4, "face", 1, 2, "after"],
      ],
      looks: 5,
      wrote: 36,
    },
    {
      time: 6.5,
      minute: 7,
      head: "The flowers are in the way",
      cards: [
        [0.2, "harness", `In "slash" at 0.26s, "cay-neu/crackers" cuts 11.0u into "daobranch".`],
        [3, "agent", "(moves the branches back and up, until nothing touches in all 12 moves)"],
      ],
      pictures: [
        [0, "steps", 1, 4, "minute 5"],
        [4.4, "steps", 2, 4, "minute 12"],
      ],
      looks: 9,
      wrote: 43,
    },
    {
      time: 6,
      minute: 21,
      head: "Ready",
      cards: [
        [0.2, "harness", "mech giao-thua: clean"],
        [1.2, "agent", "Chúc mừng năm mới! Your robot is ready. His name is Giao Thừa, after the midnight when the old year ends."],
      ],
      pictures: [[0, "steps", 2, 4, "Giao Thừa"]],
      looks: 23,
      wrote: 62,
    },
    {
      time: 8.5,
      minute: 22,
      head: "Now you look",
      cards: [
        [
          0.2,
          "person",
          "Wow, I love him! One thing: a real cây nêu is a tall pole, and his looks like a short spear. It also covers his smile when he walks. Can you make it much taller, with a red lantern hanging near the top?",
        ],
      ],
      pictures: [[0, "walk", 0, 2, "walk"]],
      looks: 23,
      wrote: 62,
    },
    {
      time: 6,
      minute: 35,
      head: "And it listens",
      cards: [[0.2, "agent", "You were right, a cây nêu should be tall! Here he is again, with a real one."]],
      pictures: [
        [0, "walk", 0, 2, "before"],
        [1.6, "walk", 1, 2, "after"],
      ],
      looks: 35,
      wrote: 91,
    },
  ],
  finale: ["Giao Thừa", "The lion of Tết. He walks, runs, jumps,", "and his lantern never touches the floor."],
  costs: {
    title: "What it took",
    notes: [],
    rows: [
      ["You wrote", "2 messages"],
      ["Code you wrote", "0 lines"],
      ["Time", "35 minutes"],
      ["Pictures it looked at", "35"],
      ["Tokens written", "91,000"],
    ],
  },
};
