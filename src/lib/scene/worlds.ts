// Fiche visuelle de chaque monde : ce qui le rend reconnaissable au premier regard.
import type { WorldId } from '../data/types';

export interface Atmosphere {
  readonly color: string;
  /** Force du voile sur le disque. */
  readonly veil: number;
  /** Force et épaisseur du halo au-delà du limbe. */
  readonly halo: number;
  readonly height: number;
}

export interface Neighbor {
  readonly kind: 'earth' | 'jupiter' | 'saturn' | 'phobos';
  /** Position à l'écran depuis le centre de la planète, en rayons de planète. */
  readonly offset: readonly [number, number];
  /** Rayon apparent, en rayons de planète. */
  readonly size: number;
}

export interface WorldVisual {
  /** Atténue les mondes de glace, sinon brûlés par le soleil. */
  readonly albedo: number;
  readonly normalScale: number;
  readonly grain: number;
  readonly roughness: number;
  readonly atmosphere: Atmosphere | null;
  readonly clouds: number;
  readonly dust: string;
  readonly neighbor: Neighbor | null;
  /** Taille sur la carte du système. */
  readonly mapSize: number;
}

export const WORLDS: Record<WorldId, WorldVisual> = {
  earth: {
    albedo: 1,
    normalScale: 1,
    grain: 0.1,
    roughness: 0.75,
    atmosphere: { color: '#5fa8ff', veil: 0.75, halo: 0.95, height: 0.045 },
    clouds: 0.85,
    dust: '#c9b18c',
    neighbor: null,
    mapSize: 0.8,
  },
  moon: {
    albedo: 1,
    normalScale: 1.5,
    grain: 0.55,
    roughness: 1,
    atmosphere: null,
    clouds: 0,
    dust: '#cfcac0',
    neighbor: { kind: 'earth', offset: [-0.86, 1.0], size: 0.2 },
    mapSize: 0.55,
  },
  mars: {
    albedo: 1,
    normalScale: 1.6,
    grain: 0.5,
    roughness: 0.95,
    atmosphere: { color: '#ffb48a', veil: 0.32, halo: 0.4, height: 0.035 },
    clouds: 0,
    dust: '#e08a5c',
    neighbor: { kind: 'phobos', offset: [-0.88, 0.92], size: 0.07 },
    mapSize: 0.7,
  },
  europa: {
    albedo: 0.72,
    normalScale: 1.5,
    grain: 0.35,
    roughness: 0.42,
    atmosphere: { color: '#a9d8ea', veil: 0.1, halo: 0.12, height: 0.02 },
    clouds: 0,
    dust: '#e4f4fb',
    neighbor: { kind: 'jupiter', offset: [-0.62, 0.98], size: 0.72 },
    mapSize: 0.55,
  },
  enceladus: {
    albedo: 0.42,
    normalScale: 1.4,
    grain: 0.3,
    roughness: 0.5,
    atmosphere: { color: '#cfe4ff', veil: 0.1, halo: 0.18, height: 0.025 },
    clouds: 0,
    dust: '#f2f9ff',
    neighbor: { kind: 'saturn', offset: [-0.6, 1.1], size: 0.4 },
    mapSize: 0.45,
  },
  titan: {
    albedo: 1,
    normalScale: 1.2,
    grain: 0.3,
    roughness: 0.8,
    atmosphere: { color: '#ffab45', veil: 0.85, halo: 0.9, height: 0.075 },
    clouds: 0.22,
    dust: '#f0b45c',
    neighbor: { kind: 'saturn', offset: [-0.72, 1.02], size: 0.26 },
    mapSize: 0.75,
  },
};
