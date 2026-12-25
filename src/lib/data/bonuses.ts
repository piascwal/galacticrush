import type { CosmicBonusDef } from './types';

export const COSMIC_BONUSES: readonly CosmicBonusDef[] = [
  { key: 'solarStorm', name: 'Tempête solaire', desc: 'Production ×7', passiveMult: 7 },
  { key: 'quantumOverheat', name: 'Surchauffe quantique', desc: 'Extraction ×3', clickMult: 3, forceOvercharge: true },
];

export const BONUS_DURATION_MS = 20_000;
export const COMET_MIN_DELAY_S = 90;
export const COMET_MAX_DELAY_S = 150;
/** Marge de tolérance autour de la comète : elle file vite, un tap proche doit compter. */
export const COMET_HIT_RADIUS_PX = 56;
