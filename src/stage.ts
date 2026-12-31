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
  // What is see-through mixes right only in linear light: mixed as screen colours, a soft gold glow turns lemon yellow. So the
  // picture is made as light first, over nothing, and `show` puts it on the ground colour and on the screen.
  let light: THREE.WebGLRenderTarget | undefined;
  const size = new THREE.Vector2(),
    screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { light: { value: null }, ground: { value: new THREE.Color() } },
        vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `varying vec2 at; uniform sampler2D light; uniform vec3 ground;
          void main() {
            vec4 c = texture2D(light, at);
            gl_FragColor = vec4(c.rgb, 1.0);
            #include <tonemapping_fragment>
            gl_FragColor.rgb += ground * (1.0 - min(c.a, 1.0));
            #include <colorspace_fragment>
          }`,
        depthTest: false,
        depthWrite: false,
      }),
    ),
    flat = new THREE.Camera(),
    /** Draws the scene as light, all of it or one cell: x and y from the bottom left, width, height. */
    draw = (cam: THREE.Camera, cell?: readonly [number, number, number, number]) => {
      const { x, y } = renderer.getDrawingBufferSize(size),
        ground = scene.background;
      if (light?.width !== x || light.height !== y) {
        light?.dispose();
        light = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: 4 });
      }
      light.viewport.set(...(cell ?? [0, 0, x, y]));
      light.scissor.copy(light.viewport);
      light.scissorTest = !!cell;
      scene.background = null;
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(light);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      scene.background = ground;
    },
    show = () => {
      const { uniforms } = screen.material;
      uniforms.light!.value = light?.texture;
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
