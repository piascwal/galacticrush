// Trajectoires autour de la planète : vraies orbites inclinées, qui passent
// devant puis derrière le globe.
import * as THREE from 'three';

export interface Orbit {
  readonly radius: number;
  readonly u: THREE.Vector3;
  readonly v: THREE.Vector3;
  readonly phase: number;
  /** Radians par seconde. */
  readonly speed: number;
}

export function createOrbit(radius: number, inclination: number, node: number, phase: number, speed: number): Orbit {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(inclination, node, 0, 'YXZ'));
  return {
    radius,
    u: new THREE.Vector3(1, 0, 0).applyQuaternion(turn),
    v: new THREE.Vector3(0, 0, -1).applyQuaternion(turn),
    phase,
    speed,
  };
}

/** Orbites réparties pour le k-ième engin d'un type. */
export function orbitFor(rank: number, k: number, low: boolean): Orbit {
  const radius = low ? 1.1 + (k % 3) * 0.015 : 1.17 + ((k + rank) % 4) * 0.035;
  const speed = (low ? 0.09 : 0.24) * (k % 2 ? 1 : 0.8);
  return createOrbit(radius, 0.3 + ((k * 0.61 + rank * 0.37) % 1) * 0.9, k * 2.4 + rank * 1.1, k * 1.7 + 0.6, speed);
}

const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const BASIS = new THREE.Matrix4();

/** Place un engin sur son orbite : +Y vers le ciel, +X dans le sens de marche. */
export function placeOnOrbit(orbit: Orbit, time: number, scale: number, target: THREE.Matrix4): THREE.Matrix4 {
  const angle = orbit.phase + orbit.speed * time;
  Y.copy(orbit.u).multiplyScalar(Math.cos(angle)).addScaledVector(orbit.v, Math.sin(angle)).normalize();
  X.copy(orbit.u).multiplyScalar(-Math.sin(angle)).addScaledVector(orbit.v, Math.cos(angle)).normalize();
  Z.crossVectors(X, Y);
  BASIS.makeBasis(X, Y, Z);
  target.copy(BASIS).scale(new THREE.Vector3(scale, scale, scale));
  return target.setPosition(Y.x * orbit.radius, Y.y * orbit.radius, Y.z * orbit.radius);
}

export function orbitLine(orbit: Orbit, color: string): THREE.LineLoop {
  const points = Array.from({ length: 128 }, (_, i) => {
    const angle = (i / 128) * Math.PI * 2;
    return new THREE.Vector3()
      .addScaledVector(orbit.u, Math.cos(angle) * orbit.radius)
      .addScaledVector(orbit.v, Math.sin(angle) * orbit.radius);
  });
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false });
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), material);
}
