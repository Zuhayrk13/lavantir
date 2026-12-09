import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { cameraForSpot, ISLAND_OVERVIEW, MIN_ZOOM, previewCameraForSpot } from '@/features/map/camera';
import { lightPresetFor, mauritiusHour } from '@/features/map/mapStyles';

test('flies to a spot steep and close', () => {
  const cam = cameraForSpot(SEED_SPOTS[0]);
  expect(cam.pitch).toBeGreaterThanOrEqual(60);
  expect(cam.zoomLevel).toBeGreaterThan(14);
  expect(cam.centerCoordinate).toEqual(SEED_SPOTS[0].coordinate);
});

test('preview camera is wider than the spot camera', () => {
  const s = SEED_SPOTS[3];
  expect(previewCameraForSpot(s).zoomLevel).toBeLessThan(cameraForSpot(s).zoomLevel);
  expect(previewCameraForSpot(s).heading).toBe(cameraForSpot(s).heading);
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

test('island overview is tilted and inside the zoom limit', () => {
  expect(ISLAND_OVERVIEW.pitch).toBeGreaterThan(30);
  expect(ISLAND_OVERVIEW.zoomLevel).toBeGreaterThanOrEqual(MIN_ZOOM);
});

test('live lighting follows Mauritius time (UTC+4)', () => {
  // 02:00 UTC = 06:00 in Mauritius
  expect(lightPresetFor('auto', new Date(Date.UTC(2026, 0, 1, 2, 0)))).toBe('dawn');
  expect(lightPresetFor('auto', new Date(Date.UTC(2026, 0, 1, 8, 0)))).toBe('day');
  expect(lightPresetFor('auto', new Date(Date.UTC(2026, 0, 1, 14, 0)))).toBe('dusk');
  expect(lightPresetFor('auto', new Date(Date.UTC(2026, 0, 1, 18, 0)))).toBe('night');
  expect(lightPresetFor('night', new Date(Date.UTC(2026, 0, 1, 8, 0)))).toBe('night');
  expect(mauritiusHour(new Date(Date.UTC(2026, 0, 1, 22, 30)))).toBeCloseTo(2.5);
});
