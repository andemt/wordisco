# Beslut

Vad vi har valt, varför och när det bör omprövas.

## Ordlistor i textfiler, inte i databas

**Beslut:** orden ligger i textfiler som följer med koden till servern.

**Varför**

- Listorna är små, ändras sällan och läses hela tiden. En databas tillför inte mycket då.
- **Snabbt:** servern har orden i minnet och slår upp en gissning direkt.
- **Sparar gratiskvoten:** ordkontrollen kostar inga databasläsningar.
- **Mindre som kan krångla:** ingen anslutning och inga tabeller för orden.
- **Historik:** Git visar varje ändring, och det går att backa.
- **Lätt att bygga ut:** ett nytt språk eller en ny ordlängd är nya filer.

**Nackdelar vi accepterar**

- En ändrad ordlista kräver en ny publicering.
- Statistik finns bara för dagens ord, inte för andra ord. Se [Servern skriver statistiken](#servern-skriver-statistiken).
- Krångligare om flera personer ska redigera samtidigt.

**Ompröva när** vi vill ändra ord från en adminsida, låta spelare rapportera konstiga ord eller mäta svårighetsgrad. Då går det att behålla filerna som bas och bara lägga ändringarna i en databas.

Beslutet gäller **orden**. Pågående matcher sparas i rummets egen lagring på Cloudflare, se [hosting.md](hosting.md).

Filformatet, reglerna för ordningen och antalet ord står i [lang.md](lang.md#ordlistorna).

### Inläsning

En lista läses in första gången den behövs och ligger sedan kvar i serverns minne, gemensamt för alla spelare. Den läses alltså inte in per spelare eller gissning. Då spelar det ingen roll för en match hur många språk och ordlängder vi har totalt.

## Ett språkval för både ord och texter

**Beslut:** språket man väljer på startsidan gäller både orden och alla texter. Texterna ligger i en JSON-fil per språk, `public/i18n/`, på samma sätt som i Sauna Master.

**Varför:** det är vad man väntar sig när man väljer en flagga, och ett nytt språk kräver ingen ändring av texter i koden.

**Nackdel vi accepterar:** den som vill spela på engelska får också engelska texter.

## Webbläsaren får inte översätta sidan

**Beslut:** automatisk översättning är avstängd för hela sidan, med `translate="no"` och `notranslate` i `public/index.html`.

**Varför:** översättningen ändrar bokstäverna på brickorna (A blev "En" i LOSSA) och spelarnas namn. Språket väljs i spelet i stället.

**Nackdel vi accepterar:** den som inte kan något av våra språk kan inte låta webbläsaren översätta.

## Språk och vy i adressen

**Beslut:** varje vy har en egen adress med språket först, till exempel `/sv/profile`. Vyer som hör ihop ligger under samma början: `/profile/change` under `/profile`, och `/account/login` under `/account`. Servern (`src/pages.ts`) skriver in delningstexten på rätt språk i sidan. Samma lösning som i Sauna Master.

**Varför:** tjänster som visar en förhandsvisning av en länk kör inte vår JavaScript, och de ser aldrig det som står efter `#`, som vi använde förut. Med riktiga adresser går det också att ladda om sidan utan att lådan stängs.

**Nackdelar vi accepterar**

- Varje sidladdning räknas som ett anrop till Workern. Övriga filer är fortfarande gratis.
- En kompis som aldrig har valt språk får språket från den som delade länken, inte webbläsarens.

## Spel för en sparas bara på servern när man har konto

**Beslut:** webbläsaren skickar alla gissningar hittills, och servern rättar dem. Är man inloggad sparar den också dagens ord, så att det följer med till andra enheter. Slumpa sparas bara i webbläsaren. Lösningen skickas först när ordet är löst eller alla sex gissningar är gjorda.

**Varför:** det går att spela utan konto, och det drar nästan inget av gratiskvoten. Dagens ord skriver en rad per gissning, och bara det senaste ordet per språk sparas. Är man inloggad räknas resultatet i statistiken när spelet är slut, och det är servern som gör det.

**Nackdel vi accepterar:** den som vill fuska kan göra det, till exempel genom att spela utloggad i ett privat fönster först. Det spelar mindre roll när man spelar ensam. I multiplayer måste servern spara gissningarna.

## Konton i D1

**Beslut:** konton, inloggningar och statistik ligger i Cloudflares databas D1, på samma sätt som i Sauna Master. Koden finns i `src/account-store.ts` och tabellerna i `migrations/`. Rummen ligger kvar i Durable Objects.

**Varför:** vi har en [adminsida](#adminsidan) för att låsa upp konton och nollställa pinkoder, och Sauna Masters adminsida är skriven för D1. Det går också att titta i och rätta databasen med SQL, och en migrering som misslyckas stoppar publiceringen.

**Bortvalt:** SQLite i ett Durable Object, som vi hade först. Det kräver ingen uppsättning, men databasen går bara att nå genom vår egen kod. Även Supabase, som är en tjänst till.

**Nackdelar vi accepterar**

- Databasen måste skapas en gång för hand, se [hosting.md](hosting.md#första-gången).
- Varje fråga är ett eget anrop, och andra kan hinna emellan. Därför räknar databasen själv upp fel pinkoder och statistik, i en enda fråga.

**Säkerhet**

- Pinkoden sparas som ett saltat avtryck (PBKDF2, 20 000 varv som i Sauna Master, så att det ryms i gratisplanens 10 ms processortid). Fyra siffror är ändå bara 10 000 möjligheter, så den som kommer åt själva databasen kan räkna ut dem. Skyddet mot gissningar är låsningen efter fem fel, som blir längre för varje gång.
- Inloggningen är en slumpad nyckel i en kaka som sidans kod inte kan läsa. Databasen har bara ett avtryck av den.
- För att byta pinkod eller radera kontot måste man skriva pinkoden, även när man är inloggad. Annars kan den som lånar en olåst telefon ta över kontot. Byter man loggas alla andra enheter ut. Bytet räknar ut två avtryck i samma anrop.
- Ett raderat konto tas bort helt, med statistik och inloggningar. En match som pågår räknas bara för konton som finns kvar.
- Vi sparar ingen e-post. Därför kan man inte återställa en glömd pinkod själv, utan en admin måste göra det.
- Vem som helst kan låsa inloggningen till ett konto, som längst ett dygn i taget, genom att gissa fel, om hen kan användarnamnet. Därför visas användarnamnet aldrig för andra.
- Det finns ingen gräns för hur många konton en person kan skapa.

**Ompröva när** kontona behöver något som D1 inte klarar.

## Adminsidan

**Beslut:** adminsidan ligger på `/admin` i samma Worker som spelet, och man loggar in med Telegram. Vilka som kommer in står i hemligheten `ADMIN_TELEGRAM_IDS`. Hur den används och ställs in står i [admin.md](admin.md).

**Varför:** det är samma lösning som i Sauna Master. Inga lösenord behöver sparas, och admins har inget med spelarnas konton att göra.

- Inloggningen är en signerad kaka som gäller i en vecka. Listan läses vid varje anrop, så den som tas bort kommer inte in igen.
- Saknas en hemlighet är sidan låst, aldrig öppen. Spelet går att publicera ändå. Därför står hemligheterna inte i `cloudflare.config.ts`, där de hade varit ett krav.
- Pinkoden visas aldrig, eftersom vi bara har ett avtryck. En ny visas en gång och sparas inte i loggen.
- Ord som ännu går att spela visas inte, så att admin själv kan vara med.
- Loggen har kvar användarnamnet på ett konto som har raderats, så att det går att se vad som har gjorts. Det är det enda som blir kvar, och bara för konton som en admin har ändrat.

**Egna bilder** ligger i databasen, inte i repot. Då behövs ingen publicering för en ny bild, och den går att ta bort helt. I repot hade den funnits kvar i historiken. Bara admins kan ladda upp, så att vi slipper granska andras bilder. I koden är en bild ett figurnamn, `photo-<id>`, så den fungerar överallt där figurer visas. Id:t är slumpat och säger inget om kontot, men den som har adressen kan se bilden utan att vara inloggad.

**Skiljer sig från Sauna Master:** ingen lista för utvecklare, eftersom testpanelen och designsidan aldrig publiceras, och ingen daglig sammanfattning i Telegram.

## Servern skriver statistiken

**Beslut:** servern sparar anonyma händelser i Cloudflares Analytics Engine när den ändå gör något: visar en sida, rättar en gissning, startar en match. Koden finns i `src/stats.ts`. Webbläsaren skickar inget för statistikens skull.

**Varför:** det blir inga extra anrop. I Sauna Master skickar webbläsaren händelserna, eftersom det spelet körs där.

**Integritet:** namn, rumskoder, konton och IP-adresser sparas aldrig, och inget läggs i webbläsaren. Händelserna har inget id som knyter dem till en spelare.

**Nackdelar vi accepterar**

- Besöken är ungefärliga. En omladdning räknas som ett besök, och gamla webbläsare och en del robotar räknas fel.
- Det som bara händer i webbläsaren syns inte, till exempel om någon öppnar Om.
- Händelserna försvinner efter tre månader.

## Delade länkar har en kod, så att vi ser vem som värvade

**Beslut:** länkar man delar slutar med en slumpad kod som hör till kontot. Servern räknar när de öppnas, och ett nytt konto minns vem som värvade (`referred_by`). Samma idé som i Sauna Master. Hur det fungerar står i [features.md](features.md#delade-länkar-och-värvning).

**Varför:** det visar om spelet sprids mellan kompisar. Det kostar inga extra anrop: sidan går redan genom servern, och koden följer med när kontot hämtas.

**Integritet:** till skillnad från den övriga statistiken är det inte anonymt, för två konton kopplas ihop i databasen. Bara admins ser det, och kopplingen försvinner om den som värvade raderar sitt konto. Det minns vi bara i den öppna sidan, så inget extra sparas i besökarens webbläsare.

**Nackdel vi accepterar:** den som skapar konto vid ett senare besök räknas inte som värvad.

## Rummets regler är skilda från anslutningarna

**Beslut:** alla regler för ett rum finns i `src/room-state.ts`, som inte vet något om nätverk eller klocka. `src/room.ts` sköter anslutningar, lagring och väckarklocka.

**Varför:** en hel match går att testa på några millisekunder med `pnpm test`, även sådant som är svårt att prova för hand, som att admin försvinner eller att tiden tar slut.

**Bra att veta**

- Servern skickar hela läget till alla vid varje ändring, utom vid en gissning, se [nästa beslut](#bara-den-nya-raden-skickas-när-någon-gissar). `viewFor` avgör vad en viss spelare får se. Lägg aldrig till något där som avslöjar ordet eller andras bokstäver.
- Webbläsaren har ett hemligt id i sin lagring. Det är så servern känner igen den som kommer tillbaka. Andra spelare ser bara ett löpnummer.
- QR-koden ritas av `uqr` (MIT), som ligger i `public/vendor/`. Därför skickas rumskoden inte till någon annan tjänst.

## Demon har inget rum på servern

**Beslut:** demon på `/demo` använder varken Durable Objects, WebSockets eller databasen. Hela låtsasrummet ligger i webbläsaren och skickas med till `POST /api/demo`, som räknar ut nästa läge med samma regler som ett riktigt rum. Svaret innehåller också allt som låtsasspelarna gör sedan, med tider.

**Varför:** reglerna och skärmarna finns bara på ett ställe, så demon följer med när spelet ändras. Eftersom allt är bestämt i förväg räcker ett anrop när man själv gör något, så den tar lite av gratiskvoten.

**Bra att veta**

- `src/demo-state.ts` är låtsasspelarna och `src/demo.ts` anropet. `public/demo.js` ser ut som en WebSocket för `public/room.js`.
- **Undantag från regeln om lösningsordet:** i demon finns ordet i webbläsaren. Ögat ska kunna visa det, och där finns ingen att fuska mot.

## Bottarna planeras när rundan startar

**Beslut:** när en runda börjar bestämmer servern alla bottars gissningar, med tider, och sparar dem i rummet (`turns`). Rummets väckarklocka ringer när nästa ska göras. En bot har ingen anslutning.

**Varför:** det är samma sätt som i demon, och de delar koden i `src/bots.ts`. Rummet behöver inte vara vaket mellan gissningarna.

**Bra att veta**

- `turns` innehåller ord och får aldrig skickas till en spelare.
- Boten väljer bland lösningsorden som passar det den vet. Svaret används bara för att rätta gissningen.
- **Matcher mot bara bottar räknas inte i statistiken**, annars kan man samla vinster mot lätta bottar.
- Högst 3 bottar, för varje gissning sparas i rummet och tar av gratiskvoten.

## Bara den nya raden skickas när någon gissar

**Beslut:** den som gissar får hela rummets läge. De andra som får se brädet får bara den nya raden, och webbläsaren lägger in den. Hela läget skickas till alla vid allt annat: när en runda börjar eller slutar, när någon kommer eller går, och när man ansluter igen.

**Varför:** förut fick alla hela läget vid varje gissning, vilket blir mycket data och processortid i stora rum.

**Nackdel vi accepterar:** ett bräde skulle kunna visas fel under en runda. Poängen räknas på servern, så resultatet blir alltid rätt.

## Admin bestämmer försprånget, och det är lika för alla

**Beslut:** admin slår på försprång, väljer en hjälp och vilka spelare som får den. Tidigare tänkte vi att varje spelare skulle be om egen hjälp och att admin godkände.

**Varför:** det är enklare att förstå och ställa in, särskilt när det är små barn som ska ha hjälpen.

**Namnet:** det heter Försprång, inte Handikapp som först. Det säger vad man får, bokstäver från start, och pekar inte ut den som får hjälpen. I koden heter det `headStart`. Rum och inställningar som sparades före bytet har `handicap`, och får det nya namnet när de läses in (`upgradeRoom` i `src/room-state.ts` och `savedSettings` i `public/room.js`).

**Nackdel vi accepterar:** en sexåring och en tioåring i samma rum får lika mycket hjälp.

## Cloudflare för allt

**Beslut:** både sidan och spelservern ligger på Cloudflare Workers, med ett Durable Object per rum.

**Varför:** det går att börja gratis, och ett rum per objekt passar spelet: samma ställe håller både spelarnas anslutningar och matchens läge.

**Bortvalt:** Supabase.

## Publicering från GitHub Actions

**Beslut:** en yml-fil i repot publicerar till Cloudflare. Cloudflare är inte kopplat till vårt Git-repo.

**Varför:** hela flödet syns i repot, och Cloudflare behöver ingen åtkomst till koden på GitHub.

## cf i stället för Wranglers kommandon

**Beslut:** vi kör, bygger och publicerar med Cloudflares nya verktyg `cf`. Inställningarna ligger i `cloudflare.config.ts`, och bygge och lokal server i `wrangler.config.ts`.

**Varför:** Cloudflare rekommenderar `cf` för nya projekt, och det är enklast att byta medan inställningarna är få.

**Bra att veta**

- Paketet `wrangler` behövs fortfarande, eftersom `cf` bygger och startar den lokala servern med det.
- Kör inte `wrangler dev` eller `wrangler deploy` direkt. De läser inte `cloudflare.config.ts`.
- `wrangler.config.ts` är märkt som experimentell av Cloudflare och kan ändras.

**Ompröva när** formatet för `wrangler.config.ts` ändras. Alternativet är att bygga med Vite.

## pnpm

**Beslut:** pnpm i stället för npm. Versionen är låst i `package.json`, så att alla datorer och GitHub kör samma.

## Namnet Wordisco

**Beslut:** spelet heter Wordisco. Se [domain.md](domain.md).
