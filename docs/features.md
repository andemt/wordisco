# Funktioner

Rader märkta **Förslag** är inte bestämda.

| Funktion | Version |
|---|---|
| Dagens ord, ensam | **Byggt** |
| Slumpa, ensam | **Byggt** |
| Rum, lobby och livebräden | **Byggt** |
| Svenska, engelska, norska, franska och spanska, samma eller olika språk | **Byggt** |
| 5 bokstäver | **Byggt** |
| Profil och konto med statistik | **Byggt** |
| 3 och 4 bokstäver | 2 |
| Försprång | **Byggt** |
| Demo med låtsasspelare | **Byggt** |
| Bottar i Disco | **Byggt** |
| [Adminsidan](admin.md) | **Byggt** |

Versionsindelningen är ett förslag.

## Startsidan

- Loggan, språket och profilen ligger på en mörkare topp, med en vågig underkant. Samma topp, med lägre vågor, finns överst i spelet, i rummets alla steg och på resultatet.
- Loggan står till vänster. Till höger om den ligger profilknappen och språket, som en blank kula med flaggan på, utan text. På dator och stående mobil ligger flaggan under profilknappen, på liggande mobil och bred dator till vänster om den.
- Flaggan visar vilket språk som gäller. Den öppnar en låda där man byter.
- Valet gäller både orden och alla texter i spelet. Första gången används språket i adressen, annars webbläsarens om vi har det, annars engelska. Se [Adresser](#adresser).
- Språket väljs här, aldrig inne i spelet.
- Profilknappen visar min figur. Utan konto öppnar den profilen. Är man inloggad öppnar den en meny med **Ändra profil**, **Ändra konto** och **Logga ut**. Menyn är en låda från höger på dator, surfplatta och liggande mobil, och en egen vy på stående mobil. Se [Profil och konto](#profil-och-konto).
- **Disco** är spel med andra: knapparna **Skapa** och **Gå med**, med en kort beskrivning under namnet. På stående mobil och bred dator ligger de på varandra, annars bredvid varandra. Får beskrivningen inte plats glider den fram och tillbaka. Gå med öppnar en låda där man skriver rumskoden, på samma sätt som språkväljaren. Spelets eget tangentbord syns alltid där, även på dator, och är engelskt och med siffror. Ett vanligt tangentbord fungerar också. I, L och O är avstängda eftersom de aldrig finns i en kod. Knappen **Gå in** ligger i en sidfot som är kvar längst ner, med spola tillbaka till vänster, som stänger lådan. Finns inte rummet står det i lådan, så att man kan rätta koden direkt.
- **Solo** är spel för en: **Dagens ord** och **Slumpa**. På liggande mobil ligger de bredvid varandra.
- Beskrivningen vid rubrikerna Disco och Solo är en rad. Får den inte plats glider den fram och tillbaka. På liggande mobil får den flera rader i stället.
- På en bred dator är sidan delad, med Disco till vänster och Solo till höger. Se [Bred dator](design.md#bred-dator).
- På liggande mobil är toppen och innehållet bredare än på andra skärmar. Varje spelläge är en rad, med rubrik och beskrivning till vänster om knapparna. Finns det plats på höjden blir det mer luft mellan raderna.
- Längst ner till höger ligger knappen **Om**, en vinylskiva med ett i. Den är kvar när man scrollar och ligger ovanpå innehållet, som får nå ända ner. Den öppnar en låda med spelets korta beskrivning (samma text som vid delning), en skärmdump, och det vi vill lyfta fram: upp till 50 spelare, försprång och språken. Under skärmdumpen står ”Skapat av emperium.se”, med länk. På mobil, både stående och liggande, står bara ”emperium.se”. Längst ner finns en dela-knapp. Den öppnar samma dialog som i lobbyn, med QR-kod och en knapp som kopierar länken, men till startsidan på språket som gäller. Adressen står där rumskoden annars är, i ett fält som ser ut som adressfältet i en webbläsare. På mobil, både stående och liggande, är Om en egen vy. På liggande sitter Tack, som stänger den, mitt på högerkanten. På liggande mobil är sidfoten bara ett rundat hörn runt knappen, längst ner till höger på skärmen, med vågor både längs överkanten och vänsterkanten.

## Adresser

Språket står först i alla adresser, som i Sauna Master: `/sv/profile`, `/en/daily`.

| Adress | Visar |
|---|---|
| `/sv` | Startsidan |
| `/sv/daily`, `/sv/random` | Dagens ord, Slumpa |
| `/sv/K7PX` | Rummet med den koden |
| `/sv/create` | Namn och inställningar innan ett rum skapas |
| `/sv/demo` | [Demon](#demo) |
| `/sv/join`, `/sv/language`, `/sv/about` | Lådorna Gå med, Språk och Om |
| `/sv/share` | Dela spelet, som en låda. Samma innehåll som dela-knappen i Om öppnar. Ingen knapp leder hit |
| `/sv/profile` | Menyn när man är inloggad. Utan konto kommer man till `/sv/profile/change` |
| `/sv/profile/change` | Profilen: namn, figur och färg |
| `/sv/account/signup`, `/sv/account/login` | Skapa konto och Logga in |
| `/sv/account`, `/sv/account/change-pin`, `/sv/account/delete` | Ändra konto, Byt pinkod och Radera konto. Utan konto kommer man till Logga in |

- Laddar man om sidan är man kvar, även i en låda. Den är då framme direkt, utan att glida upp. Det man hunnit skriva i fälten försvinner.
- Bakåtknappen stänger lådan, eller går från Logga in till profilen. Den som redan är inloggad kommer från `/account/login` och `/account/signup` till menyn.
- **Språket man själv har valt går före språket i en länk.** Adressen skrivs om efter det. Länkens språk gäller bara den som inte har valt, och sparas inte.
- En adress utan språk får det när sidan öppnas: `/daily` blir `/sv/daily`.
- `/se` leder till `/sv`, och `/gb` och `/us` till `/en`, `/nb` och `/nn` till `/no` och `/mx` till `/es`. Språk vi inte har, till exempel `/fi`, leder till `/en`.
- Byter man språk laddas startsidan om, så att en ikon på hemskärmen får det nya språket.
- Lägger man spelet på hemskärmen får det beskrivning på språket som gäller och startar på det, till exempel `/fr`. Har man valt ett annat språk går det före, som för länkar. Texten är samma som vid delning.
- Delar man en länk är texten i förhandsvisningen på adressens språk, och på engelska om språk saknas. Texten är densamma för alla sidor och finns under `share` i språkfilerna. Bilden är också på adressens språk, `public/og/<språk>.png`, och görs av `tools/og-image.html`. Ett nytt språk behöver en egen bild.
- Rummets länk och QR-kod har språket som den som delar använder.

**Nytt språk:** se [lang.md](lang.md#lägga-till-ett-språk).

**Ny vy:** lägg till den i `public/site.js`, som både webbläsaren och servern läser. Den behöver också visas i `show` i `public/app.js`. `pnpm test` säger till om en vy kan förväxlas med ett språk eller en rumskod.

## Profil och konto

- Alla har en profil med namn, figur och färg. Första gången slumpas figuren. Utan konto sparas profilen i webbläsaren.
- Ett konto har:
  - **användarnamn:** 3–16 tecken, a–z och siffror. Används bara för att logga in och visas aldrig för andra.
  - **namn som andra ser:** högst 14 tecken. Bokstäver (även å, é och ñ), siffror, mellanslag och `! ? & ( ) - .` går att använda, och minst två av tecknen ska vara bokstäver. Spelets eget tangentbord har bara bokstäver, siffror och mellanslag. Andra tecken, som emojier, försvinner direkt när man skriver, och servern tar också bort dem. Samma regel gäller utan konto och i rummen, se `nameChars` i `public/site.js`. Namnet får inte vara samma som användarnamnet.
  - **pinkod:** 4 siffror. De enklaste går inte att välja: fyra lika (0000), följder uppåt och nedåt (1234, 9876, 7890), upprepade par (1212), två dubbletter (1122) och några andra vanliga, som 2580 och 1984. Listan står i `isWeak` i `src/account-store.ts`. Den som redan har en sådan kod kan fortfarande logga in. Den skrivs i fyra rutor, och markören hoppar vidare till nästa. Siffran syns i knappt en sekund och blir sedan en stjärna.
  - figur, färg och statistik.
- Ändrar man namn eller figur i ett rum ändras det också på kontot.
- Fem fel pinkoder i rad låser inloggningen i en kvart. Fortsätter det blir det dubbelt så länge varje gång, högst ett dygn. Rätt kod nollställer räkningen. När tre försök eller färre är kvar står antalet efter felet. Den som redan är inloggad märker inget.
- Utan konto visar en ruta i profilen på mobil varför man kan skaffa ett. Den ligger ovanför knapparna, försvinner efter 6 sekunder och kommer tillbaka nästa gång lådan öppnas. Stänger man den med krysset visas den inte igen i den webbläsaren, förrän någon loggar ut.
- Har man ändrat namn, figur eller färg och lämnar profilen på annat sätt än med Spara, kommer en fråga med tre val: lämna och spara, lämna utan att spara eller fortsätta redigera. Går det inte att spara, till exempel för att namnet saknas, är man kvar och ser felet. Det gäller spola tillbaka, ett tryck utanför lådan, Esc, webbläsarens knappar och Logga in. Skapa konto frågar inte, för dit följer ändringarna med. Namnsidan i Disco frågar på samma sätt. Laddar man om eller stänger fliken kommer ingen fråga.
- Längst till vänster i profilens sidfot finns spola tillbaka, som går till startsidan. Är man inloggad går den till menyn, också i Ändra konto. Spara och Stäng går till startsidan. Utan konto ligger Konto-knappen på mobil längst till höger, med Spara mitt emellan. På liggande mobil ligger den överst i fältet till höger, som på andra sidor.
- När man är inloggad står användarnamnet, med en ikon framför, till höger i profilens rubrik. Det tar högst 40 % av bredden. Får det inte plats glider det fram och tillbaka.
- På dator och surfplatta ligger Skapa konto och Logga in direkt i profilen när man inte har konto, under färgerna, med texten om varför man kan skaffa ett. Mellanrummet till färgerna är 64 px, och krymper till 22 i låga fönster.
- På mobil finns utan konto en kontoknapp längst till höger i profilens sidfot. Den öppnar en egen låda med Skapa konto och Logga in, och samma text om varför man kan skaffa ett konto. På liggande mobil är den en egen vy, med Tillbaka överst i fältet till höger. Den har ingen egen adress.
- Logga in och Skapa konto har samma sidfot, som ligger kvar längst ner: en pil för Tillbaka till vänster, och knappen som går vidare.
- När man har skapat ett konto eller loggat in kommer man till startsidan, utom [i Disco](#konto-på-namnsidan-i-disco). En inforuta under profilknappen säger att man är inloggad, som när man loggar ut.
- På mobil står P, I och N i pinkodens tre första rutor, i både Logga in och Skapa konto, tills man skriver. På dator står etiketten ovanför. Beskrivningen i Skapa konto står ovanför rutorna, och på liggande mobil under dem med mindre text.
- I Skapa konto är autofyll avstängt i alla fält. I Logga in får webbläsaren och lösenordshanterare fylla i.
- Man är inloggad i ett år. Logga ut finns i menyn som profilknappen öppnar. Går det inte att logga ut, till exempel utan nät, står felet i menyn. När man loggar ut nollställs profilen i webbläsaren, så att nästa person kan börja om. En inforuta under profilknappen säger att man är utloggad och försvinner efter 4 sekunder.
- På mobil är Skapa konto tre steg: användarnamn, publikt namn och pinkod. Rubriken visar vilket steg man är på, till exempel 1/3. I liggande läge står rubriken och steget i en ljusblå flik längst upp till vänster. Tillbaka, både pilen och webbläsarens knapp, går ett steg i taget, och det man har skrivit är kvar. Är användarnamnet upptaget märks det först när man skapar kontot, och då kommer man tillbaka till det steget. Laddar man om sidan börjar man om. På dator syns alla fält samtidigt.
- På pekskärm, och i fönster smalare än 600 px, skriver man med spelets eget tangentbord, på samma sätt som rumskoden. I Gå med, Skapa konto, Logga in, Byt pinkod och Radera konto syns tangentbordet alltid, även på dator. Ett vanligt tangentbord fungerar också. I profilen och på namnsidan i Disco fälls det ut när man trycker i namnfältet, och ihop när man stänger det. Är det delat glider halvorna i stället in från var sin sida, medan fältet blir smalare och det under glider till sin nya plats. Koden finns i `public/fields.js`.
- På mobil är Logga in två steg på samma sätt: användarnamn och pinkod.
- I pinkodens steg på liggande mobil, i både Skapa konto och Logga in, ligger sifferknapparna till vänster och rutorna till höger.
- I profilen, namnsidan i Disco, Skapa konto, Logga in och Gå med på liggande mobil är tangentbordet delat, med en halva på var sida om namnfältet och mellanslag under det. I Gå med står rutorna för rumskoden under varandra mellan halvorna. Den gula tangenten som stänger tangentbordet ligger längst ner till höger. I stående läge ligger den till höger om mellanslag. Bara profilen och namnfältet i rummen har en sådan tangent.
- På liggande mobil har inställningarna, försprånget och lobbyn samma fält till höger som profilen, i stället för topp och sidfot. Huset ligger överst och resten av knapparna längst ner. I lobbyn ligger rumskoden ovanför infon om inställningarna. I inställningarna och försprånget finns inte koden.
- På stående mobil är profilen, Ändra konto, Skapa konto och Logga in en egen sida, lika hög som skärmen, med samma sidfot som förut.
- På liggande mobil är profilen, Skapa konto, Logga in och Gå med en egen sida i stället för en låda, med ett fält till höger i stället för topp och sidfot: spola tillbaka överst, som går till startsidan, eller till menyn när man är inloggad (i Skapa konto och Logga in ett steg tillbaka), och knapparna längst ner. Det är samma `dialog` i koden, och bara `public/style.css` skiljer dem åt.
- I profilen och där man skriver sitt namn i Disco står man direkt i namnfältet, med tangentbordet öppet, om man saknar namn. Har man redan ett namn får fältet inget fokus, varken på dator eller mobil. Tangentbordet öppnas först när man trycker i fältet, så att figurerna syns. Frågan står ovanför fältet på alla skärmar.
- **Ändra konto** har två val, Byt pinkod och Radera konto. Båda kräver pinkoden man har, och fel kod räknas mot samma låsning som vid inloggning.
  - **Byt pinkod** har två fält: den nuvarande koden och den nya. På dator syns de samtidigt. På mobil är de två steg, som i Skapa konto. Är den nuvarande fel märks det först i sista steget, och då kommer man tillbaka till det första. Båda fälten töms, så att man skriver om båda koderna. Den nya koden får inte vara samma som den nuvarande. Det räknas inte som ett försök. Alla andra enheter loggas ut. Efteråt kommer man till startsidan, och en inforuta säger att koden är bytt.
  - **Radera konto** frågar en gång till innan det sker. Konto, statistik och inloggningar försvinner direkt och användarnamnet blir ledigt. Webbläsaren nollställs som när man loggar ut.
- **Glömd pinkod:** man kan inte återställa den själv. En admin kan ge kontot en ny, se [admin.md](admin.md).

### Konto på namnsidan i Disco

- Utan konto kan man skapa ett eller logga in också där man skriver sitt namn i Disco, med samma knappar som i profilen: direkt på sidan på dator och surfplatta, och bakom kontoknappen på mobil. På bred dator ligger de under namnet.
- Efteråt kommer man till lobbyn, med kontots namn och figur. Det gäller den som går med i ett rum, den som byter namn i lobbyn och den som skapar ett rum. Den som skapar hoppar alltså över inställningarna: rummet får dem man valde förra gången, och de går att ändra från lobbyn.
- Logga in frågar om osparade ändringar. Till Skapa konto följer det man har valt med.
- Formuläret ligger ovanpå rummet och har ingen egen adress. Tillbaka går ett steg i taget, och till sist till namnsidan. Laddar man om sidan stängs det.
- Börjar matchen medan man håller på stängs det, så att man inte missar rundan.
- I demon finns knapparna inte.

### Delade länkar och värvning

- Alla länkar och QR-koder man delar, till rummet och till hela spelet, slutar med en kod: `/sv/K7PX?s=3fa9c1`. Koden är slumpad, en per konto, och säger inget om kontot. Den som delar utloggad har `?s=-`.
- När någon öppnar länken räknas det för den som delade, om det var till ett rum eller spelet och om besökaren var inloggad. Ens egna öppningar räknas inte. Inget sparas om besökaren.
- Skapar besökaren ett konto under samma besök sparas vem som värvade. Laddar man om sidan, byter språk eller kommer tillbaka en annan dag räknas det inte.
- Koden försvinner ur adressen när sidan har laddats, så en omladdning räknas inte igen.
- Det syns bara på [adminsidan](admin.md). Spelarna får inte veta något.

### Statistik

- Spelade, vunna och i rad, för **Disco**, **Dagens ord** och **Slumpa**. Solo räknas per språk. I profilen syns bara det man har spelat.
- Solo-statistiken man redan har i webbläsaren följer med när man **skapar** ett konto. Loggar man in på ett konto som redan finns gäller kontots statistik.
- En discomatch räknas när sista rundan är slut, för den som var med i den. Oavgjort är ingen vinst, och en match utan motståndare räknas inte. [Bottar](#bottar) räknas inte som motståndare, och är flera människor med är det bäst av dem som vinner. Utan konto sparas ingen discostatistik.
- Samma dagens ord räknas bara en gång per konto.

## Slumpa

- Spela hur många ord man vill, med samma regler som dagens ord.
- Inget ord upprepas för samma spelare och språk förrän alla lösningsord har varit med.
- Orden kommer ur samma lista som dagens ord, så ett slumpat ord kan också dyka upp som dagens.
- Har egen statistik, skild från dagens ord.
- **Hjälp:** ett frågetecken mitt i raden längst ner (på mobil i [menyn](design.md#skärmar), som Börja ny) öppnar en låda där man kan be om en gul bokstav, högst tre per ord. Man tackar ja med en rund knapp med en bock, mitt i lådans sidfot, och stänger med krysset till vänster. Man får en bokstav som finns i ordet och som man inte redan har hittat. Den blir gul på tangentbordet, som i [Försprång](#försprång), och är kvar om man laddar om sidan. Ordet räknas som vanligt i statistiken. Dagens ord har ingen hjälp, eftersom det är lika för alla.
- Laddar man om sidan när ordet är klart ser man resultatet igen. Ett nytt ord börjar med spegelpilen mitt i raden (på liggande mobil mitt på högerkanten), eller när man öppnar Slumpa från startsidan.
- **Börja ny:** en knapp med en snurrad pil byter till ett nytt ord mitt i spelet. Lådan Börja ny frågar först, för man kan inte komma tillbaka till ordet. Den har samma bock och kryss som Hjälp. Ordet räknas inte i statistiken och bryter inte raden. Knappen syns först när man har gissat en gång, och är borta när ordet är klart. I menyn på mobil är den blek i stället.

## Dagens ord

- Alla får samma ord samma dag. Varje språk har sitt eget ord, och man kan spela alla.
- Startsidan visar hur det har gått i dag på det valda språket. Har man klarat ordet står en bock till höger på knappen. Tog gissningarna slut står en ledsen gubbe där i stället. På mobil står bocken och gubben direkt efter beskrivningen, i textens storlek.
- 5 bokstäver och 6 gissningar.
- Nytt ord vid midnatt, spelarens lokala tid. Servern godtar bara datum som är "i dag" någonstans på jorden.
- Fyrkant = rätt plats, cirkel = finns i ordet. Formen gör att det går att spela även om man har svårt att skilja färgerna åt.
- Utan konto sparas spelet i webbläsaren, per språk.
- **Med konto** sparas det efter varje gissning och följer med till andra enheter. Man kan börja på en och fortsätta på en annan, och ett ord som är klart går inte att spela igen. Har man gissat på en annan enhet medan spelet var öppet får man veta det vid nästa gissning, och brädet uppdateras.
- Skapar man ett konto följer dagens spel med. Loggar man in på ett konto som redan finns gäller kontots spel, och det man spelat utan konto ligger kvar i webbläsaren tills man loggar ut.
- Resultatet tar tangentbordets plats, med samma höjd och bakgrund, på dator och stående mobil. Det har inga egna knappar. Huset ligger i raden längst ner. ”Nästa ord om” står överst på skärmen, ovanför brädet, med en digital klocka på raden under. På bred dator ligger hela klockan i stället till höger i resultatet. På liggande mobil ligger den till höger, under statistiken. Slumpa har samma resultat, men ingen klocka.
- Klarade man inte ordet visas det mitt på brädet, som tonas ner bakom, i gröna rutor efter ”Ordet var”, som på resultatet i Disco. Har man klarat det står det redan på brädet, och visas bara om det stavas med accenter, till exempel "élève". Detsamma gäller Slumpa.

## Multiplayer

1. En spelare skapar ett rum och blir **admin**. Har man inget namn får man skriva det först. Rummet skapas när admin går från inställningarna till lobbyn första gången, så att det inte blir ett rum av varje försök.
2. Admin delar länken, QR-koden eller rumskoden på fyra tecken. Kompisarna skriver ett namn och är inne. Konto behövs inte. Högst 10 spelare, eller 50 när värden tittar.
3. Alla samlas i **lobbyn** och ser vilka som är med.
4. Admin startar, och alla spelar samtidigt mot samma ord.
5. Alla ser varandras bräden live, men bara färgerna. På mobil syns bara de motståndare som kommit längst, med den bästa först: tre i stående läge och fyra i liggande.

### Inställningar och lobby

- Admin börjar på sidan **Inställningar** och går sedan vidare till **lobbyn**. Kompisarna kommer direkt till lobbyn.
- Rumskoden finns i lobbyn, och i inställningarna när rummet är skapat, utom på liggande mobil. Ett tryck på den öppnar en dialog med QR-kod, rumskoden och en knapp som kopierar länken. På surfplatta och i smala fönster på dator finns också en dela-knapp bredvid koden. På bred dator finns ingen av dem: där ligger samma innehåll framme i lobbyn. På knappen står det i 5 sekunder att länken är kopierad. Om på startsidan delar hela spelet med samma dialog.
- I lobbyn ser alla vilka som är med och vilka inställningar som gäller. Får ett namn inte plats på sin rad glider det fram och tillbaka, och likadant under motståndarnas bräden medan man spelar, i poänglistan på resultatet och på prispallen. I rubriken, som ”Anna vann!”, delas namnet aldrig: det hamnar på en egen rad om det behövs, krymper till minst 60 % av storleken, och först därefter glider det. Är spelarna många scrollar bara listan, inte hela sidan. På stående mobil syns alltid minst två hela rader för admin, och tre för de andra, innan listan tonas ut. Är listan högst tre rader visas den alltid hel, också raden ”Minst en spelare till”. Inställningarna under listan scrollar för sig när de inte får plats, så sidan står still. Admin kan gå tillbaka och ändra dem.
- Admin kan starta när minst en kompis eller en [bot](#bottar) är inne.
- Knapparna i Inställningar, Försprång, lobbyn och på resultatet ligger alltid kvar längst ner på skärmen. Sidfoten får en skugga uppåt i bakgrundens färg när det finns mer att scrolla fram under den. Det gäller alla sidfötter, även i lådorna.
- Tillbaka, både pilen och webbläsarens knapp, går ett steg i taget: Byt namn → Lobby → Inställningar → startsidan. Har man varit i Försprång är den ett eget steg. Under en match finns inga steg: admin får frågan om att avbryta spelet, och andra om att lämna rummet. Där man skriver sitt namn ligger knappen i sidfoten: ett hus när man är på väg in i rummet, och en pil när man byter namn i lobbyn. Sidan ska se ut och fungera som profilen, även på liggande mobil. Se [Instruktioner](../INSTRUCTIONS.md#profilen-och-namnsidan-i-disco).
- **Att avbryta:** under en runda finns ingen knapp för den som spelar, men webbläsarens bakåtknapp frågar om man vill avbryta, eller lämna om man inte är admin. Mellan rundorna, och när värden tittar, ligger soffan längst till vänster i sidfoten. Knappen och lådan som frågar heter Till lobbyn. Lådan har samma bock och kryss som Hjälp i Slumpa. Svarar man ja går alla tillbaka till lobbyn, och får veta vem som avbröt. Rummet är kvar, men matchens poäng försvinner. Andra spelare kan inte avbryta för alla. Den som kom in mitt i en runda har också soffan, men går till lobbyn ensam.
- **Att lämna:** innan man lämnar rummet kommer en fråga.
  - En spelare väljer mellan att gå ur och att stanna kvar.
  - Admin kan bara stänga rummet för alla, eller stanna kvar.
  - **Förslag:** admin kan lämna rummet och låta en annan spelare bli admin. Det fanns som knappen ”Lämna och låt Anna ta över” i lådan Stäng rummet, men är borttaget så att lådan bara har ett val. Servern klarar det fortfarande: skickar admin `leave` i stället för `close` blir den som varit med längst admin (`src/room-state.ts`). Det som saknas är knappen och dess text på alla språk. Tappar admin anslutningen tar någon annan över av sig själv, som förut.
  - Stängs rummet får alla veta vem som stängde, och rummet raderas.
  - Den som bara stänger fliken eller tappar nätet behåller sin plats och kan komma tillbaka.

- Bara admin kan ändra inställningarna, men **alla ser ändringarna direkt**.
- Servern skickar lobbyns hela läge vid varje ändring. Då visar alla skärmar samma sak, även för den som kommer in sent.
- Inställningar: språk, antal rundor (1, 3 eller 5), tid per runda (2, 3 eller 5 minuter) och vad som avgör (snabbast eller minst gissningar). De går bara att ändra i lobbyn. Spelspråket väljs i en låda, eftersom språken är för många för en rad.
- Det man väljer sparas i webbläsaren, och nästa rum man skapar börjar med samma inställningar. Spelspråk som man aldrig har valt följer startsidans språk.
- Tappar admin anslutningen sker det efter 30 sekunder.
- Den som tappar anslutningen eller laddar om sidan kommer tillbaka till samma bräde.
- Ett rum raderas när ingen har använt det på ett dygn.
- **Förslag:** en "Redo"-knapp för varje spelare. Nu startar admin när alla syns i listan.

### Värden tittar

För konferenser och klassrum: värden startar spelet från scenen och låter gästerna spela.

- Admin väljer **Värden: Spelar** eller **Tittar** i inställningarna.
- En värd som tittar ser de 10 bräden som ligger bäst till, bara färgerna. Är spelarna fler står det till exempel "+40 till" under. När de 10 första har klarat ordet visas nästa 10, med till exempel "11–20 av 40" under, och så vidare. Den som har slut på gissningar hamnar sist. Den som kommit längst visas först, och den som klarat ordet får grön bakgrund. Vyn anpassar sig efter skärmen.
- Värden syns varken i spelarlistan i lobbyn eller i resultatlistan.
- Det behövs minst två spelare utöver värden för att starta. Bottar räknas, men minst en måste vara en människa. Det gäller också när nästa runda ska börja.
- Upp till 50 får spela, mot annars 10. Värden räknas inte in. Då ser spelarna bara sitt eget bräde under rundan.
- Är fler än 10 i rummet, värden inräknad, går det inte att byta till att värden spelar. Annars skulle man komma runt gränsen på 10.
- Tappar värden anslutningen dröjer det 3 minuter innan någon annan tar över. Den som tar över spelar vidare. Är de då fler än 10 får alla vara kvar, men ingen ny kommer in och alla ser bara sitt eget bräde.

### Bottar

Så att man kan spela Disco även när ingen kompis är med.

- Admin lägger till bottar i lobbyn, med den streckade knappen under listan, och tar bort dem med krysset på deras rad. I listan har de en ljusblå ram och kommer efter admin och en själv, före de andra spelarna. Högst **3** i ett rum.
- De heter Bip, Bop och Boogie och har en egen robotfigur, som ingen annan kan välja. I lobbyn står det också "bot" längst till höger på raden, före admins kryss.
- **Bottar** i inställningarna är Lätta, Medel (förvalt) eller Svåra, lika för alla. Det styr hur ofta de slarvar och hur snabbt de gissar. I en simulering klarar lätta ungefär 6 ord av 10, medel 9 av 10 och svåra nästan alla. Nivåerna står i `src/bots.ts`.
- De räknas in i gränsen på 10 spelare, men en människa går före: är rummet fullt försvinner den bot som kom sist när en kompis går med.
- Med valfritt språk spelar de på samma språk som den första människan.
- När alla människor är klara gör bottarna resten av sina gissningar på 5 sekunder. Poängen räknas på tiden de skulle ha gissat, så ingen tjänar på det.
- En bot blir aldrig admin och kan inte få försprång.
- I demon finns de inte, för där är alla andra redan låtsasspelare.

### Figur och färg

- Där man skriver sitt namn väljer man också figur: skelett, spöke, enhörning, hund, pingvin, bil, gurka eller dinosaurie. Bakgrunden har åtta färger: rosa, orange, gul, limegrön, grön, blå, lila och vit. Figurerna och färgerna ligger fyra per rad på stående mobil och åtta per rad på liggande mobil och dator.
- Den som är inloggad kan också välja viking, utomjording, hjärta, den svenska hastighetsskylten med 110, Bigfoot, panda, ninja eller en person med stora glasögon. De syns i väljaren både i profilen och i lobbyn, och alla i rummet ser dem. Servern godtar dem bara med konto. Loggas man ut slumpas en av de vanliga figurerna.
- Man kan ändra sig i lobbyn genom att trycka på sin egen rad, som har en penna längst till höger och en gul ram runt hela raden, även skoknappen, och ljusare bakgrund än de andra. Det är samma namn och figur som i [profilen](#profil-och-konto).
- Figuren syns i lobbyn, vid motståndarnas bräden och i resultatet. Flera kan ha samma.
- Där har inloggade spelare en taggig kant och en svag glöd i sin egen färg, i stället för en slät cirkel. Andra får bara veta att man är inloggad, inte vilket konto man har.
- **Egen bild:** en admin kan sätta en bild på ett konto, se [admin.md](admin.md). Den ligger då på en egen rad under figurerna i profilen och på namnsidan, med lika mycket luft emellan som till färgerna, bara för den spelaren, som kan byta till en vanlig figur och tillbaka. Spelarna kan inte ladda upp bilder själva. Går bilden inte att hämta visas spöket.
- En ny figur läggs till i `public/avatars.js`, i `src/room-state.ts` och i språkfilerna. Är den bara för inloggade ska den också stå i `ACCOUNT_AVATARS` i båda filerna, i stället för i `AVATARS` på servern.

### Matchen

- 3 rundor om admin inte väljer något annat.
- Nedräkning 3-2-1, sedan börjar tiden för alla samtidigt.
- Klockan blir gul när 20 sekunder är kvar. De sista 10 blir den rosa och ringer: den skakar till varje sekund och ringar sprids runt den. Den som redan är klar får ingen sådan varning, men en värd som tittar ser den.
- På dator och stående mobil tonas motståndarnas bräden och klockan längst ner bort när 15 sekunder är kvar, och en stor klocka tonas in på motståndarnas plats. Det gäller även den som är klar. Utan motståndare ligger klockan kvar längst ner. Liggande mobil och en värd som tittar har klockan på samma plats hela rundan.
- **Poäng**, där admin väljer vad som avgör. Den som inte klarar ordet får tröstpoäng för sin bästa gissning i rundan: 5 per grön och 1 per gul. Med fem bokstäver blir det högst 20, och ett klarat ord ger alltid minst 100. Bara grått, eller ingen gissning, ger 0.
  - **Snabbast** (förvalt): bara tiden räknas, från 600 när rundan börjar ner till 100 när den är slut.
  - **Minst gissningar:** 600 för rätt på första gissningen, 500 på andra och så vidare ner till 100 på sjätte. Tiden ger högst 99 till, så den skiljer bara dem som behövde lika många.
- Rundan är slut när alla är klara eller tiden är ute. Den som varit borta i 30 sekunder väntar vi inte på.
- Ordet och poängen visas först när rundan är slut. Min egen rad har en ljus ram. Får inte alla plats är det bara listan som scrollar, och min rad visas i mitten av den (på liggande mobil scrollar hela sidan). Resultatlistan börjar som efter förra rundan, räknar upp poängen och låter spelarna glida till sina nya platser. Admin startar nästa.
- Efter sista rundan visas en prispall med de tre bästa, som en egen vy på alla skärmar, en halv sekund efter att poängen räknats klart, ungefär 3,7 sekunder efter att resultatet visas. Räknas inget upp, som med minskad rörelse, dröjer den två sekunder. Den som har 0 poäng kommer inte upp på pallen, utom trean om hen är ensam på tredje plats. Delar flera på tredje platsen är den tom, oavsett poäng. Går admin till lobbyn följer de andra med direkt, även om de har prispallen öppen. Den som inte har hunnit se vem som vann får se det först, och följer med 1,5 sekunder senare. Laddar man om sidan innan man har sett den visas den då. Trycker man någonstans på skärmen kommer mer konfetti. Knappen stänger den, så att man ser resultatlistan igen. Knappen kommer när ettan står på pallen. Trycker man på rubriken om vem som vann visas prispallen igen.
- När matchen är slut har admin bara Till lobbyn, och alla andra följer med. Webbläsarens bakåtknapp gör samma sak. Ingen har någon knapp som lämnar rummet på resultatet. Det gör man från lobbyn.  
  **Alla kan gå till lobbyn efter matchen**, med Till lobbyn, utan att vänta på admin. Den som inte är admin går dit själv, och de andra är kvar på resultatet. Tillbaka i lobbyn lämnar rummet, efter en fråga, som annars. Spelspråket går inte att byta förrän admin också är i lobbyn. Det sköts bara i webbläsaren, så laddar man om sidan ser man resultatet igen. Lämnar admin rummet och man själv tar över följer alla med till lobbyn.
  Mellan rundorna har bara admin knappar. De andra lämnar rummet med webbläsarens bakåtknapp. Till lobbyn visas först när prispallen har öppnats, så att den är på plats när man stänger den. Visas ingen prispall kommer den efter lika lång tid.
- **Den som kommer in mitt i en runda** får titta på de andra till rundan är slut, i samma vy som [en värd som tittar](#värden-tittar): de 10 bästa bräden, bara färgerna, och klockan. Där står att hen är med från nästa runda, eller i nästa spel om det är den sista. Soffan går till lobbyn, och webbläsarens bakåtknapp gör samma sak. Det gäller bara den egna skärmen: matchen fortsätter för de andra, och rummet lämnar man från lobbyn. Där står samma text om när hen är med, och när nästa runda börjar kommer hen in i den av sig själv. Tar hen över som admin visas matchen igen, och då avbryter soffan den för alla. Hen ser resultatet men står inte med i det förrän hen har spelat en runda. Hen räknas som en vanlig spelare, även mot gränsen på 10 eller 50.
- Den som kommer in mellan två rundor ser resultatlistan.
- Inget ord upprepas i samma rum.

## Demo

På `/demo` provar man Disco själv, med låtsasspelare. Inget på startsidan leder dit än.

- Man hamnar direkt i lobbyn som admin, med slumpat namn och slumpad figur. Allt går att ändra, även inställningar och försprång.
- Slumpade spelare kommer in en i taget: 9 när man spelar själv, så att man blir 10, och 20 när värden tittar, och då fyra gånger så snabbt. Byter värden tillbaka till att spela när fler än 10 är med går de som kom sist. Man kan starta så fort en har kommit, eller två när värden tittar. De gissar själva, i olika takt och olika bra.
- Under rundan finns en knapp med ett öga som säger vad ordet är. När man är klar och väntar på de andra byts den mot en spolknapp. Den finns hela rundan när värden tittar, i stället för ögat. Den gör att 5 sekunder är kvar. De andra hinner ändå göra sina gissningar, och minst hälften av dem klarar ordet. Klockan ringer de sista 10 sekunderna även för den som är klar, till skillnad från i ett riktigt rum.
- Rumskoden är DEMO, och den går inte att trycka på eftersom ingen kan gå med.
- Lämnar man rummet är frågan ”Avsluta demo?”, och sedan kommer man till startsidan.
- Allt sparas i webbläsarens `sessionStorage`, skilt från det riktiga: namn, figur, inställningar och själva rummet. Laddar man om är man kvar. Stänger man fliken är allt borta. Konto och statistik rörs aldrig, och den som är inloggad är utan konto i demon.

Hur den är byggd står i [decisions.md](decisions.md#demon-har-inget-rum-på-servern).

## Språk

Språken, språkvalet i rummet, tangentborden och ordlistorna står i [lang.md](lang.md).

## 3–5 bokstäver

- Admin väljer 3, 4 eller 5 bokstäver, och alla i rummet får samma längd.
- Varje längd har egna ordlistor per språk.
- Kortare är inte alltid lättare. Engelskans `_AT` har många möjliga svar. **Förslag:** fler gissningar vid 3 bokstäver.

## Försprång

Gör att till exempel ett yngre barn kan spela på riktigt mot vuxna. I koden heter det `headStart`.

- Admin öppnar vyn **Försprång** med skoknappen i inställningarna. På bred dator ligger det i stället till höger på samma sida som inställningarna, utan knapp. Högst upp slår man på och av det. Valen sparas även när det är av. Då syns de nedtonade och går inte att ändra. Tills man har varit där eller stängt den visar inställningarna en bubbla som pekar på knappen och säger vad försprång är. Det sparas i webbläsaren.
- **Alla som får hjälp får samma hjälp:** 0–3 gula och 0–3 gröna bokstäver, minst 1 och högst 4 tillsammans.
  - **Gula:** bokstäver som finns i ordet. De är gula på tangentbordet från start, utan plats. De är alltid andra bokstäver än de gröna, och en bokstav som finns flera gånger visas en gång. Ord som MAMMA kan därför ge färre.
  - **Gröna:** bokstäver på rätt plats. De syns svagt på raden man fyller i och är gröna på tangentbordet. Man skriver ändå hela ordet själv och kan prova något annat.
- Vilka som får hjälpen väljer admin i lobbyn, med en skoknapp på varje spelares rad. Knapparna syns bara för admin och bara när försprång är på. Valen ligger kvar till nästa match. När det finns en annan spelare visas en bubbla som pekar på den första spelarens knapp, tills admin har stängt den eller tryckt på en skoknapp.
- Servern slumpar nya bokstäver varje runda och skickar dem bara till dem som får hjälp. Alla med samma ord får samma bokstäver.
- Hjälpen ger inget poängavdrag.
- I lobbyn ser alla att försprång är på och hur mycket. De ser också vilka som får hjälp, med en rullskridsko med vinge längst till höger på raden. Admin ser det på skoknapparna. Vilka bokstäver man får ser bara man själv.
- **Förslag:** en spelare kan be admin om hjälp i lobbyn.
- **Förslag:** högst 1 bokstav vid 3-bokstavsord, 2 vid 4 och 3 vid 5.
- **Förslag:** andra sorters hjälp, som extra gissningar, längre tid eller en lista med lätta barnord.

## Tema

Brädet är ett dansgolv som börjar blinka när man löser ordet. Samtidigt glider tangentbordet ner ur skärmen. På dator och stående mobil är det bara tangenterna som sjunker. Bakgrunden står kvar, och resultatet kommer upp på den, eller i Disco texten om att man väntar på de andra.

Bakom brädet snurrar en stor, svag discokula medan man spelar, i alla lägen. Se [Skärmar](design.md#skärmar).

**Förslag:** i multiplayer är admin DJ och vinnaren får discokulan.
