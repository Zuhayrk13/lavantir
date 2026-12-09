import { create } from 'zustand';

import type { User } from './types';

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

type DiscoveryState = {
  discoveredIds: Set<string>;
  setDiscovered(ids: string[]): void;
  add(id: string): void;
};

export const useDiscoveryStore = create<DiscoveryState>((set) => ({
  discoveredIds: new Set(),
  setDiscovered: (ids) => set({ discoveredIds: new Set(ids) }),
  add: (id) => set((s) => ({ discoveredIds: new Set(s.discoveredIds).add(id) })),
}));
