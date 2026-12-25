// Rendu : renderer, caméra, lumière, post-traitement et qualité adaptative.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createEnvironment } from './materials';
import { SUN_DIRECTION } from './planetShaders';

export type Quality = 'high' | 'medium' | 'low';

interface QualityPreset {
  readonly pixelRatio: number;
  readonly samples: number;
  readonly bloom: boolean;
  readonly shadow: number;
}

const PRESETS: Record<Quality, QualityPreset> = {
  high: { pixelRatio: 2, samples: 4, bloom: true, shadow: 2048 },
  medium: { pixelRatio: 1.5, samples: 2, bloom: true, shadow: 1024 },
  low: { pixelRatio: 1, samples: 0, bloom: false, shadow: 0 },
};
const LOWER: Record<Quality, Quality | null> = { high: 'medium', medium: 'low', low: null };
const SLOW_FRAME_S = 1 / 40;
const SLOW_WINDOW_S = 2.5;
export const BASE_FOV = 32;
/** Place gardée autour de la planète pour les orbites et les bâtiments. */
const FRAME_RADIUS = 1.24;

/** Zone de l'écran laissée libre par l'interface, en pixels CSS. */
export interface FreeArea {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.02, 1500);
  readonly sun = new THREE.DirectionalLight('#fff2df', 3.4);
  width = 1;
  height = 1;
  /** 0 = image plein centre (cinématiques), 1 = planète centrée dans la zone libre. */
  framing = 1;
  quality: Quality = 'high';
  autoQuality = true;

  #composer: EffectComposer | null = null;
  #bloom: UnrealBloomPass | null = null;
  #renderPass: RenderPass | null = null;
  #area: FreeArea = { top: 0, right: 0, bottom: 0, left: 0 };
  #slowTime = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor('#000000');
    this.scene.environment = createEnvironment(this.renderer);

    this.sun.position.copy(SUN_DIRECTION).multiplyScalar(4);
    const shadow = this.sun.shadow;
    Object.assign(shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 1.5, far: 6 });
    shadow.bias = -0.0006;
    shadow.normalBias = 0.004;
    this.scene.add(this.sun, this.sun.target, new THREE.HemisphereLight('#9db8e8', '#1b1410', 0.12));
    this.setQuality('high');
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    const preset = PRESETS[quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    this.renderer.shadowMap.enabled = preset.shadow > 0;
    this.sun.castShadow = preset.shadow > 0;
    this.sun.shadow.mapSize.setScalar(preset.shadow || 512);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.scene.traverse((node) => {
      if (node instanceof THREE.Mesh && node.material instanceof THREE.Material) node.material.needsUpdate = true;
    });
    this.#composer?.dispose();
    this.#composer = preset.bloom ? this.#createComposer(preset.samples) : null;
    this.resize();
  }

  #createComposer(samples: number): EffectComposer {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
    const composer = new EffectComposer(this.renderer, target);
    this.#renderPass = new RenderPass(this.scene, this.camera);
    this.#bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.6, 1.0);
    composer.addPass(this.#renderPass);
    composer.addPass(this.#bloom);
    composer.addPass(new OutputPass());
    return composer;
  }

  setBloom(strength: number): void {
    if (this.#bloom) this.#bloom.strength = strength;
  }

  setFreeArea(area: FreeArea): void {
    this.#area = area;
  }

  resize(): void {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.renderer.setSize(this.width, this.height, false);
    this.#composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.#composer?.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  /** Distance à laquelle la planète remplit la zone libre. */
  get fitDistance(): number {
    const { top, right, bottom, left } = this.#area;
    const free = Math.max(120, Math.min(this.width - left - right, this.height - top - bottom));
    const angle = Math.atan((Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * free) / this.height);
    return FRAME_RADIUS / Math.sin(angle);
  }

  /** Décale l'image pour que l'origine tombe au centre de la zone libre. */
  applyFraming(camera = this.camera): void {
    const { top, right, bottom, left } = this.#area;
    const x = ((right - left) / 2) * this.framing;
    const y = ((bottom - top) / 2) * this.framing;
    camera.setViewOffset(this.width, this.height, x, y, this.width, this.height);
  }

  render(scene = this.scene, camera = this.camera): void {
    if (!this.#composer || !this.#renderPass) {
      this.renderer.render(scene, camera);
      return;
    }
    this.#renderPass.scene = scene;
    this.#renderPass.camera = camera;
    this.#composer.render();
  }

  /** Baisse la qualité d'un cran si l'appareil peine durablement. */
  watchPerformance(delta: number): void {
    if (!this.autoQuality || delta > 0.25) return;
    this.#slowTime = Math.max(0, this.#slowTime + (delta > SLOW_FRAME_S ? delta : -delta * 0.5));
    const lower = LOWER[this.quality];
    if (this.#slowTime < SLOW_WINDOW_S || !lower) return;
    this.#slowTime = 0;
    this.setQuality(lower);
  }

  /** Position écran (pixels CSS) d'un point du monde. */
  toScreen(point: THREE.Vector3, camera: THREE.Camera = this.camera): { x: number; y: number; behind: boolean } {
    const p = point.clone().project(camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height, behind: p.z > 1 };
  }

  /** Rayon partant de la caméra par un point de l'écran. */
  rayAt(x: number, y: number, camera: THREE.Camera = this.camera): THREE.Ray {
    const caster = new THREE.Raycaster();
    caster.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), camera);
    return caster.ray;
  }
}
