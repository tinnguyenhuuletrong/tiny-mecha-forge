// The arena: you against a puppet, to try out every move. This file is the page: the picture, the bar, the lists and the buttons.
// What goes on in the yard is in world.ts and its friends, and no line of that knows a button. The map of them is there.
import * as THREE from "three";
import { type Pose, aimed } from "../fx/core.ts";
import { MANY } from "../fx/extra/core.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import type { Creature } from "../src/body.ts";
import { dress } from "../src/effects.ts";
import type { Library } from "../src/types.ts";
import { enlist, round, step as play } from "./battle.ts";
import { CAST } from "./cast.ts";
import type { Form } from "./fighter.ts";
import { type Click, makeHand } from "./hand.ts";
import { crash, mend, wreck } from "./harm.ts";
import { icon, makeHud } from "./hud.ts";
import { type Robot, from, way } from "./robot.ts";
import { type Screen, chip, old } from "./screens.ts";
import type { Tool } from "./tools.ts";
import { type Rules, UP, World, act, become } from "./world.ts";

declare global {
  interface Window {
    /** `many`: how many effects each design brings. */
    ARENA: Library & { creatures: Record<string, Creature>; many: Record<string, number> };
    /** For the film of the arena: one picture, so many seconds after the last one. */
    film?: (dt: number) => void;
  }
}
const lib = window.ARENA,
  $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T,
  /** The film of the website: from farther away, and nobody waits long. */
  film = location.hash === "#film",
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
  rules: Rules = { still: !film, shield: true, extras: true, film, tough: film ? 5 : 10 },
  state = {
    who: CAST[0] as string,
    /** The puppet. */
    foe: CAST[1] as string,
    three: film,
    /** The particles know the walls. */
    told: true,
    slow: false,
    paused: calm,
    /** Somebody plays. Before that, he shows what he can do by himself. */
    met: false,
  },
  titleOf = (name: string) => (lib.mechs[name] ?? lib.creatures[name]!).title,
  cam = new THREE.PerspectiveCamera(38, 1, 0.1, 60),
  canvas = $<HTMLCanvasElement>("view"),
  hud = makeHud($("over"));
let screen: Screen;
const world = new World(lib, rules, {
    number: hud.number,
    loose: (mesh, there) => screen.loose(mesh, there),
    changed: (r) => r === world.robots[0] && panel(),
    wrecked(r) {
      if (r !== world.robots[0]) $("wrecks").textContent = String(Number($("wrecks").textContent) + 1);
    },
  }),
  touched = () => {
    state.met = true;
    $("tip").hidden = true;
  },
  hand = makeHand(world, {
    canvas,
    cam,
    touched,
    wake() {
      const was = state.paused;
      if (was) pause(false);
      return was;
    },
    ping: hud.ping,
    armed(tool) {
      press("tool", tool);
      for (const p of document.querySelectorAll<HTMLElement>("[data-says]")) p.hidden = p.dataset.says !== tool;
    },
  });

// ---- the picture
/** What he shows by himself: his own moves, and the tools of the yard. */
const SHOW: (Tool | undefined)[] = [undefined, "blast", undefined, "hole"];
let auto = 0,
  demo = 0;
function step(dt: number) {
  hand.tick(dt);
  const idle = film || !state.met; // nobody plays yet: he shows what he can do
  if (idle && (auto -= dt) < 0) [auto, demo] = [film ? 2.8 : 5, demo + 1];
  play(world, dt, idle ? undefined : hand, idle ? SHOW[demo % 4] : undefined);
  look(dt);
}
const middle = new THREE.Vector3();
function look(dt: number) {
  const me = world.robots[0]!,
    tall = THREE.MathUtils.clamp(1.6 / cam.aspect, 1, 1.35),
    high = film ? 3.8 : 3.3,
    d = (high / Math.tan((cam.fov * Math.PI) / 360)) * tall,
    room = Math.max(0, 5.9 - high * tall * cam.aspect);
  middle.lerp(
    new THREE.Vector3(THREE.MathUtils.clamp(me.pos.x, -room, room), 0, THREE.MathUtils.clamp(me.pos.z * 0.6 + (film ? 0.1 : 0.5), -1.1, 1.5)),
    Math.min(1, dt * 3),
  );
  cam.position.set(middle.x, d * 0.8, middle.z + d * 0.6);
  cam.lookAt(middle);
  cam.updateMatrixWorld();
}
const told = () => (state.told ? world.yard.solids : []);
/** As the screen is, but for a very large one: there it would be too many pixels. */
const sharpest = () => Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight)));
/** What is left of it when the pictures come too slowly. */
let share = 1,
  last = 0,
  seen = true,
  slow = 0,
  shown = 0,
  pictures = 0;
const sharp = () => Math.max(Math.min(0.75, sharpest()), sharpest() * share);
function size() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  screen.size(w, h, sharp());
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
const alive = () =>
  world.player.batches.reduce((n, b) => {
    const many = b.part && b.layer.extra?.sim ? Math.min(b.packed[MANY]!, Math.max(1, Math.floor((screen.most * b.plays) / b.room))) : 1;
    return n + (b.layer.draw.as === "light" ? 0 : (b.head - b.tail) * many);
  }, 0);
function picture() {
  screen.draw(cam, told(), world.lined);
  const me = world.robots[0]!,
    ready = hand.ready();
  hud.draw(
    cam,
    world.robots.map((r) => {
      const { mid, half } = r.boxes[r.form]!,
        gone = r.end?.step === "gone";
      return {
        name: titleOf(r.name),
        at: (gone && rules.still && r !== me ? r.home : r.pos).clone().setY(gone ? 0.5 : mid[1] + half[1] + 0.55),
        life: r.hp / rules.tough,
        mine: r === me,
        back: gone ? Math.max(0, r.end!.left) : undefined,
      };
    }),
    ready && !me.end ? { marks: me.f.marks(ready), from: me.pos, to: hand.there(me) } : undefined,
  );
  for (const b of $("bar").querySelectorAll<HTMLElement>("[data-cast]")) b.classList.toggle("on", b.dataset.cast === (ready ?? me.act?.clip));
}
function tick(t: number) {
  requestAnimationFrame(tick);
  const real = (t - last) / 1000;
  last = t;
  if (!seen || state.paused) return;
  slow = real > 0.024 && real < 0.5 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40 && sharp() > 0.75) {
    share *= 0.8; // too slow for a while: fewer pixels
    slow = 0;
    size();
  }
  step(Math.min(0.05, real) * (state.slow ? 0.2 : 1));
  picture();
  pictures++;
  if (t - shown > 400) {
    $("many").textContent = alive().toLocaleString("en");
    $("fps").textContent = String(Math.round((pictures * 1000) / (t - shown)));
    [shown, pictures] = [t, 0];
  }
}

// ---- the buttons
const press = (group: string, value: string) => {
  for (const b of document.querySelectorAll<HTMLElement>(`[data-${group}]`)) b.setAttribute("aria-pressed", String(b.dataset[group] === value));
};
function pause(on: boolean) {
  state.paused = on;
  $("pause").textContent = on ? "Play" : "Pause";
}
const button = (text: string, data: Record<string, string>, pressed?: boolean) => {
    const b = Object.assign(document.createElement("button"), { textContent: text });
    Object.assign(b.dataset, data);
    if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
    return b;
  },
  /** "tank-fire" of a tank is "Fire". */
  nice = (clip: string, form: Form = "") => {
    const s = (form && clip.startsWith(`${form}-`) ? clip.slice(form.length + 1) : clip).replaceAll("-", " ");
    return s[0]!.toUpperCase() + s.slice(1);
  };
/** What you can do as the one you are now. */
const named = (r: Robot, clip: string) => (clip === r.f.skill?.move ? r.f.skill.title : nice(clip, r.form));
/** His moves, in the order of the bar. R is his great move, F changes his form, and Space is a dodge. */
const SLOTS = ["Q", "W", "E", "A", "S", "D"];
/** The bar: what he can do in this form, and the key of each. */
function bar(r: Robot) {
  const { f, form } = r,
    great = f.skill?.move,
    list = f.moves(form).filter((n) => f.way(n) && n !== great),
    slot = (key: string, name: string, marks: Parameters<typeof icon>[0], data: Record<string, string>, big = false, sign?: string) => {
      const b = button("", data),
        kbd = Object.assign(document.createElement("kbd"), { textContent: key });
      b.append(icon(marks, sign), Object.assign(document.createElement("span"), { textContent: name }), kbd);
      b.classList.toggle("great", big);
      return b;
    };
  const slots = new Map(list.slice(0, SLOTS.length).map((n, i) => [`Key${SLOTS[i]}`, n]));
  if (great) slots.set("KeyR", great);
  hand.learns(slots);
  $("bar").replaceChildren(
    ...[...slots].map(([key, n]) => slot(key.slice(3), named(r, n), f.marks(n), { cast: n }, n === great)),
    slot("Space", "Dodge", [], { do: "dodge" }, false, "M5 7l5 5-5 5M12 7l5 5-5 5"),
    ...(f.forms.length > 1 ? [slot("F", "Change", [], { do: "form" }, false, "M5 10a7 7 0 0 1 13-2M19 4v5h-5M19 14a7 7 0 0 1-13 2M5 20v-5h5")] : []),
  );
}
function panel() {
  const { f, form, name } = world.robots[0]!,
    moves = f.moves(form),
    many = lib.many[name]!;
  $("forms").replaceChildren(...f.forms.map((to) => button(to ? nice(to) : nice(lib.creatures[name]?.body ?? "robot"), { form: to }, to === form)));
  $("form").hidden = f.forms.length < 2;
  $("moves").replaceChildren(
    ...moves.map((n) => {
      const b = button(named(world.robots[0]!, n), { move: n });
      b.classList.toggle("shows", f.shows(n));
      return b;
    }),
  );
  $("brings").textContent =
    many > 1
      ? `${titleOf(name)} brings ${many} effects. A dot marks a move that shows one.`
      : `${titleOf(name)} has only the sparks of his armour when it breaks.`;
  bar(world.robots[0]!);
}
const built = new Map<string, Robot>();
/** A new round: you, and the puppet. */
function start(who = state.who) {
  state.who = who;
  hand.forget();
  const more = CAST.filter((n) => n !== who && n !== state.foe).slice(0, state.three ? 2 : 0),
    cast = [who, state.foe === who ? `${who}/2` : state.foe, ...more]; // you against yourself are two robots
  for (const n of built.keys()) if (!cast.includes(n)) built.delete(n); // the screen throws them away
  for (const n of cast) if (!built.has(n)) built.set(n, enlist(world, n.split("/")[0]!));
  round(
    world,
    cast.map((n) => built.get(n)!),
    film ? [10, 3, 7, 0] : [10, 11, 6, 2],
  );
  const { robots, player, yard, shared } = world,
    air = (pose: Pose, r: Robot) => ({ ...pose, skin: r.skin }) as Skinned;
  screen.use(player);
  screen.put(robots, yard.chunks);
  if (rules.extras) world.play("mist", air(aimed([1.7, 0.15, 2.4], UP), robots[0]!));
  for (const [i, r] of robots.entries())
    if (i || !rules.extras) player.play({ ...shared.mist!, name: "body", layers: [] }, air(aimed([0, 0, 0], UP), r)); // he moves the air too
  middle.set(robots[0]!.pos.x, 0, 0);
  look(1);
  panel();
}
/** The lists of everybody, those with the most effects first. */
function lists() {
  const all = Object.keys(lib.many).sort((a, b) => lib.many[b]! - lib.many[a]! || titleOf(a).localeCompare(titleOf(b))),
    group = (label: string, names: string[]) => {
      const g = Object.assign(document.createElement("optgroup"), { label });
      g.append(...names.map((n) => new Option(lib.many[n]! > 1 ? `${titleOf(n)} (${lib.many[n]})` : titleOf(n), n)));
      return g;
    };
  for (const id of ["who", "foe"])
    $(id).append(
      group("Robots (effects)", all.filter((n) => n in lib.mechs && lib.many[n]! > 1)),
      group("Creatures (effects)", all.filter((n) => n in lib.creatures)),
      group("Other robots", all.filter((n) => n in lib.mechs && lib.many[n]! < 2)),
    ); // prettier-ignore
}
/** Building a robot takes a moment, so the page says so first. */
function anew(what: Partial<Pick<typeof state, "who" | "foe" | "three">>) {
  Object.assign(state, what);
  say(`Building ${titleOf(what.who ?? what.foe ?? state.who)}…`);
  requestAnimationFrame(() =>
    setTimeout(() => {
      start();
      $("wait").hidden = true;
      history.replaceState(null, "", `#${state.who}`);
      if (state.paused) still();
    }),
  );
}
const still = () => {
  step(1 / 60);
  picture();
};
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("button"),
    me = world.robots[0];
  if (!b || !me) return;
  const { tool, form, move, cast: clip, do: what, told: walls, extras } = b.dataset,
    by = (e as PointerEvent).pointerType;
  touched();
  if (by) b.blur(); // the next Space is a dodge, not this button again
  if (tool) hand.arm(tool as Click);
  else if (clip) {
    // With a mouse, the next click says where. Without one, it goes to the nearest.
    if (by === "mouse") hand.wait(clip);
    else hand.cast(me, clip);
  } else if (what === "dodge") hand.dodge(me, me.pos.clone().add(new THREE.Vector3(...way(me.yaw + Math.PI / 2))));
  else if (what === "form") hand.next(me);
  else if (form !== undefined) become(world, me, form);
  else if (move) {
    const foe = world.nearest(me);
    if (me.f.way(move)) hand.cast(me, move, foe ? from(foe) : undefined);
    else if (!me.end && !me.act?.done) act(world, me, move);
  } else if (walls) press("told", String((state.told = walls === "true")));
  else if (extras) {
    press("extras", String((rules.extras = extras === "true")));
    start();
  } else if (b.id === "wreck") for (const o of world.robots.slice(1)) wreck(world, o);
  else if (b.id === "wreck-me") wreck(world, me);
  else if (b.id === "ruin") crash(world, new THREE.Vector3(), 99, 99);
  else if (b.id === "mend") {
    world.yard.mend();
    for (const o of world.robots)
      if (!o.end) mend(world, o);
      else if (o.end.step === "gone") o.end.left = 0; // he comes now
  } else if (b.id === "still") b.setAttribute("aria-pressed", String((rules.still = !rules.still)));
  else if (b.id === "three") {
    b.setAttribute("aria-pressed", String(!state.three));
    anew({ three: !state.three });
  } else if (b.id === "shield") b.setAttribute("aria-pressed", String((rules.shield = !rules.shield)));
  else if (b.id === "slow") b.setAttribute("aria-pressed", String((state.slow = !state.slow)));
  else if (b.id === "pause") pause(!state.paused);
  if (!state.paused || b.id === "pause") return;
  if (form !== undefined || move || clip || what || ["wreck", "wreck-me", "ruin", "mend"].includes(b.id))
    pause(false); // nothing of that is seen while time stands still
  else still();
});
for (const id of ["who", "foe"] as const)
  $(id).addEventListener("change", (e) => {
    const list = e.target as HTMLSelectElement;
    list.blur(); // or the keys would go on choosing in the list
    anew({ [id]: list.value });
  });
const say = (text: string) => {
  $("wait").textContent = text;
  $("wait").hidden = false;
};
const lineEffects = [lib.effects!["warp-in"]!, lib.effects!.ash!].map((e) => dress(e));
try {
  screen = (navigator.gpu && (await chip(canvas).catch(() => undefined))) || old(canvas, lineEffects);
} catch (e) {
  say("This browser cannot draw in 3D.");
  throw e;
}
$("chip").textContent = screen.lost ? "" : "No WebGPU: fewer sparks";
void screen.lost?.then(() => {
  pause(true);
  say("The graphics chip stopped. Load the page again.");
});
lists();
const asked = decodeURIComponent(location.hash.slice(1));
if (asked in lib.many) state.who = asked;
if (state.foe === state.who) state.foe = CAST[0]!;
for (const id of ["who", "foe"] as const) $<HTMLSelectElement>(id).value = state[id];
start();
size();
pause(state.paused);
if (matchMedia("(pointer: coarse)").matches) $("how").textContent = "Drag to drive. Tap the floor to walk, the puppet to attack, or a skill.";
step(1 / 60);
picture();
new ResizeObserver(() => {
  size();
  if (state.paused) picture();
}).observe(canvas);
new IntersectionObserver(([e]) => (seen = e!.isIntersecting)).observe(canvas);
$("wait").hidden = true;
document.body.classList.toggle("film", film); // only the picture
if (film)
  Object.assign(window, {
    film: (dt: number) => (step(dt), picture()),
    step,
    robots: () => world.robots,
    playing: () => world.player.playing,
    count: alive,
  });
else requestAnimationFrame(tick);
