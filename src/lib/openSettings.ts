import { Linking } from 'react-native';

/** Where someone can allow location after saying no. */
export const openLocationSettings = () => void Linking.openSettings();
