import { create } from 'zustand';

import type { UserListName } from './repositories';
import type { Discovery, User } from './types';

type SessionState = {
  user: User | null;
  status: 'loading' | 'signed-in' | 'signed-out';
  setUser(user: User | null): void;
};

export const useSession = create<SessionState>((set) => ({
  user: null,
  status: 'loading',
  setUser: (user) => set({ user, status: user ? 'signed-in' : 'signed-out' }),
}));

type ListsState = {
  lists: Record<UserListName, Set<string>>;
  setList(name: UserListName, ids: string[]): void;
  setHas(name: UserListName, id: string, has: boolean): void;
};

const emptyLists = (): Record<UserListName, Set<string>> => ({ saved: new Set(), liked: new Set(), following: new Set() });

export const useListsStore = create<ListsState>((set) => ({
  lists: emptyLists(),
  setList: (name, ids) => set((s) => ({ lists: { ...s.lists, [name]: new Set(ids) } })),
  setHas: (name, id, has) =>
    set((s) => {
      const next = new Set(s.lists[name]);
      if (has) next.add(id);
      else next.delete(id);
      return { lists: { ...s.lists, [name]: next } };
    }),
}));

type FeedState = {
  /** Bumped after a new post so every feed list reloads. */
  version: number;
  bump(): void;
};

export const useFeedStore = create<FeedState>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

type DiscoveryState = {
  discoveredIds: Set<string>;
  /** When each place was discovered (ISO time), by place id. */
  dates: Map<string, string>;
  setDiscovered(discoveries: Pick<Discovery, 'spotId' | 'discoveredAt'>[]): void;
  add(discovery: Pick<Discovery, 'spotId' | 'discoveredAt'>): void;
};

export const useDiscoveryStore = create<DiscoveryState>((set) => ({
  discoveredIds: new Set(),
  dates: new Map(),
  setDiscovered: (list) =>
    set({ discoveredIds: new Set(list.map((d) => d.spotId)), dates: new Map(list.map((d) => [d.spotId, d.discoveredAt])) }),
  add: ({ spotId, discoveredAt }) =>
    set((s) => ({ discoveredIds: new Set(s.discoveredIds).add(spotId), dates: new Map(s.dates).set(spotId, discoveredAt) })),
}));

type AdminState = {
  /** Bumped after a submission or review so queues and spot lists reload. */
  version: number;
  bump(): void;
};

export const useAdminStore = create<AdminState>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

type ChallengeState = {
  /** Bumped when a challenge changes or a visit may have scored. */
  version: number;
  bump(): void;
};

export const useChallengeStore = create<ChallengeState>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

type SponsoredState = {
  /** Bumped after an admin changes an ad. */
  version: number;
  bump(): void;
};

export const useSponsoredStore = create<SponsoredState>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));
