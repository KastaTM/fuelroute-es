import * as Location from 'expo-location';

import { expoLocationGateway } from '../src/location/currentLocation';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  hasServicesEnabledAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const requestPermission =
  Location.requestForegroundPermissionsAsync as jest.Mock;
const getPosition = Location.getCurrentPositionAsync as jest.Mock;

test.each([
  [{ granted: true, ios: { scope: 'whenInUse', accuracy: 'full' } }, false],
  [{ granted: true, ios: { scope: 'whenInUse', accuracy: 'reduced' } }, true],
  [{ granted: true, android: { accuracy: 'fine' } }, false],
  [{ granted: true, android: { accuracy: 'coarse' } }, true],
  [{ granted: true }, false],
  [{ granted: false, ios: { scope: 'none', accuracy: 'reduced' } }, true],
])('permission %j -> approximate %p', async (response, approximate) => {
  requestPermission.mockResolvedValue(response);
  await expect(
    expoLocationGateway.requestForegroundPermission(),
  ).resolves.toEqual({ granted: response.granted, approximate });
});

test('position carries the accuracy radius in meters', async () => {
  getPosition.mockResolvedValue({
    coords: { latitude: 40.42, longitude: -3.7, accuracy: 2500 },
  });
  await expect(expoLocationGateway.getCurrentPosition()).resolves.toEqual({
    latitude: 40.42,
    longitude: -3.7,
    accuracyMeters: 2500,
  });
});
