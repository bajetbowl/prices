import { describe, expect, it } from 'vitest';
import { chainOf } from '../chains';
import { unitToGrams } from '../units';

describe('unitToGrams', () => {
  it.each([
    ['1kg', 'BERAS', 1000], ['5 kg', 'MINYAK', 5000], ['10kg', 'BERAS', 10000],
    ['155 g', 'SARDIN', 155], ['400g', 'ROTI', 400], ['1 liter', 'SUSU', 1000], ['1.5 liter', 'MINYAK', 1500],
    ['345ml', 'KICAP', 345], ['650 ml', 'KICAP', 650], ['5 X 79g', 'MAGGI', 395], ['+-450g', 'X', 450], ['+- 500g', 'X', 500],
    ['10 biji', 'TELUR AYAM GRED A (BERAT 65.0 GM)', 670], ['30 biji', 'TELUR AYAM GRED B', 1860],
    ['10 biji', 'TELUR ITIK', 700], ['15 Biji', 'TELUR PUYUH', 150], ['sekeping', 'TAUHU (JENIS KERAS)', 150],
  ])('%s of %s → %i g', (unit, name, grams) => expect(unitToGrams(unit, name)).toBe(grams));

  it.each([['1 tin', 'X'], ['paket', 'OREO'], ['100 beg', 'TEH'], ['1 biji', 'RAGI BULAT'], ['±100kg/seekor', 'BABI HIDUP']])(
    '%s of %s is unknown', (unit, name) => expect(unitToGrams(unit, name)).toBeNull());
});

describe('chainOf', () => {
  it.each([
    ['AEON BIG MID VALLEY', 'AEON'], ['AEON CO. (M) BHD (TAMAN MALURI)', 'AEON'], ['GIANT HYPERMARKET SHAH ALAM', 'Giant'],
    ['99 SPEEDMART (CHERAS)', '99 Speedmart'], ['99 SPEED MART KEPONG', '99 Speedmart'], ["LOTUS'S AMPANG", "Lotus's"],
    ['TESCO EXTRA CHERAS', "Lotus's"], ['MYDIN MOHAMED HOLDINGS (USJ)', 'Mydin'], ['JAYA GROCER (THE INTERMARK)', 'Jaya Grocer'],
    ['VILLAGE GROCER BANGSAR', 'Village Grocer'], ['NSK TRADE CITY', 'NSK'], ['ECONSAVE KLANG', 'Econsave'],
    ['PASAR BESAR IPOH', null], ['KEDAI RUNCIT AH SENG', null], ['GIANTLY FRESH MART', null],
  ])('%s → %s', (name, chain) => expect(chainOf(name)).toBe(chain));
});
