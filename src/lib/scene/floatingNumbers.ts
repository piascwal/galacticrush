// Gains affichés au point d'impact. Réserve fixe d'éléments, animés par le
// navigateur : taper vite ne crée jamais de nœuds en rafale.
const POOL = 24;

export type GainTone = 'tap' | 'hot' | 'vein';

export class FloatingNumbers {
  readonly #items: HTMLElement[];
  #next = 0;

  constructor(host: HTMLElement) {
    this.#items = Array.from({ length: POOL }, () => {
      const item = document.createElement('span');
      item.className = 'gain';
      host.append(item);
      return item;
    });
  }

  show(text: string, x: number, y: number, tone: GainTone): void {
    const item = this.#items[this.#next]!;
    this.#next = (this.#next + 1) % POOL;
    item.textContent = text;
    item.dataset.tone = tone;
    const drift = (Math.random() - 0.5) * 46;
    const rise = tone === 'vein' ? 120 : 84;
    const start = `translate(-50%, -50%) translate(${x}px, ${y - 14}px)`;
    const end = `translate(-50%, -50%) translate(${x + drift}px, ${y - rise}px)`;
    item.getAnimations().forEach((animation) => animation.cancel());
    item.animate(
      [
        { transform: `${start} scale(.5)`, opacity: 0 },
        { transform: `${start} scale(1.12)`, opacity: 1, offset: 0.12 },
        { transform: `${end} scale(1)`, opacity: 0 },
      ],
      { duration: tone === 'vein' ? 1500 : 850, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
  }
}
