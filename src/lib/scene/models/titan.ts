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
  PLASMA,
  polar,
  STEEL,
  WINDOW,
} from './kit';

const MESH = { color: '#c9b48a', rough: 0.7, metal: 0.2 } as const;

/** Éolienne à trois pales pour l'air dense de Titan. */
export function cryoTurbine(): BuildingModel {
  const body = new Kit()
    .tube(0.16, 0.2, 0.05, CONCRETE, { at: [0, 0.025, 0] })
    .tube(0.022, 0.05, 0.72, HULL, { at: [0, 0.4, 0] }, 12)
    .box(0.09, 0.09, 0.2, HULL, { at: [0, 0.78, 0.01] })
    .box(0.095, 0.02, 0.12, ORANGE, { at: [0, 0.79, 0] })
    .ball(0.016, LAMP_RED, { at: [0, 0.84, -0.05] }, 6)
    .box(0.16, 0.1, 0.12, PANEL, { at: [0.22, 0.05, 0.08] })
    .box(0.1, 0.03, 0.01, WINDOW, { at: [0.22, 0.06, 0.142] });
  const rotor = new Kit().ball(0.045, STEEL, {}, 10);
  rotor.around(3, (a) => {
    rotor.box(0.38, 0.07, 0.014, HULL, { at: [Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0], rot: [0.25, 0, a] });
    rotor.box(0.05, 0.074, 0.016, ORANGE, { at: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], rot: [0.25, 0, a] });
  });
  return { body: body.build(), parts: [{ geometry: rotor.build(), pivot: [0, 0.78, 0.13], axis: 'z', speed: 2.6 }], size: 0.22 };
}

/** Raffinerie : colonnes, cuves sphériques et torchère. */
export function methaneRefinery(): BuildingModel {
  const body = new Kit().box(0.92, 0.05, 0.7, CONCRETE, { at: [0, 0.025, 0] });
  const columns = [
    [-0.3, -0.18, 0.6, 0.06],
    [-0.14, -0.2, 0.46, 0.05],
    [0, -0.18, 0.54, 0.045],
  ] as const;
  for (const [x, z, h, r] of columns) {
    body.tube(r, r, h, STEEL, { at: [x, 0.05 + h / 2, z] }).dome(r, HULL, { at: [x, 0.05 + h, z] }, 12);
    for (let y = 0.16; y < h; y += 0.13) body.ring(r + 0.012, 0.007, LAMP_WARM, { at: [x, y, z], rot: [Math.PI / 2, 0, 0] });
  }
  for (const [x, z] of [
    [-0.28, 0.16],
    [-0.02, 0.18],
  ] as const) {
    body.ball(0.12, HULL, { at: [x, 0.2, z] }, 18).ring(0.121, 0.008, ORANGE, { at: [x, 0.2, z], rot: [Math.PI / 2, 0, 0] });
    body.around(4, (a) =>
      body.beam([x + Math.cos(a) * 0.1, 0.05, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.09, 0.17, z + Math.sin(a) * 0.09], 0.009, STEEL),
    );
  }
  body
    .pipe(
      [
        [-0.3, 0.4, -0.12],
        [-0.29, 0.38, 0.02],
        [-0.28, 0.3, 0.12],
      ],
      0.016,
      COPPER,
    )
    .pipe(
      [
        [0, 0.3, -0.13],
        [0.12, 0.26, -0.02],
        [0.26, 0.12, 0.02],
      ],
      0.016,
      COPPER,
    )
    .box(0.24, 0.18, 0.24, HULL, { at: [0.3, 0.14, 0.12] })
    .box(0.18, 0.05, 0.245, WINDOW, { at: [0.3, 0.17, 0.12] })
    .beam([0.36, 0.05, -0.22], [0.36, 0.72, -0.22], 0.016, STEEL)
    .tube(0.05, 0.02, 0.13, LAMP_WARM, { at: [0.36, 0.79, -0.22] }, 8)
    .tube(0, 0.045, 0.12, { color: '#ff7a2a', rough: 1, metal: 0, glow: 6 }, { at: [0.36, 0.9, -0.22] }, 8);
  return { body: body.build(), size: 0.25 };
}

/** Filet atmosphérique : dirigeable traînant ses voiles collectrices. */
export function atmosphericNet(): BuildingModel {
  const body = new Kit()
    .ball(0.2, HULL, { at: [0, 0.28, 0], scale: [2, 1, 1] }, 22)
    .ring(0.196, 0.014, ORANGE, { at: [0, 0.28, 0], rot: [0, Math.PI / 2, 0] })
    .box(0.24, 0.07, 0.1, PANEL, { at: [0, 0.05, 0] })
    .box(0.2, 0.025, 0.105, WINDOW, { at: [0, 0.06, 0] })
    .ball(0.018, LAMP_RED, { at: [0.4, 0.28, 0] }, 6);
  for (const [y, z] of [
    [0.14, 0],
    [-0.14, 0],
    [0, 0.14],
    [0, -0.14],
  ] as const) {
    body.box(0.13, z ? 0.012 : 0.14, z ? 0.14 : 0.012, ORANGE, { at: [-0.36, 0.28 + y, z] });
  }
  for (const x of [-0.1, 0.1]) body.beam([x, 0.09, 0], [x, 0.12, 0], 0.01, STEEL);
  for (let i = -3; i <= 3; i++) {
    body.beam([i * 0.07, 0.02, 0], [i * 0.1 - 0.05, -0.34, 0], 0.004, MESH, 4);
    if (i < 3) body.beam([-0.26, -0.02 - (i + 3) * 0.055, 0], [0.24, -0.02 - (i + 3) * 0.055, 0], 0.004, MESH, 4);
  }
  body.ball(0.025, LAMP_COLD, { at: [-0.35, -0.35, 0] }, 6).ball(0.025, LAMP_COLD, { at: [0.25, -0.35, 0] }, 6);
  return { body: body.build(), size: 0.19 };
}

/** Portail stellaire : anneau de plasma en orbite. */
export function starGate(): BuildingModel {
  const body = new Kit()
    .ring(0.44, 0.045, DARK)
    .ring(0.405, 0.012, PLASMA)
    .ring(0.44, 0.02, FOIL, { at: [0, 0, 0.045] });
  body.around(9, (a) => {
    const at: [number, number, number] = [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0];
    body
      .box(0.13, 0.1, 0.13, HULL, { at, rot: [0, 0, a] })
      .box(0.04, 0.04, 0.14, LAMP_COLD, { at: [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0], rot: [0, 0, a] });
  });
  const vortex = new Kit();
  vortex.around(5, (a, i) => vortex.ring(0.34 - i * 0.06, 0.01, PLASMA, { rot: [0.1 * i, 0.12, a] }, Math.PI * 1.3));
  return { body: body.build(), parts: [{ geometry: vortex.build(), pivot: [0, 0, 0], axis: 'z', speed: 1.8 }], size: 0.3 };
}

/** Cité de Titan : plateforme sur pilotis au-dessus des lacs de méthane. */
export function titanCity(): BuildingModel {
  const body = new Kit()
    .tube(0.5, 0.42, 0.07, HULL, { at: [0, 0.2, 0] }, 8)
    .tube(0.505, 0.505, 0.02, LAMP_WARM, { at: [0, 0.2, 0] }, 8)
    .tube(0.54, 0.54, 0.015, { color: '#2a1608', rough: 0.05, metal: 0.5 }, { at: [0, 0.01, 0] }, 28);
  body.around(6, (a) => body.beam(polar(a, 0.44, 0), polar(a, 0.34, 0.19), 0.028, DARK));
  const towers = [
    [0, 0, 0.62, 0.1],
    [0.2, 0.06, 0.4, 0.075],
    [-0.18, 0.12, 0.46, 0.07],
    [0.05, -0.22, 0.36, 0.075],
    [-0.2, -0.13, 0.28, 0.08],
    [0.06, 0.26, 0.24, 0.07],
    [0.29, -0.14, 0.2, 0.065],
  ] as const;
  for (const [x, z, h, r] of towers) {
    body.lathe(
      [
        [r, 0],
        [r * 0.8, h * 0.5],
        [r * 0.62, h * 0.9],
        [0, h],
      ],
      HULL,
      { at: [x, 0.23, z] },
      10,
    );
    for (let k = 0.12; k < 0.9; k += 0.14)
      body.tube(r * (1.015 - k * 0.4), r * (1.03 - k * 0.4), 0.022, WINDOW, { at: [x, 0.23 + h * k, z] }, 10);
  }
  body
    .ball(0.022, LAMP_RED, { at: [0, 0.87, 0] }, 6)
    .tube(0.12, 0.12, 0.02, PANEL, { at: [-0.4, 0.26, 0] })
    .ring(0.09, 0.01, LAMP_COLD, { at: [-0.4, 0.275, 0], rot: [Math.PI / 2, 0, 0] });
  return { body: body.build(), size: 0.36 };
}
