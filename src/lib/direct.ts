// Accès au chef d'orchestre depuis les composants, créé une fois le canevas prêt.
import { Director } from './scene/director';

let director: Director | null = null;

export function createDirector(canvas: HTMLCanvasElement, overlay: HTMLElement): Director {
  director = new Director(canvas, overlay);
  return director;
}

export function direct(): Director {
  if (!director) throw new Error('La scène 3D n’est pas encore prête');
  return director;
}
