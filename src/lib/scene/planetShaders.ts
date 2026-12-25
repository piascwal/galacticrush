import * as THREE from 'three';

/** Direction du soleil, fixe dans la scène : on fait tourner la planète, pas la lumière. */
export const SUN_DIRECTION = new THREE.Vector3(-0.6, 0.42, 0.68).normalize();

export interface GroundUniforms {
  [name: string]: THREE.IUniform;
  uGrain: { value: THREE.Texture | null };
  uGrainStrength: { value: number };
  uAirColor: { value: THREE.Color };
  uAirVeil: { value: number };
  uSun: { value: THREE.Vector3 };
  uTerraform: { value: number };
  uNight: { value: THREE.Texture | null };
}

const GROUND_PARS = `
uniform mat3 normalMatrix;
uniform sampler2D uGrain; uniform sampler2D uNight;
uniform float uGrainStrength; uniform float uAirVeil; uniform float uTerraform;
uniform vec3 uAirColor; uniform vec3 uSun;
varying vec3 vLocal; varying vec3 vWorldN; varying vec3 vWorldP;
vec3 grainNormal(vec3 p, float scale) {
  vec3 w = pow(abs(p), vec3(4.0)); w /= w.x + w.y + w.z;
  vec2 x = texture2D(uGrain, p.zy * scale).xy - 0.5;
  vec2 y = texture2D(uGrain, p.xz * scale).xy - 0.5;
  vec2 z = texture2D(uGrain, p.xy * scale).xy - 0.5;
  return vec3(0.0, x.y, x.x) * w.x + vec3(y.x, 0.0, y.y) * w.y + vec3(z.x, z.y, 0.0) * w.z;
}`;

// Mars se transforme : les basses terres sombres deviennent des mers, le reste verdit.
const TERRAFORM = `
#include <map_fragment>
if (uTerraform > 0.0) {
  float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  float sea = smoothstep(0.17, 0.09, l) * smoothstep(0.15, 0.6, uTerraform);
  float ice = smoothstep(0.55, 0.7, l);
  vec3 green = mix(vec3(0.05, 0.13, 0.035), vec3(0.22, 0.3, 0.1), smoothstep(0.1, 0.35, l));
  float band = smoothstep(0.0, 0.55, uTerraform * 1.3 - abs(vLocal.y) * 0.55 - l * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, green, band * 0.85 * (1.0 - ice));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.07, 0.13), sea);
}`;

const ATMOSPHERE_VEIL = `
float sunAmount = dot(normalize(vWorldN), uSun);
totalEmissiveRadiance += texture2D(uNight, vMapUv).rgb * 1.6 * smoothstep(0.08, -0.18, sunAmount);`;

const RIM = `
{
  vec3 viewDir = normalize(cameraPosition - vWorldP);
  float rim = pow(1.0 - clamp(dot(normalize(vWorldN), viewDir), 0.0, 1.0), 2.6);
  float day = smoothstep(-0.25, 0.45, dot(normalize(vWorldN), uSun));
  outgoingLight = mix(outgoingLight, uAirColor * day * 1.15, clamp((rim + 0.1) * uAirVeil * mix(0.25, 1.0, day), 0.0, 0.94));
}
#include <opaque_fragment>`;

export function patchGround(material: THREE.MeshStandardMaterial, uniforms: GroundUniforms): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal; varying vec3 vWorldN; varying vec3 vWorldP;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocal = position;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        vWorldP = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GROUND_PARS}`)
      .replace('#include <map_fragment>', TERRAFORM)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 grain = grainNormal(vLocal, 5.0) * 0.6 + grainNormal(vLocal, 17.0) * 0.7;
        normal = normalize(normal + normalMatrix * grain * uGrainStrength);`,
      )
      .replace('#include <emissivemap_fragment>', ATMOSPHERE_VEIL)
      .replace('#include <opaque_fragment>', RIM);
  };
}

/** Halo d'air au-delà du limbe : densité selon la distance de passage du regard au centre. */
export function createHaloMaterial(color: string, strength: number, height: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
      uHeight: { value: height },
      uSun: { value: SUN_DIRECTION },
      uCenter: { value: new THREE.Vector3() },
      uRadius: { value: 1 },
    },
    vertexShader: `varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uColor, uSun, uCenter; uniform float uStrength, uHeight, uRadius; varying vec3 vWorld;
      void main() {
        vec3 dir = normalize(vWorld - cameraPosition);
        vec3 toCenter = uCenter - cameraPosition;
        vec3 closest = cameraPosition + dir * dot(toCenter, dir) - uCenter;
        float miss = length(closest) / uRadius;
        float density = exp(-max(miss - 1.0, 0.0) / uHeight) * smoothstep(1.0 + uHeight * 5.5, 1.0 + uHeight * 2.0, miss);
        float day = smoothstep(-0.45, 0.6, dot(normalize(closest), uSun));
        gl_FragColor = vec4(uColor * density * day * uStrength, 1.0);
      }`,
  });
}
