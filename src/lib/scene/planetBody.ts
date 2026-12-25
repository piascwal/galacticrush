import * as THREE from 'three';
import type { WorldId } from '../data/types';
import { loadTexture } from './textures';
import { WORLDS } from './worlds';
import { createHaloMaterial, patchGround, SUN_DIRECTION, type GroundUniforms } from './planetShaders';

const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
BLACK.needsUpdate = true;
const CLOUD_ALTITUDE = 1.012;
const HALO_REACH = 6;

/** Un monde en 3D : sol cartographié, relief, nuages et atmosphère. Rayon 1. */
export class PlanetBody extends THREE.Group {
  readonly ground: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  readonly #uniforms: GroundUniforms;
  readonly #clouds: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  readonly #halo: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> | null;
  readonly #baseClouds: number;

  private constructor(
    world: WorldId,
    maps: Record<'color' | 'normal' | 'grain' | 'clouds', THREE.Texture>,
    night: THREE.Texture,
    detail: number,
  ) {
    super();
    const visual = WORLDS[world];
    const air = visual.atmosphere;
    this.#uniforms = {
      uGrain: { value: maps.grain },
      uGrainStrength: { value: visual.grain },
      uAirColor: { value: new THREE.Color(air?.color ?? '#000000') },
      uAirVeil: { value: air?.veil ?? 0 },
      uSun: { value: SUN_DIRECTION },
      uTerraform: { value: 0 },
      uNight: { value: night },
    };
    const material = new THREE.MeshStandardMaterial({
      map: maps.color,
      normalMap: maps.normal,
      color: new THREE.Color().setScalar(visual.albedo),
      normalScale: new THREE.Vector2(visual.normalScale, visual.normalScale),
      roughness: visual.roughness,
      metalness: 0,
      envMapIntensity: 0.25,
    });
    patchGround(material, this.#uniforms);
    this.ground = new THREE.Mesh(new THREE.SphereGeometry(1, detail, detail / 2), material);
    this.ground.receiveShadow = true;

    this.#baseClouds = visual.clouds;
    this.#clouds = new THREE.Mesh(
      new THREE.SphereGeometry(CLOUD_ALTITUDE, 72, 36),
      new THREE.MeshStandardMaterial({ alphaMap: maps.clouds, transparent: true, opacity: visual.clouds, depthWrite: false, roughness: 1 }),
    );
    if (world === 'titan') this.#clouds.material.color.set('#ffcf8a');
    this.#clouds.visible = visual.clouds > 0;
    this.add(this.ground, this.#clouds);

    this.#halo = air
      ? new THREE.Mesh(new THREE.SphereGeometry(1 + air.height * HALO_REACH, 64, 32), createHaloMaterial(air.color, air.halo, air.height))
      : null;
    if (this.#halo) this.add(this.#halo);
  }

  static async load(world: WorldId, detail = 160): Promise<PlanetBody> {
    const [color, normal, grain, clouds, night] = await Promise.all([
      loadTexture(world),
      loadTexture(`${world}-n`, false),
      loadTexture('grain-n', false),
      loadTexture('clouds', false),
      world === 'earth' ? loadTexture('earth-lights') : BLACK,
    ]);
    grain.wrapT = THREE.RepeatWrapping;
    return new PlanetBody(world, { color, normal, grain, clouds }, night, detail);
  }

  /** 0 = monde d'origine, 1 = entièrement transformé (mers, végétation, nuages). */
  setTerraform(amount: number): void {
    this.#uniforms.uTerraform.value = amount;
    this.#uniforms.uAirVeil.value = Math.max(this.#uniforms.uAirVeil.value, amount * 0.55);
    if (amount > 0) this.#uniforms.uAirColor.value.set('#ffb48a').lerp(new THREE.Color('#7fb8ff'), amount);
    this.#clouds.material.opacity = Math.max(this.#baseClouds, amount * 0.75);
    this.#clouds.visible = this.#clouds.material.opacity > 0.02;
  }

  update(delta: number): void {
    this.#clouds.rotation.y += delta * 0.006;
    if (!this.#halo) return;
    this.getWorldPosition(this.#halo.material.uniforms.uCenter!.value as THREE.Vector3);
    this.#halo.material.uniforms.uRadius!.value = this.getWorldScale(new THREE.Vector3()).x;
  }

  override dispose(): void {
    for (const mesh of [this.ground, this.#clouds, this.#halo]) {
      mesh?.geometry.dispose();
      mesh?.material.dispose();
    }
  }
}
