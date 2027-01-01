// The hobby-shelf look: soft key light, cool rim, painted backdrop, dark panel lines.
import * as THREE from "three";
import type { BuiltMech } from "./build.ts";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** The camera sees what bends only when it is asked for that alone. */
export const BENDS = 1;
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
  // The shadow is glass. This one lets nobody see what is under the floor: half of a spike of ice is down there.
  const solid = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
  solid.position.y = -0.004;
  solid.renderOrder = -1;
  floor.add(solid); // no floor, no ground to hide behind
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
  // What is see-through mixes right only in linear light: mixed as screen colours, a soft gold glow turns lemon yellow. So the
  // picture is made as light first, over nothing, and `show` puts it on the ground colour and on the screen.
  // In between, what is brighter than white goes into a picture of half the size, and smaller and smaller copies of that are its glow.
  // What bends the picture (fx/extra) goes into one more, as shares of the picture, and `show` looks that much beside.
  let light: THREE.WebGLRenderTarget | undefined, bright: THREE.WebGLRenderTarget | undefined, bent: THREE.WebGLRenderTarget | undefined;
  const size = new THREE.Vector2(),
    whole = (uniforms: THREE.ShaderMaterialParameters["uniforms"], fragment: string) =>
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: { light: { value: null as THREE.Texture | null }, ...uniforms },
          vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
          fragmentShader: `varying vec2 at; uniform sampler2D light; ${fragment}`,
          depthTest: false,
          depthWrite: false,
        }),
      ),
    filter = whole(
      {},
      `void main() {
        vec3 c = texture2D(light, at).rgb;
        float top = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * min(1.0, 12.0 / max(top, 12.0)) * smoothstep(1.0, 1.8, top), 1.0); // no more than 12: one hot pixel is not a sun
      }`,
    ),
    screen = whole(
      {
        bright: { value: null as THREE.Texture | null },
        ground: { value: new THREE.Color() },
        wide: { value: 0 },
        cell: { value: new THREE.Vector2(1, 1) },
        bent: { value: null as THREE.Texture | null },
        bends: { value: false },
      },
      `uniform sampler2D bright, bent; uniform bool bends; uniform vec3 ground; uniform float wide; uniform vec2 cell;
      vec3 blurred(float level) {
        vec2 d = exp2(level) / vec2(textureSize(bright, 0)); vec2 from = floor(at / cell) * cell; vec3 sum = vec3(0.0);
        vec2 edge = 1.5 * exp2(ceil(level)) / vec2(textureSize(bright, 0)); // no light from the cell next to it, also not from the coarser picture
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 p = at + d * vec2(x, y), q = clamp(p, from + edge, from + cell - edge), past = abs(p - q) / edge;
          sum += textureLod(bright, q, level).rgb * float((2 - abs(x)) * (2 - abs(y))) * max(0.0, 1.0 - max(past.x, past.y)); // it fades out at the border
        }
        return sum / 16.0;
      }
      void main() {
        vec2 way = bends ? texture2D(bent, at).xy * cell : vec2(0.0), from = floor(at / cell) * cell;
        vec4 c = texture2D(light, bends ? clamp(at + way, from + 0.001, from + cell - 0.001) : at);
        // Thick air is a prism too: red goes a little less far than blue.
        if (bends) { c.r = texture2D(light, clamp(at + way * 0.86, from + 0.001, from + cell - 0.001)).r; c.b = texture2D(light, clamp(at + way * 1.14, from + 0.001, from + cell - 0.001)).b; }
        vec3 glow = vec3(0.0);
        for (float i = 0.0; i < 4.0; i++) glow += blurred(max(0.0, wide - i));
        gl_FragColor = vec4(c.rgb + glow * 0.1, 1.0);
        #include <tonemapping_fragment>
        gl_FragColor.rgb += ground * (1.0 - min(c.a, 1.0));
        #include <colorspace_fragment>
      }`,
    ),
    flat = new THREE.Camera(),
    /** Draws the scene as light, all of it or one cell: x and y from the bottom left, width, height. */
    draw = (cam: THREE.Camera, cell?: readonly [number, number, number, number], bends = false) => {
      const { x, y } = renderer.getDrawingBufferSize(size),
        ground = scene.background;
      if (light?.width !== x || light.height !== y) {
        light?.dispose();
        bright?.dispose();
        bent?.dispose();
        bent = undefined;
        light = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: 4 });
        bright = new THREE.WebGLRenderTarget(x >> 1, y >> 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); // prettier-ignore
      }
      light.viewport.set(...(cell ?? [0, 0, x, y]));
      light.scissor.copy(light.viewport);
      light.scissorTest = !!cell;
      scene.background = null;
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(light);
      renderer.render(scene, cam);
      if (bends || bent) {
        const first = !bent;
        bent ??= new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false });
        bent.viewport.copy(light.viewport);
        bent.scissor.copy(light.scissor);
        bent.scissorTest = light.scissorTest && !first;
        const seen = cam.layers.mask;
        cam.layers.set(BENDS);
        renderer.setRenderTarget(bent);
        if (bends) renderer.render(scene, cam);
        else renderer.clear(); // the last bend is over
        cam.layers.mask = seen;
      }
      screen.material.uniforms.bends!.value = !!bent;
      renderer.setRenderTarget(null);
      scene.background = ground;
    },
    /** `tall`: the height of one cell, if there are many. The glow is as wide as a part of that. */
    show = (tall?: number) => {
      const { uniforms } = screen.material;
      filter.material.uniforms.light!.value = light!.texture;
      renderer.setRenderTarget(bright!);
      renderer.render(filter, flat);
      renderer.setRenderTarget(null);
      uniforms.light!.value = light!.texture;
      uniforms.bright!.value = bright!.texture;
      uniforms.bent!.value = bent?.texture ?? null;
      uniforms.wide!.value = Math.log2((tall ?? light!.height) / 40);
      uniforms.cell!.value.set(tall ? tall / light!.width : 1, tall ? tall / light!.height : 1);
      uniforms.ground!.value.copy(scene.background);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, renderer.domElement.width / renderer.getPixelRatio(), renderer.domElement.height / renderer.getPixelRatio());
      renderer.render(screen, flat);
    };
  return { renderer, scene, floor, key, setGround, shade, draw, show };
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
