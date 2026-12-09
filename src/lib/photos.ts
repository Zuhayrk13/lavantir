import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [4, 5],
  quality: 0.8,
};

export type PickResult = { uri: string } | { error: 'camera-denied' } | null;

/** Opens the photo library or the camera. Returns null when the user cancels. */
export async function pickPhoto(source: 'library' | 'camera'): Promise<PickResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { error: 'camera-denied' };
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(PICK_OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
  if (result.canceled || !result.assets?.[0]) return null;
  return { uri: result.assets[0].uri };
}

/** Picker files live in the cache, which the OS can wipe. Copy into app documents so posts keep their photo. */
export async function persistPhoto(uri: string): Promise<string> {
  const dir = new Directory(Paths.document, 'posts');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`);
  await new File(uri).copy(dest);
  return dest.uri;
}
