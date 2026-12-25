// Vaisseaux et objets qui ne s'achètent pas : fusée, navette, extracteur, station, cristaux.
import type * as THREE from 'three';
import { COPPER, DARK, FOIL, HULL, Kit, LAMP_RED, LAMP_WARM, ORANGE, PANEL, PLASMA, polar, SOLAR, STEEL, WINDOW } from './kit';

/** Fusée de colonisation, haute d'une unité, moteurs à l'origine. */
export function rocket(): THREE.BufferGeometry {
  const kit = new Kit()
    .lathe(
      [
        [0.075, 0.1],
        [0.1, 0.13],
        [0.1, 0.66],
        [0.092, 0.76],
        [0.06, 0.9],
        [0.02, 0.985],
        [0, 1],
      ],
      HULL,
      {},
      28,
    )
    .tube(0.1015, 0.1015, 0.03, DARK, { at: [0, 0.42, 0] }, 28)
    .tube(0.1015, 0.1015, 0.012, ORANGE, { at: [0, 0.455, 0] }, 28)
    .tube(0.1012, 0.1012, 0.05, DARK, { at: [0, 0.16, 0] }, 28);
  for (const y of [0.6, 0.65, 0.7]) kit.box(0.05, 0.014, 0.02, WINDOW, { at: [0, y, 0.094] });
  kit.around(4, (a) => {
    kit.box(0.09, 0.2, 0.012, ORANGE, { at: polar(a, 0.125, 0.2), rot: [0, -a, 0.12] });
    kit.box(0.05, 0.07, 0.014, PANEL, { at: polar(a, 0.115, 0.76), rot: [0, -a, 0] });
    kit.beam(polar(a + 0.78, 0.08, 0.14), polar(a + 0.78, 0.17, 0), 0.008, STEEL);
  });
  kit.around(5, (a) => kit.tube(0.018, 0.034, 0.08, COPPER, { at: polar(a, 0.05, 0.07) }, 10));
  return kit.build();
}

/** Navette de fret trapue, avant vers +X. */
export function shuttle(): THREE.BufferGeometry {
  const kit = new Kit()
    .box(0.6, 0.2, 0.3, HULL)
    .box(0.2, 0.14, 0.26, PANEL, { at: [0.36, -0.01, 0] })
    .box(0.02, 0.06, 0.2, WINDOW, { at: [0.465, 0.02, 0] })
    .box(0.4, 0.05, 0.31, ORANGE, { at: [-0.04, 0.03, 0] });
  for (const z of [-0.24, 0.24]) {
    kit.tube(0.075, 0.075, 0.42, PANEL, { at: [-0.12, -0.02, z], rot: [0, 0, Math.PI / 2] }, 12);
    kit.tube(0.06, 0.05, 0.05, PLASMA, { at: [-0.36, -0.02, z], rot: [0, 0, Math.PI / 2] }, 12);
  }
  return kit.ball(0.02, LAMP_RED, { at: [0, 0.12, 0] }, 6).build();
}

/** Extracteur : le vaisseau du joueur, dont le canon (vers -Y) répond à chaque tap. */
export function extractor(): THREE.BufferGeometry {
  const kit = new Kit()
    .tube(0.3, 0.36, 0.12, HULL, {}, 8)
    .tube(0.24, 0.3, 0.08, PANEL, { at: [0, 0.1, 0] }, 8)
    .dome(0.15, WINDOW, { at: [0, 0.13, 0] }, 12)
    .tube(0.363, 0.363, 0.02, LAMP_WARM, { at: [0, -0.05, 0] }, 8)
    .tube(0.1, 0.14, 0.14, DARK, { at: [0, -0.12, 0] })
    .tube(0.05, 0.03, 0.22, STEEL, { at: [0, -0.28, 0] })
    .ball(0.04, PLASMA, { at: [0, -0.4, 0] }, 10);
  kit.around(4, (a) => {
    const angle = a + Math.PI / 4;
    kit.beam(polar(angle, 0.3, 0), polar(angle, 0.52, 0.02), 0.03, STEEL);
    kit.tube(0.09, 0.09, 0.2, HULL, { at: polar(angle, 0.58, 0.02) }, 12);
    kit.tube(0.06, 0.075, 0.03, PLASMA, { at: polar(angle, 0.58, -0.09) }, 12);
    kit.beam(polar(angle, 0.1, -0.16), polar(angle, 0.16, -0.36), 0.012, FOIL);
  });
  return kit.build();
}

/** Station orbitale, offerte quand un monde devient à moitié autonome. */
export function station(): THREE.BufferGeometry {
  const kit = new Kit()
    .tube(0.09, 0.09, 0.62, HULL, { rot: [0, 0, Math.PI / 2] })
    .ring(0.34, 0.045, HULL, { rot: [0, Math.PI / 2, 0] })
    .ring(0.375, 0.012, WINDOW, { rot: [0, Math.PI / 2, 0] })
    .ball(0.1, PANEL, { at: [0.34, 0, 0] })
    .tube(0.05, 0.07, 0.08, DARK, { at: [-0.35, 0, 0], rot: [0, 0, Math.PI / 2] })
    .ball(0.02, LAMP_RED, { at: [0.45, 0, 0] }, 6);
  kit.around(4, (a) => kit.beam([0, 0, 0], [0, Math.cos(a) * 0.32, Math.sin(a) * 0.32], 0.02, STEEL));
  for (const side of [-1, 1]) {
    kit.beam([-0.2, side * 0.05, 0], [-0.2, side * 0.62, 0], 0.014, STEEL);
    for (const y of [0.24, 0.48]) kit.box(0.012, 0.2, 0.44, SOLAR, { at: [-0.2, side * y, 0], rot: [0, 0.3, 0] });
  }
  return kit.build();
}

/** Filon : grappe de cristaux jaillissant du sol. */
export function crystals(): THREE.BufferGeometry {
  const kit = new Kit();
  const facet = { color: '#ffffff', rough: 0.15, metal: 0.1, glow: 1.6 };
  const shards = [
    [0, 0, 0.7, 0.13, 0, 0],
    [0.18, 0.05, 0.45, 0.09, 0.1, -0.45],
    [-0.16, 0.1, 0.5, 0.1, 0.3, 0.4],
    [0.03, -0.18, 0.4, 0.08, -0.5, -0.1],
    [-0.06, 0.2, 0.34, 0.07, 0.6, 0.1],
    [0.16, -0.14, 0.28, 0.06, -0.4, -0.5],
  ] as const;
  for (const [x, z, h, r, tiltX, tiltZ] of shards) {
    kit.lathe(
      [
        [r * 0.7, 0],
        [r, h * 0.55],
        [0, h],
      ],
      facet,
      { at: [x, 0, z], rot: [tiltX, x * 5, tiltZ] },
      6,
    );
  }
  return kit.build();
}
