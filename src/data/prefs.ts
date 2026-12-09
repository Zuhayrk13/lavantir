import { create } from 'zustand';

import { readJson, writeJson } from './mock/storage';

export type ThemeMode = 'system' | 'light' | 'dark';
/** standard: 3D Mapbox Standard with buildings and landmarks. satellite: real imagery with 3D terrain. */
export type MapStyleName = 'standard' | 'satellite';
/** auto follows the real time of day in Mauritius. */
export type LightMode = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';

export type Prefs = {
  themeMode: ThemeMode;
  mapStyle: MapStyleName;
  lightMode: LightMode;
  /** Slowly circle around a spot after flying to it. */
  orbit: boolean;
  haptics: boolean;
  onboarded: boolean;
};

const DEFAULTS: Prefs = {
  themeMode: 'system',
  mapStyle: 'standard',
  lightMode: 'auto',
  orbit: true,
  haptics: true,
  onboarded: false,
};

type PrefsState = Prefs & {
  loaded: boolean;
  load(): Promise<void>;
  set<K extends keyof Prefs>(key: K, value: Prefs[K]): void;
};

/** Device-level settings (not tied to an account). */
export const usePrefs = create<PrefsState>((set, get) => ({
  ...DEFAULTS,
  loaded: false,
  async load() {
    const stored = await readJson<Partial<Prefs>>('prefs', {});
    set({ ...DEFAULTS, ...(stored && typeof stored === 'object' ? stored : {}), loaded: true });
  },
  set(key, value) {
    set({ [key]: value } as Partial<PrefsState>);
    const { loaded: _loaded, load: _load, set: _set, ...prefs } = get();
    writeJson('prefs', prefs).catch(() => {});
  },
}));
