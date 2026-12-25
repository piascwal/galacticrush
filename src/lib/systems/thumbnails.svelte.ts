// Portraits 3D des bâtiments, rendus à temps perdu pour ne jamais gêner le jeu.
import { PLANET_DEFS } from '../data/planets';
import type { PlanetId } from '../data/types';
import { renderThumbnails } from '../scene/models/thumbnails';

class ThumbnailStore {
  images: Partial<Record<PlanetId, Record<string, string>>> = $state.raw({});

  ensure(id: PlanetId): void {
    if (this.images[id]) return;
    const keys = PLANET_DEFS.find((d) => d.id === id)!.buildings.map((b) => b.key);
    this.images = { ...this.images, [id]: renderThumbnails(id, keys) };
  }

  /** Prépare le monde actif tout de suite, les autres quand le navigateur est libre. */
  prepare(first: PlanetId): void {
    this.ensure(first);
    const rest = PLANET_DEFS.map((d) => d.id).filter((id) => id !== first);
    const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 400));
    const next = () => {
      const id = rest.shift();
      if (!id) return;
      this.ensure(id);
      idle(next);
    };
    idle(next);
  }
}

export const thumbnails = new ThumbnailStore();
