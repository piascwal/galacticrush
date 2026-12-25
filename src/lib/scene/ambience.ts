// Vie de la colonie dessinée au sol : lueurs de ville la nuit et panaches de vapeur.
import * as THREE from 'three';
import { SUN_DIRECTION } from './planetShaders';

export interface GlowSpot {
  readonly normal: THREE.Vector3;
  readonly size: number;
}

export interface PlumeSpot {
  readonly base: THREE.Vector3;
  readonly normal: THREE.Vector3;
  readonly height: number;
  readonly width: number;
  readonly color: THREE.Color;
}

const PUFFS = 7;
const MAX_GLOWS = 60;
const MAX_PLUMES = 30;

/** Halos chauds autour des bâtiments, visibles seulement côté nuit. */
export class NightGlow extends THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  constructor(color: string) {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(color) }, uSun: { value: SUN_DIRECTION } },
      vertexShader: `uniform vec3 uSun; varying vec2 vUv; varying float vNight;
        void main() {
          vUv = uv * 2.0 - 1.0;
          vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vNight = smoothstep(0.22, -0.12, dot(normalize(world.xyz), uSun));
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; varying float vNight;
        void main() { float d = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(uColor * d * d * vNight * 0.6, 1.0); }`,
    });
    super(new THREE.PlaneGeometry(1, 1), material, MAX_GLOWS);
    this.count = 0;
    this.frustumCulled = false;
  }

  setSpots(spots: readonly GlowSpot[]): void {
    this.count = Math.min(spots.length, MAX_GLOWS);
    const matrix = new THREE.Matrix4();
    const forward = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < this.count; i++) {
      const { normal, size } = spots[i]!;
      const turn = new THREE.Quaternion().setFromUnitVectors(forward, normal);
      matrix.compose(normal.clone().multiplyScalar(1.004 + size * size * 0.13), turn, new THREE.Vector3(size, size, size));
      this.setMatrixAt(i, matrix);
    }
    this.instanceMatrix.needsUpdate = true;
  }
}

/** Vapeur et geysers : chaque panache est une colonne de bouffées animées par le shader. */
export class PlumeField extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  constructor() {
    const geometry = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));
    const count = MAX_PLUMES * PUFFS;
    for (const [name, size] of [
      ['aBase', 3],
      ['aUp', 3],
      ['aColor', 3],
      ['aShape', 3],
    ] as const) {
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size));
    }
    geometry.instanceCount = 0;
    super(geometry, createPlumeMaterial());
    this.frustumCulled = false;
    this.renderOrder = 4;
  }

  setSpots(spots: readonly PlumeSpot[]): void {
    const used = spots.slice(0, MAX_PLUMES);
    const attribute = (name: string) => this.geometry.getAttribute(name) as THREE.InstancedBufferAttribute;
    used.forEach((spot, s) => {
      for (let p = 0; p < PUFFS; p++) {
        const i = s * PUFFS + p;
        attribute('aBase').setXYZ(i, spot.base.x, spot.base.y, spot.base.z);
        attribute('aUp').setXYZ(i, spot.normal.x * spot.height, spot.normal.y * spot.height, spot.normal.z * spot.height);
        attribute('aColor').setXYZ(i, spot.color.r, spot.color.g, spot.color.b);
        attribute('aShape').setXYZ(i, p / PUFFS + s * 0.37, spot.width, s * 1.3 + p);
      }
    });
    for (const name of ['aBase', 'aUp', 'aColor', 'aShape']) attribute(name).needsUpdate = true;
    this.geometry.instanceCount = used.length * PUFFS;
  }

  update(time: number): void {
    this.material.uniforms.uTime!.value = time;
  }
}

function createPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSun: { value: SUN_DIRECTION } },
    vertexShader: `attribute vec3 aBase, aUp, aColor, aShape; uniform float uTime; uniform vec3 uSun;
      varying vec2 vUv; varying vec4 vTint;
      void main() {
        float t = fract(uTime * 0.28 + aShape.x);
        vUv = uv * 2.0 - 1.0;
        vec3 local = aBase + aUp * (1.0 - pow(1.0 - t, 1.7));
        vec4 world = modelMatrix * vec4(local, 1.0);
        float light = mix(0.12, 1.0, smoothstep(-0.2, 0.35, dot(normalize(world.xyz), uSun)));
        vTint = vec4(aColor * light, smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.5) * 0.5);
        vec4 view = viewMatrix * world;
        float turn = aShape.z + t * 1.5; mat2 r = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
        view.xy += r * position.xy * aShape.y * (0.35 + t * 1.5);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vTint;
      void main() { float d = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(vTint.rgb, vTint.a * d * d * (3.0 - 2.0 * d)); }`,
  });
}
