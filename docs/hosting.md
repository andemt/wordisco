# Hosting

Allt ligger på **Cloudflare Workers**, på gratisplanen.

| Del | Var | Status |
|---|---|---|
| Sidan (HTML, CSS, JS) | Statiska filer från `public/` | Finns |
| Servern | Worker i `src/index.ts` | Finns |
| Kontona | Ett Durable Object med SQLite, i `src/accounts.ts` | Finns, inte provat på Cloudflare än |
| Rummen | Durable Objects med WebSockets, ett per rum, i `src/room.ts` | Finns, inte provat på Cloudflare än |

## Gratisgränser

Kontrollerade 26 december 2026. Aktuella siffror finns hos Cloudflare: [Workers](https://developers.cloudflare.com/workers/platform/pricing/) och [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).

| Resurs | Gratis |
|---|---|
| Statiska filer | Obegränsat |
| Anrop till Workern | 100 000 per dag |
| Processortid | 10 ms per anrop |
| Durable Objects, anrop | 100 000 per dag |
| Durable Objects, aktiv tid | 13 000 GB-sekunder per dag |
| Durable Objects, skrivna rader | 100 000 per dag |

- Varje gång någon öppnar eller laddar om sidan räknas det som ett anrop, eftersom Workern skriver in delningstexterna. Även manifestet går genom Workern.
- 20 inkommande WebSocket-meddelanden räknas som ett anrop. Utgående är gratis.
- Rum som vilar (hibernation) kostar ingen aktiv tid.
- Över gränsen kan anrop misslyckas tills kvoten nollställs vid midnatt UTC. Det blir avbrott, inte en räkning.
- Betalplanen kostar från 5 dollar i månaden.

**Uppskattning, inte uppmätt:** 50 samtidiga spelare är inget problem för prestandan. Spelar de utan paus räcker dagskvoten drygt 2 timmar om rummen aldrig vilar, och runt 5 timmar om de gör det. Testa med låtsasspelare före en bred lansering.

Rummets läge sparas som en rad vid varje gissning, inte vid varje tangenttryck. Kontona sparas i en egen SQLite-databas: en rad när man skapar konto, loggar in, ändrar profilen eller avslutar ett spel. Lagringen ingår i Cloudflare. Lokalt ligger allt i `.cloudflare/`, skilt från det publicerade; stoppa servern och ta bort mappen för att börja om.

## Första gången

1. Logga in på Cloudflare och öppna **Workers & Pages** en gång, så att kontot får en workers.dev-adress.
2. Kopiera kontots **Account ID**.
3. Skapa en API-token med mallen **Edit Cloudflare Workers**, begränsad till kontot.
4. Lägg in dem i GitHub-repot under **Settings → Secrets and variables → Actions**:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

Spara aldrig token i repot.

## Publicera

- **Automatiskt:** push till `main`. Se [git-and-pnpm.md](git-and-pnpm.md).
- **För hand:** `pnpm run deploy`, efter inloggning med `pnpm exec cf auth login`.
