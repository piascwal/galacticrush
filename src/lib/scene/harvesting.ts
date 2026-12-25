// La récolte : ce que déclenche un tap sur la planète, une veine ou une comète.
import * as THREE from 'three';
import { fmt } from '../format';
import { game } from '../state/gameState.svelte';
import { session } from '../state/session.svelte';
import { audio } from '../systems/audio';
import type { Extractor } from './extractor';
import type { FloatingNumbers } from './floatingNumbers';
import { VEIN_COLOR, type Veins } from './veins';
import { WARM, type WorldView } from './worldView';

const HOT = new THREE.Color('#ff8a3c').multiplyScalar(1.6);

export class Harvesting {
  readonly #world: WorldView;
  readonly #veins: Veins;
  readonly #extractor: Extractor;
  readonly #numbers: FloatingNumbers;

  constructor(world: WorldView, veins: Veins, extractor: Extractor, numbers: FloatingNumbers) {
    this.#world = world;
    this.#veins = veins;
    this.#extractor = extractor;
    this.#numbers = numbers;
  }

  /** Tap sur le globe, au point `world` de la scène et (x, y) de l'écran. */
  strike(world: THREE.Vector3, x: number, y: number): void {
    const { globe } = this.#world;
    globe.updateMatrixWorld();
    this.#extract(globe.worldToLocal(world.clone()).normalize(), world, x, y);
  }

  catchComet(): void {
    const bonus = game.startRandomBonus();
    session.notify(bonus.def.name, bonus.def.desc);
    audio.shatter();
    audio.overcharge();
  }

  #extract(normal: THREE.Vector3, world: THREE.Vector3, x: number, y: number): void {
    session.hasTapped = true;
    const vein = this.#veins.strike(normal);
    if (vein.hit === 'broken') {
      this.#breakVein(vein.at!, world, x, y);
      return;
    }
    const result = game.harvest();
    const heat = game.reactor.charge;
    const color = vein.hit === 'cracked' ? VEIN_COLOR : result.mult >= 3 ? HOT : this.#world.accent.clone().lerp(WARM, heat);
    this.#extractor.fire(world, color, result.mult);
    this.#world.effects.impact(vein.at ?? normal, this.#world.dust, color, result.mult);
    this.#numbers.show(`+${fmt(result.value)}`, x, y, result.mult >= 3 ? 'hot' : 'tap');
    if (vein.hit === 'cracked') audio.crack();
    else audio.tap(heat);
    if (result.overchargeStarted) this.#startOvercharge();
  }

  #breakVein(normal: THREE.Vector3, world: THREE.Vector3, x: number, y: number): void {
    const result = game.harvestVein();
    this.#extractor.fire(world, VEIN_COLOR, 4);
    this.#world.effects.burst(normal, VEIN_COLOR);
    this.#numbers.show(`+${fmt(result.value)}`, x, y, 'vein');
    audio.shatter();
    if (result.overchargeStarted) this.#startOvercharge();
  }

  #startOvercharge(): void {
    audio.overcharge();
    const facing = this.#world.globe.worldToLocal(new THREE.Vector3(0, 0, 1)).normalize();
    this.#world.effects.shock(facing, HOT, 0.95, 0.9);
    this.#world.effects.shock(facing, WARM, 0.6, 0.7);
  }
}
