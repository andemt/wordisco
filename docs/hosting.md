# Hosting

Allt ligger på **Cloudflare Workers**, på gratisplanen.

| Del | Var | Status |
|---|---|---|
| Sidan (HTML, CSS, JS) | Statiska filer från `public/` | Finns |
| Servern | Worker i `src/index.ts` | Finns |
| Kontona | Databasen D1, i `src/account-store.ts` | Finns, inte provat på Cloudflare än |
| Rummen | Durable Objects med WebSockets, ett per rum, i `src/room.ts` | Finns, inte provat på Cloudflare än |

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

- Varje gång någon öppnar eller laddar om sidan räknas det som ett anrop, eftersom Workern skriver in delningstexterna. Även manifestet går genom Workern.
- 20 inkommande WebSocket-meddelanden räknas som ett anrop. Utgående är gratis.
- Rum som vilar (hibernation) kostar ingen aktiv tid.
- Över gränsen kan anrop misslyckas tills kvoten nollställs vid midnatt UTC. Det blir avbrott, inte en räkning.
- Betalplanen kostar från 5 dollar i månaden.

**Uppmätt lokalt 27 december 2026**, inte på Cloudflare: med 50 spelare och en värd som tittar svarar servern på en gissning på ungefär 5 ms, med 100 på 10 ms. Med 200 tar det en halv sekund.

**Uppskattning, inte uppmätt:** 50 samtidiga spelare är inget problem för prestandan. Spelar de utan paus räcker dagskvoten drygt 2 timmar om rummen aldrig vilar, och runt 5 timmar om de gör det. Testa med låtsasspelare före en bred lansering.

Rummets läge sparas som en rad vid varje gissning, inte vid varje tangenttryck. Kontona sparas i D1: några rader när man skapar konto, loggar in, ändrar profilen eller avslutar ett spel. Lokalt ligger allt i `.cloudflare/`, skilt från det publicerade; stoppa servern och ta bort mappen för att börja om.

## Första gången

1. Logga in på Cloudflare och öppna **Workers & Pages** en gång, så att kontot får en workers.dev-adress.
2. Kopiera kontots **Account ID**.
3. Skapa databasen från datorn:

   ```sh
   pnpm exec cf auth login
   pnpm exec cf d1 create --name wordisco
   ```

   Skriv in ID:t (`uuid`) under `DB` i `cloudflare.config.ts`, i stället för nollorna. Det är ingen hemlighet.
4. Skapa en API-token med mallen **Edit Cloudflare Workers**, begränsad till kontot. Lägg till rättigheten **Account → D1 → Edit**.
5. Lägg in token och Account ID i GitHub-repot under **Settings → Secrets and variables → Actions**:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

Spara aldrig token i repot.

## Publicera

- **Automatiskt:** push till `main`. Se [git-and-pnpm.md](git-and-pnpm.md).
- **För hand:** `pnpm run deploy`, efter inloggning med `pnpm exec cf auth login`.
