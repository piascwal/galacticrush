// Le monde affiché : le globe, son décor, sa colonie et les effets posés dessus.
import * as THREE from 'three';
import { planetDefById } from '../data/planets';
import type { WorldId } from '../data/types';
import { game } from '../state/gameState.svelte';
import { audio } from '../systems/audio';
import { Backdrop } from './backdrop';
import { Colony } from './colony';
import { Effects } from './effects';
import { PlanetBody } from './planetBody';
import { WORLDS } from './worlds';

const TERRAFORM_FULL_COUNT = 14;
const RAILGUN_INTERVAL_S = 2.4;
export const WARM = new THREE.Color('#ffc98a');

export class WorldView {
  readonly globe = new THREE.Group();
  readonly backdrop = new Backdrop();
  readonly effects = new Effects();
  readonly accent = WARM.clone();
  readonly dust = new THREE.Color();
  colony: Colony | null = null;
  #body: PlanetBody | null = null;
  #world: WorldId = 'earth';
  #railgun = 0;

  constructor() {
    this.globe.add(this.effects);
  }

  update(delta: number, time: number, pixels: number): void {
    this.#body?.update(delta);
    this.colony?.update(delta, time);
    this.effects.update(delta, pixels);
    this.#fireRailgun(delta);
  }

  async show(world: WorldId): Promise<void> {
    const [body] = await Promise.all([PlanetBody.load(world), this.backdrop.setWorld(world)]);
    if (this.#body) this.globe.remove(this.#body);
    if (this.colony) this.globe.remove(this.colony);
    this.#body?.dispose();
    this.colony?.dispose();
    this.colony = null;
    this.#body = body;
    this.#world = world;
    this.globe.add(body);
    this.dust.set(WORLDS[world].dust);
    if (world === 'earth') return;
    const def = planetDefById(world);
    this.accent.set(def.accent);
    this.colony = new Colony(def, {
      descending: (at, normal) => this.effects.retroflame(at, normal),
      touchdown: (_, normal) => {
        this.effects.touchdown(normal, this.dust);
        audio.touchdown();
      },
    });
    this.globe.add(this.colony);
    this.sync(false);
  }

  /** Aligne la colonie sur la partie ; renvoie le site du bâtiment tout juste posé. */
  sync(animate: boolean): THREE.Vector3 | null {
    if (!this.colony || this.#world === 'earth') return null;
    const { buildings } = game.planets[this.#world];
    if (this.#world === 'mars') this.#body?.setTerraform(Math.min(1, (buildings.converter ?? 0) / TERRAFORM_FULL_COUNT));
    return this.colony.sync(buildings, game.autonomyPct(this.#world), animate);
  }

  #fireRailgun(delta: number): void {
    if (this.#world !== 'moon' || !game.planets.moon.buildings.railgun) return;
    this.#railgun += delta;
    if (this.#railgun < RAILGUN_INTERVAL_S) return;
    this.#railgun = 0;
    const muzzle = this.colony?.muzzle('railgun', 0.6, 0.5, Math.atan2(0.42, 1.15));
    if (muzzle) this.effects.tracer(muzzle.at, muzzle.direction, WARM);
  }
}
