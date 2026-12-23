// Builds public/data/{index.json, prices/<state>.json} from PriceCatcher open data.
// Source: PriceCatcher, KPDN (data.gov.my), CC BY 4.0. Run: npm run pipeline:prices
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { asyncBufferFromUrl, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import { chainOf } from './chains.ts';
import { findDrop, median, round2, type Drop, type Observation } from './drops.ts';
import { SHOP_TYPES, writePlaces } from './places.ts';
import { unitToGrams } from './units.ts';

const BASE = 'https://storage.data.gov.my/pricecatcher';
const OUT = 'public/data';
const WINDOW_DAYS = 14;
const MAX_VS_MEDIAN = 5;

type Row = Record<string, unknown>;
const read = async (name: string): Promise<Row[]> =>
  parquetReadObjects({ file: await asyncBufferFromUrl({ url: `${BASE}/${name}.parquet` }), compressors });

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const day = (d: unknown) => (d instanceof Date ? d : new Date(String(d))).toISOString().slice(0, 10);

async function main() {
  // Grocery item codes chosen in recon (no ready meals, hygiene, medicine).
  const grocery = new Set(readFileSync('data/pricecatcher-items.csv', 'utf8').split('\n').slice(1)
    .map(l => l.split(',')[0]).filter(Boolean));

  const items = new Map<string, { name: string; unit: string; grams: number }>();
  const unknownUnits: string[] = [];
  for (const r of await read('lookup_item')) {
    const code = String(r.item_code);
    if (!grocery.has(code)) continue;
    const grams = unitToGrams(String(r.unit ?? ''), String(r.item ?? ''));
    if (grams === null) { unknownUnits.push(`${code} ${r.item} [${r.unit}]`); continue; }
    items.set(code, { name: String(r.item), unit: String(r.unit), grams });
  }

  const premises = new Map<number, { name: string; type: string; state: string; district: string; chain: string | null; address: string }>();
  for (const p of await read('lookup_premise')) {
    const type = String(p.premise_type ?? '').trim();
    if (!SHOP_TYPES.has(type) || !p.state || !p.district) continue;
    const name = String(p.premise);
    premises.set(Number(p.premise_code), { name, type, state: String(p.state), district: String(p.district), chain: chainOf(name), address: String(p.address ?? '') });
  }

  // This month and last month (early in a month the new file is small or missing).
  const now = new Date();
  const months = [0, 1].map(k => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1));
    return d.toISOString().slice(0, 7);
  });
  const rows: Row[] = [];
  for (const m of months) {
    try { for (const r of await read(`pricecatcher_${m}`)) rows.push(r); } catch (e) { console.warn(`skip ${m}: ${(e as Error).message}`); }
  }
  const days = [...new Set(rows.map(r => day(r.date)))].sort();
  const from = days[Math.max(0, days.length - WINDOW_DAYS)];
  const updated = days[days.length - 1];
  if (!updated) throw new Error(`no prices for ${months.join(' and ')}; the files in place stay as they are`);

  // Latest price per premise and item inside the window.
  const latest = new Map<string, { premise: number; code: string; price: number; date: string }>();
  const history = new Map<string, Observation[]>();   // chain shops only, for price drops
  for (const r of rows) {
    const code = String(r.item_code), premise = Number(r.premise_code), price = Number(r.price), date = day(r.date);
    if (!items.has(code) || !premises.has(premise) || !(price > 0)) continue;
    const key = `${premise}:${code}`;
    if (premises.get(premise)!.chain) (history.get(key) ?? history.set(key, []).get(key)!).push({ date, price });
    if (date < from) continue;
    const cur = latest.get(key);
    if (!cur || date > cur.date) latest.set(key, { premise, code, price, date });
  }

  // Drop absurd prices (bad rows) against the national median.
  const byItem = new Map<string, number[]>();
  for (const v of latest.values()) byItem.set(v.code, [...(byItem.get(v.code) ?? []), v.price]);
  const national = new Map([...byItem].map(([c, ps]) => [c, median(ps)]));

  type Offer = { price: number; premise: string; premiseCode: number; date: string; type?: string };
  const states = new Map<string, Map<string, Map<string, { all: number[]; chains: Record<string, Offer>; cheapest?: Offer }>>>();
  let dropped = 0;
  for (const v of latest.values()) {
    const usual = national.get(v.code)!;
    if (v.price > usual * MAX_VS_MEDIAN || v.price < usual / MAX_VS_MEDIAN) { dropped++; continue; }
    const p = premises.get(v.premise)!;
    const districts = states.get(p.state) ?? states.set(p.state, new Map()).get(p.state)!;
    const itemsHere = districts.get(p.district) ?? districts.set(p.district, new Map()).get(p.district)!;
    const e = itemsHere.get(v.code) ?? itemsHere.set(v.code, { all: [], chains: {} }).get(v.code)!;
    e.all.push(v.price);
    const offer: Offer = { price: v.price, premise: p.name, premiseCode: v.premise, date: v.date };
    if (p.chain && (!e.chains[p.chain] || v.price < e.chains[p.chain].price)) e.chains[p.chain] = offer;
    if (!e.cheapest || v.price < e.cheapest.price) e.cheapest = { ...offer, type: p.type };
  }

  // Price drops in chain shops, one per chain and item in a district: the lowest price wins.
  // Skipped when the item still costs more than the district median.
  type StoreDrop = Drop & { code: string; store: string; premise: string; district: string };
  const dropsByState = new Map<string, Map<string, StoreDrop>>();
  for (const [key, obs] of history) {
    const [premise, code] = key.split(':');
    const p = premises.get(Number(premise))!;
    const here = states.get(p.state)?.get(p.district)?.get(code);
    const drop = here && findDrop(obs, updated);
    if (!drop || drop.price > median(here.all)) continue;
    const found = dropsByState.get(p.state) ?? dropsByState.set(p.state, new Map()).get(p.state)!;
    const id = `${p.district}:${p.chain}:${code}`;
    const cur = found.get(id);
    if (!cur || drop.price < cur.price) found.set(id, { code, store: p.chain!, premise: p.name, district: p.district, ...drop });
  }

  mkdirSync(`${OUT}/prices`, { recursive: true });
  const index: Record<string, { file: string; districts: string[]; places?: string }> = {};
  const open = new Set([...latest.values()].map(v => v.premise));   // shops with a price in the window
  const sizes: string[] = [];
  for (const [state, districts] of [...states].sort()) {
    const file = `prices/${slug(state)}.json`;
    const usedCodes = new Set<string>();
    const stateAll = new Map<string, number[]>();   // fallback when a district has no price
    const out: Record<string, Record<string, unknown>> = {};
    for (const [district, its] of [...districts].sort()) {
      out[district] = {};
      for (const [code, e] of its) {
        usedCodes.add(code);
        stateAll.set(code, [...(stateAll.get(code) ?? []), ...e.all]);
        out[district][code] = { median: round2(median(e.all)), chains: e.chains, cheapest: e.cheapest };
      }
    }
    const json = JSON.stringify({
      updated, state,
      items: Object.fromEntries([...usedCodes].sort((a, b) => +a - +b).map(c => [c, items.get(c)])),
      stateMedian: Object.fromEntries([...stateAll].map(([c, ps]) => [c, round2(median(ps))])),
      drops: [...(dropsByState.get(state)?.values() ?? [])].sort((a, b) => b.pct - a.pct),
      districts: out,
    });
    writeFileSync(`${OUT}/${file}`, json);
    const shops = [...open].map(code => ({ code, ...premises.get(code)! })).filter(p => p.state === state).sort((a, b) => a.code - b.code);
    const places = writePlaces(OUT, { updated, state, districts: Object.keys(out), shops });
    if (!places) console.warn(`${state}: no area data in data/geo, prices only`);
    index[state] = { file, districts: Object.keys(out), ...(places && { places }) };
    sizes.push(`${state}: ${(json.length / 1024).toFixed(0)} KB, ${dropsByState.get(state)?.size ?? 0} price drops`);
  }
  writeFileSync(`${OUT}/index.json`, JSON.stringify({ updated, source: 'PriceCatcher, KPDN (data.gov.my), CC BY 4.0', states: index }, null, 1));

  console.log(`updated ${updated}, window from ${from}; ${items.size} items, ${premises.size} shops, ${latest.size} prices, ${dropped} dropped as outliers`);
  console.log(`unknown units (${unknownUnits.length}): ${unknownUnits.slice(0, 20).join('; ')}`);
  console.log(sizes.join('\n'));
}

main().catch(e => { console.error(e); process.exit(1); });
