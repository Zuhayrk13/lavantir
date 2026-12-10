#!/usr/bin/env node
/* global __dirname */
/*
 * Builds the list of places in Mauritius for the app's database.
 *
 *   node scripts/import-places.js
 *
 * Downloads named natural and heritage places from Wikidata (CC0) and OpenStreetMap (ODbL),
 * merges duplicates, assigns a category and district, and writes:
 *   supabase/seed/places.sql   → loaded by `npx supabase db reset` or pasted into the SQL editor
 *   scripts/places/places.json → the same list, for review
 * Needs Node 18+ and internet access. Nothing else.
 */
const fs = require('fs');
const path = require('path');
const { categorize, dedupe, difficultyFor, regionFor, slugify, toSql } = require('./places/lib');

const BBOX = { south: -20.6, west: 57.2, north: -19.7, east: 57.9 };
const UA = 'LaventirPlacesImport/1.0 (open-source travel app)';

const WIKIDATA_TYPES = [
  'Q34038', 'Q40080', 'Q8502', 'Q54050', 'Q23442', 'Q207524', 'Q23397', 'Q46169', 'Q179049', 'Q167346',
  'Q6017969', 'Q570116', 'Q842402', 'Q16970', 'Q32815', 'Q33506', 'Q39715', 'Q57821', 'Q35509', 'Q1107656',
  'Q22698', 'Q8072', 'Q4022', 'Q39594', 'Q185113', 'Q2385804', 'Q4989906', 'Q839954',
];

async function fromWikidata() {
  const query = `SELECT ?item ?itemLabel ?typeLabel ?lat ?lon WHERE {
    VALUES ?type { ${WIKIDATA_TYPES.map((q) => `wd:${q}`).join(' ')} }
    ?item wdt:P31 ?type ; wdt:P17 wd:Q1027 ; p:P625/psv:P625 [ wikibase:geoLatitude ?lat ; wikibase:geoLongitude ?lon ] .
    FILTER(?lat > ${BBOX.south} && ?lat < ${BBOX.north} && ?lon > ${BBOX.west} && ?lon < ${BBOX.east})
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr". }
  }`;
  const res = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, {
    headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json' },
  });
  if (!res.ok) throw new Error(`Wikidata answered ${res.status}`);
  const json = await res.json();
  const byItem = new Map();
  for (const b of json.results.bindings) {
    const id = b.item.value;
    const entry = byItem.get(id) ?? {
      name: b.itemLabel.value,
      lat: Number(b.lat.value),
      lng: Number(b.lon.value),
      types: [],
      source: 'wikidata',
    };
    entry.types.push(b.typeLabel.value);
    byItem.set(id, entry);
  }
  // Items without a real label come back as their Q-number.
  return [...byItem.values()].filter((p) => !/^Q\d+$/.test(p.name));
}

async function fromOpenStreetMap() {
  const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  const query = `[out:json][timeout:120];
  (
    nwr["natural"~"^(waterfall|beach|peak|volcano|cave_entrance)$"]["name"](${b});
    nwr["tourism"~"^(viewpoint|attraction|museum)$"]["name"](${b});
    nwr["historic"~"^(fort|ruins|monument|castle|archaeological_site|memorial)$"]["name"](${b});
    nwr["man_made"="lighthouse"]["name"](${b});
    nwr["leisure"="nature_reserve"]["name"](${b});
    nwr["boundary"="national_park"]["name"](${b});
    nwr["place"="islet"]["name"](${b});
  );
  out center tags;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) throw new Error(`OpenStreetMap (Overpass) answered ${res.status}`);
  const json = await res.json();
  return json.elements
    .map((e) => {
      const t = e.tags ?? {};
      const lat = e.lat ?? e.center?.lat;
      const lng = e.lon ?? e.center?.lon;
      const name = t['name:en'] ?? t.name;
      const types = [t.natural, t.tourism, t.historic, t.man_made, t.leisure, t.boundary, t.place].filter(Boolean)
        .map((v) => v.replace(/_/g, ' '));
      return { name, lat, lng, types, source: 'osm' };
    })
    .filter((p) => p.name && Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

/** Spots already in supabase/seed.sql (they win over imports of the same place). */
function existingSeed() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'seed.sql'), 'utf8');
  const re = /\(\s*'([^']+)',\s*'((?:[^']|'')+)',.*?,\s*([\d.]+),\s*(-[\d.]+)\)/g;
  const out = [];
  for (const m of sql.matchAll(re)) out.push({ id: m[1], name: m[2].replace(/''/g, "'"), lng: Number(m[3]), lat: Number(m[4]), source: 'seed' });
  return out;
}

const GENERIC = /^(beach|plage|viewpoint|waterfall|cascade|monument|memorial|ruins|peak|cave|lighthouse)$/i;

async function main() {
  console.log('Downloading from Wikidata…');
  const wd = await fromWikidata().catch((e) => (console.warn(`  skipped: ${e.message}`), []));
  console.log(`  ${wd.length} places`);
  console.log('Downloading from OpenStreetMap…');
  const osm = await fromOpenStreetMap().catch((e) => (console.warn(`  skipped: ${e.message}`), []));
  console.log(`  ${osm.length} places`);
  if (!wd.length && !osm.length) throw new Error('Nothing downloaded. Check your internet connection and try again.');

  const seed = existingSeed();
  const candidates = [...wd, ...osm]
    .filter((p) => !GENERIC.test(p.name.trim()))
    .map((p) => ({ ...p, category: categorize(p.types, p.name) }))
    .filter((p) => p.category);

  const merged = dedupe([...seed, ...candidates]).filter((p) => p.source !== 'seed');
  const used = new Set(seed.map((s) => s.id));
  const places = merged
    .map((p) => ({
      id: slugify(p.name, used),
      name: p.name.trim().slice(0, 80),
      region: regionFor(p.lng, p.lat),
      category: p.category,
      difficulty: difficultyFor(p.category),
      lng: p.lng,
      lat: p.lat,
      source: p.source,
    }))
    .sort((a, b) => a.region.localeCompare(b.region) || a.name.localeCompare(b.name));

  const sqlPath = path.join(__dirname, '..', 'supabase', 'seed', 'places.sql');
  fs.mkdirSync(path.dirname(sqlPath), { recursive: true });
  fs.writeFileSync(sqlPath, toSql(places));
  fs.writeFileSync(path.join(__dirname, 'places', 'places.json'), JSON.stringify(places, null, 2) + '\n');

  const counts = places.reduce((acc, p) => ((acc[p.category] = (acc[p.category] ?? 0) + 1), acc), {});
  console.log(`\nWrote ${places.length} places to supabase/seed/places.sql`);
  console.log(Object.entries(counts).map(([k, v]) => `  ${k}: ${v}`).join('\n'));
}

main().catch((e) => {
  console.error(`\nImport failed: ${e.message}`);
  process.exit(1);
});
