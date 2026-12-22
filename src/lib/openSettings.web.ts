import { Alert } from '@/ui/alert';

/** A website cannot open the browser's settings, so explain where to look. */
export const openLocationSettings = () =>
  Alert.alert(
    'Location is blocked',
    'Your browser blocks location for this website. Tap the icon next to the address, allow Location, then reload the page.',
  );
