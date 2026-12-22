import { create } from 'zustand';

type SyncState = {
  /** The last request failed because there was no connection. */
  offline: boolean;
  /** Unlocks kept on this phone that still have to be sent. */
  pending: number;
  /** Unlocks the database refused when they were finally sent. */
  rejected: { spotIds: string[]; message: string } | null;
  /** Bumped when saved data turned out to be out of date, so screens load it again. */
  version: number;
  bump(): void;
};

export const useSyncStore = create<SyncState>((set) => ({
  offline: false,
  pending: 0,
  rejected: null,
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));
