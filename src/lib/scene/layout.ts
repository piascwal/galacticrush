// Répartition des emplacements sur la planète : des sites espacés, du plus
// visible (face au joueur au départ) au plus caché (à découvrir en tournant).
import * as THREE from 'three';
import type { PlanetDef } from '../data/types';

/** Exemplaires réellement dessinés pour chaque rang de bâtiment ; au-delà, seule la production monte. */
export const VISIBLE_CAPS: readonly number[] = [12, 9, 7, 5, 3];
const SITE_COUNT = 58;
const MAX_LATITUDE = 1.12;
/** Point de la planète tourné vers la caméra au départ. */
export const FRONT = new THREE.Vector3(0, 0.25, 1).normalize();
/** Ordre de pose : les types alternent pour que chaque région mélange les métiers. */
const MIX: readonly number[] = [4, 0, 1, 2, 0, 3, 1, 0, 2, 1, 0, 3];

export interface Site {
  readonly normal: THREE.Vector3;
  /** Rotation autour de la verticale locale. */
  readonly spin: number;
}

export function fibonacciPoints(count: number): THREE.Vector3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2;
    const r = Math.sqrt(1 - y * y);
    return new THREE.Vector3(Math.cos(i * golden) * r, y, Math.sin(i * golden) * r);
  });
}

/** Sites de chaque type de bâtiment du monde, dans l'ordre d'achat. */
export function planSites(def: PlanetDef): Record<string, Site[]> {
  const candidates = fibonacciPoints(SITE_COUNT)
    .filter((p) => Math.abs(Math.asin(p.y)) < MAX_LATITUDE)
    .sort((a, b) => b.dot(FRONT) - a.dot(FRONT));
  const plan: Record<string, Site[]> = Object.fromEntries(def.buildings.map((b) => [b.key, []]));
  let step = 0;
  for (const normal of candidates) {
    const rank = nextRank(def, plan, step);
    if (rank === null) break;
    step = rank.step;
    plan[def.buildings[rank.index]!.key]!.push({ normal, spin: normal.x * 40 + normal.z * 17 });
  }
  return plan;
}

function nextRank(def: PlanetDef, plan: Record<string, Site[]>, from: number): { index: number; step: number } | null {
  for (let step = from; step < from + MIX.length; step++) {
    const index = MIX[step % MIX.length]!;
    const building = def.buildings[index]!;
    const usesGround = building.placement === 'ground' || building.placement === 'rover';
    if (usesGround && plan[building.key]!.length < VISIBLE_CAPS[index]!) return { index, step: step + 1 };
  }
  return null;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Oriente +Y du modèle selon la verticale du lieu, puis le tourne sur lui-même. */
export function standOn(normal: THREE.Vector3, spin: number, target = new THREE.Quaternion()): THREE.Quaternion {
  target.setFromUnitVectors(UP, normal);
  return target.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
}
