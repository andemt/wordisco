# Statistik: frågor

Kör en fråga med `pnpm stats <namn>`, till exempel `pnpm stats solo`. Lägg till antal dagar sist för en annan period än 30: `pnpm stats solo 7`. Nyckeln beskrivs i [docs/hosting.md](../docs/hosting.md#statistik).

Händelserna ligger i Cloudflares Analytics Engine, i `wordisco_events`, och skrivs av `src/stats.ts`. Cloudflare kan spara ett urval när det är mycket trafik. Därför räknas antal med `SUM(_sample_interval)`.

Frågorna står i `src/stats-queries.ts` och används också av [adminsidan](../docs/admin.md). En ny fråga läggs till där, och fungerar sedan direkt på båda ställena. `DAYS` byts mot antalet dagar.

## Kolumner

| Kolumn | Innehåll |
|---|---|
| `blob1` | Händelse: `visit`, `signup`, `solo_start`, `solo_end`, `match_start`, `match_end`, `match_cancel` |
| `blob2` | Språk. `free` är en match med valfritt språk. Saknas för `signup`. |
| `blob3` | Land, `XX` om det är okänt. Saknas för matcher. |
| `blob4` | `ios`, `android`, `windows`, `macos`, `linux` eller `other`. Saknas för matcher. |
| `blob5` | `mobile`, `tablet` eller `desktop`. Saknas för matcher. |
| `blob6` | Sidan som öppnades, för `visit`. För `signup` bara när man kom genom en delad länk: `room` eller `/`. `room` är en länk till ett rum. |
| `blob7` | `daily` eller `random`, för Solo |
| `blob8` | `won` eller `lost`, för `solo_end` |
| `blob9` | Det som avgör matchen: `speed` eller `guesses` |
| `blob10` | Värden: `plays` eller `watches` |
| `blob11` | Försprång: `yes` eller `no` |
| `blob12` | Bottarnas nivå, tomt utan bottar |
| `blob13` | Kom genom en delad länk, för `visit` och `signup`: `account` om den som delade var inloggad, annars `anon`. Tomt utan delad länk. |
| `double1` | Antal gissningar, för `solo_end` |
| `double2` | Dagens ords nummer. 1 är den 26 december 2026. |
| `double3` | Människor som spelar |
| `double4` | Bottar |
| `double5` | Rundor i inställningarna |
| `double6` | Minuter per runda |
| `double7` | Rundan man var på |

Tal som saknas är −1.
