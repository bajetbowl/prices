// PriceCatcher units are free text ("1kg", "5 X 79g", "10 biji"). Convert one unit to grams.

// Average weight of one piece, matched on the item name. Approximate, for costing only.
const PIECE_GRAMS: [RegExp, number][] = [
  [/TELUR AYAM GRED A/, 67], [/TELUR AYAM GRED B/, 62], [/TELUR AYAM GRED C/, 57],
  [/TELUR AYAM KAMPUNG/, 50], [/TELUR ITIK/, 70], [/TELUR PUYUH/, 10], [/TELUR MASIN/, 70],
  [/TELUR AYAM/, 60],
  [/TAUHU/, 150], [/TEMPE/, 200],
  [/NENAS/, 1500], [/KELAPA/, 600], [/LAI /, 200], [/EPAL/, 180], [/OREN/, 180],
];

export function unitToGrams(unit: string, itemName: string): number | null {
  const u = unit.toLowerCase().replace(/±|\+-/g, '').trim();
  const name = itemName.toUpperCase();

  let m = u.match(/^(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(g|ml)$/);               // "5 X 79g"
  if (m) return Number(m[1]) * Number(m[2]);
  m = u.match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|ml|l|liter|litre)$/);
  if (m) {
    const n = Number(m[1]);
    return m[2] === 'kg' || m[2] === 'l' || m[2] === 'liter' || m[2] === 'litre' ? n * 1000 : n;  // 1 ml ≈ 1 g
  }
  m = u.match(/^(\d+)\s*biji$/) ?? (u === 'sekeping' ? ['', '1'] : null);
  if (m) {
    const piece = PIECE_GRAMS.find(([re]) => re.test(name))?.[1];
    return piece ? Number(m[1]) * piece : null;
  }
  return null;
}
