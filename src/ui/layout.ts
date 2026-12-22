import { Platform, useWindowDimensions } from 'react-native';

const web = Platform.OS === 'web';

/** On computers, pages stay in a readable column in the middle. Phones always use the full width. */
export const COLUMN = web ? ({ width: '100%', maxWidth: 640, alignSelf: 'center' } as const) : undefined;
/** Same, for controls that float over the map. */
export const FLOATING = web ? ({ width: '100%', maxWidth: 440, alignSelf: 'center' } as const) : undefined;

/** For cards placed with left and right. */
export const CENTERED = web ? ({ maxWidth: 440, marginHorizontal: 'auto' } as const) : undefined;

/** The width a page really has. Use this instead of the window's width to size things on a page. */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return web ? Math.min(width, 640) : width;
}

/** A browser window with room for a panel next to the map. */
export function useIsWide(): boolean {
  const { width } = useWindowDimensions();
  return web && width >= 900;
}
