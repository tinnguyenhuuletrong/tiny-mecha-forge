// Reads a .glb for a "free" part. Only design files use this, so it may touch the disk.
import { resolve } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Vec3 } from "./types.ts";

/**
 * const wing = await glb("wing.glb", { size: 30 });   the file lives in parts/
 * `size` makes its longest side that many u; without it a metre becomes 50u, the scale this project exports.
 * It keeps its colours; its pictures (textures) are dropped. `centre: true` moves its middle to the origin.
 */
export async function glb(file: string, { size, centre = false, turn = [0, 0, 0] }: { size?: number; centre?: boolean; turn?: Vec3 } = {}) {
  const path = resolve(import.meta.dir, "../parts", file),
    f = Bun.file(path);
  if (!(await f.exists())) throw new Error(`parts/${file} is not there.`);
  const { scene } = await new GLTFLoader().parseAsync(await f.arrayBuffer(), "");
  const g = new THREE.Group().add(scene);
  g.rotation.set(...(turn.map((d) => (d * Math.PI) / 180) as [number, number, number]));
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g),
    long = Math.max(...box.getSize(new THREE.Vector3()).toArray()),
    k = size ? size / long : 50;
  if (centre) g.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-k));
  g.scale.setScalar(k);
  return new THREE.Group().add(g);
}
