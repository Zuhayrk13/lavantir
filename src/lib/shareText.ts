import { Share } from 'react-native';

/** Opens the phone's share menu with a message. */
export const shareText = (message: string): Promise<void> =>
  Share.share({ message }).then(
    () => {},
    () => {},
  );
