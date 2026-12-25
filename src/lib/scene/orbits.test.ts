import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { orbitFor, placeOnOrbit } from './orbits';

describe('orbites', () => {
  it('restent à altitude constante, au-dessus du sol, et passent devant puis derrière la planète', () => {
    for (let rank = 0; rank < 5; rank++) {
      for (let k = 0; k < 9; k++) {
        const orbit = orbitFor(rank, k, k % 2 === 0);
        const period = (Math.PI * 2) / orbit.speed;
        const depths: number[] = [];
        for (let i = 0; i < 40; i++) {
          const position = new THREE.Vector3().setFromMatrixPosition(placeOnOrbit(orbit, (i / 40) * period, 1, new THREE.Matrix4()));
          expect(position.length()).toBeCloseTo(orbit.radius);
          expect(position.length()).toBeGreaterThan(1.05);
          depths.push(position.z);
        }
        expect(Math.max(...depths)).toBeGreaterThan(0.4);
        expect(Math.min(...depths)).toBeLessThan(-0.4);
      }
    }
  });
});
