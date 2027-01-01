# Design

Hur spelet ska se ut och kännas, och vad vi har bestämt om det. Allt utseende ligger i `public/style.css`. Vad sidorna innehåller står i [features.md](features.md), och tekniska beslut i [decisions.md](decisions.md).

Uppdatera dokumentet när ett beslut ändras, i samma ändring som koden.

## Färger

Färgerna är variabler överst i `public/style.css`.

| Färg | Variabel | Används till |
|---|---|---|
| Mörklila | `--top` | Toppen och sekundära knappar |
| Lila | `--room` | Sidans bakgrund |
| Ljusare lila | `--floor`, `--foot` | Lådor och rutor, och sidfoten. **Test:** på dator och stående mobil har lådorna startsidans bakgrund, `--room`, utom prispallen. Sidan bakom tonas i `--floor`. |
| Gul | `--amber` | Solo, Gissa, valda alternativ i inställningarna, lådornas rubrikband och tangenten som stänger tangentbordet |
| Ljusblå | `--sky` | Disco, och den viktigaste knappen i rum och lådor |
| Ljusgul | `--ticket` | Biljetten i Gå med på liggande mobil |
| Grön | `--green` | Rätt plats |
| Rosa | `--pink` | Sudda, fel och när tiden håller på att ta slut |
| Gräddvit | `--light` | Text, textfält, rumskoden och det man har valt |

- **Spelet**, i Dagens ord, Slumpa och Disco, går från ljust till mörkt på dator och stående mobil: brädet på `--foot`, tangentbordet på `--room` och raden längst ner på `--top`. De tomma rutorna är mörkare än bakgrunden, och raden man skriver på är mörkast.
- **Valda alternativ** i inställningarna är gula, så att de inte ser ut som textfält.
- **I Gå med** står rubriken och rutorna för rumskoden mitt i lådan på alla skärmar.
- **Rumskodens rutor** i lobbyn och där man delar, och adressen på `/share`, har samma inre ram som ett textfält man står i.
- Gul och ljusblå är loggans färger: ”Wor” är gult och ”disco” är blått. **Test:** på startsidan, men inte i sidfoten, åker nyanser genom det gula längs med snittet i d:et, snett uppåt höger, i en mjuk toning med lika långt mellan färgerna: ljusgult, gult, orange och gult igen. Med minskad rörelse står de still.
- Gult betyder också att bokstaven finns i ordet men på en annan plats.
- **Form säger samma sak som färg:** fyrkant är rätt plats och cirkel är fel plats. Spelet ska gå att spela utan att se skillnad på färgerna.

## Typsnitt

- **Shrikhand** till loggan och korta, stora ord, till exempel rubriken på resultatet.
- **Familjen Grotesk** till allt annat.
- **Undantag:** tiden till nästa dagens ord är en digital klocka med gula siffror (test, innan var de röda), två och två på mörka plattor. På alla skärmar ligger plattorna i en svart ruta som går 2 px utanför dem, med rubriken direkt på sidans bakgrund ovanför. På stående mobil ligger klockan överst på skärmen, på liggande mobil till höger, centrerad under statistiken. Den är ritad i `public/clock.js` och är inget typsnitt.
- **Undantag:** adressen i dialogen där man delar spelet har enhetens eget typsnitt, så att den ser ut som i en webbläsare.

## Vågor

Kanterna på toppar, sidfötter och rubrikband är mjuka vågor. De är spelets kännetecken. Där två ytor möts med en sådan kant används samma vågor, fast lägre på små ytor. **Högerfältet på liggande mobil har en rak kant**, så att bukten runt knappen är det enda som sticker ut.

Ritningarna och måtten ligger samlade överst i `public/style.css`, i variablerna som börjar med `--bars`. Ska mönstret bytas måste alla tre ritningarna bytas: en för vågräta kanter, och två för Om-hörnet och brädets kolumn på liggande mobil.

## Knappar

- **Primär:** fylld, för det man oftast vill göra. Högst en i varje vy. Den är blå i rum och gul i Solo. Undantagen är plattorna i Dagens ord och Slumpa, och knappar som är formade som föremål på [liggande mobil](#liggande-mobil), som får ha föremålets egen färg.
- **Sekundär:** mörk med färgad ram, för alternativen bredvid.
- Har en knapp bara en ikon är den fyrkantig. Texten finns då kvar för skärmläsare, och som ruta (`title`) när man håller musen över knappen. Sätt båda med `setLabel` i `public/i18n.js`. Gömmer `style.css` texten i en `<span>` bara på vissa skärmar får knappen sin ruta av sig själv, om den är `.primary` eller `.pick`.
- **Sudda** är rosa utan inre ram, i alla spelets tangentbord.
- **Tangenterna** är upphöjda, med en mörkare framkant nertill, och sjunker när man trycker. I spelet sjunker de också när man skriver på ett vanligt tangentbord. Skift står kvar nere så länge den är på. Framkanten ryms i tangentens höjd, så att tangentbordet inte blir högre. Det gäller alla spelets tangentbord, men inte andra knappar. Undantaget är knapparna som sticker in från kanten på [liggande mobil](#liggande-mobil), som är ett test.

## Ikoner

Alla ikoner ritas på ett ställe: i listan överst i `<body>` i `public/index.html`. Knapparna pekar på dem med namnet, också från JavaScript:

```html
<svg width="26" height="26" aria-hidden="true"><use href="#i-home"/></svg>
```

- **Återanvänd en ikon ur listan innan du ritar en ny.** Klistra aldrig in samma teckning en gång till.
- En ikon ska betyda samma sak överallt. Passar ingen i listan behövs en ny.
- **Linjeikoner** ritas i 24 × 24 utan färg i teckningen. Färg, linjetjocklek (oftast 2,4) och runda ändar kommer från knappen i `style.css`.
- **Tecknade ikoner** (den vikta biljettremsan, den gula playpilen, disketten, den gräddvita personen med plus, den gräddvita nyckeln, den gräddvita soptunnan och den gräddvita öppningen med pil) har egna färger och mörk kontur. De är gjorda för fyllda knappar. Namnet slutar alltid på `-color`, även när det inte finns någon linjeikon med samma namn.
- **Lobbyn** har en soffa som ikon. I Till lobbyn är den en stor cognacsfärgad chesterfield till vänster i knappen, med pilen sist. I de mörka knapparna under en match är den platt och ljusblå med lila ram och tre streck (`sofa-color`), i samma stil som spola tillbaka. Den går till lobbyn: i sidfoten på resultatet, där bara admin har den, och när man tittar. Admin avbryter då matchen för alla. Under en runda visas den inte för den som spelar. På liggande mobil ligger den alltid överst i högerfältet. Får texten inte plats i Till lobbyn glider den fram och tillbaka, som ett långt användarnamn. 

| Namn | Bild | Betyder |
|---|---|---|
| `home` | Hus | Till startsidan |
| `back` | Bakåtpil | Används inte just nu. Tillbaka är `rewind-color` |
| `chevron-left` | Vinkel åt vänster | Tillbaka, i spelets topp |
| `next` | Framåtpil | Vidare till nästa steg. Står efter texten Nästa på stående mobil |
| `edit` | Penna | Används inte just nu |
| `edit-color` | Penna, platt och ljusblå med lila kontur, i samma stil som `skate-color` | Min egen rad i lobbyn, och Ändra profil i profilknappens meny |
| `key` | Nyckel | Byt pinkod i mörka knappar |
| `key-color` | Samma linjer som `key`, med gräddvitt innehåll | Byt pinkod, i fyllda knappar. Står före texten. På liggande mobil syns bara ikonen, på sista steget |
| `delete` | Soptunna | Radera konto, i mörka knappar |
| `delete-color` | Samma linjer som `delete`, med gräddvitt innehåll | Radera konto, i fyllda knappar. Står före texten. På liggande mobil syns bara ikonen |
| `sofa-color` | Soffa framifrån, platt och ljusblå med lila ram, knappar i ryggen och tre streck | Till lobbyn under en match, i mörka knappar. Admin avbryter matchen för alla, och den som kom in mitt i en runda går dit ensam |
| `settings-color` | Kugghjul, platt och ljusblått med lila ram och tre streck | Rummets inställningar |
| `skate-color` | Rullskridsko med vinge, platt med lila kontur. Ljusblå i Om och på raderna i lobbyn för alla utom admin. På admins knappar i lobbyn är skon rosa, vingen gräddvit och hjulen gula, och den är blek hos den som inte får hjälp. Färgerna sätts med `.skate` i `style.css` | Försprång, och vem som får hjälp |
| `user-stripes-color` | Person, platt och ljusblå med lila ram och tre streck | Konto, längst till höger i profilen |
| `key-stripes-color` | Nyckel, platt och ljusblå med lila ram och streck längs skaftet | Ändra konto, i profilknappens meny |
| `log-out-stripes-color` | Öppen dörr, platt och ljusblå med lila ram och tre streck | Logga ut, i profilknappens meny |
| `skate-stripes-color` | Samma sko utan skosnöre och fjädrar, platt och ljusblå med lila ram och tre rader streck längst ner, som `settings-color` | Försprång, på knappen i inställningarna |
| `ticket-color` | Vikt remsa gula biljetter | Gå med på startsidan och Gå in, till vänster i knappen. |
| `save-color` | Lutande rosa diskett med metallucka och randig etikett | Spara, till vänster i knappen. På liggande mobil är hela knappen en diskett i profilen och på namnsidan |
| `close` | Kryss | Stänger en dialog |
| `close-small` | Fetare kryss | Stänger en bubbla, och tar bort en bot i lobbyn |
| `share` | Pil upp ur en låda | Dela rummet |
| `user` | Person | Användarnamnet i profilen |
| `create` | Discokula med plus | Skapa ett rum i Disco |
| `lobby-color` | Stor cognacsfärgad soffa, med grönrandig tapet i det runda till vänster | Till lobbyn i inställningarna och försprånget, på liggande mobil, där den är hela knappen |
| `club-color` | Rosa klubbskylt med lampor | Logga in på sista steget, på liggande mobil, där den är hela knappen |
| `name-tag-color` | Gul namnlapp med ansikte | Skapa konto på sista steget, på liggande mobil, där den är hela knappen |
| `join` | Biljett | Gå med i ett rum i Disco, på startsidan |
| `join-color` | Samma linjer som `join`, med gul biljett | Används inte medan biljetten på Gå in testas. På liggande mobil är hela knappen en biljett i stället |
| `sign-up` | Person med plus | Skapa konto, i mörka knappar |
| `sign-up-color` | Samma linjer som `sign-up`, med gräddvitt huvud och gräddvit kropp | Skapa konto, i fyllda knappar. Står före texten, på mobil på sista steget. På liggande mobil är hela knappen en namnlapp i stället |
| `log-in` | Pil in i en ram | Logga in, i mörka knappar |
| `log-in-color` | Samma linjer som `log-in`, med gräddvit öppning | Logga in, i fyllda knappar. Står före texten. På liggande mobil är hela knappen en klubbskylt i stället |
| `log-out` | Öppen dörr med fyllt dörrblad | Används inte just nu |
| `daily` | Kalender | Dagens ord |
| `check` | Bock | Dagens ord är klarat, på startsidan |
| `sad` | Ledsen gubbe | Dagens ord är slut utan att man klarade det, på startsidan |
| `random` | Tärning | Slumpat ord |
| `about` | I i en cirkel | Om spelet |
| `players` | Två personer | Flera spelare, i Om |
| `globe` | Jordglob | Språken, i Om, och före adressen när man delar spelet |
| `eye` | Öga | Visar ordet i demon. Ligger där huset annars är under spelet |
| `forward` | Dubbel play | Spolar fram i demon, på ögats plats när man är klar eller när värden tittar. På liggande mobil ligger den då under soffans plats |
| `bot-color` | Robothuvud med antenn, platt och ljusblått med lila kontur, i samma stil som `skate-color` | Spelaren är en bot, i lobbyn |
| `crown` | Krona i guld med ljust band, skuggad högersida och tjocklek. Har egna färger | Rummets admin, på sned på figuren i lobbyn så att den sticker upp lite ovanför raden, och ettan på prispallen |
| `keyboard-close` | Tangentbord med pil ner | Stänger tangentbordet |
| `enter` | Pil åt vänster med en böj, som på Enter | Gissa, på bred dator |
| `rewind-color` | Spola tillbaka, platt och ljusblå med lila ram | Hem eller ett steg tillbaka, på plattorna i Gå med, profilen, Skapa konto, Logga in och de andra kontostegen, på namnsidan, och i inställningarna och försprånget innan rummet är skapat |
| `exit-color` | Öppen dörr med pil ut åt vänster, platt och ljusblå med lila ram och tre streck | Gå ur eller stäng rummet, i inställningarna, försprånget och lobbyn. Innan rummet är skapat är det `rewind-color` |
| `share-color` | Pil upp ur en låda, platt och ljusblå med lila ram och tre streck | Dela spelet, i Om |

### Figurerna och färgerna

- **Färgerna är blanka kulor** med ljuset uppifrån vänster. Varje färg har en ljus sida och en skuggsida i `public/avatars.js`. Skuggan är en mättad granne till färgen, till exempel orange under gul, och inte bara mörkare.
- **Figurerna är byggda som soffan och disketten**, inte tecknade: inga mörka konturer, utan varje del har en mörkare sida under sig och en ljus kant upptill. Runt hela figuren ligger en kant i kulans skuggfärg, så att den syns även på en kula i samma färg. Ögon och munnar är mörka och platta. I koden ritas figurerna platta, och tjocklek, ljus och skugga läggs på av sig själv, även på en ny figur.
- **Figuren man har valt snurrar** i profilen och på namnsidan i Disco: ett varv på 2,5 sekunder, och sedan står den stilla lika länge. Den har en mörk kant, som en tjock utskuren bild. Med minskad rörelse står den still. På alla andra ställen står figurerna still.

Figurerna ligger i `public/avatars.js`, [flaggorna](#flaggor) i `public/flags/` och appens ikon i `public/icons/`. Testpanelen (`src/dev-panel.html`) har en egen ikon, för den är inte med i spelet.

## Flaggor

Varje språk har en flagga i `public/flags/`. Alla ställen visar samma fil.

- **Alla ritas i 4:3**, med `viewBox="0 0 40 30"`, även om landets riktiga flagga är bredare. Då är de lika stora överallt och inget beskärs.
- **Storleken** står bara i `style.css`, i variabeln `--flag`. Skriv inga mått i HTML eller JavaScript.

| Storlek | Mått | Används till |
|---|---|---|
| Liten | 20 × 15 px | Lobbyn, resultatet, statistiken i profilen och före rubriken i Dagens ord och Slumpa (där 22 × 16,5 px på bred dator, lika hög som o:et i loggan) |
| Mellan | 28 × 21 px | Språken i Om |
| Stor | 32 × 24 px | Språklådorna |
| Rund | 38 × 38 px, 52 × 52 på bred dator | Språkknappen på startsidan. Den är en blank kula, med samma ljus och blänk som [färgkulorna](#figurerna-och-färgerna), och ytterst en 3 px bred ring i en av flaggans färger. Profilknappen har en likadan ring, i en mörkare ton av figurens färg. Här beskärs sidorna. Svenska och norska flaggan är flyttade 3,4 px åt höger (4,7 på bred dator), så att korset hamnar närmare mitten men fortfarande till vänster. |

## Skärmar

**Dagens ord, Slumpa och Disco har samma mall** på dator och stående mobil: brädet, ytan med tangentbordet och raden längst ner har samma mått, från samma regler i `style.css` (`body:not(.watching)`). Ändra dem tillsammans. Disco skiljer sig bara genom motståndarna överst, och rundan och klockan i raden längst ner.

**Sidfoten står på ett ställe** i `style.css`: `--strip-color` är färgen, och `--strip-pad`, `--strip-row` och `--strip-edge` är höjden, 64 px på dator. `--strip-side` är luften från knapparna till skärmens kanter, 8 px, i spelet och på stående mobil även på Discos sidor och resultat och i lådorna. De gäller Dagens ord, Slumpa, Disco och resultatet där, Discos sidor och lådorna (Profil, Gå med och Om). Ändras de följer knapparna, rubriken, texten i mitten och brädets storlek med. På dator har lådorna samma höjd och ingen våg, med 48 px höga knappar. På stående mobil är raden 50 px i spelet, på namnsidan, i inställningarna, försprånget, lobbyn, lådorna och på resultatet i Disco, utan våg, och alla knappar där är 42 px höga och börjar 8 px från skärmens kant. Startsidan har ingen sidfot, bara vinylskivan.

På namnsidan, i inställningarna, försprånget och lobbyn i Disco är sidfoten mörk (`--top`) och utan våg, på dator och stående mobil. På dator står rubriken, W / Inställningar, längst ner till höger som i Slumpa. På stående mobil syns ingen rubrik, men den läses upp. Från 960 px står hela loggan i stället för W. I inställningarna, försprånget och lobbyn på 600–959 px står bara rubriken, så att den får plats.

**Test:** på dator, surfplatta och stående mobil har namnsidan, inställningarna, försprånget, lobbyn och resultatet i Disco samma sidfot som Dagens ord och Slumpa: en rad, 64 px hög på dator och 50 på mobil, och en rund knapp mitt i (`.round`). På stående mobil är den 84 px och sticker upp 16 px ur sidfoten. Tillbaka eller ut ligger längst till vänster, och knappen till inställningarna eller försprånget längst till höger på mobil. Formen och bilderna står på ett ställe i `style.css`, för dator, mobil och Tack i Om. Bilden är discokulan i Nästa, biljetten i Gå in och disketten i Spara, med texten på samma gula banderoll som i Slumpa, och en liten pil efter Nästa. Discokulan fyller nästan hela cirkeln och kapas som den av fönstrets nederkant. Skenet när man håller musen på den är ljusblått, eftersom det är rummens färg.

Till lobbyn är rund på samma sätt, men runt kanten sitter 14 glödlampor, som på en teaterspegel, och mitt i cirkeln, bakom banderollen, ligger två pilar framåt i samma böjda plåt som frågetecknet, men utan lampor. En lampa i taget lyser extra, runt och runt, ett varv på 2,5 sekunder, men inte med minskad rörelse. Lamporna lyser starkare när man håller musen på knappen, och skenet är gult som de.

Resultatet i Disco har på dator inget sidhuvud, utan samma sidfot som lobbyn: till vänster soffan för admin mellan rundorna, den runda knappen i mitten för admin (målflaggan till nästa runda, och sedan Till lobbyn) och rundan längst ner till höger. Alla har sidfoten. De som inte är admin har texten om vem de väntar på i mitten, och ingen annan knapp. När matchen är slut har alla Till lobbyn i mitten, på alla skärmar, i stället för texten. På bred dator är sidan lika bred som startsidan, med vinnaren och ordet till vänster och poänglistan till höger, på samma bakgrund. Har spelarna olika språk står varje språks ord på en egen rad med flaggan före, i gröna rutor som vågar.

På stående mobil har resultatet i Disco inte heller något sidhuvud. Rundan, till exempel ”Runda 2 av 3”, är rubrik överst på sidan, tills den byts mot vem som vann. Ordet och poänglistan står mitt i höjden som är kvar, och flyttas uppåt ju fler spelarna är. Sidfoten är samma 50 px höga rad som i lobbyn. Efter matchen har alla bara Till lobbyn, mitt i. Mellan rundorna har admin soffan till vänster och nästa runda mitt i, och de andra väntetexten.

**Den som tittar** har på stående mobil också den runda Till lobbyn mitt i raden, i stället för den lilla soffan, med rundan till vänster och klockan till höger.

”Anna startar när alla är här …” står i sidfoten i lobbyn för alla utom admin, där admin har Starta: mitt i sidfoten på dator och stående mobil. Prickarna efter tänds en i taget, från ingen till tre. På liggande mobil ligger texten under inställningarna.

Starta i lobbyn är rund med målflaggan. Det rutiga tyget fyller nästan hela cirkeln, som discokulan, och vajar. Innan ni är tillräckligt många är flaggan urblekt och står still, och banderollen är grå. Bubblan med förklaringen ligger 14 px ovanför knappen.

Sidhuvudet är ljust (`--foot`) och finns bara när rumskoden ligger där, alltså inte på bred dator. Om har samma sidfot. De små knapparna där (`.tray`) är plattor som i Dagens ord och Slumpa, och tillbaka och hem är samma teckning: spola tillbaka (`rewind-color`). I inställningarna, försprånget och lobbyn är det i stället en öppen dörr (`exit-color`), eftersom man går ur rummet där. Rummet skapas första gången man går till lobbyn, och till dess är det spola tillbaka även där. Tillbaka är en platta också på liggande mobil.

På stående mobil är lådorna lika breda som skärmen. Rubrik, texter och fält börjar 18 px från kanten, som innehållet på namnsidan i Disco och i lobbyn. Knapparna i sidfoten börjar 8 px från kanten. Tangentborden går närmare, 8 px från kanten.

På dator och stående mobil ligger spelets tangentbord i en sidfot med vågor. Under det, längst ner, ligger spelets topp med knappen, rubriken och klockan. Den har en rak kant, utan våg, och ligger kvar där när tangentbordet är borta. I Disco finns ingen knapp ut ur rummet under rundan, och när man är klar tar väntetexten tangentbordets plats, med samma höjd och färg. Det gäller bara medan man spelar och Solos resultat. En värd som tittar, och den som kom in mitt i en runda, har samma färger och samma rad längst ner: soffan eller spola tillbaka till vänster, rundan i mitten och klockan till höger. Förklaringen av färgerna står ovanför raden, och korten med bräden är mörkare än bakgrunden (`--room`). På liggande mobil är det delat och har ingen sidfot.

**Discokulan bakom brädet** finns i Dagens ord, Slumpa och Disco på alla skärmar, men inte för den som tittar. Den är ljusblå (`--sky`) och mycket genomskinlig, så att den bara anas mot `--foot`. Den lutar 20 grader åt höger och snurrar ett varv på 48 sekunder. Med 7–15 sekunders mellanrum sveper ett ljus över den, uppifrån vänster. Den täcker hela ytan ovanför tangentbordet på alla skärmar: den är 10 % större än ytans diagonal, så att ytterkanten aldrig syns. På liggande mobil är ytan kolumnen med brädet. Kulan laddas sist, när resten av sidan är ritad, och tonas in. Den tonas bort under nedräkningen och ”Ordet var”. Med minskad rörelse står den still, utan ljus. Den vilar när menyn i Slumpa är öppen, och ritas med lägre skärpa än skärmens, så att resten av spelet inte blir segt. Den ritas i `public/board-ball.js`, där styrkan är `FAINT` och `STRONG`.

| Skärm | Villkor i `style.css` |
|---|---|
| Stående mobil | `max-width: 599px` |
| Liggande mobil | `(max-height: 500px) and (orientation: landscape)` |
| Dator och surfplatta | allt annat |
| Bred dator | `(min-width: 960px) and (min-height: 501px)` |

Bred dator är ett tillägg: allt som gäller dator och surfplatta gäller även där, om inget annat står under [Bred dator](#bred-dator). En surfplatta i liggande läge är oftast också så bred.

### Bred dator

- **Startsidan är delad på mitten**, med Disco till vänster på `--room` och Solo till höger på `--foot`, samma ljusare färg som bakgrunden i Dagens ord och Slumpa. **Test:** halvorna möts i en rak lodrät linje. Innan var det en våg, lika hög och lång som toppens. Toppen går över hela bredden.
- Varje grupp står mitt i sin halva. Loggan börjar där Disco börjar, och figuren slutar där Solo slutar.
- Rubrikerna är i Shrikhand. Skapa och Gå med ligger under varandra, i höjd med Dagens ord och Slumpa, så att alla fyra knapparna är lika stora. Alla har namnet till vänster, med en beskrivning under. De växer med fönstrets höjd, från 68 till 96 px, och luften mellan dem från 22 till 36 px.
- **Dagens ord och Slumpa är lika breda som startsidan.** Knappen och rubriken längst ner står i linje med startsidans innehåll, och där står hela loggan, som på startsidan, i stället för W. Brädet är upp till 520 px brett i stället för 330, och tangenterna och resultatet är större. Allt följer fönstrets höjd, så att det får plats utan att scrolla. Ytan med tangentbordet och ytan med resultatet är lika höga, med extra luft uppe och nere. Disco har samma mått, med motståndarna ovanför brädet.
- **Namnsidan, inställningarna och lobbyn i Disco** är lika breda som startsidan och delade på mitten med en rak linje: `--room` till vänster och `--floor` till höger.
  - Inställningarna och försprånget ligger på samma sida, inställningarna till vänster, var för sig mitt på höjden. På andra skärmar är de två steg.
  - **Lägg till bot** ligger under spelarlistan och inte i den, på alla skärmar, så att den syns även när listan scrollar. Den har streckad ljusblå ram och gräddvit text, så att den inte ser inaktiv ut, och en svagt ljusblå bakgrund när man håller musen över eller trycker på den.
  - Lobbyn har spelarna till vänster, och till höger QR-koden, rumskoden, knappen som kopierar länken och en sammanfattning av inställningarna. Båda står mitt på höjden.
  - Namnsidan har namnet till vänster, och figurerna och färgerna till höger, fyra per rad. I smalare fönster, 600–959 px, är allt i en kolumn mitt på höjden. Profilen på startsidan är kvar som låda.
  - I sidfoten ligger de små knapparna till vänster och den viktigaste mitt på sidan.
- **Gissa** är i Dagens ord, Slumpa och Disco en hög knapp 10 px till höger om tangentbordet, lika hög som de tre raderna, med versaler under varandra och en Enter-pil nederst. Den har en form som Enter: nertill går den in till vänster, en knapp tredjedel av vägen till de kortare raderna. På engelska börjar det redan på mittenraden, på de andra språken på den nedersta. Resten av tangentbordet står mitt på sidan.
- **Resultatet i Dagens ord** har rubriken längst till vänster, statistiken i mitten och hela klockan längst till höger, på samma bakgrund. Slumpa har ingen klocka. Där står rubriken mitt i vänstra halvan och statistiken mitt i den högra, som grupperna på startsidan.
- Språket och profilen ligger bredvid varandra i toppen, med flaggan till vänster, och är 52 px i stället för 38.

### Stående mobil

- **Rumskodens sidhuvud** i inställningarna, försprånget och lobbyn ligger kvar överst, och sidfoten längst ner, när innehållet scrollar.
- **Sidan studsar inte** när man drar förbi kanten, så att sidfoten ligger still. Det gäller också liggande mobil och lådorna. Därför går det inte att dra neråt för att ladda om.
- Har spelarna olika språk ligger flaggan i poänglistan på resultatet ovanpå figuren, snett upp till höger (**test**, innan låg den bakom), så att namnen får mer plats.
- På skärmar som är högst 560 px höga står raderna i siffertangentbordet tätare, 4 px i stället för 7.
- Raden längst ner i spelet är 50 px hög, 14 px lägre än på dator, plus listen längst ner på en iPhone.
- I Dagens ord och Slumpa är brädet upp till 370 px brett, och luften som blir över ligger mest ovanför det.
- Tangentbordet har extra luft uppe och nere, 6–18 px efter skärmens höjd. Ytan med resultatet, eller väntetexten i Disco, är lika hög.
- Knapparna i raden under tangentbordet, till exempel tillbaka i Disco, har ram som på andra skärmar.
- **Test:** ”Ordet var” och ordet i gröna rutor ligger mitt på brädet i Dagens ord och Slumpa, på alla skärmar. Texten står på en egen rad ovanför rutorna, som ligger mitt på höjden och i samma kolumner som brädets. En lite genomskinlig yta i bakgrundens färg täcker hela brädet, så att raderna under bara anas.
- I Dagens ord och Slumpa ligger spola tillbaka (till startsidan) längst till vänster och rubriken till höger. I Slumpa på dator ligger Börja ny bredvid spola tillbaka, och frågetecknet mitt i raden. På mobil ligger de tre i stället i en hamburgermeny medan man spelar: spola tillbaka, Börja ny och sist Hjälp, med samma bilder som på dator och text på varje rad. Knappen är en sekundär platta, lite smalare än de andra, med tre tjocka ljusblå streck, som blir gula när menyn är öppen, och menyn är en likadan mörk platta. Den har en ljuslila skugga runt om, och en liten pil i samma färg som pekar mot knappen. Den ligger längst ner till vänster på stående, där den öppnas uppåt, och i övre högra hörnet på liggande, där den öppnas åt vänster. När ordet är klart är menyn borta, och spola tillbaka och spegelpilen ligger framme. Då visar stående mobil bara flaggan i stället för rubriken, så att de får plats.
- **Test:** knapparna i raden längst ner i Dagens ord och Slumpa står på var sin platta, som är lite mörkare än raden. Hela plattan går att klicka på, och när man trycker sjunker den ett par px med bilden. Runt plattan tonar ett mycket svagt ljus ut över raden.
  - **Frågetecknet** är en skylt i böjd plåt med upphöjd kant, skuggor och glödlampor av glas som lyser på plåten. Lamporna tänds i tur och ordning ner mot punkten, och plattan får ett varmt sken när man håller musen på den. Spegelpilens platta får samma sken. I menyn på mobil står skylten still, med alla lampor tända. Det ritas i `public/sign.js`.
  - **Primär** (`.plate`) går från fönstrets nederkant till 6 px ovanför raden, med rundade övre hörn, och ligger mitt i den: i Slumpa ett gult frågetecken medan man spelar och spegelpilen på resultatet. De byter plats när ordet är klart: frågetecknet åker ner under fönstrets kant, och sedan åker spegelpilen upp. Vid nytt ord är det tvärtom. Med minskad rörelse byts de direkt.
  - **Test:** på dator och surfplatta är den primära plattan rund, med skugga runt om. Den sticker upp ur raden, 20 px på bred dator och 8 px annars, och nederdelen kapas av fönstrets kant. Längst ner, mot fönstrets kant, går en gul banderoll, till 20 % genomskinlig (helt tät när man håller musen på knappen) och utan kantlinje, med knappens namn, till exempel Hjälp, i mörk text. Framsidan följer cirkelns rundning på sidorna, och ändarna är vikta bakåt och sticker ut en bit utanför knappen, lite längre ner, med en skugga in mot cirkeln. Bilden står bakom banderollen, mitt i hela cirkeln. När frågetecknet och spegelpilen byter plats åker hela plattan ner och upp. På stående mobil är den som ovan.
  - **Sekundär** (`.plate.minor`) är mindre och ligger fritt mitt på radens höjd, med rundade hörn runt om. På dator är den 62 × 46 px och på stående mobil 56 × 42. Bilderna är platta och ljusblå, med samma lila ram som kalendern på startsidan och tre tunna streck i nedre delen: spola tillbaka till startsidan, och i Slumpa en rund pil för Börja ny, som syns först när man har gissat.
- **Profilknappens meny**, när man är inloggad, har på alla skärmar samma mall som hamburgermenyn i Slumpa: en mörk platta med ljuslila skugga, en liten pil mot knappen, och platta ljusblå bilder med text på varje rad. Den öppnas nedåt. Måtten står på ett ställe, i variablerna som börjar med `--menu` i `style.css`. Rutan är `.dropdown`, och öppnas med `dropdown` i `public/ui.js`.
- **Test:** Skapa på startsidan har den snurrande discokulan till vänster, på alla skärmar. Den är högre än knappen, ligger ovanpå den inre ramen och kapas av knappens ytterkant uppe, nere och till vänster.
- **Skapa och Gå med** har namnet till vänster, intill bilden, med en kort beskrivning under på alla skärmar. På stående mobil och bred dator ligger de på varandra, annars bredvid varandra. Får den inte plats glider den fram och tillbaka.
- **Test:** Om på startsidan är en vinylskiva med ett i på etiketten, utan text. Den är 104 px på dator och 76 px på mobil. Skärmens nederkant kapar den, och på mobil även högerkanten. Den snurrar medan man håller musen eller fingret på den. ”Om” läses upp, och visas som ruta på dator.
- **Test:** Dagens ord på startsidan har ett kalenderblock med dagens datum, och Slumpa en bokstavstärning som lutar 20 grader. De är i gult och orange, nära knappens egen färg, så att de inte sticker ut för mycket.
- **Test:** Gå med på startsidan har en vikt remsa gula biljetter till vänster, på alla skärmar, med perforering i vecken och ett jack till höger. Den kapas av knappens ytterkant som discokulan.
- **Test:** på dator är Nytt ord på resultatet i Slumpa en rund pil klädd med speglar, som discokulan men mest gula, mitt i raden längst ner, utan text och ram. En ljusstrimma går runt i den hela tiden, och hela pilen snurrar medan man håller musen på den. Med minskad rörelse står allt still. Den ritas i `public/arrow.js`. ”Nytt ord” läses upp. På mobil är den än så länge en blå knapp med en gul playpil.
- Raden längst ner i spelet har ingen våg på dator och stående mobil. De två färgerna möts med en rak kant, utan linje och toning. Tangentbordet och resultatet har kvar sin våg i överkanten.
- **Test:** startsidans sidfot har ingen bakgrund och ingen våg, på alla skärmar. Bara vinylskivan med Om är kvar. Den tar ingen plats: innehållet får nå ända ner, även bakom skivan. På dator ligger den till höger om innehållet, men aldrig närmare fönstrets kant än 16 px.
- **Test:** på dator och stående mobil har de här knapparna en bild till vänster. Undantagen är Discos sidor, profilen och Om, där knappen är rund, se [Skärmar](#skärmar). Den breda finns alltså i Gå med. I profilen ligger spola tillbaka längst till vänster, Spara mitt i och Konto längst till höger, och innehållet scrollar inuti lådan som i Om. Om är upp till 720 px bred på dator. Innehållet scrollar inuti lådan, så att Tack kan sticka ner under fönstrets kant. Nästa på namnsidan i Disco har discokulan, som Skapa på startsidan. Gå in, både i Gå med och på namnsidan, har biljetten, som Gå med på startsidan. Spara, i profilen och när man byter namn i lobbyn, har en lutande rosa diskett med tjocklek. Den är rosa, eftersom knappen är blå. Starta, Nästa runda och Sista rundan har den vajande målflaggan, helt rutig och utan stång. Till lobbyn har lampor och två pilar. Tack i Om har en vinylskiva som på startsidan, men gul och med loggans W på en mörkblå etikett. Den snurrar hela tiden, men W:et står still. Dela ligger till höger om den, som en liten platta (`.tray`), också på liggande mobil. Texten står lite till höger om mitten, som där.
- **Bilderna i knapparna har djup:** de lutar eller har en synlig tjocklek, ljus överkant och mörkare sidor. En helt plan bild ser fel ut bredvid de andra.
- Startsidan har loggan till vänster. Till höger ligger profilknappen med språket under, som en rund flagga. Dator har likadant, med lite mer luft.
- Rubriken står inne i det tomma textfältet, så att lådorna blir lägre. Får den eller beskrivningen inte plats glider texten fram och tillbaka, även på liggande mobil. Under fältet i det delade tangentbordet bryts beskrivningen på flera rader i stället.
- I Om syns bara skärmdumpens högra halva, kant i kant med skärmens vänsterkant och högst 30 % av skärmens bredd. På smala skärmar syns lite mindre än halva. Texten står till höger om den. Bara texten scrollar, och bilden och bildtexten ligger kvar, på dator och stående mobil. Texten tonas ut uppe och nere när det finns mer, som listorna i lobbyn, och sidfoten får ingen skugga.

### Liggande mobil

Höjden är det som är ont om, så använd bredden.

- **Högerfält i stället för sidhuvud och sidfot.** Huset (eller Tillbaka) ligger överst och resten av knapparna längst ner, med den viktigaste nederst. Fältet är **ljusare än bakgrunden** (`--rail`, samma lila som `--foot`), så att bukten runt knappen syns. Det är upphöjt som kolumnen med brädet i spelet, med en mörk framkant till vänster (`--rail-front`) och en ljus kant innanför. Kanterna följer bukten. Knapparna med ram har mörk botten (`--top`) och blå ram, som Om på startsidan.
- **Test, i Gå med, profilen, namnsidan i Disco, inställningarna, försprånget och lobbyn:** den viktigaste knappen sticker in från skärmens högerkant, mitt på höjden, och når lite utanför högerfältet. Den är upphöjd och sjunker som tangenterna. Knappen har formen av det den gör, med texten i Shrikhand. **Föremål får ha sin egen färg**, men vanliga knappar är blå. Fungerar det kan fler göras likadant.
  - **Gå in** är en biljett, i version 2: högerfältet buktar ut runt den, och biljettens vänstersida följer bukten. Den är lägre än de andra, 60 px, och har ett jack mitt på skärmkanten, med perforeringen precis till vänster om det. Den är dämpad lila tills alla fyra tecknen är ifyllda. Då blir den ljusgul, som papper, och matas ut från kanten. Den går att trycka på även när den är dämpad, och då står det vad som är fel.
  - **Version 2: bukten.** Högerfältet buktar ut runt knappen och följer föremålets form, 10 px utanför. Den går högst 22 px utanför fältet, med framkanten inräknad, så att den inte når tangenterna. Biljetten, disketten, discokulan och soffan har den. **Bukten ska vara ungefär lika stor överallt**, runt 90–100 px hög, och knapparna 60–73 px. De andra har version 1.
  - **Spara** är samma lutande rosa diskett som i knappen på andra skärmar, 4 % större och med ordet på etiketten. Bukten lutar med, uträknad 10 px utanför diskettens form. Disketten går några px utanför skärmens kant, men på en iPhone, där fältet är bredare, syns hela. Den finns i profilen och när man byter namn i lobbyn. På franska är ordet för långt, så där har etiketten rader i stället.
  - **Nästa** på namnsidan, när man skapar ett rum, är en discokula, med texten på ett band runt den. Den är helt rund, 68 px, och når precis ut till kanten. Den snurrar sakta, ett varv på 16 sekunder, medan bandet och glimten står still. Den ritas i `public/ball.js`. Med minskad rörelse står den still. De flesta rutorna är blå, och några är gula, rosa och gröna.
  - **Till lobbyn**, i inställningarna och försprånget, är en cognacsfärgad chesterfield, lika hög som knappen. Grönrandig tapet fyller det runda till vänster, så att formen följer bukten. Ett gräddvitt band över den nedre halvan, 40 % genomskinligt, har texten Lobby och under den en pil som studsar i sidled. Med minskad rörelse står den still. På franska står det Salon och på spanska Sala, eftersom hela texten är för lång. Den läses upp.
  - **Starta** i lobbyn är en målflagga med texten på ett blått band. Den vajar i vinden: vågen vandrar från stången ut mot den fria kanten. Den ritas i `public/flag.js`. Tyget sitter fast längs en trästång, som börjar under det och går snett upp åt höger, ut utanför skärmen. Vänsterkanten är rundad inåt. Tyget är urblekt och hänger still tills ni är tillräckligt många. Då kommer färgerna tillbaka, flaggan matas ut från kanten och vinden tar i. Med minskad rörelse hänger den still. Flaggan har ingen bukt.
  - **På ställningen** har knappen till nästa runda samma flagga, med Nästa eller Sista på bandet, och Till lobbyn samma soffa. Utseendena är klasserna `.flag-button` och `.sofa-button`, som byts i `public/room.js`.
  - **Plattorna** i Dagens ord och Slumpa är samma knappar som på andra skärmar, fast mindre. Medan man spelar Dagens ord hänger spola tillbaka från överkanten, ovanför högra halvan av tangentbordet. I Slumpa ligger menyn där. På resultatet ligger spola tillbaka överst i högerfältet, och i Slumpa spegelpilen mitt på kanten i en rund bukt, utan platta.
  - **Logga in**, på sista steget, är en klubbskylt med lampor runt kanten och neontext. Den är släckt tills pinkoden är ifylld. Då tänds den och lamporna blinkar. På franska och spanska står det Entrer och Entrar, eftersom hela texten är för lång. Den läses upp.
  - **Skapa konto**, på sista steget, är en gul namnlapp med ett leende ansikte och texten på det gräddvita fältet. Den är urblekt tills pinkoden är ifylld.
  - **Gå in** på namnsidan och **Nästa** i Skapa konto, Logga in och Byt pinkod är en rund knapp med texten på ett band, där breda pilar i två gula toner vandrar åt höger. Med minskad rörelse står de still.
- **En låda med mycket innehåll är en egen vy**, med högerfält. Det gäller också lådor med textfält, eftersom det delade tangentbordet behöver hela bredden. Exempel: profilen, Skapa konto, Logga in, Gå med och Om. Även Konto, som man väljer Skapa konto eller Logga in i, är en egen vy, eftersom den ligger mellan andra sådana. I Om finns huset och dela-knappen i fältet. Skärmdumpen står högst upp till vänster och är kvar när texten till höger scrollar. Den är alltid lika stor och klipps nertill om skärmen är låg. Prispallen är också en egen vy, men utan högerfält: den har bara en knapp, mitt på högerkanten.
- **En låda kan vara kvar som låda** om innehållet går att lägga på bredden så att det får plats, och den inte har några textfält. Exempel: språkväljaren, som har språken i tre kolumner. Knapparna är 52 px höga, och luften mellan raderna växer med skärmen, så att lådan inte blir för låg.
- **Innehållet står mitt på höjden** i profilen, namnsidan i Disco, Skapa konto, Logga in och Gå med. Får det inte plats börjar det uppifrån och scrollar.
- **Textfält har delat tangentbord**, med en halva på var sida om fältet. Behövs flera fält visas de ett i taget, som steg.
- **Knappar och fält är lägre**, 40 px, även ikonknapparna i högerfältet. Den viktigaste knappen där är 48 px, så att den syns mest. Fältet är 60 px brett.
- **Rubrikbanden är lägre**, både i lådor och dialoger.
- **Skapa konto, Logga in, Byt pinkod och Radera konto** har rubriken som en gul flik längst upp till vänster. Den är bara så bred som texten, rund nertill till höger och utan vågor. Steget, som 1/3, står i fliken. Överst i högerfältet ligger Tillbaka, som en likadan platta som i profilen.
- **Skugga uppe och nere** visar att det finns mer att scrolla till åt det hållet, på alla sidor med högerfält.
- **Startsidan är ett undantag:** den har kvar sin topp, och sidfoten är bara vinylskivan med Om, i hörnet. Toppen och innehållet är högst 720 px breda.
- **Spelet är ett undantag:** medan man spelar har det inget högerfält, så att det delade tangentbordet får hela bredden. Brädet är i mitten med en halva på var sida, och kolumnen tar upp till 40 % av bredden, så länge brädet får plats på höjden. Sista raden delas så att Gissa slutar i linje med raderna ovanför. På svenska och norska har den vänstra halvan en tangent mer än den högra, så kolumnen står en halv tangent till höger om skärmens mitt. Kolumnen med brädet har sidfotens färg, med raka sidor utan vågor. Den är upphöjd som högerfältet på andra sidor, med en mörk framkant till vänster och en ljus kant innanför. I Disco står klockan överst i kolumnen, och högst fyra motståndare ovanför tangenterna, två på var sida. I Dagens ord och Slumpa finns inga motståndare, så där står tangentbordet mitt på höjden. I Dagens ord ligger huset i övre högra hörnet. I Slumpa ligger huset, Hjälp och Börja ny i en meny i övre högra hörnet, med ikon och text på varje rad. Den öppnas till vänster om knappen, med en pil mot den. Knapparna i hörnen är 40 px, som de sekundära i högerfältet. När ordet är klart är menyn borta, och resultatet har samma högerfält som andra sidor, med huset överst och play-knappen längst ner. Det gäller också resultatet i Dagens ord, fast utan play-knapp. Pilen för den som inte är admin i Disco ligger i det vänstra. När man är klar står brädet till vänster och resultatet till höger. I Dagens ord och Slumpa går kolumnen med brädet då ända ut till skärmens vänsterkant, och högerkanten är en lodrät våg i stället för en framkant (**test**). I Disco står motståndarna då på rad till höger.
- **Resultatet** har rubriken och ordet till vänster, som står kvar när listan till höger scrollar.
- **En värd som bara tittar**, och den som kom in mitt i en runda, ser brädena på hela ytan till vänster om högerfältet. Förklaringen av färgerna är borta och korten är lägre, så att brädena blir större.
