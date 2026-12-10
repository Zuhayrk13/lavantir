#!/usr/bin/env node
/* global __dirname */
/*
 * Builds the list of places in Mauritius for the app's database.
 *
 *   npm run import:places
 *
 * Takes the hand-picked list in scripts/places/catalog.js, looks up each place's exact position
 * and district in OpenStreetMap, and writes:
 *   supabase/seed/places.sql   the places, for the database
 *   src/data/districts.json    the district borders, for the app
 * Needs Node 18+ and internet access. Nothing else.
 */
const fs = require('fs');
const path = require('path');
const catalog = require('./places/catalog');
const fees = require('./places/fees');
const { districtFor, districtOutlines, districtShapes, overpassQuery, toSql } = require('./places/lib');

const BBOX = { south: -20.6, west: 57.2, north: -19.7, east: 57.9 };
const DISTRICTS_QUERY = `[out:json][timeout:120];
relation["boundary"="administrative"]["admin_level"="4"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
out geom;`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The public server is often busy, so try a few times. */
async function overpass(query) {
  let problem = '';
  for (let attempt = 1; attempt <= 6; attempt++) {
    if (attempt > 1) await wait(20_000);
    try {
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'User-Agent': 'places-import/2.0', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (res.ok) return (await res.json()).elements;
      problem = `it answered ${res.status}`;
    } catch (e) {
      problem = e.message;
    }
    console.log(`  OpenStreetMap is busy (${problem}), trying again…`);
  }
  throw new Error(`OpenStreetMap did not respond: ${problem}`);
}

async function main() {
  console.log(`Looking up ${catalog.length} places in OpenStreetMap…`);
  const found = new Map((await overpass(overpassQuery(catalog.map(([osm]) => osm)))).map((e) => [e.type[0] + e.id, e]));
  console.log('Looking up district borders…');
  const districts = await overpass(DISTRICTS_QUERY);
  const outlines = districtOutlines(districts);
  if (outlines.length !== 9) throw new Error(`Expected 9 districts, got ${outlines.length}.`);

  const problems = [];
  const places = [];
  for (const [osm, id, name, category, difficulty, description] of catalog) {
    const e = found.get(osm);
    const at = e?.center ?? e;
    if (!at || !(at.lat > BBOX.south && at.lat < BBOX.north && at.lon > BBOX.west && at.lon < BBOX.east)) {
      problems.push(`${name} (${osm})`);
      continue;
    }
    const [fee, feeNote] = fees[id] ?? ['free', ''];
    const region = districtFor(outlines, at.lon, at.lat);
    places.push({ id, name, region, category, difficulty, description, fee, feeNote, lng: at.lon, lat: at.lat });
  }
  // Someone may delete or redraw an object in OpenStreetMap. Stop instead of quietly losing the place.
  if (problems.length) throw new Error(`Not found in OpenStreetMap, pick a new id in catalog.js:\n  ${problems.join('\n  ')}`);

  const sqlPath = path.join(__dirname, '..', 'supabase', 'seed', 'places.sql');
  fs.mkdirSync(path.dirname(sqlPath), { recursive: true });
  fs.writeFileSync(sqlPath, toSql(places));

  fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'districts.json'), JSON.stringify(districtShapes(districts)) + '\n');

  const counts = places.reduce((acc, p) => ((acc[p.category] = (acc[p.category] ?? 0) + 1), acc), {});
  console.log(`\nWrote ${places.length} places to supabase/seed/places.sql`);
  console.log(Object.entries(counts).map(([k, v]) => `  ${k}: ${v}`).join('\n'));
}

main().catch((e) => {
  console.error(`\nImport failed: ${e.message}`);
  process.exit(1);
});
