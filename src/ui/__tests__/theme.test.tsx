import { renderHook } from '@testing-library/react-native';
import * as RN from 'react-native';
import type { ReactNode } from 'react';

import { ThemeProvider, useTheme } from '@/ui/theme/ThemeProvider';
import { darkTheme, lightTheme } from '@/ui/theme/tokens';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

afterEach(() => jest.restoreAllMocks());

test('uses the dark theme when the phone is in dark mode', async () => {
  jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
  const { result } = await renderHook(() => useTheme(), { wrapper });
  expect(result.current.colors.bg).toBe(darkTheme.colors.bg);
});

test('uses the light theme otherwise', async () => {
  jest.spyOn(RN, 'useColorScheme').mockReturnValue('light');
  const { result } = await renderHook(() => useTheme(), { wrapper });
  expect(result.current.colors.bg).toBe(lightTheme.colors.bg);
  expect(lightTheme.colors.bg).not.toBe(darkTheme.colors.bg);
});

/** WCAG contrast between two hex colours. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test('every text colour is readable on every background, in light and dark mode', () => {
  for (const { colors } of [lightTheme, darkTheme])
    for (const text of ['text', 'textMuted', 'primary', 'accent'] as const)
      for (const bg of ['bg', 'surface'] as const)
        expect([text, bg, contrast(colors[text], colors[bg]) >= 4.5]).toEqual([text, bg, true]);
  for (const { colors } of [lightTheme, darkTheme]) expect(contrast(colors.onPrimary, colors.primary)).toBeGreaterThanOrEqual(4.5);
});
