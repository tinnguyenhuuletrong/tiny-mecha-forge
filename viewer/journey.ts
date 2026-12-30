// The cards of the film "journey": what an agent wrote, what the harness said, and the numbers. All texts and numbers are from its log.
// docs/how-it-works/journey.md tells the same story in words.
type Who = "person" | "agent" | "harness";
interface Scene {
  /** Seconds on screen. */
  time: number;
  /** The minute of the log. */
  minute: number;
  head: string;
  /** Who says what, and after how many seconds. */
  cards: [at: number, Who, string][];
  /** A picture that the agent saw: from which second, the file, which cell of how many, and what to call it. */
  pictures?: [at: number, file: string, cell: number, of: number, label: string][];
  /** So far: faults that the checker names, pictures opened, thousands of tokens written. */
  faults: number | "?";
  /** After how many seconds the checker names none. */
  clean?: number;
  looks: number;
  wrote: number;
}
export const TITLE = 3;
const SCENES: Scene[] = [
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
      [0.2, "agent", "The shield edge weaves through its plate, the helmet badge floats, the hatband breaks at the ridges and the waist is muddled."],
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
];
/** The same photo and the same model. The second agent had an empty folder and a long prompt. */
const STATS: [what: string, withHarness: string, without: string][] = [
  ["Time", "21 minutes", "65 minutes"],
  ["Tokens written", "50,000", "231,000"],
  ["Tokens read, new", "215,000", "468,000"],
  ["Read again, from the cache", "4,100,000", "13,000,000"],
  ["Game file, one mesh", "0.9 MB", "8.7 MB"],
  ["Holes in the mesh", "0", "0"],
];
/** Seconds that the cards cover the robot. */
export const CARDS = SCENES.reduce((n, s) => n + s.time, 0);

const [INK, PAPER, SOFT, QUIET, WALL, RED] = ["#1a1c22", "#fffdf7", "#ece7da", "#5c584d", "#f3c64e", "#b0401a"],
  [LEFT, RIGHT, BOX] = [56, 1224, 520],
  NAME: Record<Who, string> = { person: "THE PERSON", agent: "THE AGENT", harness: "THE HARNESS" };
const sans = (size: number, weight = 700) => `${weight} ${size}px "Archivo", sans-serif`,
  mono = (size: number, weight = 400) => `${weight} ${size}px "Geist Mono", monospace`;

/** Draws the film at `t` seconds on top of the robot. `end` is when the numbers come. */
export function drawCards(c: CanvasRenderingContext2D, t: number, end: number, pictures: Record<string, ImageBitmap>) {
  const say = (text: string, x: number, y: number, font: string, color = INK, align: CanvasTextAlign = "left") => {
    Object.assign(c, { font, fillStyle: color, textAlign: align });
    c.fillText(text, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fill();
  };
  if (t < TITLE) {
    say("One robot,", LEFT, 290, sans(76, 800));
    say("minute by minute", LEFT, 366, sans(56, 800));
    say("The real log of an AI agent.", LEFT, 430, sans(26, 500));
    say("21 minutes of work, made short.", LEFT, 464, sans(26, 500));
    return;
  }
  if (t >= end) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, 1280, 720);
    say("What it cost", LEFT, 84, sans(40, 800));
    say("The same photo and model.", LEFT, 130, sans(20, 500), QUIET);
    say("One run each.", LEFT, 158, sans(20, 500), QUIET);
    ["With the harness", "Without"].forEach((name, i) => {
      const x = 440 + i * 404;
      say(name, x, 60, sans(24));
      box(x, 78, 380, 280, "#7fb2e0");
      c.drawImage(pictures["pair"]!, i * 648, 0, 640, 640, x + 50, 78, 280, 280);
    });
    STATS.forEach(([what, ours, plain], i) => {
      const y = 402 + i * 44;
      c.fillStyle = SOFT;
      c.fillRect(LEFT, y + 13, RIGHT - LEFT, 2);
      say(what, LEFT, y, sans(20, 500), QUIET);
      say(ours, 440, y, sans(26));
      say(plain, 844, y, sans(26));
    });
    say("The one without has more small details and paint. It also had to build its own skeleton, moves and checker.", LEFT, 688, sans(20, 500));
    return;
  }
  if (t >= TITLE + CARDS) {
    say("Tocsin", LEFT, 330, sans(96, 800));
    say("A fire captain. All 12 moves work,", LEFT, 384, sans(26, 500));
    say("and every plate can break off.", LEFT, 418, sans(26, 500));
    return;
  }
  let s = t - TITLE,
    k = 0;
  while (s >= SCENES[k]!.time) s -= SCENES[k++]!.time;
  const now = SCENES[k]!,
    was = SCENES[k - 1] ?? { ...now, faults: 0, looks: 0, wrote: 0 };
  c.fillStyle = PAPER;
  c.fillRect(0, 0, 1280, 720);

  say(`Minute ${Math.floor(now.minute)}`, LEFT, 84, sans(24), RED);
  say(now.head, LEFT, 126, sans(40, 800));

  // What was said, one card under the other.
  const wide = now.pictures ? 600 : RIGHT - LEFT;
  let y = 160;
  for (const [at, who, text] of now.cards) {
    if (s < at) break;
    const size = now.pictures ? 20 : 28,
      line = size * 1.5,
      dark = who === "harness",
      rows: string[] = [];
    c.font = mono(size);
    for (const part of text.split("\n")) {
      let row = "";
      for (const word of part.split(/(?<= )/)) {
        if (row && c.measureText((row + word).trimEnd()).width > wide - 48) {
          rows.push(row);
          row = "";
        }
        row += word;
      }
      rows.push(row);
    }
    box(LEFT, y, wide, rows.length * line + 62, dark ? INK : who === "agent" ? WALL : SOFT);
    say(NAME[who], LEFT + 24, y + 32, sans(15), dark ? "#c9c3b4" : INK);
    // The harness answers at once. A person and an agent write.
    let left = dark ? Infinity : (s - at) * 110;
    rows.forEach((row, i) => {
      if (left > 0) say(row.slice(0, left), LEFT + 24, y + 62 + i * line, mono(size), dark ? PAPER : INK);
      left -= row.length;
    });
    y += rows.length * line + 78;
  }

  const shown = now.pictures?.findLast(([at]) => s >= at);
  if (shown) {
    const [, file, cell, of, label] = shown,
      p = pictures[file]!,
      w = (p.width - 8 * (of - 1)) / of,
      side = Math.min(w, p.height),
      x = RIGHT - BOX;
    c.save();
    c.beginPath();
    c.roundRect(x, 60, BOX, BOX, 10);
    c.clip();
    c.drawImage(p, cell * (w + 8) + (w - side) / 2, (p.height - side) / 2, side, side, x, 60, BOX, BOX);
    c.restore();
    c.font = sans(20);
    box(x + 16, 76, c.measureText(label).width + 28, 38, PAPER);
    say(label, x + 30, 102, sans(20));
  }

  // The clock and the counters run to where this scene ends.
  const run = Math.min(1, s / 1.2),
    to = (a: number, b: number) => a + (b - a) * run,
    X = (minute: number) => LEFT + (minute / 21) * (RIGHT - LEFT);
  c.fillStyle = SOFT;
  c.fillRect(LEFT, 620, RIGHT - LEFT, 6);
  c.fillStyle = RED;
  c.fillRect(LEFT, 620, X(to(was.minute, now.minute)) - LEFT, 6);
  const faults = s >= (now.clean ?? Infinity) ? 0 : now.faults;
  const counters: [string, string][] = [
    [String(Math.floor(to(was.minute, now.minute))), "of 21 minutes"],
    [String(faults), "faults named by the checker"],
    [String(Math.round(to(was.looks, now.looks))), "pictures opened"],
    [`${Math.round(to(was.wrote, now.wrote))},000`, "tokens written"],
  ];
  counters.forEach(([n, what], i) => {
    const x = [LEFT, 300, 680, 960][i]!;
    say(n, x, 680, sans(34, 800), i === 1 && faults ? RED : INK);
    const w = c.measureText(n).width;
    say(what, x + w + 10, 680, sans(18, 500), QUIET);
  });
}
