import { render, screen } from '@testing-library/react-native';

import Index from '../src/app/index';

test('renders the root route under Expo Router', async () => {
  await render(<Index />);
  expect(screen.getByText('FuelRoute ES')).toBeTruthy();
  expect(screen.getByText('El MVP móvil está en construcción')).toBeTruthy();
});
