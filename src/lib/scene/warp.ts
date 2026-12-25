// Tunnel de distorsion et voile plein écran, partagés par toutes les cinématiques.
import * as THREE from 'three';

const LENGTH = 60;

/** Tube de traînées lumineuses, accroché à la caméra. */
export class WarpTunnel extends THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> {
  constructor() {
    const geometry = new THREE.CylinderGeometry(3, 0.12, LENGTH, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, -LENGTH / 2 + 2);
    super(
      geometry,
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uAmount: { value: 0 }, uTint: { value: new THREE.Color('#8fb8ff') } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uTime, uAmount; uniform vec3 uTint; varying vec2 vUv;
          float hash(float n) { return fract(sin(n * 127.1) * 43758.5); }
          float streaks(float columns, float speed, float len) {
            float column = floor(vUv.x * columns); float seed = hash(column + columns);
            float across = abs(fract(vUv.x * columns) - 0.5) * 2.0;
            float along = fract(vUv.y * 2.0 + uTime * speed * (0.5 + seed) + seed * 7.0);
            return smoothstep(1.0, 0.0, across) * smoothstep(1.0 - len, 0.96, along) * smoothstep(1.0, 0.96, along) * step(0.45, hash(seed * 31.0));
          }
          void main() {
            float light = streaks(90.0, 1.1, 0.5) + streaks(170.0, 1.7, 0.35) * 0.7 + streaks(47.0, 0.7, 0.7) * 0.45;
            float depth = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
            float mist = 0.035 + 0.035 * sin(vUv.x * 25.0 + uTime * 2.0) * sin(vUv.y * 30.0 - uTime * 9.0);
            float heart = smoothstep(0.42, 0.0, vUv.y) * 0.8;
            vec3 color = mix(uTint, vec3(1.0), clamp(light * 0.6, 0.0, 1.0)) * (light * 1.7 * depth + mist * depth) + uTint * heart * 0.6;
            gl_FragColor = vec4(color * uAmount, 1.0);
          }`,
      }),
    );
    this.renderOrder = 50;
    this.frustumCulled = false;
    this.visible = false;
  }

  set(amount: number, time: number): void {
    this.visible = amount > 0.002;
    this.material.uniforms.uAmount!.value = amount;
    this.material.uniforms.uTime!.value = time;
  }

  tint(color: string): void {
    (this.material.uniforms.uTint!.value as THREE.Color).set(color).lerp(new THREE.Color('#8fb8ff'), 0.72);
  }
}

/** Rectangle couvrant l'écran, pour les éclairs et les fondus. */
export class Veil extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  constructor() {
    super(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uColor: { value: new THREE.Color('#ffffff') }, uAlpha: { value: 0 } },
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; void main() { gl_FragColor = vec4(uColor, uAlpha); }',
      }),
    );
    this.renderOrder = 99;
    this.frustumCulled = false;
    this.visible = false;
  }

  set(alpha: number, color: THREE.ColorRepresentation = '#ffffff'): void {
    this.visible = alpha > 0.002;
    this.material.uniforms.uAlpha!.value = Math.min(1, alpha);
    this.material.uniforms.uColor!.value.set(color);
  }
}
