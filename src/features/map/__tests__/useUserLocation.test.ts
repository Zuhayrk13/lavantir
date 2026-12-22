import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AppState } from 'react-native';

import { resetUserLocation, useUserLocation } from '@/features/map/useUserLocation';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3, High: 4 },
}));

const check = Location.getForegroundPermissionsAsync as jest.Mock;
const request = Location.requestForegroundPermissionsAsync as jest.Mock;
const watch = Location.watchPositionAsync as jest.Mock;
const NOT_ASKED = { status: 'undetermined', canAskAgain: true };
const GRANTED = { status: 'granted', canAskAgain: true };

let handlers: ((s: string) => void)[] = [];
const appState = (s: string) => act(async () => handlers.forEach((h) => h(s)));
beforeEach(() => {
  resetUserLocation();
  jest.clearAllMocks();
  handlers = [];
  check.mockResolvedValue(NOT_ASKED);
  watch.mockResolvedValue({ remove: jest.fn() });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, h) => {
    handlers.push(h as (s: string) => void);
    return { remove: () => (handlers = handlers.filter((x) => x !== h)) } as never;
  });
});

test('reports when the user can no longer be asked, so Settings is the only way', async () => {
  request.mockResolvedValue({ status: 'denied', canAskAgain: false });
  const { result } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(result.current.permission).toBe('denied'));
  expect(result.current.canAskAgain).toBe(false);
});

test('notices permission given in Settings when the app returns', async () => {
  request.mockResolvedValue({ status: 'denied', canAskAgain: false });
  const { result } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(result.current.permission).toBe('denied'));
  check.mockResolvedValue(GRANTED);
  await appState('active');
  await waitFor(() => expect(result.current.permission).toBe('granted'));
  expect(watch).toHaveBeenCalledTimes(1);
});

test('saying no is respected: coming back to the app does not ask again, the button does', async () => {
  // Android: closing the permission question itself makes the app "active" again.
  request.mockResolvedValue({ status: 'denied', canAskAgain: true });
  check.mockResolvedValueOnce(NOT_ASKED).mockResolvedValue({ status: 'denied', canAskAgain: true });
  const { result } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(result.current.permission).toBe('denied'));
  await appState('active');
  expect(request).toHaveBeenCalledTimes(1);
  await act(async () => result.current.retry());
  expect(request).toHaveBeenCalledTimes(2);
});

test('all screens share one precise GPS watch, which stops with the last of them', async () => {
  const remove = jest.fn();
  check.mockResolvedValue(GRANTED);
  watch.mockResolvedValue({ remove });
  const a = await renderHook(() => useUserLocation());
  const b = await renderHook(() => useUserLocation());
  await waitFor(() => expect(watch).toHaveBeenCalled());
  expect(watch).toHaveBeenCalledTimes(1);
  // 200 m is the unlock range: the balanced setting is only good to about 100 m.
  expect(watch.mock.calls[0][0]).toMatchObject({ accuracy: Location.Accuracy.High });
  await act(async () => watch.mock.calls[0][1]({ coords: { longitude: 57.5, latitude: -20.2 } }));
  expect(a.result.current.coordinate).toEqual([57.5, -20.2]);
  expect(b.result.current.coordinate).toEqual([57.5, -20.2]);
  await a.unmount();
  expect(remove).not.toHaveBeenCalled();
  await b.unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});

test('GPS rests while the app is in the background', async () => {
  const remove = jest.fn();
  check.mockResolvedValue(GRANTED);
  watch.mockResolvedValue({ remove });
  await renderHook(() => useUserLocation());
  await waitFor(() => expect(watch).toHaveBeenCalledTimes(1));
  await appState('background');
  expect(remove).toHaveBeenCalledTimes(1);
  await appState('active');
  await waitFor(() => expect(watch).toHaveBeenCalledTimes(2));
});

test('stops a location watch that starts after the screen is gone', async () => {
  check.mockResolvedValue(GRANTED);
  const sub = { remove: jest.fn() };
  let resolveWatch: (s: typeof sub) => void = () => {};
  watch.mockReturnValue(new Promise((r) => (resolveWatch = r)));
  const { unmount } = await renderHook(() => useUserLocation());
  await waitFor(() => expect(watch).toHaveBeenCalled());
  await unmount();
  await act(async () => resolveWatch(sub));
  expect(sub.remove).toHaveBeenCalled();
});
