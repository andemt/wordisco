# Instruktioner

För alla som arbetar i projektet, både människor och AI-assistenter. Läs [docs/features.md](docs/features.md) och [docs/decisions.md](docs/decisions.md) innan du bygger något nytt.

## Arbetssätt

- Använd **pnpm**, aldrig npm eller yarn. Se [docs/git-and-pnpm.md](docs/git-and-pnpm.md).
- En push till `main` ska publicera spelet. Kör `pnpm test` och prova lokalt med `pnpm dev` först.
- Lägg aldrig hemligheter i koden. De ligger i GitHub, se [docs/hosting.md](docs/hosting.md).
- Gör bara designfiler (skisser, mockuper, förhandsbilder och liknande) när Andreas ber om det. Ändra annars direkt i koden.
- Andreas testar allt grafiskt själv. AI-assistenter ska inte testa utseendet i webbläsare eller ta skärmbilder om han inte ber om det. Kör `pnpm test` när logiken har ändrats, och berätta kort vad han bör titta på.
- Ändras ett beslut? Uppdatera [docs/decisions.md](docs/decisions.md) i samma commit.

## Regler för koden

### Servern bestämmer

- Lösningsordet får inte skickas till webbläsaren förrän rundan är slut. Undantagen är [demon](docs/decisions.md#demon-har-inget-rum-på-servern) och testpanelen, som bara finns med `pnpm dev`.
- Listan med lösningsord får aldrig ligga i `public/`.
- Rättning, klocka och poäng sköts på servern.
- Motståndare får bara se **färgerna** på en gissning, inte bokstäverna.
- Användarnamn och konto-id får aldrig skickas till andra spelare. De ser bara det publika namnet. Adminsidan är undantaget. Delningskoden i länkar är slumpad och får synas.
- Adminsidan får aldrig ligga i `public/`, och allt under `/api/admin/` ska gå genom `adminForApi` i `src/auth.ts`. Ändringar av konton sparas i loggen.
- Servern kontrollerar att ändringar av rummets inställningar kommer från admin. Det räcker inte att dölja knapparna.

### Språk

- Regler för bokstäver är **per språk**. Använd inte en generell funktion som tar bort alla accenter: då blir svenskans Å och Ä till A.
- Valet på startsidan byter både spelspråk och alla texter. I koden är de ändå två olika saker (`lang` i `public/app.js` och `setTextLang` i `public/i18n.js`).
- Adminsidan är bara på svenska, och texterna står direkt i `src/admin.html`. Resten här gäller spelet.
- Skriv aldrig spelartexter direkt i koden. De ligger i `public/i18n/<språk>.json`, med samma nycklar i alla språk. `pnpm test` kontrollerar det.
- Spelspråk och andra inställningar väljs före spelet (startsidan eller lobbyn), aldrig medan man spelar.
- Språket står först i alla adresser. Byt vy med `go`, `replace`, `stepBack` och `goHome` i `public/route.js`, aldrig direkt med `history`. Undantaget är rummets egna steg i `public/room.js`. Se [docs/features.md](docs/features.md#adresser).

### Utseende

- Läs [docs/design.md](docs/design.md) innan du ändrar hur något ser ut: färger, knappar och vad som gäller på varje skärm.
- Liggande mobil har ett högerfält i stället för sidhuvud och sidfot. En låda med mycket innehåll eller med textfält är en egen vy där. Profilen, menyn när man är inloggad, kontostegen och Om är det på stående mobil också. Se [Liggande mobil](docs/design.md#liggande-mobil).
- Ny knapp? Följ [Skapa en ny primär knapp](docs/design.md#skapa-en-ny-primär-knapp), eller den sekundära under den.
- Ändras ett beslut om utseendet? Uppdatera docs/design.md i samma ändring.
- Nya och ändrade designelement ska in på designsidan (`/design` med `pnpm dev`) i samma ändring. Se [Designsidan](docs/design.md#designsidan).

### Profilen och namnsidan i Disco

- Man väljer namn, figur och färg på två ställen: i profilen (`/profile/change`, `#profile-form`) och där man skriver sitt namn i Disco (`#name-form` i `public/index.html`). **De ska se ut och fungera likadant.** Ändras den ena ska den andra ändras på samma sätt, i samma ändring och för alla skärmar: stående mobil, liggande mobil och dator.
- Skapa konto och Logga in finns på båda ställena när man inte har konto.
- Undantagen är statistiken, och på mobil rutan som dyker upp och säger varför man kan skaffa ett konto. De finns bara i profilen.

### Dela rummet och dela spelet

- Man delar på tre ställen: rummet i lobbyn (rumskoden, `#room-code`, och på surfplatta även `#share-room`), hela spelet i Om på startsidan (`#about-share`) och hela spelet på `/share`. Allt använder **samma innehåll** i koden: `#share-body` i `public/index.html`, som visas med `openShare` i `public/room.js`. I lobbyn och Om ligger det i `#share-dialog` och på `/share` i `#share-drawer`, som ser likadana ut och delar sidfot (`#share-footer`). På bred dator ligger det direkt i lobbyns högra kolumn, utan dela-knapp (`placeShare`). En ändring gäller därför alla tre. Gör ingen egen variant för ett av dem, och kontrollera att ändringen passar på alla ställen och skärmar.
- Det enda som skiljer är rubriken, länken och det som står vid QR-koden: "Rumskod" och koden i rutor för rummet, och adressen i ett fält som i en webbläsare för spelet.

### Bygg för det som kommer

- Ordlängden är en inställning i rummet. Skriv inte in siffran 5 i koden.
- Hjälp, antal gissningar och tid sparas per spelare.
- Ordkontroll går genom en enda funktion (`isValidWord` i `src/words.ts`), så att vi kan byta från filer till databas utan att röra resten.

### Databasen

- Ändra tabeller bara med en ny fil i `migrations/`. Ändra aldrig en fil som har pushats. Se [migrations/README.md](migrations/README.md).
- Räkna aldrig ut ett nytt värde i koden av ett som nyss lästes. Låt databasen göra det i samma fråga, eftersom andra anrop kan hinna emellan.

### Håll oss inom gratisnivån

- Använd Cloudflares WebSocket Hibernation API, så att rummen kan vila mellan gissningarna.
- Skicka inte varje tangenttryck till servern, bara färdiga gissningar.
