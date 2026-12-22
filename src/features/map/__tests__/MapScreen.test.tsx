import { render, screen } from '@testing-library/react-native';

import { MapScreen } from '@/features/map/MapScreen';
import { ThemeProvider } from '@/ui';

jest.mock('@/features/map/config', () => ({ prepareMapbox: () => false }));

test('explains how to add the Mapbox token when it is missing', async () => {
  await render(
    <ThemeProvider>
      <MapScreen />
    </ThemeProvider>,
  );
  expect(screen.getByText(/EXPO_PUBLIC_MAPBOX_TOKEN/)).toBeTruthy();
});
