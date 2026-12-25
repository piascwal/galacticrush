import type { BuildingModel } from './types';
import { COPPER, DARK, FOIL, HULL, Kit, LAMP_COLD, LAMP_RED, LAMP_WARM, ORANGE, PANEL, PLASMA, polar, STEEL, WINDOW } from './kit';

const WATER = { color: '#0c4f6e', rough: 0.05, metal: 0.4, glow: 0.35 } as const;
const ICE = { color: '#dff1f8', rough: 0.25, metal: 0 } as const;

function iceRim(kit: Kit, r: number, count: number): Kit {
  return kit.around(count, (a, i) =>
    kit.box(0.1, 0.05 + (i % 3) * 0.03, 0.07, ICE, { at: polar(a, r, 0.03), rot: [i * 0.7, -a, 0.4 - (i % 4) * 0.2] }),
  );
}

/** Foreuse thermique : sonde incandescente qui descend dans la glace. */
export function cryoDrill(): BuildingModel {
  const body = iceRim(new Kit(), 0.2, 9).tube(0.15, 0.15, 0.02, WATER, { at: [0, 0.01, 0] });
  body.around(3, (a) => {
    body.beam(polar(a, 0.42, 0), polar(a, 0.12, 0.6), 0.02, HULL);
    body.tube(0.06, 0.08, 0.04, DARK, { at: polar(a, 0.42, 0.02) }, 10);
    body.beam(polar(a, 0.3, 0.24), polar(a + (Math.PI * 2) / 3, 0.3, 0.24), 0.01, STEEL);
  });
  body
    .tube(0.14, 0.14, 0.1, HULL, { at: [0, 0.62, 0] })
    .tube(0.143, 0.143, 0.025, LAMP_COLD, { at: [0, 0.63, 0] })
    .dome(0.13, ORANGE, { at: [0, 0.67, 0] }, 14)
    .ball(0.018, LAMP_RED, { at: [0, 0.82, 0] }, 6)
    .box(0.2, 0.13, 0.15, PANEL, { at: [0.38, 0.07, 0.3], rot: [0, 0.6, 0] })
    .pipe(
      [
        [0.32, 0.12, 0.24],
        [0.22, 0.4, 0.14],
        [0.08, 0.6, 0.04],
      ],
      0.013,
      DARK,
    );
  const probe = new Kit().tube(0.05, 0.05, 0.34, HULL, { at: [0, 0.2, 0] }).tube(0.052, 0, 0.12, LAMP_WARM, { at: [0, -0.02, 0] });
  probe.tube(0.012, 0.012, 0.3, STEEL, { at: [0, 0.48, 0] }, 6);
  return { body: body.build(), parts: [{ geometry: probe.build(), pivot: [0, 0.06, 0], axis: 'y', speed: 1.4, pump: 0.09 }], size: 0.21 };
}

/** Puits de lancement : un sous-marin attend au bord de l'océan ouvert. */
export function submarineBay(): BuildingModel {
  const body = iceRim(new Kit(), 0.44, 16).tube(0.38, 0.38, 0.02, WATER, { at: [0, 0.012, 0] }, 26);
  for (const x of [-0.24, 0.24]) {
    body.beam([x, 0, 0.42], [x, 0.42, 0.34], 0.018, HULL).beam([x, 0.42, 0.34], [x, 0.42, -0.34], 0.018, HULL);
    body.beam([x, 0, -0.42], [x, 0.42, -0.34], 0.018, HULL).tube(0.007, 0.007, 0.2, DARK, { at: [x, 0.32, 0] }, 4);
  }
  body.box(0.52, 0.05, 0.12, ORANGE, { at: [0, 0.44, 0.3] }).box(0.12, 0.06, 0.1, WINDOW, { at: [0, 0.4, 0.3] });
  const sub = new Kit()
    .tube(0.09, 0.09, 0.36, FOIL, { rot: [0, 0, Math.PI / 2] })
    .ball(0.09, HULL, { at: [0.18, 0, 0] })
    .ball(0.06, LAMP_COLD, { at: [0.23, 0.01, 0] }, 10)
    .tube(0.02, 0.09, 0.14, DARK, { at: [-0.25, 0, 0], rot: [0, 0, Math.PI / 2] })
    .box(0.12, 0.09, 0.05, HULL, { at: [0.02, 0.11, 0] })
    .box(0.09, 0.012, 0.26, DARK, { at: [-0.24, 0, 0] })
    .box(0.09, 0.2, 0.012, DARK, { at: [-0.24, 0, 0] });
  return {
    body: body.build(),
    parts: [{ geometry: sub.build(), pivot: [0, 0.15, 0], axis: 'y', speed: 0.4, swing: 0.35, pump: 0.05 }],
    size: 0.22,
  };
}

/** Station géothermique : échangeurs et cheminées de vapeur. */
export function hydrothermalStation(): BuildingModel {
  const body = new Kit().box(0.8, 0.06, 0.56, PANEL, { at: [0, 0.03, 0] });
  for (const x of [-0.24, 0, 0.24]) {
    body.tube(0.085, 0.1, 0.34, HULL, { at: [x, 0.22, -0.08] }).tube(0.06, 0.085, 0.07, DARK, { at: [x, 0.42, -0.08] });
    body.ring(0.092, 0.01, LAMP_WARM, { at: [x, 0.3, -0.08], rot: [Math.PI / 2, 0, 0] });
    body.pipe(
      [
        [x, 0.12, 0.02],
        [x, 0.16, 0.16],
        [x + 0.08, 0.08, 0.22],
      ],
      0.024,
      COPPER,
    );
  }
  body
    .tube(0.07, 0.07, 0.62, STEEL, { at: [0, 0.12, 0.24], rot: [0, 0, Math.PI / 2] })
    .box(0.18, 0.18, 0.2, HULL, { at: [0.4, 0.13, 0.1] })
    .box(0.01, 0.06, 0.14, WINDOW, { at: [0.495, 0.15, 0.1] });
  iceRim(body, 0.5, 10);
  return { body: body.build(), plume: { at: [0, 0.46, -0.08], color: '#e8f6fb', height: 1.2, width: 0.42 }, size: 0.23 };
}

/** Balise sismique : mât et anneaux d'écholocation. */
export function seismicBeacon(): BuildingModel {
  const body = new Kit().tube(0.2, 0.26, 0.08, HULL, { at: [0, 0.04, 0] }, 6);
  body.around(6, (a) => {
    body.beam(polar(a, 0.2, 0.05), polar(a, 0.46, 0.02), 0.016, STEEL);
    body.tube(0.045, 0.055, 0.08, ORANGE, { at: polar(a, 0.47, 0.04) }, 8);
    body.ball(0.018, LAMP_COLD, { at: polar(a, 0.47, 0.095) }, 6);
  });
  body.tube(0.02, 0.045, 0.6, STEEL, { at: [0, 0.38, 0] }, 8).ball(0.05, PLASMA, { at: [0, 0.72, 0] }, 12);
  const rings = new Kit();
  [0.17, 0.13, 0.09].forEach((r, i) =>
    rings.ring(r, 0.012, i % 2 ? LAMP_COLD : HULL, { at: [0, i * 0.12, 0], rot: [Math.PI / 2, 0.12, 0] }),
  );
  return { body: body.build(), parts: [{ geometry: rings.build(), pivot: [0, 0.36, 0], axis: 'y', speed: 1.6, pump: 0.05 }], size: 0.22 };
}

/** Cité sous-glaciaire : tour plongeante, dômes bleutés cernés de glace. */
export function undericeCity(): BuildingModel {
  const body = iceRim(new Kit(), 0.55, 20).tube(0.5, 0.5, 0.02, WATER, { at: [0, 0.012, 0] }, 30);
  body
    .lathe(
      [
        [0.2, 0],
        [0.2, 0.06],
        [0.12, 0.12],
        [0.1, 0.34],
        [0.17, 0.42],
        [0.17, 0.48],
        [0.06, 0.56],
        [0, 0.58],
      ],
      HULL,
    )
    .tube(0.172, 0.172, 0.03, WINDOW, { at: [0, 0.45, 0] })
    .tube(0.106, 0.11, 0.03, WINDOW, { at: [0, 0.26, 0] })
    .tube(0.007, 0.007, 0.18, STEEL, { at: [0, 0.66, 0] }, 5)
    .ball(0.018, LAMP_RED, { at: [0, 0.76, 0] }, 6);
  const glass = new Kit();
  body.around(5, (a) => {
    glass.dome(0.12, HULL, { at: polar(a, 0.35, 0.04) }, 18);
    body.tube(0.12, 0.13, 0.05, HULL, { at: polar(a, 0.35, 0.02) }, 18);
    body.tube(0.035, 0.05, 0.08, WINDOW, { at: polar(a, 0.35, 0.08) }, 8);
    body.ring(0.122, 0.009, LAMP_COLD, { at: polar(a, 0.35, 0.048), rot: [Math.PI / 2, 0, 0] });
    body.tube(0.028, 0.028, 0.14, PANEL, { at: polar(a, 0.19, 0.05), rot: [0, -a, Math.PI / 2] }, 8);
  });
  return { body: body.build(), glass: glass.build(), size: 0.34 };
}
