// État de présentation (écran courant, panneaux, cinématiques), distinct de la partie elle-même.
import type { PlanetId } from '../data/types';
import type { MapLabel } from '../scene/systemMap';
import type { OfflineReport } from './gameState.svelte';

export type Screen = 'loading' | 'title' | 'play' | 'map' | 'finale';
export type Panel = 'build' | 'research';
export type Modal = 'settings' | 'world' | 'leaderboard' | null;

export interface Toast {
  readonly id: number;
  readonly title: string;
  readonly detail: string;
}

class SessionStore {
  screen: Screen = $state('loading');
  panel: Panel = $state('build');
  modal: Modal = $state(null);
  /** Une cinématique tient l'écran : l'interface s'efface. */
  cinematic = $state(false);
  /** Monde annoncé à l'arrivée (carton-titre). */
  arrival: PlanetId | null = $state(null);
  grabbing = $state(false);
  mapSelection: PlanetId = $state('moon');
  mapLabels: MapLabel[] = $state.raw([]);
  offline: OfflineReport | null = $state(null);
  toast: Toast | null = $state(null);
  /** Le joueur a déjà fait ces gestes : les aides correspondantes disparaissent. */
  hasTapped = $state(false);
  hasTurned = $state(false);

  #toastId = 0;
  #toastTimer: ReturnType<typeof setTimeout> | undefined;

  notify(title: string, detail: string): void {
    const id = ++this.#toastId;
    this.toast = { id, title, detail };
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => {
      this.toast = null;
    }, 3200);
  }
}

export const session = new SessionStore();
