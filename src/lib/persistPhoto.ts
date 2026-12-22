import { Directory, File, Paths } from 'expo-file-system';

/** Picker files live in the cache, which the OS can wipe. Copy into app documents so posts keep their photo. */
export async function persistPhoto(uri: string): Promise<string> {
  const dir = new Directory(Paths.document, 'posts');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`);
  await new File(uri).copy(dest);
  return dest.uri;
}
