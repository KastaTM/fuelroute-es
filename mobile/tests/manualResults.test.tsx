import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useEffect, useState } from 'react';
import { Linking, Text } from 'react-native';

import { searchStationsByMunicipality } from '../src/api/client';
import type { Freshness, ManualStation } from '../src/api/dto';
import {
  ApiHttpError,
  ApiNetworkError,
  ApiPayloadError,
  ApiTimeoutError,
} from '../src/api/errors';
import ManualResultsScreen from '../src/app/manual-results';
import ManualStationScreen from '../src/app/manual-station';
import {
  ManualSearchProvider,
  useManualSearch,
} from '../src/state/ManualSearchContext';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
}));
jest.mock('../src/api/client', () => ({
  searchStationsByMunicipality: jest.fn(),
}));
const search = searchStationsByMunicipality as jest.MockedFunction<
  typeof searchStationsByMunicipality
>;
const freshness: Freshness = {
  fetched_at: '2026-09-28T00:00:00Z',
  age_seconds: 2,
  state: 'hit',
  is_stale: false,
};
const station: ManualStation = {
  station: {
    id: '001',
    brand: 'Primera',
    address: 'Calle Uno',
    locality: null,
    municipality: 'Abengibre',
    province: 'Albacete',
    municipality_id: '02001',
    province_id: '02',
    postal_code: '02001',
    latitude: 39.123456,
    longitude: -1.234567,
    schedule: '24 horas',
  },
  price: {
    product: { id: '01', name: 'Gasolina 95', abbreviation: 'G95' },
    price_eur_l: '1.500',
  },
};
const fallback: ManualStation = {
  ...station,
  station: {
    ...station.station,
    id: '002',
    brand: null,
    address: null,
    schedule: null,
    municipality: null,
    province: null,
    postal_code: null,
  },
};
const query = {
  municipalityId: '02001',
  municipalityName: 'Abengibre',
  fuelId: '01',
  fuelName: 'Gasolina 95',
};

function Flow({ direct = false }: { direct?: boolean }) {
  const [route, setRoute] = useState<'results' | 'detail' | 'manual'>(
    direct ? 'detail' : 'results',
  );
  const { beginSearch, session, results, selectedResult } = useManualSearch();
  useEffect(() => {
    if (!direct) beginSearch(query);
  }, [beginSearch, direct]);
  mockPush.mockImplementation((path: string) => {
    if (path === '/manual-station') setRoute('detail');
  });
  mockBack.mockImplementation(() =>
    setRoute(route === 'detail' ? 'results' : 'manual'),
  );
  mockReplace.mockImplementation((path: string) =>
    setRoute(path === '/manual-results' ? 'results' : 'manual'),
  );
  return (
    <>
      {route === 'results' ? (
        <ManualResultsScreen />
      ) : route === 'detail' ? (
        <ManualStationScreen />
      ) : null}
      <Text testID="manual-flow">{`session:${session?.municipalityId ?? 'none'};results:${results?.response.items.length ?? 'none'};selected:${selectedResult?.item.station.id ?? 'none'}`}</Text>
    </>
  );
}
async function show(direct = false) {
  return await render(
    <ManualSearchProvider>
      <Flow direct={direct} />
    </ManualSearchProvider>,
  );
}
beforeEach(() => {
  search.mockReset();
  mockPush.mockReset();
  mockBack.mockReset();
  mockReplace.mockReset();
});

test('manual results and detail show only available data, stale, and back reuses response', async () => {
  search.mockResolvedValue({
    items: [station, fallback],
    freshness: { ...freshness, state: 'stale', is_stale: true },
  });
  await show();
  expect(await screen.findByLabelText('Ver Primera')).toBeTruthy();
  expect(search).toHaveBeenCalledWith(
    { municipalityId: '02001', fuelId: '01' },
    expect.objectContaining({ signal: expect.any(Object) }),
  );
  expect(screen.getByText('Dirección: Calle Uno')).toBeTruthy();
  expect(screen.getByText('Municipio: Abengibre')).toBeTruthy();
  expect(screen.getAllByText('Precio: 1,500 €/L')).toHaveLength(2);
  expect(screen.getByText('Horario: 24 horas')).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Ver Primera'));
  expect(mockPush).toHaveBeenCalledWith('/manual-station');
  expect(screen.getByText('Provincia: Albacete')).toBeTruthy();
  expect(screen.getByText('Código postal: 02001')).toBeTruthy();
  expect(screen.getByText('Coordenadas: 39.12346, -1.23457')).toBeTruthy();
  expect(screen.getByText('Combustible: Gasolina 95 (G95)')).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
  for (const forbidden of [
    /Distancia:/,
    /línea recta/,
    /Alcance/,
    /autonomía/i,
    /desplazamiento/,
    /Coste efectivo/,
  ]) {
    expect(screen.queryByText(forbidden)).toBeNull();
  }
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  expect(screen.getByLabelText('Ver Primera')).toBeTruthy();
  expect(search).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Ver Estación'));
  expect(screen.getByText('Estación')).toBeTruthy();
  expect(screen.getByText('Horario: Horario no disponible')).toBeTruthy();
  expect(screen.queryByText(/Dirección:/)).toBeNull();
  expect(screen.getByTestId('manual-flow').props.children).toContain(
    'selected:002',
  );
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  await fireEvent.press(screen.getByLabelText('Volver a búsqueda'));
  expect(screen.getByTestId('manual-flow').props.children).toBe(
    'session:none;results:none;selected:none',
  );
});

test('empty is distinct and retry keeps only municipality and fuel', async () => {
  search
    .mockResolvedValueOnce({ items: [], freshness })
    .mockResolvedValueOnce({ items: [station], freshness });
  await show();
  expect(
    await screen.findByText(
      'No se han encontrado estaciones para este municipio y combustible.',
    ),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Repetir búsqueda'));
  expect(await screen.findByLabelText('Ver Primera')).toBeTruthy();
  expect(search).toHaveBeenCalledTimes(2);
  expect(search.mock.calls.map(([params]) => params)).toEqual([
    { municipalityId: '02001', fuelId: '01' },
    { municipalityId: '02001', fuelId: '01' },
  ]);
});

test.each([
  [
    new ApiHttpError(503),
    'Los datos de precios no están disponibles temporalmente. Inténtalo de nuevo.',
  ],
  [
    new ApiHttpError(502),
    'No hemos podido procesar los datos de precios. Inténtalo más tarde.',
  ],
  [
    new ApiTimeoutError(),
    'El servicio tarda demasiado en responder. Inténtalo de nuevo.',
  ],
  [
    new ApiNetworkError(),
    'No se puede conectar con el servicio. Comprueba tu conexión.',
  ],
  [
    new ApiPayloadError('private'),
    'Los datos recibidos no se pueden mostrar ahora.',
  ],
])('manual result error %p is safe and retryable', async (error, message) => {
  search
    .mockRejectedValueOnce(error)
    .mockResolvedValueOnce({ items: [station], freshness });
  await show();
  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.queryByText(/private/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Reintentar búsqueda'));
  expect(await screen.findByLabelText('Ver Primera')).toBeTruthy();
  expect(search).toHaveBeenCalledTimes(2);
});

test('direct manual detail without selection recovers without a fetch', async () => {
  await show(true);
  expect(screen.getByText('No hay una estación seleccionada.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Volver a búsqueda'));
  expect(mockReplace).toHaveBeenCalledWith('/manual');
  expect(search).not.toHaveBeenCalled();
});

test('unmount ignores late station response', async () => {
  let release!: (value: {
    items: ManualStation[];
    freshness: Freshness;
  }) => void;
  search.mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const view = await show();
  await waitFor(() => expect(search).toHaveBeenCalledTimes(1));
  expect(screen.getByText('Buscando estaciones por municipio…')).toBeTruthy();
  await view.unmount();
  await act(async () => release({ items: [station], freshness }));
  expect(screen.queryByLabelText('Ver Primera')).toBeNull();
});

test('direct manual results without a session stay idle and recover', async () => {
  await render(
    <ManualSearchProvider>
      <ManualResultsScreen />
    </ManualSearchProvider>,
  );
  expect(screen.getByText('No hay una búsqueda manual activa.')).toBeTruthy();
  expect(search).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Volver a búsqueda'));
  expect(mockReplace).toHaveBeenCalledWith('/manual');
});

test('«Ir» in manual results and detail opens Google Maps to the station', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    search.mockResolvedValue({ items: [station], freshness });
    await show();
    const toStation =
      'https://www.google.com/maps/dir/?api=1&destination=39.123456,-1.234567&travelmode=driving';
    await fireEvent.press(
      await screen.findByLabelText('Ir a Primera con Google Maps'),
    );
    expect(openURL).toHaveBeenLastCalledWith(toStation);
    await fireEvent.press(screen.getByLabelText('Ver Primera'));
    await fireEvent.press(
      screen.getByLabelText('Ir a Primera con Google Maps'),
    );
    expect(openURL).toHaveBeenLastCalledWith(toStation);
    expect(openURL).toHaveBeenCalledTimes(2);
  } finally {
    openURL.mockRestore();
  }
});
