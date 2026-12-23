// Giant: links to the weekly promotion pages. The pages are poster images, so there are no products or prices to read.
// Terms were checked first, see .handoff/030-store-terms.result.md. Everything read from the page is untrusted text.
import type { Catalogue } from '../promos.ts';

export const STORE = 'Giant';
const LIST_URL = 'https://www.giant.com.my/promotions';
const USER_AGENT = 'grocery-promotions-bot/1.0';
const MAX_TITLE = 120;
// Pages whose title says they are not about food. Mixed pages stay.
const NOT_GROCERY = /non[\s-]*food|household|school|opening|\btest\b/i;
const MONTHS: Record<string, number> = {   // English and Malay
  jan: 0, feb: 1, mar: 2, mac: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, ogo: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, dis: 11,
};

const cleanText = (html: string) => html
  .replace(/<[^>]*>/g, ' ')
  .replace(/&#(\d+);|&#x([0-9a-f]+);/gi, (_, d, h) => {
    const code = d ? Number(d) : parseInt(h, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  })
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/<[^>]*>|[\p{Cc}\p{Cf}]/gu, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);

/** Last day of a range such as "(26 Nov – 2 Dec)" or "...-26-nov-2-dec". The year is the one closest to `near`. */
export function endDate(text: string, near: string): string | null {
  const m = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
    .match(/\d{1,2}-(?:[a-z]{3,9}-)?(\d{1,2})-([a-z]{3,9})(?:-\d{1,4})?$/);   // tail: a year, or "-2" that the site adds to repeated addresses
  const month = m ? MONTHS[m[2].slice(0, 3)] : undefined;
  if (!m || month === undefined) return null;
  const ref = Date.parse(near);
  const year = new Date(ref).getUTCFullYear();
  const [end] = [year - 1, year, year + 1].map(y => new Date(Date.UTC(y, month, Number(m[1]))))
    .sort((a, b) => Math.abs(a.getTime() - ref) - Math.abs(b.getTime() - ref));
  return end.getUTCMonth() === month ? end.toISOString().slice(0, 10) : null;   // "31 Nov" is not a date
}

export function parseGiant(html: string, today: string): Catalogue[] {
  const found = new Map<string, Catalogue>();
  for (const [card] of html.matchAll(/<article\b[\s\S]*?<\/article>/g)) {
    const slug = card.match(/href="\/promotions\/([a-z0-9-]{1,150})"/)?.[1];
    const title = cleanText(card.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '');
    if (!slug || !title) continue;   // the page also has empty "loading" cards
    const id = `giant:${slug}`;
    found.set(id, { id, store: STORE, title, url: `${LIST_URL}/${slug}`, validUntil: endDate(title, today) ?? endDate(slug, today) });
  }
  if (!found.size) throw new Error('no promotion cards found, the page has probably changed');
  return [...found.values()].filter(c => !NOT_GROCERY.test(c.title) && (!c.validUntil || c.validUntil >= today));
}

/** One request per run. Any answer other than 200, including 429, is a failure and is not retried. */
export async function collectGiant(today: string): Promise<Catalogue[]> {
  const res = await fetch(LIST_URL, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  return parseGiant(await res.text(), today);
}

export const isGiantCatalogue = (c: Catalogue) =>
  c?.store === STORE && typeof c.title === 'string' && c.title.length <= MAX_TITLE
  && /^giant:[a-z0-9-]+$/.test(c.id) && c.url === `${LIST_URL}/${c.id.slice('giant:'.length)}`
  && (c.validUntil === null || /^\d{4}-\d{2}-\d{2}$/.test(c.validUntil));
