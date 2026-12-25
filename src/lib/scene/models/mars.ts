import type { BuildingModel } from './types';
import {
  CONCRETE,
  COPPER,
  DARK,
  FOIL,
  HULL,
  Kit,
  LAMP_COLD,
  LAMP_RED,
  LAMP_WARM,
  ORANGE,
  PANEL,
  PLANT,
  polar,
  SOLAR,
  STEEL,
  WINDOW,
} from './kit';

const GROW: typeof WINDOW = { color: '#e58cff', rough: 0.4, metal: 0, glow: 2.2 };

/** Serre : trois tunnels vitrés remplis de cultures sous lampes horticoles. */
export function greenhouse(): BuildingModel {
  const body = new Kit().box(0.9, 0.04, 0.78, CONCRETE, { at: [0, 0.02, 0] }).box(0.12, 0.2, 0.7, HULL, { at: [-0.45, 0.12, 0] });
  body.box(0.02, 0.05, 0.5, WINDOW, { at: [-0.515, 0.14, 0] });
  const glass = new Kit();
  for (const z of [-0.25, 0, 0.25]) {
    glass.add(tunnel(0.115, 0.76), HULL, { at: [0.02, 0.05, z] });
    for (let i = 0; i < 7; i++)
      body.ball(0.045, PLANT, { at: [-0.3 + i * 0.105, 0.075, z + (i % 2 ? 0.03 : -0.03)], scale: [1, 0.9, 1] }, 7);
    body.box(0.7, 0.008, 0.02, GROW, { at: [0.02, 0.15, z] });
    for (const x of [-0.35, -0.1, 0.15, 0.4]) body.ring(0.117, 0.007, STEEL, { at: [x, 0.05, z], rot: [0, Math.PI / 2, 0] }, Math.PI);
  }
  body.tube(0.06, 0.06, 0.26, FOIL, { at: [-0.45, 0.28, 0.22] }).dome(0.06, HULL, { at: [-0.45, 0.41, 0.22] }, 10);
  return { body: body.build(), glass: glass.build(), glassColor: '#c8ffd8', size: 0.2 };
}

function tunnel(r: number, length: number) {
  const kit = new Kit().tube(r, r, length, HULL, { rot: [0, 0, Math.PI / 2] }, 18);
  return kit.build();
}

/** Derrick : tour treillis, trépan rotatif et cuves d'eau. */
export function deepDrill(): BuildingModel {
  const body = new Kit().tube(0.36, 0.4, 0.05, CONCRETE, { at: [0, 0.025, 0] }, 20);
  const levels = [0.05, 0.27, 0.46, 0.62, 0.76];
  const width = (y: number) => 0.24 - y * 0.22;
  body.around(4, (a) => {
    const corner = a + Math.PI / 4;
    const next = corner + Math.PI / 2;
    levels.slice(1).forEach((y, i) => {
      const low = levels[i]!;
      body.beam(polar(corner, width(low) * 1.3, low), polar(corner, width(y) * 1.3, y), 0.013, ORANGE);
      body.beam(polar(corner, width(low) * 1.3, low), polar(next, width(y) * 1.3, y), 0.007, STEEL);
      body.beam(polar(corner, width(y) * 1.3, y), polar(next, width(y) * 1.3, y), 0.009, ORANGE);
    });
  });
  body
    .box(0.16, 0.05, 0.16, HULL, { at: [0, 0.79, 0] })
    .ball(0.02, LAMP_RED, { at: [0, 0.84, 0] }, 6)
    .box(0.24, 0.14, 0.18, HULL, { at: [-0.3, 0.12, -0.25] })
    .box(0.2, 0.05, 0.01, WINDOW, { at: [-0.3, 0.13, -0.155] });
  for (const x of [0.24, 0.4]) body.tube(0.075, 0.075, 0.2, STEEL, { at: [x, 0.13, 0.26] }).dome(0.075, HULL, { at: [x, 0.23, 0.26] }, 12);
  body.pipe(
    [
      [0.05, 0.08, 0.05],
      [0.15, 0.12, 0.18],
      [0.24, 0.1, 0.26],
    ],
    0.016,
    COPPER,
  );
  const bit = new Kit().tube(0.022, 0.022, 0.6, STEEL, { at: [0, 0.3, 0] }).tube(0.06, 0.01, 0.12, DARK, { at: [0, 0.02, 0] }, 6);
  bit.box(0.13, 0.05, 0.06, ORANGE, { at: [0, 0.5, 0] });
  return { body: body.build(), parts: [{ geometry: bit.build(), pivot: [0, 0.06, 0], axis: 'y', speed: 5, pump: 0.05 }], size: 0.22 };
}

/** Convertisseur : quatre tours de refroidissement qui épaississent l'air. */
export function atmosphereConverter(): BuildingModel {
  const body = new Kit().box(0.9, 0.05, 0.9, CONCRETE, { at: [0, 0.025, 0], rot: [0, 0.78, 0], scale: [0.8, 1, 0.8] });
  const tower = [
    [0.17, 0],
    [0.13, 0.18],
    [0.11, 0.34],
    [0.135, 0.5],
    [0.12, 0.5],
    [0.1, 0.34],
  ] as const;
  body.around(4, (a) => {
    body.lathe(tower, HULL, { at: polar(a, 0.26, 0.04) });
    body.ring(0.13, 0.01, LAMP_COLD, { at: polar(a, 0.26, 0.535), rot: [Math.PI / 2, 0, 0] });
    body.ring(0.152, 0.012, ORANGE, { at: polar(a, 0.26, 0.12), rot: [Math.PI / 2, 0, 0] });
    body.pipe([polar(a, 0.14, 0.1), polar(a + 0.2, 0.08, 0.22), [0, 0.3, 0]], 0.024, COPPER);
  });
  body.tube(0.09, 0.11, 0.34, DARK, { at: [0, 0.2, 0] }).tube(0.092, 0.092, 0.05, LAMP_WARM, { at: [0, 0.28, 0] });
  return { body: body.build(), plume: { at: [0, 0.5, 0], color: '#dfeaf2', height: 1.5, width: 0.5 }, size: 0.24 };
}

/** Rover d'exploration à six roues, mât caméra et bras. */
export function marsRover(): BuildingModel {
  const body = new Kit()
    .box(0.52, 0.12, 0.3, HULL, { at: [0, 0.27, 0] })
    .box(0.44, 0.02, 0.4, SOLAR, { at: [-0.04, 0.345, 0] })
    .box(0.12, 0.1, 0.16, FOIL, { at: [-0.3, 0.3, 0] })
    .tube(0.014, 0.014, 0.28, STEEL, { at: [0.2, 0.46, 0.08] }, 6)
    .box(0.09, 0.07, 0.12, HULL, { at: [0.21, 0.62, 0.08] })
    .box(0.01, 0.03, 0.08, LAMP_COLD, { at: [0.258, 0.62, 0.08] })
    .beam([0.26, 0.25, -0.08], [0.46, 0.36, -0.08], 0.016, STEEL)
    .beam([0.46, 0.36, -0.08], [0.54, 0.14, -0.08], 0.014, STEEL)
    .box(0.06, 0.06, 0.06, ORANGE, { at: [0.54, 0.12, -0.08] })
    .lathe(
      [
        [0.01, 0],
        [0.08, 0.03],
        [0.1, 0.06],
      ],
      HULL,
      { at: [-0.15, 0.4, -0.08], rot: [0.5, 0, 0.3] },
    )
    .box(0.02, 0.03, 0.2, LAMP_WARM, { at: [0.265, 0.27, 0] });
  for (const z of [-0.23, 0.23]) {
    body.beam([-0.26, 0.12, z], [0, 0.24, z * 0.75], 0.014, DARK).beam([0, 0.24, z * 0.75], [0.26, 0.12, z], 0.014, DARK);
    for (const x of [-0.27, 0, 0.27]) {
      body.tube(0.1, 0.1, 0.08, DARK, { at: [x, 0.1, z], rot: [Math.PI / 2, 0, 0] }, 14);
      body.tube(0.05, 0.05, 0.085, STEEL, { at: [x, 0.1, z], rot: [Math.PI / 2, 0, 0] }, 10);
    }
  }
  return { body: body.build(), size: 0.15 };
}

/** Cité-dôme : grande bulle avec gratte-ciel et parcs. */
export function domeCity(): BuildingModel {
  const body = new Kit()
    .tube(0.52, 0.56, 0.08, HULL, { at: [0, 0.04, 0] }, 32)
    .ring(0.53, 0.014, LAMP_WARM, { at: [0, 0.085, 0], rot: [Math.PI / 2, 0, 0] })
    .tube(0.48, 0.48, 0.02, PLANT, { at: [0, 0.085, 0] }, 28);
  const towers = [
    [0, 0, 0.42, 0.07],
    [0.14, 0.08, 0.3, 0.06],
    [-0.13, 0.1, 0.33, 0.055],
    [0.06, -0.16, 0.26, 0.06],
    [-0.12, -0.12, 0.22, 0.065],
    [0.26, -0.06, 0.17, 0.05],
    [-0.28, 0, 0.16, 0.05],
    [0.02, 0.27, 0.15, 0.055],
  ] as const;
  for (const [x, z, h, w] of towers) {
    body.box(w, h, w, HULL, { at: [x, 0.09 + h / 2, z], rot: [0, x * 9, 0] });
    for (let y = 0.05; y < h - 0.02; y += 0.05) body.box(w * 1.04, 0.018, w * 1.04, WINDOW, { at: [x, 0.09 + y, z], rot: [0, x * 9, 0] });
  }
  body.around(9, (a) => body.ball(0.03, PLANT, { at: polar(a, 0.38, 0.11) }, 6));
  body.around(4, (a) => body.box(0.16, 0.1, 0.13, PANEL, { at: polar(a + 0.4, 0.6, 0.05), rot: [0, -a - 0.4, 0] }));
  body.around(6, (a) => body.ring(0.5, 0.007, STEEL, { at: [0, 0.08, 0], rot: [0, a / 2, 0] }, Math.PI));
  return { body: body.build(), glass: new Kit().dome(0.5, HULL, { at: [0, 0.08, 0] }, 32).build(), size: 0.36 };
}
