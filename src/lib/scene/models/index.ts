import type { PlanetId } from '../../data/types';
import type { BuildingModel } from './types';
import { atmosphereConverter, deepDrill, domeCity, greenhouse, marsRover } from './mars';
import { cryoDrill, hydrothermalStation, seismicBeacon, submarineBay, undericeCity } from './europa';
import { geyserCollector, geyserVillage, nanoProbe, orbitalCollector, tigerDrill } from './enceladus';
import { atmosphericNet, cryoTurbine, methaneRefinery, starGate, titanCity } from './titan';
import { habitatDome, lunarColony, massDriver, radioDish, regolithDrill } from './moon';

export type { BuildingModel, MovingPart, Plume } from './types';

const FACTORIES: Record<PlanetId, Record<string, () => BuildingModel>> = {
  moon: { regolith: regolithDrill, dome: habitatDome, dish: radioDish, railgun: massDriver, village: lunarColony },
  mars: { greenhouse, deepdrill: deepDrill, converter: atmosphereConverter, rover: marsRover, village: domeCity },
  europa: { cryodrill: cryoDrill, submarine: submarineBay, vent: hydrothermalStation, seismic: seismicBeacon, village: undericeCity },
  enceladus: { geyser: geyserCollector, tigerdrill: tigerDrill, nanoprobe: nanoProbe, array: orbitalCollector, village: geyserVillage },
  titan: { turbine: cryoTurbine, refinery: methaneRefinery, net: atmosphericNet, gate: starGate, village: titanCity },
};

const cache = new Map<string, BuildingModel>();

export function buildingModel(planetId: PlanetId, key: string): BuildingModel {
  const id = `${planetId}/${key}`;
  let model = cache.get(id);
  if (!model) {
    const factory = FACTORIES[planetId][key];
    if (!factory) throw new Error(`Modèle 3D manquant : ${id}`);
    model = factory();
    cache.set(id, model);
  }
  return model;
}
