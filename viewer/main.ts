// The hangar page: pick a mech, fit it out, knock it apart, play the shared clips.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { type Assembly, type BuiltMech, assemble, buildMech, buildModule } from "../src/build.ts";
import { CLIPS } from "../src/clips.ts";
import { type Clip, type Holds, bothOf, clipsOf, makeClips } from "../src/modes.ts";
import { type Style, gameFile, summary } from "../src/game.ts";
import { zip } from "../src/pack.ts";
import { REGIONS, SIZES, SLOTS, mountOf, regionNames, regionUnder, slotNames, spread } from "../src/slots.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import type { Library, Loadout, Mech, RegionName, SlotName } from "../src/types.ts";
import { validate } from "../src/validate.ts";
import { GROUND } from "./colors.ts";

declare global {
  interface Window {
    FORGE: Library & { loadouts: Record<string, Loadout> };
    claude?: {
      use?: (name: "downloads") => Promise<{ save(o: { filename: string; data: Uint8Array }): Promise<unknown> } | null>;
      hot?: { data?: Partial<State>; snapshot?: (fn: () => State) => void; ready?: (fn: (old: Partial<State>) => void) => void };
    };
  }
}
type Kit = { regions: Partial<Record<RegionName, string>>; slots: Partial<Record<SlotName, string>> };
interface State {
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
  /** The slot or region whose choices are open. */
  at: string | null;
  text: Record<string, string>;
  kits: Record<string, Kit>;
}
interface Shown {
  mech: BuiltMech;
  assembly: Assembly;
  holds: Holds;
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
  tab: "robots",
  at: null,
  text: {},
  kits: {},
};
const stage = makeStage($<HTMLCanvasElement>("view")),
  cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100),
  orbit = new OrbitControls(cam, $("view"));
Object.assign(orbit, { enableDamping: true, enablePan: false, maxPolarAngle: 1.62, minDistance: 3 });
let shown: Shown[] = [],
  bits: Bit[] = [],
  restAt = 0,
  exported = "";

// --- what is on show ------------------------------------------------------------------------------
const one = () => state.pick !== "all",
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
const kitOf = (n: string): Kit => {
  const l = LIB.loadouts[n],
    bp = LIB.mechs[baseName(n)]!;
  return state.kits[n] ?? { regions: spread(l?.regions, REGIONS), slots: { ...spread(bp.slots, SLOTS), ...spread(l?.slots, SLOTS) } };
};
const loadoutOf = (n: string): Partial<Loadout> => {
  const l = LIB.loadouts[n],
    k = kitOf(n),
    bare = Object.fromEntries(slotNames.map((s) => [s, "none"]));
  return { ...(l && { name: l.name, title: l.title, concept: l.concept, base: l.base }), regions: k.regions, slots: { ...bare, ...k.slots } };
};

/** How many stand in the front row: a long line-up, or a narrow window, gets a second one. */
const rowOf = (n: number) => (n <= 2 || (cam.aspect > 1 && n <= 6) ? n : Math.ceil(n / 2));
function show(aim = true) {
  for (const s of shown) {
    stage.scene.remove(s.mech.object);
    s.mixer.stopAllAction();
    for (const p of Object.values(s.mech.pieces)) {
      p.mesh.geometry.dispose();
      p.lines?.forEach((l) => l.geometry.dispose());
    }
  }
  sweep();
  const list = one() ? [state.pick] : mechNames,
    row = rowOf(list.length);
  shown = list.map((n, i) => {
    const a: Assembly = assemble(definition(n), loadoutOf(n), LIB),
      mech = buildMech(a, { onlyFrame: state.bare }),
      lines = inkLines(mech);
    for (const l of lines) l.visible = state.ink;
    if (state.clay)
      for (const p of Object.values(mech.pieces))
        p.mesh.material = p.mesh.material.map(
          () =>
            new THREE.MeshStandardMaterial({ color: "#d6d2c9", roughness: 0.8, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
        );
    const back = i >= row ? 1 : 0,
      inRow = back ? list.length - row : row,
      x = (i % row) - (inRow - 1) / 2;
    mech.object.position.set(x * 2.05 + back * 0.7, 0, back * -3);
    mech.object.rotation.y = 0.12 - x * 0.16;
    stage.scene.add(mech.object);
    return {
      mech,
      holds: a.holds,
      assembly: a,
      mixer: new THREE.AnimationMixer(mech.object),
      clips: clipsOf(a.mech, a.holds),
      acts: Object.fromEntries(makeClips(a.mech, a.holds).map((c) => [c.name, c])),
    };
  });
  const g = GROUND[state.pick] ?? "#9db7c9";
  stage.setGround(g);
  $("stage").style.background = g;
  if (aim) frame();
  act(shown[0]!.clips[state.clip] ? state.clip : "idle", 0);
  dock();
}
function frame() {
  const n = one() ? 1 : mechNames.length,
    row = rowOf(n),
    deep = row < n,
    ship = one() && !CLIPS[state.clip],
    w = one() ? (ship ? 3.4 : 2.4) : row * 2.05 + (cam.aspect > 1 ? 1.1 : 0.2),
    h = one() ? 3 : deep ? 5 : 3.2,
    t = Math.tan((cam.fov * Math.PI) / 360),
    d = Math.max(h / 2 / t, w / 2 / t / cam.aspect);
  const y = deep ? 1.5 : 1.25,
    up = deep ? 0.36 : 0.16;
  stage.shade(one() ? 2.6 : row * 1.1 + 1.6);
  orbit.target.set(0, y, deep ? -1 : 0);
  cam.position.set(-d * 0.3, y + d * up, d * 0.94);
  orbit.maxDistance = d * 2.2;
  orbit.update();
}
function act(name: string, fade = 0.18) {
  const wasMode = !CLIPS[state.clip];
  state.clip = name;
  restAt = 0;
  for (const s of shown) {
    const c = s.clips[name] ?? s.clips.idle!,
      a = s.mixer.clipAction(s.acts[s.clips[name] ? name : "idle"]!);
    a.reset();
    a.setLoop(c.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = true;
    if (s.action && s.action !== a) {
      a.play();
      s.action.crossFadeTo(a, fade || 0.001, false);
    } else a.play();
    s.action = a;
    s.mixer.update(0);
  }
  const isMode = !CLIPS[name];
  if (wasMode !== isMode && one()) frame();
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
/** Without the weapon there is nothing for two hands to hold: back to the plain clips, and to the others once it is repaired. */
function rearm(s: Shown) {
  const both = bothOf(s.assembly.holds);
  if (!both) return;
  const holds: Holds = s.mech.pieces[`hand.${both.main}`]?.mesh.visible ? s.assembly.holds : {};
  if (holds === s.holds) return;
  s.holds = holds;
  s.clips = clipsOf(s.assembly.mech, holds);
  s.mixer.stopAllAction();
  s.acts = Object.fromEntries(makeClips(s.assembly.mech, holds).map((c) => [c.name, c]));
  s.action = undefined;
  act(state.clip);
}
function knock(s: Shown, slot: string) {
  s.mech.object.updateMatrixWorld(true);
  const from = s.mech.object.position;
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
/** The piece under the pointer; in the line-up, the whole robot. */
function under(e: PointerEvent): { s: Shown; slot: string } | null {
  const r = $("view").getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
  let best = Infinity,
    out: { s: Shown; slot: string } | null = null;
  const take = (distance: number, found: typeof out) => {
    if (distance < best) {
      best = distance;
      out = found;
    }
  };
  if (!one() && !state.hammer) {
    const box = new THREE.Box3(),
      hit = new THREE.Vector3();
    for (const s of shown) {
      const p = s.mech.object.position;
      box.min.set(p.x - 0.65, 0, p.z - 0.5);
      box.max.set(p.x + 0.65, 2, p.z + 0.5);
      if (ray.ray.intersectBox(box, hit)) take(hit.distanceTo(cam.position), { s, slot: "" });
    }
    return out;
  }
  for (const s of shown)
    for (const [slot, p] of Object.entries(s.mech.pieces))
      if (p.mesh.visible) {
        p.mesh.computeBoundingSphere(); // the pose moved since the last look
        p.mesh.computeBoundingBox();
        const hit = ray.intersectObject(p.mesh, false)[0];
        if (hit) take(hit.distance, p.kind === "frame" ? null : { s, slot });
      }
  return out;
}
const glowPaint = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.38, depthWrite: false });
let glow: THREE.SkinnedMesh | null = null,
  lit = "";
/** Lights one piece up: the one under the pointer, or the one whose choices are open. */
function light(slot: string | null) {
  const s = shown[0]!,
    piece = slot && one() ? s.mech.pieces[slot as SlotName] : undefined,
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
    tag.textContent = one() ? `${state.hammer ? "Knock off: " : ""}${wearing(hit.slot)}` : hit.s.assembly.title;
    const x = Math.min(e.clientX - r.left + 16, r.width - tag.offsetWidth - 8),
      y = Math.max(8, e.clientY - r.top - 44);
    tag.style.transform = `translate(${x}px, ${y}px)`;
  }
  light(hit?.slot || (state.tab === "gear" ? state.at : null));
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
    if (!down) point(e);
  }, 60);
});
$("view").addEventListener("pointerleave", () => point(null));
$("view").addEventListener("pointerup", (e) => {
  const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6;
  down = null;
  if (!still) return;
  const hit = under(e);
  if (hit && state.hammer) knock(hit.s, hit.slot);
  else if (hit && !one()) go(hit.s.assembly.name);
  else if (one()) {
    state.at = hit?.slot ?? null;
    if (hit) open("gear");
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
  queue: (() => void)[] = [];
let booth: { stage: ReturnType<typeof makeStage>; cam: THREE.PerspectiveCamera } | null = null;
/** Fills an <img> when there is a quiet moment. `make` returns the thing to photograph. */
function picture(img: HTMLImageElement, key: string, make: () => THREE.Object3D, from: [number, number, number]) {
  const have = pictures.get(key);
  if (have) {
    img.src = have;
    return;
  }
  queue.push(() => {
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
  if (queue.length === 1) setTimeout(develop, 60);
}
function develop() {
  queue.shift()?.();
  if (queue.length) setTimeout(develop, 16);
}
const robotOf = (n: string) => () => {
  const base = LIB.mechs[baseName(n)]!,
    built = buildMech(assemble(base, LIB.loadouts[n] ?? {}, LIB));
  return built.object;
};

/** Three of them side by side, for the "all" card. */
const crew = () => {
  const g = new THREE.Group();
  for (const [i, n] of mechNames.slice(3, 6).entries()) {
    const o = robotOf(n)();
    o.position.set((i - 1) * 1.3, 0, i === 1 ? 0.7 : 0);
    g.add(o);
  }
  return g;
};

// --- the dock: five tabs, one row of choices -------------------------------------------------------
type Tab = "robots" | "gear" | "moves" | "look" | "export";
const TABS: Tab[] = ["robots", "gear", "moves", "look", "export"];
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
const titleOf = (n: string) => LIB.loadouts[n]?.title ?? LIB.mechs[n]!.title;
/** "Right hand: Thermal rifle" */
function wearing(k: string): string {
  const kit = kitOf(state.pick),
    on = isRegion(k) ? (kit.regions[k] ?? baseName()) : (kit.slots[k as SlotName] ?? "none");
  return `${nice(k)}: ${on === "none" ? (isRegion(k) ? "bare frame" : "empty") : isRegion(k) ? LIB.mechs[on]!.title : LIB.modules[on]!.title}`;
}
function fitting(slot: SlotName): string[] {
  const bp = definition(state.pick),
    region = regionUnder(slot),
    lender = region && kitOf(state.pick).regions[region],
    mount = mountOf((lender && LIB.mechs[lender]) || bp, slot);
  if (mount === false || (region && lender === "none")) return [];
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
  show(false);
  const { errors, warnings } = validate(definition(state.pick), { motion: false, loadout: loadoutOf(state.pick), library: LIB }),
    first = [...errors, ...warnings][0];
  $("news").textContent = `${wearing(k)}.${first ? ` ${first}` : ""}`;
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
  const bp = one() ? definition(state.pick) : null,
    s = shown[0]!;
  for (const t of TABS) {
    const on = t === state.tab;
    $(`t-${t}`).setAttribute("aria-selected", `${on}`);
    $(`t-${t}`).tabIndex = on ? 0 : -1;
    $(`p-${t}`).hidden = !on;
  }
  $("name").textContent = bp ? titleOf(state.pick) : `One skeleton, ${mechNames.length} robots`;
  $("concept").textContent = bp ? (LIB.loadouts[state.pick]?.concept ?? bp.concept) : "Click a robot to step closer.";
  $("prev").hidden = $("next").hidden = !bp;
  for (const b of $("robots").children) b.setAttribute("aria-pressed", `${(b as HTMLElement).dataset.m === state.pick}`);
  if (state.tab === "gear") gear(bp);
  if (state.tab === "moves") moves(s);
  if (state.tab === "look")
    $("facts").textContent =
      `${shown.reduce((a, x) => a + x.mech.stats.triangles, 0).toLocaleString("en")} triangles on screen. Every robot has the same ${s.mech.skeleton.bones.length} bones and ${Object.keys(CLIPS).length} moves.`;
  $("one").disabled = $("parts").disabled = !bp;
  if (!bp) list("exported", [["", "Pick a robot first, in the Robots tab."]]);
  else if (exported !== state.pick)
    list("exported", [["", "You get a GLB with every move, one material and three levels of detail. Your refit is included."]]);
  $("open").disabled = !bp;
  light(state.tab === "gear" ? state.at : null);
  press();
  requestAnimationFrame(edges);
}
function gear(bp: Mech | null) {
  const bar = $("gearbar"),
    strip = $("gear"),
    kit = kitOf(one() ? state.pick : mechNames[0]!),
    k = state.at,
    keep = strip.scrollLeft;
  if (!bp) {
    bar.replaceChildren(
      el("strong", { textContent: "Gear" }),
      el("span", { textContent: "Pick a robot first. Then swap its armour and weapons here." }),
    );
    strip.replaceChildren(...mechNames.slice(0, 6).map((n) => button(titleOf(n), null, () => go(n))));
    return;
  }
  if (!k) {
    bar.replaceChildren(el("strong", { textContent: "Gear" }), el("span", { textContent: "Click a part of the robot, or choose a place here." }));
    if (state.kits[state.pick]) {
      bar.append(
        button("Back to stock", null, () => {
          delete state.kits[state.pick];
          show(false);
        }),
        Object.assign(button("Copy as file", null, copyKit), { id: "copykit" }),
      );
    }
    const place = (key: string) => {
      const [where, what] = wearing(key).split(": ");
      return el(
        "button",
        {
          className: "place",
          onclick: () => {
            state.at = key;
            dock();
            $("gearbar").querySelector("button")?.focus();
          },
        },
        where!,
        el("small", { textContent: what! }),
      );
    };
    strip.replaceChildren(...slotNames.filter((x) => fitting(x).length).map(place), ...regionNames.map(place));
    strip.scrollLeft = keep;
    return;
  }
  // One place is open: what could go there, in pictures.
  const other = twin(k),
    piece = s0().mech.pieces[k as SlotName],
    off = piece && !piece.mesh.visible,
    now = isRegion(k) ? (kit.regions[k] ?? baseName()) : (kit.slots[k as SlotName] ?? "none");
  bar.replaceChildren(
    button("\u2190 All places", null, () => {
      state.at = null;
      dock();
      $("gear").querySelector("button")?.focus();
    }),
    el("strong", { textContent: nice(k) }),
    ...(piece ? [button(off ? "Put back" : "Break off", null, () => (off ? mend(k) : knock(s0(), k)))] : []),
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
      const c = card(LIB.mechs[m]!.title, now === m, () => wear(k, m), GROUND[m]);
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
  if (gearFor === k) strip.scrollLeft = keep;
  else strip.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  gearFor = k;
}
let gearFor = "";
const s0 = () => shown[0]!;
/** From where each kind of module looks best. */
const SIDE: Record<string, [number, number, number]> = { hand: [1, 0.35, 0.45], arm: [0.35, 0.2, 1], back: [0.6, 1, -0.5], drone: [0.7, 0.35, 1] };
/** One region of a robot, alone. */
function armourOf(m: string, region: RegionName): THREE.Object3D {
  const built = buildMech(assemble(LIB.mechs[m]!, { slots: Object.fromEntries(slotNames.map((x) => [x, "none"])) }, LIB)),
    mesh = built.pieces[region]?.mesh;
  for (const p of Object.values(built.pieces)) if (p.mesh !== mesh) p.mesh.removeFromParent();
  return built.object;
}
function moves(s: Shown) {
  const own = Object.keys(s.clips).filter((c) => !CLIPS[c]),
    strip = $("clips"),
    want = [...own, ...Object.keys(CLIPS)];
  if (strip.dataset.for === want.join()) return;
  strip.dataset.for = want.join();
  strip.replaceChildren(
    ...want.map((c) => {
      const b = button(nice(c), null, () => {
        state.play = true;
        act(c);
      });
      b.dataset.c = c;
      return b;
    }),
  );
}
/** Marks what is on. Cheap, so it runs after every small change. */
function press() {
  for (const b of document.querySelectorAll<HTMLElement>("[data-c]")) b.setAttribute("aria-pressed", `${b.dataset.c === state.clip}`);
  for (const k of ["ink", "clay", "bare", "spin", "hammer"] as const) $(k).setAttribute("aria-pressed", `${state[k]}`);
  $("play").textContent = state.play ? "Pause" : "Play";
  $("repair").hidden = !shown.some((s) => Object.values(s.mech.pieces).some((p) => !p.mesh.visible));
}
function mend(only?: string) {
  if (!only) sweep();
  for (const s of shown) {
    for (const k of Object.keys(s.mech.pieces))
      if (k !== "frame" && (!only || k === only)) {
        s.mech.attach(k as SlotName);
        if (!state.ink)
          s.mech.pieces[k as SlotName]?.lines?.forEach((l) => {
            l.visible = false;
          });
      }
    rearm(s);
  }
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
  open(TABS[(TABS.indexOf(state.tab) + step + TABS.length) % TABS.length]!);
  $(`t-${state.tab}`).focus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.at && !$<HTMLDialogElement>("edit").open) {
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

const everyone = ["all", ...mechNames, ...Object.keys(LIB.loadouts)];
const go = (n: string) => {
  state.pick = n;
  state.at = null;
  exported = "";
  show();
  tag.hidden = true;
  if (location.hash.slice(1) !== n) history.replaceState(null, "", n === "all" ? "#all" : `#${n}`);
  document.querySelector(`[data-m="${n}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
};
const step = (by: number) => {
  const list = everyone.slice(1);
  go(list[(list.indexOf(state.pick) + by + list.length) % list.length]!);
};
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
addEventListener("hashchange", () => {
  const n = location.hash.slice(1);
  if (everyone.includes(n) && n !== state.pick) go(n);
});
$("robots").append(
  ...everyone.map((n) => {
    const c = card(n === "all" ? "All of them" : titleOf(n), false, () => go(n), GROUND[n] ?? "#9db7c9");
    c.dataset.m = n;
    return c;
  }),
);

$<HTMLInputElement>("scrub").oninput = () => {
  state.play = false;
  const v = Number($<HTMLInputElement>("scrub").value);
  for (const s of shown)
    if (s.action) {
      s.mixer.stopAllAction();
      s.action.reset().play();
      s.action.time = v * s.action.getClip().duration * 0.9999;
      s.mixer.update(0);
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
    `import { defineLoadout } from "../src/forge.ts";\n\nexport default defineLoadout(${JSON.stringify({ name: `my-${base}`, title: `My ${LIB.mechs[base]!.title}`, concept: "Built in the hangar.", base, regions, slots }, null, 2)});\n`,
  );
}

/** The finished file to the person's disk. On claude.ai only a zip may leave the page, and only if they agree. */
async function save(name: string, data: ArrayBuffer): Promise<string> {
  if (window.claude?.use) {
    const downloads = await window.claude.use("downloads");
    if (!downloads) return "This view cannot save files. Run the project on your computer: bun run dev";
    try {
      await downloads.save({ filename: `${name}.zip`, data: zip(`${name}.glb`, new Uint8Array(data)) });
      return `Saved ${name}.zip`;
    } catch (e) {
      return (e as { code?: string }).code === "declined" ? "Not saved." : `Could not save: ${(e as Error).message}`;
    }
  }
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" })),
    download: `${name}.glb`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return `Saved ${name}.glb`;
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
      const file = await gameFile(assemble(definition(n), loadoutOf(n), LIB), style),
        lines = summary(file);
      list("exported", [["ok", await save(`${n}-${style}`, file.data)], ...lines.map((l): [string, string] => ["", l])]);
    } catch (e) {
      list("exported", [["bad", `Export failed: ${(e as Error).message}`]]);
    }
    for (const b of both) b.disabled = false;
  };

const fit = () => {
  const { clientWidth: w, clientHeight: h } = $("stage"),
    was = cam.aspect > 1;
  stage.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  if (!one() && was !== cam.aspect > 1) show();
  else frame();
};
const watcher = new ResizeObserver(fit),
  clock = new THREE.Clock();
function tick() {
  const dt = Math.min(0.05, clock.getDelta()),
    s = shown[0];
  if (state.play) for (const x of shown) x.mixer.update(dt);
  fall(dt);
  if (state.play && s?.action) $<HTMLInputElement>("scrub").value = `${s.action.time / s.action.getClip().duration}`;
  // A one-shot rests a moment and plays again so it can be studied; a transform carries on into what it leads to.
  if (state.play && s?.action?.paused && !s.clips[state.clip]?.loop) {
    restAt += dt;
    const mode = state.clip.match(/^(?:to-)?([a-z]+?)(?:-roll)?$/)?.[1];
    if (state.clip.startsWith("from-")) act("idle");
    else if (!CLIPS[state.clip] && mode) act(mode);
    else if (restAt > 0.7) act(state.clip);
  }
  orbit.update();
  stage.renderer.render(stage.scene, cam);
}
const start = (old: Partial<State> = {}) => {
  Object.assign(state, old);
  if (everyone.includes(location.hash.slice(1))) state.pick = location.hash.slice(1);
  if (state.pick !== "all" && !LIB.mechs[baseName()]) state.pick = "all";
  const { clientWidth: w, clientHeight: h } = $("stage");
  cam.aspect = w / h;
  orbit.autoRotate = state.spin;
  show();
  watcher.observe($("stage"));
  fit();
  stage.renderer.setAnimationLoop(tick);
  for (const c of $("robots").children) {
    const n = (c as HTMLElement).dataset.m!;
    if (n !== "all") picture(c.querySelector("img")!, n, robotOf(n), [-0.35, 0.2, 1]);
    else picture(c.querySelector("img")!, n, crew, [-0.2, 0.3, 1]);
  }
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => state);
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
