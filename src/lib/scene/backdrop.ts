import * as THREE from 'three';
import type { WorldId } from '../data/types';
import { getGlowTexture } from './materials';
import { SUN_DIRECTION } from './planetShaders';
import { loadTexture } from './textures';
import { WORLDS, type Neighbor } from './worlds';

const SKY_RADIUS = 600;
const NEIGHBOR_DISTANCE = 300;
const STAR_COUNT = 2600;

/** Fond de l'espace : Voie lactée, étoiles, soleil et astre voisin (Terre, Jupiter, Saturne…). */
export class Backdrop extends THREE.Group {
  readonly #stars: THREE.ShaderMaterial;
  readonly #sky: THREE.MeshBasicMaterial;
  readonly #neighbor = new THREE.Group();
  #world: WorldId | null = null;

  constructor() {
    super();
    this.#sky = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, color: '#000000' });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 40, 24), this.#sky);
    sky.rotation.set(0.5, 1.9, 0.75);
    sky.renderOrder = -10;
    void loadTexture('milky-way').then((map) => {
      this.#sky.map = map;
      this.#sky.color.set('#4c5162');
      this.#sky.needsUpdate = true;
    });
    this.#stars = createStarMaterial();
    const stars = new THREE.Points(createStars(), this.#stars);
    stars.renderOrder = -9;
    stars.frustumCulled = false;
    this.add(sky, stars, createSun(), this.#neighbor);
  }

  async setWorld(world: WorldId): Promise<void> {
    if (this.#world === world) return;
    this.#world = world;
    this.#neighbor.clear();
    const neighbor = WORLDS[world].neighbor;
    if (!neighbor) return;
    const body = await createNeighbor(neighbor);
    if (this.#world === world) this.#neighbor.add(body);
  }

  /** `planetAngle` : tangente du rayon apparent de la planète, pour poser l'astre voisin contre son limbe. */
  update(time: number, camera: THREE.Camera, planetAngle = 0): void {
    this.#stars.uniforms.uTime!.value = time;
    this.position.copy(camera.position);
    const neighbor = this.#world && WORLDS[this.#world].neighbor;
    if (!neighbor) return;
    this.#neighbor.visible = planetAngle > 0;
    const [x, y] = neighbor.offset;
    this.#neighbor.position.set(x * planetAngle, y * planetAngle, -1).multiplyScalar(NEIGHBOR_DISTANCE);
    this.#neighbor.scale.setScalar(neighbor.size * planetAngle * NEIGHBOR_DISTANCE);
  }
}

function createStars(): THREE.BufferGeometry {
  const positions = new Float32Array(STAR_COUNT * 3);
  const looks = new Float32Array(STAR_COUNT * 3);
  const colors = new Float32Array(STAR_COUNT * 3);
  const color = new THREE.Color();
  const direction = new THREE.Vector3();
  for (let i = 0; i < STAR_COUNT; i++) {
    direction
      .randomDirection()
      .multiplyScalar(SKY_RADIUS * 0.95)
      .toArray(positions, i * 3);
    const bright = Math.pow(Math.random(), 7);
    looks.set([1.1 + bright * 3.2, 0.25 + bright * 1.6 + Math.random() * 0.2, Math.random() * 6.28], i * 3);
    color.setHSL(Math.random() < 0.7 ? 0.6 : 0.08, Math.random() * 0.5, 0.82).toArray(colors, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aLook', new THREE.BufferAttribute(looks, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function createStarMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
    vertexShader: `attribute vec3 aLook; uniform float uTime, uPixelRatio; varying vec3 vColor; varying float vLight;
      void main() {
        vColor = color;
        vLight = aLook.y * (0.82 + 0.18 * sin(uTime * 1.7 + aLook.z));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aLook.x * uPixelRatio * 1.35;
      }`,
    fragmentShader: `varying vec3 vColor; varying float vLight;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vColor * vLight * pow(max(1.0 - d, 0.0), 1.6), 1.0);
      }`,
  });
}

function glowSprite(color: string, size: number, opacity: number): THREE.Sprite {
  const material = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}

function createSun(): THREE.Group {
  const sun = new THREE.Group();
  sun.add(glowSprite('#ffffff', 46, 1), glowSprite('#ffe2b0', 150, 0.7), glowSprite('#ffb566', 420, 0.22));
  sun.position.copy(SUN_DIRECTION).multiplyScalar(500);
  return sun;
}

async function createNeighbor({ kind }: Neighbor): Promise<THREE.Object3D> {
  const group = new THREE.Group();
  const radius = 1;
  const map = await loadTexture(kind === 'phobos' ? 'moon' : kind);
  const geometry = new THREE.SphereGeometry(radius, 64, 32);
  if (kind === 'phobos') geometry.scale(1.25, 0.9, 1);
  const color = kind === 'phobos' ? '#8d7a6c' : kind === 'earth' ? '#ffffff' : '#d8cfc4';
  const body = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, color, roughness: 1, envMapIntensity: 0 }));
  body.rotation.set(0.15, 2.4, 0.2);
  group.add(body);
  if (kind === 'saturn') group.add(createRings(radius));
  if (kind === 'earth') group.add(glowSprite('#5f9dff', radius * 3.1, 0.28));
  return group;
}

/** Anneaux de Saturne : bandes et division de Cassini, avec l'ombre de la planète. */
function createRings(radius: number): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uRadius: { value: radius }, uSun: { value: SUN_DIRECTION } },
    vertexShader: `varying vec3 vPos; varying vec3 vRel;
      void main() { vPos = position; vRel = mat3(modelMatrix) * position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uRadius; uniform vec3 uSun; varying vec3 vPos; varying vec3 vRel;
      float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }
      float bands(float r) { float i = floor(r); return mix(hash(i), hash(i + 1.0), smoothstep(0.0, 1.0, fract(r))); }
      void main() {
        float r = length(vPos.xy) / uRadius;
        float a = smoothstep(1.24, 1.3, r) * smoothstep(2.27, 2.22, r);
        a *= 0.45 + 0.4 * bands(r * 38.0) + 0.2 * bands(r * 120.0);
        a *= mix(0.35, 1.0, smoothstep(1.48, 1.56, r)) * (1.0 - 0.92 * smoothstep(1.94, 1.96, r) * smoothstep(2.04, 2.02, r));
        float along = dot(vRel, uSun);
        float shadow = along < 0.0 ? smoothstep(0.97, 1.03, length(vRel - uSun * along) / uRadius) : 1.0;
        gl_FragColor = vec4(mix(vec3(0.42, 0.35, 0.27), vec3(0.85, 0.76, 0.62), bands(r * 21.0)) * shadow, a);
      }`,
  });
  const rings = new THREE.Mesh(new THREE.RingGeometry(radius * 1.2, radius * 2.3, 128, 1), material);
  rings.rotation.set(1.28, 0.32, 0);
  return rings;
}
