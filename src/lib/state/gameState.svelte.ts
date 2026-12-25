import { HOME_PLANET_ID, PLANET_DEFS, planetDefById } from '../data/planets';
import { BONUS_DURATION_MS, COSMIC_BONUSES } from '../data/bonuses';
import type { ActiveBonus, BuildingDef, PlanetDef, PlanetId, PlanetState, RdDef } from '../data/types';
import * as economy from './economy';
import * as reactor from './reactor';
import { createInitialPlanets, createInitialRd, OFFLINE_EFFICIENCY, offlineSeconds, parseSave, SAVE_VERSION, type SaveData } from './save';

const SAVE_KEY = 'galactic_harvest_save';
const RATE_WINDOW_MS = 2000;

export type BuyQuantity = 1 | 10 | 'max';

export interface OfflineReport {
  readonly seconds: number;
  readonly gains: readonly { readonly planetId: PlanetId; readonly amount: number }[];
}

export interface HarvestResult {
  readonly value: number;
  readonly mult: number;
  readonly overchargeStarted: boolean;
}

export interface PurchaseResult {
  readonly bought: number;
  readonly firstOfType: boolean;
  readonly milestone: number | null;
}

class GameStateStore {
  activePlanetId: PlanetId = $state(HOME_PLANET_ID);
  planets: Record<PlanetId, PlanetState> = $state(createInitialPlanets());
  rd: Record<string, boolean> = $state(createInitialRd());
  activeBonus: ActiveBonus | null = $state(null);
  reactor = $state(reactor.createReactor());
  buyQuantity: BuyQuantity = $state(1);
  totalClicks = $state(0);
  playSeconds = $state(0);
  victoryShown = $state(false);
  /** Gains manuels récents ramenés à la seconde, pour l'affichage du débit. */
  manualRate = $state(0);

  #recentTaps: { at: number; value: number }[] = [];

  get activePlanetDef(): PlanetDef {
    return planetDefById(this.activePlanetId);
  }
  get activePlanetState(): PlanetState {
    return this.planets[this.activePlanetId];
  }
  get overchargeSeconds(): number {
    return this.rd.supra ? reactor.OVERCHARGE_SUPRA_S : reactor.OVERCHARGE_S;
  }
  get overcharged(): boolean {
    return this.reactor.overcharge > 0 || !!this.activeBonus?.def.forceOvercharge;
  }
  get tapMult(): number {
    return reactor.reactorMult(this.reactor, !!this.activeBonus?.def.forceOvercharge);
  }

  passiveRate(id: PlanetId): number {
    return economy.planetPassiveRate(this, planetDefById(id));
  }
  autonomyPct(id: PlanetId): number {
    return economy.planetAutonomyPct(this, planetDefById(id));
  }
  unlockCost(def: PlanetDef): number {
    return economy.unlockCostFor(this, def);
  }
  canUnlock(def: PlanetDef): boolean {
    if (def.unlockFrom === null || this.planets[def.id].unlocked) return false;
    const source = this.planets[def.unlockFrom];
    return source.unlocked && source.stock >= this.unlockCost(def);
  }

  /** Lot réellement visé par le bouton d'achat selon la quantité choisie. */
  purchaseOffer(def: BuildingDef): { quantity: number; cost: number; affordable: boolean } {
    const { stock, buildings } = this.activePlanetState;
    const owned = buildings[def.key] ?? 0;
    const quantity = this.buyQuantity === 'max' ? Math.max(1, economy.maxAffordable(this, def, owned, stock)) : this.buyQuantity;
    const cost = economy.bulkCost(this, def, owned, quantity);
    return { quantity, cost, affordable: stock >= cost };
  }

  harvest(): HarvestResult {
    const mult = this.tapMult;
    const value = economy.clickValue(this, this.activePlanetDef) * mult;
    this.#gain(value);
    this.totalClicks++;
    return { value, mult, overchargeStarted: reactor.addCharge(this.reactor, reactor.CHARGE_PER_TAP, this.overchargeSeconds) };
  }

  harvestVein(): HarvestResult {
    const value = economy.veinValue(this, this.activePlanetDef);
    this.#gain(value);
    return { value, mult: 1, overchargeStarted: reactor.addCharge(this.reactor, reactor.CHARGE_PER_VEIN, this.overchargeSeconds) };
  }

  #gain(value: number): void {
    this.activePlanetState.stock += value;
    this.#recentTaps.push({ at: Date.now(), value });
  }

  startRandomBonus(): ActiveBonus {
    const def = COSMIC_BONUSES[Math.floor(Math.random() * COSMIC_BONUSES.length)]!;
    this.activeBonus = { def, endsAt: Date.now() + BONUS_DURATION_MS };
    return this.activeBonus;
  }

  tick(delta: number): void {
    this.playSeconds += delta;
    for (const def of PLANET_DEFS) {
      const planet = this.planets[def.id];
      if (planet.unlocked) planet.stock += economy.planetPassiveRate(this, def) * delta;
    }
    reactor.tickReactor(this.reactor, delta, this.overchargeSeconds);
    const now = Date.now();
    if (this.activeBonus && this.activeBonus.endsAt <= now) this.activeBonus = null;
    this.#recentTaps = this.#recentTaps.filter((tap) => now - tap.at < RATE_WINDOW_MS);
    this.manualRate = this.#recentTaps.reduce((sum, tap) => sum + tap.value, 0) / (RATE_WINDOW_MS / 1000);
  }

  buyBuilding(def: BuildingDef): PurchaseResult {
    const offer = this.purchaseOffer(def);
    if (!offer.affordable) return { bought: 0, firstOfType: false, milestone: null };
    const planet = this.activePlanetState;
    const before = planet.buildings[def.key] ?? 0;
    const after = before + offer.quantity;
    planet.stock -= offer.cost;
    planet.buildings[def.key] = after;
    const milestone = economy.MILESTONES.findLast((m) => before < m && after >= m) ?? null;
    return { bought: offer.quantity, firstOfType: before === 0, milestone };
  }

  buyRD(def: RdDef): boolean {
    const payer = this.planets[economy.rdPayerId(def, HOME_PLANET_ID)];
    if (this.rd[def.key] || payer.stock < def.cost) return false;
    payer.stock -= def.cost;
    this.rd[def.key] = true;
    return true;
  }

  unlockPlanet(def: PlanetDef): boolean {
    if (def.unlockFrom === null || !this.canUnlock(def)) return false;
    this.planets[def.unlockFrom].stock -= this.unlockCost(def);
    this.planets[def.id].unlocked = true;
    return true;
  }

  allPlanetsAutonomous(): boolean {
    return PLANET_DEFS.every((def) => this.planets[def.id].unlocked && economy.planetAutonomyPct(this, def) === 100);
  }

  save(): void {
    const { activePlanetId, planets, rd, totalClicks, playSeconds, victoryShown } = this;
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ version: SAVE_VERSION, savedAt: Date.now(), activePlanetId, planets, rd, totalClicks, playSeconds, victoryShown }),
      );
    } catch {
      // stockage plein ou bloqué : la partie continue sans sauvegarde
    }
  }

  #readSave(): SaveData | null {
    try {
      return parseSave(localStorage.getItem(SAVE_KEY));
    } catch {
      return null;
    }
  }

  hasSave(): boolean {
    return this.#readSave() !== null;
  }

  /** Recharge la partie et crédite l'absence. Le temps crédité compte dans le chrono du classement. */
  load(): OfflineReport | null {
    const save = this.#readSave();
    if (!save) return null;
    this.activePlanetId = save.activePlanetId;
    this.planets = save.planets;
    this.rd = save.rd;
    this.totalClicks = save.totalClicks;
    this.playSeconds = save.playSeconds;
    this.victoryShown = save.victoryShown;
    return this.#creditOffline(offlineSeconds(save.savedAt, Date.now()));
  }

  #creditOffline(seconds: number): OfflineReport | null {
    const gains = PLANET_DEFS.filter((def) => this.planets[def.id].unlocked)
      .map((def) => ({ planetId: def.id, amount: economy.planetPassiveRate(this, def) * seconds * OFFLINE_EFFICIENCY }))
      .filter((gain) => gain.amount > 0);
    if (gains.length === 0) return null;
    for (const gain of gains) this.planets[gain.planetId].stock += gain.amount;
    this.playSeconds += seconds;
    return { seconds, gains };
  }

  reset(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // rien à effacer
    }
    this.activePlanetId = HOME_PLANET_ID;
    this.planets = createInitialPlanets();
    this.rd = createInitialRd();
    this.activeBonus = null;
    this.reactor = reactor.createReactor();
    this.totalClicks = 0;
    this.playSeconds = 0;
    this.victoryShown = false;
  }
}

export const game = new GameStateStore();
