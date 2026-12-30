// Runs inside headless Chromium for tools/film.ts. Each film is a list of beats; the same frame always gives the same picture.
import * as THREE from "three";
import { type BuiltMech, assemble, buildMech } from "../src/build.ts";
import { type Clip, clipsOf, sample } from "../src/modes.ts";
import { BONES, U } from "../src/skeleton.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import type { Library, Loadout } from "../src/types.ts";
import { wallOf } from "./colors.ts";
import { type Story, TITLE, cardTime, drawCards } from "./cards.ts";
import { type Chat, TET, chatTime, drawChat } from "./chat.ts";
import { TOCSIN } from "./stories.ts";

export const FPS = 30;
type Slot = Parameters<BuiltMech["detach"]>[0];
interface Beat {
  who: string;
  clip: string;
  /** Seconds on screen. */
  time: number;
  /** Where in the clip it starts. */
  from?: number;
  /** Pieces to knock off, and when. */
  knock?: [number, Slot][];
  /** Pieces that are gone from the start of this beat, and when each comes back. */
  grow?: [number, Slot][];
  /** The cards cover the robot, so there is no need to draw it. */
  covered?: true;
}
interface Film {
  beats: Beat[];
  /** Metres of height the camera must see. */
  tall: number;
  /** Where the camera stands, in radians from the front (minus is the gun side), and how far it swings. */
  yaw?: number;
  swing?: number;
  /** Words and pictures on top. The robot moves to the right, and the last beat is the table of costs. */
  cards?: Story;
  /** Or a chat. The robot comes before and after it. */
  chat?: Chat;
}
const CHANGE = 0.6;
const both = (who: string, mode: string): Beat[] => [
  { who, clip: "idle", time: CHANGE },
  { who, clip: `to-${mode}`, time: 0 },
  { who, clip: mode, time: 1.2 },
  { who, clip: `from-${mode}`, time: 0 },
  { who, clip: "idle", time: CHANGE },
];
const ARMOUR: Slot[] = ["pauldron.R", "head", "sleeve.L", "pack", "leg.R", "chest", "pauldron.L", "waist", "sleeve.R", "leg.L"];
export const FILMS: Record<string, Film> = {
  "one-skeleton": {
    tall: 3,
    beats: ["kestrel", "rampart", "tamamushi", "fathom", "cadenza", "caboose", "carillon", "mantle", "lantern"].map((who) => ({
      who,
      clip: "run",
      time: 0.7,
    })),
  },
  transform: { tall: 2.9, yaw: -0.85, swing: 0.3, beats: [...both("lantern", "ship"), ...both("mantle", "ship")] },
  "break-and-refit": {
    tall: 2.9,
    beats: [
      { who: "kestrel", clip: "idle", time: 3.4, knock: ARMOUR.map((s, i) => [0.5 + i * 0.16, s]) },
      { who: "siege-kestrel", clip: "idle", time: 3, grow: ARMOUR.map((s, i) => [0.3 + i * 0.13, s]) },
      { who: "siege-kestrel", clip: "launch", time: 1.4 },
    ],
  },
  "two-hands": {
    tall: 2.9,
    beats: [
      { who: "harbour-guard", clip: "slash", time: 1.5 },
      { who: "lantern", clip: "slash", time: 1.5 },
      { who: "tamamushi-marksman", clip: "shoot", time: 1.3 },
      { who: "field-marshal", clip: "slash", time: 1.5 },
      { who: "pepper-stoker", clip: "shoot", time: 1.3 },
    ],
  },
  tet: {
    tall: 3.5,
    yaw: -0.3,
    chat: TET,
    beats: [
      { who: "giao-thua", clip: "idle", time: TITLE },
      { who: "giao-thua", clip: "idle", time: chatTime(TET), covered: true },
      { who: "giao-thua", clip: "walk", time: 2 },
      { who: "giao-thua", clip: "jump", time: 0 },
      { who: "giao-thua", clip: "guard", time: 0 },
      { who: "giao-thua", clip: "victory", time: 0 },
      { who: "giao-thua", clip: "idle", time: 4 },
    ],
  },
  journey: {
    tall: 2.7,
    yaw: -0.35,
    cards: TOCSIN,
    beats: [
      { who: "tocsin", clip: "idle", time: TITLE },
      { who: "tocsin", clip: "idle", time: cardTime(TOCSIN), covered: true },
      { who: "tocsin", clip: "run", time: 1.6 },
      { who: "tocsin", clip: "shoot", time: 0 },
      { who: "tocsin", clip: "slash", time: 0 },
      { who: "tocsin", clip: "victory", time: 0 },
      { who: "tocsin", clip: "idle", time: 10, covered: true },
    ],
  },
};
declare global {
  interface Window {
    openFilm: (a: {
      name: string;
      library: Library;
      loadouts: Record<string, Loadout>;
      W: number;
      H: number;
      files: Record<string, string>;
    }) => Promise<number>;
    drawFrame: (i: number) => string;
  }
}

const stage = makeStage(document.querySelector("canvas")!, { preserve: true }),
  cam = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
interface Actor {
  ground: string;
  mech: BuiltMech;
  clips: Record<string, Clip>;
}
interface Loose {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  spin: THREE.Vector3;
}
const paper = document.createElement("canvas"),
  pen = paper.getContext("2d")!;
let film: Film,
  pictures: Record<string, ImageBitmap> = {},
  actors: Record<string, Actor> = {},
  loose: Loose[] = [],
  last = -1,
  on: Actor | null = null;
/** The same "random" numbers every time. */
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

window.openFilm = async ({ name, library, loadouts, W, H, files }) => {
  film = FILMS[name]!;
  stage.renderer.setSize(W, H, true);
  cam.aspect = W / H;
  if (film.cards || film.chat) cam.setViewOffset(W, H, -W * 0.25, 0, W, H);
  cam.updateProjectionMatrix();
  Object.assign(paper, { width: W, height: H });
  // Fonts and pictures for the cards, each as a data address under its file name.
  pictures = {};
  for (const [file, url] of Object.entries(files)) {
    const font = file.endsWith(".woff2") && (file.startsWith("archivo") ? "Archivo" : file.startsWith("source") ? "Source Serif" : "Geist Mono"),
      unicodeRange = file.includes("vietnamese")
        ? "U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-309,U+323,U+1EA0-1EF9"
        : "U+0-FF,U+2000-206F";
    if (font) document.fonts.add(await new FontFace(font, `url(${url})`, { weight: "100 900", stretch: "62% 125%", unicodeRange }).load());
    else pictures[file.replace(".jpg", "")] = await createImageBitmap(await (await fetch(url)).blob());
  }
  actors = {};
  for (const who of new Set(film.beats.map((b) => b.who))) {
    const l = loadouts[who],
      a = assemble(library.mechs[l?.base ?? who]!, l ?? {}, library),
      mech = buildMech(a);
    inkLines(mech);
    actors[who] = { ground: wallOf(who, library, l), mech, clips: clipsOf(a.mech, a.holds) };
  }
  for (const b of film.beats) {
    if (!actors[b.who]!.clips[b.clip]) throw new Error(`${b.who} has no clip "${b.clip}"`);
    b.time ||= actors[b.who]!.clips[b.clip]!.time;
  }
  return Math.round(film.beats.reduce((n, b) => n + b.time, 0) * FPS);
};

function pose({ mech, clips }: Actor, clip: string, time: number) {
  const c = clips[clip]!,
    s = sample(c, c.loop ? time % c.time : Math.min(time, c.time));
  for (const b of BONES) {
    const o = mech.bones[b.name];
    o.quaternion.copy(s.q[b.name] ?? new THREE.Quaternion());
    o.position.copy(s.at[b.name] ?? new THREE.Vector3(...b.local)).multiplyScalar(U);
    o.scale.copy(s.size?.[b.name] ?? new THREE.Vector3(1, 1, 1));
  }
  mech.object.updateMatrixWorld(true);
  mech.skeleton.update();
}
function fly(dt: number) {
  for (const l of loose) {
    l.v.y -= 7 * dt;
    l.mesh.position.addScaledVector(l.v, dt);
    const w = l.spin.length();
    if (w > 0.01) l.mesh.rotateOnWorldAxis(l.spin.clone().normalize(), w * dt);
    if (l.mesh.position.y < 0.1) {
      l.mesh.position.y = 0.1;
      l.v.set(l.v.x * 0.5, Math.abs(l.v.y) > 0.6 ? -l.v.y * 0.3 : 0, l.v.z * 0.5);
      l.spin.multiplyScalar(0.4);
    }
  }
}

window.drawFrame = (i) => {
  if (i !== last + 1) throw new Error("Frames must be drawn in order: loose parts fall from one to the next.");
  last = i;
  let t = i / FPS,
    k = 0;
  while (k < film.beats.length - 1 && t >= film.beats[k]!.time - 1e-6) t -= film.beats[k++]!.time;
  const b = film.beats[k]!,
    a = actors[b.who]!;
  if (b.covered) return withCards(i / FPS);
  if (on !== a) {
    if (on) stage.scene.remove(on.mech.object);
    for (const l of loose) stage.scene.remove(l.mesh);
    loose = [];
    stage.scene.add(a.mech.object);
    stage.setGround(a.ground);
    on = a;
  }
  // The run keeps one clock across all mechs, so a change of armour lands in the middle of a stride.
  const loops = a.clips[b.clip]!.loop && film.beats.every((x) => x.clip === b.clip);
  pose(a, b.clip, (b.from ?? 0) + (loops ? i / FPS : t));
  if (b.grow) for (const [at, s] of b.grow) (t >= at ? a.mech.attach : a.mech.detach)(s);
  if (b.grow && t > 1.8) for (const s of Object.keys(a.mech.pieces) as Slot[]) a.mech.attach(s); // the add-ons come last
  for (const [at, s] of b.knock ?? [])
    if (t >= at && t < at + 1 / FPS)
      for (const mesh of a.mech.detach(s)) {
        const away = mesh.position.clone().setY(0).normalize();
        loose.push({
          mesh,
          v: away.multiplyScalar(0.9 + rnd()).add(new THREE.Vector3(0, 1.6 + rnd(), 0.4)),
          spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(9),
        });
        stage.scene.add(mesh);
      }
  fly(1 / FPS);
  const yaw = (film.yaw ?? -0.5) + (film.swing ?? 0) * Math.sin((i / FPS) * 0.7),
    d = film.tall / 2 / Math.tan((cam.fov * Math.PI) / 360),
    up = 0.16;
  cam.position.set(Math.sin(yaw) * Math.cos(up) * d, 1.12 + Math.sin(up) * d, Math.cos(yaw) * Math.cos(up) * d);
  cam.lookAt(0, 1.12, 0);
  stage.renderer.render(stage.scene, cam);
  if (!film.cards && !film.chat) return stage.renderer.domElement.toDataURL("image/jpeg", 0.95);
  pen.drawImage(stage.renderer.domElement, 0, 0);
  return withCards(i / FPS);
};
function withCards(t: number) {
  if (film.chat) {
    pen.setTransform(paper.width / 1280, 0, 0, paper.height / 720, 0, 0);
    drawChat(pen, film.chat, t, pictures);
    pen.resetTransform();
    return paper.toDataURL("image/jpeg", 0.95);
  }
  drawCards(
    pen,
    film.cards!,
    t,
    film.beats.slice(0, -1).reduce((n, b) => n + b.time, 0),
    pictures,
  );
  return paper.toDataURL("image/jpeg", 0.95);
}
