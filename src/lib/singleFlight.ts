/** Wraps an async function so a call made while one is already running is ignored. */
export function singleFlight<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
  let running: Promise<void> | null = null;
  return (...args: A): Promise<void> => {
    if (running) return Promise.resolve();
    running = fn(...args).finally(() => {
      running = null;
    });
    return running;
  };
}
