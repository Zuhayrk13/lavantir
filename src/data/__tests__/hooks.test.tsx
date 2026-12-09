import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DataProvider } from '@/data/DataProvider';
import { useRestaurants } from '@/data/hooks';
import { createMockRepositories } from '@/data/mock/mockRepositories';
import type { Restaurant } from '@/data/types';

test('does not show the previous spot’s restaurants while the next spot loads', async () => {
  const repos = createMockRepositories();
  const real = repos.restaurants.listForSpot;
  let releaseB: () => void = () => {};
  repos.restaurants.listForSpot = (id: string) =>
    id === 'spot-b'
      ? new Promise<Restaurant[]>((r) => (releaseB = () => r([])))
      : real('gris-gris');
  const wrapper = ({ children }: { children: ReactNode }) => <DataProvider repositories={repos}>{children}</DataProvider>;

  const { result, rerender } = await renderHook(({ id }: { id: string }) => useRestaurants(id), {
    wrapper,
    initialProps: { id: 'spot-a' },
  });
  await waitFor(() => expect(result.current.data?.length).toBeGreaterThan(0));

  await rerender({ id: 'spot-b' });
  expect(result.current.data).toBeUndefined();
  expect(result.current.loading).toBe(true);
  await act(async () => releaseB());
  await waitFor(() => expect(result.current.data).toEqual([]));
});
