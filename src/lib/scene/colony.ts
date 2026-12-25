// Colonie d'un monde : traduit les bâtiments possédés en objets 3D posés au sol,
// en vol ou en orbite, et anime tout ce qui vit autour.
import * as THREE from 'three';
import type { PlanetDef } from '../data/types';
import { NightGlow, PlumeField, type GlowSpot, type PlumeSpot } from './ambience';
import { BuildingFleet, type FleetEvents } from './buildingFleet';
import { planSites, standOn, VISIBLE_CAPS, type Site } from './layout';
import { createGlassMaterial, createHullMaterial } from './materials';
import { buildingModel } from './models';
import { orbitLine } from './orbits';
import { Traffic } from './traffic';

const STATION_AUTONOMY = 50;

export class Colony extends THREE.Group {
  readonly #fleets: BuildingFleet[];
  readonly #glow = new NightGlow('#ffb163');
  readonly #plumes = new PlumeField();
  readonly #traffic: Traffic;
  readonly #lines = new THREE.Group();
  readonly #hull = createHullMaterial();

  constructor(
    readonly def: PlanetDef,
    readonly events: FleetEvents,
  ) {
    super();
    const plan = planSites(def);
    this.#fleets = def.buildings.map((building, rank) => {
      const model = buildingModel(def.id, building.key);
      const materials = { hull: this.#hull, glass: createGlassMaterial(model.glassColor) };
      return new BuildingFleet(building, model, rank, plan[building.key]!, VISIBLE_CAPS[rank]!, materials);
    });
    this.#traffic = new Traffic(this.#hull, def.accent);
    this.add(...this.#fleets, this.#glow, this.#plumes, this.#traffic, this.#lines);
  }

  /** @returns le site du dernier bâtiment apparu, pour que la caméra s'y tourne. */
  sync(owned: Record<string, number>, autonomy: number, animate: boolean): THREE.Vector3 | null {
    let landed: THREE.Vector3 | null = null;
    for (const fleet of this.#fleets) landed = fleet.sync(owned[fleet.def.key] ?? 0, animate) ?? landed;
    const sites = this.#occupiedSites();
    this.#traffic.sync(
      sites.map(({ site }) => site),
      autonomy >= STATION_AUTONOMY,
    );
    this.#glow.setSpots(sites.map(({ site, fleet }): GlowSpot => ({ normal: site.normal, size: fleet.model.size * 2.1 })));
    this.#plumes.setSpots(sites.flatMap(({ site, fleet }) => plumeSpot(fleet, site)));
    this.#drawOrbits();
    return landed;
  }

  siteOf(key: string): THREE.Vector3 | null {
    const fleet = this.#fleets.find((f) => f.def.key === key);
    return fleet?.units[0]?.site?.normal ?? null;
  }

  /** Verticales de tous les bâtiments au sol. */
  occupied(): THREE.Vector3[] {
    return this.#occupiedSites().map(({ site }) => site.normal);
  }

  /** Bouche d'un canon : point du modèle (x, y) et direction de tir selon son inclinaison. */
  muzzle(key: string, x: number, y: number, tilt: number): { at: THREE.Vector3; direction: THREE.Vector3 } | null {
    const fleet = this.#fleets.find((f) => f.def.key === key);
    const unit = fleet?.units[Math.floor(Math.random() * fleet.units.length)];
    if (!fleet || !unit?.site || !unit.landed) return null;
    const turn = standOn(unit.site.normal, unit.site.spin);
    return {
      at: new THREE.Vector3(x, y, 0).multiplyScalar(fleet.model.size).applyQuaternion(turn).add(unit.site.normal),
      direction: new THREE.Vector3(Math.cos(tilt), Math.sin(tilt), 0).applyQuaternion(turn),
    };
  }

  #occupiedSites(): { site: Site; fleet: BuildingFleet }[] {
    return this.#fleets.flatMap((fleet) => fleet.units.flatMap(({ site }) => (site ? [{ site, fleet }] : [])));
  }

  #drawOrbits(): void {
    const orbits = this.#fleets
      .filter((f) => f.def.placement === 'orbit')
      .flatMap((f) => f.units.flatMap((u) => (u.orbit ? [u.orbit] : [])));
    if (this.#lines.children.length === orbits.length) return;
    while (this.#lines.children.length) this.#removeLine();
    for (const orbit of orbits) this.#lines.add(orbitLine(orbit, this.def.accent));
  }

  #removeLine(): void {
    const line = this.#lines.children.at(-1) as THREE.LineLoop;
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
    this.#lines.remove(line);
  }

  update(delta: number, time: number): void {
    for (const fleet of this.#fleets) fleet.update(delta, time, this.events);
    this.#traffic.update(delta, time);
    this.#plumes.update(time);
  }

  override dispose(): void {
    this.#fleets.forEach((fleet) => fleet.dispose());
    while (this.#lines.children.length) this.#removeLine();
    this.#glow.geometry.dispose();
    this.#glow.material.dispose();
    this.#plumes.geometry.dispose();
    this.#plumes.material.dispose();
    this.#hull.dispose();
  }
}

function plumeSpot(fleet: BuildingFleet, site: Site): PlumeSpot[] {
  const plume = fleet.model.plume;
  if (!plume) return [];
  const size = fleet.model.size;
  const base = new THREE.Vector3(...plume.at).multiplyScalar(size).applyQuaternion(standOn(site.normal, site.spin)).add(site.normal);
  return [{ base, normal: site.normal, height: plume.height * size, width: plume.width * size, color: new THREE.Color(plume.color) }];
}
