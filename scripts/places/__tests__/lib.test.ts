// eslint-disable-next-line @typescript-eslint/no-require-imports
const lib = require('../lib.js');

describe('categorize', () => {
  it('maps natural features', () => {
    expect(lib.categorize(['waterfall'], 'Chamarel Falls')).toBe('waterfall');
    expect(lib.categorize(['beach'], 'Flic en Flac')).toBe('beach');
    expect(lib.categorize(['mountain'], 'Le Pouce')).toBe('hike');
    expect(lib.categorize(['viewpoint'], 'Gorges Viewpoint')).toBe('viewpoint');
    expect(lib.categorize(['nature reserve'], 'Ile aux Aigrettes')).toBe('nature');
  });
  it('maps heritage', () => {
    expect(lib.categorize(['Hindu temple'], 'Sagar Shiv Mandir')).toBe('heritage');
    expect(lib.categorize(['lighthouse'], 'Pointe aux Caves')).toBe('heritage');
  });
  it('drops types we do not want', () => {
    expect(lib.categorize(['school'], 'Some College')).toBeNull();
  });
});

describe('dedupe', () => {
  const a = { name: 'Le Pouce', lng: 57.5285, lat: -20.1977, source: 'seed' };
  it('merges the same place from two sources, keeping the first', () => {
    const b = { name: 'Le Pouce Mountain', lng: 57.529, lat: -20.198, source: 'osm' };
    const c = { name: 'le pouce', lng: 57.5286, lat: -20.1978, source: 'wikidata' };
    expect(lib.dedupe([a, c, b])).toEqual([a]);
  });
  it('keeps different places', () => {
    const far = { name: 'Le Pouce', lng: 57.6, lat: -20.3, source: 'osm' };
    expect(lib.dedupe([a, far])).toHaveLength(2);
  });
});

test('regionFor picks the nearest district', () => {
  expect(lib.regionFor(57.32, -20.45)).toBe('Black River');
  expect(lib.regionFor(57.50, -20.16)).toBe('Port Louis');
});

test('slugify makes readable unique ids', () => {
  const used = new Set(['le-pouce']);
  expect(lib.slugify('Île aux Cerfs', used)).toBe('ile-aux-cerfs');
  expect(lib.slugify('Le Pouce', used)).toBe('le-pouce-2');
});

test('toSql escapes quotes and marks places unverified', () => {
  const sql = lib.toSql([
    { id: 'trou-d-eau', name: "Trou d'Eau Douce", region: 'Flacq', category: 'beach', difficulty: 'easy', lng: 57.78, lat: -20.24, source: 'osm' },
  ]);
  expect(sql).toContain("'Trou d''Eau Douce'");
  expect(sql).toContain('on conflict (id) do nothing');
  expect(sql).toMatch(/verified/);
  expect(sql).toContain('OpenStreetMap');
});
