import { useEffect } from 'react';

import type { ThemeColors } from './theme/tokens';

/** Everything the browser draws itself: the page behind the app, its own bars, scrollbars and filled-in passwords. */
export function usePageColor(dark: boolean, { bg, surface, text }: ThemeColors) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    root.style.colorScheme = dark ? 'dark' : 'light';
    // Used by the autofill rule in public/index.html.
    root.style.setProperty('--field', surface);
    root.style.setProperty('--field-text', text);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }, [dark, bg, surface, text]);
}
