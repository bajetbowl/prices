# BajetBowl prices

Daily grocery prices in Malaysia as small JSON files, made from open data for the BajetBowl food planner.

- `data/index.json`: states, districts and the date of the prices
- `data/prices/<state>.json`: prices per district
- `data/places/<state>.json` and `data/streets/...`: shops, areas and streets
- `data/promos.json`: links to the current catalogues of stores

The files are made once a day by `.github/workflows/update.yml`. No personal data is collected or stored here.

## Sources and licences

| Data | Source | Licence |
| --- | --- | --- |
| Prices, shop names and addresses | [PriceCatcher](https://data.gov.my/data-catalogue/pricecatcher), KPDN, through data.gov.my. Changed: grouped by district, outliers removed | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Positions, areas and streets (`data/geo`, `places`, `streets`) | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Overture Maps Foundation](https://docs.overturemaps.org/attribution/); see `data/geo/README.md` | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |

Prices may be late or wrong. The price in the shop counts.
