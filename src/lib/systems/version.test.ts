import { describe, expect, it } from 'vitest';
import { isNewer } from './version';

describe('isNewer', () => {
  it('compare numériquement, pas alphabétiquement', () => {
    expect(isNewer('2.10.0', '2.9.9')).toBe(true);
    expect(isNewer('2.0.1', '2.0.0')).toBe(true);
    expect(isNewer('2.0.0', '2.0.0')).toBe(false);
    expect(isNewer('1.9.9', '2.0.0')).toBe(false);
    expect(isNewer('n’importe quoi', '2.0.0')).toBe(false);
  });
});
