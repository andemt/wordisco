# Wordisco

Ett ordspel i samma anda som Wordle och Ordel, där man tävlar live mot sina kompisar. Man skapar ett rum, delar länken, samlas i lobbyn och ser varandras bräden fyllas i medan man spelar.

**Status:** dagens ord och slumpade ord ensam, och rum där man tävlar live mot kompisar. Den som vill kan skaffa konto med profil och statistik. På svenska, engelska, norska, franska och spanska.

**Spela:** <https://wordisco.com>

## Kom igång

Du behöver Node 24 och pnpm.

```sh
pnpm install
pnpm dev
```

Öppna sedan <http://localhost:8787>. Kör testerna med `pnpm test`.

Från mobilen på samma wifi: `http://<datorns adress>:8787`. På Mac får du adressen med `ipconfig getifaddr en0`. Servern är öppen för alla på nätverket medan den är igång.

**Testa ett rum själv:** ett vanligt fönster och ett privat blir två spelare. Två vanliga flikar räknas som samma spelare. QR-koden i rummet leder alltid till datorns adress på wifi, även om du har spelet öppet på `localhost`. Byter du nätverk behöver du starta om `pnpm dev`.

**Testa med många spelare:** med `pnpm dev` finns en testpanel, även på mobilen, bakom roboten högst upp till höger (längst ner på liggande mobil). I ett rum syns den bara för admin. I lobbyn lägger du till låtsasspelare, som får slumpat namn och utseende och gissar själva. Medan man spelar visar panelen rätt svar. Där kan du klara eller missa ordet direkt, korta tiden och välja vilken plats du hamnar på. I **Dagens ord** och **Slumpa** finns också svaret, Klara och Missa. Dagens ord går även att nollställa. Panelen finns inte i det publicerade spelet. Koden finns i `src/dev.ts` och `src/dev-panel.html`.

**Se alla tangentbord och knappar:** med `pnpm dev` finns en designsida på <http://localhost:8787/design>, med alla språk och skärmar. Den visar spelets riktiga sidor i små ramar, så en ändring i `style.css` syns där direkt när man laddar om. Allt står still tills man klickar på en ruta med ▶, annars blir sidan seg. Nya designelement måste läggas till där, se [docs/design.md](docs/design.md#designsidan). Sidan finns inte i det publicerade spelet.

## Dokumentation

| Dokument | Innehåll |
|---|---|
| [INSTRUCTIONS.md](INSTRUCTIONS.md) | Så arbetar vi i projektet, och regler koden ska följa |
| [docs/features.md](docs/features.md) | Funktioner: multiplayer, språk, 3–5 bokstäver, försprång |
| [docs/lang.md](docs/lang.md) | Språken: antal ord, tangentbord, ordlistor och hur man lägger till ett nytt |
| [docs/decisions.md](docs/decisions.md) | Beslut och varför, bland annat ordlistor i textfiler och konton i D1 |
| [docs/design.md](docs/design.md) | Utseende: färger, typsnitt, knappar och reglerna för stående och liggande mobil |
| [docs/hosting.md](docs/hosting.md) | Adresser, databasen, gratisgränser och publicering |
| [docs/admin.md](docs/admin.md) | Adminsidan: konton, statistik och inloggningen med Telegram |
| [migrations/README.md](migrations/README.md) | Så ändrar man databasens tabeller |
| [docs/domain.md](docs/domain.md) | Namnet och domänen |
| [docs/git-and-pnpm.md](docs/git-and-pnpm.md) | Git-flöde, GitHub Actions och pnpm |

## Mappar

```
public/          Det som skickas till webbläsaren
public/i18n/     Spelets texter, en fil per språk
src/             Servern (Cloudflare Worker)
src/words/       Ordlistor och deras licenser
migrations/      Databasens tabeller och ändringar i dem
test/            Tester
tools/           Skript för utveckling och publicering
docs/            Dokumentation

cloudflare.config.ts   Inställningar för Cloudflare
wrangler.config.ts     Bygge och lokal server
```
