import { formatWeight, fromKg, kgToLb, lbToKg, parseWeightInput, roundForDisplay, toKg } from '../units';

describe('units', () => {
  it('convierte kg ↔ lb sin perder precisión en ida y vuelta', () => {
    expect(roundForDisplay(kgToLb(100))).toBe(220.46);
    expect(roundForDisplay(lbToKg(225))).toBe(102.06);
    expect(lbToKg(kgToLb(82.5))).toBeCloseTo(82.5, 10);
  });

  it('toKg/fromKg respetan la unidad elegida', () => {
    expect(toKg(100, 'kg')).toBe(100);
    expect(toKg(100, 'lb')).toBeCloseTo(45.359237);
    expect(roundForDisplay(fromKg(toKg(135, 'lb'), 'lb'))).toBe(135);
  });

  it('formatea con como mucho 2 decimales', () => {
    expect(formatWeight(100, 'kg', 'en')).toBe('100 kg');
    expect(formatWeight(102.5, 'kg', 'en')).toBe('102.5 kg');
    expect(formatWeight(lbToKg(135), 'lb', 'en')).toBe('135 lb');
  });

  it.each([
    ['80', 80],
    ['82.5', 82.5],
    ['82,5', 82.5],
    [' 60 ', 60],
    ['.5', 0.5],
    ['10.', 10],
    ['0', 0],
  ])('parseWeightInput(%p) → %p', (input, expected) => {
    expect(parseWeightInput(input)).toBe(expected);
  });

  it.each(['', '  ', 'abc', '-5', '1.2.3', '5kg', '1e3'])('parseWeightInput(%p) → null', (input) => {
    expect(parseWeightInput(input)).toBeNull();
  });
});
