import { syncMessage } from '@/features/sync/SyncStatus';

test('says what is going on, and nothing when all is well', () => {
  expect(syncMessage(false, 0)).toBeNull();
  expect(syncMessage(true, 0)).toMatch(/saved places/);
  expect(syncMessage(true, 1)).toBe('1 unlock saved, sent when you have signal');
  expect(syncMessage(false, 2)).toBe('Sending 2 unlocks…');
});
