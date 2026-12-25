import { HOME_PLANET_ID } from '../data/planets';
import { RD_DEFS } from '../data/research';
import type { PlanetId, RdDef } from '../data/types';
import { rdPayerId, type EconomyState } from '../state/economy';

export interface ResearchOffer {
  readonly def: RdDef;
  readonly payer: PlanetId;
  readonly affordable: boolean;
  /** Part du prix déjà en stock, 0..1. */
  readonly progress: number;
}

/** Recherches encore à faire et accessibles, de la moins chère à la plus chère pour chaque ressource. */
export function availableResearch(state: EconomyState): ResearchOffer[] {
  return RD_DEFS.filter((def) => !state.rd[def.key])
    .map((def) => {
      const payer = rdPayerId(def, HOME_PLANET_ID);
      const { stock, unlocked } = state.planets[payer];
      return { def, payer, unlocked, affordable: unlocked && stock >= def.cost, progress: Math.min(1, stock / def.cost) };
    })
    .filter((offer) => offer.unlocked)
    .sort((a, b) => Number(b.affordable) - Number(a.affordable) || b.progress - a.progress);
}
