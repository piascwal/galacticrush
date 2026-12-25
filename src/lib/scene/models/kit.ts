// Boîte à outils de modélisation : chaque bâtiment est assemblé à partir de
// volumes simples puis fusionné en une seule géométrie. Couleur, rugosité,
// métal et lumière sont portés par les sommets : un modèle = un seul matériau.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Finish {
  readonly color: string;
  readonly rough: number;
  readonly metal: number;
  /** Intensité lumineuse propre (0 = éteint). */
  readonly glow?: number;
}

export const HULL: Finish = { color: '#b4b7ba', rough: 0.55, metal: 0.1 };
export const PANEL: Finish = { color: '#8f969e', rough: 0.5, metal: 0.45 };
export const DARK: Finish = { color: '#2b2f36', rough: 0.6, metal: 0.5 };
export const STEEL: Finish = { color: '#a7adb5', rough: 0.28, metal: 0.95 };
export const COPPER: Finish = { color: '#b87a4b', rough: 0.35, metal: 0.9 };
export const FOIL: Finish = { color: '#d8a545', rough: 0.3, metal: 0.95 };
export const ORANGE: Finish = { color: '#d8672a', rough: 0.55, metal: 0.1 };
export const SOLAR: Finish = { color: '#1a2c5c', rough: 0.18, metal: 0.7 };
export const CONCRETE: Finish = { color: '#77756f', rough: 0.95, metal: 0 };
export const PLANT: Finish = { color: '#3f8a3a', rough: 0.9, metal: 0 };
export const WINDOW: Finish = { color: '#ffc983', rough: 0.4, metal: 0, glow: 2.4 };
export const LAMP_WARM: Finish = { color: '#ffb35c', rough: 0.4, metal: 0, glow: 5 };
export const LAMP_COLD: Finish = { color: '#9fdcff', rough: 0.4, metal: 0, glow: 5 };
export const LAMP_RED: Finish = { color: '#ff4a32', rough: 0.4, metal: 0, glow: 5 };
export const PLASMA: Finish = { color: '#6fb8ff', rough: 0.4, metal: 0, glow: 7 };

type Vec3 = readonly [number, number, number];

export interface Pose {
  readonly at?: Vec3;
  readonly rot?: Vec3;
  readonly scale?: Vec3 | number;
}

const ROUND = 16;

export class Kit {
  readonly #parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, finish: Finish, pose: Pose = {}): this {
    const geometry = source.index ? source.toNonIndexed() : source;
    const { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = pose;
    const s: Vec3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...s),
    );
    geometry.applyMatrix4(matrix);
    geometry.deleteAttribute('uv');
    const count = geometry.getAttribute('position').count;
    const color = new THREE.Color(finish.color);
    const colors = new Float32Array(count * 3);
    const surface = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      color.toArray(colors, i * 3);
      surface.set([finish.rough, finish.metal, finish.glow ?? 0], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSurface', new THREE.BufferAttribute(surface, 3));
    this.#parts.push(geometry);
    return this;
  }

  box(w: number, h: number, d: number, finish: Finish, pose?: Pose): this {
    return this.add(new THREE.BoxGeometry(w, h, d), finish, pose);
  }

  /** Cylindre ou tronc de cône, centré sur sa hauteur. */
  tube(top: number, bottom: number, h: number, finish: Finish, pose?: Pose, sides = ROUND): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), finish, pose);
  }

  ball(r: number, finish: Finish, pose?: Pose, detail = 14): this {
    return this.add(new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7)), finish, pose);
  }

  /** Demi-sphère posée sur sa base. */
  dome(r: number, finish: Finish, pose?: Pose, detail = 18): this {
    return this.add(new THREE.SphereGeometry(r, detail, 8, 0, Math.PI * 2, 0, Math.PI / 2), finish, pose);
  }

  ring(r: number, thickness: number, finish: Finish, pose?: Pose, arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(r, thickness, 6, 28, arc), finish, pose);
  }

  /** Profil [rayon, hauteur] tourné autour de l'axe vertical. */
  lathe(profile: readonly (readonly [number, number])[], finish: Finish, pose?: Pose, sides = 20): this {
    const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
    return this.add(new THREE.LatheGeometry(points, sides), finish, pose);
  }

  /** Poutre tendue entre deux points. */
  beam(from: Vec3, to: Vec3, r: number, finish: Finish, sides = 5): this {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const geometry = new THREE.CylinderGeometry(r, r, a.distanceTo(b), sides);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    geometry.applyQuaternion(turn);
    return this.add(geometry, finish, { at: a.add(b).multiplyScalar(0.5).toArray() });
  }

  /** Tuyau courbe passant par les points donnés. */
  pipe(points: readonly Vec3[], r: number, finish: Finish): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, points.length * 5, r, 6), finish);
  }

  /** Répète un assemblage en cercle : `place` reçoit l'angle et l'indice. */
  around(count: number, place: (angle: number, index: number) => void): this {
    for (let i = 0; i < count; i++) place((i / count) * Math.PI * 2, i);
    return this;
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.#parts);
    this.#parts.forEach((part) => part.dispose());
    return merged;
  }
}

/** Point au sol sur un cercle, pour `around`. */
export function polar(angle: number, r: number, y = 0): Vec3 {
  return [Math.cos(angle) * r, y, Math.sin(angle) * r];
}
