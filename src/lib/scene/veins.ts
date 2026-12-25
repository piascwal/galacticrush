// Filons : des cristaux percent le sol n'importe où sur la planète. Il faut
// tourner le globe pour les trouver, puis les briser en quelques taps.
import * as THREE from 'three';
import { crystals } from './models/vehicles';
import { standOn } from './layout';
import { createHullMaterial } from './materials';

export const VEIN_COLOR = new THREE.Color('#c79bff');
const HITS = 5;
const MAX_VEINS = 2;
const LIFE_S = 45;
const SIZE = 0.17;
/** Tolérance de tap autour du filon, en radians vus du centre. */
const HIT_ANGLE = 0.2;
const COMPASS_RADIUS = 1.1;

interface Vein {
  readonly normal: THREE.Vector3;
  readonly group: THREE.Group;
  readonly beacon: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  readonly pointer: THREE.Mesh;
  hits: number;
  age: number;
  jolt: number;
}

export type VeinHit = 'none' | 'cracked' | 'broken';

export class Veins extends THREE.Group {
  /** Flèches dans le repère de la scène (elles ne tournent pas avec la planète). */
  readonly compass = new THREE.Group();
  readonly #geometry = crystals();
  readonly #material = createHullMaterial();
  readonly #veins: Vein[] = [];
  #wait = 12;

  constructor() {
    super();
    this.#material.color.copy(VEIN_COLOR);
  }

  reset(): void {
    [...this.#veins].forEach((vein) => this.#remove(vein));
    this.#wait = 8;
  }

  /** Le tap touche-t-il un filon ? */
  strike(normal: THREE.Vector3): { hit: VeinHit; at: THREE.Vector3 | null } {
    const vein = this.#veins.find((v) => v.normal.angleTo(normal) < HIT_ANGLE);
    if (!vein) return { hit: 'none', at: null };
    vein.hits--;
    vein.jolt = 1;
    if (vein.hits > 0) return { hit: 'cracked', at: vein.normal };
    this.#remove(vein);
    return { hit: 'broken', at: vein.normal };
  }

  spawn(avoid: readonly THREE.Vector3[]): void {
    let best = new THREE.Vector3(0, 0, 1);
    let clearance = -1;
    for (let i = 0; i < 24; i++) {
      const candidate = new THREE.Vector3().randomDirection();
      candidate.y *= 0.7;
      candidate.normalize();
      const nearest = Math.min(Infinity, ...avoid.map((p) => p.angleTo(candidate)), ...this.#veins.map((v) => v.normal.angleTo(candidate)));
      if (nearest > clearance) [best, clearance] = [candidate, nearest];
      if (clearance > 0.24) break;
    }
    this.#add(best);
  }

  #add(normal: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.copy(normal).multiplyScalar(0.995);
    standOn(normal, Math.random() * 6, group.quaternion);
    const cluster = new THREE.Mesh(this.#geometry, this.#material);
    cluster.castShadow = true;
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 2.6, 16, 1, true).translate(0, 1.3, 0), createBeaconMaterial());
    beacon.renderOrder = 6;
    group.add(cluster, beacon);
    group.scale.setScalar(0.001);
    this.add(group);
    const pointer = createPointer();
    this.compass.add(pointer);
    this.#veins.push({ normal, group, beacon, pointer, hits: HITS, age: 0, jolt: 0 });
  }

  #remove(vein: Vein): void {
    this.#veins.splice(this.#veins.indexOf(vein), 1);
    this.remove(vein.group);
    this.compass.remove(vein.pointer);
    vein.beacon.geometry.dispose();
    vein.beacon.material.dispose();
  }

  update(delta: number, time: number, interval: number, avoid: () => readonly THREE.Vector3[]): void {
    this.#wait -= delta;
    if (this.#wait <= 0) {
      this.#wait = interval * (0.75 + Math.random() * 0.5);
      if (this.#veins.length < MAX_VEINS) this.spawn(avoid());
    }
    for (const vein of [...this.#veins]) {
      vein.age += delta;
      vein.jolt *= Math.exp(-10 * delta);
      if (vein.age > LIFE_S) this.#remove(vein);
      else this.#animate(vein, time);
    }
  }

  #animate(vein: Vein, time: number): void {
    const grow = Math.min(1, vein.age / 0.8, (LIFE_S - vein.age) / 0.8);
    const damage = 0.72 + 0.28 * (vein.hits / HITS);
    vein.group.scale.setScalar(Math.max(0.001, SIZE * grow * damage * (1 + vein.jolt * 0.35)));
    vein.beacon.material.uniforms.uPulse!.value = 0.55 + 0.45 * Math.sin(time * 3 + vein.normal.x * 9);
    const seen = vein.group.getWorldPosition(new THREE.Vector3());
    const hidden = seen.z < 0.12;
    vein.pointer.visible = hidden;
    if (!hidden) return;
    const angle = Math.atan2(seen.y, seen.x);
    const reach = COMPASS_RADIUS + Math.sin(time * 5) * 0.018;
    vein.pointer.position.set(Math.cos(angle) * reach, Math.sin(angle) * reach, 0.15);
    vein.pointer.rotation.z = angle;
  }
}

function createPointer(): THREE.Mesh {
  const shape = new THREE.Shape([
    new THREE.Vector2(0.045, 0),
    new THREE.Vector2(-0.025, 0.05),
    new THREE.Vector2(-0.008, 0),
    new THREE.Vector2(-0.025, -0.05),
  ]);
  const material = new THREE.MeshBasicMaterial({ color: VEIN_COLOR.clone().multiplyScalar(1.6), transparent: true, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.renderOrder = 8;
  return mesh;
}

function createBeaconMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: VEIN_COLOR }, uPulse: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform vec3 uColor; uniform float uPulse; varying vec2 vUv; void main() { gl_FragColor = vec4(uColor * pow(1.0 - vUv.y, 2.2) * uPulse * 0.45, 1.0); }',
  });
}
