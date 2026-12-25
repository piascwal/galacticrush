// Effets ponctuels attachés à la planète : poussière, ondes de choc, rétrofusées.
import * as THREE from 'three';
import { ParticleField } from './particles';

const SHOCK_POOL = 10;

interface Shock {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  age: number;
  life: number;
  size: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const FORWARD = new THREE.Vector3(0, 0, 1);

export class Effects extends THREE.Group {
  readonly #sparks = new ParticleField(900);
  readonly #dust = new ParticleField(500, false);
  readonly #shocks: Shock[] = [];
  #nextShock = 0;
  #flameClock = 0;

  constructor() {
    super();
    this.#sparks.renderOrder = 6;
    this.#dust.renderOrder = 5;
    this.add(this.#dust, this.#sparks);
    const geometry = new THREE.PlaneGeometry(2, 2);
    for (let i = 0; i < SHOCK_POOL; i++) {
      const material = createShockMaterial();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.#shocks.push({ mesh, age: 0, life: 1, size: 1 });
      this.add(mesh);
    }
  }

  /** Impact d'extraction : étincelles, éclats de sol et onde. `power` 1 à 4. */
  impact(normal: THREE.Vector3, dust: THREE.Color, light: THREE.Color, power: number): void {
    const at = normal.clone().multiplyScalar(1.005);
    const gravity = normal.clone().multiplyScalar(-1.1);
    for (let i = 0; i < 5 + power * 3; i++) {
      this.#sparks.emit({
        at,
        velocity: scatter(normal, 0.7, rand(0.25, 0.6)),
        pull: gravity,
        color: light,
        size: rand(0.014, 0.03),
        life: rand(0.35, 0.8),
      });
    }
    for (let i = 0; i < 4 + power; i++) {
      this.#dust.emit({
        at,
        velocity: scatter(normal, 0.8, rand(0.08, 0.28)),
        pull: gravity,
        color: dust,
        size: rand(0.04, 0.08),
        life: rand(0.6, 1.1),
        swell: 2,
      });
    }
    this.shock(normal, light, 0.09 + power * 0.03, 0.45);
  }

  /** Filon brisé ou étape franchie : gerbe généreuse. */
  burst(normal: THREE.Vector3, light: THREE.Color, amount = 60): void {
    const at = normal.clone().multiplyScalar(1.03);
    const gravity = normal.clone().multiplyScalar(-0.5);
    for (let i = 0; i < amount; i++) {
      this.#sparks.emit({
        at,
        velocity: scatter(normal, 0.9, rand(0.2, 0.9)),
        pull: gravity,
        color: light,
        size: rand(0.02, 0.055),
        life: rand(0.7, 1.7),
      });
    }
    this.shock(normal, light, 0.42, 0.9);
    this.shock(normal, light, 0.22, 0.6);
  }

  retroflame(at: THREE.Vector3, normal: THREE.Vector3): void {
    if (this.#flameClock > 0) return;
    for (let i = 0; i < 2; i++) {
      const velocity = scatter(normal, 0.18, -rand(0.4, 0.7));
      this.#sparks.emit({ at, velocity, color: FLAME, size: rand(0.03, 0.05), life: rand(0.16, 0.3) });
    }
  }

  touchdown(normal: THREE.Vector3, dust: THREE.Color): void {
    const at = normal.clone().multiplyScalar(1.008);
    for (let i = 0; i < 22; i++) {
      const velocity = scatter(normal, 1, 1)
        .projectOnPlane(normal)
        .normalize()
        .multiplyScalar(rand(0.12, 0.3))
        .addScaledVector(normal, rand(0.01, 0.07));
      this.#dust.emit({
        at,
        velocity,
        pull: velocity.clone().multiplyScalar(-0.7),
        color: dust,
        size: rand(0.05, 0.1),
        life: rand(0.8, 1.5),
        swell: 2.4,
      });
    }
    this.shock(normal, FLAME, 0.2, 0.55);
  }

  /** Projectile de catapulte quittant le sol. */
  tracer(from: THREE.Vector3, direction: THREE.Vector3, color: THREE.Color): void {
    for (let i = 0; i < 14; i++) {
      const at = from.clone().addScaledVector(direction, i * 0.012);
      this.#sparks.emit({ at, velocity: direction.clone().multiplyScalar(1.9), color, size: 0.03 - i * 0.0012, life: 0.9 });
    }
  }

  shock(normal: THREE.Vector3, color: THREE.Color, size: number, life: number): void {
    const shock = this.#shocks[this.#nextShock]!;
    this.#nextShock = (this.#nextShock + 1) % SHOCK_POOL;
    Object.assign(shock, { age: 0, life, size });
    shock.mesh.visible = true;
    (shock.mesh.material.uniforms.uColor!.value as THREE.Color).copy(color);
    shock.mesh.position.copy(normal).multiplyScalar(1.006 + size * size * 0.5);
    shock.mesh.quaternion.setFromUnitVectors(FORWARD, normal);
  }

  update(delta: number, viewportHeight: number): void {
    this.#flameClock = this.#flameClock > 0 ? this.#flameClock - delta : 1 / 60;
    this.#sparks.update(delta, viewportHeight);
    this.#dust.update(delta, viewportHeight);
    for (const shock of this.#shocks) {
      if (!shock.mesh.visible) continue;
      shock.age += delta;
      const t = shock.age / shock.life;
      shock.mesh.visible = t < 1;
      shock.mesh.scale.setScalar(shock.size * (1 - Math.pow(1 - Math.min(t, 1), 3)) + 0.001);
      shock.mesh.material.uniforms.uAlpha!.value = Math.pow(Math.max(0, 1 - t), 1.6) * 0.9;
    }
  }
}

const FLAME = new THREE.Color('#ffb060').multiplyScalar(2);

/** Direction aléatoire autour d'une normale (`spread` 0 = droit, 1 = demi-sphère). */
function scatter(normal: THREE.Vector3, spread: number, speed: number): THREE.Vector3 {
  const random = new THREE.Vector3().randomDirection();
  if (random.dot(normal) < 0) random.negate();
  return normal
    .clone()
    .lerp(random, spread * 0.75)
    .normalize()
    .multiplyScalar(speed);
}

/** Onde : front lumineux fin suivi d'une traîne qui s'éteint vers le centre. */
function createShockMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 } },
    vertexShader:
      'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float front = smoothstep(1.0, 0.95, r) * smoothstep(0.84, 0.95, r);
        float trail = smoothstep(0.95, 0.4, 1.35 - r) * step(r, 0.95) * 0.28;
        gl_FragColor = vec4(uColor * (front + trail) * uAlpha, 1.0);
      }`,
  });
}
