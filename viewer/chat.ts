// A film that looks like a chat with an AI agent. The person types, the agent works and answers, pictures lie side by side.
import { TITLE } from "./cards.ts";
export type Line = { /** Seconds until the next line comes. */ time: number; /** The minute of the log. */ minute: number } & (
  | { me: string; /** The start of the message, which was pasted and not typed. */ pasted?: string }
  | { ai: string }
  /** What the agent did, in our words. With `quote`: its own words in the file it wrote. */
  | { did: string; quote?: string }
  /** What the tools answered. */
  | { tool: string; good?: true }
  | { picture: string; label: string }
  | { before: string; after: string; labels: [string, string] }
);
export interface Chat {
  /** Two lines for the title and two smaller ones, for the first seconds. */
  title: [string, string, string, string];
  name: string;
  lines: Line[];
  /** The name of the robot, and what he cost. */
  finale: { name: string; facts: [string, string][] };
}
/** A whole run of an agent, docs/guides/make-with-ai.md. Everything in "me", "ai", "quote" and "tool" is copied from the log. */
export const TET: Chat = {
  title: [
    "A robot for Tết",
    "from one sentence",
    "A real run of an AI agent. 35 minutes, made short.",
    "The person was an AI too. The tall pole was redrawn later.",
  ],
  name: "Your AI agent",
  lines: [
    {
      time: 5.6,
      minute: 0,
      pasted:
        "Clone https://github.com/tinnguyenhuuletrong/tiny-mecha-forge and go into the folder. Read README.md and follow the part for AI agents. Install what it needs. ",
      me: "Then make me a new robot: a Vietnam Lunar New Year robot.",
    },
    { time: 1.8, minute: 1, did: "Read the guide, looked at other robots" },
    {
      time: 6,
      minute: 3,
      did: "Wrote the first robot",
      quote:
        "The lion of the lion dance on New Year's Eve: at midnight he wakes, plants the bamboo pole at the gate, and lets no bad luck in until the seventh day. His heart is a drum.",
    },
    { time: 4, minute: 4, picture: "draft", label: "First draft" },
    { time: 2.2, minute: 5, did: "Looked at the picture: he is angry. Changed the face" },
    { time: 5, minute: 5, before: "face-before", after: "face-after", labels: ["BEFORE  angry", "AFTER  friendly"] },
    { time: 3.4, minute: 7, tool: 'In "slash" at 0.26s, "cay-neu/crackers" cuts 11.0u into "daobranch".' },
    { time: 3.2, minute: 12, did: "The firecrackers cut through his flowers. Moved them, and tried all 12 moves" },
    { time: 1.6, minute: 21, tool: "mech giao-thua: clean", good: true },
    { time: 3.2, minute: 21, ai: "Chúc mừng năm mới! Your robot is ready. His name is Giao Thừa, after the midnight when the old year ends." },
    { time: 3.6, minute: 21, picture: "ready", label: "Giao Thừa" },
    {
      time: 9,
      minute: 22,
      me: "Wow, I love him! One thing: a real cây nêu is a tall pole, and his looks like a short spear. It also covers his smile when he walks. Can you make it much taller, with a red lantern hanging near the top?",
    },
    { time: 2.4, minute: 34, did: "Made a new pole, and looked at him in all 12 moves" },
    { time: 2.6, minute: 35, ai: "You were right, a cây nêu should be tall! Here he is again, with a real one." },
    { time: 6.5, minute: 35, before: "walk-before", after: "walk-after", labels: ["BEFORE  hidden smile", "AFTER  tall pole, red lantern"] },
  ],
  finale: {
    name: "Giao Thừa",
    facts: [
      ["2", "messages"],
      ["0", "lines of code from you"],
      ["35", "minutes"],
    ],
  },
};
export const chatTime = (chat: Chat) => chat.lines.reduce((n, l) => n + l.time, 0);

const [INK, PAPER, BUBBLE, LINE, QUIET, RED, GREEN] = ["#1f1e1b", "#faf9f5", "#ece8dc", "#dcd7c9", "#6d6a60", "#c0532f", "#3c7a4a"],
  // The column of the chat, and the window it scrolls in.
  [LEFT, RIGHT, TOP, BOTTOM] = [110, 1170, 72, 606],
  WIDE = RIGHT - LEFT,
  TYPING = 62; // letters in a second
const sans = (size: number, weight = 500) => `${weight} ${size}px "Archivo", sans-serif`,
  serif = (size: number) => `400 ${size}px "Source Serif", serif`,
  mono = (size: number) => `400 ${size}px "Geist Mono", monospace`;
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** Draws the chat at `t` seconds, 1280 x 720. Before and after it, only words on top of the robot. */
export function drawChat(c: CanvasRenderingContext2D, chat: Chat, t: number, pictures: Record<string, ImageBitmap>) {
  const say = (text: string, x: number, y: number, font: string, color = INK, align: CanvasTextAlign = "left") => {
    Object.assign(c, { font, fillStyle: color, textAlign: align });
    c.fillText(text, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, color: string, round = 16, border = "") => {
    c.beginPath();
    c.roundRect(x, y, w, h, round);
    c.fillStyle = color;
    c.fill();
    if (border) Object.assign(c, { strokeStyle: border, lineWidth: 1.5 }).stroke();
  };
  const wrap = (text: string, font: string, wide: number) => {
    c.font = font;
    const rows = [""];
    for (const word of text.split(/(?<= )/)) {
      if (rows.at(-1) && c.measureText((rows.at(-1) + word).trimEnd()).width > wide) rows.push("");
      rows[rows.length - 1] += word;
    }
    return rows;
  };
  const photo = (name: string, label: string, x: number, y: number, w: number, h: number, color: string) => {
    const p = pictures[name]!,
      cut = (p.width * h) / w;
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, 14);
    c.clip();
    c.drawImage(p, 0, (p.height - cut) / 2, p.width, cut, x, y, w, h);
    c.restore();
    const font = sans(24, 700);
    c.font = font;
    box(x + 14, y + h - 58, c.measureText(label).width + 32, 44, color, 22);
    say(label, x + 30, y + h - 27, font, "#fff");
  };

  if (t < TITLE) {
    const [a, b, d, e] = chat.title;
    say(a, 56, 290, sans(76, 800));
    say(b, 56, 366, sans(56, 800));
    say(d, 56, 430, sans(28));
    say(e, 56, 466, sans(28));
    return;
  }
  if (t >= TITLE + chatTime(chat)) {
    say(chat.finale.name, 56, 270, sans(96, 800));
    chat.finale.facts.forEach(([n, what], i) => {
      say(n, 56, 350 + i * 58, sans(48, 800));
      const w = c.measureText(n).width;
      say(what, 56 + w + 14, 350 + i * 58, sans(30));
    });
    return;
  }

  /** Every line: when it shows, how high it is, and how to draw it `s` seconds after that. */
  let clock = TITLE,
    minute = 0,
    draft: string | null = null;
  const blocks: { at: number; high: number; draw: (y: number, s: number) => void }[] = [];
  for (const line of chat.lines) {
    if (t < clock) break;
    minute = line.minute;
    let at = clock;
    clock += line.time;
    if ("me" in line) {
      const all = (line.pasted ?? "") + line.me,
        typed = Math.max(0, t - at - 0.5) * TYPING;
      at += 0.5 + line.me.length / TYPING + 0.4;
      if (t < at) {
        draft = all.slice(0, (line.pasted?.length ?? 0) + typed);
        break;
      }
      const font = sans(26),
        rows = wrap(all, font, 720),
        w = Math.max(...rows.map((r) => c.measureText(r).width)) + 52;
      blocks.push({
        at,
        high: rows.length * 37 + 62,
        draw: (y) => {
          box(RIGHT - w, y, w, rows.length * 37 + 34, BUBBLE, 22);
          rows.forEach((r, i) => say(r, RIGHT - w + 26, y + 44 + i * 37, font));
        },
      });
    } else if ("ai" in line) {
      const font = serif(32),
        rows = wrap(line.ai, font, WIDE);
      blocks.push({
        at,
        high: rows.length * 44 + 24,
        draw: (y, s) => {
          let left = s * 90;
          rows.forEach((r, i) => {
            if (left > 0) say(r.slice(0, left), LEFT, y + 32 + i * 44, font);
            left -= r.length;
          });
        },
      });
    } else if ("did" in line) {
      const font = serif(28),
        rows = line.quote ? wrap(`“${line.quote}”`, font, WIDE - 40) : [];
      blocks.push({
        at,
        high: 46 + rows.length * 40 + 16,
        draw: (y, s) => {
          // A dot while it works, a tick when it is done.
          const done = s > 0.7;
          c.beginPath();
          c.arc(LEFT + 11, y + 20, done ? 11 : 7 + 3 * Math.sin(s * 14), 0, 7);
          c.fillStyle = done ? QUIET : RED;
          c.fill();
          if (done) {
            c.beginPath();
            c.moveTo(LEFT + 6, y + 20);
            c.lineTo(LEFT + 10, y + 24);
            c.lineTo(LEFT + 16.5, y + 16);
            Object.assign(c, { strokeStyle: PAPER, lineWidth: 2.4 }).stroke();
          }
          say(line.did, LEFT + 36, y + 29, sans(26), QUIET);
          if (rows.length) box(LEFT + 10, y + 52, 3, rows.length * 40 - 6, LINE, 1);
          rows.forEach((r, i) => say(r, LEFT + 36, y + 78 + i * 40, font));
        },
      });
    } else if ("tool" in line) {
      const font = mono(23),
        rows = wrap(line.tool, font, WIDE - 90);
      blocks.push({
        at,
        high: rows.length * 34 + 54,
        draw: (y) => {
          box(LEFT, y, WIDE, rows.length * 34 + 34, "#fff", 14, LINE);
          box(LEFT, y, 8, rows.length * 34 + 34, line.good ? GREEN : RED, 4);
          rows.forEach((r, i) => say(r, LEFT + 34, y + 42 + i * 34, font, line.good ? GREEN : INK));
        },
      });
    } else if ("picture" in line) {
      blocks.push({ at, high: 484, draw: (y) => photo(line.picture, line.label, LEFT, y, 520, 460, INK) });
    } else {
      const w = (WIDE - 20) / 2;
      blocks.push({
        at,
        high: 490,
        draw: (y, s) => {
          photo(line.before, line.labels[0], LEFT, y, w, 466, QUIET);
          c.save();
          c.globalAlpha *= ease((s - 0.7) / 0.4); // first the old one, then the new one beside it. Both stay
          photo(line.after, line.labels[1], LEFT + w + 20, y, w, 466, RED);
          c.restore();
        },
      });
    }
  }

  c.fillStyle = PAPER;
  c.fillRect(0, 0, 1280, 720);
  // The newest line pushes the chat up.
  const total = (n: number) => Math.max(0, blocks.slice(0, n).reduce((sum, b) => sum + b.high, 24) - (BOTTOM - TOP)),
    newest = blocks.at(-1),
    was = total(blocks.length - 1),
    up = newest ? was + (total(blocks.length) - was) * ease((t - newest.at) / 0.5) : 0;
  c.save();
  c.beginPath();
  c.rect(0, TOP, 1280, BOTTOM - TOP);
  c.clip();
  let y = TOP + 24 - up;
  for (const b of blocks) {
    c.globalAlpha = ease((t - b.at) / 0.3);
    if (y + b.high > TOP) b.draw(y, t - b.at);
    y += b.high;
  }
  c.restore();

  // The bar on top, with the clock of the real run.
  c.fillStyle = PAPER;
  c.fillRect(0, 0, 1280, TOP);
  c.fillStyle = LINE;
  c.fillRect(0, TOP - 1, 1280, 1.5);
  say(chat.name, LEFT, 45, sans(24, 700));
  const last = chat.lines.at(-1)!.minute,
    text = `minute ${minute} of ${last}`;
  say(text, RIGHT, 45, sans(24, 700), RED, "right");
  c.fillStyle = RED;
  c.fillRect(0, TOP - 3, (1280 * minute) / last, 3);

  // The box to write in. A long message shows its last two rows.
  box(LEFT - 10, 618, WIDE + 20, 88, "#fff", 24, LINE);
  const rows = draft === null ? [] : wrap(draft, sans(24), WIDE - 110).slice(-2);
  if (draft === null) say("Write a message…", LEFT + 18, 671, sans(24), "#a5a196");
  rows.forEach((r, i) => say(r, LEFT + 18, (rows.length > 1 ? 654 : 671) + i * 33, sans(24)));
  if (draft !== null && t % 0.8 < 0.5) {
    const w = c.measureText(rows.at(-1)!).width;
    c.fillStyle = INK;
    c.fillRect(LEFT + 21 + w, (rows.length > 1 ? 654 : 671) + (rows.length - 1) * 33 - 22, 2.5, 28);
  }
  box(RIGHT - 58, 636, 52, 52, draft ? RED : "#e3b7a6", 16);
  c.beginPath();
  c.moveTo(RIGHT - 32, 674);
  c.lineTo(RIGHT - 32, 652);
  c.moveTo(RIGHT - 41, 660);
  c.lineTo(RIGHT - 32, 651);
  c.lineTo(RIGHT - 23, 660);
  Object.assign(c, { strokeStyle: "#fff", lineWidth: 3, lineCap: "round", lineJoin: "round" }).stroke();
}
