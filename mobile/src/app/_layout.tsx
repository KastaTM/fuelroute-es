import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack } from 'expo-router';

import { ManualSearchProvider } from '../state/ManualSearchContext';
import { NearbySearchProvider } from '../state/NearbySearchContext';
import { VehicleProvider } from '../state/VehicleContext';
import { createVehicleRepository } from '../storage/vehicleRepository';

const vehicleRepository = createVehicleRepository(AsyncStorage);

export default function RootLayout() {
  return (
    <VehicleProvider repository={vehicleRepository}>
      <NearbySearchProvider>
        <ManualSearchProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </ManualSearchProvider>
      </NearbySearchProvider>
    </VehicleProvider>
  );
}
