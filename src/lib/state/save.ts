// Sauvegarde locale versionnée. Tout ce qui vient du stockage est validé champ
// par champ : une sauvegarde abîmée ou d'une autre version ne casse jamais le jeu.
import { HOME_PLANET_ID, PLANET_DEFS } from '../data/planets';
import { RD_DEFS } from '../data/research';
import type { PlanetId, PlanetState } from '../data/types';

export const SAVE_VERSION = 2;
export const OFFLINE_MAX_S = 4 * 3600;
export const OFFLINE_EFFICIENCY = 0.5;
/** En dessous, l'absence est trop courte pour mériter un bilan. */
export const OFFLINE_MIN_S = 60;

export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  readonly savedAt: number;
  readonly activePlanetId: PlanetId;
  readonly planets: Record<PlanetId, PlanetState>;
  readonly rd: Record<string, boolean>;
  readonly totalClicks: number;
  readonly playSeconds: number;
  readonly victoryShown: boolean;
}

type Dict = Record<string, unknown>;
const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v);
const positive = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

export function createInitialPlanets(): Record<PlanetId, PlanetState> {
  return Object.fromEntries(
    PLANET_DEFS.map((def): [PlanetId, PlanetState] => [
      def.id,
      { stock: 0, unlocked: def.unlockFrom === null, buildings: Object.fromEntries(def.buildings.map((b) => [b.key, 0])) },
    ]),
  ) as Record<PlanetId, PlanetState>;
}

export function createInitialRd(): Record<string, boolean> {
  return Object.fromEntries(RD_DEFS.map((def) => [def.key, false]));
}

export function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isDict(data) || data.version !== SAVE_VERSION || !isDict(data.planets)) return null;

  const planets = createInitialPlanets();
  for (const def of PLANET_DEFS) {
    const saved = data.planets[def.id];
    if (!isDict(saved)) continue;
    const target = planets[def.id];
    target.stock = positive(saved.stock);
    target.unlocked = def.unlockFrom === null || saved.unlocked === true;
    const buildings = isDict(saved.buildings) ? saved.buildings : {};
    for (const b of def.buildings) target.buildings[b.key] = Math.floor(positive(buildings[b.key]));
  }
  const rd = createInitialRd();
  if (isDict(data.rd)) for (const key of Object.keys(rd)) rd[key] = data.rd[key] === true;
  const active = PLANET_DEFS.find((def) => def.id === data.activePlanetId && planets[def.id].unlocked);

  return {
    version: SAVE_VERSION,
    savedAt: positive(data.savedAt),
    activePlanetId: active?.id ?? HOME_PLANET_ID,
    planets,
    rd,
    totalClicks: Math.floor(positive(data.totalClicks)),
    playSeconds: positive(data.playSeconds),
    victoryShown: data.victoryShown === true,
  };
}

/** Secondes d'absence à créditer, plafonnées. 0 si l'horloge a reculé ou si l'absence est trop courte. */
export function offlineSeconds(savedAt: number, now: number): number {
  const away = (now - savedAt) / 1000;
  return savedAt > 0 && away >= OFFLINE_MIN_S ? Math.min(away, OFFLINE_MAX_S) : 0;
}
