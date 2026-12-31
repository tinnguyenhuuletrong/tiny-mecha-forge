// bun run log <agent.jsonl ...>   Reads what an agent did, from its Claude Code log: time, tokens, looks, what the checker told it.
// This is how the harness is improved: a line that comes back in round after round is a message that does not work.
import { basename } from "node:path";

interface Block {
  type: string;
  id?: string;
  name?: string;
  text?: string;
  input?: Record<string, string>;
  tool_use_id?: string;
  content?: string | { type: string; text?: string }[];
}
interface Line {
  timestamp?: string;
  type?: string;
  message?: {
    id?: string;
    content?: string | Block[];
    usage?: { input_tokens: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens: number };
  };
}
/** The same message about another part or number is still the same message. */
const kind = (l: string) => plain(l.replace(/"[^"]+"/g, '"…"'));
/** The same message about the same part: the moment and the numbers may differ. */
const plain = (l: string) => l.replace(/^In "[^"]+" at \S+ /, "").replace(/-?\d+(\.\d+)?/g, "n").slice(0, 90); // prettier-ignore

export function read(text: string) {
  const lines = text
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Line),
    // The clock starts at the job: lines before it are older messages that were copied in.
    times = lines.slice(lines.findIndex((l) => l.type === "user")).flatMap((l) => (l.timestamp ? [Date.parse(l.timestamp)] : [])),
    calls: Record<string, number> = {},
    said = new Map<string, number>(),
    crashes = new Map<string, number>(),
    rounds = new Map<string, Set<number>>(),
    usage = new Map<string, NonNullable<NonNullable<Line["message"]>["usage"]>>(),
    source = new Set<string>(),
    asked = new Map<string, { at: number; what: string }>();
  let looks = 0,
    inspects = 0,
    waited = 0,
    verify = 0,
    until = 0;
  for (const { message, type, timestamp } of lines) {
    if (message?.usage && message.id) usage.set(message.id, message.usage); // the last line of a message has its full count
    for (const b of Array.isArray(message?.content) ? message.content : []) {
      if (b.type === "tool_use" && type === "assistant") {
        calls[b.name!] = (calls[b.name!] ?? 0) + 1;
        const what = b.input?.command ?? b.input?.file_path ?? "";
        if (b.id && timestamp) asked.set(b.id, { at: Date.parse(timestamp), what });
        if (b.name === "Read" && /\.(png|jpg)$/.test(what)) looks++;
        if (/run inspect/.test(what)) inspects++;
        for (const m of what.matchAll(/\b(?:src|tools|viewer)\/[\w./*-]+/g)) source.add(m[0]);
      }
      if (b.type === "tool_result") {
        // The time between a call and its answer is time the agent only waits. Calls that run side by side count once.
        const call = asked.get(b.tool_use_id ?? ""),
          now = timestamp ? Date.parse(timestamp) : 0;
        if (call && now) {
          waited += Math.max(0, now - Math.max(call.at, until));
          until = Math.max(until, now);
          if (/run verify|bun test/.test(call.what)) verify += now - call.at;
        }
        const t = typeof b.content === "string" ? b.content : (b.content ?? []).map((c) => c.text ?? "").join("\n");
        for (const l of t.split("\n")) {
          const m = l.match(/^ {2}(error|warn|look) +(.+)/);
          if (m) {
            said.set(`${m[1]}  ${kind(m[2]!)}`, (said.get(`${m[1]}  ${kind(m[2]!)}`) ?? 0) + 1);
            const same = plain(m[2]!);
            rounds.set(same, (rounds.get(same) ?? new Set()).add(inspects));
          }
          if (/^\w*Error: /.test(l)) crashes.set(l.slice(0, 160), (crashes.get(l.slice(0, 160)) ?? 0) + 1);
        }
      }
    }
  }
  const all = [...usage.values()],
    sum = (f: (u: (typeof all)[number]) => number | undefined) => all.reduce((a, u) => a + (f(u) ?? 0), 0);
  return {
    minutes: +((Math.max(...times) - Math.min(...times)) / 60000).toFixed(1),
    /** Minutes the agent waited for its tools, and how many of them for `verify` or the tests. */
    waited: +(waited / 60000).toFixed(1),
    verify: +(verify / 60000).toFixed(1),
    calls,
    looks,
    inspects,
    /** Fresh input, input read again from the cache (cheap), and what the model wrote. */
    tokens: {
      read: sum((u) => u.input_tokens) + sum((u) => u.cache_creation_input_tokens),
      again: sum((u) => u.cache_read_input_tokens),
      wrote: sum((u) => u.output_tokens),
    },
    source: [...source],
    said: [...said].sort((a, b) => b[1] - a[1]),
    /** A tool of ours fell over. Mend this first: no advice reaches an agent that gets only this. */
    crashes: [...crashes],
    /** The same message about the same part after three looks or more: it was not understood, not possible, or not true. */
    stuck: [...rounds].map(([m, at]) => [m, at.size] as const).filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1]), // prettier-ignore
  };
}
if (import.meta.main)
  for (const f of process.argv.slice(2)) {
    const r = read(await Bun.file(f).text()),
      k = (n: number) => `${Math.round(n / 1000)}k`;
    console.log(`\n${basename(f)}
  ${r.minutes} min, ${r.waited} of them waiting for tools (${r.verify} for verify or the tests), ${Object.values(r.calls).reduce((a, b) => a + b, 0)} calls (${Object.entries(
    r.calls,
  )
    .map(([n, c]) => `${n} ${c}`)
    .join(", ")})
  tokens: ${k(r.tokens.read)} read, ${k(r.tokens.again)} read again from the cache, ${k(r.tokens.wrote)} written
  ${r.inspects} inspects, ${r.looks} pictures opened
  source files touched: ${r.source.join(", ") || "none"}`);
    for (const [m, n] of r.crashes) console.log(`  CRASH ${n}x ${m}`);
    for (const [m, n] of r.stuck) console.log(`  STUCK for ${n} rounds: ${m}`);
    for (const [m, n] of r.said) console.log(`  ${String(n).padStart(3)}x ${m}`);
  }
