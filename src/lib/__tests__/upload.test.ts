import { MAX_PHOTO_WIDTH, photoPath, resizeWidth } from '@/lib/upload';

test('large photos are shrunk to 1280 px wide, small ones untouched', () => {
  expect(MAX_PHOTO_WIDTH).toBe(1280);
  expect(resizeWidth(4032)).toBe(1280);
  expect(resizeWidth(1280)).toBeNull();
  expect(resizeWidth(800)).toBeNull();
});

test('photos are stored in the uploader’s own folder', () => {
  const path = photoPath('user-1', 3);
  expect(path.startsWith('user-1/')).toBe(true);
  expect(path.endsWith('-3.jpg')).toBe(true);
  expect(photoPath('user-1', 0)).not.toBe(photoPath('user-1', 0));
});
