import { regionFor } from '@/lib/regions';
import { validateRestaurantForm, validateSpotForm } from '@/lib/submission';

const okSpot = {
  name: 'Secret Pool', category: 'waterfall' as const, difficulty: 'easy' as const, description: '',
  coordinate: [57.45, -20.35] as [number, number], photoUris: ['file:///a.jpg'],
};

describe('validateSpotForm', () => {
  it('accepts a complete spot', () => expect(validateSpotForm(okSpot)).toEqual({}));
  it('needs a name, a place in Mauritius and 1 to 3 photos', () => {
    expect(validateSpotForm({ ...okSpot, name: ' x ' }).name).toBeTruthy();
    expect(validateSpotForm({ ...okSpot, coordinate: [2.35, 48.85] }).coordinate).toBeTruthy();
    expect(validateSpotForm({ ...okSpot, coordinate: null }).coordinate).toBeTruthy();
    expect(validateSpotForm({ ...okSpot, photoUris: [] }).photos).toBeTruthy();
    expect(validateSpotForm({ ...okSpot, photoUris: ['a', 'b', 'c', 'd'] }).photos).toBeTruthy();
    expect(validateSpotForm({ ...okSpot, description: 'x'.repeat(1001) }).description).toBeTruthy();
  });
});

describe('validateRestaurantForm', () => {
  const spot: [number, number] = [57.528, -20.524];
  const ok = { name: 'Ti Boutik', cuisine: 'Creole', note: '', coordinate: [57.53, -20.52] as [number, number] };
  it('accepts a place near the spot', () => expect(validateRestaurantForm(ok, spot)).toEqual({}));
  it('needs a name and to be within 5 km', () => {
    expect(validateRestaurantForm({ ...ok, name: '' }, spot).name).toBeTruthy();
    expect(validateRestaurantForm({ ...ok, coordinate: [57.7, -20.1] }, spot).coordinate).toMatch(/5 km/);
  });
});

test('regionFor picks the nearest district', () => {
  expect(regionFor([57.32, -20.45])).toBe('Black River');
  expect(regionFor([57.5, -20.16])).toBe('Port Louis');
  expect(regionFor([57.8, -20.27])).toBe('Flacq');
});
