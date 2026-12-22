import { router } from 'expo-router';

/**
 * The map is always addressed as /(tabs): plain / also matches the welcome page, which the router refuses to open
 * when you are logged in, and then nothing happens.
 */

/** Back to the previous page, or to the map when there is none (a link or a reloaded browser page). */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
