// Logique économique pure : aucune dépendance au DOM ni à Svelte, testable en isolation.
import type { ActiveBonus, BuildingDef, PlanetDef, PlanetId, PlanetState, RdDef } from '../data/types';
import { LOCAL_CLICK_RD_BY_PLANET, LOCAL_PASSIVE_RD_BY_PLANET } from '../data/research';
import { PLANET_DEFS } from '../data/planets';

export const COST_GROWTH = 1.15;
const NANOROBOT_DISCOUNT = 0.85;
const FUSION_MULT = 1.5;
const NEURAL_SHARE = 0.04;
/** Paliers d'exemplaires : chacun double la production de ce type de bâtiment. */
export const MILESTONES: readonly number[] = [10, 25, 50, 100];
/** Bonus de production sur tout l'empire pour chaque monde autonome à 100 %. */
export const AUTONOMY_EMPIRE_BONUS = 0.25;
/** Un filon vaut le plus grand des deux : des taps, ou des secondes de production. */
const VEIN_TAPS = 15;
const VEIN_SECONDS = 12;

export interface EconomyState {
  readonly rd: Record<string, boolean>;
  readonly planets: Record<PlanetId, PlanetState>;
  readonly activeBonus: ActiveBonus | null;
}

export function buildingCost(state: EconomyState, def: BuildingDef, ownedCount: number): number {
  const cost = def.baseCost * Math.pow(COST_GROWTH, ownedCount);
  return state.rd.nanorobots ? cost * NANOROBOT_DISCOUNT : cost;
}

/** Coût cumulé de `quantity` exemplaires à partir de `ownedCount` possédés. */
export function bulkCost(state: EconomyState, def: BuildingDef, ownedCount: number, quantity: number): number {
  return (buildingCost(state, def, ownedCount) * (Math.pow(COST_GROWTH, quantity) - 1)) / (COST_GROWTH - 1);
}

/** Nombre maximal d'exemplaires achetables avec `stock` (0 si aucun). */
export function maxAffordable(state: EconomyState, def: BuildingDef, ownedCount: number, stock: number): number {
  const unit = buildingCost(state, def, ownedCount);
  if (stock < unit) return 0;
  const count = Math.floor(Math.log((stock * (COST_GROWTH - 1)) / unit + 1) / Math.log(COST_GROWTH) + 1e-9);
  return Math.max(1, count);
}

export function milestoneMult(ownedCount: number): number {
  return Math.pow(2, MILESTONES.filter((m) => ownedCount >= m).length);
}

export function nextMilestone(ownedCount: number): number | null {
  return MILESTONES.find((m) => ownedCount < m) ?? null;
}

export function planetAutonomyPct(state: EconomyState, def: PlanetDef): number {
  const owned = state.planets[def.id].buildings;
  const sum = def.buildings.reduce((total, b) => total + Math.min((owned[b.key] ?? 0) / b.goal, 1), 0);
  return Math.floor((sum / def.buildings.length) * 100 + 1e-9);
}

/** Multiplicateur d'empire offert par les mondes déjà autonomes. */
export function empireMult(state: EconomyState): number {
  const autonomous = PLANET_DEFS.filter((def) => state.planets[def.id] && planetAutonomyPct(state, def) === 100).length;
  return 1 + autonomous * AUTONOMY_EMPIRE_BONUS;
}

export function buildingProduction(state: EconomyState, def: BuildingDef, ownedCount: number, planetId: PlanetId): number {
  let prod = def.baseProd * ownedCount * milestoneMult(ownedCount);
  if (state.rd.fusion) prod *= FUSION_MULT;
  if (state.rd[LOCAL_PASSIVE_RD_BY_PLANET[planetId]]) prod *= 2;
  if (state.activeBonus?.def.passiveMult) prod *= state.activeBonus.def.passiveMult;
  return prod;
}

export function planetPassiveRate(state: EconomyState, def: PlanetDef): number {
  const owned = state.planets[def.id].buildings;
  const total = def.buildings.reduce((sum, b) => sum + buildingProduction(state, b, owned[b.key] ?? 0, def.id), 0);
  return total * empireMult(state);
}

export function clickValue(state: EconomyState, activeDef: PlanetDef): number {
  let val = activeDef.clickMult;
  if (state.rd.condensateurs) val *= 2;
  if (state.rd.exo) val *= 2;
  if (state.rd.quantum) val *= 2;
  if (state.rd[LOCAL_CLICK_RD_BY_PLANET[activeDef.id]]) val *= 2;
  if (state.rd.neural) val += planetPassiveRate(state, activeDef) * NEURAL_SHARE;
  if (state.activeBonus?.def.clickMult) val *= state.activeBonus.def.clickMult;
  return val;
}

/** Gain d'un filon brisé : toujours intéressant, quel que soit l'avancement. */
export function veinValue(state: EconomyState, def: PlanetDef): number {
  return Math.max(clickValue(state, def) * VEIN_TAPS, planetPassiveRate(state, def) * VEIN_SECONDS);
}

export function unlockCostFor(state: Pick<EconomyState, 'rd'>, def: Pick<PlanetDef, 'unlockCost'>): number {
  return state.rd.distorsion ? def.unlockCost / 2 : def.unlockCost;
}

export function rdPayerId(def: RdDef, homePlanetId: PlanetId): PlanetId {
  return def.scope === 'local' && def.planetId ? def.planetId : homePlanetId;
}
