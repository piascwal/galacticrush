// Voyages entre les mondes : décollage depuis la surface, distorsion, arrivée.
import * as THREE from 'three';
import { rocket } from './models/vehicles';
import { ParticleField } from './particles';
import type { PlanetRig } from './planetRig';
import { BASE_FOV, type Stage } from './stage';
import { Veil, WarpTunnel } from './warp';

export type JourneyKind = 'launch' | 'hop';

export interface JourneyPlan {
  readonly kind: JourneyKind;
  /** Site de décollage dans le repère de la planète de départ. */
  readonly pad: THREE.Vector3;
  readonly tint: string;
  /** Change de monde pendant la distorsion ; l'arrivée attend la fin du chargement. */
  swap(): Promise<void>;
  liftoff(): void;
  warp(): void;
  arrive(): void;
  done(): void;
}

interface Timing {
  readonly depart: number;
  readonly warp: number;
  readonly arrive: number;
}

const TIMINGS: Record<JourneyKind, Timing> = {
  launch: { depart: 5.4, warp: 2.3, arrive: 3.8 },
  hop: { depart: 0.75, warp: 1.15, arrive: 2.4 },
};
const IGNITION_S = 1.3;
const ROCKET_SIZE = 0.17;
const PAD_ELEVATION = 1.12;
const WARP_FOV = 88;
const ARRIVAL_DISTANCE = 90;
const SKIP_SPEED = 5;

const FIRE = new THREE.Color('#ffb25e').multiplyScalar(2.2);
const CORE = new THREE.Color('#fff1d6').multiplyScalar(3);
const SMOKE = new THREE.Color('#b9b2a8');

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number, power: number) => 1 - Math.pow(1 - clamp01(t), power);

type Phase = 'idle' | 'depart' | 'warp' | 'arrive';

export class Journey {
  readonly group = new THREE.Group();
  readonly #tunnel = new WarpTunnel();
  readonly #veil = new Veil();
  readonly #rocket: THREE.Mesh;
  readonly #fire = new ParticleField(900);
  readonly #smoke = new ParticleField(500, false);
  #plan: JourneyPlan | null = null;
  #phase: Phase = 'idle';
  #t = 0;
  #speed = 1;
  #ready = false;
  #ignited = false;
  #climbed = 0;
  readonly #pad = new THREE.Vector3();

  constructor(
    readonly stage: Stage,
    readonly rig: PlanetRig,
    readonly planetSpace: THREE.Object3D,
    hull: THREE.Material,
  ) {
    this.#rocket = new THREE.Mesh(rocket(), hull);
    this.#rocket.scale.setScalar(ROCKET_SIZE);
    this.#rocket.castShadow = true;
    this.#rocket.visible = false;
    this.group.add(this.#rocket, this.#smoke, this.#fire, this.#veil);
    stage.camera.add(this.#tunnel);
    stage.scene.add(stage.camera, this.group);
  }

  get active(): boolean {
    return this.#phase !== 'idle';
  }
  /** Vrai tant que la planète de départ ou d'arrivée doit être dessinée. */
  get planetVisible(): boolean {
    return this.#phase !== 'warp';
  }

  start(plan: JourneyPlan): void {
    this.#plan = plan;
    this.#speed = 1;
    this.#ready = false;
    this.#ignited = false;
    this.#climbed = 0;
    this.#tunnel.tint(plan.tint);
    this.rig.idle = false;
    this.#enter('depart');
    if (plan.kind !== 'launch') return;
    this.rig.zoom = 1;
    this.rig.snap(plan.pad, PAD_ELEVATION);
    this.planetSpace.updateMatrixWorld(true);
    this.#pad.copy(plan.pad).applyMatrix4(this.planetSpace.matrixWorld);
    this.#rocket.visible = true;
  }

  skip(): void {
    this.#speed = SKIP_SPEED;
  }

  #enter(phase: Phase): void {
    this.#phase = phase;
    this.#t = 0;
  }

  update(delta: number, time: number): void {
    const pixels = this.stage.height * this.stage.renderer.getPixelRatio();
    this.#fire.update(delta, pixels);
    this.#smoke.update(delta, pixels);
    const plan = this.#plan;
    if (!plan || !this.active) return;
    const timing = TIMINGS[plan.kind];
    this.#t += delta * this.#speed;
    if (this.#phase === 'depart') {
      if (plan.kind === 'launch') this.#launch(this.#t, delta);
      else this.#pullAway(clamp01(this.#t / timing.depart));
      if (this.#t >= timing.depart) this.#beginWarp(plan);
    } else if (this.#phase === 'warp') {
      this.#fly(clamp01(this.#t / timing.warp), time);
      if (this.#t >= timing.warp && this.#ready) this.#beginArrival(plan);
    } else {
      this.#approach(clamp01(this.#t / timing.arrive), time);
      if (this.#t >= timing.arrive) this.#finish(plan);
    }
  }

  /** Décollage vu du sol, puis la caméra s'arrache avec la fusée. */
  #launch(t: number, delta: number): void {
    const up = this.#pad.clone().normalize();
    const toViewer = new THREE.Vector3(0.35, 0, 1).projectOnPlane(up).normalize();
    const burn = Math.max(0, t - IGNITION_S);
    const height = 0.05 * burn * burn + 0.045 * Math.pow(burn, 3.4);
    if (burn > 0 && !this.#ignited) {
      this.#ignited = true;
      this.#plan!.liftoff();
    }
    const base = this.#pad.clone().addScaledVector(up, 0.012 + height);
    this.#rocket.position.copy(base);
    this.#rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    if (t > IGNITION_S - 0.45) this.#exhaust(base, up, delta, height);

    const camera = this.stage.camera;
    const chase = smooth(clamp01((burn - 0.8) / 2.6));
    camera.position
      .copy(this.#pad)
      .addScaledVector(up, 0.055 + height * (0.35 + chase * 0.5))
      .addScaledVector(toViewer, 0.62 + t * 0.02 + height * 0.42);
    const shake = burn > 0 ? 0.006 * Math.exp(-burn * 0.6) + 0.0018 : 0;
    camera.position.add(new THREE.Vector3().randomDirection().multiplyScalar(shake));
    camera.up
      .copy(up)
      .lerp(new THREE.Vector3(0, 1, 0), 0.4)
      .normalize();
    camera.lookAt(base.addScaledVector(up, ROCKET_SIZE * 0.55 - height * 0.12 * (1 - chase)));
    this.#setFov(THREE.MathUtils.lerp(34, 46, chase));
    this.stage.framing = 0;
    const end = TIMINGS.launch.depart;
    this.#tunnel.set(Math.pow(clamp01((t - end + 0.7) / 0.7), 2) * 0.7, t);
    this.#veil.set(Math.max(clamp01(1 - t / 0.5), Math.pow(clamp01((t - end + 0.35) / 0.35), 2)), t < 1 ? '#000000' : '#dfe9ff');
  }

  #exhaust(base: THREE.Vector3, up: THREE.Vector3, delta: number, height: number): void {
    // les flammes couvrent tout le trajet parcouru depuis l'image précédente : jamais de trous
    const step = height - this.#climbed;
    this.#climbed = height;
    const climb = delta > 0 ? step / delta : 0;
    const count = Math.min(30, Math.ceil(delta * 700));
    for (let i = 0; i < count; i++) {
      const spread = new THREE.Vector3().randomDirection().multiplyScalar(0.05);
      const velocity = up
        .clone()
        .multiplyScalar(climb * 0.82 - 0.35 - Math.random() * 0.35)
        .add(spread);
      const at = base.clone().addScaledVector(up, -Math.random() * (step + 0.012));
      this.#fire.emit({ at, velocity, color: i % 4 ? FIRE : CORE, size: 0.018 + Math.random() * 0.02, life: 0.14 + Math.random() * 0.3 });
    }
    if (height > 0.5) return;
    for (let i = 0; i < 3; i++) {
      const out = new THREE.Vector3().randomDirection().projectOnPlane(up).normalize();
      const velocity = out.multiplyScalar(0.12 + Math.random() * 0.22).addScaledVector(up, Math.random() * 0.05);
      const at = this.#pad.clone().addScaledVector(up, 0.012);
      this.#smoke.emit({
        at,
        velocity,
        pull: velocity.clone().multiplyScalar(-0.4),
        color: SMOKE,
        size: 0.05,
        life: 1.6 + Math.random() * 1.6,
        swell: 5,
      });
    }
  }

  /** Départ express : la planète file derrière nous. */
  #pullAway(t: number): void {
    const camera = this.stage.camera;
    const push = t * t * t;
    camera.position.set(Math.sin(push * 0.9) * 2, push * 0.6, this.stage.fitDistance / (this.rig.zoom * this.rig.closeUp) + push * 26);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    this.#setFov(THREE.MathUtils.lerp(BASE_FOV, 64, push));
    this.stage.framing = 1 - smooth(t);
    this.#tunnel.set(push * 0.8, t);
    this.#veil.set(Math.pow(t, 8), '#dfe9ff');
  }

  #beginWarp(plan: JourneyPlan): void {
    this.#enter('warp');
    this.#rocket.visible = false;
    plan.warp();
    void plan.swap().then(() => {
      this.#ready = true;
    });
  }

  #fly(t: number, time: number): void {
    const camera = this.stage.camera;
    camera.position.set(0, 0, ARRIVAL_DISTANCE);
    camera.up.set(Math.sin(time * 0.8) * 0.25, 1, 0).normalize();
    camera.lookAt(0, 0, 0);
    this.stage.framing = 0;
    this.#setFov(THREE.MathUtils.lerp(WARP_FOV, 70, t));
    this.#tunnel.set(1, time);
    this.#veil.set(Math.max(Math.pow(1 - t, 6), t > 0.9 ? Math.pow((t - 0.9) * 10, 2) * 0.9 : 0), '#eef4ff');
  }

  #beginArrival(plan: JourneyPlan): void {
    this.#enter('arrive');
    this.rig.zoom = 1;
    this.rig.yaw -= 1.5;
    plan.arrive();
  }

  /** Freinage : le monde surgit, la caméra s'enroule autour et se pose à sa place de jeu. */
  #approach(t: number, time: number): void {
    const camera = this.stage.camera;
    const travel = easeOut(t, 5);
    const settle = smooth(clamp01((t - 0.3) / 0.7));
    const distance = THREE.MathUtils.lerp(ARRIVAL_DISTANCE, this.stage.fitDistance, travel);
    const swing = (1 - easeOut(t, 2.6)) * 1.15;
    camera.position.set(Math.sin(swing) * distance, Math.sin(swing * 0.5) * distance * 0.35, Math.cos(swing) * distance);
    camera.up.set(Math.sin(swing) * 0.35, 1, 0).normalize();
    camera.lookAt(0, 0, 0);
    this.#setFov(THREE.MathUtils.lerp(70, BASE_FOV, easeOut(t, 3)));
    this.stage.framing = settle;
    this.rig.yaw += 0.018 * Math.pow(1 - t, 2) * 2.2;
    this.#tunnel.set(Math.pow(1 - clamp01(t / 0.22), 2), time);
    this.#veil.set(Math.pow(1 - clamp01(t / 0.16), 2), '#eef4ff');
  }

  #finish(plan: JourneyPlan): void {
    this.#phase = 'idle';
    this.#plan = null;
    this.rig.idle = true;
    this.stage.framing = 1;
    this.stage.camera.up.set(0, 1, 0);
    this.#tunnel.set(0, 0);
    this.#veil.set(0);
    this.#setFov(BASE_FOV);
    plan.done();
  }

  #setFov(fov: number): void {
    // la matrice de projection est recalculée par `applyFraming`, juste avant le rendu
    this.stage.camera.fov = fov;
  }
}
