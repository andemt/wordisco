# Statistik: frågor

Kör en fråga med `pnpm stats <namn>`, till exempel `pnpm stats solo`. Lägg till antal dagar sist för en annan period än 30: `pnpm stats solo 7`. Nyckeln beskrivs i [docs/hosting.md](../docs/hosting.md#statistik).

Händelserna ligger i Cloudflares Analytics Engine, i `wordisco_events`, och skrivs av `src/stats.ts`. Cloudflare kan spara ett urval när det är mycket trafik. Därför räknas antal med `SUM(_sample_interval)`.

`DAYS` byts mot antalet dagar. En ny fråga läggs till här, med samma sorts rubrik, och fungerar sedan direkt.

## Kolumner

| Kolumn | Innehåll |
|---|---|
| `blob1` | Händelse: `visit`, `signup`, `solo_start`, `solo_end`, `match_start`, `match_end`, `match_cancel` |
| `blob2` | Språk. `free` är en match med valfritt språk. Saknas för `signup`. |
| `blob3` | Land, `XX` om det är okänt. Saknas för matcher. |
| `blob4` | `ios`, `android`, `windows`, `macos`, `linux` eller `other`. Saknas för matcher. |
| `blob5` | `mobile`, `tablet` eller `desktop`. Saknas för matcher. |
| `blob6` | Sidan som öppnades, för `visit`. `room` är en länk till ett rum. |
| `blob7` | `daily` eller `random`, för Solo |
| `blob8` | `won` eller `lost`, för `solo_end` |
| `blob9` | Det som avgör matchen: `speed` eller `guesses` |
| `blob10` | Värden: `plays` eller `watches` |
| `blob11` | Försprång: `yes` eller `no` |
| `blob12` | Bottarnas nivå, tomt utan bottar |
| `double1` | Antal gissningar, för `solo_end` |
| `double2` | Dagens ords nummer. 1 är den 26 december 2026. |
| `double3` | Människor som spelar |
| `double4` | Bottar |
| `double5` | Rundor i inställningarna |
| `double6` | Minuter per runda |
| `double7` | Rundan man var på |

Tal som saknas är −1.

## visits – besök per dag

```sql
SELECT toStartOfDay(timestamp) AS day, SUM(_sample_interval) AS visits
FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY day ORDER BY day
```

## pages – sidorna man kommer in på

```sql
SELECT blob6 AS page, SUM(_sample_interval) AS visits
FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY page ORDER BY visits DESC
```

## languages – besök per land och språk

```sql
SELECT blob3 AS country, blob2 AS lang, SUM(_sample_interval) AS visits
FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY country, lang ORDER BY visits DESC
```

## devices – besök per sorts enhet

```sql
SELECT blob4 AS os, blob5 AS form, SUM(_sample_interval) AS visits
FROM wordisco_events WHERE blob1 = 'visit' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY os, form ORDER BY visits DESC
```

## solo – dagens ord och Slumpa: påbörjade, klarade och missade

Påbörjade som varken är klarade eller missade har man slutat på, eller inte spelat klart än.

```sql
SELECT blob7 AS mode, blob2 AS lang,
  SUM(IF(blob1 = 'solo_start', _sample_interval, 0)) AS started,
  SUM(IF(blob8 = 'won', _sample_interval, 0)) AS won,
  SUM(IF(blob8 = 'lost', _sample_interval, 0)) AS lost
FROM wordisco_events WHERE blob1 IN ('solo_start', 'solo_end') AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY mode, lang ORDER BY started DESC
```

## guesses – hur många gissningar man behöver

```sql
SELECT blob7 AS mode, double1 AS guesses, SUM(_sample_interval) AS won
FROM wordisco_events WHERE blob1 = 'solo_end' AND blob8 = 'won' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY mode, guesses ORDER BY mode, guesses
```

## words – hur svåra dagens ord har varit

Ordet visas bara för dagar som är slut överallt, så att du själv kan spela dagens.

```sql
SELECT double2 AS number, blob2 AS lang,
  SUM(IF(blob1 = 'solo_start', _sample_interval, 0)) AS started,
  SUM(IF(blob8 = 'won', _sample_interval, 0)) AS won,
  SUM(IF(blob8 = 'lost', _sample_interval, 0)) AS lost
FROM wordisco_events WHERE blob7 = 'daily' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY number, lang ORDER BY number, lang
```

## matches – matcher i Disco per dag

```sql
SELECT toStartOfDay(timestamp) AS day,
  SUM(IF(blob1 = 'match_start', _sample_interval, 0)) AS started,
  SUM(IF(blob1 = 'match_end', _sample_interval, 0)) AS finished,
  SUM(IF(blob1 = 'match_cancel', _sample_interval, 0)) AS cancelled
FROM wordisco_events WHERE blob1 IN ('match_start', 'match_end', 'match_cancel') AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY day ORDER BY day
```

## players – hur många som spelar i matcherna

```sql
SELECT double3 AS humans, double4 AS bots, SUM(_sample_interval) AS matches
FROM wordisco_events WHERE blob1 = 'match_start' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY humans, bots ORDER BY matches DESC
```

## settings – inställningarna man väljer i Disco

```sql
SELECT blob2 AS lang, double5 AS rounds, double6 AS minutes, blob9 AS win_by, blob10 AS host, blob11 AS head_start, blob12 AS bot_level, SUM(_sample_interval) AS matches
FROM wordisco_events WHERE blob1 = 'match_start' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY lang, rounds, minutes, win_by, host, head_start, bot_level ORDER BY matches DESC
```

## signups – nya konton per dag

```sql
SELECT toStartOfDay(timestamp) AS day, SUM(_sample_interval) AS accounts
FROM wordisco_events WHERE blob1 = 'signup' AND timestamp > NOW() - INTERVAL 'DAYS' DAY
GROUP BY day ORDER BY day
```
