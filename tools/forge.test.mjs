import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { buildMech } from "../src/build.js";
import { CLIPS, makeAllClips } from "../src/clips.js";
import { BONES, SOLE, runtimeName } from "../src/skeleton.js";
import { validate, worldMatrices } from "../src/validate.js";
import { glb } from "./export.mjs";
import { ROOT, load, names } from "./lib.mjs";

const soles = (m) => ["L", "R"].map((s) => Math.min(...[SOLE.toe, SOLE.heel].map((z) => new Vector3(0, SOLE.y, z).applyMatrix4(m["foot." + s]).y)));

test("every mech builds, on the same skeleton", () => {
  for (const n of names()) {
    assert.deepEqual(validate(load(n), { motion: false }).errors, [], n);
    const { skeleton } = buildMech(load(n));
    assert.deepEqual(skeleton.bones.map((b) => [b.name, ...b.position.toArray().map((v) => +v.toFixed(4))]), BONES.map((b) => [runtimeName(b.name), ...b.local.map((v) => +(v * 0.02).toFixed(4))]));
  }
});
test("no clip puts a foot through the floor, and standing clips keep one on it", () => {
  for (const [name, c] of Object.entries(CLIPS)) for (let i = 0; i <= 40; i++) {
    const [l, r] = soles(worldMatrices(c.pose((c.time * i) / 40)));
    assert.ok(Math.min(l, r) > -0.3, `${name} sinks ${Math.min(l, r).toFixed(2)}u at ${i}/40`);
    if (["idle", "walk", "slash", "shoot", "guard", "shutdown"].includes(name)) assert.ok(Math.min(l, r) < 0.6, `${name} floats ${Math.min(l, r).toFixed(2)}u at ${i}/40`);
  }
});
test("loops close and every clip drives only shared bones", () => {
  const known = new Set(BONES.map((b) => runtimeName(b.name)));
  for (const clip of makeAllClips()) for (const t of clip.tracks) {
    assert.ok(known.has(t.name.split(".")[0]), t.name);
    if (!clip.userData.loop) continue;
    const n = t.getValueSize(), a = t.values.slice(0, n), b = t.values.slice(-n);
    const same = n === 4 ? Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)) > 0.9999 : a.every((v, i) => Math.abs(v - b[i]) < 1e-3);
    assert.ok(same, `${clip.name} ${t.name} jumps at the loop`);
  }
});
test("mistakes are explained", () => {
  const bp = load(ROOT + "docs/starter.json");
  bp.parts[0].bone = "haed"; bp.parts[1].colour = "eye"; bp.parts[2].size = [1, 2]; bp.parts[3].color = "gold";
  const e = validate(bp).errors.join("\n");
  assert.match(e, /Did you mean "head"/); assert.match(e, /"colour" means nothing.*"color"/); assert.match(e, /must be \[x, y, z\]/); assert.match(e, /not in the palette/);
  const hover = load(ROOT + "docs/starter.json"); hover.parts.push({ name: "lost", bone: "head", shape: "box", size: [2, 2, 2], pos: [0, 60, 0], color: "main" });
  assert.match(validate(hover, { motion: false }).warnings.join(), /"lost".*floats/);
});
test("the GLB opens again with mesh, bones and clips", async () => {
  const data = await glb(buildMech(load(names()[0])).object);
  const g = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), "");
  assert.equal(g.animations.length, Object.keys(CLIPS).length);
  let info; g.scene.traverse((o) => { info ??= o.userData.clips; }); assert.ok(info.walk.speed > 0 && info.slash.hit > 0 && info.idle.loop);
  const bones = []; g.scene.traverse((o) => o.isBone && bones.push(o.name)); assert.equal(bones.length, BONES.length);
});
