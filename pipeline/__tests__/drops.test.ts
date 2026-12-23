import { describe, expect, it } from 'vitest';
import { findDrop } from '../drops';

const h = (...xs: [string, number][]) => xs.map(([date, price]) => ({ date, price }));
const before = h(['2026-11-20', 10], ['2026-11-28', 10.5], ['2026-12-05', 10]);

describe('findDrop', () => {
  it('compares the current price with the same shop\'s usual price', () => {
    expect(findDrop([...before, ...h(['2026-12-20', 8])], '2026-12-21'))
      .toEqual({ price: 8, was: 10, pct: 20, date: '2026-12-20' });
  });
  it('does not depend on row order', () => {
    expect(findDrop([...h(['2026-12-20', 8]), ...before], '2026-12-21')?.pct).toBe(20);
  });
  it('uses the newest price: a drop that has ended is not shown', () => {
    expect(findDrop([...before, ...h(['2026-12-16', 8], ['2026-12-20', 10])], '2026-12-21')).toBeNull();
  });
  it.each([
    ['small change', [...before, ...h(['2026-12-20', 9.5])]],
    ['price rise', [...before, ...h(['2026-12-20', 12])]],
    ['too large to be real, likely a typo', [...before, ...h(['2026-12-20', 1])]],
    ['stale current price', [...before, ...h(['2026-12-10', 8])]],
    ['too little history', h(['2026-11-28', 10], ['2026-12-05', 10], ['2026-12-20', 8])],
    ['history older than six weeks', h(['2026-10-01', 10], ['2026-10-02', 10], ['2026-10-03', 10], ['2026-12-20', 8])],
    ['no data', []],
  ])('null: %s', (_, history) => expect(findDrop(history, '2026-12-21')).toBeNull());
});
