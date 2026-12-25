import type { BuildingModel } from './types';
import { COPPER, DARK, FOIL, HULL, Kit, LAMP_COLD, LAMP_RED, LAMP_WARM, ORANGE, PANEL, PLASMA, polar, SOLAR, STEEL, WINDOW } from './kit';

const SNOW = { color: '#eef5fa', rough: 0.8, metal: 0 } as const;

/** Capteur : entonnoir suspendu au-dessus d'un geyser actif. */
export function geyserCollector(): BuildingModel {
  const body = new Kit().lathe(
    [
      [0.3, 0],
      [0.18, 0.08],
      [0.08, 0.12],
      [0.05, 0.08],
      [0.03, 0],
    ],
    SNOW,
  );
  body.around(4, (a) => {
    body.beam(polar(a + 0.78, 0.44, 0), polar(a + 0.78, 0.26, 0.5), 0.018, HULL);
    body.tube(0.05, 0.06, 0.03, DARK, { at: polar(a + 0.78, 0.44, 0.015) }, 8);
  });
  body
    .lathe(
      [
        [0.1, 0.62],
        [0.11, 0.56],
        [0.27, 0.46],
        [0.28, 0.44],
        [0.25, 0.45],
        [0.09, 0.54],
      ],
      STEEL,
    )
    .ring(0.27, 0.014, LAMP_COLD, { at: [0, 0.455, 0], rot: [Math.PI / 2, 0, 0] })
    .tube(0.09, 0.09, 0.14, HULL, { at: [0, 0.67, 0] })
    .tube(0.075, 0.075, 0.24, PANEL, { at: [0.44, 0.14, 0.02] })
    .pipe(
      [
        [0.08, 0.7, 0],
        [0.3, 0.6, 0.02],
        [0.44, 0.3, 0.02],
      ],
      0.02,
      COPPER,
    )
    .ball(0.018, LAMP_RED, { at: [0, 0.76, 0] }, 6);
  return { body: body.build(), plume: { at: [0, 0.1, 0], color: '#eaf6ff', height: 2.6, width: 0.4 }, size: 0.21 };
}

/** Foreuse des rayures de tigre : double tête sur portique. */
export function tigerDrill(): BuildingModel {
  const body = new Kit().box(0.86, 0.02, 0.07, LAMP_COLD, { at: [0, 0.012, 0] });
  for (const x of [-0.36, 0.36]) {
    for (const z of [-0.2, 0.2]) {
      body.beam([x, 0.05, z], [x * 0.92, 0.5, z * 0.4], 0.02, ORANGE).box(0.16, 0.08, 0.1, DARK, { at: [x, 0.05, z] });
    }
  }
  body
    .box(0.84, 0.08, 0.18, HULL, { at: [0, 0.52, 0] })
    .box(0.3, 0.12, 0.22, PANEL, { at: [0, 0.61, 0] })
    .box(0.24, 0.04, 0.225, WINDOW, { at: [0, 0.62, 0] })
    .box(0.2, 0.012, 0.34, SOLAR, { at: [0.3, 0.6, 0], rot: [0, 0, 0.15] })
    .box(0.2, 0.012, 0.34, SOLAR, { at: [-0.3, 0.6, 0], rot: [0, 0, -0.15] })
    .ball(0.02, LAMP_RED, { at: [0, 0.69, 0] }, 6);
  const drill = () => {
    const kit = new Kit().tube(0.03, 0.03, 0.4, STEEL, { at: [0, 0.26, 0] }).tube(0.09, 0.005, 0.18, DARK, { at: [0, 0.02, 0] }, 7);
    return kit
      .around(3, (a, i) => kit.ring(0.075 - i * 0.02, 0.012, STEEL, { at: [0, 0.07 - i * 0.045, 0], rot: [Math.PI / 2, 0.15, 0] }))
      .build();
  };
  return {
    body: body.build(),
    parts: [
      { geometry: drill(), pivot: [-0.2, 0.04, 0], axis: 'y', speed: 6, pump: 0.05 },
      { geometry: drill(), pivot: [0.2, 0.04, 0], axis: 'y', speed: -6, pump: -0.05 },
    ],
    size: 0.22,
  };
}

/** Nanosonde : petit satellite d'analyse à longues antennes. */
export function nanoProbe(): BuildingModel {
  const body = new Kit()
    .tube(0.16, 0.16, 0.2, FOIL, {}, 8)
    .tube(0.17, 0.17, 0.03, HULL, { at: [0, 0.1, 0] }, 8)
    .lathe(
      [
        [0.02, 0],
        [0.13, 0.03],
        [0.23, 0.1],
        [0.24, 0.1],
        [0.13, 0.05],
      ],
      HULL,
      { at: [0, 0.13, 0] },
    )
    .tube(0.012, 0.012, 0.14, STEEL, { at: [0, 0.22, 0] }, 5)
    .ball(0.03, LAMP_COLD, { at: [0, 0.3, 0] }, 8)
    .tube(0.05, 0.08, 0.1, DARK, { at: [0, -0.15, 0] });
  body.around(3, (a) => {
    body.beam(polar(a, 0.15, 0), polar(a, 0.3, 0), 0.01, STEEL);
    body.box(0.3, 0.01, 0.16, SOLAR, { at: polar(a, 0.44, 0), rot: [0.3, -a, 0] });
    body.beam(polar(a + 1, 0.14, -0.05), polar(a + 1, 0.5, -0.22), 0.005, STEEL);
  });
  return { body: body.build(), size: 0.13 };
}

/** Satellite collecteur du réseau orbital : grandes ailes et filet capteur. */
export function orbitalCollector(): BuildingModel {
  const body = new Kit()
    .box(0.26, 0.22, 0.22, FOIL)
    .box(0.27, 0.05, 0.23, HULL, { at: [0, 0.1, 0] })
    .tube(0.1, 0.1, 0.16, HULL, { at: [0, 0, 0.18], rot: [Math.PI / 2, 0, 0] })
    .lathe(
      [
        [0.02, 0],
        [0.16, 0.04],
        [0.27, 0.14],
        [0.28, 0.14],
        [0.16, 0.06],
      ],
      STEEL,
      { at: [0, -0.12, 0], rot: [Math.PI, 0, 0] },
    )
    .ball(0.03, PLASMA, { at: [0, -0.3, 0] }, 8);
  body.around(3, (a) => body.beam(polar(a, 0.2, -0.2), [0, -0.3, 0], 0.006, STEEL));
  for (const side of [-1, 1]) {
    body.beam([side * 0.13, 0, 0], [side * 0.24, 0, 0], 0.014, STEEL);
    for (const step of [0.38, 0.66]) {
      body.box(0.26, 0.012, 0.3, SOLAR, { at: [side * step, 0, 0], rot: [0.35, 0, 0] });
      body.box(0.27, 0.008, 0.012, STEEL, { at: [side * step, 0.006, 0], rot: [0.35, 0, 0] });
    }
    body.ball(0.018, side > 0 ? LAMP_RED : LAMP_COLD, { at: [side * 0.8, 0, 0] }, 6);
  }
  return { body: body.build(), size: 0.17 };
}

/** Village des geysers : igloos lumineux et tour-relais. */
export function geyserVillage(): BuildingModel {
  const body = new Kit().tube(0.54, 0.58, 0.03, SNOW, { at: [0, 0.015, 0] }, 26);
  const igloo = (x: number, z: number, r: number) => {
    body.dome(r, HULL, { at: [x, 0.03, z] }, 18);
    body.tube(r * 0.93, r * 0.99, 0.025, WINDOW, { at: [x, 0.03 + r * 0.32, z] }, 18);
    body.ball(r * 0.22, LAMP_WARM, { at: [x, 0.03 + r * 0.92, z] }, 8);
  };
  igloo(0, 0, 0.23);
  body.around(6, (a, i) => {
    const [x, , z] = polar(a, 0.4);
    igloo(x, z, i % 2 ? 0.1 : 0.13);
    body.tube(0.03, 0.03, 0.2, PANEL, { at: polar(a, 0.27, 0.055), rot: [0, -a, Math.PI / 2] }, 8);
  });
  body.beam([0, 0.2, 0], [0, 0.72, 0], 0.014, STEEL).ball(0.02, LAMP_RED, { at: [0, 0.73, 0] }, 6);
  body
    .ring(0.07, 0.008, STEEL, { at: [0, 0.56, 0], rot: [Math.PI / 2, 0, 0] })
    .ring(0.05, 0.008, LAMP_COLD, { at: [0, 0.64, 0], rot: [Math.PI / 2, 0, 0] });
  body.around(3, (a) => body.box(0.16, 0.01, 0.1, SOLAR, { at: polar(a + 0.5, 0.52, 0.1), rot: [0.45, -a - 0.5, 0.2] }));
  return { body: body.build(), plume: { at: [0.28, 0.05, 0.28], color: '#eaf6ff', height: 1.6, width: 0.22 }, size: 0.33 };
}
