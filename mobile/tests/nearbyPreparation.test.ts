import { parseNearbyPreparation } from '../src/domain/nearbyPreparation';

describe('parámetros opcionales de Inicio', () => {
  test('ambos vacíos permanecen ausentes, sin derivar litros del depósito', () => {
    expect(parseNearbyPreparation('', '  ')).toEqual({
      ok: true,
      value: { rangeKm: null, litersToRefuel: null },
    });
  });

  test.each([
    ['12.5', '7,25', 12.5, 7.25],
    [' 30,5 ', ' 10 ', 30.5, 10],
  ])(
    'acepta decimales con punto o coma',
    (range, liters, expectedRange, expectedLiters) => {
      expect(parseNearbyPreparation(range, liters)).toEqual({
        ok: true,
        value: { rangeKm: expectedRange, litersToRefuel: expectedLiters },
      });
    },
  );

  test.each(['0', '-1', 'abc', 'Infinity', '1e309', 'NaN', '1,2,3'])(
    'rechaza autonomía inválida %s',
    (raw) => {
      const result = parseNearbyPreparation(raw, '');
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.rangeKm).toBeTruthy();
    },
  );

  test.each(['0', '-1', 'abc', 'Infinity', '1e309', 'NaN', '1.2.3'])(
    'rechaza litros inválidos %s',
    (raw) => {
      const result = parseNearbyPreparation('', raw);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.litersToRefuel).toBeTruthy();
    },
  );
});
