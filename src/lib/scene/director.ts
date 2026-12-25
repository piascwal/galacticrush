// Chef d'orchestre : relie la partie (état, règles) à la scène 3D, au son et à l'interface.
import * as THREE from 'three';
import { planetDefById, PLANET_DEFS } from '../data/planets';
import type { PlanetId } from '../data/types';
import type { PurchaseResult } from '../state/gameState.svelte';
import { game } from '../state/gameState.svelte';
import { session } from '../state/session.svelte';
import { audio } from '../systems/audio';
import { Comet } from './comet';
import { Extractor } from './extractor';
import { FloatingNumbers } from './floatingNumbers';
import { bindGestures } from './gestures';
import { Harvesting } from './harvesting';
import { Journey, type JourneyKind } from './journey';
import { FRONT } from './layout';
import { createHullMaterial } from './materials';
import { PlanetRig } from './planetRig';
import { Stage, type FreeArea } from './stage';
import { SystemMap } from './systemMap';
import { TitleShot } from './titleShot';
import { Veins } from './veins';
import { WorldView } from './worldView';

const VEIN_INTERVAL_S = 24;
const MAX_STEP_S = 0.05;
/** Pixels → radians : un balayage de la largeur de la planète fait un demi-tour. */
const TURN_RATE = 2.4;

export class Director {
  readonly stage: Stage;
  readonly #world = new WorldView();
  readonly #rig = new PlanetRig(this.#world.globe);
  readonly #veins = new Veins();
  readonly #comet = new Comet();
  readonly #hull = createHullMaterial();
  readonly #extractor = new Extractor(this.#hull);
  readonly #journey: Journey;
  readonly #map: SystemMap;
  readonly #title = new TitleShot();
  readonly #harvesting: Harvesting;
  readonly #cleanup: (() => void)[] = [];
  #time = 0;
  #last = 0;
  #frame = 0;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement) {
    this.stage = new Stage(canvas);
    this.#harvesting = new Harvesting(this.#world, this.#veins, this.#extractor, new FloatingNumbers(overlay));
    this.#world.globe.add(this.#veins);
    this.stage.scene.add(this.#world.backdrop, this.#world.globe, this.#extractor, this.#veins.compass, this.#comet);
    this.#journey = new Journey(this.stage, this.#rig, this.#world.globe, this.#hull);
    this.#map = new SystemMap(this.stage.scene.environment);
    this.#cleanup.push(bindGestures(canvas, this.#gestures()));
    const onResize = () => this.stage.resize();
    window.addEventListener('resize', onResize);
    this.#cleanup.push(() => window.removeEventListener('resize', onResize));
  }

  async init(): Promise<void> {
    await this.#world.show('earth');
    session.screen = 'title';
    audio.ambience('earth');
  }

  run(): void {
    const loop = (now: number) => {
      this.#frame = requestAnimationFrame(loop);
      const delta = this.#last ? (now - this.#last) / 1000 : 0;
      this.#last = now;
      this.stage.watchPerformance(delta);
      this.step(Math.min(delta, MAX_STEP_S));
    };
    this.#frame = requestAnimationFrame(loop);
  }

  pause(): void {
    cancelAnimationFrame(this.#frame);
    this.#last = 0;
  }

  dispose(): void {
    this.pause();
    this.#cleanup.forEach((fn) => fn());
    this.stage.renderer.dispose();
  }

  setFreeArea(area: FreeArea): void {
    this.stage.setFreeArea(area);
  }

  // ——— Navigation ———

  /** Quitte l'écran titre : nouvelle partie = décollage de la Terre, sinon retour direct. */
  begin(resume: boolean): void {
    session.screen = 'play';
    this.#travel(game.activePlanetId, resume ? 'hop' : 'launch', FRONT, true);
  }

  travelTo(id: PlanetId, kind: JourneyKind): void {
    if (this.#journey.active) return;
    const pad = this.#world.colony?.siteOf('village') ?? FRONT;
    session.screen = 'play';
    if (id === game.activePlanetId && kind === 'hop') return;
    this.#travel(id, kind, pad, kind === 'launch');
  }

  #travel(id: PlanetId, kind: JourneyKind, pad: THREE.Vector3, landing: boolean): void {
    const def = planetDefById(id);
    session.cinematic = true;
    session.modal = null;
    this.#veins.reset();
    this.#journey.start({
      kind,
      pad,
      tint: def.accent,
      swap: async () => {
        await this.#world.show(id);
        game.activePlanetId = id;
      },
      liftoff: () => audio.liftoff(),
      warp: () => audio.warp(),
      arrive: () => {
        audio.arrive();
        audio.ambience(id);
        session.arrival = id;
      },
      done: () => {
        session.cinematic = false;
        session.arrival = null;
        if (landing) this.#celebrateLanding();
        game.save();
      },
    });
  }

  skipCinematic(): void {
    this.#journey.skip();
  }

  #celebrateLanding(): void {
    this.#rig.focus(FRONT, 1, 0.4);
    this.#world.effects.burst(FRONT, this.#world.accent, 40);
    this.#world.effects.touchdown(FRONT, this.#world.dust);
    audio.touchdown();
  }

  async openMap(): Promise<void> {
    if (this.#journey.active) return;
    await this.#map.load();
    this.#map.open(game.activePlanetId);
    session.mapSelection = PLANET_DEFS.find((d) => game.canUnlock(d))?.id ?? game.activePlanetId;
    session.screen = 'map';
  }

  async playFinale(): Promise<void> {
    await this.#map.load();
    this.#map.open(game.activePlanetId);
    session.modal = null;
    session.screen = 'finale';
    audio.milestone();
    audio.warp();
  }

  // ——— Actions du joueur ———

  /** Après un achat : le bâtiment descend du ciel et la planète tourne pour le montrer. */
  onPurchase(key: string, result: PurchaseResult): void {
    const site = this.#world.sync(true);
    audio.build();
    if (site) this.#rig.focus(site, result.firstOfType ? 1.4 : 1.1, result.firstOfType ? 2.6 : 1.4);
    else if (result.milestone) this.focusBuilding(key);
    if (result.milestone) audio.milestone();
  }

  focusBuilding(key: string): void {
    const site = this.#world.colony?.siteOf(key);
    if (site) this.#rig.focus(site, 1.7, 2.8);
  }

  tapCenter(): void {
    const { x, y } = this.stage.toScreen(new THREE.Vector3(0, 0, 0));
    this.#tap(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60);
  }

  turn(dx: number, dy: number): void {
    this.#rig.turn(dx, dy);
    session.hasTurned = true;
  }

  zoom(factor: number): void {
    this.#rig.zoomBy(factor);
  }

  #gestures() {
    const scale = () => TURN_RATE / (this.#planetPixels() || 1);
    return {
      tap: (x: number, y: number) => this.#tap(x, y),
      grab: (active: boolean) => {
        this.#rig.held = active && session.screen === 'play';
        if (active) this.#rig.stop();
        session.grabbing = this.#rig.held;
      },
      rotate: (dx: number, dy: number) => {
        if (session.screen === 'play' && !this.#journey.active) this.turn(dx * scale(), dy * scale());
      },
      release: (vx: number, vy: number) => this.#rig.fling(vx * scale(), vy * scale()),
      zoom: (factor: number) => {
        if (session.screen === 'play' && !this.#journey.active) this.#rig.zoomBy(factor);
      },
    };
  }

  /** Diamètre de la planète à l'écran, en pixels CSS. */
  #planetPixels(): number {
    const camera = this.stage.camera;
    return this.stage.height / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.position.length();
  }

  #tap(x: number, y: number): void {
    audio.unlock();
    if (this.#journey.active) return this.skipCinematic();
    if (session.screen === 'map') {
      const id = this.#map.pick(x, y, this.stage);
      if (id) session.mapSelection = id;
      if (id) audio.select();
      return;
    }
    if (session.screen !== 'play' || !this.#world.colony) return;
    if (this.#comet.catchAt(x, y, this.stage)) return this.#harvesting.catchComet();
    const hit = this.stage.rayAt(x, y).intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1.02), new THREE.Vector3());
    if (hit) this.#harvesting.strike(hit, x, y);
  }

  // ——— Boucle ———

  step(delta: number): void {
    this.#time += delta;
    if (session.screen === 'map' || session.screen === 'finale') return this.#stepMap(delta);
    const { stage } = this;
    const pixels = stage.height * stage.renderer.getPixelRatio();
    this.#journey.update(delta, this.#time);
    const playing = session.screen === 'play' && !this.#journey.active;
    this.#rig.update(delta);
    if (playing) this.#playCamera();
    else if (!this.#journey.active) this.#title.frame(stage, this.#time);
    this.#world.globe.visible = this.#journey.planetVisible;
    this.#world.update(delta, this.#time, pixels);
    this.#extractor.setPresence(this.#extractorPresence(delta, playing));
    this.#extractor.update(delta, this.#time);
    this.#veins.compass.visible = playing;
    if (playing)
      this.#veins.update(delta, this.#time, VEIN_INTERVAL_S / (game.rd.prospection ? 2 : 1), () => this.#world.colony?.occupied() ?? []);
    this.#comet.update(delta, stage, playing);
    this.#world.backdrop.update(this.#time, stage.camera, this.#journey.planetVisible ? 1 / stage.fitDistance : 0);
    stage.setBloom(game.overcharged ? 0.62 : 0.42);
    stage.applyFraming();
    stage.render();
  }

  #presence = 0;
  #extractorPresence(delta: number, playing: boolean): number {
    this.#presence = THREE.MathUtils.clamp(this.#presence + (playing ? delta : -delta * 2.5) * 1.2, 0, 1);
    return 1 - Math.pow(1 - this.#presence, 3);
  }

  #playCamera(): void {
    const { camera } = this.stage;
    const target = this.stage.fitDistance / (this.#rig.zoom * this.#rig.closeUp);
    const current = camera.position.z || target;
    camera.position.set(0, 0, current + (target - current) * 0.18);
    camera.lookAt(0, 0, 0);
  }

  #stepMap(delta: number): void {
    if (session.screen === 'finale') this.#map.celebrate = Math.min(1, this.#map.celebrate + delta * 0.4);
    const nodes = Object.fromEntries(
      PLANET_DEFS.map((d) => [d.id, { unlocked: game.planets[d.id].unlocked, autonomy: game.autonomyPct(d.id) }]),
    ) as Record<PlanetId, { unlocked: boolean; autonomy: number }>;
    session.mapLabels = this.#map.update(delta, this.#time, this.stage, nodes, session.mapSelection);
    this.stage.setBloom(0.42 + this.#map.celebrate * 0.3);
    this.stage.render(this.#map.scene, this.#map.camera);
  }

  // ——— Outils de développement ———

  debugSpawnVein(): void {
    this.#veins.spawn(this.#world.colony?.occupied() ?? []);
  }
  debugLaunchComet(): void {
    this.#comet.launch(this.stage);
  }
}
