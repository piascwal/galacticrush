// Son synthétisé (Web Audio) : aucune ressource à charger. Tout se tait dès
// que le jeu quitte le premier plan.
const SETTINGS_KEY = 'galactic_harvest_volume';
const DEFAULT_VOLUME = 0.7;

type Tone = {
  readonly from: number;
  readonly to?: number;
  readonly at?: number;
  readonly length: number;
  readonly gain: number;
  readonly type?: OscillatorType;
};

/** Accords d'ambiance, un par monde (fréquences en Hz). */
const PADS: Record<string, readonly number[]> = {
  earth: [65.4, 98, 164.8, 196],
  moon: [55, 82.4, 138.6, 164.8],
  mars: [49, 73.4, 116.5, 146.8],
  europa: [58.3, 87.3, 138.6, 207.7],
  enceladus: [61.7, 92.5, 146.8, 220],
  titan: [43.7, 65.4, 103.8, 155.6],
};

class AudioEngine {
  #ctx: AudioContext | null = null;
  #master: GainNode | null = null;
  #noise: AudioBuffer | null = null;
  #pad: { gain: GainNode; stop(): void } | null = null;
  #padWorld: string | null = null;
  #volume = readVolume();

  get volume(): number {
    return this.#volume;
  }

  setVolume(volume: number): void {
    this.#volume = volume;
    if (this.#master && this.#ctx) this.#master.gain.setTargetAtTime(volume, this.#ctx.currentTime, 0.05);
    try {
      localStorage.setItem(SETTINGS_KEY, String(volume));
    } catch {
      // préférence non conservée
    }
  }

  /** À appeler depuis un geste du joueur. */
  unlock(): void {
    if (!this.#ctx) {
      try {
        this.#ctx = new AudioContext();
      } catch {
        return;
      }
      this.#master = this.#ctx.createGain();
      this.#master.gain.value = this.#volume;
      const limiter = this.#ctx.createDynamicsCompressor();
      this.#master.connect(limiter).connect(this.#ctx.destination);
      if (this.#padWorld) this.ambience(this.#padWorld);
    }
    if (this.#ctx.state === 'suspended' && !document.hidden) void this.#ctx.resume();
  }

  suspend(): void {
    void this.#ctx?.suspend();
  }
  resume(): void {
    void this.#ctx?.resume();
  }

  ambience(world: string): void {
    this.#padWorld = world;
    const ctx = this.#ctx;
    if (!ctx || !this.#master) return;
    this.#pad?.stop();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const sweep = ctx.createOscillator();
    const depth = ctx.createGain();
    sweep.frequency.value = 0.05;
    depth.gain.value = 190;
    sweep.connect(depth).connect(filter.frequency);
    const voices = (PADS[world] ?? PADS.moon!).flatMap((freq) =>
      [-4, 5].map((cents) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = cents;
        osc.connect(filter);
        osc.start();
        return osc;
      }),
    );
    sweep.start();
    filter.connect(gain).connect(this.#master);
    this.#pad = {
      gain,
      stop: () => {
        gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.6);
        [...voices, sweep].forEach((osc) => osc.stop(ctx.currentTime + 3));
      },
    };
  }

  #tone({ from, to = from, at = 0, length, gain, type = 'sine' }: Tone): void {
    const ctx = this.#ctx;
    if (!ctx || !this.#master || ctx.state !== 'running') return;
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(envelope).connect(this.#master);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  #rumble(length: number, gain: number, from: number, to: number, type: BiquadFilterType = 'lowpass', attack = 0.1): void {
    const ctx = this.#ctx;
    if (!ctx || !this.#master || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.#noise ??= createNoise(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + length);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length);
    source.connect(filter).connect(envelope).connect(this.#master);
    source.start(now);
    source.stop(now + length + 0.05);
  }

  /** `heat` 0..1 : le timbre monte avec la charge du réacteur. */
  tap(heat: number): void {
    const base = 180 + heat * 260 + Math.random() * 14;
    this.#tone({ from: base * 2.4, to: base, length: 0.11, gain: 0.1, type: 'triangle' });
    this.#rumble(0.09, 0.07, 2600 + heat * 2600, 500, 'bandpass', 0.004);
  }
  crack(): void {
    this.#tone({ from: 1500 + Math.random() * 500, to: 900, length: 0.16, gain: 0.07, type: 'triangle' });
    this.#tone({ from: 2300, to: 2100, length: 0.25, gain: 0.03 });
  }
  shatter(): void {
    [1046, 1318, 1568, 2093, 2637].forEach((freq, i) => this.#tone({ from: freq, at: i * 0.045, length: 0.7, gain: 0.05 }));
    this.#rumble(0.5, 0.14, 5000, 700, 'highpass', 0.005);
  }
  build(): void {
    this.#tone({ from: 110, to: 70, length: 0.3, gain: 0.16 });
    this.#tone({ from: 440, at: 0.03, length: 0.16, gain: 0.035, type: 'square' });
    this.#tone({ from: 660, at: 0.1, length: 0.22, gain: 0.03, type: 'square' });
  }
  touchdown(): void {
    this.#tone({ from: 90, to: 42, length: 0.35, gain: 0.2 });
    this.#rumble(0.5, 0.1, 900, 120, 'lowpass', 0.01);
  }
  milestone(): void {
    [523, 659, 784, 1046].forEach((freq, i) => this.#tone({ from: freq, at: i * 0.08, length: 0.55, gain: 0.05, type: 'triangle' }));
  }
  overcharge(): void {
    this.#tone({ from: 90, to: 720, length: 0.7, gain: 0.1, type: 'sawtooth' });
    this.#rumble(1.1, 0.14, 300, 6000, 'bandpass', 0.4);
  }
  denied(): void {
    this.#tone({ from: 150, to: 120, length: 0.12, gain: 0.05, type: 'square' });
  }
  select(): void {
    this.#tone({ from: 720, to: 880, length: 0.07, gain: 0.03 });
  }
  liftoff(): void {
    this.#rumble(5, 0.5, 90, 420, 'lowpass', 0.7);
    this.#rumble(4.5, 0.12, 700, 2400, 'bandpass', 1);
  }
  warp(): void {
    this.#rumble(2.6, 0.26, 260, 4200, 'bandpass', 0.35);
    this.#tone({ from: 60, to: 240, length: 2, gain: 0.12, type: 'sawtooth' });
  }
  arrive(): void {
    this.#tone({ from: 220, to: 36, length: 1.6, gain: 0.26 });
    this.#rumble(1.8, 0.2, 2400, 90, 'lowpass', 0.03);
    [392, 587, 784].forEach((freq, i) => this.#tone({ from: freq, at: 0.5 + i * 0.16, length: 1.8, gain: 0.035, type: 'triangle' }));
  }
}

function createNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function readVolume(): number {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const value = raw === null ? NaN : Number(raw);
    return value >= 0 && value <= 1 ? value : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

export const audio = new AudioEngine();
