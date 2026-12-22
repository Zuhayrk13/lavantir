import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

test('no screen links to "/", which the router refuses to open when logged in', () => {
  const files = (readdirSync(join(__dirname, '../..'), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
  expect(files.length).toBeGreaterThan(50);
  const bad = files.filter((f) => /(replace|push|navigate|dismissTo)\('\/'|pathname: '\/'/.test(readFileSync(join(__dirname, '../..', f), 'utf8')));
  expect(bad).toEqual([]);
});
