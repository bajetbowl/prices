import { describe, expect, it } from 'vitest';
import { problems } from '../check';

const TODAY = '2026-12-23';

function files({ states = 16, items = 200, updated = '2026-12-22' } = {}): Record<string, unknown> {
  const codes = Array.from({ length: items }, (_, i) => String(i));
  const prices = Object.fromEntries(codes.map(c => [c, { median: 5 }]));
  const names = Array.from({ length: states }, (_, i) => `s${i}`);
  return {
    'index.json': { updated, states: Object.fromEntries(names.map(n => [n, { file: `${n}.json`, districts: [], places: `p-${n}.json` }])) },
    ...Object.fromEntries(names.map(n => [`${n}.json`, {
      items: Object.fromEntries(codes.map(c => [c, {}])),
      districts: Object.fromEntries(Array.from({ length: 6 }, (_, d) => [`d${d}`, prices])),
    }])),
    ...Object.fromEntries(names.map(n => [`p-${n}.json`, { shops: [{}] }])),
  };
}
const check = (all: Record<string, unknown>) => problems(async f => {
  if (!(f in all)) throw new Error('HTTP 404');
  return all[f];
}, TODAY);

describe('price files before publishing', () => {
  it('accepts a full update', async () => expect(await check(files())).toEqual([]));

  it('refuses an update without prices, as when the source did not answer', async () => {
    const found = await check(files({ states: 0 }));
    expect(found.join()).toMatch(/only 0 states/);
    expect(found.join()).toMatch(/only 0 prices/);
  });

  it('refuses a missing index', async () => expect(await check({})).toEqual(['index.json: HTTP 404']));

  it('refuses old prices and a missing date', async () => {
    expect((await check(files({ updated: '2026-12-12' }))).join()).toMatch(/more than 10 days old/);
    expect((await check(files({ updated: '' }))).join()).toMatch(/more than 10 days old/);
  });

  it('refuses a state that is thin, missing or without shops', async () => {
    const all = files();
    delete all['s3.json'];
    all['p-s4.json'] = { shops: [] };
    const found = (await check(all)).join();
    expect(found).toMatch(/s3: HTTP 404/);
    expect(found).toMatch(/s4: no shops/);
    expect((await check(files({ items: 50 }))).join()).toMatch(/s0: only 50 items/);
  });
});
