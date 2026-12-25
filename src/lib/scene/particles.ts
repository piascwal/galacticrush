import * as THREE from 'three';

export interface Burst {
  readonly at: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly pull?: THREE.Vector3;
  readonly color: THREE.Color;
  readonly size: number;
  readonly life: number;
  /** Croissance de la taille sur la durée de vie (fumée > 1). */
  readonly swell?: number;
}

/** Réserve de particules animées par la carte graphique : écrire une fois, oublier. */
export class ParticleField extends THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  readonly #capacity: number;
  #cursor = 0;
  #time = 0;

  constructor(capacity: number, additive = true) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['aVelocity', 3],
      ['aPull', 3],
      ['aColor', 3],
      ['aLife', 4],
    ] as const) {
      const attribute = new THREE.BufferAttribute(new Float32Array(capacity * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    super(geometry, createMaterial(additive));
    this.#capacity = capacity;
    this.frustumCulled = false;
  }

  emit(p: Burst): void {
    const i = this.#cursor;
    this.#cursor = (i + 1) % this.#capacity;
    const pull = p.pull ?? ZERO;
    this.#attribute('position').setXYZ(i, p.at.x, p.at.y, p.at.z);
    this.#attribute('aVelocity').setXYZ(i, p.velocity.x, p.velocity.y, p.velocity.z);
    this.#attribute('aPull').setXYZ(i, pull.x, pull.y, pull.z);
    this.#attribute('aColor').setXYZ(i, p.color.r, p.color.g, p.color.b);
    this.#attribute('aLife').setXYZW(i, this.#time, p.life, p.size, p.swell ?? 0.2);
    for (const name of ['position', 'aVelocity', 'aPull', 'aColor', 'aLife']) this.#attribute(name).needsUpdate = true;
  }

  update(delta: number, viewportHeight: number): void {
    this.#time += delta;
    this.material.uniforms.uTime!.value = this.#time;
    this.material.uniforms.uScale!.value = viewportHeight;
  }

  #attribute(name: string): THREE.BufferAttribute {
    return this.geometry.getAttribute(name) as THREE.BufferAttribute;
  }
}

const ZERO = new THREE.Vector3();

function createMaterial(additive: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 } },
    vertexShader: `attribute vec3 aVelocity, aPull, aColor; attribute vec4 aLife; uniform float uTime, uScale;
      varying vec3 vColor; varying float vFade;
      void main() {
        float age = uTime - aLife.x; float t = aLife.y > 0.0 ? age / aLife.y : 2.0;
        vColor = aColor; vFade = t < 1.0 ? pow(1.0 - t, 1.4) * smoothstep(0.0, 0.06, t) : 0.0;
        vec3 p = position + aVelocity * age + 0.5 * aPull * age * age;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = t < 1.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = min(aLife.z * mix(1.0, aLife.w, clamp(t, 0.0, 1.0)) * projectionMatrix[1][1] * uScale * 0.5 / -view.z, 260.0);
      }`,
    fragmentShader: `varying vec3 vColor; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a *= a;
        gl_FragColor = vec4(vColor * ${additive ? 'vFade' : '1.0'}, a * vFade);
      }`,
  });
}
