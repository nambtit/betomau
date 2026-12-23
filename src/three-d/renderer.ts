// Draws a model as a coloring picture: flat or cel-shaded parts with bold dark outlines wherever the
// colorable part changes on screen (part boundaries and silhouettes), plus depth jumps inside one part.
//
// Outlines come from a part-ID buffer: every visible part is drawn in its own ID, a pixel is an edge pixel
// when its right or upper neighbour has another ID (or the depth jumps), and a separable distance pass
// turns the one-pixel edges into round, anti-aliased lines of any width. Lines therefore show exactly the
// areas that fill on their own, at a constant width on screen. IDs: parts 1-199, ink 200-229, details
// (eye shines) from 254 down; ink and details make no lines, so a shine shows inside its pupil like on
// the 2D pages and an ink whisker draws as itself.
import * as THREE from 'three';
import type { Orbit, Shading } from './api.ts';
import type { Model, ModelDef } from './kit.ts';

const INK = 0x22 / 255;
const MAX_RADIUS = 24;
const FIRST_INK_ID = 200;
const LAST_ID = 254;
const LIGHT_DIR = new THREE.Vector3(-0.5, 0.75, 0.6).normalize();

const PART_VERTEX = /* glsl */ `
varying vec3 vNormal;
void main() {
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Cel shading in three bands (lit, mid, shadow) with soft band edges; colors are used as sRGB values
// without conversion, so a part shows exactly the picked color where it is lit.
const PART_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uLight;
uniform float uFlat;
varying vec3 vNormal;
void main() {
  float d = dot(normalize(vNormal), uLight);
  float w = fwidth(d) * 1.5 + 0.001;
  float k = mix(0.82, 0.93, smoothstep(-0.3 - w, -0.3 + w, d));
  k = mix(k, 1.0, smoothstep(0.3 - w, 0.3 + w, d));
  gl_FragColor = vec4(uColor * mix(k, 1.0, uFlat), 1.0);
}`;

const ID_VERTEX = /* glsl */ `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ID_FRAGMENT = /* glsl */ `
uniform float uId;
void main() {
  gl_FragColor = vec4(uId / 255.0, 0.0, 0.0, 1.0);
}`;

const QUAD_VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// 1 where the ID differs from the right or upper neighbour, or where the depth jumps (a part in front of
// itself); 0 elsewhere. Ink and detail IDs never make a line.
const MASK_FRAGMENT = /* glsl */ `
uniform sampler2D tId;
uniform sampler2D tDepth;
uniform float uNear;
uniform float uFar;
float linearDepth(ivec2 p) {
  float d = texelFetch(tDepth, p, 0).r;
  return uNear * uFar / (uFar - d * (uFar - uNear));
}
void main() {
  ivec2 size = textureSize(tId, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 px = min(p + ivec2(1, 0), size - 1);
  ivec2 py = min(p + ivec2(0, 1), size - 1);
  const float INK = ${FIRST_INK_ID - 0.5} / 255.0;
  float a = texelFetch(tId, p, 0).r;
  float b = texelFetch(tId, px, 0).r;
  float c2 = texelFetch(tId, py, 0).r;
  if (a > INK) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float edge = ((b <= INK && abs(a - b) > 0.002) || (c2 <= INK && abs(a - c2) > 0.002)) ? 1.0 : 0.0;
  if (edge < 0.5 && a > 0.0) {
    ivec2 mx = max(p - ivec2(1, 0), ivec2(0));
    ivec2 my = max(p - ivec2(0, 1), ivec2(0));
    float c = linearDepth(p);
    float ddx = abs(linearDepth(px) + linearDepth(mx) - 2.0 * c);
    float ddy = abs(linearDepth(py) + linearDepth(my) - 2.0 * c);
    if (max(ddx, ddy) > 0.04 * c) edge = 1.0;
  }
  gl_FragColor = vec4(edge, 0.0, 0.0, 1.0);
}`;

// Horizontal pass: distance in pixels to the nearest edge pixel on the same row, up to uRadius + 1 (255
// when none).
const H_FRAGMENT = /* glsl */ `
uniform sampler2D tMask;
uniform float uRadius;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int width = textureSize(tMask, 0).x;
  int r = int(ceil(uRadius)) + 1;
  float best = 255.0;
  for (int i = -${MAX_RADIUS}; i <= ${MAX_RADIUS}; i++) {
    if (i < -r || i > r) continue;
    int x = p.x + i;
    if (x < 0 || x >= width) continue;
    if (texelFetch(tMask, ivec2(x, p.y), 0).r > 0.5) best = min(best, abs(float(i)));
  }
  gl_FragColor = vec4(best / 255.0, 0.0, 0.0, 1.0);
}`;

// Vertical pass: exact distance to the nearest edge pixel within the radius; draws the ink line with a
// one-pixel soft edge.
const V_FRAGMENT = /* glsl */ `
uniform sampler2D tH;
uniform float uRadius;
uniform float uInk;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int height = textureSize(tH, 0).y;
  int r = int(ceil(uRadius)) + 1;
  float best = 1.0e6;
  for (int j = -${MAX_RADIUS}; j <= ${MAX_RADIUS}; j++) {
    if (j < -r || j > r) continue;
    int y = p.y + j;
    if (y < 0 || y >= height) continue;
    float h = texelFetch(tH, ivec2(p.x, y), 0).r * 255.0;
    if (h < 254.0) best = min(best, h * h + float(j * j));
  }
  float alpha = clamp(uRadius + 0.5 - sqrt(best), 0.0, 1.0);
  gl_FragColor = vec4(vec3(uInk), alpha);
}`;

// A soft round shadow under the model.
const SHADOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SHADOW_FRAGMENT = /* glsl */ `
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(0.0, 0.0, 0.0, 0.10 * (1.0 - smoothstep(0.45, 1.0, r)));
}`;

/** A uniform holding a color. */
interface ColorUniform {
  value: THREE.Color;
}

/** A uniform holding a number. */
interface NumberUniform {
  value: number;
}

/** A colorable part as shown: its meshes, materials and ID. */
interface PartView {
  key: string;
  meshes: THREE.Mesh[];
  material: THREE.ShaderMaterial;
  colorUniform: ColorUniform;
  flatUniform: NumberUniform;
  idMaterial: THREE.ShaderMaterial;
  /** Color while not colored: the base color of the part's first mesh that has one, else white. */
  base: string;
  /** True when every mesh of the part is a small detail. */
  detail: boolean;
  /** The part's value in the ID buffer. */
  id: number;
}

/** An ink mesh as shown. */
interface InkView {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  idMaterial: THREE.ShaderMaterial;
}

/** A client point. */
interface ClientPoint {
  x: number;
  y: number;
}

/** The sRGB components of '#rrggbb' as 0..1 numbers. */
function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const colorOf = (hex: string): THREE.Color => new THREE.Color().setRGB(...hexToRgb(hex));

function idMaterial(id: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: ID_VERTEX, fragmentShader: ID_FRAGMENT, uniforms: { uId: { value: id } } });
}

function quadMaterial(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blend = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: blend });
}

function targetOf(width: number, height: number, withDepth: boolean): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: withDepth,
  });
  if (withDepth) target.depthTexture = new THREE.DepthTexture(width, height);
  return target;
}

/** Everything needed to show, color, pick and print a model on one canvas. */
interface View {
  readonly orbit: Orbit;
  /** Shows a model; returns its colorable parts in model order. */
  show(modelDef: ModelDef): PartView[];
  setColor(key: string, color: string, animate: boolean): void;
  setShading(shading: Shading): void;
  /** The part under a client point, also accepting a tap on an outline or just off a thin part; null when
   * none. Ink lets the tap through to the part behind it. */
  partAt(clientX: number, clientY: number): string | null;
  /** Marks the view as changed; it is drawn on the next frame. */
  invalidate(): void;
  resize(): void;
  snapshot(size: number, lineArt: boolean): HTMLCanvasElement;
  partScreenPoint(key: string): ClientPoint | null;
  /** Sets the function called once per animation frame with the seconds since the last one; it returns
   * true while it moved the orbit. */
  onFrame(callback: (dt: number) => boolean): void;
  dispose(): void;
}

/** Starts a view on `canvas` and its animation loop; throws when WebGL 2 is not available. */
export function createView(canvas: HTMLCanvasElement): View {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'default' });
  renderer.autoClear = false;
  renderer.setClearColor(0xffffff, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(camera);
  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quadMesh.frustumCulled = false;
  quadScene.add(quadMesh);

  let idTarget = targetOf(1, 1, true);
  let maskTarget = targetOf(1, 1, false);
  let hTarget = targetOf(1, 1, false);
  const idTexture: THREE.IUniform<THREE.Texture | null> = { value: idTarget.texture };
  const depthTexture: THREE.IUniform<THREE.Texture | null> = { value: idTarget.depthTexture };
  const maskTexture: THREE.IUniform<THREE.Texture> = { value: maskTarget.texture };
  const hTexture: THREE.IUniform<THREE.Texture> = { value: hTarget.texture };
  const near: NumberUniform = { value: 0.1 };
  const far: NumberUniform = { value: 100 };
  const lineRadius: NumberUniform = { value: 3 };
  const maskMaterial = quadMaterial(MASK_FRAGMENT, { tId: idTexture, tDepth: depthTexture, uNear: near, uFar: far });
  const hMaterial = quadMaterial(H_FRAGMENT, { tMask: maskTexture, uRadius: lineRadius });
  const vMaterial = quadMaterial(V_FRAGMENT, { tH: hTexture, uRadius: lineRadius, uInk: { value: INK } }, true);

  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, transparent: true, depthWrite: false,
  }));
  shadowMesh.rotation.x = -Math.PI / 2;

  const orbit: Orbit = { yaw: 0.55, pitch: 0.3, zoom: 1 };
  const center = new THREE.Vector3();
  let radius = 1;
  let shading: Shading = 'cel';
  let currentModel: Model | null = null;
  let partViews: PartView[] = [];
  let inkViews: InkView[] = [];
  const partByObject = new Map<THREE.Object3D, PartView>();
  const models = new Map<string, Model>();
  const colorAnimations = new Map<string, { from: THREE.Color; to: THREE.Color; t: number }>();
  let dirty = true;
  let disposed = false;
  let frameCallback: (dt: number) => boolean = () => false;
  let lastTime = performance.now();
  const raycaster = new THREE.Raycaster();

  // A sample of the model's vertices, and the cached camera distance that fits them.
  let fitPoints: THREE.Vector3[] = [];
  let fitCache = { key: '', distance: 1 };

  // The camera distance at which every fit point is inside the view at this pitch and aspect for any yaw,
  // so the framing does not pump while the model turns.
  const fitDistance = (aspect: number, pitch: number): number => {
    const key = `${aspect.toFixed(3)}:${pitch.toFixed(3)}`;
    if (fitCache.key === key) return fitCache.distance;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tanH = tanV * aspect;
    let distance = 0.1;
    const toCamera = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const offset = new THREE.Vector3();
    for (let i = 0; i < 16; i++) {
      const yaw = (i / 16) * Math.PI * 2;
      toCamera.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      up.crossVectors(toCamera, right).negate();
      for (const point of fitPoints) {
        offset.subVectors(point, center);
        const depth = offset.dot(toCamera);
        distance = Math.max(distance, depth + Math.abs(offset.dot(right)) / tanH, depth + Math.abs(offset.dot(up)) / tanV);
      }
    }
    fitCache = { key, distance: distance * 1.08 };
    return fitCache.distance;
  };

  const placeCamera = (aspect: number, zoom: number): void => {
    camera.aspect = aspect;
    const distance = fitDistance(aspect, orbit.pitch) / zoom;
    const { yaw, pitch } = orbit;
    camera.position.set(
      center.x + distance * Math.sin(yaw) * Math.cos(pitch),
      center.y + distance * Math.sin(pitch),
      center.z + distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.near = Math.max(0.05, distance - radius * 1.6);
    camera.far = distance + radius * 1.6;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  };

  const setTargets = (width: number, height: number): void => {
    for (const target of [idTarget, maskTarget, hTarget]) target.dispose();
    idTarget = targetOf(width, height, true);
    maskTarget = targetOf(width, height, false);
    hTarget = targetOf(width, height, false);
    idTexture.value = idTarget.texture;
    depthTexture.value = idTarget.depthTexture;
    maskTexture.value = maskTarget.texture;
    hTexture.value = hTarget.texture;
  };

  const useMaterials = (kind: 'id' | 'color'): void => {
    for (const partView of partViews) for (const mesh of partView.meshes) mesh.material = kind === 'id' ? partView.idMaterial : partView.material;
    for (const inkView of inkViews) inkView.mesh.material = kind === 'id' ? inkView.idMaterial : inkView.material;
  };

  // Draws the ID buffer, the line mask and the horizontal distances for the current camera.
  const drawLinePasses = (radiusPixels: number): void => {
    useMaterials('id');
    shadowMesh.visible = false;
    renderer.setRenderTarget(idTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, camera);
    near.value = camera.near;
    far.value = camera.far;
    quadMesh.material = maskMaterial;
    renderer.setRenderTarget(maskTarget);
    renderer.render(quadScene, quadCamera);
    lineRadius.value = radiusPixels;
    quadMesh.material = hMaterial;
    renderer.setRenderTarget(hTarget);
    renderer.render(quadScene, quadCamera);
  };

  const drawFrame = (radiusPixels: number, withShadow: boolean): void => {
    drawLinePasses(radiusPixels);
    useMaterials('color');
    shadowMesh.visible = withShadow;
    renderer.setRenderTarget(null);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(scene, camera);
    quadMesh.material = vMaterial;
    renderer.render(quadScene, quadCamera);
  };

  const cssSize = (): { width: number; height: number } => ({ width: Math.max(1, canvas.clientWidth), height: Math.max(1, canvas.clientHeight) });

  // Line half width in device pixels: about 1.1% of the smaller side, 3 to 8 CSS pixels wide.
  const screenLineRadius = (): number => {
    const { width, height } = cssSize();
    const lineCss = Math.min(8, Math.max(3, Math.min(width, height) * 0.011));
    return (lineCss * renderer.getPixelRatio()) / 2;
  };

  const draw = (): void => {
    const { width, height } = cssSize();
    placeCamera(width / height, orbit.zoom);
    drawFrame(screenLineRadius(), true);
    dirty = false;
  };

  // The resolution drops while the model moves on a device too slow for 40 frames per second, and comes
  // back once it rests.
  let motionScale = 1;
  let motionFrames = 0;
  let motionTime = 0;
  let lastDrawAt = 0;

  const resize = (): void => {
    if (disposed) return;
    const { width, height } = cssSize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * motionScale);
    renderer.setSize(width, height, false);
    const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
    setTargets(buffer.x, buffer.y);
    dirty = true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const model of models.values()) for (const meshPart of model.meshParts) meshPart.mesh.geometry.dispose();
    for (const partView of partViews) {
      partView.material.dispose();
      partView.idMaterial.dispose();
    }
    for (const inkView of inkViews) {
      inkView.material.dispose();
      inkView.idMaterial.dispose();
    }
    for (const target of [idTarget, maskTarget, hTarget]) target.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  const loop = (time: number): void => {
    if (disposed) return;
    // A canvas taken out of the page ends the view.
    if (!canvas.isConnected) {
      dispose();
      return;
    }
    const dt = Math.min(0.1, Math.max(0, time - lastTime) / 1000);
    lastTime = time;
    let animating = frameCallback(dt);
    for (const [key, animation] of colorAnimations) {
      const partView = partViews.find(partView => partView.key === key);
      animation.t = Math.min(1, animation.t + dt / 0.22);
      if (partView) partView.colorUniform.value.copy(animation.from).lerp(animation.to, animation.t);
      if (animation.t >= 1) colorAnimations.delete(key);
      animating = true;
    }
    if (animating || dirty) {
      if (time - lastDrawAt < 100) {
        motionFrames++;
        motionTime += time - lastDrawAt;
        if (motionFrames >= 15) {
          if (motionScale === 1 && motionTime / motionFrames > 25) {
            motionScale = 0.6;
            resize();
          }
          motionFrames = 0;
          motionTime = 0;
        }
      }
      lastDrawAt = time;
      draw();
    } else if (motionScale < 1 && time - lastDrawAt > 250) {
      motionScale = 1;
      motionFrames = 0;
      motionTime = 0;
      resize();
      draw();
      lastDrawAt = time;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  const show = (modelDef: ModelDef): PartView[] => {
    if (currentModel) scene.remove(currentModel.root);
    for (const partView of partViews) {
      partView.material.dispose();
      partView.idMaterial.dispose();
    }
    for (const inkView of inkViews) {
      inkView.material.dispose();
      inkView.idMaterial.dispose();
    }
    let model = models.get(modelDef.id);
    if (!model) {
      model = modelDef.build();
      models.set(modelDef.id, model);
    }
    currentModel = model;
    scene.add(model.root);
    const partByKey = new Map<string, PartView>();
    inkViews = [];
    partByObject.clear();
    for (const meshPart of model.meshParts) {
      if (meshPart.part === null) continue;
      let partView = partByKey.get(meshPart.part);
      if (!partView) {
        const id = partByKey.size + 1;
        const colorUniform: ColorUniform = { value: colorOf('#ffffff') };
        const flatUniform: NumberUniform = { value: shading === 'flat' ? 1 : 0 };
        const material = new THREE.ShaderMaterial({
          vertexShader: PART_VERTEX, fragmentShader: PART_FRAGMENT, uniforms: { uColor: colorUniform, uLight: { value: LIGHT_DIR }, uFlat: flatUniform },
        });
        partView = { key: meshPart.part, meshes: [], material, colorUniform, flatUniform, idMaterial: idMaterial(id), base: '#ffffff', detail: true, id };
        partByKey.set(meshPart.part, partView);
      }
      if (meshPart.base && partView.base === '#ffffff') partView.base = meshPart.base;
      if (!meshPart.detail) partView.detail = false;
      partView.meshes.push(meshPart.mesh);
      partByObject.set(meshPart.mesh, partView);
    }
    partViews = [...partByKey.values()];
    partViews.filter(partView => partView.detail).forEach((partView, index) => {
      partView.id = LAST_ID - index;
      partView.idMaterial.dispose();
      partView.idMaterial = idMaterial(partView.id);
    });
    const inkGroups = new Map<string, number>();
    for (const meshPart of model.meshParts) {
      if (meshPart.part !== null) continue;
      const group = meshPart.inkGroup || `ink${inkGroups.size}`;
      if (!inkGroups.has(group)) inkGroups.set(group, Math.min(LAST_ID, FIRST_INK_ID + inkGroups.size));
      const material = new THREE.ShaderMaterial({
        vertexShader: PART_VERTEX, fragmentShader: PART_FRAGMENT,
        uniforms: { uColor: { value: colorOf(meshPart.ink === 'white' ? '#ffffff' : '#222222') }, uLight: { value: LIGHT_DIR }, uFlat: { value: 1 } },
      });
      inkViews.push({ mesh: meshPart.mesh, material, idMaterial: idMaterial(inkGroups.get(group) ?? LAST_ID) });
    }
    for (const partView of partViews) partView.colorUniform.value.copy(colorOf(partView.base));
    model.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.root);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    center.copy(box.getCenter(new THREE.Vector3()));
    radius = sphere.radius;
    fitPoints = [];
    for (const meshPart of model.meshParts) {
      const position = meshPart.mesh.geometry.getAttribute('position');
      const step = Math.max(1, Math.floor(position.count / 300));
      for (let i = 0; i < position.count; i += step) {
        fitPoints.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(meshPart.mesh.matrixWorld));
      }
    }
    fitCache = { key: '', distance: 1 };
    shadowMesh.scale.set((box.max.x - box.min.x) * 1.25, (box.max.z - box.min.z) * 1.25, 1);
    shadowMesh.position.set(center.x, box.min.y + 0.005, center.z);
    scene.add(shadowMesh);
    colorAnimations.clear();
    dirty = true;
    return partViews;
  };

  const pickMeshes = (): THREE.Mesh[] => [...partViews.flatMap(partView => partView.meshes), ...inkViews.map(inkView => inkView.mesh)];

  const pickAt = (clientX: number, clientY: number): string | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const { width, height } = cssSize();
    placeCamera(width / height, orbit.zoom);
    raycaster.setFromCamera(ndc, camera);
    for (const hit of raycaster.intersectObjects(pickMeshes(), false)) {
      const partView = partByObject.get(hit.object);
      if (partView) return partView.key;
    }
    return null;
  };

  return {
    orbit,
    show,
    setColor(key, color, animate) {
      const partView = partViews.find(partView => partView.key === key);
      if (!partView) return;
      const target = colorOf(color);
      if (animate) colorAnimations.set(key, { from: partView.colorUniform.value.clone(), to: target, t: 0 });
      else {
        colorAnimations.delete(key);
        partView.colorUniform.value.copy(target);
      }
      dirty = true;
    },
    setShading(next) {
      shading = next;
      for (const partView of partViews) partView.flatUniform.value = next === 'flat' ? 1 : 0;
      dirty = true;
    },
    partAt(clientX, clientY) {
      const direct = pickAt(clientX, clientY);
      if (direct) return direct;
      // A tap on an outline or just off a thin part still counts: the nearest hit in a small ring.
      const ring = Math.max(8, screenLineRadius() / renderer.getPixelRatio() + 6);
      for (const distance of [ring / 2, ring]) {
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const key = pickAt(clientX + Math.cos(angle) * distance, clientY + Math.sin(angle) * distance);
          if (key) return key;
        }
      }
      return null;
    },
    invalidate() {
      dirty = true;
    },
    resize,
    snapshot(size, lineArt) {
      const out = document.createElement('canvas');
      out.width = size;
      out.height = size;
      if (disposed) return out;
      const pixelRatio = renderer.getPixelRatio();
      const { width, height } = cssSize();
      const savedColors = partViews.map(partView => partView.colorUniform.value.clone());
      const savedFlat = partViews.map(partView => partView.flatUniform.value);
      if (lineArt) {
        for (const partView of partViews) {
          partView.colorUniform.value.copy(colorOf(partView.base));
          partView.flatUniform.value = 1;
        }
      }
      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      setTargets(size, size);
      placeCamera(1, 1);
      // The weight of the main outline of the 2D pages (12 units of an 800 unit page).
      drawFrame(size * 0.0075, false);
      out.getContext('2d')?.drawImage(canvas, 0, 0);
      partViews.forEach((partView, i) => {
        const color = savedColors[i];
        if (color) partView.colorUniform.value.copy(color);
        partView.flatUniform.value = savedFlat[i] ?? 0;
      });
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      setTargets(buffer.x, buffer.y);
      draw();
      return out;
    },
    partScreenPoint(key) {
      const partView = partViews.find(partView => partView.key === key);
      if (!partView || disposed) return null;
      const id = partView.id;
      const { width, height } = cssSize();
      placeCamera(width / height, orbit.zoom);
      drawLinePasses(screenLineRadius());
      const w = idTarget.width;
      const h = idTarget.height;
      const pixels = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(idTarget, 0, 0, w, h, pixels);
      renderer.setRenderTarget(null);
      draw();
      const at = (x: number, y: number): number => pixels[(y * w + x) * 4] ?? 0;
      // The pixel of the part farthest from its outline along the row and the column.
      let best = { x: -1, y: -1, score: 0 };
      for (let y = 0; y < h; y += 2) {
        let x = 0;
        while (x < w) {
          if (at(x, y) !== id) {
            x++;
            continue;
          }
          const start = x;
          while (x < w && at(x, y) === id) x++;
          const mid = (start + x - 1) >> 1;
          let up = y;
          while (up < h - 1 && at(mid, up + 1) === id) up++;
          let down = y;
          while (down > 0 && at(mid, down - 1) === id) down--;
          const score = Math.min(x - start, Math.min(up - y, y - down) * 2 + 1);
          if (score > best.score) best = { x: mid, y, score };
        }
      }
      if (best.score < 4) return null;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + ((best.x + 0.5) / w) * rect.width, y: rect.top + (1 - (best.y + 0.5) / h) * rect.height };
    },
    onFrame(callback) {
      frameCallback = callback;
    },
    dispose,
  };
}
