import { ISLAND, islandArea, project, wrapName } from '@/features/island/islandShape';

test('the island fits its frame, the right way up', () => {
  expect(ISLAND.districts).toHaveLength(9);
  for (const at of [[57.3249, -20.4542], [57.8038, -20.272], [57.5555, -20.0039], [57.5321, -20.5245]] as [number, number][]) {
    const [x, y] = project(at);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(ISLAND.width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(ISLAND.height);
  }
  const [north, south] = [project([57.55, -20.0]), project([57.55, -20.5])];
  expect(north[1]).toBeLessThan(south[1]);
  // Not squashed: 10 km east and 10 km north are the same length.
  const o = project([57.5, -20.25]);
  const east = project([57.5 + 10 / 104.44, -20.25])[0] - o[0];
  const up = o[1] - project([57.5, -20.25 + 10 / 110.57])[1];
  expect(east / up).toBeCloseTo(1, 1);
});

test('every discovery is visible, however small its area, and finished districts are whole', () => {
  const spots = [
    { id: 'a', coordinate: [57.5, -20.2] as [number, number], region: 'Moka' },
    { id: 'b', coordinate: [57.501, -20.2] as [number, number], region: 'Moka' },
    { id: 'c', coordinate: [57.7, -20.3] as [number, number], region: 'Flacq' },
  ];
  const area = islandArea(spots, new Set(['a', 'c']));
  expect(area.circles.map((c) => c.id)).toEqual(['a', 'c']);
  for (const c of area.circles) expect(c.r).toBeGreaterThanOrEqual(6);
  expect(area.complete).toEqual(new Set(['Flacq']));
});

test('an islet far to the north still shows, as a dot at the edge', () => {
  const flat = { id: 'flat-island', coordinate: [57.657167, -19.876163] as [number, number], region: 'Rivière du Rempart' };
  const [c] = islandArea([flat], new Set(['flat-island'])).circles;
  expect(c.offshore).toBe(true);
  expect(c.y).toBeGreaterThan(0);
});

test('long names are split over two lines at a space, and never lose a word', () => {
  expect(wrapName('Gris Gris', 14)).toEqual(['Gris Gris']);
  expect(wrapName('Black River Gorges Viewpoint', 14)).toEqual(['Black River', 'Gorges Viewpoint']);
  expect(wrapName('Pointe-aux-Canonniers', 14)).toEqual(['Pointe-aux-Canonniers']);
});
