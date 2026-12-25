import * as THREE from 'three';
import { SUN_DIRECTION } from './planetShaders';

/** Les lumières d'un bâtiment restent discrètes au soleil et s'allument à la nuit tombée. */
const DIM_BY_DAY = `
#ifdef USE_INSTANCING
  vec3 place = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vSurface.z *= mix(0.2, 1.0, smoothstep(0.3, -0.1, dot(normalize(place), vec3(${SUN_DIRECTION.toArray().join(', ')}))));
#endif`;

/** Matériau PBR unique des bâtiments : lit rugosité, métal et lumière dans `aSurface`. */
export function createHullMaterial(glow = 1, dimByDay = true): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.9 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSurface;\nvarying vec3 vSurface;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSurface = aSurface;
        ${dimByDay ? DIM_BY_DAY : ''}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurface;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * vSurface.z * ${glow.toFixed(2)};`);
  };
  return material;
}

export function createGlassMaterial(color = '#bfe6ff'): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.06,
    metalness: 0.2,
    transparent: true,
    opacity: 0.28,
    envMapIntensity: 1.6,
    depthWrite: false,
  });
}

/** Ciel de studio très sombre avec un soleil et un reflet : donne vie aux métaux. */
export function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(10, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader:
        'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          vec3 c = mix(vec3(0.03, 0.035, 0.05), vec3(0.14, 0.16, 0.2), smoothstep(-0.2, 0.9, d.y));
          c += vec3(6.0, 5.6, 5.0) * smoothstep(0.93, 0.985, dot(d, normalize(vec3(-0.6, 0.5, 0.62))));
          c += vec3(0.35, 0.5, 0.8) * smoothstep(0.6, 1.0, dot(d, normalize(vec3(0.9, 0.1, -0.3))));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  scene.add(sky);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  return target.texture;
}

let glowTexture: THREE.Texture | null = null;

/** Halo doux partagé par toutes les particules et les lueurs. */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,.55)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,.12)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}
