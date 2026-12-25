// Tous les exemplaires d'un même type de bâtiment : un seul appel de dessin
// par pièce, quelle que soit la taille de la colonie.
import * as THREE from 'three';
import type { BuildingDef } from '../data/types';
import { milestoneMult } from '../state/economy';
import type { BuildingModel, MovingPart } from './models';
import { standOn, type Site } from './layout';
import { orbitFor, placeOnOrbit, type Orbit } from './orbits';

const LANDING_S = 1.5;
const LANDING_HEIGHT = 0.6;
const STAGGER_S = 0.14;
const ROVER_LOOP_RADIUS = 0.13;
const ROVER_SPEED = 0.35;
const GROWTH_PER_MILESTONE = 0.06;

export interface FleetEvents {
  /** Pendant la descente : position locale et hauteur restante. */
  descending(at: THREE.Vector3, normal: THREE.Vector3): void;
  touchdown(at: THREE.Vector3, normal: THREE.Vector3): void;
}

interface Unit {
  readonly site: Site | null;
  readonly orbit: Orbit | null;
  /** Secondes depuis le début de l'arrivée ; négatif = en attente. */
  age: number;
  landed: boolean;
}

interface Layer {
  readonly mesh: THREE.InstancedMesh;
  readonly part: MovingPart | null;
}

const LOCAL = new THREE.Matrix4();
const PART = new THREE.Matrix4();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) } as const;

export class BuildingFleet extends THREE.Group {
  readonly units: Unit[] = [];
  readonly #layers: Layer[] = [];
  readonly #matrices: THREE.Matrix4[] = [];
  #scale: number;

  constructor(
    readonly def: BuildingDef,
    readonly model: BuildingModel,
    readonly rank: number,
    readonly sites: readonly Site[],
    readonly capacity: number,
    materials: { hull: THREE.Material; glass: THREE.Material },
  ) {
    super();
    this.#scale = model.size;
    this.#addLayer(model.body, materials.hull, null);
    for (const part of model.parts ?? []) this.#addLayer(part.geometry, materials.hull, part);
    if (model.glass) this.#addLayer(model.glass, materials.glass, null);
  }

  #addLayer(geometry: THREE.BufferGeometry, material: THREE.Material, part: MovingPart | null): void {
    const mesh = new THREE.InstancedMesh(geometry, material, this.capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = !material.transparent;
    if (material.transparent) mesh.renderOrder = 3;
    this.#layers.push({ mesh, part });
    this.add(mesh);
  }

  /** Aligne le nombre d'exemplaires visibles sur la partie. `animate` = les nouveaux arrivent du ciel. */
  sync(owned: number, animate: boolean): THREE.Vector3 | null {
    this.#scale = this.model.size * (1 + Math.log2(milestoneMult(owned)) * GROWTH_PER_MILESTONE);
    const target = Math.min(owned, this.capacity);
    this.units.length = Math.min(this.units.length, target);
    let added = 0;
    let firstNew: THREE.Vector3 | null = null;
    while (this.units.length < target) {
      const k = this.units.length;
      const site = this.sites[k] ?? null;
      const orbit = site ? null : orbitFor(this.rank, k, this.def.placement === 'air');
      this.units.push({ site, orbit, age: animate ? -added * STAGGER_S : LANDING_S, landed: !animate });
      firstNew ??= site?.normal ?? null;
      added++;
    }
    while (this.#matrices.length < target) this.#matrices.push(new THREE.Matrix4());
    for (const { mesh } of this.#layers) mesh.count = target;
    return firstNew;
  }

  update(delta: number, time: number, events: FleetEvents): void {
    if (this.units.length === 0) return;
    this.units.forEach((unit, i) => {
      if (!unit.landed) this.#advance(unit, delta, events);
      this.#place(unit, time, this.#matrices[i]!);
    });
    for (const layer of this.#layers) this.#writeLayer(layer, time);
  }

  #advance(unit: Unit, delta: number, events: FleetEvents): void {
    unit.age += delta;
    if (unit.age < 0) return;
    if (unit.site) {
      const at = unit.site.normal.clone().multiplyScalar(1 + this.#lift(unit));
      if (unit.age < LANDING_S) events.descending(at, unit.site.normal);
      else events.touchdown(at, unit.site.normal);
    }
    if (unit.age >= LANDING_S) unit.landed = true;
  }

  #lift(unit: Unit): number {
    const left = 1 - Math.min(1, Math.max(0, unit.age / LANDING_S));
    return LANDING_HEIGHT * left * left * left;
  }

  #place(unit: Unit, time: number, target: THREE.Matrix4): void {
    if (unit.age < 0) {
      target.copy(HIDDEN);
      return;
    }
    const arrival = Math.min(1, unit.age / LANDING_S);
    const scale = this.#scale * (unit.landed ? 1 : Math.min(1, 0.3 + arrival * 1.4));
    if (unit.orbit) {
      placeOnOrbit(unit.orbit, time, scale, target);
      return;
    }
    const site = unit.site!;
    const normal = this.def.placement === 'rover' && unit.landed ? this.#drive(site, time) : site.normal;
    const heading = this.def.placement === 'rover' ? this.#heading(site, time) : site.spin;
    const sink = Math.pow(this.#scale * 0.45, 2) * 0.4;
    target.compose(
      normal.clone().multiplyScalar(1 - sink + this.#lift(unit)),
      standOn(normal, heading),
      new THREE.Vector3(scale, scale, scale),
    );
  }

  /** Les rovers tournent autour de leur site au lieu de rester garés. */
  #drive(site: Site, time: number): THREE.Vector3 {
    const angle = site.spin + time * ROVER_SPEED;
    const offset = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(ROVER_LOOP_RADIUS);
    return offset.applyQuaternion(standOn(site.normal, 0)).add(site.normal).normalize();
  }

  #heading(site: Site, time: number): number {
    return -(site.spin + time * ROVER_SPEED) - Math.PI / 2;
  }

  #writeLayer({ mesh, part }: Layer, time: number): void {
    for (let i = 0; i < this.units.length; i++) {
      const base = this.#matrices[i]!;
      mesh.setMatrixAt(i, part ? LOCAL.multiplyMatrices(base, partMatrix(part, time + i * 1.7)) : base);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  override dispose(): void {
    for (const { mesh } of this.#layers) mesh.dispose();
  }
}

function partMatrix(part: MovingPart, time: number): THREE.Matrix4 {
  const angle = part.swing ? Math.sin(time * part.speed) * part.swing : time * part.speed;
  PART.makeRotationAxis(AXES[part.axis], angle);
  const [x, y, z] = part.pivot;
  return PART.setPosition(x, y + (part.pump ? Math.sin(time * 1.9) * part.pump : 0), z);
}
