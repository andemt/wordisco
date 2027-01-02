# Hosting

Allt ligger på **Cloudflare Workers**, på gratisplanen. Första publiceringen var den 27 december 2026.

## Adresser och namn

| Vad | Var |
|---|---|
| Spelet | <https://wordisco.com> |
| Med www | `www.wordisco.com`, skickas vidare till `wordisco.com` |
| Cloudflares egen adress | <https://wordisco.andemt.workers.dev>, reserv tills vidare |
| Kontroll att servern svarar | <https://wordisco.com/api/health> ger `{"ok":true}` |
| Lokalt | <http://localhost:8787> |
| Worker | `wordisco` |
| Databas | D1, `wordisco`. ID:t står i `cloudflare.config.ts`. |
| Kod | GitHub, [andemt/wordisco](https://github.com/andemt/wordisco) |

Mer om domänen: [domain.md](domain.md).

## Delar

| Del | Var | Status |
|---|---|---|
| Sidan (HTML, CSS, JS) | Statiska filer från `public/` | Publicerat |
| Servern | Worker i `src/index.ts` | Publicerat |
| Kontona | Databasen D1, i `src/account-store.ts` | Publicerat |
| Statistiken | Analytics Engine, `wordisco_events`, i `src/stats.ts` | Byggt |
| Adminsidan | `/admin`, i `src/admin.ts`, se [admin.md](admin.md) | Byggt |
| Rummen | Durable Objects med WebSockets, ett per rum, i `src/room.ts` | Publicerat |

## Gratisgränser

Kontrollerade 26 december 2026, D1 den 27 december. Aktuella siffror finns hos Cloudflare: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) och [D1](https://developers.cloudflare.com/d1/platform/pricing/).

| Resurs | Gratis |
|---|---|
| Statiska filer | Obegränsat |
| Anrop till Workern | 100 000 per dag |
| Processortid | 10 ms per anrop |
| Durable Objects, anrop | 100 000 per dag |
| Durable Objects, aktiv tid | 13 000 GB-sekunder per dag |
| Durable Objects, skrivna rader | 100 000 per dag |
| D1, lästa rader | 5 miljoner per dag |
| D1, skrivna rader | 100 000 per dag |
| D1, lagring | 5 GB |
| Analytics Engine, skrivna händelser | 100 000 per dag |
| Analytics Engine, frågor | 10 000 per dag |

- Varje gång någon öppnar eller laddar om sidan räknas det som ett anrop, eftersom Workern skriver in delningstexterna. Även manifestet går genom Workern.
- 20 inkommande WebSocket-meddelanden räknas som ett anrop. Utgående är gratis.
- Rum som vilar (hibernation) kostar ingen aktiv tid.
- Över gränsen kan anrop misslyckas tills kvoten nollställs vid midnatt UTC. Det blir avbrott, inte en räkning.
- Betalplanen kostar från 5 dollar i månaden.

**Uppmätt lokalt 27 december 2026**, inte på Cloudflare: med 50 spelare och en värd som tittar svarar servern på en gissning på ungefär 5 ms, med 100 på 10 ms. Med 200 tar det en halv sekund. Mätningen gjordes innan vi började skicka [bara den nya raden](decisions.md#bara-den-nya-raden-skickas-när-någon-gissar).

**Uppskattning, inte uppmätt:** 50 samtidiga spelare är inget problem för prestandan. Spelar de utan paus räcker dagskvoten drygt 2 timmar om rummen aldrig vilar, och runt 5 timmar om de gör det. Testa med låtsasspelare före en bred lansering.

Rummets läge sparas som en rad vid varje gissning, inte vid varje tangenttryck. Kontona sparas i D1: några rader när man skapar konto, loggar in, ändrar profilen, gissar i Dagens ord eller avslutar ett spel.

## Databasen

Kontona ligger i **D1**, Cloudflares SQLite-databas. Den har sju tabeller:

| Tabell | Innehåll |
|---|---|
| `accounts` | Användarnamn, visningsnamn, figur, färg, pinkodens avtryck och låsningen efter fel pinkod |
| `sessions` | Inloggningar, som avtryck |
| `stats` | Spelade, vunna och vinster i rad, per konto, spelsätt och språk |
| `shares` | Hur många gånger ett kontos delade länkar har öppnats |
| `daily` | Gissningarna i det senaste Dagens ord, per konto och språk |
| `photos` | Bilder som admin har satt på konton, ungefär 20 kB var |
| `admin_log` | Det admins har gjort med konton |

Rummen ligger inte här, utan i egna Durable Objects.

**Två skilda databaser.** `pnpm dev` använder en SQLite-fil på datorn, i `.cloudflare/state/`. Den skapas av sig själv och finns inte i git. Stoppa servern och ta bort mappen för att börja om; då försvinner även lokala rum. Bara `pnpm db:remote` och `pnpm run deploy` rör databasen på Cloudflare.

**Ändra tabellerna** gör man med en ny fil i `migrations/`, se [migrations/README.md](../migrations/README.md). Varför vi valde D1 står i [decisions.md](decisions.md#konton-i-d1).

**Titta i den publicerade databasen:** öppna D1 och `wordisco` i Cloudflares webbgränssnitt, eller kör en fråga från datorn. Ändringar där gäller riktiga konton direkt.

```sh
pnpm exec cf d1 query <databasens ID> --sql "SELECT count(*) FROM accounts"
```

## Statistik

Servern sparar anonyma händelser i Cloudflares Analytics Engine: besök, Solo, matcher i Disco och nya konton. Den lokala servern skickar inget dit. Cloudflare tar bort dem efter tre månader. Varför vi gör så står i [decisions.md](decisions.md#servern-skriver-statistiken). Spelarnas egen statistik i profilen är något annat och ligger i D1.

**Läsa den:** `pnpm stats` visar vilka frågor som finns, och till exempel `pnpm stats solo` kör en. Samma statistik finns på [adminsidan](admin.md). Frågorna står i `src/stats-queries.ts` och kolumnerna i [tools/stats-queries.md](../tools/stats-queries.md).

**Nyckeln** ligger i `.env.stats` i projektmappen, som inte finns i git. Den behövs bara för att läsa, inte för att publicera.

1. Kopiera `.env.stats.example` till `.env.stats`.
2. `CF_ACCOUNT_ID` är kontots **Account ID**.
3. `CF_API_TOKEN` är en nyckel från Cloudflare med bara rättigheten **Account → Account Analytics → Read**. Samma nyckel som i Sauna Master fungerar om spelen ligger på samma konto.

## Första gången

Allt det här är gjort. Det står kvar om projektet ska sättas upp på nytt.

1. Logga in på Cloudflare och öppna **Workers & Pages** en gång, så att kontot får en workers.dev-adress.
2. Kopiera kontots **Account ID**.
3. Skapa databasen från datorn:

   ```sh
   pnpm exec cf auth login
   pnpm exec cf d1 create --name wordisco
   ```

   Skriv in ID:t (`uuid`) under `DB` i `cloudflare.config.ts`, i stället för nollorna. Det är ingen hemlighet.
4. Skapa en Account API token med mallen **Edit Cloudflare Workers**. Lägg till rättigheten **Account → D1 → Edit**. Den ska också gälla för domänen, se [domain.md](domain.md).
5. Lägg in token och Account ID i GitHub-repot under **Settings → Secrets and variables → Actions**:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
6. Ställ in adminsidan, se [admin.md](admin.md#ställa-in-inloggningen).

Spara aldrig token i repot.

## Publicera

- **Automatiskt:** push till `main`. Se [git-and-pnpm.md](git-and-pnpm.md).
- **För hand:** `pnpm run deploy`, efter inloggning med `pnpm exec cf auth login`.
