// The hobby-shelf look: soft key light, cool rim, painted backdrop, dark panel lines.
import * as THREE from "three";
import type { BuiltMech } from "./build.ts";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// The sun's own highlight on gloss paint is so strong that a flat plate turns pure white when it faces the right way, and
// then nobody can judge its colour. So it gets a ceiling. The soft reflections of the room stay as they are.
const LIGHTS = "lights_physical_pars_fragment",
  CEILING = "vec3( 0.22 )";
THREE.ShaderChunk[LIGHTS] = THREE.ShaderChunk[LIGHTS].replace(
  /(clearcoatSpecularDirect|reflectedLight\.directSpecular) \+= (\w+ \* BRDF_GGX\w*\([^;]+\));/g,
  `$1 += min( $2, ${CEILING} );`,
);

export function makeStage(canvas: HTMLCanvasElement, { ground = "#34506b", preserve = false, clear = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: preserve, alpha: clear });
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps a palette colour close to its hex; filmic curves turn red to orange
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  if (!clear) scene.background = new THREE.Color(ground);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight("#fff3e2", 2.6);
  key.position.set(2.6, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 3, bottom: -2, near: 0.5, far: 14 });
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight("#a9d4ff", 1.8);
  rim.position.set(-4, 3, -4);
  const fill = new THREE.HemisphereLight("#dfeaff", "#54463c", 0.55);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.38 }));
  floor.receiveShadow = true;
  scene.add(key, rim, fill, floor);
  const setGround = (c: string) => {
    scene.background = new THREE.Color(c);
  };
  /** Shadows reach this far from the middle, in metres. No wider than needed: the same dots are spread over all of it. */
  const shade = (r: number) => {
    Object.assign(key.shadow.camera, { left: -r, right: r, top: Math.max(3, r), bottom: -Math.max(2, r), near: 0.5, far: 8 + r * 2.4 });
    key.position.set(2.6, 5, 4).multiplyScalar(Math.max(1, r / 3));
    key.shadow.camera.updateProjectionMatrix();
  };
  return { renderer, scene, floor, key, setGround, shade };
}

/** Panel lines along every hard edge, riding on the bones. Each piece keeps its own, so they leave with it. */
export function inkLines(mech: BuiltMech, color = "#14161c"): THREE.LineSegments[] {
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 }),
    all: THREE.LineSegments[] = [];
  for (const piece of Object.values(mech.pieces)) {
    const g0 = piece.mesh.geometry,
      pos = g0.getAttribute("position"),
      skin = g0.getAttribute("skinIndex"),
      by = new Map<number, number[]>(),
      lines: THREE.LineSegments[] = [];
    piece.lines = lines;
    for (let i = 0; i < pos.count; i += 3) {
      const b = skin.getX(i);
      if (!by.has(b)) by.set(b, []);
      for (let k = 0; k < 3; k++) by.get(b)!.push(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k));
    }
    for (const [b, list] of by) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
      g.applyMatrix4(mech.skeleton.boneInverses[b]!);
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 34), material);
      l.name = "ink";
      l.raycast = () => {};
      mech.skeleton.bones[b]!.add(l);
      lines.push(l);
      all.push(l);
    }
    for (const m of piece.mesh.material) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = 0.5; // half a pixel is enough for its own lines; more, and lines under the armour shine through
      m.polygonOffsetUnits = 1;
    }
  }
  return all;
}
