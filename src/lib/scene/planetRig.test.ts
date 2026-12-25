import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PlanetRig } from './planetRig';

function screenDirection(rig: PlanetRig, normal: THREE.Vector3): THREE.Vector3 {
  rig.planet.updateMatrixWorld(true);
  return normal.clone().applyQuaternion(rig.planet.quaternion);
}

describe('PlanetRig', () => {
  it('snap place le site face caméra, à l’élévation demandée', () => {
    const rig = new PlanetRig(new THREE.Object3D());
    for (const normal of [new THREE.Vector3(0.4, 0.2, -0.8), new THREE.Vector3(-0.9, -0.3, 0.1)]) {
      normal.normalize();
      rig.snap(normal, 0.4);
      const seen = screenDirection(rig, normal);
      expect(seen.x).toBeCloseTo(0);
      expect(Math.asin(seen.y)).toBeCloseTo(0.4);
      expect(seen.z).toBeGreaterThan(0);
    }
  });

  it('focus tourne par le chemin le plus court puis recule', () => {
    const rig = new PlanetRig(new THREE.Object3D());
    rig.idle = false;
    rig.yaw = 20;
    rig.focus(new THREE.Vector3(1, 0, 0), 1.5, 2);
    for (let i = 0; i < 60; i++) rig.update(1 / 30);
    expect(Math.abs(rig.yaw - 20)).toBeLessThanOrEqual(Math.PI);
    expect(screenDirection(rig, new THREE.Vector3(1, 0, 0)).z).toBeGreaterThan(0.7);
    for (let i = 0; i < 120; i++) rig.update(1 / 30);
    expect(rig.closeUp).toBeCloseTo(1, 1);
  });

  it('un geste du joueur interrompt la mise au point sans laisser la planète zoomée', () => {
    const rig = new PlanetRig(new THREE.Object3D());
    rig.focus(new THREE.Vector3(1, 0, 0), 1.7, 3);
    for (let i = 0; i < 30; i++) rig.update(1 / 30);
    expect(rig.closeUp).toBeGreaterThan(1.4);
    rig.turn(0.1, 0);
    for (let i = 0; i < 90; i++) rig.update(1 / 30);
    expect(rig.closeUp).toBeCloseTo(1, 1);
    expect(rig.zoom).toBe(1);
  });

  it('garde l’élan du doigt puis freine', () => {
    const rig = new PlanetRig(new THREE.Object3D());
    rig.idle = false;
    rig.fling(3, 0);
    rig.update(0.1);
    const early = rig.yaw;
    expect(early).toBeGreaterThan(0.2);
    for (let i = 0; i < 100; i++) rig.update(0.1);
    const late = rig.yaw;
    rig.update(0.1);
    expect(rig.yaw).toBeCloseTo(late, 5);
  });
});
