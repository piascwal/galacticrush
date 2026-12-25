// Portraits des bâtiments : les cartes de l'interface montrent le vrai modèle 3D.
import * as THREE from 'three';
import type { PlanetId } from '../../data/types';
import { createEnvironment, createGlassMaterial, createHullMaterial } from '../materials';
import { buildingModel } from './index';

const SIZE = 224;

export function renderThumbnails(planetId: PlanetId, keys: readonly string[]): Record<string, string> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.environment = createEnvironment(renderer);
  const sun = new THREE.DirectionalLight('#fff3e0', 2.6);
  sun.position.set(-2, 3, 2.4);
  const rim = new THREE.DirectionalLight('#8fb8ff', 1.4);
  rim.position.set(3, 1, -2);
  scene.add(sun, rim, new THREE.AmbientLight('#ffffff', 0.35));
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const hull = createHullMaterial(0.35, false);
  const images: Record<string, string> = {};
  for (const key of keys) {
    const model = buildingModel(planetId, key);
    const group = new THREE.Group().add(new THREE.Mesh(model.body, hull));
    if (model.glass) group.add(new THREE.Mesh(model.glass, createGlassMaterial(model.glassColor)));
    for (const part of model.parts ?? []) {
      const mesh = new THREE.Mesh(part.geometry, hull);
      mesh.position.set(...part.pivot);
      group.add(mesh);
    }
    group.rotation.y = -0.65;
    scene.add(group);
    const sphere = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    const distance = (sphere.radius * 0.82) / Math.sin(THREE.MathUtils.degToRad(12));
    camera.position.copy(sphere.center).add(new THREE.Vector3(0, 0.42, 1).normalize().multiplyScalar(distance));
    camera.lookAt(sphere.center);
    renderer.render(scene, camera);
    images[key] = renderer.domElement.toDataURL('image/webp', 0.9);
    scene.remove(group);
  }
  scene.environment.dispose();
  hull.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return images;
}
