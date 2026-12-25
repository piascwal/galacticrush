import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLANET_DEFS } from '../data/planets';
import { FRONT, planSites, standOn, VISIBLE_CAPS } from './layout';

describe('planSites', () => {
  it.each(PLANET_DEFS)('$name : assez de sites au sol, jamais deux bâtiments l’un sur l’autre', (def) => {
    const plan = planSites(def);
    def.buildings.forEach((b, rank) => {
      const onGround = b.placement === 'ground' || b.placement === 'rover';
      expect(plan[b.key]).toHaveLength(onGround ? VISIBLE_CAPS[rank]! : 0);
    });
    const all = Object.values(plan).flat();
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(a.normal.angleTo(b.normal)).toBeGreaterThan(0.33)));
  });

  it('le premier exemplaire de chaque bâtiment au sol est du côté visible au départ', () => {
    for (const def of PLANET_DEFS) {
      for (const sites of Object.values(planSites(def))) if (sites[0]) expect(sites[0].normal.dot(FRONT)).toBeGreaterThan(0.5);
    }
  });
});

describe('standOn', () => {
  it('dresse le bâtiment selon la verticale du lieu', () => {
    const normal = new THREE.Vector3(0.3, -0.5, 0.8).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(standOn(normal, 1.3));
    expect(up.distanceTo(normal)).toBeLessThan(1e-6);
  });
});
