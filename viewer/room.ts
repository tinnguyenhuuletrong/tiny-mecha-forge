// The room that the paint mirrors, for a renderer that is not three.js. It is the one of src/stage.ts, not a copy: three.js blurs it
// as it does for the hangar, and we read the picture once.
import * as THREE from "three";
import { roomOf } from "../src/stage.ts";

/** All around, in `layers` pictures: the first as sharp as a mirror, the last as rough as chalk. Four half floats for each pixel. */
export interface Room {
  width: number;
  height: number;
  layers: number;
  texels: Uint16Array<ArrayBuffer>;
}
/** A grey room, as bright as the real one is on average (1, in half floats): for a browser that gives us no WebGL to look at it. */
const GREY: Room = { width: 1, height: 1, layers: 1, texels: new Uint16Array([0x3c00, 0x3c00, 0x3c00, 0x3c00]) };
/** Never throws: without a mirror picture the robots are dull, but without this screen there is no arena. */
export function bakeRoom(width = 256, height = 128, layers = 6): Room {
  let renderer: THREE.WebGLRenderer | undefined;
  try {
    renderer = new THREE.WebGLRenderer();
    const texels = look(renderer, width, height, layers);
    if (texels.some(Boolean)) return { width, height, layers, texels };
    console.warn("This device cannot draw the room that the paint mirrors. It gets a grey one.");
  } catch (e) {
    console.warn("No WebGL to draw the room that the paint mirrors. It gets a grey one.", e);
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss(); // a page has only a few of them
  }
  return GREY;
}
function look(renderer: THREE.WebGLRenderer, width: number, height: number, layers: number): Room["texels"] {
  const map = roomOf(renderer),
    tall = (map.image as { height: number }).height,
    far = Math.log2(tall) - 2,
    shape = new THREE.PlaneGeometry(2, 2),
    paint = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, rough: { value: 0 } },
      defines: {
        ENVMAP_TYPE_CUBE_UV: "",
        CUBEUV_TEXEL_WIDTH: (1 / (3 * Math.max(2 ** far, 7 * 16))).toFixed(12),
        CUBEUV_TEXEL_HEIGHT: (1 / tall).toFixed(12),
        CUBEUV_MAX_MIP: far.toFixed(1),
      },
      vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        #include <common>
        #include <cube_uv_reflection_fragment>
        varying vec2 at; uniform sampler2D map; uniform float rough;
        void main() {
          float round = (at.x - 0.5) * 2.0 * PI, down = at.y * PI; // the first row that is read is the top
          gl_FragColor = vec4(textureCubeUV(map, vec3(sin(down) * cos(round), cos(down), sin(down) * sin(round)), rough).rgb, 1.0);
        }`,
      depthTest: false,
    }),
    target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false }),
    scene = new THREE.Scene().add(new THREE.Mesh(shape, paint)),
    eye = new THREE.Camera(),
    texels = new Uint16Array(width * height * 4 * layers),
    row = new Uint16Array(width * height * 4);
  for (let i = 0; i < layers; i++) {
    paint.uniforms.rough!.value = i / (layers - 1);
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, row);
    texels.set(row, i * row.length);
  }
  for (const o of [shape, paint, target, map]) o.dispose();
  return texels;
}
