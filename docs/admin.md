# Adminsidan

<https://wordisco.com/admin>, bara på svenska. Man loggar in med Telegram, på samma sätt som i Sauna Master. Varför den ser ut som den gör står i [decisions.md](decisions.md#adminsidan).

## Det man kan göra

- **Spelare:** alla konton, högst 200 åt gången, med sökning på användarnamn och namn. Ett tryck på en rad öppnar kontot, med statistik, inloggningar och när det senast spelade Dagens ord.
  - **Lås upp** nollställer fel pinkoder och låsningen. Pinkoden är kvar.
  - **Ny pinkod** slumpas, eller väljs av admin med samma regler som i spelet. Kontot låses upp och alla enheter loggas ut. Koden visas en gång. Kontrollera först att det är rätt person, för vi har ingen e-post: fråga om figuren, eller vad och hur mycket hen har spelat.
  - **Bild** ersätter den tecknade figuren med en egen bild. Man drar och zoomar den i en cirkel. Webbläsaren gör om den till en JPEG på 256 × 256 px, så att platsen och annat från kameran försvinner. Använd egna teckningar, eller foton där personen har sagt ja, för alla i rummet ser den. Tas bilden bort kommer figuren från innan tillbaka. Är spelaren i ett rum just då syns en ny bild först när hen ansluter igen, och en borttagen kan synas i upp till ett dygn hos den som redan har sett den.
  - **Byt namn** ändrar namnet som andra ser, till exempel om det är olämpligt. Är spelaren i ett rum just då är det gamla namnet kvar där.
  - **Radera kontot** kräver att admin skriver användarnamnet. Det går inte att ångra.
- **Värvning:** i kontot står vem som värvade spelaren, vilka hen har värvat och hur många gånger hens delade länkar har öppnats. Se [features.md](features.md#delade-länkar-och-värvning).
- **Statistik:** samma frågor som `pnpm stats`, för 7, 30 eller 90 dagar. De står i `src/stats-queries.ts`.
- **Logg:** vad som har gjorts, när och av vem.

## Koden

| Fil | Innehåll |
|---|---|
| `src/auth.ts` | Inloggningen och vem som kommer in |
| `src/admin.ts` | Sidan och `/api/admin/...` |
| `src/admin-store.ts` | Det som görs med kontona |
| `src/photos.ts` | Kontrollerar och visar bilderna, på `/photo/<id>` |
| `src/admin.html` | Själva sidan. Den ligger inte i `public/`, för där skulle alla kunna öppna den |
| `tools/secrets.ts` | Skickar hemligheterna från GitHub till Cloudflare vid publicering |

## Lokalt

Med `pnpm dev` öppnas <http://localhost:8787/admin> **utan inloggning**, för Telegrams fungerar inte på `localhost`. Kontona är de i den lokala databasen. Alla på samma wifi kommer åt sidan medan servern är igång. Det gäller bara `pnpm dev`: i det som publiceras finns ingen väg förbi inloggningen.

Statistiken är den riktiga, om nyckeln finns. Skapa då filen `.dev.vars` i projektmappen. Den finns inte i git. Värdena är samma som i `.env.stats`, se [hosting.md](hosting.md#statistik).

```
CF_ACCOUNT_ID=…
CF_ANALYTICS_TOKEN=…
```

## Ställa in inloggningen

Görs en gång. Tills det är gjort är adminsidan låst, och resten av spelet fungerar som vanligt. Klistra aldrig in en hemlighet i en chatt eller i en fil i repot.

1. **Skapa en bot.** Skriv `/newbot` till **@BotFather** i Telegram. En bot kan bara ha en domän, så Wordisco behöver en egen. BotFather svarar med en token.
2. **Ställ in domänen.** Skriv `/setdomain` till BotFather, välj boten och skicka `wordisco.com`, utan `https://`.
3. **Ta reda på ditt Telegram-id.** Det är samma tal som i Sauna Master. Annars svarar **@userinfobot** med det.
4. **Skapa `SESSION_SECRET`**, som signerar inloggningarna. Kommandot lägger den i urklipp:

   ```sh
   openssl rand -hex 32 | tr -d '\n' | pbcopy
   ```

5. **Lägg in hemligheterna i GitHub**, under **Settings → Secrets and variables → Actions**:

   | Namn | Värde |
   |---|---|
   | `TELEGRAM_BOT_TOKEN` | Botens token, hela raden |
   | `SESSION_SECRET` | Från steg 4. Minst 32 tecken |
   | `ADMIN_TELEGRAM_IDS` | Id:n med komma emellan |
   | `CF_ANALYTICS_TOKEN` | Nyckeln till statistiken, samma som `CF_API_TOKEN` i `.env.stats`. Utan den fungerar allt utom statistiken |

6. **Publicera**, och öppna <https://wordisco.com/admin>.

Inloggningen fungerar bara på `wordisco.com`, inte på adressen hos workers.dev.

## Ändra och felsöka

GitHub skickar alla hemligheter till Cloudflare vid varje publicering. Ändra dem därför i GitHub, och publicera sedan: pusha, eller kör om under **Actions**. `pnpm run deploy` från datorn lämnar dem som de är.

| Det här händer | Gör så här |
|---|---|
| Någon ska få eller förlora tillgång | Ändra `ADMIN_TELEGRAM_IDS`. Den som loggar in utan behörighet ser sitt id |
| Sidan är **Låst** | `TELEGRAM_BOT_TOKEN` eller `SESSION_SECRET` saknas eller är för kort. Varningen i GitHubs logg säger vilka som saknas |
| Telegram säger **Bot domain invalid** | Gör om steg 2 |
| Inloggningen **kunde inte kontrolleras** | Token hör till en annan bot än den i steg 2 |
| Botens token har läckt | `/mybots` hos BotFather → **API Token** → **Revoke**. Lägg in den nya i GitHub |
| Alla admins ska loggas ut | Byt `SESSION_SECRET` |
