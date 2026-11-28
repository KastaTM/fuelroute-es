import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Text } from 'react-native';

import { getFuels, getMunicipalities, getProvinces } from '../src/api/client';
import ManualScreen from '../src/app/manual';
import {
  ManualSearchProvider,
  useManualSearch,
} from '../src/state/ManualSearchContext';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useFocusEffect: (callback: () => void) => {
    const React = jest.requireActual<typeof import('react')>('react');
    React.useEffect(callback, [callback]);
  },
}));
jest.mock('../src/api/client', () => ({
  getFuels: jest.fn(),
  getProvinces: jest.fn(),
  getMunicipalities: jest.fn(),
}));
const fuels = getFuels as jest.MockedFunction<typeof getFuels>;
const provinces = getProvinces as jest.MockedFunction<typeof getProvinces>;
const municipalities = getMunicipalities as jest.MockedFunction<
  typeof getMunicipalities
>;
const freshness = {
  fetched_at: '2026-09-28T00:00:00Z',
  age_seconds: 2,
  state: 'hit' as const,
  is_stale: false,
};
const provinceA = { id: '02', name: 'Albacete' };
const provinceB = { id: '03', name: 'Alicante' };
const townA = { id: '02001', name: 'Abengibre', province_id: '02' };
const townB = { id: '03001', name: 'Adsubia', province_id: '03' };
const fuel = { id: '01', name: 'Gasolina 95', abbreviation: 'G95' };

function Probe() {
  const { session } = useManualSearch();
  return (
    <Text testID="manual-session">
      {session ? `${session.municipalityId}:${session.fuelId}` : 'none'}
    </Text>
  );
}
async function show() {
  return await render(
    <ManualSearchProvider>
      <ManualScreen />
      <Probe />
    </ManualSearchProvider>,
  );
}
beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  fuels.mockReset().mockResolvedValue({ items: [fuel], freshness });
  provinces
    .mockReset()
    .mockResolvedValue({ items: [provinceA, provinceB], freshness });
  municipalities.mockReset().mockImplementation(async (id) => ({
    items: id === '02' ? [townA] : [townB],
    freshness,
  }));
});

test('loads normalized catalogs, preserves leading zeroes and enables search only after three selections', async () => {
  let release!: (value: {
    items: (typeof provinceA)[];
    freshness: typeof freshness;
  }) => void;
  provinces.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  await show();
  expect(screen.getByText('Cargando provincias…')).toBeTruthy();
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(true);
  await act(async () => release({ items: [provinceA, provinceB], freshness }));
  expect(screen.getByLabelText('Provincia: Albacete')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Provincia: Albacete'));
  expect(municipalities).toHaveBeenCalledWith(
    '02',
    expect.objectContaining({ signal: expect.any(Object) }),
  );
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(true);
  await fireEvent.press(await screen.findByLabelText('Municipio: Abengibre'));
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(true);
  await fireEvent.press(screen.getByLabelText('Combustible: Gasolina 95'));
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(false);
  expect(screen.getByText('Provincia seleccionada: Albacete')).toBeTruthy();
  expect(screen.getByText('Municipio seleccionado: Abengibre')).toBeTruthy();
  expect(
    screen.getByText('Combustible seleccionado: Gasolina 95'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Buscar estaciones'));
  expect(mockPush).toHaveBeenCalledWith('/manual-results');
  await fireEvent.press(screen.getByLabelText('Buscar estaciones'));
  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('manual-session').props.children).toBe('02001:01');
});

test('province empty and error have retry; stale valid catalog remains selectable', async () => {
  provinces
    .mockResolvedValueOnce({ items: [], freshness })
    .mockRejectedValueOnce(new Error('private'))
    .mockResolvedValueOnce({
      items: [provinceA],
      freshness: { ...freshness, state: 'stale', is_stale: true },
    });
  await show();
  expect(
    await screen.findByText('No hay provincias disponibles.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Reintentar provincias'));
  expect(
    await screen.findByText('No se pudo cargar el catálogo de provincias.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Reintentar provincias'));
  expect(await screen.findByLabelText('Provincia: Albacete')).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
});

test('municipality loading, empty, error and retry do not enable search', async () => {
  municipalities
    .mockResolvedValueOnce({ items: [], freshness })
    .mockRejectedValueOnce(new Error('private'))
    .mockResolvedValueOnce({
      items: [townA],
      freshness: { ...freshness, state: 'stale', is_stale: true },
    });
  await show();
  await fireEvent.press(await screen.findByLabelText('Provincia: Albacete'));
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(true);
  expect(
    await screen.findByText('No hay municipios disponibles en esta provincia.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Reintentar municipios'));
  expect(
    await screen.findByText('No se pudo cargar el catálogo de municipios.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Reintentar municipios'));
  expect(await screen.findByLabelText('Municipio: Abengibre')).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
});

test('switching province invalidates municipality and ignores late response from old province', async () => {
  let releaseA!: (value: {
    items: (typeof townA)[];
    freshness: typeof freshness;
  }) => void;
  municipalities.mockImplementation((id) =>
    id === '02'
      ? new Promise((resolve) => {
          releaseA = resolve;
        })
      : Promise.resolve({ items: [townB], freshness }),
  );
  await show();
  await fireEvent.press(await screen.findByLabelText('Provincia: Albacete'));
  await fireEvent.press(screen.getByLabelText('Provincia: Alicante'));
  expect(await screen.findByLabelText('Municipio: Adsubia')).toBeTruthy();
  await act(async () => releaseA({ items: [townA], freshness }));
  expect(screen.queryByLabelText('Municipio: Abengibre')).toBeNull();
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(true);
  await fireEvent.press(screen.getByLabelText('Municipio: Adsubia'));
  await fireEvent.press(screen.getByLabelText('Combustible: Gasolina 95'));
  expect(
    screen.getByLabelText('Buscar estaciones').props.accessibilityState
      .disabled,
  ).toBe(false);
  expect(screen.getByText('Provincia seleccionada: Alicante')).toBeTruthy();
});

test('fuel is catalog-only and empty/error can retry', async () => {
  fuels
    .mockResolvedValueOnce({ items: [], freshness })
    .mockRejectedValueOnce(new Error('private'))
    .mockResolvedValueOnce({ items: [fuel], freshness });
  await show();
  expect(
    await screen.findByText('No hay combustibles disponibles.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Reintentar combustibles'));
  expect(
    await screen.findByText('No se pudo cargar el catálogo de combustibles.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Reintentar combustibles'));
  expect(await screen.findByLabelText('Combustible: Gasolina 95')).toBeTruthy();
  expect(screen.queryByLabelText('Combustible libre')).toBeNull();
});
