// Adds shop positions and areas (data/geo/, made once by geo/build.ts) to the files for the app.
// Without data/geo/ the prices are still built, only without areas and positions.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Exact, PlacesFile, Shop, StreetsFile } from '../src/lib/places.ts';

export const SHOP_TYPES = new Set(['Pasar Mini', 'Pasar Raya / Supermarket', 'Kedai Runcit', 'Pasar Basah', 'Hypermarket', 'Borong']);
export const PLACES_CREDIT = 'Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation';

type Row = PlacesFile['areas'][number];
interface GeoArea { districts: string[]; areas: Row[]; streets: Record<string, Omit<StreetsFile, 'district'>> }
export interface PlacesInput { updated: string; state: string; districts: string[]; shops: { code: number; name: string; chain: string | null; address: string; district: string }[] }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/(\s*,\s*)+/g, ', ').replace(/^[\s,]+|[\s,.]+$/g, '');

/** One state's file. Areas of districts without prices are left out: the app could not plan there. */
export function placesFile(input: PlacesInput, positions: Record<string, [number, number, string]>, geo: GeoArea): { places: PlacesFile; streets: Record<string, StreetsFile> } {
  const shops = input.shops.map((s): Shop => {
    const at = positions[s.code], address = /unknown/i.test(s.address) ? '' : tidy(s.address);
    return { code: s.code, name: s.name.trim(), ...(s.chain && { chain: s.chain }), ...(address && { address }), district: s.district, ...(at && { at: [at[0], at[1]], exact: at[2] as Exact }) };
  });
  const index = (d: number) => input.districts.indexOf(geo.districts[d]);
  const areas = geo.areas.filter(a => index(a[2]) >= 0).map(([name, kind, d, lat, lon]): Row => [name, kind, index(d), lat, lon]);
  const streets: Record<string, StreetsFile> = {}, files: Record<string, string> = {};
  for (const district of input.districts) {
    if (!geo.streets[district]) continue;
    const file = `streets/${slug(input.state)}/${slug(district)}.json`;
    files[district] = file;
    streets[file] = { district, ...geo.streets[district] };
  }
  return { places: { updated: input.updated, state: input.state, credit: PLACES_CREDIT, shops, areas, districts: input.districts, streets: files }, streets };
}

/** Writes places and streets; returns the file for the index, or null when there is no area data. */
export function writePlaces(out: string, input: PlacesInput, geo = 'data/geo'): string | null {
  const areas = `${geo}/areas/${slug(input.state)}.json`;
  if (!existsSync(`${geo}/shops.json`) || !existsSync(areas)) return null;
  const { places, streets } = placesFile(input, JSON.parse(readFileSync(`${geo}/shops.json`, 'utf8')).shops, JSON.parse(readFileSync(areas, 'utf8')));
  const file = `places/${slug(input.state)}.json`;
  mkdirSync(`${out}/places`, { recursive: true });
  writeFileSync(`${out}/${file}`, JSON.stringify(places));
  mkdirSync(`${out}/streets/${slug(input.state)}`, { recursive: true });
  for (const [name, data] of Object.entries(streets)) writeFileSync(`${out}/${name}`, JSON.stringify(data));
  return file;
}
