// How the cards of a film look: who said what, the pictures, the clock and the numbers. The stories are in stories.ts.
type Who = "person" | "agent" | "harness";
export interface Scene {
  /** Seconds on screen. */
  time: number;
  /** The minute of the log. */
  minute: number;
  /** In the last scene: the minute in which all was done. */
  till?: number;
  head: string;
  /** Who says what, and after how many seconds. */
  cards: [at: number, Who, string][];
  /** A picture that the agent saw: from which second, the file, which cell of how many, and what to call it. */
  pictures?: [at: number, file: string, cell: number, of: number, label: string][];
  /** So far: faults that the checker names (left out: not shown), pictures opened, thousands of tokens written. */
  faults?: number | "?";
  /** After how many seconds the checker names none. */
  clean?: number;
  looks: number;
  wrote: number;
}
export interface Story {
  /** Two lines for the title, and two smaller ones. */
  title: [string, string, string, string];
  names: Record<Who, string>;
  scenes: Scene[];
  /** The name of the robot, and two lines about it. */
  finale: [string, string, string];
  /** The last card. With `pair` it compares two robots: a picture with both, and a second value in each row. */
  costs: { title: string; notes: string[]; rows: string[][]; pair?: string };
}
/** Seconds that the title stands, and that the cards of a story cover the robot. */
export const TITLE = 3;
export const cardTime = (story: Story) => story.scenes.reduce((n, s) => n + s.time, 0);

const [INK, PAPER, SOFT, QUIET, WALL, RED] = ["#1a1c22", "#fffdf7", "#ece7da", "#5c584d", "#f3c64e", "#b0401a"],
  [LEFT, RIGHT, BOX] = [56, 1224, 520];
const sans = (size: number, weight = 700) => `${weight} ${size}px "Archivo", sans-serif`,
  mono = (size: number, weight = 400) => `${weight} ${size}px "Geist Mono", monospace`;

/** Draws the film at `t` seconds on top of the robot. `end` is when the costs come. */
export function drawCards(c: CanvasRenderingContext2D, story: Story, t: number, end: number, pictures: Record<string, ImageBitmap>) {
  const { scenes, title, finale, costs } = story,
    minutes = Math.floor(scenes.at(-1)!.till ?? scenes.at(-1)!.minute);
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
    say(title[0], LEFT, 290, sans(76, 800));
    say(title[1], LEFT, 366, sans(56, 800));
    say(title[2], LEFT, 430, sans(26, 500));
    say(title[3], LEFT, 464, sans(26, 500));
    return;
  }
  if (t >= end && costs.pair) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, 1280, 720);
    say(costs.title, LEFT, 84, sans(40, 800));
    costs.notes.forEach((note, i) => say(note, LEFT, 130 + i * 28, sans(20, 500), QUIET));
    ["With the harness", "Without"].forEach((name, i) => {
      const x = 440 + i * 404;
      say(name, x, 60, sans(24));
      box(x, 78, 380, 280, "#7fb2e0");
      c.drawImage(pictures[costs.pair!]!, i * 648, 0, 640, 640, x + 50, 78, 280, 280);
    });
    costs.rows.forEach(([what, ours, plain], i) => {
      const y = 402 + i * 44;
      c.fillStyle = SOFT;
      c.fillRect(LEFT, y + 13, RIGHT - LEFT, 2);
      say(what!, LEFT, y, sans(20, 500), QUIET);
      say(ours!, 440, y, sans(26));
      if (plain) say(plain, 844, y, sans(26));
    });
    return;
  }
  if (t >= end) {
    box(LEFT, 76, 500, 160 + costs.rows.length * 56, PAPER);
    say(costs.title, LEFT + 32, 140, sans(38, 800));
    costs.rows.forEach(([what, n], i) => {
      const y = 200 + i * 56;
      c.fillStyle = SOFT;
      c.fillRect(LEFT + 32, y - 36, 436, 2);
      say(what!, LEFT + 32, y, sans(22, 500), QUIET);
      say(n!, LEFT + 468, y, sans(26), INK, "right");
    });
    return;
  }
  if (t >= TITLE + cardTime(story)) {
    say(finale[0], LEFT, 330, sans(96, 800));
    say(finale[1], LEFT, 384, sans(26, 500));
    say(finale[2], LEFT, 418, sans(26, 500));
    return;
  }
  let s = t - TITLE,
    k = 0;
  while (s >= scenes[k]!.time) s -= scenes[k++]!.time;
  const now = scenes[k]!,
    was = scenes[k - 1] ?? { ...now, faults: 0, looks: 0, wrote: 0 };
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
    say(story.names[who], LEFT + 24, y + 32, sans(15), dark ? "#c9c3b4" : INK);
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
    X = (minute: number) => LEFT + (minute / minutes) * (RIGHT - LEFT);
  c.fillStyle = SOFT;
  c.fillRect(LEFT, 620, RIGHT - LEFT, 6);
  c.fillStyle = RED;
  c.fillRect(LEFT, 620, X(to(was.minute, now.minute)) - LEFT, 6);
  const faults = s >= (now.clean ?? Infinity) ? 0 : now.faults;
  const counters: [string, string][] = [
    [String(Math.floor(to(was.minute, now.minute))), `of ${minutes} minutes`],
    [String(faults), "faults named by the checker"],
    [String(Math.round(to(was.looks, now.looks))), "pictures opened"],
    [`${Math.round(to(was.wrote, now.wrote))},000`, "tokens written"],
  ];
  counters.forEach(([n, what], i) => {
    if (i === 1 && faults === undefined) return;
    const x = [LEFT, 300, 680, 960][i]!;
    say(n, x, 680, sans(34, 800), i === 1 && faults ? RED : INK);
    const w = c.measureText(n).width;
    say(what, x + w + 10, 680, sans(18, 500), QUIET);
  });
}
