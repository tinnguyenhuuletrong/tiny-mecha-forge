// The .fxpack file: a bundle as plain numbers, ready to copy into memory. Little endian, all in steps of 4 bytes.
//
//   header    8 words   "FXP1", effects, layers, cues, then the word where each of those three lists starts, 0
//   effect   12 words   name (8 words of UTF-8, zeros after it), duration, 1 if it loops, first layer, number of layers
//   layer   212 words   what it is, count, rate, at, long, the layer it waits for or -1, the most alive in one play, 0, then the 204 of pack()
//   cue      32 words   effect, on, at, until (-1: none), size, gather, 0, 0, clip (8), node (8), slot (8)
//
// f32 or i32 as the word needs. "What it is" is the place in KINDS, `on` the place in WHENS.
import { LAYER, pack } from "./core.ts";
import { type Bundle, type GameCue, type Layer, mostAlive, plain } from "./format.ts";

export const HEADER = 8,
  EFFECT = 12,
  PACKED = 8,
  CUE = 32;
export const KINDS = ["sprite", "trail", "light", "rock", "shard", "box", "card", "ribbon"] as const;
export const WHENS: readonly GameCue["on"][] = ["shot", "swing", "land", "move", "always", "hit", "break"];
export const kindOf = ({ draw }: Layer) => KINDS.indexOf(draw.as === "mesh" ? draw.mesh : draw.as);

export function toBin({ effects: all, cues }: Bundle): Uint8Array<ArrayBuffer> {
  const effects = all.map(plain),
    layers = effects.flatMap((e) => e.layers.map((l) => ({ e, l }))),
    starts = [HEADER, HEADER + effects.length * EFFECT, HEADER + effects.length * EFFECT + layers.length * (PACKED + LAYER)] as const,
    bytes = new Uint8Array((starts[2] + cues.length * CUE) * 4),
    ints = new Int32Array(bytes.buffer),
    floats = new Float32Array(bytes.buffer),
    text = (at: number, s = "") => {
      const own = new TextEncoder().encode(s);
      if (own.length > 31) throw new Error(`"${s}" is too long for an .fxpack file: 31 bytes is the most.`);
      bytes.set(own, at * 4);
    };
  text(0, "FXP1");
  ints.set([effects.length, layers.length, cues.length, ...starts], 1);
  let first = 0;
  effects.forEach((e, i) => {
    const o = starts[0] + i * EFFECT;
    text(o, e.name);
    floats[o + 8] = e.duration;
    ints.set([e.loop ? 1 : 0, first, e.layers.length], o + 9);
    first += e.layers.length;
  });
  layers.forEach(({ e, l }, i) => {
    const o = starts[1] + i * (PACKED + LAYER),
      { count = 0, rate = 0, at = 0, long, onDeathOf } = l.spawn;
    ints.set([kindOf(l), count], o);
    // How long it gives birth: all of a loop, or what is left of the effect.
    floats.set([rate, at, e.loop ? 1e9 : Math.min(long ?? Infinity, Math.max(0, e.duration - at))], o + 2);
    ints.set([e.layers.findIndex((p) => p.name === onDeathOf), Math.max(1, mostAlive(e, l))], o + 5);
    floats.set(pack(l), o + PACKED);
  });
  cues.forEach((c, i) => {
    const o = starts[2] + i * CUE;
    ints.set([effects.findIndex((e) => e.name === c.play), WHENS.indexOf(c.on)], o);
    floats.set([c.at ?? 0, c.until ?? -1, c.size ?? 1, c.gather ?? 0], o + 2);
    text(o + 8, c.clip);
    text(o + 16, c.from);
    text(o + 24, c.slot);
  });
  return bytes;
}
