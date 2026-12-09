import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AppState } from 'react-native';

import { useUserLocation } from '@/features/map/useUserLocation';

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));

const request = Location.requestForegroundPermissionsAsync as jest.Mock;
const watch = Location.watchPositionAsync as jest.Mock;

let appStateHandler: ((s: string) => void) | undefined;
beforeEach(() => {
  jest.clearAllMocks();
  appStateHandler = undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, h) => {
    appStateHandler = h as (s: string) => void;
    return { remove: jest.fn() } as never;
  });
});

test('reports when the user can no longer be asked, so Settings is the only way', async () => {
  request.mockResolvedValue({ status: 'denied', canAskAgain: false });
  const { result } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(result.current.permission).toBe('denied'));
  expect(result.current.canAskAgain).toBe(false);
});

test('re-checks permission when the app returns to the foreground', async () => {
  request.mockResolvedValueOnce({ status: 'denied', canAskAgain: false });
  request.mockResolvedValue({ status: 'granted', canAskAgain: true });
  watch.mockResolvedValue({ remove: jest.fn() });
  const { result } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(result.current.permission).toBe('denied'));
  await act(async () => appStateHandler?.('active'));
  await waitFor(() => expect(result.current.permission).toBe('granted'));
});

test('stops a location watch that starts after the hook is gone', async () => {
  request.mockResolvedValue({ status: 'granted', canAskAgain: true });
  const sub = { remove: jest.fn() };
  let resolveWatch: (s: typeof sub) => void = () => {};
  watch.mockReturnValue(new Promise((r) => (resolveWatch = r)));
  const { unmount } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(watch).toHaveBeenCalled());
  await unmount();
  await act(async () => resolveWatch(sub));
  expect(sub.remove).toHaveBeenCalled();
});
