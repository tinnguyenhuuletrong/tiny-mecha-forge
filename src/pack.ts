// Finishes a game model as one .glb: three small pictures hold every colour, and nothing is stored twice.
import type { AnimationClip, Object3D } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import type { Bundle } from "../fx/format.ts";
import { FINISHES, type FullPaint } from "./build.ts";

// The exporter is written for browsers; this is the one piece Bun lacks.
class Reader {
  result: ArrayBuffer | null = null;
  onloadend?: () => void;
  readAsArrayBuffer(b: Blob) {
    b.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend?.();
    });
  }
}
(globalThis as { FileReader?: unknown }).FileReader ??= Reader;

// biome-ignore lint: glTF is a loose tree
type Any = any;

export async function writeGlb(object: Object3D, animations: AnimationClip[], paints?: FullPaint[], effects?: Bundle | null): Promise<ArrayBuffer> {
  // No engine plays them from here by itself, but one file then has all: the same as the .fx.json next to it.
  if (effects) object.userData.effects = effects;
  // glTF exporters drop what clips carry, so loop, speed and hit times ride on the top node.
  if (animations.length) object.userData.clips = Object.fromEntries(animations.map((c) => [c.name, c.userData]));
  const glb = (await new GLTFExporter().parseAsync(object, { binary: true, animations, onlyVisible: false, trs: true })) as ArrayBuffer;
  return paints ? finish(glb, paints) : glb;
}

function finish(glb: ArrayBuffer, paints: FullPaint[]): ArrayBuffer {
  const view = new DataView(glb),
    size = view.getUint32(12, true),
    json: Any = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, size))),
    bin = new Uint8Array(glb, 28 + size);

  // Every mesh hangs on the same bones, so one skin will do.
  for (const n of json.nodes) if (n.skin !== undefined) n.skin = 0;
  if (json.skins) json.skins.length = 1;

  // Keep only the numbers still in use, and the same numbers once.
  const used = new Set<number>();
  for (const m of json.meshes ?? []) for (const p of m.primitives) for (const a of [...Object.values(p.attributes), p.indices]) used.add(a as number);
  for (const s of json.skins ?? []) used.add(s.inverseBindMatrices);
  for (const a of json.animations ?? []) for (const s of a.samplers) used.add(s.input).add(s.output);
  const chunks: Uint8Array[] = [],
    views: Any[] = [],
    accessors: Any[] = [],
    moved = new Map<number, number>(),
    same = new Map<string, number>();
  let length = 0;
  const store = (data: Uint8Array, extra: object) => {
    views.push({ buffer: 0, byteOffset: length, byteLength: data.length, ...extra });
    chunks.push(data, new Uint8Array((4 - (data.length % 4)) % 4));
    length += data.length + ((4 - (data.length % 4)) % 4);
    return views.length - 1;
  };
  for (const i of [...used].filter((v) => v !== undefined).sort((a, b) => a - b)) {
    const a = json.accessors[i],
      { byteOffset = 0, byteLength, buffer: _, ...rest } = json.bufferViews[a.bufferView],
      data = bin.slice(byteOffset, byteOffset + byteLength),
      key = byteLength < 4096 ? `${JSON.stringify({ ...a, bufferView: 0 })}|${data.join()}` : `#${i}`;
    if (!same.has(key)) {
      accessors.push({ ...a, bufferView: store(data, rest) });
      same.set(key, accessors.length - 1);
    }
    moved.set(i, same.get(key)!);
  }
  const to = (i: number) => moved.get(i)!;
  for (const m of json.meshes ?? [])
    for (const p of m.primitives) {
      for (const k of Object.keys(p.attributes)) p.attributes[k] = to(p.attributes[k]);
      if (p.indices !== undefined) p.indices = to(p.indices);
      p.material = 0;
    }
  for (const s of json.skins ?? []) s.inverseBindMatrices = to(s.inverseBindMatrices);
  for (const a of json.animations ?? [])
    for (const s of a.samplers) {
      s.input = to(s.input);
      s.output = to(s.output);
    }

  // One material. Each colour is one dot in three pictures: paint, shine, glow.
  const wide = paletteWidth(paints.length),
    dots = (of: (p: FullPaint) => [number, number, number]) =>
      png(
        wide,
        Array.from({ length: wide }, (_, i) => of(paints[Math.min(i, paints.length - 1)]!)),
      ),
    rgb = (hex: string, k = 1) => [1, 3, 5].map((i) => Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * k)) as [number, number, number],
    look = (p: FullPaint) => FINISHES[p.finish];
  const pictures = [
    dots((p) => rgb(p.color)),
    dots((p) => [0, Math.round((look(p).roughness ?? 0.5) * 255), Math.round((look(p).metalness ?? 0) * 255)]),
    dots((p) => (look(p).glow ? rgb(p.color, Math.sqrt(look(p).glow!)) : [0, 0, 0])),
  ];
  json.images = pictures.map((data, i) => ({ name: ["paint", "shine", "glow"][i], mimeType: "image/png", bufferView: store(data, {}) }));
  json.samplers = [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }];
  json.textures = pictures.map((_, i) => ({ sampler: 0, source: i }));
  json.materials = [
    {
      name: "palette",
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 } },
      ...(paints.some((p) => look(p).glow) && { emissiveTexture: { index: 2 }, emissiveFactor: [1, 1, 1] }),
    },
  ];
  Object.assign(json, { accessors, bufferViews: views, buffers: [{ byteLength: length }] });

  let text = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (text.length % 4)) % 4;
  text = new Uint8Array([...text, ...new Array(pad).fill(32)]);
  const out = new Uint8Array(28 + text.length + length),
    head = new DataView(out.buffer);
  [0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  out.set(text, 20);
  head.setUint32(20 + text.length, length, true);
  head.setUint32(24 + text.length, 0x004e4942, true);
  let at = 28 + text.length;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out.buffer;
}

/** How many dots the palette pictures are wide: a power of two, as old hardware likes it. */
export const paletteWidth = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(4, n)));

const crc32 = (data: Iterable<number>) => {
  let crc = -1;
  for (const v of data) {
    crc ^= v;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return ~crc >>> 0;
};
/** Files in a zip, not squeezed. */
export function zip(files: { name: string; data: ArrayBuffer }[]): Uint8Array<ArrayBuffer> {
  const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >>> (8 * i)) & 255),
    parts: Uint8Array[] = [],
    index: number[] = [];
  let at = 0;
  for (const { name, data } of files) {
    const body = new Uint8Array(data),
      called = [...new TextEncoder().encode(name)],
      // version, flags, method, time, date (1 January 1980), crc, sizes, name length, extra length
      facts = [20, 0, 0, 0, 0, 0, 0, 0, 33, 0, ...le(crc32(body), 4), ...le(body.length, 4), ...le(body.length, 4), ...le(called.length, 2), 0, 0],
      head = [0x50, 0x4b, 3, 4, ...facts, ...called];
    index.push(0x50, 0x4b, 1, 2, 20, 0, ...facts, ...new Array(10).fill(0), ...le(at, 4), ...called);
    parts.push(new Uint8Array(head), body);
    at += head.length + body.length;
  }
  const n = le(files.length, 2);
  parts.push(new Uint8Array([...index, 0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...n, ...n, ...le(index.length, 4), ...le(at, 4), 0, 0]));
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** A picture four rows high, all the same. Not squeezed: it is a few hundred bytes. */
function png(wide: number, dots: [number, number, number][]): Uint8Array<ArrayBuffer> {
  const row = [0, ...dots.flat()],
    raw = [...row, ...row, ...row, ...row],
    be = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  let a = 1,
    b = 0;
  for (const v of raw) {
    a = (a + v) % 65521;
    b = (b + a) % 65521;
  }
  const n = raw.length,
    part = (name: string, data: number[]) => {
      const body = [...name].map((c) => c.charCodeAt(0)).concat(data);
      return [...be(data.length), ...body, ...be(crc32(body))];
    };
  return new Uint8Array([
    ...[137, 80, 78, 71, 13, 10, 26, 10],
    ...part("IHDR", [...be(wide), ...be(4), 8, 2, 0, 0, 0]),
    ...part("IDAT", [0x78, 1, 1, n & 255, n >>> 8, ~n & 255, (~n >>> 8) & 255, ...raw, ...be(((b << 16) | a) >>> 0)]),
    ...part("IEND", []),
  ]);
}
