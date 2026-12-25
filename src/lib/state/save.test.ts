import { describe, expect, it } from 'vitest';
import { createInitialPlanets, createInitialRd, OFFLINE_MAX_S, offlineSeconds, parseSave, SAVE_VERSION } from './save';

function validSave(): Record<string, unknown> {
  const planets = createInitialPlanets();
  planets.moon.stock = 120;
  planets.moon.buildings.regolith = 3;
  planets.mars.unlocked = true;
  return {
    version: SAVE_VERSION,
    savedAt: 1000,
    activePlanetId: 'mars',
    planets,
    rd: { ...createInitialRd(), exo: true },
    totalClicks: 42,
    playSeconds: 90,
    victoryShown: false,
  };
}

describe('parseSave', () => {
  it('relit une sauvegarde valide', () => {
    const save = parseSave(JSON.stringify(validSave()));
    expect(save?.activePlanetId).toBe('mars');
    expect(save?.planets.moon.buildings.regolith).toBe(3);
    expect(save?.rd.exo).toBe(true);
    expect(save?.playSeconds).toBe(90);
  });

  it('refuse une sauvegarde absente, illisible ou d’une autre version', () => {
    expect(parseSave(null)).toBeNull();
    expect(parseSave('{oups')).toBeNull();
    expect(parseSave(JSON.stringify({ ...validSave(), version: 1 }))).toBeNull();
  });

  it('neutralise les valeurs absurdes', () => {
    const data = validSave();
    data.planets = { moon: { stock: -5, buildings: { regolith: 'x', pirate: 9 } }, titan: 'non' };
    data.activePlanetId = 'titan';
    const save = parseSave(JSON.stringify(data));
    expect(save?.planets.moon.stock).toBe(0);
    expect(save?.planets.moon.buildings).not.toHaveProperty('pirate');
    expect(save?.planets.moon.buildings.regolith).toBe(0);
    expect(save?.activePlanetId).toBe('moon');
  });
});

describe('offlineSeconds', () => {
  it('ignore les absences courtes ou une horloge qui recule, et plafonne les longues', () => {
    expect(offlineSeconds(1_000_000, 1_010_000)).toBe(0);
    expect(offlineSeconds(2_000_000, 1_000_000)).toBe(0);
    expect(offlineSeconds(1, 600_001)).toBe(600);
    expect(offlineSeconds(1, 1e12)).toBe(OFFLINE_MAX_S);
  });
});
