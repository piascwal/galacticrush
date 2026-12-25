import { direct } from '../direct';
import { session } from '../state/session.svelte';

export interface Command {
  readonly keys: string;
  readonly touch: string;
  readonly label: string;
}

/** Source unique des commandes : lue par le clavier et affichée dans les réglages. */
export const COMMANDS: readonly Command[] = [
  { label: 'Extraire', touch: 'Tap', keys: 'Espace' },
  { label: 'Tourner la planète', touch: 'Appui maintenu', keys: 'Flèches' },
  { label: 'Zoomer', touch: 'Pincer', keys: '+ / −' },
  { label: 'Carte du système', touch: 'Bouton carte', keys: 'M' },
  { label: 'Fermer', touch: 'Croix', keys: 'Échap' },
];

const TURN_STEP = 0.14;
const ZOOM_STEP = 1.12;

const ACTIONS: Record<string, () => void> = {
  ' ': () => direct().tapCenter(),
  ArrowLeft: () => direct().turn(-TURN_STEP, 0),
  ArrowRight: () => direct().turn(TURN_STEP, 0),
  ArrowUp: () => direct().turn(0, -TURN_STEP),
  ArrowDown: () => direct().turn(0, TURN_STEP),
  '+': () => direct().zoom(ZOOM_STEP),
  '=': () => direct().zoom(ZOOM_STEP),
  '-': () => direct().zoom(1 / ZOOM_STEP),
  m: () => void direct().openMap(),
};

export function bindKeyboard(): () => void {
  const onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (session.modal) session.modal = null;
      else if (session.screen === 'map') session.screen = 'play';
      return;
    }
    const onControl = e.target instanceof HTMLElement && e.target.closest('button, input');
    if (session.screen !== 'play' || session.cinematic || session.modal || onControl) return;
    const action = ACTIONS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };
  window.addEventListener('keydown', onKeydown);
  return () => window.removeEventListener('keydown', onKeydown);
}
