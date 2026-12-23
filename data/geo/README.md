# Shop positions and areas

Made by `pipeline/geo/build.ts` (run by hand, rarely) and read by `pipeline/pricecatcher.ts` on every price update.

- `shops.json`: PriceCatcher shop code → `[lat, lon, how exact]`. `building` and `street` may be used for distances; `area`, `postcode` and `town` are rough.
- `areas/<state>.json`: towns, neighbourhoods, postcodes and streets under each price district.

**Licence of this folder: [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).**
Contains data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0) and [Overture Maps Foundation](https://docs.overturemaps.org/attribution/) places
(Meta, Microsoft and others: CDLA-Permissive-2.0; Foursquare: Apache-2.0, © Foursquare Labs, Inc., changed: matched to shops; AllThePlaces: CC0).
Shop names and addresses: PriceCatcher, KPDN (data.gov.my), CC BY 4.0. The app must show the credit where the areas or shops are used.
