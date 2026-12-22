export const palette = {
  lagoon: '#0FB5AE',
  lagoonDeep: '#08797A',
  sand: '#F4E7D3',
  forest: '#1F5C46',
  coral: '#FF6F59',
  coralDeep: '#C93C26',
  white: '#FFFFFF',
  n50: '#F7F8F8',
  n100: '#EEF0F0',
  n200: '#DDE1E1',
  n400: '#9AA3A3',
  n600: '#5C6666',
  n800: '#222929',
  n900: '#121717',
  black: '#0A0D0D',
};

export const fonts = {
  display: 'Fraunces_600SemiBold',
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radii = { sm: 8, md: 16, lg: 24, pill: 999 } as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6, textTransform: 'uppercase' as const },
};
export type TypeVariant = keyof typeof type;

export type ThemeColors = {
  bg: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  border: string;
  fog: string;
};

export type Theme = {
  dark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  type: typeof type;
};

export const lightTheme: Theme = {
  dark: false,
  colors: {
    bg: palette.n50,
    surface: palette.white,
    surfaceElevated: palette.white,
    text: palette.n900,
    textMuted: palette.n600,
    primary: palette.lagoonDeep,
    onPrimary: palette.white,
    // Error messages and fees are written in this colour: plain coral is too pale to read on white.
    accent: palette.coralDeep,
    border: palette.n200,
    fog: '#7F8C96',
  },
  spacing,
  radii,
  type,
};

export const darkTheme: Theme = {
  dark: true,
  colors: {
    bg: palette.black,
    surface: palette.n900,
    surfaceElevated: palette.n800,
    text: palette.n50,
    textMuted: palette.n400,
    primary: palette.lagoon,
    onPrimary: palette.black,
    accent: palette.coral,
    border: '#2C3434',
    fog: '#000000',
  },
  spacing,
  radii,
  type,
};
