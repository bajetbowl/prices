// Builds public/data/promos.json: links to the current promotion pages of the stores. Run: node pipeline/promos.ts
// The file already in place is the fallback when a store fails; GitHub Actions first downloads the published one there.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { STORE, collectGiant, isGiantCatalogue } from './promos/giant.ts';

// Shapes from docs/CONTRACTS.md.
export interface Catalogue { id: string; store: string; title: string; url: string; validUntil: string | null }
export interface PromosFile {
  updated: string;
  stores: { store: string; ok: boolean; updated: string; count: number }[];
  promos: never[];   // no allowed store publishes prices as text
  catalogues: Catalogue[];
}

const OUT = 'public/data/promos.json';

/** `fresh` is null when the store failed: then its previous unexpired catalogues are kept. */
export function buildPromos(fresh: Catalogue[] | null, previous: Partial<PromosFile> | null, today: string): PromosFile {
  const old = Array.isArray(previous?.catalogues) ? previous.catalogues : [];
  const catalogues = fresh ?? old.filter(c => isGiantCatalogue(c) && (!c.validUntil || c.validUntil >= today));
  const oldUpdated = Array.isArray(previous?.stores) ? previous.stores.find(s => s?.store === STORE)?.updated : undefined;
  return {
    updated: today,
    stores: [{ store: STORE, ok: fresh !== null, updated: fresh ? today : oldUpdated ?? today, count: catalogues.length }],
    promos: [],
    catalogues,
  };
}

function readPrevious(): Partial<PromosFile> | null {
  try { return JSON.parse(readFileSync(OUT, 'utf8')); } catch { return null; }   // first run, or a broken file
}

async function main() {
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);   // date in Malaysia
  let fresh: Catalogue[] | null = null;
  try { fresh = await collectGiant(today); } catch (e) {
    console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}${STORE} failed, keeping previous catalogues: ${(e as Error).message}`);
  }
  const file = buildPromos(fresh, readPrevious(), today);
  mkdirSync('public/data', { recursive: true });
  writeFileSync(OUT, JSON.stringify(file, null, 1));
  console.log(`${STORE}: ok=${file.stores[0].ok}, ${file.catalogues.length} catalogues`);
}

if (import.meta.main) main().catch(e => { console.error(e); process.exit(1); });
