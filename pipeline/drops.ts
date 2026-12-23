// Finds real price drops: one shop's current price against its own usual price.
// These are observed prices, not promotions announced by the store.
const RECENT_DAYS = 7;       // the current price must be this fresh
const HISTORY_DAYS = 42;     // usual price = median of the weeks before that
const MIN_HISTORY = 3;
const MIN_PCT = 10;
const MAX_PCT = 60;          // bigger drops are most likely typing errors in the source

export interface Observation { date: string; price: number }
export interface Drop { price: number; was: number; pct: number; date: string }

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const round2 = (x: number) => Math.round(x * 100) / 100;
export const daysBefore = (date: string, n: number) =>
  new Date(Date.parse(date) - n * 86_400_000).toISOString().slice(0, 10);

export function findDrop(history: Observation[], updated: string): Drop | null {
  const recentFrom = daysBefore(updated, RECENT_DAYS), oldest = daysBefore(updated, HISTORY_DAYS);
  const usual: number[] = [];
  let now: Observation | undefined;
  for (const o of history) {
    if (o.date >= recentFrom) { if (!now || o.date > now.date) now = o; }
    else if (o.date >= oldest) usual.push(o.price);
  }
  if (!now || usual.length < MIN_HISTORY) return null;
  const was = round2(median(usual));
  const pct = Math.round((1 - now.price / was) * 100);
  return pct >= MIN_PCT && pct <= MAX_PCT ? { price: round2(now.price), was, pct, date: now.date } : null;
}
