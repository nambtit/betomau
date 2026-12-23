// The model kit: shared shapes and helpers for 3D models authored in code, so every model has the same
// rounded, toy-like style and the same eye. A model is a tree of meshes; each mesh belongs to one
// colorable part, or is ink (nostrils, whiskers) that is never colored and lets taps through.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** A point or a set of radii or angles: x, y, z. */
export type Vec = [number, number, number];

/** One mesh of a model and what it is for coloring. */
interface MeshPart {
  mesh: THREE.Mesh;
  /** The colorable part the mesh belongs to, or null for ink. */
  part: string | null;
  /** Ink color of a non-colorable mesh. */
  ink: 'black' | 'white' | null;
  /** Ink meshes of one group draw no line between each other. */
  inkGroup: string;
  /** Color of the part while it is not colored, or null for white. */
  base: string | null;
  /** A small detail (an eye shine): colorable, drawn without an outline, not counted as an area. */
  detail: boolean;
}

/** A built model: its scene tree and its meshes in the order they were added. */
export interface Model {
  root: THREE.Group;
  meshParts: MeshPart[];
}

/** A model as authored: its id (see catalog.ts), the names of its parts and how to build it. */
export interface ModelDef {
  id: string;
  /** Names of the parts, Vietnamese then English, by part key. */
  partNames: Readonly<Record<string, readonly [string, string]>>;
  /** Yaw of the starting view in radians (0 looks at the model's front, +z). */
  startYaw: number;
  build(): Model;
}

/** Placement and coloring options of one mesh. */
interface AddOptions {
  pos?: Vec;
  rot?: Vec;
  parent?: THREE.Object3D;
  ink?: 'black' | 'white';
  inkGroup?: string;
  base?: string;
  detail?: boolean;
}

/** Collects the meshes of one model. */
export class ModelBuilder {
  readonly root = new THREE.Group();
  readonly meshParts: MeshPart[] = [];

  /** Adds a mesh of `geometry` to the part `part` (null for ink) and returns it. */
  add(geometry: THREE.BufferGeometry, part: string | null, options: AddOptions = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry);
    if (options.pos) mesh.position.set(...options.pos);
    if (options.rot) mesh.rotation.set(...options.rot);
    (options.parent ?? this.root).add(mesh);
    this.meshParts.push({
      mesh,
      part,
      ink: options.ink ?? null,
      inkGroup: options.inkGroup ?? '',
      base: options.base ?? null,
      detail: options.detail ?? false,
    });
    return mesh;
  }

  /**
   * An eye on a head centered at its parent's origin: a white eyeball, a dark pupil (base color #222) on
   * the side facing away from the head center, and a small white shine on the pupil, each its own
   * colorable part. The shine is a detail: no outline, not counted in the area budget.
   */
  eye(parent: THREE.Object3D, pos: Vec, radii: Vec, eyePart: string, pupilPart: string, shinePart: string): void {
    const ball: Vec = [radii[0] * 1.25, radii[1] * 1.2, radii[2] * 1.25];
    this.add(ellipsoid(...ball, 28, 20), eyePart, { parent, pos });
    const out = new THREE.Vector3(...pos).normalize();
    const reach = Math.min(...ball);
    const pupilRadius = Math.min(...radii) * 0.72;
    const pupil = new THREE.Vector3(...pos).addScaledVector(out, reach - pupilRadius * 0.5);
    this.add(ellipsoid(pupilRadius, pupilRadius * 1.12, pupilRadius, 24, 16), pupilPart,
      { parent, pos: [pupil.x, pupil.y, pupil.z], base: '#222222' });
    const shine = pupil.clone().addScaledVector(out, pupilRadius * 0.78).add(new THREE.Vector3(0, pupilRadius * 0.38, 0));
    const shineRadius = pupilRadius * 0.32;
    this.add(ellipsoid(shineRadius, shineRadius, shineRadius, 16, 12), shinePart,
      { parent, pos: [shine.x, shine.y, shine.z], detail: true });
  }

  /**
   * A thin patch (spot, belly, stripe) lying on an ellipsoid with center `center` and radii `radii`, at the
   * surface point in direction `dir`: a flat ellipsoid of half sizes `size` sunk into the surface so only
   * a thin cap shows, turned to follow the surface.
   */
  patch(part: string, center: Vec, radii: Vec, dir: Vec, size: [number, number], options: AddOptions = {}): void {
    const thickness = 0.2;
    const { pos, quaternion } = onEllipsoid(center, radii, dir, thickness - 0.06);
    const mesh = this.add(ellipsoid(size[0], size[1], thickness), part, { ...options, pos });
    mesh.quaternion.copy(quaternion);
  }

  done(): Model {
    return { root: this.root, meshParts: this.meshParts };
  }
}

/** An ellipsoid centered at the origin with radii rx, ry, rz. */
export function ellipsoid(rx: number, ry: number, rz: number, widthSegments = 40, heightSegments = 28): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, widthSegments, heightSegments).scale(rx, ry, rz);
}

/** A cylinder along y from 0 to `height` with rounded rims of radius `bevel`. */
export function roundCylinder(radius: number, height: number, bevel: number, segments = 32): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  const arc = (cx: number, cy: number, from: number, to: number): void => {
    for (let i = 0; i <= 5; i++) {
      const angle = from + (to - from) * (i / 5);
      profile.push(new THREE.Vector2(cx + Math.cos(angle) * bevel, cy + Math.sin(angle) * bevel));
    }
  };
  arc(radius - bevel, bevel, -Math.PI / 2, 0);
  arc(radius - bevel, height - bevel, 0, Math.PI / 2);
  profile.push(new THREE.Vector2(0, height));
  return new THREE.LatheGeometry(profile, segments);
}

/** A cone along y from 0 to `height` that bulges a little and closes smoothly at a rounded tip. */
export function roundCone(radius: number, height: number, segments = 28): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    profile.push(new THREE.Vector2(radius * Math.sqrt(1 - t * t) * (1 - 0.35 * t), height * t));
  }
  return new THREE.LatheGeometry(profile, segments);
}

/** A pot along y from 0 to `height`: `bottom` radius at the base widening to `top`, with a rolled rim. */
export function pot(bottom: number, top: number, height: number, segments = 32): THREE.BufferGeometry {
  const rim = height * 0.14;
  const profile: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(bottom - 0.02, 0), new THREE.Vector2(bottom, 0.02)];
  profile.push(new THREE.Vector2(top, height - rim));
  for (let i = 0; i <= 6; i++) {
    const angle = -Math.PI / 2 + (Math.PI * i) / 6;
    profile.push(new THREE.Vector2(top + rim * 0.35 + Math.cos(angle) * rim * 0.5, height - rim * 0.5 + Math.sin(angle) * rim * 0.5));
  }
  profile.push(new THREE.Vector2(0, height));
  return new THREE.LatheGeometry(profile, segments);
}

/** A tube along a smooth curve through `points`, closed with round caps. */
export function tube(points: Vec[], radius: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const body = new THREE.TubeGeometry(curve, 40, radius, 16, false);
  const first = points[0] ?? [0, 0, 0];
  const last = points[points.length - 1] ?? first;
  const capA = new THREE.SphereGeometry(radius, 16, 12).translate(...first);
  const capB = new THREE.SphereGeometry(radius, 16, 12).translate(...last);
  return merge([body, capA, capB]);
}

/** A box centered at the origin with edges rounded to `radius`. */
export function roundBox(width: number, height: number, depth: number, radius: number, segments = 5): THREE.BufferGeometry {
  return new RoundedBoxGeometry(width, height, depth, segments, radius);
}

/** A shape in the xy plane extruded along z by `depth`, with rounded edges, centered on z = 0. */
export function extrude(shape: THREE.Shape, depth: number, bevel: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24,
  });
  return geometry.translate(0, 0, -depth / 2);
}

/** A rounded rectangle path centered at (cx, cy) with corner radius `radius`, counter-clockwise. */
function roundRect(path: THREE.Path, cx: number, cy: number, width: number, height: number, radius: number, clockwise = false): void {
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const x1 = cx + width / 2;
  const y1 = cy + height / 2;
  if (clockwise) {
    path.moveTo(x0 + radius, y0);
    path.absarc(x0 + radius, y0 + radius, radius, -Math.PI / 2, -Math.PI, true);
    path.lineTo(x0, y1 - radius);
    path.absarc(x0 + radius, y1 - radius, radius, Math.PI, Math.PI / 2, true);
    path.lineTo(x1 - radius, y1);
    path.absarc(x1 - radius, y1 - radius, radius, Math.PI / 2, 0, true);
    path.lineTo(x1, y0 + radius);
    path.absarc(x1 - radius, y0 + radius, radius, 0, -Math.PI / 2, true);
    path.lineTo(x0 + radius, y0);
    return;
  }
  path.moveTo(x0 + radius, y0);
  path.lineTo(x1 - radius, y0);
  path.absarc(x1 - radius, y0 + radius, radius, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - radius);
  path.absarc(x1 - radius, y1 - radius, radius, 0, Math.PI / 2, false);
  path.lineTo(x0 + radius, y1);
  path.absarc(x0 + radius, y1 - radius, radius, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + radius);
  path.absarc(x0 + radius, y0 + radius, radius, Math.PI, Math.PI * 1.5, false);
}

/** A flat rounded frame (a window frame) in the xy plane, `border` wide around a `width` x `height`
 * opening, extruded by `depth` and centered on z = 0. */
export function frame(width: number, height: number, border: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  roundRect(shape, 0, 0, width + 2 * border, height + 2 * border, border * 0.9);
  const hole = new THREE.Path();
  roundRect(hole, 0, 0, width, height, border * 0.5, true);
  shape.holes.push(hole);
  return extrude(shape, depth, Math.min(0.02, border * 0.3));
}

/** One geometry of several (all indexed or all not); the first when they cannot be merged. */
export function merge(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geometries);
  const [first] = geometries;
  if (merged) return merged;
  if (!first) throw new Error('nothing to merge');
  return first;
}

/**
 * The point of an ellipsoid surface in direction `dir` from its center, moved `sink` inward along the
 * surface normal, and the rotation that turns +z to that normal.
 */
function onEllipsoid(center: Vec, radii: Vec, dir: Vec, sink: number): { pos: Vec; quaternion: THREE.Quaternion } {
  const [a, b, c] = radii;
  const direction = new THREE.Vector3(...dir).normalize();
  const t = 1 / Math.sqrt((direction.x / a) ** 2 + (direction.y / b) ** 2 + (direction.z / c) ** 2);
  const point = direction.clone().multiplyScalar(t);
  const normal = new THREE.Vector3(point.x / (a * a), point.y / (b * b), point.z / (c * c)).normalize();
  const position = point.add(new THREE.Vector3(...center)).addScaledVector(normal, -sink);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  return { pos: [position.x, position.y, position.z], quaternion };
}
