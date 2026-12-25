// Carte du système : les mondes en 3D le long de la route, avec leurs liaisons.
import * as THREE from 'three';
import { PLANET_DEFS } from '../data/planets';
import type { PlanetId } from '../data/types';
import { Backdrop } from './backdrop';
import { getGlowTexture } from './materials';
import { PlanetBody } from './planetBody';
import { SUN_DIRECTION } from './planetShaders';
import type { Stage } from './stage';
import { WORLDS } from './worlds';

export interface MapNode {
  readonly unlocked: boolean;
  readonly autonomy: number;
}

export interface MapLabel {
  readonly id: PlanetId;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

const LINK_POINTS = 48;
const ENTER_S = 1.1;
const PICK_MARGIN_PX = 26;

interface Entry {
  readonly id: PlanetId;
  readonly body: PlanetBody;
  readonly halo: THREE.Sprite;
  readonly at: THREE.Vector3;
}

export class SystemMap {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 1500);
  readonly #backdrop = new Backdrop();
  readonly #links = new THREE.Group();
  readonly #entries: Entry[] = [];
  #loading: Promise<void> | null = null;
  #portrait: boolean | null = null;
  #enter = 0;
  #from: PlanetId = 'moon';
  /** Mise en scène de victoire : tous les liens s'embrasent, la caméra s'éloigne. */
  celebrate = 0;

  constructor(environment: THREE.Texture | null) {
    this.scene.environment = environment;
    const sun = new THREE.DirectionalLight('#fff2df', 3.2);
    sun.position.copy(SUN_DIRECTION).multiplyScalar(10);
    this.scene.add(sun, new THREE.HemisphereLight('#9db8e8', '#1b1410', 0.2), this.#backdrop, this.#links);
  }

  load(): Promise<void> {
    this.#loading ??= Promise.all(
      PLANET_DEFS.map(async (def): Promise<Entry> => {
        const body = await PlanetBody.load(def.id, 64);
        const material = new THREE.SpriteMaterial({
          map: getGlowTexture(),
          color: def.accent,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0,
        });
        return { id: def.id, body, halo: new THREE.Sprite(material), at: new THREE.Vector3() };
      }),
    ).then((entries) => {
      for (const entry of entries) {
        entry.halo.renderOrder = -1;
        this.scene.add(entry.body, entry.halo);
        this.#entries.push(entry);
      }
      this.#portrait = null;
    });
    return this.#loading;
  }

  open(from: PlanetId): void {
    this.#from = from;
    this.#enter = 0;
    this.celebrate = 0;
  }

  #layout(portrait: boolean): void {
    if (this.#portrait === portrait) return;
    this.#portrait = portrait;
    this.#entries.forEach((entry, i) => {
      const t = i / (PLANET_DEFS.length - 1) - 0.5;
      const wave = Math.sin(i * 2.2 + 0.7);
      entry.at.set(portrait ? wave * 0.85 : t * 10.4, portrait ? t * 7.6 : wave * 0.95, Math.cos(i * 1.7) * 0.8);
      entry.body.position.copy(entry.at);
      entry.body.scale.setScalar(WORLDS[entry.id].mapSize);
      entry.halo.position.copy(entry.at);
      entry.halo.scale.setScalar(WORLDS[entry.id].mapSize * 4.4);
    });
    this.#links.clear();
    this.#entries.slice(1).forEach((entry, i) => this.#links.add(createLink(this.#entries[i]!.at, entry.at, portrait)));
  }

  update(delta: number, time: number, stage: Stage, nodes: Record<PlanetId, MapNode>, selected: PlanetId): MapLabel[] {
    this.#layout(stage.width < stage.height);
    this.#enter = Math.min(1, this.#enter + delta / ENTER_S);
    this.#moveCamera(stage, time);
    this.#entries.forEach((entry, i) => {
      const node = nodes[entry.id];
      entry.body.rotation.y += delta * 0.12;
      entry.body.update(delta);
      entry.body.ground.material.color.setScalar(WORLDS[entry.id].albedo * (node.unlocked ? 1 : 0.16));
      const wanted = (entry.id === selected ? 0.34 + Math.sin(time * 2.6) * 0.06 : 0.05) + this.celebrate * 0.4;
      entry.halo.material.opacity += (wanted - entry.halo.material.opacity) * Math.min(1, delta * 6);
      const link = this.#links.children[i - 1] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> | undefined;
      if (link) {
        link.material.uniforms.uTime!.value = time;
        link.material.uniforms.uOpen!.value = node.unlocked ? 1 + this.celebrate * 2 : 0;
        link.material.uniforms.uScale!.value = stage.height * stage.renderer.getPixelRatio();
      }
    });
    this.#backdrop.update(time, this.camera);
    return this.#entries.map(({ id, at }) => this.#label(id, at, stage));
  }

  #moveCamera(stage: Stage, time: number): void {
    const portrait = !!this.#portrait;
    const aspect = stage.width / stage.height;
    const half = Math.tan(THREE.MathUtils.degToRad(16));
    const overview =
      Math.max((portrait ? 6.9 : 3.6) / half, (portrait ? 2.1 : 6.6) / (half * aspect)) * (1 + this.celebrate * (portrait ? 0.3 : 0.25));
    const ease = 1 - Math.pow(1 - this.#enter, 4);
    const start = this.#entries.find((e) => e.id === this.#from)?.at ?? new THREE.Vector3();
    const close = stage.fitDistance * WORLDS[this.#from].mapSize;
    // La victoire centre la route entre le titre et la fiche ; la carte la remonte au-dessus de la mission.
    const lift = portrait ? THREE.MathUtils.lerp(-1.55, -0.3, this.celebrate) : -0.55;
    const focus = start
      .clone()
      .multiplyScalar(1 - ease)
      .add(new THREE.Vector3(0, lift * ease, 0));
    const orbit = this.celebrate * Math.sin(time * 0.15) * 0.4;
    const distance = THREE.MathUtils.lerp(close, overview, ease);
    this.camera.position.set(focus.x + Math.sin(orbit) * distance, focus.y, Math.cos(orbit) * distance + start.z * (1 - ease));
    this.camera.lookAt(focus.x, focus.y, start.z * (1 - ease));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  #label(id: PlanetId, at: THREE.Vector3, stage: Stage): MapLabel {
    const center = stage.toScreen(at, this.camera);
    const size = WORLDS[id].mapSize;
    const radius = (size / this.camera.position.distanceTo(at) / Math.tan(THREE.MathUtils.degToRad(16))) * (stage.height / 2);
    return { id, x: center.x, y: center.y, radius };
  }

  pick(x: number, y: number, stage: Stage): PlanetId | null {
    const hits = this.#entries
      .map(({ id, at }) => this.#label(id, at, stage))
      .map((label) => ({ id: label.id, gap: Math.hypot(label.x - x, label.y - y) - label.radius }))
      .filter((h) => h.gap < PICK_MARGIN_PX)
      .sort((a, b) => a.gap - b.gap);
    return hits[0]?.id ?? null;
  }
}

/** Liaison en pointillés : des points de lumière coulent d'un monde à l'autre quand la route est ouverte. */
function createLink(from: THREE.Vector3, to: THREE.Vector3, portrait: boolean): THREE.Points {
  const middle = from
    .clone()
    .add(to)
    .multiplyScalar(0.5)
    .add(portrait ? new THREE.Vector3(0.5, 0, 0.6) : new THREE.Vector3(0, 0.6, 0.6));
  const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
  const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(LINK_POINTS));
  geometry.setAttribute(
    'aT',
    new THREE.Float32BufferAttribute(
      Array.from({ length: LINK_POINTS + 1 }, (_, i) => i / LINK_POINTS),
      1,
    ),
  );
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uScale: { value: 800 } },
    vertexShader: `attribute float aT; uniform float uTime, uOpen, uScale; varying float vLight;
      void main() {
        float flow = pow(fract(aT * 3.0 - uTime * 0.35), 6.0);
        vLight = uOpen > 0.0 ? (0.28 + flow * 1.5) * uOpen : 0.16;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = (0.05 + flow * 0.05 * step(0.5, uOpen)) * projectionMatrix[1][1] * uScale * 0.5 / -view.z;
      }`,
    fragmentShader: `varying float vLight;
      void main() { float d = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * vLight * d, 1.0); }`,
  });
  const link = new THREE.Points(geometry, material);
  link.frustumCulled = false;
  return link;
}
