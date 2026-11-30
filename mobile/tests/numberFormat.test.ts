import {
  formatEuros,
  formatPricePerLiter,
  formatQuantity,
} from '../src/format/numbers';

describe('formatQuantity', () => {
  it.each([
    [3.4567, '3,46'],
    [3.5, '3,5'],
    [3.0, '3'],
    [12, '12'],
    [0.004, '0'],
    [0.005, '0,01'],
    [1.005, '1,01'],
    [9.999, '10'],
    [99.995, '100'],
    [0, '0'],
    [-0.001, '0'],
    [-2.345, '-2,35'],
    [1e-7, '0'],
    ['1.5000', '1,5'],
    ['0.123', '0,12'],
    ['250', '250'],
  ])('formats %p as %p', (value, expected) => {
    expect(formatQuantity(value)).toBe(expected);
  });

  it('never shows more than 2 decimals', () => {
    for (const value of [1.23456, 7.891, 0.333333, 123.456789]) {
      const [, fraction = ''] = formatQuantity(value).split(',');
      expect(fraction.length).toBeLessThanOrEqual(2);
    }
  });

  it('returns unexpected input unchanged instead of throwing', () => {
    expect(formatQuantity(Number.NaN)).toBe('NaN');
    expect(formatQuantity('abc')).toBe('abc');
  });
});

describe('formatEuros', () => {
  it.each([
    ['12.5', '12,50'],
    ['12', '12,00'],
    ['3.456', '3,46'],
    ['0.004', '0,00'],
    ['0.999', '1,00'],
    ['9.999', '10,00'],
    [7.1, '7,10'],
  ])('formats %p as %p', (value, expected) => {
    expect(formatEuros(value)).toBe(expected);
  });
});

describe('formatPricePerLiter', () => {
  it.each([
    ['1.459', '1,459'],
    ['1.5', '1,500'],
    ['1.4595', '1,460'],
    ['2', '2,000'],
    ['1.9996', '2,000'],
  ])('formats %p as %p', (value, expected) => {
    expect(formatPricePerLiter(value)).toBe(expected);
  });
});
