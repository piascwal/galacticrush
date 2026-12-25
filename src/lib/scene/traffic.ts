// Navettes de fret qui relient les bâtiments, et station orbitale gagnée à mi-autonomie.
import * as THREE from 'three';
import { shuttle, station } from './models/vehicles';
import { createOrbit, orbitLine, placeOnOrbit } from './orbits';
import type { Site } from './layout';

const MAX_SHUTTLES = 6;
const BUILDINGS_PER_SHUTTLE = 5;
const FLIGHT_S = 9;
const CRUISE_ALTITUDE = 0.13;
const SHUTTLE_SIZE = 0.055;
const STATION_SIZE = 0.24;

interface Flight {
  from: THREE.Vector3;
  to: THREE.Vector3;
  progress: number;
}

export class Traffic extends THREE.Group {
  readonly #shuttles: THREE.InstancedMesh;
  readonly #station: THREE.Mesh;
  readonly #stationOrbit = createOrbit(1.2, 0.42, 0.5, 1.1, 0.13);
  readonly #stationLine: THREE.LineLoop;
  readonly #flights: Flight[] = [];
  #stops: THREE.Vector3[] = [];

  constructor(hull: THREE.Material, accent: string) {
    super();
    this.#shuttles = new THREE.InstancedMesh(shuttle(), hull, MAX_SHUTTLES);
    this.#shuttles.count = 0;
    this.#shuttles.frustumCulled = false;
    this.#shuttles.castShadow = true;
    this.#station = new THREE.Mesh(station(), hull);
    this.#station.matrixAutoUpdate = false;
    this.#station.castShadow = true;
    this.#stationLine = orbitLine(this.#stationOrbit, accent);
    this.#station.visible = this.#stationLine.visible = false;
    this.add(this.#shuttles, this.#station, this.#stationLine);
  }

  sync(sites: readonly Site[], stationReady: boolean): void {
    this.#stops = sites.map((s) => s.normal);
    const wanted = this.#stops.length < 2 ? 0 : Math.min(MAX_SHUTTLES, Math.floor(sites.length / BUILDINGS_PER_SHUTTLE));
    while (this.#flights.length < wanted) this.#flights.push(this.#nextFlight(null, Math.random()));
    this.#flights.length = wanted;
    this.#shuttles.count = wanted;
    this.#station.visible = this.#stationLine.visible = stationReady;
  }

  #nextFlight(from: THREE.Vector3 | null, progress = 0): Flight {
    const start = from ?? this.#stops[Math.floor(Math.random() * this.#stops.length)]!;
    const others = this.#stops.filter((s) => s !== start && s.angleTo(start) < 2.4);
    const to = others[Math.floor(Math.random() * others.length)] ?? this.#stops.find((s) => s !== start)!;
    return { from: start, to, progress };
  }

  update(delta: number, time: number): void {
    if (this.#station.visible) placeOnOrbit(this.#stationOrbit, time, STATION_SIZE, this.#station.matrix);
    this.#flights.forEach((flight, i) => {
      flight.progress += delta / FLIGHT_S;
      if (flight.progress >= 1) this.#flights[i] = this.#nextFlight(flight.to);
      this.#shuttles.setMatrixAt(i, flightMatrix(this.#flights[i]!));
    });
    if (this.#flights.length) this.#shuttles.instanceMatrix.needsUpdate = true;
  }
}

const AXIS = new THREE.Vector3();
const UP = new THREE.Vector3();
const FORWARD = new THREE.Vector3();
const SIDE = new THREE.Vector3();
const MATRIX = new THREE.Matrix4();

/** Vol en cloche au-dessus du sol, nez dans le sens de la marche. */
function flightMatrix({ from, to, progress }: Flight): THREE.Matrix4 {
  const eased = progress * progress * (3 - 2 * progress);
  AXIS.crossVectors(from, to).normalize();
  UP.copy(from)
    .applyAxisAngle(AXIS, from.angleTo(to) * eased)
    .normalize();
  FORWARD.crossVectors(AXIS, UP);
  SIDE.crossVectors(FORWARD, UP);
  const altitude = 1.02 + CRUISE_ALTITUDE * Math.min(1, Math.sin(progress * Math.PI) * 1.5);
  const size = SHUTTLE_SIZE * Math.min(1, Math.sin(progress * Math.PI) * 8);
  MATRIX.makeBasis(FORWARD, UP, SIDE).scale(new THREE.Vector3(size, size, size));
  return MATRIX.setPosition(UP.x * altitude, UP.y * altitude, UP.z * altitude);
}
