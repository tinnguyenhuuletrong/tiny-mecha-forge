// What lies over the picture of the arena: the life of each one, the numbers that fly up, and the shape of a move on the floor before it is cast.
// It is plain HTML and SVG, so both screens have it.
import * as THREE from "three";
import type { Mark } from "./fighter.ts";

export interface Shown {
  name: string;
  /** Over his head, in the world. */
  at: THREE.Vector3;
  /** 0 to 1. */
  life: number;
  mine: boolean;
  /** Seconds until he is back, if he is gone. */
  back?: number;
}
export interface Aim {
  marks: readonly Mark[];
  from: THREE.Vector3;
  to: THREE.Vector3;
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, ...inside: (Node | string)[]) => {
    const e = document.createElement(tag);
    e.className = name;
    e.append(...inside);
    return e;
  },
  svg = (tag: string, to: Element) => to.appendChild(document.createElementNS("http://www.w3.org/2000/svg", tag));

/** The places of a shape on the floor, in metres. */
export function outline(m: Mark, { from, to }: Pick<Aim, "from" | "to">): THREE.Vector3[] {
  const yaw = Math.atan2(to.x - from.x, to.z - from.z),
    at = (p: THREE.Vector3, turn: number, far: number) => new THREE.Vector3(p.x + Math.sin(turn) * far, 0.02, p.z + Math.cos(turn) * far);
  if (m.as === "ring") return Array.from({ length: 40 }, (_, i) => at(m.there ? to : from, (i / 20) * Math.PI, m.long));
  if (m.as === "fan") {
    const [a, b] = [m.from, m.to].map(THREE.MathUtils.degToRad) as [number, number];
    return [at(from, 0, 0), ...Array.from({ length: 17 }, (_, i) => at(from, yaw + a + ((b - a) * i) / 16, m.long))];
  }
  const way = yaw + THREE.MathUtils.degToRad(m.turn),
    side = (p: THREE.Vector3, k: number) => at(p, way + Math.PI / 2, (k * m.wide) / 2),
    end = at(from, way, m.long);
  return [side(from, -1), side(end, -1), side(end, 1), side(from, 1)];
}
export function makeHud(over: HTMLElement) {
  const floor = svg("svg", over),
    aim = svg("path", floor),
    bars: { box: HTMLElement; name: HTMLElement; life: HTMLElement }[] = [],
    flies = new Map<HTMLElement, THREE.Vector3>(),
    p = new THREE.Vector3();
  aim.classList.add("aim");
  /** Where a place of the world is in the picture, in pixels. */
  const seen = (cam: THREE.Camera, at: THREE.Vector3) => {
    p.copy(at).project(cam);
    return [((p.x + 1) / 2) * over.clientWidth, ((1 - p.y) / 2) * over.clientHeight] as const;
  };
  const put = (e: HTMLElement, [x, y]: readonly [number, number]) => (e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);
  const fly = (at: THREE.Vector3, what: HTMLElement) => {
    flies.set(what, at.clone());
    put(what, [-99, -99]); // until the next picture
    over.append(what);
    what.firstElementChild!.addEventListener("animationend", () => {
      flies.delete(what);
      what.remove();
    });
  };
  return {
    /** A number that flies up where somebody was hit. */
    number: (at: THREE.Vector3, text: string, mine: boolean) => fly(at, el("div", "hit", el("b", mine ? "mine" : "", text))),
    /** Where he was told to go. */
    ping: (at: THREE.Vector3, angry: boolean) => fly(at, el("div", "hit", el("i", angry ? "angry" : ""))),
    draw(cam: THREE.Camera, all: readonly Shown[], a?: Aim) {
      while (bars.length > all.length) bars.pop()!.box.remove();
      while (bars.length < all.length) {
        const [name, life] = [el("span", ""), el("i", "")],
          box = el("div", "life", name, el("div", "track", life));
        over.append(box);
        bars.push({ box, name, life });
      }
      all.forEach((who, i) => {
        const { box, name, life } = bars[i]!,
          text = who.back === undefined ? who.name : `${who.name} is back in ${Math.ceil(who.back)}`;
        if (name.textContent !== text) name.textContent = text;
        life.style.width = `${Math.max(0, who.life) * 100}%`;
        box.classList.toggle("mine", who.mine);
        box.classList.toggle("gone", who.back !== undefined);
        put(box, seen(cam, who.at));
        box.style.transform += " translate(-50%, -100%)"; // its middle is over his head
      });
      for (const [e, at] of flies) put(e, seen(cam, at));
      aim.setAttribute(
        "d",
        a?.marks.map((m) => `M${outline(m, a).map((v) => seen(cam, v).map((n) => n.toFixed(1)).join()).join("L")}Z`).join("") ?? "",
      ); // prettier-ignore
    },
  };
}
/** A small picture of what a move does, for its button: its own shape, seen from above. */
export function icon(marks: readonly Mark[], plain = "M12 4v16M4 12h16"): SVGElement {
  const NS = "http://www.w3.org/2000/svg",
    pic = document.createElementNS(NS, "svg"),
    path = pic.appendChild(document.createElementNS(NS, "path")),
    far = Math.max(...marks.map((m) => m.long)),
    line = (to: THREE.Vector3[], close: boolean) =>
      `M${to.map((p) => `${(12 - p.x).toFixed(1)} ${(21 - p.z).toFixed(1)}`).join("L")}${close ? "Z" : ""}`,
    o = new THREE.Vector3();
  pic.setAttribute("viewBox", "0 0 24 24");
  pic.setAttribute("aria-hidden", "true");
  path.setAttribute(
    "d",
    marks
      .map((m) => {
        if (m.as === "ring") return m.there ? "M12 6a6 6 0 1 0 .01 0M12 2v5M12 17v5M2 12h5M17 12h5" : "M12 9a3 3 0 1 0 .01 0M12 3a9 9 0 1 0 .01 0";
        const long = (18 * m.long) / far,
          [, , end] = outline({ ...m, long, wide: 0 } as Mark, { from: o, to: new THREE.Vector3(0, 0, 1) });
        return m.as === "fan" ? line(outline({ ...m, long }, { from: o, to: new THREE.Vector3(0, 0, 1) }), true) : line([o, end!], false);
      })
      .join("") || plain,
  );
  return pic;
}
