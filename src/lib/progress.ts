export function islandProgress(discovered: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.min(discovered, total) / total) * 100);
}
