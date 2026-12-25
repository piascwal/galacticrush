import type * as THREE from 'three';

/** Pièce mobile d'un bâtiment (parabole, pale, tête de forage…), tournant autour de son pivot. */
export interface MovingPart {
  readonly geometry: THREE.BufferGeometry;
  readonly pivot: readonly [number, number, number];
  readonly axis: 'x' | 'y' | 'z';
  /** Radians par seconde, ou amplitude si `swing`. */
  readonly speed: number;
  readonly swing?: number;
  /** Va-et-vient vertical (amplitude en unités du modèle). */
  readonly pump?: number;
}

/** Panache émis en continu par un bâtiment (vapeur, geyser, fumée). */
export interface Plume {
  readonly at: readonly [number, number, number];
  readonly color: string;
  readonly height: number;
  readonly width: number;
}

/** Modèle 3D d'un bâtiment. +Y est la verticale du lieu, l'emprise au sol fait environ 1 unité de rayon 0,5. */
export interface BuildingModel {
  readonly body: THREE.BufferGeometry;
  readonly glass?: THREE.BufferGeometry;
  readonly glassColor?: string;
  readonly parts?: readonly MovingPart[];
  readonly plume?: Plume;
  /** Taille sur la planète (rayon de la planète = 1). */
  readonly size: number;
}
