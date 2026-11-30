import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import {
  GO_OPEN_FAILED_MESSAGE,
  GO_UNAVAILABLE_MESSAGE,
  GoButton,
} from '../src/components/GoButton';

const expectedUrl =
  'https://www.google.com/maps/dir/?api=1&destination=37.380000,-5.980000&travelmode=driving';

describe('GoButton', () => {
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL');
  });

  afterEach(() => {
    openURL.mockRestore();
  });

  test('opens Google Maps directions to the station', async () => {
    openURL.mockResolvedValue(undefined);
    await render(
      <GoButton station={{ latitude: 37.38, longitude: -5.98 }} name="Sur" />,
    );
    const button = screen.getByLabelText('Ir a Sur con Google Maps');
    expect(button).toBeEnabled();
    await fireEvent.press(button);
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith(expectedUrl);
    expect(await screen.findByText('Ir')).toBeTruthy();
    expect(screen.queryByText(GO_OPEN_FAILED_MESSAGE)).toBeNull();
  });

  test('shows a user-facing message when the URL cannot be opened', async () => {
    openURL.mockRejectedValue(new Error('No app to handle https://...'));
    await render(
      <GoButton station={{ latitude: 37.38, longitude: -5.98 }} name="Sur" />,
    );
    await fireEvent.press(screen.getByLabelText('Ir a Sur con Google Maps'));
    expect(await screen.findByText(GO_OPEN_FAILED_MESSAGE)).toBeTruthy();
    expect(screen.queryByText(/https?:|No app/)).toBeNull();
  });

  test('clears the error after a later successful attempt', async () => {
    openURL
      .mockRejectedValueOnce(new Error('busy'))
      .mockResolvedValue(undefined);
    await render(
      <GoButton station={{ latitude: 37.38, longitude: -5.98 }} name="Sur" />,
    );
    const button = screen.getByLabelText('Ir a Sur con Google Maps');
    await fireEvent.press(button);
    expect(await screen.findByText(GO_OPEN_FAILED_MESSAGE)).toBeTruthy();
    await fireEvent.press(button);
    await screen.findByText('Ir');
    expect(screen.queryByText(GO_OPEN_FAILED_MESSAGE)).toBeNull();
    expect(openURL).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['NaN', { latitude: Number.NaN, longitude: -5.98 }],
    ['0,0', { latitude: 0, longitude: 0 }],
    ['out of range', { latitude: 91, longitude: -5.98 }],
  ])(
    'is disabled with an explanation for %s coordinates',
    async (_label, station) => {
      await render(<GoButton station={station} name="Sur" />);
      const button = screen.getByLabelText('Ir a Sur con Google Maps');
      expect(button).toBeDisabled();
      expect(button.props.accessibilityHint).toBe(GO_UNAVAILABLE_MESSAGE);
      expect(screen.getByText(GO_UNAVAILABLE_MESSAGE)).toBeTruthy();
      await fireEvent.press(button);
      expect(openURL).not.toHaveBeenCalled();
    },
  );
});
