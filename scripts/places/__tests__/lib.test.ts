/* eslint-disable @typescript-eslint/no-require-imports */
const catalog: [string, string, string, string, string, string][] = require('../catalog.js');
const fees: Record<string, [string, string]> = require('../fees.js');
const lib = require('../lib.js');

test('every catalogue entry fits the database rules and appears once', () => {
  expect(new Set(catalog.map((c) => c[0])).size).toBe(catalog.length);
  expect(new Set(catalog.map((c) => c[1])).size).toBe(catalog.length);
  for (const [osm, id, name, category, difficulty, description] of catalog) {
    expect(osm).toMatch(/^[nwr]\d+$/);
    expect(id).toMatch(/^[a-z0-9-]+$/);
    expect(name.length).toBeLessThanOrEqual(80);
    expect(['waterfall', 'beach', 'viewpoint', 'hike', 'nature', 'heritage']).toContain(category);
    expect(['easy', 'moderate', 'hard']).toContain(difficulty);
    expect(description.length).toBeGreaterThan(10);
    expect(description.length).toBeLessThanOrEqual(1000);
  }
});

test('every nature and heritage place says what it costs, and no fee points at a missing place', () => {
  const ids = new Set(catalog.map((c) => c[1]));
  for (const id of Object.keys(fees)) expect([id, ids.has(id)]).toEqual([id, true]);
  for (const [, id, , category] of catalog) {
    if (category === 'nature' || category === 'heritage') expect([id, id in fees]).toEqual([id, true]);
  }
  for (const [fee, note] of Object.values(fees)) {
    expect(['free', 'paid', 'unknown']).toContain(fee);
    expect(fee === 'free' || note.length > 0).toBe(true);
    expect(note.length).toBeLessThanOrEqual(160);
  }
});

test('overpassQuery asks for exactly the listed objects', () => {
  expect(lib.overpassQuery(['n1', 'w2', 'n3'])).toContain('(node(id:1,3);way(id:2););');
});

describe('districtFor', () => {
  const square = (name: string, x: number) => ({
    tags: { name },
    members: [
      {
        type: 'way',
        role: 'outer',
        geometry: [[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]].map(([lon, lat]) => ({ lon, lat })),
      },
    ],
  });
  const outlines = lib.districtOutlines([square('Flacq', 0), square('Riviere du Rempart', 1)]);
  it('uses the real borders', () => {
    expect(lib.districtFor(outlines, 0.95, 0.5)).toBe('Flacq');
    expect(lib.districtFor(outlines, 1.05, 0.5)).toBe('Rivière du Rempart');
  });
  it('gives islets off the coast the closest district', () => {
    expect(lib.districtFor(outlines, 2.2, 0.9)).toBe('Rivière du Rempart');
  });
});

test('district shapes are closed rings, even when a border is drawn backwards', () => {
  const way = (...pts: [number, number][]) => ({ type: 'way', role: 'outer', geometry: pts.map(([lon, lat]) => ({ lon, lat })) });
  const [shape] = lib.districtShapes([
    { tags: { name: 'Moka' }, members: [way([0, 0], [0.5, 0.00001], [1, 0], [1, 1]), way([0, 0], [0, 1], [1, 1])] },
  ]);
  expect(shape.rings).toHaveLength(1);
  expect(shape.rings[0][0]).toEqual(shape.rings[0][shape.rings[0].length - 1]);
  expect(shape.rings[0]).toHaveLength(5); // the almost-straight point is gone
});

test('toSql escapes quotes and never overwrites places an admin checked', () => {
  const sql = lib.toSql([
    { id: 'x', name: "Trou d'Eau Douce", region: 'Flacq', category: 'beach', difficulty: 'easy', description: "It's nice", fee: 'free', feeNote: '', lng: 57.78, lat: -20.24 },
  ]);
  expect(sql).toContain("'Trou d''Eau Douce'");
  expect(sql).toContain("'It''s nice', 'free', '', 57.780000, -20.240000");
  expect(sql).toContain("where s.source = 'seed' and not s.verified");
  expect(sql).toContain('OpenStreetMap');
});
