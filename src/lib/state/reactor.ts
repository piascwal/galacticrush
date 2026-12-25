// Réacteur d'extraction : taper charge le cœur, qui multiplie les gains par
// paliers puis entre en surcharge à 100 %. Logique pure, pilotée par un delta.
export interface ReactorState {
  /** 0..1 */
  charge: number;
  /** Secondes de surcharge restantes (0 = pas en surcharge). */
  overcharge: number;
  idle: number;
}

export const CHARGE_PER_TAP = 0.028;
export const CHARGE_PER_VEIN = 0.2;
const DECAY_DELAY_S = 0.9;
const DECAY_PER_S = 0.09;
export const OVERCHARGE_S = 8;
export const OVERCHARGE_SUPRA_S = 14;
export const OVERCHARGE_TAP_MULT = 4;

export const REACTOR_TIERS: readonly { readonly from: number; readonly mult: number }[] = [
  { from: 0, mult: 1 },
  { from: 0.3, mult: 1.5 },
  { from: 0.6, mult: 2 },
  { from: 0.85, mult: 3 },
];

export function createReactor(): ReactorState {
  return { charge: 0, overcharge: 0, idle: 0 };
}

export function reactorMult(state: ReactorState, forced = false): number {
  if (forced || state.overcharge > 0) return OVERCHARGE_TAP_MULT;
  return REACTOR_TIERS.reduce((mult, tier) => (state.charge >= tier.from ? tier.mult : mult), 1);
}

/** @returns true si cette charge vient de déclencher la surcharge. */
export function addCharge(state: ReactorState, amount: number, overchargeSeconds: number): boolean {
  state.idle = 0;
  if (state.overcharge > 0) return false;
  state.charge = Math.min(1, state.charge + amount);
  if (state.charge < 1) return false;
  state.overcharge = overchargeSeconds;
  return true;
}

export function tickReactor(state: ReactorState, delta: number, overchargeSeconds: number): void {
  if (state.overcharge > 0) {
    state.overcharge = Math.max(0, state.overcharge - delta);
    state.charge = state.overcharge / overchargeSeconds;
    return;
  }
  state.idle += delta;
  if (state.idle > DECAY_DELAY_S) state.charge = Math.max(0, state.charge - DECAY_PER_S * delta);
}
