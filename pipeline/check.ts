// Checks price files before they reach users: a half-empty update must not replace a good one.
// Run: node pipeline/check.ts                      the files in public/data
//      node pipeline/check.ts https://.../data     files that are already published
//      node pipeline/check.ts --build              on EAS: the address that goes into a test or store build
import { readFileSync } from 'node:fs';

// 2026-12-22: 16 states, 167-245 items per state, 27,174 prices. A state may miss an update, half of them may not.
const MIN_STATES = 14;
const MIN_ITEMS = 100;
const MIN_PRICES = 15_000;
const MAX_AGE_DAYS = 10;

type Get = (file: string) => Promise<unknown>;
interface Index { updated: string; states: Record<string, { file: string; districts: string[]; places?: string }> }
interface State { items: Record<string, unknown>; districts: Record<string, Record<string, { median: number }>> }

/** What is wrong with the files; an empty list means they may be published. `today` is YYYY-MM-DD. */
export async function problems(get: Get, today: string): Promise<string[]> {
  const found: string[] = [];
  let index: Index;
  try { index = await get('index.json') as Index; } catch (e) { return [`index.json: ${(e as Error).message}`]; }

  const age = (Date.parse(today) - Date.parse(index?.updated)) / 86_400_000;
  if (!(age <= MAX_AGE_DAYS)) found.push(`prices are from ${index?.updated}, more than ${MAX_AGE_DAYS} days old`);
  const states = Object.entries(index?.states ?? {});
  if (states.length < MIN_STATES) found.push(`only ${states.length} states, expected at least ${MIN_STATES}`);

  let prices = 0;
  await Promise.all(states.map(async ([name, { file, places }]) => {
    try {
      const state = await get(file) as State;
      const items = Object.keys(state.items).length;
      if (items < MIN_ITEMS) found.push(`${name}: only ${items} items`);
      for (const district of Object.values(state.districts))
        for (const { median } of Object.values(district)) if (median > 0) prices++;
      if (!places) found.push(`${name}: no areas and shops`);
      else if (!((await get(places) as { shops: unknown[] }).shops.length > 0)) found.push(`${name}: no shops`);
    } catch (e) { found.push(`${name}: ${(e as Error).message}`); }
  }));
  if (prices < MIN_PRICES) found.push(`only ${prices} prices, expected at least ${MIN_PRICES}`);
  return found;
}

const fromFolder: Get = async file => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
const fromAddress = (base: string): Get => async file => {
  const res = await fetch(`${base.replace(/\/+$/, '')}/${file}`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

async function main() {
  let base = process.argv[2];
  if (base === '--build') {
    if (!['preview', 'production'].includes(process.env.EAS_BUILD_PROFILE ?? '')) return;
    base = process.env.EXPO_PUBLIC_DATA_URL ?? '';
    // Without the address the app would install and start, but never get a single price.
    if (!base.startsWith('https://')) throw new Error('EXPO_PUBLIC_DATA_URL is not set in eas.json. See docs/release/prices.md.');
  }
  const found = await problems(base ? fromAddress(base) : fromFolder, new Date().toISOString().slice(0, 10));
  if (found.length) throw new Error(`Price files are not fit for users:\n- ${found.join('\n- ')}`);
  console.log(`Price files are fine (${base || 'public/data'}).`);
}

if (import.meta.main) main().catch(e => { console.error((e as Error).message); process.exitCode = 1; });
