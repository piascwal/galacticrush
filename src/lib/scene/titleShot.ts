import * as THREE from 'three';
import { BASE_FOV, type Stage } from './stage';

/** Plan de l'écran titre : la Terre en grand, coupée par le bas, qui respire lentement. */
export class TitleShot {
  readonly #look = new THREE.Vector3();

  frame(stage: Stage, time: number): void {
    const portrait = stage.width < stage.height;
    const camera = stage.camera;
    const distance = portrait ? 5.6 : 4.1;
    camera.fov = BASE_FOV;
    camera.up.set(0, 1, 0);
    camera.position.set(Math.sin(time * 0.05) * 0.12, 0.2, distance);
    camera.lookAt(this.#look.set(0, portrait ? 0.62 : 0.78, 0));
    stage.framing = 0;
  }
}
