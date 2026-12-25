import { describe, expect, it } from 'vitest';
import * as economy from './economy';
import type { EconomyState } from './economy';
import type { BuildingDef, CosmicBonusDef, PlanetId } from '../data/types';
import { PLANET_DEFS } from '../data/planets';
import { RD_DEFS } from '../data/research';
import { createInitialPlanets } from './save';

const MOON = PLANET_DEFS[0]!;
const MARS = PLANET_DEFS[1]!;
const DRILL: BuildingDef = { key: 'regolith', name: 'Foreuse', desc: '', baseCost: 10, baseProd: 2, goal: 10, placement: 'ground' };
const STORM: CosmicBonusDef = { key: 'solarStorm', name: '', desc: '', passiveMult: 7 };
const OVERHEAT: CosmicBonusDef = { key: 'quantumOverheat', name: '', desc: '', clickMult: 3 };

function makeState(overrides: Partial<EconomyState> = {}): EconomyState {
  return { rd: {}, planets: createInitialPlanets(), activeBonus: null, ...overrides };
}

function completePlanet(state: EconomyState, id: PlanetId): void {
  const def = PLANET_DEFS.find((d) => d.id === id)!;
  for (const b of def.buildings) state.planets[id].buildings[b.key] = b.goal;
}

describe('coûts', () => {
  it('croissent géométriquement et profitent des nanorobots', () => {
    expect(economy.buildingCost(makeState(), DRILL, 0)).toBeCloseTo(10);
    expect(economy.buildingCost(makeState(), DRILL, 5)).toBeCloseTo(10 * economy.COST_GROWTH ** 5);
    expect(economy.buildingCost(makeState({ rd: { nanorobots: true } }), DRILL, 0)).toBeCloseTo(8.5);
  });

  it('un achat groupé coûte autant que les achats un par un', () => {
    const state = makeState();
    const oneByOne = [3, 4, 5, 6].reduce((sum, owned) => sum + economy.buildingCost(state, DRILL, owned), 0);
    expect(economy.bulkCost(state, DRILL, 3, 4)).toBeCloseTo(oneByOne);
  });

  it('maxAffordable donne le plus grand lot payable', () => {
    const state = makeState();
    for (const stock of [10, 57, 250, 12_345]) {
      const max = economy.maxAffordable(state, DRILL, 2, stock);
      if (max > 0) expect(economy.bulkCost(state, DRILL, 2, max)).toBeLessThanOrEqual(stock * (1 + 1e-9));
      expect(economy.bulkCost(state, DRILL, 2, max + 1)).toBeGreaterThan(stock);
    }
    expect(economy.maxAffordable(state, DRILL, 0, 9)).toBe(0);
    expect(economy.maxAffordable(state, DRILL, 0, 10)).toBe(1);
  });
});

describe('production', () => {
  it('double à chaque palier', () => {
    expect(economy.milestoneMult(9)).toBe(1);
    expect(economy.milestoneMult(10)).toBe(2);
    expect(economy.milestoneMult(50)).toBe(8);
    expect(economy.nextMilestone(10)).toBe(25);
    expect(economy.nextMilestone(100)).toBeNull();
    expect(economy.buildingProduction(makeState(), DRILL, 10, 'moon')).toBeCloseTo(40);
  });

  it('cumule fusion, recherche locale et tempête solaire', () => {
    const state = makeState({ rd: { fusion: true, moonDrill: true }, activeBonus: { def: STORM, endsAt: 0 } });
    expect(economy.buildingProduction(state, DRILL, 1, 'moon')).toBeCloseTo(2 * 1.5 * 2 * 7);
    expect(economy.buildingProduction(state, DRILL, 1, 'mars')).toBeCloseTo(2 * 1.5 * 7);
  });

  it('un monde autonome renforce tout l’empire', () => {
    const state = makeState();
    state.planets.mars.buildings.greenhouse = 1;
    const before = economy.planetPassiveRate(state, MARS);
    completePlanet(state, 'moon');
    expect(economy.empireMult(state)).toBeCloseTo(1 + economy.AUTONOMY_EMPIRE_BONUS);
    expect(economy.planetPassiveRate(state, MARS)).toBeCloseTo(before * (1 + economy.AUTONOMY_EMPIRE_BONUS));
  });
});

describe('autonomie', () => {
  it('avance avec chaque exemplaire et atteint exactement 100 % aux objectifs, sur tous les mondes', () => {
    for (const def of PLANET_DEFS) {
      const state = makeState();
      expect(economy.planetAutonomyPct(state, def)).toBe(0);
      const first = def.buildings[0]!;
      state.planets[def.id].buildings[first.key] = first.goal / 2;
      expect(economy.planetAutonomyPct(state, def)).toBe(10);
      state.planets[def.id].buildings[first.key] = first.goal * 9;
      expect(economy.planetAutonomyPct(state, def)).toBe(20);
      completePlanet(state, def.id);
      expect(economy.planetAutonomyPct(state, def)).toBe(100);
    }
  });
});

describe('extraction manuelle', () => {
  it('cumule les recherches, dont la recherche locale sur son seul monde', () => {
    const rd = { condensateurs: true, exo: true, quantum: true, moonClick: true };
    expect(economy.clickValue(makeState({ rd }), MOON)).toBeCloseTo(MOON.clickMult * 16);
    expect(economy.clickValue(makeState({ rd }), MARS)).toBeCloseTo(MARS.clickMult * 8);
  });

  it('la synchronisation neurale ajoute une part de la production', () => {
    const state = makeState({ rd: { neural: true } });
    state.planets.moon.buildings.regolith = 5;
    const rate = economy.planetPassiveRate(state, MOON);
    expect(economy.clickValue(state, MOON)).toBeCloseTo(MOON.clickMult + rate * 0.04);
  });

  it('un filon vaut toujours plusieurs taps, surchauffe comprise', () => {
    const state = makeState({ activeBonus: { def: OVERHEAT, endsAt: 0 } });
    expect(economy.clickValue(state, MOON)).toBeCloseTo(MOON.clickMult * 3);
    expect(economy.veinValue(state, MOON)).toBeGreaterThan(economy.clickValue(state, MOON) * 10);
  });
});

describe('missions et recherches', () => {
  it('le moteur à distorsion divise par deux le prix des missions', () => {
    expect(economy.unlockCostFor(makeState(), MARS)).toBe(MARS.unlockCost);
    expect(economy.unlockCostFor(makeState({ rd: { distorsion: true } }), MARS)).toBe(MARS.unlockCost / 2);
  });

  it('les recherches locales sont payées par leur monde, les globales par la Lune', () => {
    for (const def of RD_DEFS) expect(economy.rdPayerId(def, 'moon')).toBe(def.scope === 'local' ? def.planetId : 'moon');
  });
});
