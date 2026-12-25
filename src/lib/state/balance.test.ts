// Garde-fou d'équilibrage : simule un joueur moyen du début à la victoire et
// vérifie le rythme. À relancer (et réajuster) dès qu'un coût ou une production change.
import { describe, expect, it } from 'vitest';
import { HOME_PLANET_ID, PLANET_DEFS } from '../data/planets';
import { RD_DEFS } from '../data/research';
import type { BuildingDef, PlanetDef, PlanetId, PlanetState } from '../data/types';
import * as economy from './economy';
import type { EconomyState } from './economy';
import { addCharge, CHARGE_PER_TAP, CHARGE_PER_VEIN, createReactor, OVERCHARGE_S, reactorMult, tickReactor } from './reactor';

const STEP_S = 0.5;
const MAX_MINUTES = 240;

interface PlayerProfile {
  /** Taps par seconde quand le joueur tape. */
  readonly tapsPerSecond: number;
  /** Part du temps passée à taper. */
  readonly activity: number;
  readonly veinEverySeconds: number;
}

interface Report {
  readonly unlockedAt: Partial<Record<PlanetId, number>>;
  readonly autonomousAt: Partial<Record<PlanetId, number>>;
  readonly longestWait: number;
}

function initialState(): EconomyState & { rd: Record<string, boolean> } {
  const planets = Object.fromEntries(
    PLANET_DEFS.map((d): [PlanetId, PlanetState] => [
      d.id,
      { stock: 0, unlocked: d.unlockFrom === null, buildings: Object.fromEntries(d.buildings.map((b) => [b.key, 0])) },
    ]),
  ) as Record<PlanetId, PlanetState>;
  return { rd: {}, planets, activeBonus: null };
}

function bestPurchase(state: EconomyState, def: PlanetDef): BuildingDef | null {
  const owned = state.planets[def.id].buildings;
  const visible = def.buildings.filter((_, i) => i === 0 || owned[def.buildings[i - 1]!.key]! > 0);
  const autonomous = economy.planetAutonomyPct(state, def) === 100;
  const scored = visible.map((b) => {
    const count = owned[b.key]!;
    const gain = economy.buildingProduction(state, b, count + 1, def.id) - economy.buildingProduction(state, b, count, def.id);
    const needed = !autonomous && count < b.goal ? 2 : 1;
    return { b, score: (gain * needed) / economy.buildingCost(state, b, count) };
  });
  return scored.sort((x, y) => y.score - x.score)[0]?.b ?? null;
}

function simulate(profile: PlayerProfile): Report {
  const state = initialState();
  const reactor = createReactor();
  const unlockedAt: Report['unlockedAt'] = { [HOME_PLANET_ID]: 0 };
  const autonomousAt: Report['autonomousAt'] = {};
  let active = PLANET_DEFS[0]!;
  let lastEvent = 0;
  let longestWait = 0;
  const mark = (minute: number) => {
    longestWait = Math.max(longestWait, minute - lastEvent);
    lastEvent = minute;
  };

  for (let t = 0; t < MAX_MINUTES * 60; t += STEP_S) {
    const minute = t / 60;
    for (const def of PLANET_DEFS) {
      if (state.planets[def.id].unlocked) state.planets[def.id].stock += economy.planetPassiveRate(state, def) * STEP_S;
    }
    const tapping = t % 20 < 20 * profile.activity;
    if (tapping) {
      const taps = profile.tapsPerSecond * STEP_S;
      state.planets[active.id].stock += economy.clickValue(state, active) * reactorMult(reactor) * taps;
      addCharge(reactor, CHARGE_PER_TAP * taps, OVERCHARGE_S);
    }
    if (t % (state.rd.prospection ? profile.veinEverySeconds / 2 : profile.veinEverySeconds) < STEP_S) {
      state.planets[active.id].stock += economy.veinValue(state, active);
      addCharge(reactor, CHARGE_PER_VEIN, OVERCHARGE_S);
    }
    tickReactor(reactor, STEP_S, OVERCHARGE_S);

    for (const rd of RD_DEFS) {
      const payer = state.planets[economy.rdPayerId(rd, HOME_PLANET_ID)];
      if (state.rd[rd.key] || !payer.unlocked || payer.stock < rd.cost) continue;
      payer.stock -= rd.cost;
      state.rd[rd.key] = true;
      mark(minute);
    }

    const next = PLANET_DEFS.find((d) => !state.planets[d.id].unlocked);
    const source = next?.unlockFrom ? state.planets[next.unlockFrom] : null;
    if (next && source) {
      const cost = economy.unlockCostFor(state, next);
      if (source.stock >= cost) {
        source.stock -= cost;
        state.planets[next.id].unlocked = true;
        unlockedAt[next.id] = minute;
        active = next;
        mark(minute);
      }
    }

    for (const def of PLANET_DEFS) {
      const planet = state.planets[def.id];
      if (!planet.unlocked) continue;
      // Un joueur garde de quoi partir une fois la moitié du chemin faite.
      const reserve = next?.unlockFrom === def.id && planet.stock > economy.unlockCostFor(state, next) * 0.5 ? Infinity : 0;
      const buy = bestPurchase(state, def);
      const cost = buy ? economy.buildingCost(state, buy, planet.buildings[buy.key]!) : Infinity;
      if (buy && planet.stock - reserve >= cost) {
        planet.stock -= cost;
        planet.buildings[buy.key]!++;
        mark(minute);
      }
      if (autonomousAt[def.id] === undefined && economy.planetAutonomyPct(state, def) === 100) autonomousAt[def.id] = minute;
    }
    const unfinished = PLANET_DEFS.filter((d) => state.planets[d.id].unlocked && autonomousAt[d.id] === undefined);
    active = unfinished.at(-1) ?? active;
    if (PLANET_DEFS.every((d) => autonomousAt[d.id] !== undefined)) break;
  }
  return { unlockedAt, autonomousAt, longestWait };
}

describe('rythme de la partie', () => {
  const average = simulate({ tapsPerSecond: 3, activity: 0.5, veinEverySeconds: 30 });
  const calm = simulate({ tapsPerSecond: 1.5, activity: 0.25, veinEverySeconds: 60 });
  const victoryAt = (r: Report) => Math.max(...PLANET_DEFS.map((d) => r.autonomousAt[d.id] ?? Infinity));

  it('un joueur moyen gagne en 40 à 75 minutes', () => {
    expect(victoryAt(average)).toBeGreaterThan(40);
    expect(victoryAt(average)).toBeLessThan(75);
  });

  it('un joueur tranquille finit aussi, sans mur', () => {
    expect(victoryAt(calm)).toBeLessThan(150);
  });

  it('chaque monde occupe un temps comparable, sans étape expédiée ni interminable', () => {
    const unlocks = PLANET_DEFS.map((d) => average.unlockedAt[d.id] ?? Infinity);
    unlocks.slice(1).forEach((at, i) => {
      const stay = at - unlocks[i]!;
      expect(stay, PLANET_DEFS[i]!.name).toBeGreaterThan(4);
      expect(stay, PLANET_DEFS[i]!.name).toBeLessThan(18);
    });
  });

  it('il y a toujours quelque chose à acheter dans les 2 minutes', () => {
    expect(average.longestWait).toBeLessThan(2);
  });
});
