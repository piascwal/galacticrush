// Le vaisseau du joueur : en vol stationnaire près de la planète, il tire son
// faisceau d'extraction exactement là où l'on tape.
import * as THREE from 'three';
import { extractor } from './models/vehicles';

const HOME = new THREE.Vector3(0.66, 0.92, 0.82);
const SIZE = 0.2;
const NOZZLE = new THREE.Vector3(0, -0.42 * SIZE, 0);
const BEAM_S = 0.16;
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

export class Extractor extends THREE.Group {
  readonly #ship: THREE.Mesh;
  readonly #beam: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  readonly #aim = new THREE.Quaternion();
  readonly #target = new THREE.Vector3();
  #beamLeft = 0;
  #recoil = 0;
  #presence = 1;

  constructor(hull: THREE.Material) {
    super();
    this.#ship = new THREE.Mesh(extractor(), hull);
    this.#ship.scale.setScalar(SIZE);
    this.#ship.position.copy(HOME);
    this.#beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), createBeamMaterial());
    this.#beam.visible = false;
    this.#beam.renderOrder = 7;
    this.add(this.#ship, this.#beam);
    this.#aim.setFromUnitVectors(DOWN, HOME.clone().negate().normalize());
    this.#ship.quaternion.copy(this.#aim);
  }

  fire(worldPoint: THREE.Vector3, color: THREE.Color, power: number): void {
    this.#target.copy(worldPoint);
    this.#aim.setFromUnitVectors(DOWN, worldPoint.clone().sub(this.#ship.position).normalize());
    this.#ship.quaternion.slerp(this.#aim, 0.7);
    this.#beam.material.uniforms.uColor!.value.copy(color);
    this.#beam.material.uniforms.uPower!.value = 0.8 + power * 0.45;
    this.#beam.scale.x = this.#beam.scale.z = 0.007 + power * 0.0025;
    this.#beamLeft = BEAM_S;
    this.#recoil = 1;
  }

  /** 1 = en poste, 0 = parti (cinématiques). */
  setPresence(presence: number): void {
    this.#presence = presence;
  }

  update(delta: number, time: number): void {
    this.visible = this.#presence > 0.01;
    if (!this.visible) return;
    this.#recoil *= Math.exp(-9 * delta);
    const drift = new THREE.Vector3(Math.sin(time * 0.7) * 0.012, Math.sin(time * 1.1) * 0.016, Math.cos(time * 0.6) * 0.012);
    const away = HOME.clone().normalize();
    this.#ship.position
      .copy(HOME)
      .add(drift)
      .addScaledVector(away, this.#recoil * 0.02 + (1 - this.#presence) * 1.6);
    this.#ship.quaternion.slerp(this.#aim, 1 - Math.exp(-14 * delta));
    this.#updateBeam(delta, time);
  }

  #updateBeam(delta: number, time: number): void {
    this.#beamLeft -= delta;
    this.#beam.visible = this.#beamLeft > 0;
    if (!this.#beam.visible) return;
    const from = NOZZLE.clone().applyQuaternion(this.#ship.quaternion).add(this.#ship.position);
    const length = from.distanceTo(this.#target);
    this.#beam.position.copy(from).add(this.#target).multiplyScalar(0.5);
    this.#beam.quaternion.setFromUnitVectors(UP, from.sub(this.#target).normalize());
    this.#beam.scale.y = length;
    this.#beam.material.uniforms.uFade!.value = Math.max(0, this.#beamLeft / BEAM_S);
    this.#beam.material.uniforms.uTime!.value = time;
  }
}

function createBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Vers le bas du globe, la ligne droite couperait la croûte : le faisceau reste entier à l'écran.
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color() }, uFade: { value: 0 }, uPower: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() { vUv = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-view.xyz); gl_Position = projectionMatrix * view; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uFade, uPower, uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        // Un tube si fin est extrapolé hors de ses triangles : sans ces bornes, la lueur sature tout l'écran.
        float facing = clamp(abs(dot(normalize(vN + 1e-5), normalize(vV))), 1e-3, 1.0);
        float core = pow(facing, 2.5);
        float pulse = 0.75 + 0.25 * sin(vUv.y * 40.0 + uTime * 70.0);
        gl_FragColor = vec4((uColor * core + vec3(pow(core, 5.0))) * pulse * uFade * uPower, 1.0);
      }`,
  });
}
