// Orientation de la planète (lacet / tangage), inertie, zoom et mise au point sur un site.
import * as THREE from 'three';

const MAX_PITCH = 1.25;
const IDLE_SPIN = 0.035;
const IDLE_DELAY_S = 4;
const FRICTION = 2.6;
export const ZOOM_MIN = 0.85;
export const ZOOM_MAX = 2.6;
/** Un site mis en avant est présenté au-dessus du centre : on le voit de trois quarts, pas du dessus. */
const FOCUS_ELEVATION = 0.62;

export class PlanetRig {
  yaw = 0;
  pitch = 0.12;
  /** Zoom choisi par le joueur. */
  zoom = 1;
  /** Rapprochement passager pendant une mise au point. */
  closeUp = 1;
  held = false;
  /** Rotation automatique autorisée (coupée pendant les cinématiques). */
  idle = true;
  #vx = 0;
  #vy = 0;
  #calm = 0;
  #target: { yaw: number; pitch: number; closeUp: number; hold: number } | null = null;

  constructor(readonly planet: THREE.Object3D) {}

  turn(dx: number, dy: number): void {
    this.#target = null;
    this.#calm = 0;
    this.yaw += dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, -MAX_PITCH, MAX_PITCH);
  }

  fling(vx: number, vy: number): void {
    this.#vx = THREE.MathUtils.clamp(vx, -9, 9);
    this.#vy = THREE.MathUtils.clamp(vy, -9, 9);
  }

  stop(): void {
    this.#vx = this.#vy = 0;
    this.#target = null;
  }

  zoomBy(factor: number): void {
    this.zoom = THREE.MathUtils.clamp(this.zoom * factor, ZOOM_MIN, ZOOM_MAX);
  }

  /** Amène en douceur un site face au joueur, puis recule. */
  focus(normal: THREE.Vector3, closeUp: number, hold: number): void {
    this.#vx = this.#vy = 0;
    this.#calm = 0;
    this.#target = { ...this.#facing(normal, FOCUS_ELEVATION), closeUp: Math.max(1, closeUp / this.zoom), hold };
  }

  /** Place immédiatement un site à l'élévation voulue (cinématiques). */
  snap(normal: THREE.Vector3, elevation: number): void {
    this.stop();
    Object.assign(this, this.#facing(normal, elevation));
    this.apply();
  }

  #facing(normal: THREE.Vector3, elevation: number): { yaw: number; pitch: number } {
    const yaw = -Math.atan2(normal.x, normal.z);
    const turns = Math.round((this.yaw - yaw) / (Math.PI * 2));
    return { yaw: yaw + turns * Math.PI * 2, pitch: THREE.MathUtils.clamp(Math.asin(normal.y) - elevation, -MAX_PITCH, MAX_PITCH) };
  }

  update(delta: number): void {
    this.#calm += delta;
    const closeUp = this.#target && this.#target.hold > 0 ? this.#target.closeUp : 1;
    this.closeUp += (closeUp - this.closeUp) * (1 - Math.exp(-3.6 * delta));
    if (this.#target) this.#followTarget(delta);
    else if (!this.held) {
      this.yaw += this.#vx * delta;
      this.pitch = THREE.MathUtils.clamp(this.pitch + this.#vy * delta, -MAX_PITCH, MAX_PITCH);
      const damp = Math.exp(-FRICTION * delta);
      this.#vx *= damp;
      this.#vy *= damp;
      if (this.idle && this.#calm > IDLE_DELAY_S) this.yaw += IDLE_SPIN * delta * Math.min(1, this.#calm - IDLE_DELAY_S);
    }
    this.apply();
  }

  #followTarget(delta: number): void {
    const target = this.#target!;
    const ease = 1 - Math.exp(-4.2 * delta);
    this.yaw += (target.yaw - this.yaw) * ease;
    this.pitch += (target.pitch - this.pitch) * ease;
    target.hold -= delta;
    if (target.hold <= 0) this.#target = null;
  }

  apply(): void {
    this.planet.rotation.set(this.pitch, this.yaw, 0, 'XYZ');
  }
}
