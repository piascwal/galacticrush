import { describe, expect, it } from 'vitest';
import { addCharge, createReactor, OVERCHARGE_S, OVERCHARGE_TAP_MULT, reactorMult, tickReactor } from './reactor';

describe('réacteur', () => {
  it('monte par paliers avec la charge', () => {
    const r = createReactor();
    expect(reactorMult(r)).toBe(1);
    addCharge(r, 0.3, OVERCHARGE_S);
    expect(reactorMult(r)).toBe(1.5);
    addCharge(r, 0.6, OVERCHARGE_S);
    expect(reactorMult(r)).toBe(3);
  });

  it('entre en surcharge une seule fois à 100 %, puis se vide', () => {
    const r = createReactor();
    expect(addCharge(r, 1.2, OVERCHARGE_S)).toBe(true);
    expect(addCharge(r, 0.5, OVERCHARGE_S)).toBe(false);
    expect(reactorMult(r)).toBe(OVERCHARGE_TAP_MULT);
    tickReactor(r, OVERCHARGE_S / 2, OVERCHARGE_S);
    expect(r.charge).toBeCloseTo(0.5);
    tickReactor(r, OVERCHARGE_S, OVERCHARGE_S);
    expect(r).toMatchObject({ charge: 0, overcharge: 0 });
  });

  it('ne redescend qu’après un court répit', () => {
    const r = createReactor();
    addCharge(r, 0.5, OVERCHARGE_S);
    tickReactor(r, 0.5, OVERCHARGE_S);
    expect(r.charge).toBe(0.5);
    tickReactor(r, 1, OVERCHARGE_S);
    expect(r.charge).toBeLessThan(0.5);
  });

  it('le bonus cosmique force la surcharge', () => {
    expect(reactorMult(createReactor(), true)).toBe(OVERCHARGE_TAP_MULT);
  });
});
