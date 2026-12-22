import { useEffect } from 'react';

/** Colours the page behind the app, and the browser's own bars on phones, like the app. */
export function usePageColor(color: string) {
  useEffect(() => {
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [color]);
}
