import { Color } from "three";
import type { Library, Loadout, Mech } from "../src/types.ts";

/** The ground of a strategy game. Smoke and mist look good on dark blue and vanish on this. */
export const GRASS = "#86b03c";
/** Walls picked by eye. A design that is not here gets one from its own paint, see `wallOf`. */
const GROUND: Record<string, string> = {
  kestrel: "#ef8f62",
  "iron-plow": "#a9d3e6",
  rampart: "#4f9c94",
  fathom: "#f3c64e",
  caboose: "#8fb8d6",
  mantle: "#8fd3b4",
  lantern: "#8fb6dd",
  tamamushi: "#e58aa0",
  cadenza: "#7fb7ae",
  dynast: "#e9a25f",
  barcarole: "#e7d3b1",
  carillon: "#e3b25a",
  colophon: "#e8b04a",
  sastruga: "#7fb4d6",
  "stoop-kestrel": "#ee9a6a",
  "stormstoop-kestrel": "#f0b27a",
  riposte: "#f2c14e",
  fenwarden: "#e79ab0",
  perigee: "#b9c4ee",
  rubric: "#d9b45a",
  "giants-heir": "#eab56f",
  tocsin: "#7fb2e0",
  firebranch: "#7fb2e0",
  "double-bit": "#7fb2e0",
  windhover: "#f2a07a",
  stoop: "#f2a07a",
  tailwind: "#f2a07a",
  mantling: "#f2a07a",
  aerogram: "#9ed0e6",
  papercut: "#9ed0e6",
  "giao-thua": "#8fc9c4",
  "banh-chung": "#8fc9c4",
  "harbour-guard": "#f08f73",
  "siege-kestrel": "#e9c46a",
  emberlow: "#8fc3c9",
  seamswift: "#eab08a",
  portmanteau: "#a9cbd6",
  "dinh-mui": "#8fc9c4",
};

/** The wall behind a design: the opposite of its main colour, pale enough for dark letters. */
export function wallOf(name: string, lib: Library, loadout?: Partial<Loadout>, creature?: Pick<Mech, "palette">): string {
  const base = loadout?.base ?? name,
    known = GROUND[name] ?? GROUND[base];
  if (known) return known;
  const paint = Object.values((creature ?? lib.mechs[base])?.palette ?? {})[0] ?? "#888888",
    { h, s } = new Color(typeof paint === "string" ? paint : paint.color).getHSL({ h: 0, s: 0, l: 0 });
  return `#${new Color().setHSL(s < 0.12 ? 0.12 : (h + 0.5) % 1, 0.6, 0.72).getHexString()}`;
}
