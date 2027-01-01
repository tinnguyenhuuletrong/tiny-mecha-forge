// What the experiments of fx/extra need from a robot: places on his skin, and paint that a line can burn away.
import * as THREE from "three";
import type { Player } from "../fx/core.ts";
import { type Line, lines } from "../fx/extra/core.ts";
import { type Skin, scatter } from "../fx/extra/skin.ts";
import type { Effect } from "../fx/format.ts";
import type { BuiltMech } from "../src/build.ts";

/** Places on all of him, or on some pieces. A group is one bone of one piece: a piece that broke off gives birth to nothing. */
export function skinOf(mech: BuiltMech, slots?: readonly string[], many = 4096): Skin | undefined {
  const pieces = Object.entries(mech.pieces).filter(([slot]) => !slots || slots.includes(slot)),
    bones = mech.skeleton.bones.length,
    m = new THREE.Matrix4();
  let spots: Float32Array | undefined;
  if (!pieces.length) return undefined;
  return {
    get spots() {
      return (spots ??= scatter(cornersOf(mech, slots), many)); // only if somebody asks: most effects do not
    },
    group(i) {
      if (!pieces[Math.floor(i / bones)]![1].mesh.visible) return undefined;
      return m.multiplyMatrices(mech.skeleton.bones[i % bones]!.matrixWorld, mech.skeleton.boneInverses[i % bones]!).elements;
    },
  };
}
/** All his triangles, as scatter() takes them. A renderer of your own can draw them too: group() says where each one is now. */
export function cornersOf(mech: BuiltMech, slots?: readonly string[]): Float32Array<ArrayBuffer> {
  const corners: number[] = [],
    bones = mech.skeleton.bones.length,
    meshes = Object.entries(mech.pieces).flatMap(([slot, p]) => (!slots || slots.includes(slot) ? [p.mesh] : []));
  meshes.forEach((mesh, p) => {
    const [pos, normal, joint] = ["position", "normal", "skinIndex"].map((n) => mesh.geometry.getAttribute(n)) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute]; // prettier-ignore
    for (const { start, count, materialIndex } of mesh.geometry.groups) {
      const { r, g, b } = (mesh.material[materialIndex!] as THREE.MeshStandardMaterial).color;
      for (let k = start; k < start + count; k++) {
        const i = mesh.geometry.index ? mesh.geometry.index.getX(k) : k;
        corners.push(pos.getX(i), pos.getY(i), pos.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i), r, g, b, p * bones + joint.getX(i));
      }
    }
  });
  return new Float32Array(corners);
}

const FAR = 1e9;
/** Before each picture: the line of what plays now goes over him. `hold`: the last one stays when its effect is over. */
export type Burn = (player: Player, hold?: boolean) => void;
/** Undefined if none of his effects has a line: then his paint stays as it is. */
export function burnOf(mech: BuiltMech, effects: readonly Pick<Effect, "extra">[]): Burn | undefined {
  if (!effects.some((e) => e.extra?.sweep)) return undefined;
  const uniforms = { lineY: { value: FAR }, lineWide: { value: 0 }, lineColor: { value: new THREE.Vector3() } },
    seen = new Set<THREE.Material>(),
    patch = (m: THREE.Material, burn: boolean) => {
      if (seen.has(m)) return;
      seen.add(m);
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uniforms);
        s.vertexShader = s.vertexShader
          .replace("void main() {", "varying vec3 lineAt;\nvoid main() {")
          .replace("#include <project_vertex>", "#include <project_vertex>\nlineAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        // In small cells, each a little earlier or later than the next: he comes in blocks, not behind a ruler.
        s.fragmentShader = s.fragmentShader
          .replace(
            "void main() {",
            `varying vec3 lineAt; uniform float lineY, lineWide; uniform vec3 lineColor;
            float cell(vec3 p) { return fract(sin(dot(floor(p / 0.035), vec3(12.9, 78.2, 37.7))) * 43758.5); }
            void main() {
              float under = lineY - lineAt.y - cell(lineAt) * lineWide;
              if (under < 0.0) discard;`,
          )
          .replace(
            "#include <opaque_fragment>",
            burn
              ? "#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, lineColor, pow(1.0 - min(1.0, under / max(lineWide, 1e-4)), 2.0));"
              : "#include <opaque_fragment>",
          );
      };
      m.needsUpdate = true;
    };
  mech.object.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      for (const m of [o.material].flat() as THREE.Material[]) patch(m, true);
      o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      patch(o.customDepthMaterial, false);
    } else if (o instanceof THREE.LineSegments) patch(o.material as THREE.Material, false);
  });
  return (player, hold) => {
    const line: Line | undefined = lines(player)[0];
    if (!line && hold) return;
    uniforms.lineY.value = line?.y ?? FAR;
    uniforms.lineWide.value = line?.wide ?? 0;
    uniforms.lineColor.value.set(...(line?.color ?? ([0, 0, 0] as const)));
  };
}
