import { expect, test } from "bun:test";
import { read } from "./log.ts";

test("a log says how long the agent waited for its tools, and how much of that for verify", () => {
  const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString(),
    call = (s: number, id: string, command: string) => ({
      timestamp: at(s),
      type: "assistant",
      message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] },
    }),
    answer = (s: number, id: string) => ({
      timestamp: at(s),
      type: "user",
      message: { content: [{ type: "tool_result", tool_use_id: id, content: "" }] },
    }),
    log = [
      { timestamp: at(0), type: "user", message: { content: "make a robot" } },
      call(60, "a", "bun run inspect kestrel"),
      call(60, "b", "bun run shot kestrel"), // side by side with the first: the wait counts once
      answer(66, "a"),
      answer(72, "b"),
      call(120, "c", "bun run verify"),
      answer(300, "c"),
    ];
  const r = read(log.map((l) => JSON.stringify(l)).join("\n"));
  expect([r.minutes, r.waited, r.verify, r.inspects]).toEqual([5, 3.2, 3, 1]);
});

test("a log shows what fell over, and what the checker had to say again and again", () => {
  const said = (text: string, i: number) => [
    { type: "assistant", message: { content: [{ type: "tool_use", id: `c${i}`, name: "Bash", input: { command: "bun run inspect tako" } }] } },
    { type: "user", message: { content: [{ type: "tool_result", tool_use_id: `c${i}`, content: text }] } },
  ];
  const r = read(
    [
      '  warn   In "run" at 0.40s, "jaw" cuts 5.8u into "fender". Add [0, 4, 0].',
      '  warn   In "slash" at 0.69s, "jaw" cuts 7.4u into "fender". Add [0, 2, 0].',
      '  warn   In "run" at 0.40s, "jaw" cuts 5.1u into "fender". Add [0, 3, 0].\n  warn   In "run" at 0.40s, "cuff" cuts 5.1u into "lamp".',
      "TypeError: undefined is not an object",
    ]
      .flatMap(said)
      .map((l) => JSON.stringify(l))
      .join("\n"),
  );
  expect(r.crashes).toEqual([["TypeError: undefined is not an object", 1]]);
  expect(r.stuck).toEqual([['"jaw" cuts nu into "fender". Add [n, n, n].', 3]]);
});
