export const REVEAL_DURATION_MS = 1200;

/** Radius of the growing colour circle `elapsedMs` into the unlock animation (ease-out cubic). */
export function revealRadiusAt(elapsedMs: number, fullRadiusM: number): number {
  const t = Math.min(Math.max(elapsedMs / REVEAL_DURATION_MS, 0), 1);
  return fullRadiusM * (1 - Math.pow(1 - t, 3));
}
