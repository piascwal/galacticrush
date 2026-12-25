import type { BuildingModel } from './types';
import { CONCRETE, DARK, FOIL, HULL, Kit, LAMP_COLD, LAMP_RED, LAMP_WARM, ORANGE, PANEL, PLASMA, polar, SOLAR, STEEL, WINDOW } from './kit';

/** Excavatrice à roue-pelle : châssis chenillé, bras et convoyeur. */
export function regolithDrill(): BuildingModel {
  const body = new Kit()
    .box(0.62, 0.1, 0.13, DARK, { at: [-0.05, 0.07, 0.2] })
    .box(0.62, 0.1, 0.13, DARK, { at: [-0.05, 0.07, -0.2] })
    .box(0.5, 0.16, 0.34, ORANGE, { at: [-0.08, 0.2, 0] })
    .box(0.18, 0.2, 0.2, HULL, { at: [-0.18, 0.36, 0.05] })
    .box(0.02, 0.09, 0.16, WINDOW, { at: [-0.085, 0.38, 0.05] })
    .beam([-0.02, 0.28, 0], [0.4, 0.34, 0], 0.035, STEEL)
    .beam([-0.05, 0.5, 0], [0.4, 0.35, 0], 0.012, STEEL)
    .beam([-0.18, 0.34, -0.1], [-0.52, 0.42, -0.14], 0.03, PANEL)
    .tube(0.02, 0.16, 0.14, CONCRETE, { at: [-0.54, 0.07, -0.14] })
    .ball(0.02, LAMP_WARM, { at: [-0.18, 0.48, 0.05] }, 6);
  const wheel = new Kit().ring(0.15, 0.022, STEEL).tube(0.03, 0.03, 0.12, DARK, { rot: [Math.PI / 2, 0, 0] });
  wheel.around(8, (a) => wheel.box(0.07, 0.07, 0.11, ORANGE, { at: [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0], rot: [0, 0, a] }));
  wheel.around(4, (a) => wheel.box(0.28, 0.018, 0.03, STEEL, { rot: [0, 0, a / 2] }));
  return { body: body.build(), parts: [{ geometry: wheel.build(), pivot: [0.42, 0.24, 0], axis: 'z', speed: -2.4 }], size: 0.2 };
}

/** Dôme pressurisé vitré avec ses sas et ses plantations. */
export function habitatDome(): BuildingModel {
  const body = new Kit()
    .tube(0.44, 0.47, 0.08, HULL, { at: [0, 0.04, 0] }, 28)
    .ring(0.44, 0.018, LAMP_WARM, { at: [0, 0.085, 0], rot: [Math.PI / 2, 0, 0] })
    .tube(0.13, 0.15, 0.26, HULL, { at: [0, 0.2, 0] })
    .tube(0.132, 0.132, 0.05, WINDOW, { at: [0, 0.24, 0] })
    .dome(0.13, PANEL, { at: [0, 0.33, 0] })
    .tube(0.008, 0.008, 0.2, STEEL, { at: [0, 0.5, 0] }, 5)
    .ball(0.016, LAMP_RED, { at: [0, 0.6, 0] }, 6);
  body.around(6, (a) => body.box(0.1, 0.09, 0.08, WINDOW, { at: polar(a, 0.28, 0.12), rot: [0, -a, 0] }));
  body.around(6, (a) => body.box(0.12, 0.03, 0.1, HULL, { at: polar(a, 0.28, 0.18), rot: [0, -a, 0] }));
  body.around(3, (a) => {
    body.tube(0.07, 0.07, 0.2, PANEL, { at: polar(a, 0.52, 0.07), rot: [0, -a, Math.PI / 2] }, 12);
    body.tube(0.05, 0.05, 0.02, LAMP_COLD, { at: polar(a, 0.625, 0.07), rot: [0, -a, Math.PI / 2] }, 12);
  });
  const ribs = body.around(4, (a) => body.ring(0.42, 0.008, STEEL, { at: [0, 0.07, 0], rot: [0, a / 2, 0] }, Math.PI));
  return { body: ribs.build(), glass: new Kit().dome(0.42, HULL, { at: [0, 0.07, 0] }, 28).build(), size: 0.21 };
}

/** Radiotélescope orientable. */
export function radioDish(): BuildingModel {
  const body = new Kit()
    .tube(0.3, 0.34, 0.06, CONCRETE, { at: [0, 0.03, 0] })
    .tube(0.09, 0.14, 0.3, HULL, { at: [0, 0.2, 0] })
    .box(0.22, 0.12, 0.16, PANEL, { at: [0.3, 0.1, 0.12] })
    .box(0.01, 0.05, 0.1, WINDOW, { at: [0.412, 0.11, 0.12] })
    .pipe(
      [
        [0.2, 0.05, 0.12],
        [0.12, 0.07, 0.06],
        [0.05, 0.12, 0],
      ],
      0.014,
      DARK,
    );
  body.around(3, (a) => body.beam(polar(a, 0.26, 0.04), polar(a, 0.07, 0.32), 0.014, STEEL));
  const tilt = -0.7;
  const dish = new Kit().lathe(
    [
      [0.02, 0],
      [0.16, 0.03],
      [0.3, 0.1],
      [0.42, 0.21],
      [0.43, 0.215],
      [0.3, 0.12],
      [0.16, 0.05],
      [0.02, 0.02],
    ],
    HULL,
    { rot: [0, 0, tilt] },
    28,
  );
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const lean = (x: number, y: number, z: number): [number, number, number] => [x * cos - y * sin, x * sin + y * cos, z];
  dish.around(3, (a) => dish.beam(lean(Math.cos(a) * 0.34, 0.15, Math.sin(a) * 0.34), lean(0, 0.42, 0), 0.008, STEEL));
  dish.ball(0.035, LAMP_RED, { at: lean(0, 0.42, 0) }, 8).ring(0.425, 0.01, STEEL, { at: lean(0, 0.21, 0), rot: [Math.PI / 2, tilt, 0] });
  return { body: body.build(), parts: [{ geometry: dish.build(), pivot: [0, 0.36, 0], axis: 'y', speed: 0.25 }], size: 0.22 };
}

/** Catapulte électromagnétique : longue rampe d'anneaux inclinée vers le ciel. */
export function massDriver(): BuildingModel {
  const body = new Kit();
  const start = [-0.55, 0.08] as const;
  const end = [0.6, 0.5] as const;
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  const point = (t: number, offset = 0): [number, number, number] => [
    start[0] + (end[0] - start[0]) * t - Math.sin(angle) * offset,
    start[1] + (end[1] - start[1]) * t + Math.cos(angle) * offset,
    0,
  ];
  for (const side of [-0.05, 0.05]) {
    const [ax, ay] = point(0);
    const [bx, by] = point(1);
    body.beam([ax, ay, side], [bx, by, side], 0.016, STEEL);
  }
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    body.ring(0.085, 0.02, i % 2 ? PANEL : HULL, { at: point(t), rot: [0, Math.PI / 2, 0] });
    body.ring(0.066, 0.007, PLASMA, { at: point(t), rot: [0, Math.PI / 2, 0] });
    if (i > 1 && i % 2 === 0) {
      const [x, y] = point(t);
      body.beam([x, y - 0.08, 0.05], [x + 0.03, 0, 0.13], 0.013, DARK).beam([x, y - 0.08, -0.05], [x + 0.03, 0, -0.13], 0.013, DARK);
    }
  }
  body
    .box(0.3, 0.16, 0.3, HULL, { at: [-0.55, 0.08, 0] })
    .box(0.31, 0.03, 0.2, WINDOW, { at: [-0.55, 0.11, 0] })
    .box(0.18, 0.1, 0.14, PANEL, { at: [-0.2, 0.05, 0.25] })
    .box(0.18, 0.1, 0.14, PANEL, { at: [-0.2, 0.05, -0.25] })
    .box(0.36, 0.012, 0.16, SOLAR, { at: [0.12, 0.12, 0.33], rot: [0.5, 0, 0] })
    .box(0.36, 0.012, 0.16, SOLAR, { at: [0.12, 0.12, -0.33], rot: [-0.5, 0, 0] });
  return { body: body.build(), size: 0.27 };
}

/** Colonie : grappe de modules à moitié enterrés autour d'une tour. */
export function lunarColony(): BuildingModel {
  const body = new Kit()
    .tube(0.5, 0.54, 0.05, CONCRETE, { at: [0, 0.025, 0] }, 28)
    .lathe(
      [
        [0.12, 0],
        [0.11, 0.25],
        [0.08, 0.5],
        [0.13, 0.56],
        [0.13, 0.62],
        [0.05, 0.7],
        [0, 0.72],
      ],
      HULL,
      { at: [0, 0.05, 0] },
    )
    .tube(0.132, 0.132, 0.035, WINDOW, { at: [0, 0.64, 0] })
    .tube(0.114, 0.118, 0.03, WINDOW, { at: [0, 0.2, 0] })
    .tube(0.1, 0.104, 0.03, WINDOW, { at: [0, 0.36, 0] })
    .tube(0.006, 0.006, 0.2, STEEL, { at: [0, 0.86, 0] }, 5)
    .ball(0.018, LAMP_RED, { at: [0, 0.96, 0] }, 6);
  body.around(6, (a, i) => {
    const r = i % 2 ? 0.34 : 0.36;
    const s = i % 2 ? 0.12 : 0.15;
    body.dome(s, i % 2 ? PANEL : HULL, { at: polar(a, r, 0.05) }, 16);
    body.ring(s * 0.98, 0.01, LAMP_WARM, { at: polar(a, r, 0.06), rot: [Math.PI / 2, 0, 0] });
    body.tube(s * 0.86, s * 0.9, 0.025, WINDOW, { at: polar(a, r, 0.05 + s * 0.42) });
    body.tube(0.035, 0.035, 0.22, PANEL, { at: polar(a, 0.2, 0.08), rot: [0, -a, Math.PI / 2] }, 8);
  });
  body.around(6, (a) => body.box(0.17, 0.01, 0.1, SOLAR, { at: polar(a + 0.52, 0.46, 0.12), rot: [0.4, -a - 0.52, 0.35] }));
  body.around(3, (a) => body.ball(0.045, FOIL, { at: polar(a + 0.5, 0.24, 0.09) }, 10));
  return { body: body.build(), size: 0.34 };
}
