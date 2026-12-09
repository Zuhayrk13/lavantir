import { singleFlight } from '@/lib/singleFlight';

test('a second call while the first is running is ignored', async () => {
  let release: () => void = () => {};
  const work = jest.fn((_id: string) => new Promise<void>((r) => (release = r)));
  const run = singleFlight(work);
  const first = run('a');
  const second = run('a');
  release();
  await first;
  await second;
  expect(work).toHaveBeenCalledTimes(1);
});

test('can run again once the first call finished, even if it failed', async () => {
  const work = jest.fn().mockRejectedValueOnce(new Error('disk full')).mockResolvedValue(undefined);
  const run = singleFlight(work);
  await expect(run()).rejects.toThrow('disk full');
  await run();
  expect(work).toHaveBeenCalledTimes(2);
});
