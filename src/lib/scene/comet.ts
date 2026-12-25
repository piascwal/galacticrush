// Comète : traverse l'écran devant la planète ; la toucher déclenche un bonus cosmique.
import * as THREE from 'three';
import { COMET_HIT_RADIUS_PX, COMET_MAX_DELAY_S, COMET_MIN_DELAY_S } from '../data/bonuses';
import { getGlowTexture } from './materials';
import { ParticleField } from './particles';
import type { Stage } from './stage';

const FLIGHT_S = 5.5;
const DEPTH_IN_FRONT = 1.7;
const TAIL_COLOR = new THREE.Color('#8fd4ff');
const CORE_COLOR = new THREE.Color('#ffffff');

export class Comet extends THREE.Group {
  readonly #core: THREE.Group;
  readonly #tail = new ParticleField(420);
  readonly #from = new THREE.Vector3();
  readonly #to = new THREE.Vector3();
  #wait = COMET_MIN_DELAY_S;
  #progress = -1;

  constructor() {
    super();
    this.#core = createCore();
    this.#core.visible = false;
    this.add(this.#core, this.#tail);
  }

  get flying(): boolean {
    return this.#progress >= 0;
  }

  launch(stage: Stage): void {
    const distance = stage.camera.position.length() - DEPTH_IN_FRONT;
    const side = Math.random() < 0.5 ? 1 : -1;
    const margin = 90;
    const pick = (x: number, y: number) => stage.rayAt(x, y).at(distance, new THREE.Vector3());
    const top = stage.height * (0.14 + Math.random() * 0.12);
    const bottom = stage.height * (0.4 + Math.random() * 0.14);
    this.#from.copy(pick(side > 0 ? -margin : stage.width + margin, top));
    this.#to.copy(pick(side > 0 ? stage.width + margin : -margin, bottom));
    this.#progress = 0;
    this.#core.visible = true;
  }

  /** @returns la position de la comète si le tap l'attrape. */
  catchAt(x: number, y: number, stage: Stage): THREE.Vector3 | null {
    if (!this.flying) return null;
    const screen = stage.toScreen(this.#core.position);
    if (Math.hypot(screen.x - x, screen.y - y) > COMET_HIT_RADIUS_PX) return null;
    const at = this.#core.position.clone();
    for (let i = 0; i < 70; i++) {
      const velocity = new THREE.Vector3().randomDirection().multiplyScalar(0.2 + Math.random() * 1.1);
      this.#tail.emit({ at, velocity, color: i % 3 ? TAIL_COLOR : CORE_COLOR, size: 0.05, life: 0.6 + Math.random() * 0.8 });
    }
    this.#rest();
    return at;
  }

  #rest(): void {
    this.#progress = -1;
    this.#core.visible = false;
    this.#wait = COMET_MIN_DELAY_S + Math.random() * (COMET_MAX_DELAY_S - COMET_MIN_DELAY_S);
  }

  update(delta: number, stage: Stage, active: boolean): void {
    this.#tail.update(delta, stage.height * stage.renderer.getPixelRatio());
    if (!this.flying) {
      if (!active) return;
      this.#wait -= delta;
      if (this.#wait <= 0) this.launch(stage);
      return;
    }
    this.#progress += delta / FLIGHT_S;
    if (this.#progress >= 1) {
      this.#rest();
      return;
    }
    this.#core.position.lerpVectors(this.#from, this.#to, this.#progress);
    this.#core.rotation.z += delta * 2;
    const back = this.#from.clone().sub(this.#to).normalize();
    for (let i = 0; i < 3; i++) {
      const velocity = back
        .clone()
        .multiplyScalar(0.25 + Math.random() * 0.3)
        .add(new THREE.Vector3().randomDirection().multiplyScalar(0.035));
      this.#tail.emit({
        at: this.#core.position,
        velocity,
        color: TAIL_COLOR,
        size: 0.05 + Math.random() * 0.05,
        life: 1 + Math.random() * 0.9,
        swell: 0.4,
      });
    }
  }
}

function createCore(): THREE.Group {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.028, 1),
    new THREE.MeshStandardMaterial({ color: '#cfe9ff', emissive: '#9fd8ff', emissiveIntensity: 1.6, flatShading: true }),
  );
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getGlowTexture(), color: '#a8dcff', blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glow.scale.setScalar(0.3);
  return group.add(rock, glow);
}
