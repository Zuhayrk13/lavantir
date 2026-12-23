import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, type ComponentRef, type RefObject } from 'react';
import { useWindowDimensions, type View } from 'react-native';
import { create } from 'zustand';

import { useActiveSponsored, useRepositories } from '@/data/hooks';
import { readJson, writeJson } from '@/data/mock/storage';
import { mauritiusDay, sponsoredStatus } from '@/lib/sponsored';

const HIDDEN = 'hidden-ads';
const COUNTED = 'counted-ads';

/** Ads this person hid. Kept on this device only. Null until read, so a hidden ad never flashes by. */
const useHidden = create<{ ids: string[] | null; load(): void; hide(id: string): void }>((set, get) => ({
  ids: null,
  load: () => {
    if (!get().ids) readJson<string[]>(HIDDEN, []).then((ids) => set({ ids: Array.isArray(ids) ? ids : [] }));
  },
  hide: (id) => {
    const ids = [...(get().ids ?? []), id].slice(-200);
    set({ ids });
    writeJson(HIDDEN, ids).catch(() => {});
  },
}));

export const hideAd = (id: string) => useHidden.getState().hide(id);

/** The ads this person can see now. */
export function useSponsored() {
  const { data } = useActiveSponsored();
  const hidden = useHidden((s) => s.ids);
  useEffect(() => useHidden.getState().load(), []);
  // Checked again here: without signal the list can be from another day.
  return useMemo(
    () => (hidden && data ? data.filter((ad) => !hidden.includes(ad.id) && sponsoredStatus(ad) === 'running') : []),
    [data, hidden],
  );
}

let counted: Promise<{ day: string; keys: string[] }> | null = null;

/** Counts a view or tap, once a day per ad on this device. */
export function useCountAd() {
  const repos = useRepositories();
  return useCallback(
    async (id: string, tapped: boolean) => {
      counted ??= readJson(COUNTED, { day: '', keys: [] as string[] });
      const today = mauritiusDay();
      const list = await counted;
      if (list.day !== today) Object.assign(list, { day: today, keys: [] });
      const key = `${id}:${tapped ? 'tap' : 'view'}`;
      if (list.keys.includes(key)) return;
      list.keys.push(key);
      // A number that gets lost without signal is not worth bothering anyone with.
      await Promise.all([writeJson(COUNTED, list), repos.sponsored.count(id, tapped)]).catch(() => {});
    },
    [repos],
  );
}

const LOOK_MS = 1000;

/** Calls `onSeen` once, after at least half of the view was on screen for about a second. */
export function useSeen(ref: RefObject<ComponentRef<typeof View> | null>, onSeen: () => void, enabled: boolean) {
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const done = useRef(false);
  const latest = useRef(onSeen);
  useEffect(() => {
    latest.current = onSeen;
  });
  useEffect(() => {
    if (!enabled || !focused || done.current) return;
    let looks = 0;
    const timer = setInterval(() => {
      ref.current?.measureInWindow((_x, y, _w, h) => {
        const visible = Math.min(y + h, height) - Math.max(y, 0);
        looks = h > 0 && visible >= h / 2 ? looks + 1 : 0;
        if (looks < 2 || done.current) return;
        done.current = true;
        clearInterval(timer);
        latest.current();
      });
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [ref, enabled, focused, height]);
}
