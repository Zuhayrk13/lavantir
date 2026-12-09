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
