// Runs inside headless Chromium for tools/film.ts. Each film is a list of beats; the same frame always gives the same picture.
import * as THREE from "three";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, type BuiltMech, assemble, buildMech } from "../src/build.ts";
import { CLIPS } from "../src/clips.ts";
import { type Clip, FORM_CLIPS, clipsOf, sample } from "../src/moves.ts";
import { BONES } from "../src/skeleton.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import { SLOTS, SLOT_TYPES, slotNames } from "../src/slots.ts";
import type { FormName, Library, Loadout, SlotType } from "../src/types.ts";
import { wallOf } from "./colors.ts";
import { type Story, TITLE, cardTime, drawCards } from "./cards.ts";
import { type Chat, TET, chatTime, drawChat } from "./chat.ts";
import { stand } from "./stand.ts";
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
  /** 1 is real time, 0.5 is half as fast. */
  speed?: number;
  /** Words beside the robot, and when they come. */
  say?: Words[];
  /** The cards cover the robot, so there is no need to draw it. */
  covered?: true;
}
interface Words {
  /** Seconds on screen, or how far the fold is: his mass says when that comes. */
  at: number | { fold: number };
  title: string;
  text: string;
  /** A slot of a form: must it be filled? */
  tag?: "must" | "extra";
}
interface Film {
  beats: Beat[];
  /** Metres of height the camera must see. */
  tall: number;
  /** Metres above the ground where it looks. Higher when he jumps. */
  look?: number;
  /** Where the camera stands, in radians from the front (minus is the gun side), and how far it swings. */
  yaw?: number;
  swing?: number;
  /** Words and pictures on top. The robot moves to the right, and the last beat is the table of costs. */
  cards?: Story;
  /** The same robot with all plates bolted on stands beside him. */
  twin?: true;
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
/** One form from start to end: the five beats in slow motion, its slots one by one, its moves. */
function lesson(who: string, form: FormName, parts: [SlotType, string][], moves: [string, string][]): Beat[] {
  const SLOW = 0.3,
    EACH = 1.5;
  return [
    { who, clip: "idle", time: 1.4, say: [{ at: 0, title: "Robot", text: `Its design says: this body can be a ${form}.` }] },
    {
      who,
      clip: `to-${form}`,
      time: 0,
      speed: SLOW,
      say: [
        { at: 0, title: "1 Hide", text: "He crouches. What he carries goes away." },
        { at: { fold: 0 }, title: "2 Leap", text: "His legs throw him up. Gravity does the rest." },
        { at: { fold: 0.2 }, title: "3 Fold", text: "Small parts turn fast, heavy ones slowly." },
        { at: { fold: 0.6 }, title: "4 Come out", text: "The parts of the form come out, and snap." },
        form === "tank"
          ? { at: { fold: 1 }, title: "5 Land", text: "The springs take the blow. The hull rocks." }
          : { at: { fold: 0.85 }, title: "5 Hold", text: "The engines stop the fall." },
      ],
    },
    { who, clip: form, time: 1, say: [{ at: 0, title: `A ${form}!`, text: "Now look at its slots." }] },
    {
      who,
      clip: form,
      time: EACH * parts.length + 1,
      grow: parts.flatMap(([type], i) => slotNames.filter((s) => SLOTS[s].type === type).map((slot): [number, Slot] => [0.4 + EACH * i, slot])),
      say: parts.map(([type, text], i) => ({ at: 0.4 + EACH * i, title: type, text, tag: SLOT_TYPES[type].must ? "must" : "extra" })),
    },
    ...moves.map(([clip, text]) => ({ who, clip, time: 0, say: [{ at: 0, title: clip, text }] })),
    { who, clip: `from-${form}`, time: 0, say: [{ at: 0, title: `from-${form}`, text: "And back. The weapon is in his hands again." }] },
    { who, clip: "idle", time: 1 },
  ];
}
/** One move after the other, each with its name and what it is. Twice and at full speed: slow motion takes the weight out of a blow. */
const show = (who: string, ...clips: string[]): Beat[] =>
  clips.flatMap((clip) => {
    const say = [{ at: 0, title: clip, text: (CLIPS[clip] ?? { ...FORM_CLIPS.ship, ...FORM_CLIPS.tank }[clip])!.what }];
    return [1, 2].map(() => ({ who, clip, time: 0, say }));
  });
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
  transform: { tall: 3.2, look: 1.4, yaw: -0.85, swing: 0.3, beats: [...both("lantern", "ship"), ...both("testudo", "tank")] },
  tako: { tall: 3.2, look: 1.4, yaw: -0.85, swing: 0.3, beats: [...both("tako", "ship"), ...both("tako", "tank")] },
  "giao-thua": { tall: 4, look: 1.65, yaw: -0.85, swing: 0.3, beats: [...both("giao-thua", "ship"), ...both("giao-thua", "tank")] },
  ship: {
    tall: 3.7,
    look: 1.45,
    yaw: -0.6,
    swing: 0.2,
    beats: lesson(
      "regatta-lantern",
      "ship",
      [
        ["ship-gun", "Gun 1. Here: a bow gun with a lamp."],
        ["ship-side-gun", "Guns 2 and 3, one on each side."],
        ["ship-wing", "Wings, sails or fins. Here: paper fans."],
        ["ship-engine", "A booster on the deck. Here: a tea boiler."],
      ],
      [
        ["ship", "It hovers. A loop."],
        ["ship-fire", "The bow gun."],
        ["ship-fire-side", "Left and right in turn."],
        ["ship-boost", "It leaps ahead."],
        ["ship-roll", "One full roll."],
      ],
    ),
  },
  tank: {
    tall: 2.9,
    yaw: -0.7,
    swing: 0.25,
    beats: lesson(
      "testudo",
      "tank",
      [
        ["tank-gun", "The cannon."],
        ["tank-wheel", "Wheels or tracks, on both sides."],
        ["tank-top-gun", "A small gun or a lamp on the turret."],
        ["tank-plate", "A front plate or a plow."],
      ],
      [
        ["tank-drive", "It drives. A loop."],
        ["tank-turn", "The turret looks left and right."],
        ["tank-fire", "One shot. The hull rocks."],
        ["tank-fire-top", "Three quick shots."],
        ["tank-ram", "The plate has a job too."],
      ],
    ),
  },
  moves: {
    tall: 3.4,
    yaw: -0.65,
    swing: 0.15,
    beats: [
      ...show("caboose", "slash", "sweep", "thrust"),
      ...show("field-marshal", "sweep", "thrust", "chop"),
      ...show("lantern", "chop"),
      ...show("kestrel", "shoot", "burst", "dodge-left", "dodge-right"),
      ...show("stoop-kestrel", "launch"),
      ...show("regatta-lantern", "ship-boost", "ship-fire", "ship-fire-side"),
      ...show("testudo", "tank-fire", "tank-fire-top", "tank-ram", "tank-hit"),
    ],
  },
  loose: {
    tall: 3.6,
    look: 1.45,
    yaw: -0.55,
    swing: 0.15,
    twin: true,
    beats: ["run", "jump", "slash", "hit"].flatMap((clip) =>
      ["rampart", "sastruga"].map((who) => ({ who, clip, time: clip === "run" ? 1.8 : 0, speed: clip === "run" ? 1 : 0.5 })),
    ),
  },
  "break-and-refit": {
    tall: 2.9,
    beats: [
      { who: "kestrel", clip: "idle", time: 3.4, knock: ARMOUR.map((s, i) => [0.5 + i * 0.16, s]) },
      { who: "siege-kestrel", clip: "idle", time: 3, grow: ARMOUR.map((s, i) => [0.3 + i * 0.13, s]) },
      { who: "siege-kestrel", clip: "launch", time: 1.4 },
    ],
  },
  "two-hands": {
    tall: 3.2,
    beats: [
      { who: "harbour-guard", clip: "slash", time: 0 },
      { who: "lantern", clip: "chop", time: 0 },
      { who: "tamamushi-marksman", clip: "shoot", time: 0 },
      { who: "field-marshal", clip: "chop", time: 0 },
      { who: "pepper-stoker", clip: "burst", time: 0 },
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
  "dinh-mui": {
    tall: 2.75,
    look: 1.06,
    yaw: -0.62,
    beats: [
      {
        who: "dinh-mui",
        clip: "walk",
        time: 3,
        say: [{ at: 0, title: "2027", text: "Năm Đinh Mùi, the year of the goat. It brings a mai tree to your door." }],
      },
      { who: "dinh-mui", clip: "ram", time: 0, say: [{ at: 0, title: "Chúc mừng", text: "năm mới! Happy New Year!" }] },
      { who: "dinh-mui", clip: "idle", time: 2.4, say: [{ at: 0, title: "Chúc mừng", text: "năm mới! Happy New Year!" }] },
    ],
  },
  suitcase: {
    tall: 4.5,
    look: 1.55,
    yaw: -0.62,
    beats: [
      { who: "portmanteau", clip: "idle", time: 1.2, say: [{ at: 0, title: "Portmanteau", text: "Lost luggage that nobody came for." }] },
      {
        who: "portmanteau",
        clip: "to-suitcase",
        time: 0,
        say: [{ at: 0.6, title: "Somebody comes!", text: "The tail goes into itself, the legs to the sides." }],
      },
      { who: "portmanteau", clip: "suitcase", time: 3, say: [{ at: 0, title: "A suitcase", text: "Only a suitcase. Did it move?" }] },
      {
        who: "portmanteau",
        clip: "from-suitcase",
        time: 0,
        say: [{ at: 0.2, title: "Surprise!", text: "It stands up, and there is its tail again." }],
      },
      { who: "portmanteau", clip: "bite", time: 0, say: [{ at: 0, title: "Surprise!", text: "It was hungry." }] },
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
      { who: "tocsin", clip: "burst", time: 0 },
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
      creatures: Record<string, Creature>;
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
  assembly: Assembly;
  clips: Record<string, Clip>;
  twin?: Actor;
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

window.openFilm = async ({ name, library, creatures, loadouts, W, H, files }) => {
  film = FILMS[name]!;
  stage.renderer.setSize(W, H, true);
  cam.aspect = W / H;
  if (film.cards || film.chat || speaks()) cam.setViewOffset(W, H, -W * (speaks() ? 0.19 : 0.25), 0, W, H);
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
      c = creatures[who],
      a = c ? assembleCreature(c, BODIES[c.body]!) : assemble(library.mechs[l?.base ?? who]!, l ?? {}, library),
      mech = buildMech(a);
    inkLines(mech);
    actors[who] = { ground: wallOf(who, library, l, c), mech, assembly: a, clips: clipsOf(a) };
    if (film.twin) {
      const stiff = buildMech(a);
      inkLines(stiff);
      const bolted = Object.fromEntries(BONES.map((b) => [b.name, 0]));
      actors[who].twin = { ...actors[who], mech: stiff, clips: clipsOf({ ...a, loose: bolted }) };
    }
  }
  for (const b of film.beats) {
    if (!actors[b.who]!.clips[b.clip]) throw new Error(`${b.who} has no clip "${b.clip}"`);
    const { time, fold: [leap, land] = [0, 0] } = actors[b.who]!.clips[b.clip]!;
    b.time ||= time / (b.speed ?? 1);
    for (const w of b.say ?? []) if (typeof w.at !== "number") w.at = (leap + (land - leap) * w.at.fold) / (b.speed ?? 1);
  }
  return Math.round(film.beats.reduce((n, b) => n + b.time, 0) * FPS);
};

function pose({ mech, clips, assembly }: Actor, clip: string, time: number) {
  const c = clips[clip]!;
  stand(mech, sample(c, c.loop ? time % c.time : Math.min(time, c.time)), assembly);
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
    if (on) stage.scene.remove(on.mech.object, ...(on.twin ? [on.twin.mech.object] : []));
    for (const l of loose) stage.scene.remove(l.mesh);
    loose = [];
    stage.scene.add(a.mech.object, ...(a.twin ? [a.twin.mech.object] : []));
    stage.setGround(a.ground);
    on = a;
  }
  // The run keeps one clock across all mechs, so a change of armour lands in the middle of a stride.
  const loops = a.clips[b.clip]!.loop && film.beats.every((x) => x.clip === b.clip);
  const time = (b.from ?? 0) + (loops ? i / FPS : t * (b.speed ?? 1));
  pose(a, b.clip, time);
  if (a.twin) pose(a.twin, b.clip, time);
  if (b.grow) for (const [at, s] of b.grow) (t >= at ? a.mech.attach : a.mech.detach)(s);
  if (b.grow && t > Math.max(...b.grow.map(([at]) => at)) + 0.33) for (const s of Object.keys(a.mech.pieces) as Slot[]) a.mech.attach(s); // the add-ons come last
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
    up = 0.16,
    look = film.look ?? 1.12;
  cam.position.set(Math.sin(yaw) * Math.cos(up) * d, look + Math.sin(up) * d, Math.cos(yaw) * Math.cos(up) * d);
  cam.lookAt(0, look, 0);
  // Side by side, and each turned so that the camera sees both from the same angle.
  for (const [who, x] of [
    [a.twin, -1.15],
    [a.twin && a, 1.15],
  ] as const) {
    who?.mech.object.position.set(x * Math.cos(yaw), 0, -x * Math.sin(yaw));
    who?.mech.object.rotation.set(0, -Math.atan2(x, d), 0);
  }
  stage.renderer.render(stage.scene, cam);
  if (film.twin) {
    pen.drawImage(stage.renderer.domElement, 0, 0);
    pen.fillStyle = "#1b1d22";
    pen.font = '800 40px "Archivo"';
    pen.textAlign = "center";
    pen.fillText("bolted on", paper.width * 0.33, 80);
    pen.fillText("loose", paper.width * 0.68, 80);
    return paper.toDataURL("image/jpeg", 0.95);
  }
  if (!film.cards && !film.chat && !speaks()) return stage.renderer.domElement.toDataURL("image/jpeg", 0.95);
  pen.drawImage(stage.renderer.domElement, 0, 0);
  if (speaks()) {
    const now = b.say?.findLast((w) => t >= (w.at as number));
    if (now) drawWords(now);
    return paper.toDataURL("image/jpeg", 0.95);
  }
  return withCards(i / FPS);
};
const speaks = () => film.beats.some((b) => b.say);
/** Red for a slot that must be filled, blue for an extra: the same colours as the words say. */
const TAGS = { must: "#c62f2f", extra: "#2b5fc4" };
function drawWords({ title, text, tag }: Words) {
  const x = 64,
    wide = 400;
  let y = 250;
  pen.textBaseline = "alphabetic";
  if (tag) {
    pen.font = '700 24px "Archivo"';
    const w = pen.measureText(tag).width + 28;
    pen.fillStyle = TAGS[tag];
    pen.beginPath();
    pen.roundRect(x, y - 92, w, 38, 8);
    pen.fill();
    pen.fillStyle = "#fff";
    pen.fillText(tag, x + 14, y - 65);
  }
  pen.fillStyle = "#1b1d22";
  pen.font = '800 60px "Archivo"';
  pen.fillText(title, x, y);
  pen.font = '500 30px "Archivo"';
  let line = "";
  for (const word of [...text.split(" "), ""]) {
    if (word && pen.measureText(`${line} ${word}`).width < wide) line += ` ${word}`;
    else {
      pen.fillText(line.trim(), x, (y += 42));
      line = word;
    }
  }
}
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
