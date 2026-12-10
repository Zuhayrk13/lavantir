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

test('the feed loads older posts page by page and stops at the end', async () => {
  const { useFeedPager } = jest.requireActual('@/data/hooks') as typeof import('@/data/hooks');
  const repos = createMockRepositories();
  const mk = (i: number) => ({
    id: `p${i}`, author: { id: 'a', displayName: 'A', email: '', avatarColor: '#000' }, spotId: 's', caption: '',
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 100 - i)).toISOString(), likes: 0, gradient: ['#000', '#fff'] as [string, string],
  });
  const all = Array.from({ length: 25 }, (_, i) => mk(i));
  repos.feed.list = async ({ before } = {}) => all.filter((p) => !before || p.createdAt < before).slice(0, 20);
  const wrapper = ({ children }: { children: ReactNode }) => <DataProvider repositories={repos}>{children}</DataProvider>;
  const { result } = await renderHook(() => useFeedPager({}), { wrapper });
  await waitFor(() => expect(result.current.posts).toHaveLength(20));
  await act(async () => result.current.loadMore());
  expect(result.current.posts).toHaveLength(25);
  expect(new Set(result.current.posts.map((p) => p.id)).size).toBe(25);
  await act(async () => result.current.loadMore());
  expect(result.current.posts).toHaveLength(25);
  expect(result.current.done).toBe(true);
});

test('a failed "load more" is reported, not thrown', async () => {
  const { useFeedPager } = jest.requireActual('@/data/hooks') as typeof import('@/data/hooks');
  const repos = createMockRepositories();
  const post = {
    id: 'p1', author: { id: 'a', displayName: 'A', email: '', avatarColor: '#000' }, spotId: 's', caption: '',
    createdAt: '2026-01-01T00:00:00Z', likes: 0, gradient: ['#000', '#fff'] as [string, string],
  };
  repos.feed.list = async ({ before } = {}) => {
    if (before) throw new Error('No internet connection. Please try again.');
    return [post];
  };
  const wrapper = ({ children }: { children: ReactNode }) => <DataProvider repositories={repos}>{children}</DataProvider>;
  const { result } = await renderHook(() => useFeedPager({}), { wrapper });
  await waitFor(() => expect(result.current.posts).toHaveLength(1));
  await act(async () => result.current.loadMore());
  expect(result.current.error?.message).toMatch(/internet/);
  expect(result.current.posts).toHaveLength(1);
});
