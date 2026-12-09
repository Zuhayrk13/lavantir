import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { cameraForSpot, ISLAND_OVERVIEW } from '@/features/map/camera';

test('flies to a spot tilted and close', () => {
  const cam = cameraForSpot(SEED_SPOTS[0]);
  expect(cam.pitch).toBe(62);
  expect(cam.zoomLevel).toBe(14.5);
  expect(cam.animationDuration).toBe(1800);
  expect(cam.centerCoordinate).toEqual(SEED_SPOTS[0].coordinate);
});

test('heading is stable per spot and within -40..40', () => {
  for (const s of SEED_SPOTS) {
    const h = cameraForSpot(s).heading;
    expect(h).toBe(cameraForSpot(s).heading);
    expect(h).toBeGreaterThanOrEqual(-40);
    expect(h).toBeLessThanOrEqual(40);
  }
  expect(new Set(SEED_SPOTS.map((s) => cameraForSpot(s).heading)).size).toBeGreaterThan(3);
});

test('island overview is tilted', () => {
  expect(ISLAND_OVERVIEW.pitch).toBe(45);
});
