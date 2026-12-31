// The hangar page: a wall of pictures, and behind each picture one live robot to fit out, knock apart and move.
// Only one robot is ever alive, so the page costs the same with 20 designs or 200.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, type BuiltMech, assemble, buildMech, buildModule } from "../src/build.ts";
import { Player } from "../fx/core.ts";
import type { Effect } from "../fx/format.ts";
import { Show } from "../fx/show.ts";
import { CLIPS, GROUPS, formOf } from "../src/clips.ts";
import { bundleOf } from "../src/effects.ts";
import { strikeOf } from "../src/facts.ts";
import { type Clip, clipsOf, makeClips } from "../src/moves.ts";
import { type Style, gameFiles, summary } from "../src/game.ts";
import { zip } from "../src/pack.ts";
import { REGIONS, SIZES, SLOTS, SLOT_TYPES, mountOf, regionNames, regionUnder, slotNames, spread } from "../src/slots.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import type { Library, Loadout, Mech, RegionName, SlotName } from "../src/types.ts";
import { runtimeName } from "../src/skeleton.ts";
import { validate } from "../src/validate.ts";
import { wallOf } from "./colors.ts";
import { Particles, poseOf } from "./particles.ts";

declare global {
  interface Window {
    FORGE: Library & { loadouts: Record<string, Loadout>; creatures: Record<string, Creature>; pictures: Record<string, string> };
    claude?: {
      use?: (name: "downloads") => Promise<{ save(o: { filename: string; data: Uint8Array }): Promise<unknown> } | null>;
      hot?: { data?: Partial<State>; snapshot?: (fn: () => State) => void; ready?: (fn: (old: Partial<State>) => void) => void };
    };
  }
}
type Kit = { regions: Partial<Record<RegionName, string>>; slots: Partial<Record<SlotName, string>> };
interface State {
  /** The robot on the stage, or "all" for the wall. */
  pick: string;
  clip: string;
  ink: boolean;
  clay: boolean;
  bare: boolean;
  play: boolean;
  spin: boolean;
  hammer: boolean;
  /** Change left and right together. */
  pair: boolean;
  tab: Tab;
  /** Which kind of moves the Moves tab shows. */
  group: string;
  /** The slot or region whose choices are open. */
  at: string | null;
  text: Record<string, string>;
  kits: Record<string, Kit>;
}
interface Shown {
  /** What plays his effects, and what draws them. */
  show: Show<Effect, Player>;
  particles: Particles;
  mech: BuiltMech;
  assembly: Assembly;
  /** Which slots still have their part: a gun that was knocked off fires no more. */
  armed: string;
  mixer: THREE.AnimationMixer;
  clips: Record<string, Clip>;
  acts: Record<string, THREE.AnimationClip>;
  action?: THREE.AnimationAction;
}
interface Bit {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  half: number;
}

const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T;
const LIB = window.FORGE,
  mechNames = Object.keys(LIB.mechs),
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const state: State = {
  pick: "all",
  clip: "idle",
  ink: true,
  clay: false,
  bare: false,
  play: !calm,
  spin: false,
  hammer: false,
  pair: true,
  tab: "set",
  group: "Move",
  at: null,
  text: {},
  kits: {},
};
const stage = makeStage($<HTMLCanvasElement>("view")),
  cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100),
  orbit = new OrbitControls(cam, $("view"));
Object.assign(orbit, { enableDamping: true, enablePan: false, maxPolarAngle: 1.62, minDistance: 3 });
let shown: Shown | null = null,
  bits: Bit[] = [],
  restAt = 0,
  exported = "";

// --- what is on show ------------------------------------------------------------------------------
/** The robot on the stage. */
const s0 = () => shown!,
  /** Another body than the robot's. It is one whole design: nothing on it can be swapped. */
  creature = (n = state.pick) => LIB.creatures[n],
  wall = (n: string) => wallOf(n, LIB, LIB.loadouts[n], LIB.creatures[n]),
  baseName = (n = state.pick) => LIB.loadouts[n]?.base ?? n;
const stockText = (n: string) =>
  JSON.stringify(LIB.mechs[baseName(n)], null, 1).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, v: string) => `[${v.replace(/\s+/g, " ")}]`);
function definition(n: string): Mech {
  const stock = LIB.mechs[baseName(n)]!,
    own = state.text[baseName(n)];
  if (!own) return stock;
  try {
    const bp = JSON.parse(own) as Mech;
    return validate(bp, { motion: false, library: LIB }).errors.length ? stock : bp;
  } catch {
    return stock;
  }
}
/** The set its author designed, and the harness checked. */
const ownKit = (n: string): Kit => {
  const l = LIB.loadouts[n],
    bp = LIB.mechs[baseName(n)]!;
  return { regions: spread(l?.regions, REGIONS), slots: { ...spread(bp.slots, SLOTS), ...spread(l?.slots, SLOTS) } };
};
const kitOf = (n: string): Kit => state.kits[n] ?? ownKit(n);
/** He wears something that his author did not give him. Nobody tested that. */
const mixed = (n = state.pick) => {
  if (creature(n)) return false;
  const kit = state.kits[n],
    own = ownKit(n),
    base = baseName(n);
  return (
    !!kit &&
    (regionNames.some((r) => (kit.regions[r] ?? base) !== (own.regions[r] ?? base)) ||
      slotNames.some((x) => (kit.slots[x] ?? "none") !== (own.slots[x] ?? "none")))
  );
};
const loadoutOf = (n: string): Partial<Loadout> => {
  const l = LIB.loadouts[n],
    k = kitOf(n),
    bare = Object.fromEntries(slotNames.map((s) => [s, "none"]));
  return { ...(l && { name: l.name, title: l.title, concept: l.concept, base: l.base }), regions: k.regions, slots: { ...bare, ...k.slots } };
};

/** What stands on the stage for this name: a robot with what it wears now, or a creature. */
const designOf = (n = state.pick): Assembly => {
  const c = creature(n);
  return c ? assembleCreature(c, BODIES[c.body]!) : assemble(definition(n), loadoutOf(n), LIB);
};
/** Takes the robot off the stage. */
function clear() {
  sweep();
  if (!shown) return;
  stage.scene.remove(shown.mech.object);
  shown.particles.dispose();
  shown.mixer.stopAllAction();
  shown.mech.skeleton.dispose();
  for (const p of Object.values(shown.mech.pieces)) {
    p.mesh.geometry.dispose();
    p.lines?.forEach((l) => l.geometry.dispose());
  }
  shown = null;
}
function show(aim = true) {
  clear();
  const a = designOf(),
    mech = buildMech(a, { onlyFrame: state.bare }),
    lines = inkLines(mech);
  for (const l of lines) l.visible = state.ink;
  if (state.clay)
    for (const p of Object.values(mech.pieces))
      p.mesh.material = p.mesh.material.map(
        () =>
          new THREE.MeshStandardMaterial({ color: "#d6d2c9", roughness: 0.8, polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 1 }),
      );
  mech.object.rotation.y = 0.12;
  stage.scene.add(mech.object);
  const particles = new Particles(),
    show = new Show(bundleOf(a) ?? { effects: [], cues: [] }, new Player(24), (n) => {
      const slot = slotNames.find((s) => n.includes(`_${runtimeName(s)}_`)); // shot off: it does not play any more
      return slot && !mech.pieces[slot]?.mesh.visible ? undefined : poseOf(mech.object.getObjectByName(n));
    });
  stage.scene.add(particles.group);
  shown = {
    show,
    particles,
    mech,
    armed: "",
    assembly: a,
    mixer: new THREE.AnimationMixer(mech.object),
    clips: clipsOf(a),
    acts: Object.fromEntries(makeClips(a).map((c) => [c.name, c])),
  };
  const g = wall(state.pick);
  stage.setGround(g);
  $("stage").style.background = g;
  if (aim) frame();
  shown.armed = armed(shown);
  act(state.clip, 0);
  dock();
}
/** The form that the move of now belongs to, also on the way to it and back. */
const formNow = () => formOf(s0().clips[state.clip] ?? { group: GROUPS[0] });
function frame() {
  const form = formNow(),
    t = Math.tan((cam.fov * Math.PI) / 360),
    own = creature() && new THREE.Box3().setFromObject(s0().mech.object, true), // a beast is long, a bird is wide, a giant is both
    size = own?.getSize(new THREE.Vector3()),
    d = Math.max((size ? Math.max(1.1, size.y * 0.75) : 1.5) / t, (size ? Math.max(size.x, size.z) * 0.62 : form ? 1.7 : 1.2) / t / cam.aspect),
    y = own ? own.getCenter(new THREE.Vector3()).y : form === "tank" ? 0.8 : cam.aspect < 1 ? 1.42 : 1.25; // on a phone the words stand over its head
  stage.shade(2.6);
  orbit.target.set(0, y, 0);
  cam.position.set(-d * 0.3, y + d * 0.16, d * 0.94);
  orbit.maxDistance = d * 2.2;
  orbit.update();
}
function act(name: string, fade = 0.18) {
  const s = s0(),
    inForm = () => formNow(),
    wasMode = inForm();
  if (!s.clips[name]) name = Object.keys(s.clips)[0]!; // he has lost what it takes, or this body has no such move
  state.clip = name;
  restAt = 0;
  const c = s.clips[name]!,
    a = s.mixer.clipAction(s.acts[name]!);
  if (c.group !== state.group) {
    state.group = c.group;
    if (state.tab === "moves") moves(s);
  }
  a.reset();
  a.setLoop(c.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
  a.clampWhenFinished = true;
  a.play();
  if (s.action && s.action !== a) s.action.crossFadeTo(a, fade || 0.001, false);
  s.action = a;
  s.mixer.update(0);
  if (wasMode !== inForm()) frame();
  press();
}

// --- breaking and mending -------------------------------------------------------------------------
function sweep() {
  for (const b of bits) {
    stage.scene.remove(b.mesh);
    b.mesh.geometry.dispose();
  }
  bits = [];
}
const armed = (s: Shown) =>
  Object.keys({ ...s.assembly.holds, ...s.assembly.guns })
    .filter((slot) => s.mech.pieces[slot as SlotName]?.mesh.visible)
    .join();
/** What he can do depends on what he carries. A weapon is knocked off, or put back: his moves change with it. */
function rearm(s: Shown) {
  const now = armed(s);
  if (now === s.armed) return;
  s.armed = now;
  const left = <T>(all: Partial<Record<SlotName, T>>) => Object.fromEntries(Object.entries(all).filter(([slot]) => now.split(",").includes(slot))),
    mover = { ...s.assembly, holds: left(s.assembly.holds), guns: left(s.assembly.guns) };
  s.clips = clipsOf(mover);
  s.mixer.stopAllAction();
  s.acts = Object.fromEntries(makeClips(mover).map((c) => [c.name, c]));
  s.action = undefined;
  act(state.clip);
}
function knock(s: Shown, slot: string) {
  s.mech.object.updateMatrixWorld(true);
  const from = s.mech.object.position,
    broke = poseOf(s.mech.object.getObjectByName(`socket_${runtimeName(slot)}`));
  if (broke) s.show.tell("break", broke, slot);
  for (const mesh of s.mech.detach(slot as SlotName)) {
    if (calm) {
      mesh.geometry.dispose();
      continue;
    }
    const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3()),
      away = mesh.position.clone().sub(from).setY(0).normalize();
    bits.push({
      mesh,
      v: away.multiplyScalar(1 + Math.random()).add(new THREE.Vector3(0, 2 + Math.random(), 0.6)),
      spin: new THREE.Vector3().randomDirection().multiplyScalar(6),
      half: Math.max(0.03, Math.min(size.x, size.y, size.z) / 2),
    });
    stage.scene.add(mesh);
  }
  rearm(s);
  while (bits.length > 90) stage.scene.remove(bits.shift()!.mesh);
  dock();
}
function fall(dt: number) {
  for (const b of bits) {
    b.v.y -= 9 * dt;
    b.mesh.position.addScaledVector(b.v, dt);
    const w = b.spin.length();
    if (w > 0.01) b.mesh.rotateOnWorldAxis(b.spin.clone().normalize(), w * dt);
    if (b.mesh.position.y < b.half) {
      b.mesh.position.y = b.half;
      b.v.set(b.v.x * 0.55, Math.abs(b.v.y) > 0.5 ? -b.v.y * 0.32 : 0, b.v.z * 0.55);
      b.spin.multiplyScalar(0.5);
    }
  }
}
// --- the pointer: point at a part to see its name, click it to change it, or knock it off with the hammer ----------
const ray = new THREE.Raycaster();
/** The piece under the pointer. */
function under(e: PointerEvent): string | null {
  const r = $("view").getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
  let best = Infinity,
    out: string | null = null;
  for (const [slot, p] of Object.entries(s0().mech.pieces))
    if (p.mesh.visible) {
      p.mesh.computeBoundingSphere(); // the pose moved since the last look
      p.mesh.computeBoundingBox();
      const hit = ray.intersectObject(p.mesh, false)[0];
      if (hit && hit.distance < best) {
        best = hit.distance;
        out = p.kind === "frame" ? null : slot;
      }
    }
  return out;
}
const glowPaint = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.38, depthWrite: false });
let glow: THREE.SkinnedMesh | null = null,
  lit = "";
/** Lights one piece up: the one under the pointer, or the one whose choices are open. */
function light(slot: string | null) {
  const s = s0(),
    piece = slot ? s.mech.pieces[slot as SlotName] : undefined,
    key = piece?.mesh.visible ? piece.mesh.uuid : "";
  if (key === lit) return;
  lit = key;
  glow?.removeFromParent();
  glow = null;
  if (!key) return;
  glow = new THREE.SkinnedMesh(piece!.mesh.geometry, glowPaint);
  glow.frustumCulled = false;
  s.mech.object.add(glow);
  glow.bind(s.mech.skeleton, new THREE.Matrix4());
}
const tag = $<HTMLDivElement>("tag");
function point(e: PointerEvent | null) {
  const hit = e && under(e),
    r = $("stage").getBoundingClientRect();
  tag.hidden = !hit;
  $("view").style.cursor = hit ? "pointer" : "grab";
  if (hit) {
    tag.textContent = `${state.hammer ? "Knock off: " : ""}${wearing(hit)}`;
    const x = Math.min(e.clientX - r.left + 16, r.width - tag.offsetWidth - 8),
      y = Math.max(8, e.clientY - r.top - 44);
    tag.style.transform = `translate(${x}px, ${y}px)`;
  }
  light(hit || at());
}
let down: [number, number] | null = null,
  waiting = false;
$("view").addEventListener("pointerdown", (e) => {
  down = [e.clientX, e.clientY];
  tag.hidden = true;
});
$("view").addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || e.buttons || waiting) return;
  waiting = true;
  setTimeout(() => {
    waiting = false;
    if (!down && shown) point(e);
  }, 60);
});
$("view").addEventListener("pointerleave", () => point(null));
$("view").addEventListener("pointerup", (e) => {
  const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6;
  down = null;
  if (!still) return;
  const hit = under(e);
  if (hit && state.hammer) knock(s0(), hit);
  else {
    state.at = hit;
    if (hit && state.tab !== "mix") open("set");
    else dock();
  }
  if (e.pointerType === "mouse") point(e);
});
$("view").addEventListener("keydown", (e) => {
  const turn = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key],
    zoom = { "+": 0.88, "=": 0.88, "-": 1.14 }[e.key];
  if (!turn && !zoom) return;
  e.preventDefault();
  const from = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target));
  from.theta += turn?.[0] ?? 0;
  from.phi = Math.min(1.6, Math.max(0.15, from.phi + (turn?.[1] ?? 0)));
  from.radius = Math.min(orbit.maxDistance, Math.max(orbit.minDistance, from.radius * (zoom ?? 1)));
  cam.position.setFromSpherical(from).add(orbit.target);
});

// --- small pictures for the cards -------------------------------------------------------------------
const pictures = new Map<string, string>(),
  queue: Element[] = [];
let booth: { stage: ReturnType<typeof makeStage>; cam: THREE.PerspectiveCamera } | null = null;
/** Fills an <img> when there is a quiet moment. `make` returns the thing to photograph. */
function picture(img: HTMLImageElement, key: string, make: () => THREE.Object3D, from: [number, number, number]) {
  const have = pictures.get(key);
  if (have) {
    img.src = have;
    return;
  }
  drawWhenSeen(img, () => {
    if (!pictures.has(key)) {
      if (!booth) {
        const canvas = Object.assign(document.createElement("canvas"), { width: 248, height: 184 });
        booth = { stage: makeStage(canvas, { preserve: true, clear: true }), cam: new THREE.PerspectiveCamera(16, 248 / 184, 0.05, 60) };
        booth.stage.renderer.setSize(248, 184, false);
        booth.stage.floor.visible = false;
      }
      const { stage: b, cam: c } = booth,
        o = make();
      b.scene.add(o);
      o.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(o, true),
        at = box.getCenter(new THREE.Vector3()),
        r = box.getSize(new THREE.Vector3()).length() / 2;
      c.position
        .set(...from)
        .normalize()
        .multiplyScalar((r * 0.86) / Math.tan((8 * Math.PI) / 180))
        .add(at);
      c.lookAt(at);
      b.renderer.render(b.scene, c);
      pictures.set(key, b.renderer.domElement.toDataURL("image/webp", 0.85));
      b.scene.remove(o);
      o.traverse((m) => {
        if (m instanceof THREE.Mesh) m.geometry.dispose();
      });
    }
    img.src = pictures.get(key)!;
  });
}
/** Only what is on the screen gets drawn, one picture at a time. */
const jobs = new WeakMap<Element, () => void>(),
  seen = new IntersectionObserver((entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        seen.unobserve(e.target);
        queue.push(e.target);
        if (queue.length === 1) setTimeout(develop, 60);
      }
  });
function drawWhenSeen(img: Element, job: () => void) {
  jobs.set(img, job);
  seen.observe(img);
}
function develop() {
  const img = queue[0]!;
  if (img.isConnected) jobs.get(img)!();
  queue.shift();
  if (queue.length) setTimeout(develop, 16);
}
/** For the wall: the design as its author made it. */
const stockOf = (n: string) => () => buildMech(creature(n) ? designOf(n) : assemble(LIB.mechs[baseName(n)]!, LIB.loadouts[n] ?? {}, LIB)).object;

// --- the dock: five tabs, one row of choices -------------------------------------------------------
// "set" comes first: the robot as designed. "mix" comes last: swaps that nobody tested.
type Tab = "set" | "moves" | "look" | "export" | "mix";
const TABS: Tab[] = ["set", "moves", "look", "export", "mix"];
/** The place that is open, in the two tabs that show places. */
const at = () => (state.tab === "set" || state.tab === "mix" ? state.at : null);
const nice = (s: string) => {
  const [a = "", side] = s.replace(/-/g, " ").split(".");
  return side ? `${side === "L" ? "Left" : "Right"} ${a}` : a[0]!.toUpperCase() + a.slice(1);
};
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const list = (id: string, items: [string, string][]) =>
  $(id).replaceChildren(...items.map(([className, textContent]) => el("li", { className, textContent })));
const isRegion = (k: string): k is RegionName => k in REGIONS;
const titleOf = (n: string) => (LIB.loadouts[n] ?? LIB.creatures[n] ?? LIB.mechs[n]!).title;
/** "Right hand: Thermal rifle" */
function wearing(k: string): string {
  if (creature()) return nice(k);
  const kit = kitOf(state.pick),
    on = isRegion(k) ? (kit.regions[k] ?? baseName()) : (kit.slots[k as SlotName] ?? "none");
  return `${nice(k)}: ${on === "none" ? (isRegion(k) ? "bare frame" : "empty") : isRegion(k) ? LIB.mechs[on]!.title : LIB.modules[on]!.title}`;
}
function fitting(slot: SlotName): string[] {
  const bp = definition(state.pick),
    { form } = SLOT_TYPES[SLOTS[slot].type],
    region = regionUnder(slot),
    lender = region && kitOf(state.pick).regions[region],
    mount = mountOf((lender && LIB.mechs[lender]) || bp, slot);
  if (mount === false || (region && lender === "none") || (form && !bp.modes?.[form])) return [];
  return Object.values(LIB.modules)
    .filter((m) => m.fits.includes(SLOTS[slot].type) && (!mount?.max || SIZES.indexOf(m.size) <= SIZES.indexOf(mount.max)))
    .map((m) => m.name);
}
/** Armour comes in pairs, and so do the things on it. Hands and shields do not. */
const twin = (k: string) => (/^(hand|arm)\./.test(k) || !/\.[LR]$/.test(k) ? null : k.endsWith("L") ? k.replace(/L$/, "R") : k.replace(/R$/, "L"));
function wear(k: string, value: string) {
  const kit = structuredClone(kitOf(state.pick)),
    put = (key: string) => {
      if (isRegion(key)) kit.regions[key] = value;
      else kit.slots[key as SlotName] = value;
    };
  put(k);
  const other = twin(k);
  if (other && state.pair) put(other);
  state.kits[state.pick] = kit;
  // Swapping armour can take a hardpoint away; whatever sat there goes too.
  for (const s of slotNames) if (kit.slots[s] && kit.slots[s] !== "none" && !fitting(s).includes(kit.slots[s]!)) kit.slots[s] = "none";
  if (!mixed()) delete state.kits[state.pick];
  tryMix(`${wearing(k)}.`);
}
const any = <T>(of: T[]) => of[Math.floor(Math.random() * of.length)]!;
/** One mix out of about 4 x 10^15. Left and right get the same, so he still looks like one robot. */
function surprise() {
  const kit: Kit = (state.kits[state.pick] = { regions: {}, slots: {} }),
    pair = <K extends string>(k: K) => (twin(k) ?? k) as K;
  for (const r of regionNames) kit.regions[r] = kit.regions[pair(r)] ?? any(mechNames);
  for (const x of slotNames) if (fitting(x).length) kit.slots[x] = kit.slots[pair(x)] ?? any(fitting(x));
  for (const x of slotNames) if (kit.slots[x] && !fitting(x).includes(kit.slots[x])) kit.slots[x] = "none";
  tryMix("A new mix. Nobody tested it.");
}
function unmix() {
  delete state.kits[state.pick];
  $("news").textContent = `${titleOf(state.pick)} as designed.`;
  show(false);
}

/** The mark near his name: he is not the original. We do not test a mix, so the page never judges one. */
const mark = () => {
  $("mixed").hidden = !mixed();
  $("concept").hidden = mixed(); // it tells of the original
};
/** Puts a mix on the stage. One that cannot be built must not stop the page: he goes back to his own set. */
function tryMix(said: string) {
  try {
    show(false);
    $("news").textContent = said;
  } catch {
    delete state.kits[state.pick];
    show(false);
    $("mixsay").hidden = false;
    $("mixsay").textContent = $("news").textContent = "That mix cannot be built, so he is back to the original.";
  }
}

const card = (label: string, on: boolean, click: () => void, ground?: string) => {
  const b = el("button", { className: "card", onclick: click }, el("img", { alt: "" }), el("span", { textContent: label }));
  if (ground) b.style.setProperty("--ground", ground);
  b.setAttribute("aria-pressed", `${on}`);
  return b;
};
const button = (label: string, on: boolean | null, click: () => void) => {
  const b = el("button", { textContent: label, onclick: click });
  if (on !== null) b.setAttribute("aria-pressed", `${on}`);
  return b;
};

/** What lies in the tray of the open tab. Rebuilt from the state each time: it is one row. */
function dock() {
  const s = s0(),
    c = creature(),
    bp = c ? null : definition(state.pick);
  $("t-mix").hidden = $("open").hidden = !bp;
  if (!bp && state.tab === "mix") state.tab = "set";
  for (const t of TABS) {
    const on = t === state.tab;
    $(`t-${t}`).setAttribute("aria-selected", `${on}`);
    $(`t-${t}`).tabIndex = on ? 0 : -1;
    $(`p-${t}`).hidden = !on;
  }
  $("name").textContent = titleOf(state.pick);
  $("concept").textContent = s.assembly.concept ?? "";
  const k = at(),
    form = bp && k && !isRegion(k) && SLOT_TYPES[SLOTS[k as SlotName].type].form;
  // Show him as what the open place belongs to: the parts of a form are hidden on the robot, and what he carries in a form.
  const now = state.clip.startsWith("from-") ? undefined : formNow();
  if (form && s.clips[form] && now !== form) act(`to-${form}`);
  else if (bp && now && /^(hand|arm)\./.test(k ?? "")) act(`from-${now}`);
  mark();
  if (state.tab === "set") ownSet(bp, s);
  if (state.tab === "mix" && bp) mix(bp);
  if (state.tab === "moves") moves(s);
  if (state.tab === "look")
    $("facts").textContent =
      `${s.mech.stats.triangles.toLocaleString("en")} triangles. ${c ? `Every ${c.body}` : "Every robot"} has the same ${s.mech.skeleton.bones.length} bones. ${Object.keys(s.clips).length} moves${c ? "" : " fit what this one carries"}.`;
  if (exported !== state.pick)
    list("exported", [
      [
        "",
        `${mixed() ? `This is a crazy mix, not ${titleOf(state.pick)} as designed. Nobody tested it. ` : ""}You get a zip with three GLB files: near, middle and far. Closed surfaces, one material, every move.`,
      ],
    ]);
  light(k);
  press();
  requestAnimationFrame(edges);
}
const place = (key: string, on: boolean | null, click: () => void) => {
  const [where, what] = wearing(key).split(": "),
    b = el("button", { className: "place", onclick: click }, where!, ...(what ? [el("small", { textContent: what })] : []));
  if (on !== null) b.setAttribute("aria-pressed", `${on}`);
  return b;
};
/** His own set: what he wears, to look at and to knock off, and his forms. Nothing is swapped here. */
function ownSet(bp: Mech | null, s: Shown) {
  const k = state.at,
    places = bp
      ? [...slotNames.filter((x) => (kitOf(state.pick).slots[x] ?? "none") !== "none"), ...regionNames]
      : s.assembly.chunks.slice(1).map((c) => c.slot as string),
    piece = k && s.mech.pieces[k as SlotName],
    off = piece && !piece.mesh.visible,
    l = LIB.loadouts[state.pick],
    forms = Object.keys(bp?.modes ?? creature()?.forms ?? {}).filter((f) => s.clips[f]);
  $("setbar").replaceChildren(
    el("strong", { textContent: k ? nice(k) : mixed() ? "What he wears now" : l ? "A refit, as designed" : "As designed" }),
    ...(k
      ? [
          ...(piece ? [button(off ? "Put back" : "Break off", null, () => (off ? mend(k) : knock(s, k)))] : []),
          ...(bp ? [button("Swap it \u2192", null, () => open("mix"))] : []),
        ]
      : [
          el("span", {
            textContent: mixed()
              ? "A crazy mix. Nobody tested it."
              : `${l ? "This refit" : bp ? "His own set" : `A ${creature()!.body}`}: the harness checked it in every move. Click a part to look at it.`,
          }),
        ]),
    ...forms.map((f) => {
      const b = button(`Become a ${f}`, false, () =>
        act(s.clips[state.clip]?.group === f && !state.clip.startsWith("from-") ? `from-${f}` : `to-${f}`),
      );
      b.dataset.f = f;
      return b;
    }),
  );
  const look = (key: string) =>
    place(key, key === k, () => {
      state.at = key === k ? null : key;
      dock();
    });
  $("set").replaceChildren(...places.map(look));
}
function mix(bp: Mech) {
  const bar = $("mixbar"),
    strip = $("mix"),
    kit = kitOf(state.pick),
    k = state.at,
    keep = strip.scrollLeft;
  $("mixsay").hidden = !!k;
  if (!k) {
    $("mixsay").textContent = "This is something crazy. Parts from different robots may cut each other. Nobody tested it: you are the tester.";
    bar.replaceChildren(
      button("Surprise me", null, surprise),
      // The way back is the button next to his name: it is there on every tab.
      ...(mixed() ? [Object.assign(button("Copy as file", null, copyKit), { id: "copykit" })] : []),
    );
    const go = (key: string) =>
      place(key, null, () => {
        state.at = key;
        dock();
        $("mixbar").querySelector("button")?.focus();
      });
    strip.replaceChildren(...slotNames.filter((x) => fitting(x).length).map(go), ...regionNames.map(go));
    strip.scrollLeft = mixFor ? 0 : keep; // the row of cards was somewhere else
    mixFor = "";
    return;
  }
  // One place is open: what could go there, in pictures.
  const other = twin(k),
    now = isRegion(k) ? (kit.regions[k] ?? baseName()) : (kit.slots[k as SlotName] ?? "none");
  bar.replaceChildren(
    button("\u2190 All places", null, () => {
      state.at = null;
      dock();
      $("mix").querySelector("button")?.focus();
    }),
    el("strong", { textContent: nice(k) }),
    ...(other
      ? [
          button("Both sides", state.pair, () => {
            state.pair = !state.pair;
            dock();
          }),
        ]
      : []),
    ...(isRegion(k)
      ? REGIONS[k].carries.filter((c) => fitting(c).length)
      : [regionUnder(k as SlotName)].filter((r) => r !== undefined && r !== null)
    ).map((c) =>
      button(`${nice(c!)} \u2192`, null, () => {
        state.at = c!;
        dock();
      }),
    ),
  );
  const options: HTMLElement[] = [];
  const none = card(isRegion(k) ? "Bare frame" : "Empty", now === "none", () => wear(k, "none"));
  none.querySelector("img")!.replaceWith(el("i"));
  if (isRegion(k))
    for (const m of mechNames) {
      const c = card(LIB.mechs[m]!.title, now === m, () => wear(k, m), wall(m));
      picture(c.querySelector("img")!, `${m}/${k}`, () => armourOf(m, k), [k.endsWith("R") ? -0.5 : 0.5, 0.25, k === "pack" ? -1 : 1]);
      options.push(c);
    }
  else
    for (const m of fitting(k as SlotName)) {
      const c = card(LIB.modules[m]!.title, now === m, () => wear(k, m));
      picture(
        c.querySelector("img")!,
        `${m}@${baseName()}`,
        () => buildModule(LIB.modules[m]!, bp),
        SIDE[SLOTS[k as SlotName].type] ?? [1, 0.45, 0.7],
      );
      options.push(c);
    }
  strip.replaceChildren(...options, none);
  if (mixFor === k) strip.scrollLeft = keep;
  else strip.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  mixFor = k;
}
let mixFor = "";
/** From where each kind of module looks best. */
const SIDE: Record<string, [number, number, number]> = { hand: [1, 0.35, 0.45], arm: [0.35, 0.2, 1], back: [0.6, 1, -0.5], drone: [0.7, 0.35, 1] };
/** One region of a robot, alone. */
function armourOf(m: string, region: RegionName): THREE.Object3D {
  const built = buildMech(assemble(LIB.mechs[m]!, { slots: Object.fromEntries(slotNames.map((x) => [x, "none"])) }, LIB)),
    mesh = built.pieces[region]?.mesh;
  for (const p of Object.values(built.pieces)) if (p.mesh !== mesh) p.mesh.removeFromParent();
  return built.object;
}
/** Kinds of moves in one row, the moves of the open kind in the next. Only those that fit what he carries. */
function moves(s: Shown) {
  const all = Object.entries(s.clips),
    has = new Set<string>(all.map(([, c]) => c.group)),
    kinds = creature() ? [...has] : [...GROUPS, ...[...has].filter((g) => formOf({ group: g }))];
  if (!kinds.includes(state.group)) state.group = kinds[0]!;
  $("movekinds").replaceChildren(
    ...kinds.map((g) =>
      button(nice(g), g === state.group, () => {
        state.group = g;
        moves(s);
        requestAnimationFrame(edges);
        [...$("movekinds").querySelectorAll("button")][kinds.indexOf(g)]!.focus();
      }),
    ),
  );
  const row: HTMLElement[] = all
    .filter(([, c]) => c.group === state.group)
    .map(([name]) => {
      const b = button(nice(name.replace(`${state.group}-`, "")), null, () => {
        state.play = true;
        act(name);
      });
      b.dataset.c = name;
      return b;
    });
  // What he would need for the others.
  const missing = Object.entries(creature() ? {} : CLIPS).filter(([name, c]) => c.group === state.group && !s.clips[name]);
  for (const need of new Set(missing.map(([, c]) => c.needs![0]!)))
    row.push(el("span", { className: "needs", textContent: `With a ${need}: ${missing.filter(([, c]) => c.needs![0] === need).map(([name]) => nice(name).toLowerCase()).join(", ")}` })); // prettier-ignore
  $("clips").replaceChildren(...row);
  press();
}
const lines = new WeakMap<Clip, string>();
/** One line about the move that plays, with the numbers a game gets. Measured once. */
function about(s: Shown) {
  const c = s.clips[state.clip]!;
  if (!lines.has(c)) lines.set(c, tell(s, c));
  return lines.get(c)!;
}
function tell(s: Shown, c: Clip) {
  const strike = c.danger && strikeOf(s.assembly, c),
    shots = new Set(c.shots?.map((x) => x.at)).size;
  return [
    c.what,
    strike
      ? `Hits at ${c.hit} s and reaches ${strike.reach} m.`
      : shots
        ? `${shots === 1 ? "Fires" : `${shots} shots, the first`} at ${c.hit} s.`
        : "",
    c.free ? `The next move may start at ${c.free} s.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
/** Marks what is on. Cheap, so it runs after every small change. */
function press() {
  for (const b of document.querySelectorAll<HTMLElement>("[data-c]")) b.setAttribute("aria-pressed", `${b.dataset.c === state.clip}`);
  for (const b of document.querySelectorAll<HTMLElement>("[data-f]"))
    b.setAttribute("aria-pressed", `${s0().clips[state.clip]?.group === b.dataset.f && !state.clip.startsWith("from-")}`);
  for (const k of ["ink", "clay", "bare", "spin", "hammer"] as const) $(k).setAttribute("aria-pressed", `${state[k]}`);
  if (state.tab === "moves") $("what").textContent = about(s0());
  $("play").textContent = state.play ? "Pause" : "Play";
  $("repair").hidden = Object.values(s0().mech.pieces).every((p) => p.mesh.visible);
}
function mend(only?: string) {
  if (!only) sweep();
  const s = s0();
  for (const k of Object.keys(s.mech.pieces))
    if (k !== "frame" && (!only || k === only)) {
      s.mech.attach(k as SlotName);
      if (!state.ink)
        s.mech.pieces[k as SlotName]?.lines?.forEach((l) => {
          l.visible = false;
        });
    }
  rearm(s);
  dock();
}

function open(tab: Tab) {
  state.tab = tab;
  dock();
}
for (const t of TABS) $(`t-${t}`).onclick = () => open(t);
$("tabs").addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const here = TABS.filter((t) => !$(`t-${t}`).hidden); // a creature has no mix
  open(here[(here.indexOf(state.tab) + step + here.length) % here.length]!);
  $(`t-${state.tab}`).focus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && shown && state.at && !$<HTMLDialogElement>("edit").open) {
    state.at = null;
    dock();
  }
});

// The row slides sideways: with a finger, the wheel, the arrows, or by moving through it with Tab.
const strips = [...document.querySelectorAll<HTMLElement>(".strip")],
  row = () => strips.find((x) => x.offsetParent !== null),
  [earlier, later] = [document.querySelector<HTMLElement>(".more.left")!, document.querySelector<HTMLElement>(".more.right")!];
function edges() {
  const r = row();
  earlier.hidden = !r || r.scrollLeft < 8;
  later.hidden = !r || r.scrollLeft + r.clientWidth > r.scrollWidth - 8;
}
for (const s of strips) {
  s.addEventListener("scroll", edges, { passive: true });
  s.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || s.scrollWidth <= s.clientWidth) return;
      e.preventDefault();
      s.scrollLeft += e.deltaY;
    },
    { passive: false },
  );
}
for (const [b, way] of [
  [earlier, -1],
  [later, 1],
] as const)
  b.onclick = () => row()?.scrollBy({ left: way * row()!.clientWidth * 0.8, behavior: calm ? "auto" : "smooth" });

// --- the wall: every design as a picture. No 3D runs here ----------------------------------------------
const everyone = [...mechNames, ...Object.keys(LIB.creatures), ...Object.keys(LIB.loadouts)],
  KINDS: Record<string, (n: string) => boolean> = {
    All: () => true,
    Robots: (n) => n in LIB.mechs,
    Creatures: (n) => n in LIB.creatures,
    "Become a ship": (n) => !!LIB.mechs[n]?.modes?.ship,
    "Become a tank": (n) => !!LIB.mechs[n]?.modes?.tank,
    Refits: (n) => n in LIB.loadouts,
  };
const tile = (n: string) => {
  const l = LIB.loadouts[n],
    img = el("img", { alt: "", width: 400, height: 400 }),
    b = el("button", { className: "tile", onclick: () => go(n) }, img, el("strong", { textContent: titleOf(n) }));
  if (l) b.append(el("small", { textContent: `${LIB.mechs[l.base]!.title}, refitted` }));
  else if (creature(n)) b.append(el("small", { textContent: `a ${creature(n)!.body}` }));
  else if (LIB.mechs[n]!.modes) b.append(el("small", { textContent: `becomes a ${Object.keys(LIB.mechs[n]!.modes!).join(" or a ")}` }));
  b.dataset.m = n;
  b.style.background = wall(n);
  if (LIB.pictures[n]) img.src = LIB.pictures[n]!;
  else picture(img, n, stockOf(n), [-0.35, 0.2, 1]);
  return b;
};
$("tiles").append(...everyone.map(tile));
$("count").textContent = `${mechNames.length} robots, ${Object.keys(LIB.creatures).length} creatures`;
$("kinds").append(
  ...Object.entries(KINDS).map(([kind, has]) =>
    button(`${kind} ${everyone.filter(has).length}`, kind === "All", () => {
      for (const b of $("kinds").children) b.setAttribute("aria-pressed", `${b.textContent!.startsWith(kind)}`);
      for (const b of $("tiles").children) (b as HTMLElement).hidden = !has((b as HTMLElement).dataset.m!);
    }),
  ),
);

/** Shows what `state.pick` says: the wall, or one robot. */
function arrive(from = "all") {
  const all = state.pick === "all";
  $("wall").hidden = !all;
  exported = "";
  clearTimeout(wait);
  $<HTMLDialogElement>("edit").close();
  $("stage").hidden = $("dock").hidden = all;
  stage.renderer.setAnimationLoop(null);
  if (all) clear();
  else {
    fit();
    show();
    stage.renderer.setAnimationLoop(tick);
  }
  tag.hidden = true;
  if (all) document.querySelector<HTMLElement>(`[data-m="${from}"]`)?.focus();
  else if (from === "all") $("home").focus();
}
/** To a robot, or to "all". The browser's Back button leads back, except from robot to robot with the arrows. */
const go = (n: string, how: "pushState" | "replaceState" = "pushState") => {
  const from = state.pick;
  Object.assign(state, { pick: n, at: null });
  history[how](null, "", `#${n}`);
  arrive(from);
};
const step = (by: number) => go(everyone[(everyone.indexOf(state.pick) + by + everyone.length) % everyone.length]!, "replaceState");
$("home").onclick = () => go("all");
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
addEventListener("hashchange", () => {
  const n = location.hash.slice(1) || "all";
  if (n === state.pick || (n !== "all" && !everyone.includes(n))) return;
  const from = state.pick;
  Object.assign(state, { pick: n, at: null });
  arrive(from);
});

$<HTMLInputElement>("scrub").oninput = () => {
  state.play = false;
  const v = Number($<HTMLInputElement>("scrub").value);
  const { mixer, action } = s0();
  if (action) {
    mixer.stopAllAction();
    action.reset().play();
    action.time = v * action.getClip().duration * 0.9999;
    mixer.update(0);
  }
  press();
};
for (const k of ["ink", "clay", "bare"] as const)
  $(k).onclick = () => {
    state[k] = !state[k];
    show(false);
  };
$("spin").onclick = () => {
  orbit.autoRotate = state.spin = !state.spin;
  press();
};
$("play").onclick = () => {
  state.play = !state.play;
  press();
};
$("hammer").onclick = () => {
  state.hammer = !state.hammer;
  $("news").textContent = state.hammer ? "Hammer on: a click knocks a part off." : "Hammer off.";
  press();
};
$("repair").onclick = () => mend();
$("unmix").onclick = () => {
  unmix();
  $(`t-${state.tab}`).focus(); // the button is gone now, and the keyboard must not lose its place
};

// --- the data window --------------------------------------------------------------------------------
function check(): boolean {
  let bp: Mech;
  try {
    bp = JSON.parse($<HTMLTextAreaElement>("json").value) as Mech;
  } catch (e) {
    list("say", [["bad", `Not valid JSON: ${(e as Error).message}`]]);
    return false;
  }
  const { errors, warnings } = validate(bp, { motion: false, library: LIB });
  list(
    "say",
    errors.length
      ? errors.slice(0, 5).map((e) => ["bad", e])
      : warnings.length
        ? warnings.slice(0, 5).map((w) => ["", w])
        : [["ok", "Builds clean."]],
  );
  return !errors.length;
}
const fill = () => {
  $<HTMLTextAreaElement>("json").value = state.text[baseName()] ?? stockText(state.pick);
  check();
};
$("open").onclick = () => {
  fill();
  $<HTMLDialogElement>("edit").showModal();
};
$("close").onclick = () => $<HTMLDialogElement>("edit").close();
let wait = 0;
$("json").oninput = () => {
  clearTimeout(wait);
  wait = window.setTimeout(() => {
    state.text[baseName()] = $<HTMLTextAreaElement>("json").value;
    if (check()) show(false);
  }, 350);
};
$("reset").onclick = () => {
  delete state.text[baseName()];
  fill();
  show(false);
};
async function copy(id: string, text: string) {
  const b = $(id),
    was = b.textContent;
  try {
    await navigator.clipboard.writeText(text);
    b.textContent = "Copied";
  } catch {
    b.textContent = "Copying is blocked here";
  }
  setTimeout(() => {
    b.textContent = was;
  }, 1500);
}
$("copy").onclick = () => copy("copy", $<HTMLTextAreaElement>("json").value);
function copyKit() {
  const base = baseName(),
    kit = kitOf(state.pick),
    stock = spread(LIB.mechs[base]!.slots, SLOTS),
    regions = Object.fromEntries(Object.entries(kit.regions).filter(([, v]) => v !== base)),
    slots = Object.fromEntries(slotNames.filter((s) => (kit.slots[s] ?? "none") !== (stock[s] ?? "none")).map((s) => [s, kit.slots[s] ?? "none"]));
  void copy(
    "copykit",
    `// A crazy mix from the hangar. Nobody tested it. Test it yourself: save it as loadouts/mix-${base}.ts and run \`bun run inspect mix-${base}\`.\nimport { defineLoadout } from "../src/forge.ts";\n\nexport default defineLoadout(${JSON.stringify({ name: `mix-${base}`, title: `${LIB.mechs[base]!.title}, mixed`, concept: "A crazy mix from the hangar.", base, regions, slots }, null, 2)});\n`,
  );
}

/** A zip to the person's disk. On claude.ai only if they agree. */
async function save(filename: string, data: Uint8Array<ArrayBuffer>): Promise<string> {
  if (window.claude?.use) {
    const downloads = await window.claude.use("downloads");
    if (!downloads) return "This view cannot save files. Run the project on your computer: bun run dev";
    try {
      await downloads.save({ filename, data });
    } catch (e) {
      return (e as { code?: string }).code === "declined" ? "Not saved." : `Could not save: ${(e as Error).message}`;
    }
  } else {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([data])), download: filename });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
  return `Saved ${filename}`;
}
for (const style of ["one", "parts"] as Style[])
  $(style).onclick = async () => {
    const both = [$("one"), $("parts")],
      n = state.pick;
    for (const b of both) b.disabled = true;
    exported = n;
    list("exported", [["", "Working..."]]);
    await new Promise((r) => setTimeout(r, 30)); // let the word appear first
    try {
      const name = `${n}${mixed(n) ? "-mix" : ""}-${style}`,
        made = await gameFiles(designOf(n), style, name),
        lines = summary(made);
      const saved = await save(`${name}.zip`, zip([...made.files, ...made.effects]));
      if (exported === n) list("exported", [["ok", saved], ...lines.map((l): [string, string] => ["", l])]);
    } catch (e) {
      if (exported === n) list("exported", [["bad", `Export failed: ${(e as Error).message}`]]);
    }
    for (const b of both) b.disabled = false;
  };

const fit = () => {
  const { clientWidth: w, clientHeight: h } = $("stage");
  if (!w || !h) return;
  stage.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  if (shown) frame();
};
const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(0.05, clock.getDelta()),
    s = s0();
  if (state.play) s.mixer.update(dt);
  if (state.play && !calm && s.action) s.show.step(dt, state.clip, s.action.time);
  s.particles.update(s.show.player, cam.position);
  fall(dt);
  if (state.play && s.action) $<HTMLInputElement>("scrub").value = `${s.action.time / s.action.getClip().duration}`;
  // A one-shot rests a moment and plays again so it can be studied; a transform carries on into what it leads to.
  if (state.play && s.action?.paused && !s.clips[state.clip]?.loop) {
    restAt += dt;
    const mode = formNow();
    if (state.clip.startsWith("from-")) act("idle");
    else if (mode && s.clips[mode]) act(mode);
    else if (restAt > 0.7) act(state.clip);
  }
  orbit.update();
  stage.renderer.render(stage.scene, cam);
}
const start = (old: Partial<State> = {}) => {
  Object.assign(state, old);
  const asked = location.hash.slice(1);
  if (everyone.includes(asked)) state.pick = asked;
  if (!everyone.includes(state.pick)) state.pick = "all";
  if (!TABS.includes(state.tab)) state.tab = "set"; // also a tab that an older page remembered
  orbit.autoRotate = state.spin;
  arrive();
  new ResizeObserver(fit).observe($("stage"));
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => state);
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
