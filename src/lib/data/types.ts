export type PlanetId = 'moon' | 'mars' | 'europa' | 'enceladus' | 'titan';
/** Tous les mondes affichables en 3D : la Terre est un décor de départ, non jouable. */
export type WorldId = PlanetId | 'earth';

/** `ground` : posé au sol · `rover` : roule au sol · `air` : flotte à basse altitude · `orbit` : vraie orbite. */
export type Placement = 'ground' | 'rover' | 'air' | 'orbit';

export interface ResourceDef {
  readonly symbol: string;
  readonly name: string;
}

export interface BuildingDef {
  readonly key: string;
  readonly name: string;
  readonly desc: string;
  readonly baseCost: number;
  readonly baseProd: number;
  /** Nombre d'exemplaires visés pour que ce type compte comme pleinement autonome. */
  readonly goal: number;
  readonly placement: Placement;
}

export interface PlanetDef {
  readonly id: PlanetId;
  readonly name: string;
  readonly epithet: string;
  readonly distance: string;
  readonly gravity: string;
  readonly temperature: string;
  readonly resource: ResourceDef;
  readonly clickMult: number;
  readonly unlockCost: number;
  readonly unlockFrom: PlanetId | null;
  readonly habitability: string;
  /** Couleur d'accent de l'interface sur ce monde. */
  readonly accent: string;
  readonly buildings: readonly BuildingDef[];
}

export type RdScope = 'global' | 'local';
export type RdIcon = 'tap' | 'cost' | 'passive' | 'neural' | 'travel' | 'vein' | 'reactor';

export interface RdDef {
  readonly key: string;
  readonly name: string;
  readonly desc: string;
  readonly cost: number;
  readonly icon: RdIcon;
  readonly scope: RdScope;
  readonly planetId?: PlanetId;
}

export interface CosmicBonusDef {
  readonly key: 'solarStorm' | 'quantumOverheat';
  readonly name: string;
  readonly desc: string;
  readonly passiveMult?: number;
  readonly clickMult?: number;
  readonly forceOvercharge?: boolean;
}

export interface PlanetState {
  stock: number;
  unlocked: boolean;
  buildings: Record<string, number>;
}

export interface ActiveBonus {
  def: CosmicBonusDef;
  endsAt: number;
}

export interface LeaderboardEntry {
  name: string;
  timeMs: number;
  clicks: number;
}
