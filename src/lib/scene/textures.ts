import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map<string, Promise<THREE.Texture>>();

/** Charge (une seule fois) une texture de `public/textures`. `color` = image visible, sinon donnée (normales). */
export function loadTexture(name: string, color = true): Promise<THREE.Texture> {
  let pending = cache.get(name);
  if (!pending) {
    pending = loader.loadAsync(`./textures/${name}.webp`).then((texture) => {
      texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      return texture;
    });
    pending.catch(() => cache.delete(name));
    cache.set(name, pending);
  }
  return pending;
}
