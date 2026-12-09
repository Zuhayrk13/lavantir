import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { usePrefs } from '@/data/prefs';

import { darkTheme, lightTheme, type Theme } from './tokens';

const ThemeContext = createContext<Theme>(lightTheme);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const mode = usePrefs((s) => s.themeMode);
  const dark = mode === 'system' ? scheme === 'dark' : mode === 'dark';
  return <ThemeContext.Provider value={dark ? darkTheme : lightTheme}>{children}</ThemeContext.Provider>;
}

export const useTheme = (): Theme => useContext(ThemeContext);
