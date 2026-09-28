import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack } from 'expo-router';

import { VehicleProvider } from '../state/VehicleContext';
import { createVehicleRepository } from '../storage/vehicleRepository';

const vehicleRepository = createVehicleRepository(AsyncStorage);

export default function RootLayout() {
  return (
    <VehicleProvider repository={vehicleRepository}>
      <Stack screenOptions={{ headerShown: false }} />
    </VehicleProvider>
  );
}
