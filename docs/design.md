# Design

Hur spelet ska se ut och kännas, och vad vi har bestämt om det. Allt utseende ligger i `public/style.css`. Vad sidorna innehåller står i [features.md](features.md), och tekniska beslut i [decisions.md](decisions.md).

Uppdatera dokumentet när ett beslut ändras, i samma ändring som koden.

## Färger

Färgerna är variabler överst i `public/style.css`.

| Färg | Variabel | Används till |
|---|---|---|
| Mörklila | `--top` | Toppen och sekundära knappar |
| Lila | `--room` | Sidans bakgrund |
| Ljusare lila | `--floor`, `--foot` | Lådor och rutor, och sidfoten. Lådorna har startsidans bakgrund, `--room`, på alla skärmar. Sidan bakom tonas i `--floor`. |
| Gul | `--amber` | Solo, Gissa, valda alternativ i inställningarna, och tangenten som stänger tangentbordet |
| Ljusblå | `--sky` | Disco, och den viktigaste knappen i rum och lådor |
| Grön | `--green` | Rätt plats |
| Rosa | `--pink` | Sudda, fel och när tiden håller på att ta slut |
| Gräddvit | `--light` | Text, textfält, rumskoden och det man har valt |

- **Spelet**, i Dagens ord, Slumpa och Disco, går från ljust till mörkt på dator och stående mobil: brädet på `--foot`, tangentbordet på `--room` och raden längst ner på `--top`. De tomma rutorna är mörkare än bakgrunden, och raden man skriver på är mörkast.
- **Valda alternativ** i inställningarna är gula, så att de inte ser ut som textfält.
- **I Gå med** står rutorna för rumskoden mitt i lådan på alla skärmar, med Rumskod ovanför på dator och stående mobil. På liggande mobil finns ingen plats ovanför, så där står ordet i de tomma rutorna. Rubriken läses bara upp. Tangentbordet syns alltid, även på dator.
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

Kanterna på toppar och sidfötter är mjuka vågor. De är spelets kännetecken. Där två ytor möts med en sådan kant används samma vågor, fast lägre på små ytor. **Högerfältet på liggande mobil har en rak kant**, utan våg, som sidfoten på andra skärmar.

Ritningarna och måtten ligger samlade överst i `public/style.css`, i variablerna som börjar med `--bars`. Ska mönstret bytas måste båda ritningarna bytas: en för vågräta kanter, och en för brädets kolumn på liggande mobil.

## Knappar

- **Primär:** för det man oftast vill göra. Högst en i varje vy. Den är en rund, mörk platta med en bild och knappens namn på ett band, eller en bock i plåt i frågorna.
- **Sekundär:** för alternativen bredvid: en mörk platta med tunn ljus kantlinje. I sidfoten har den bara en ljusblå ikon (`.tray`), annars ikon och gräddvit text.
- Har en knapp bara en ikon är den fyrkantig. Texten finns då kvar för skärmläsare, och som ruta (`title`) när man håller musen över knappen. Sätt båda med `setLabel` i `public/i18n.js`. Gömmer `style.css` texten i en `<span>` bara på vissa skärmar får knappen sin ruta av sig själv, om den är `.primary` eller `.pick`.
- **Sudda** är rosa utan inre ram, i alla spelets tangentbord.
- **Stäng** i textfältens tangentbord är gul och lika bred som Sudda. På stående mobil ligger den under Sudda, intill mellanslag, som är lika brett som bokstäverna ovanför. I det delade tangentbordet på liggande mobil ligger den till höger om Sudda.
- **Tangenterna** är upphöjda, med en mörkare framkant nertill, och sjunker när man trycker. I spelet sjunker de också när man skriver på ett vanligt tangentbord. Skift står kvar nere så länge den är på. Framkanten ryms i tangentens höjd, så att tangentbordet inte blir högre. Det gäller alla spelets tangentbord, men inte andra knappar.

Alla knappar och tangentbord finns samlade på [designsidan](#designsidan).

### Skapa en ny primär knapp

Kontrollera först att vyn inte redan har en primär knapp, och välj sort:

| Var | Sort |
|---|---|
| Sidfoten i en vy eller låda | **Rund med band:** något runt bakom, en bild och knappens namn på ett band |
| En låda som ställer en fråga, som Radera konto | **Rund med bock:** bara bocken i plåt, utan band och text |

**Rund med band**

```html
<button type="button" id="thing-done" class="primary round">
  <svg class="reel grooves" width="92" height="92" aria-hidden="true"><use href="#i-reel-color"/></svg>
  <svg class="front" width="71" height="64" aria-hidden="true"><use href="#i-thing-color"/></svg>
  <span data-i18n="thing.done"></span>
</button>
```

1. **Lägg knappen** i `<div class="step-buttons drawer-footer">` i en låda, eller `<div class="step-buttons">` i en vy i `#game`. Formen, skuggan, bandet och skenet kommer då från `.round` på dator, surfplatta och stående mobil.
2. **Välj vad som ligger bakom bilden:** bandspolen (`.reel`) för konto, prispallen och dela, högtalaren (`.speaker`) för Stäng, discokulan (`canvas.ball`, som också ska startas längst ner i `public/ball.js`) för namn och profil, och vinylskivan (`i-record-color`) för att gå med. Det ska röra sig hela tiden: högtalaren pulserar och de andra snurrar.
3. **Rita bilden** som en `<symbol>` med ett namn som slutar på `-color`, och skriv in den under [Ikoner](#ikoner). Den ska ha tjocklek, ljus överkant och egna färger, som de andra, och synas mot det som snurrar bakom. En platt eller vit ikon passar inte.
   **Bilden står mitt i hela cirkeln på alla skärmar**, i höjd och sidled, även när bandet täcker en del av den och skärmens kant kapar knappen. Har bilden något utanpå sig, som figuren med hörlurar på Väntar, är det själva bilden som står i mitten, och resten följer den.
4. **Lägg till id:t i `style.css`.** Det går inte av sig själv. Sök efter `#share-copy`, som är en vanlig sådan knapp, och lägg till den nya i samma listor:
   - på dator och stående mobil: reglerna för `> .reel` och `> .front`. I en låda behöver knappen också `position: absolute`, tillsammans med sin `--tone` och `--label`, som `#share-copy` har.
   - på liggande mobil: reglerna i ”Mallen för den viktigaste knappen” (storlek och plats, `:active`, `:hover`, texten på bandet) och för `> .reel` och `> .front`. Är det en ny låda ska den också in i listan med lådor där.
5. **Skriv texten** i alla fem filerna i `public/i18n/`. Kontrollera att den ryms på bandet på alla språk, se nedan.
6. **Lägg till knappen på [designsidan](#designsidan)**, i `PRIMARY` i `src/design.html`, och titta på den där på alla språk och skärmar.

Det här kan ändras för en enskild knapp:

| Variabel eller klass | Vad den gör | Annars |
|---|---|---|
| `--label` | Textens storlek på dator och stående mobil, i steg av `--u` | `calc(26 * var(--u))` |
| `--text` | Textens storlek på liggande mobil | `15px` |
| `--tone` | Färgen på skenet när man håller musen på knappen, som `255 111 145`. Rosa med bandspolen, gult med lampor eller skivan i Tack | Ljusblått, `111 214 255` |
| `--band-color` | Bandets färg på liggande mobil | Gräddvitt, 25 % genomskinligt |
| `.label-middle` | Bandet går över cirkelns mitt på liggande mobil | Det går längre ner |

Ändra inte `--round`, `--u`, `--below` eller `--cut` för en enskild knapp. De är lika för alla.

**Långa ord:** minska först `--label` och `--text` för språket, till exempel med `:lang(fr)`. De minsta som används är 19 steg och 9 px. Ryms ordet ändå inte får bandet ett kortare ord, i en egen text som slutar på `Short`, som `room.copyShort`. Lägg då hela texten i `aria-label` med `data-i18n-aria`, så att den läses upp.

**Rund med bock**

```html
<button type="button" id="thing-go" class="primary round" data-i18n-aria="thing.go">
  <canvas class="tin-check" width="174" height="150" aria-hidden="true"></canvas>
</button>
```

Lådan ska ha klassen `.ask`, och texten i den `.ask-text`. Då kommer formen på alla skärmar av sig själv, och inget id behöver in i `style.css`. Bocken ritas av `public/sign.js`. Öppna lådan med `openDrawer` i `public/ui.js`, så att den svävar ovanför rätt knapp på dator. Steg 5 och 6 ovan gäller också här.

### Skapa en ny sekundär knapp

```html
<!-- I sidfoten: bara ikon -->
<button type="button" id="thing-close" class="secondary icon tray" data-i18n-aria="room.close">
  <svg class="cross" width="29" height="29" aria-hidden="true"><use href="#i-close-color"/></svg>
</button>

<!-- I innehållet: ikon och text -->
<button type="button" id="to-thing" class="secondary">
  <svg width="25" height="30" aria-hidden="true"><use href="#i-thing-stripes-color"/></svg>
  <span data-i18n="thing.open"></span>
</button>
```

- **I sidfoten** ligger tillbaka, ut eller stäng längst till vänster. Ikonen är ljusblå. Klassen på den, som `.cross`, `.rewind` eller `.exit`, ger rätt storlek på mobil.
- **På liggande mobil** ligger den i högerfältet. I `.ask`-lådor kommer platsen av sig själv. Annars ska id:t in i listorna med `#join-home` i `style.css`, om den ska ligga överst.
- Ikonen ska in under [Ikoner](#ikoner), texten i alla fem språken och knappen i `SECONDARY` i `src/design.html`.

## Designsidan

Designsidan finns på `/design` när man kör `pnpm dev`, och visar alla tangentbord, primära och sekundära knappar, menyer, prispallen och admins hörlurar, på alla språk och skärmar. Varje ruta är spelets riktiga sida, så en ändring i `style.css` syns där av sig själv. Det här måste göras för hand, i samma ändring:

| Ändring i spelet | Uppdatera |
|---|---|
| Ny knapp, nytt tangentbord eller ny meny | Listorna i `src/design.html`: `KEYBOARDS`, `PRIMARY`, `SECONDARY` och `MENUS`. Ett nytt slags tangentbord ska också in i `KINDS`. |
| Nytt utseende för något som redan finns, till exempel avstängd eller ifylld | En egen rad för det läget i samma lista |
| Nytt slags designelement, som inte passar i någon lista | En ny del i `PARTS` och `content` i `src/design.html` |
| `app.js`, `room.js` eller `profile.js` sätter klasser, `hidden` eller texter på ett nytt sätt | Samma sak i `views` i `src/design-frame.html` |
| Något tas bort eller byter namn eller id | Ta bort eller ändra raden |

`pnpm test` säger till om en primär eller sekundär knapp med id i `public/index.html` saknas på sidan. Det märker inte nya lägen, tangentbord, menyer eller knappar utan id, så kontrollera dem själv.

## Ikoner

Alla ikoner ritas på ett ställe: i listan överst i `<body>` i `public/index.html`. Knapparna pekar på dem med namnet, också från JavaScript:

```html
<svg width="26" height="26" aria-hidden="true"><use href="#i-home"/></svg>
```

- **Återanvänd en ikon ur listan innan du ritar en ny.** Klistra aldrig in samma teckning en gång till.
- En ikon ska betyda samma sak överallt. Passar ingen i listan behövs en ny.
- **Linjeikoner** ritas i 24 × 24 utan färg i teckningen. Färg, linjetjocklek (oftast 2,4) och runda ändar kommer från knappen i `style.css`.
- **Tecknade ikoner** (den vikta biljettremsan, den gula playpilen, disketten, den gräddvita personen med plus, den gräddvita nyckeln, den gräddvita soptunnan och den gräddvita öppningen med pil) har egna färger och mörk kontur. De är gjorda för fyllda knappar. Namnet slutar alltid på `-color`, även när det inte finns någon linjeikon med samma namn.
- **Lobbyn** har en soffa som ikon. I de mörka knapparna under en match är den platt och ljusblå med lila ram och tre streck (`sofa-color`), i samma stil som spola tillbaka. Den går till lobbyn: i sidfoten på resultatet, där bara admin har den, och när man tittar. Admin avbryter då matchen för alla. Under en runda visas den inte för den som spelar. På liggande mobil ligger den alltid överst i högerfältet. Får texten inte plats i Till lobbyn glider den fram och tillbaka, som ett långt användarnamn. 

| Namn | Bild | Betyder |
|---|---|---|
| `home` | Hus | Till startsidan |
| `chevron-left` | Vinkel åt vänster | Tillbaka, i spelets topp |
| `edit-color` | Penna, platt och ljusblå med lila kontur, i samma stil som `skate-color` | Min egen rad i lobbyn, och Ändra profil i menyn när man är inloggad |
| `sofa-color` | Soffa framifrån, platt och ljusblå med lila ram, knappar i ryggen och tre streck | Till lobbyn under en match, i mörka knappar. Admin avbryter matchen för alla, och den som kom in mitt i en runda går dit ensam |
| `settings-color` | Kugghjul, platt och ljusblått med lila ram och tre streck | Rummets inställningar |
| `skate-color` | Rullskridsko med vinge, platt med lila kontur. Ljusblå i Om och på raderna i lobbyn för alla utom admin. På admins knappar i lobbyn är skon rosa, vingen gräddvit och hjulen gula, och den är blek hos den som inte får hjälp. Färgerna sätts med `.skate` i `style.css` | Försprång, och vem som får hjälp |
| `user-stripes-color` | Person, platt och ljusblå med lila ram och tre streck | Konto, längst till höger i profilen och på namnsidan i Disco |
| `door-color` | Ljusblå öppen dörr med tjocklek och en gul pil in | Logga in på sista steget, på dator och stående mobil |
| `card-color` | Ljusblått medlemskort med tjocklek, ansikte och ett grönt plus | Skapa konto på sista steget, på dator och stående mobil |
| `pin-key-color` | Gul nyckel med tjocklek | Byt pinkod på sista steget, på dator och stående mobil |
| `trophy-color` | Gul pokal med tjocklek, stjärna och lila fot | Hurra, på prispallen |
| `link-color` | Två länkar i en kedja, gul och ljusblå, med tjocklek | Kopiera, där man delar rummet eller spelet |
| `shut-color` | Ljusblått kryss med tjocklek | Stäng i menyn när man är inloggad och i Ändra konto, på dator och stående mobil, och i Konto på stående mobil |
| `bin-color` | Grå soptunna med tjocklek och ljusblått lock på glänt | Radera konto, på dator och stående mobil |
| `reel-color` | Rosa bandspole med brunt band i tre fönster | Snurrar bakom ikonen i kontostegen, Kopiera och på prispallen, och ensam i Nästa |
| `speaker-color`, `speaker-cone-color` | Högtalare med rosa ram, skruvar och lila kon. Konen är en egen ikon, för att den ska kunna röra sig | Bakom krysset i Stäng, där konen pulserar |
| `sign-up-stripes-color` | Person med plus, platt och ljusblå med lila ram och tre streck | Skapa konto, i profilen och på namnsidan i Disco på dator och surfplatta, och i Konto på mobil |
| `log-in-stripes-color` | Samma öppna dörr som `exit-color`, med pilen in i stället för ut. Ändras den ena ska den andra ändras | Logga in, i profilen och på namnsidan i Disco på dator och surfplatta, och i Konto på mobil |
| `delete-stripes-color` | Soptunna, platt och ljusblå med lila ram och tre streck | Radera konto, i Ändra konto |
| `link-stripes-color` | Två länkar, platta och ljusblå med lila ram | Kopiera länken, i lobbyn på bred dator |
| `restart-stripes-color` | Rund pil, platt och ljusblå med lila ram och tre streck | Börja ny i Slumpa, och Försök igen när nätet saknas |
| `key-stripes-color` | Nyckel, platt och ljusblå med lila ram och streck längs skaftet | Ändra konto, i menyn när man är inloggad, och Byt pinkod i Ändra konto |
| `log-out-stripes-color` | Öppen dörr, platt och ljusblå med lila ram och tre streck | Logga ut, i menyn när man är inloggad |
| `skate-stripes-color` | Samma sko utan skosnöre och fjädrar, platt och ljusblå med lila ram och tre rader streck längst ner, som `settings-color` | Försprång, på knappen i inställningarna |
| `ticket-color` | Vikt remsa gula biljetter | Gå med på startsidan, till vänster i knappen, och Gå in, i den runda knappen i Gå med |
| `record-color` | **Test:** gul vinylskiva med mörkblå etikett och lila ring, i samma färger som skivan i Tack | Bakom biljetten i Gå in, där den snurrar |
| `save-color` | Lutande rosa diskett med metallucka och randig etikett | Spara, i den runda knappen i profilen och på namnsidan |
| `close` | Kryss | Stänger en dialog |
| `close-color` | Kryss, platt och ljusblått med lila ram och tre streck | Stäng, på plattan i lådorna Hjälp och Börja ny i Slumpa, och Till lobbyn och Gå ur eller Stäng rummet i Disco |
| `close-small` | Fetare kryss | Stänger en bubbla, och tar bort en bot i lobbyn |
| `user` | Person | Användarnamnet i profilen |
| `create` | Discokula med plus | Skapa ett rum i Disco |
| `join` | Biljett | Gå med i ett rum i Disco, på startsidan |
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
| `crown` | Krona i guld med ljust band, skuggad högersida och tjocklek. Har egna färger | Ettan på prispallen. Kronan betyder bara att man har vunnit |
| `headphones-color` | Hörlurar med smal gräddvit bygel, mörka kuddar och ljusblå kåpor, i figurernas stil: tjocklek och ljus kant, och bara en tunn mörk kant runt om. Kåporna sitter på figurens kant, så att de täcker så lite som möjligt | Rummets admin, på figuren i lobbyn. Admin är discots DJ |
| `keyboard-close` | Tangentbord med pil ner | Stänger tangentbordet |
| `enter` | Pil åt vänster med en böj, som på Enter | Gissa, på alla skärmar |
| `rewind-color` | Spola tillbaka, platt och ljusblå med lila ram | Hem eller ett steg tillbaka, på plattorna i Gå med, profilen, Skapa konto, Logga in och de andra kontostegen, på namnsidan, och i inställningarna och försprånget innan rummet är skapat |
| `exit-color` | Öppen dörr med pil ut åt vänster, platt och ljusblå med lila ram och tre streck | Gå ur eller stäng rummet, i inställningarna, försprånget och lobbyn. Innan rummet är skapat är det `rewind-color` |
| `share-color` | Pil upp ur en låda, platt och ljusblå med lila ram och tre streck | Dela spelet, i Om, och rummet i lobbyn |

### Figurerna och färgerna

- **Färgerna är blanka kulor** med ljuset uppifrån vänster. Varje färg har en ljus sida och en skuggsida i `public/avatars.js`. Skuggan är en mättad granne till färgen, till exempel orange under gul, och inte bara mörkare.
- **Figurerna är byggda som soffan och disketten**, inte tecknade: inga mörka konturer, utan varje del har en mörkare sida under sig och en ljus kant upptill. Runt hela figuren ligger en kant i kulans skuggfärg, så att den syns även på en kula i samma färg. Ögon och munnar är mörka och platta. I koden ritas figurerna platta, och tjocklek, ljus och skugga läggs på av sig själv, även på en ny figur.
- **En egen bild** fyller hela cirkeln, utan ring i kontots färg. Färgen syns bara i taggarna och glöden i rummen, i profilknappens ring och när bilden snurrar. Den snurrar som figurerna, med en mörk kant.
- **Figuren man har valt snurrar** i profilen och på namnsidan i Disco: ett varv på 2,5 sekunder, och sedan står den stilla lika länge. Den har en mörk kant, som en tjock utskuren bild. Med minskad rörelse står den still. På alla andra ställen står figurerna still.

Figurerna ligger i `public/avatars.js`, [flaggorna](#flaggor) i `public/flags/` och appens ikon i `public/icons/`. Testpanelen (`src/dev-panel.html`) har en egen ikon, för den är inte med i spelet.

## Prispallen

Prispallen är en egen vy som täcker hela skärmen, på alla skärmar. På dator och stående mobil står vem som vann i Shrikhand överst, och pallen står på ett ljusare golv (`--floor`) ovanför sidfoten, där Hurra ligger. På dator följer pallen fönstrets storlek. På liggande mobil ligger Hurra i högerfältet, och vem som vann läses bara upp.

Pallplatserna är högtalarlådor i guld, silver och brons, med placeringen mitt i baselementet. De har tjocklek som ikonerna: ljus överkant, mörk högersida och en ovansida som spelaren står på. Ju bättre plats, desto högre låda och större element. Lådor som är minst dubbelt så breda som höga har galler på sidorna. Ettans låda växer i takt, och elementet pumpar. En strålkastare från skärmens överkant tänds på ettan när hen kommer. Med minskad rörelse står allt still.

Allt är ritat i CSS, under `.step` och `.woofer` i `public/style.css`. Måtten per skärm är bara höjden på ettans låda (`--high`) och ovansidans djup (`--lid`). De andra lådorna, elementen, siffrorna och dansen följer med av sig själva.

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

På dator, surfplatta och stående mobil har namnsidan, inställningarna, försprånget, lobbyn och resultatet i Disco samma sidfot som Dagens ord och Slumpa: en rad, 64 px hög på dator och 50 på mobil, och en rund knapp mitt i (`.round`). På stående mobil är den 84 px och sticker upp 16 px ur sidfoten. Tillbaka eller ut ligger längst till vänster, och knappen till inställningarna eller försprånget längst till höger på mobil. Formen och bilderna står på ett ställe i `style.css`, för dator, mobil, Gå in i Gå med, Spara i profilen och Tack i Om. Bilden är discokulan i Nästa, biljetten i Gå in, i Gå med, framför en gul vinylskiva som snurrar hela tiden, och disketten i Spara, framför samma snurrande discokula som i Nästa, med texten på samma gula banderoll som i Slumpa, och en liten pil efter Nästa. Discokulan fyller nästan hela cirkeln och kapas som den av fönstrets nederkant. Skenet när man håller musen på den är ljusblått, eftersom det är rummens färg.

Till lobbyn är rund på samma sätt, men runt kanten sitter 14 glödlampor, som på en teaterspegel, och mitt i cirkeln, bakom banderollen, ligger två pilar framåt i samma böjda plåt som frågetecknet, men utan lampor. En lampa i taget lyser extra, runt och runt, ett varv på 2,5 sekunder, men inte med minskad rörelse. Lamporna lyser starkare när man håller musen på knappen, och skenet är gult som de.

Resultatet i Disco har på dator inget sidhuvud, utan samma sidfot som lobbyn: till vänster soffan för admin mellan rundorna, den runda knappen i mitten för admin (målflaggan till nästa runda, och sedan Till lobbyn) och rundan längst ner till höger. Alla har sidfoten. De som inte är admin har plattan Väntar i mitten, och ingen annan knapp. När matchen är slut har alla Till lobbyn i mitten, på alla skärmar, i stället för den. På bred dator är sidan lika bred som startsidan, med vinnaren och ordet till vänster och poänglistan till höger, på samma bakgrund. Har spelarna olika språk står varje språks ord på en egen rad med flaggan före, i gröna rutor som vågar.

På stående mobil har resultatet i Disco inte heller något sidhuvud. Rundan, till exempel ”Runda 2 av 3”, är rubrik överst på sidan, tills den byts mot vem som vann. Ordet och poänglistan står mitt i höjden som är kvar, och flyttas uppåt ju fler spelarna är. Sidfoten är samma 50 px höga rad som i lobbyn. Efter matchen har alla bara Till lobbyn, mitt i. Mellan rundorna har admin soffan till vänster och nästa runda mitt i, och de andra plattan Väntar.

**Den som tittar** har på stående mobil också den runda Till lobbyn mitt i raden, i stället för den lilla soffan, med rundan till vänster och klockan till höger.

**Hjälp och Börja ny i Slumpa, Till lobbyn och Gå ur eller Stäng rummet i Disco, och frågorna Radera konto och Osparade ändringar** är lådor med samma sidfot på alla skärmar: krysset (`close-color`) på en platta längst till vänster, och en rund knapp mitt i. Den har en gul bock i samma böjda plåt som frågetecknet, utan lampor, i stället för banderoll och text. Texten, ”Ge mig en gul bokstav”, ”Börja ny” eller ”Till lobbyn”, läses upp och visas som ruta på dator. Bocken står mitt i hela cirkeln på alla skärmar, även när kanten kapar knappen, och ritas i `public/sign.js`. När man inte kan få fler bokstäver finns bara krysset i Hjälp. I de andra står frågan i fetstil överst i innehållet. Lådan som avslutar demon är samma. På liggande mobil glider de in från höger och är lika höga som skärmen, med [högerfält](#liggande-mobil) i stället för sidfot: krysset överst och den runda knappen mitt på kanten. På andra skärmar glider de upp nerifrån. På dator och surfplatta är de i stället dialoger som svävar rakt ovanför knappen man tryckte på, med en pil ner mot den i sidfotens färg, och minst 16 px från fönstrets kanter. De tonas in på plats, och ser i övrigt likadana ut. Öppnas de med webbläsarens bakåtknapp är de vanliga lådor i mitten. I Hjälp står rubriken som vanlig text, och i de andra läses den upp. De har klassen `.ask` i `index.html`, och formen står på ett ställe i `style.css`.

**Rubrikerna i lådorna** är ljus text på lådans bakgrund, på alla skärmar. I språklådorna börjar rubriken där flaggorna börjar. Språken ligger på rutor i `--floor`, med 8 px emellan, och det valda är gräddvitt. Det är två lådor på tre ställen: språket på startsidan, och spelspråk i inställningarna och mitt språk i lobbyn, som delar låda. På dator och surfplatta fälls de två sista ut under raden i stället, utan rubrik. Startsidans språklåda är där en 300 px bred dialog under språkknappen i toppen, med en pil upp mot den.

I Ändra konto och kontostegen (Skapa konto, Logga in, Byt pinkod och Radera konto) är den viktigaste knappen på dator och stående mobil rund, som i profilen. Bakom ikonen snurrar en rosa bandspole från en rullbandspelare (`reel-color`), lika stor som discokulan och skivan. I Nästa är den ensam. Ikonerna har tjocklek, ljus överkant och egna färger, som disketten: en öppen dörr med en gul pil in (`door-color`), ett medlemskort med ett grönt plus (`card-color`), en gul nyckel (`pin-key-color`) en soptunna med locket på glänt (`bin-color`) och ett kryss (`shut-color`) i Stäng. Bakom krysset är det en högtalare (`speaker-color`) i stället för bandspolen. Konen slår ut en gång i sekunden, men står still med minskad rörelse. På franska och spanska står ett kortare ord på banderollen i Byt pinkod och Radera konto, och hela texten läses upp. På liggande mobil är de likadana, efter mallen för den runda knappen. Lådan Konto på stående mobil har samma plattor och runda Stäng som Ändra konto. På prispallen är knappen likadan, med en pokal (`trophy-color`) och texten Hurra! på banderollen. I Osparade ändringar sparar bocken, krysset stannar kvar, och Lämna utan att spara är en mörk platta med text ovanför sidfoten.

Profilen, Ändra konto och kontostegen delar låda. På dator och stående mobil står rubriken i linje med formuläret, med användarnamnet eller steget, som 1/3, längst till höger. På stående mobil är lådan en egen sida, lika hög som skärmen och utan rundade hörn, så att inget hoppar mellan stegen. Rubriken står i ett ljust sidhuvud (`--foot`) med en våg, som i lobbyn, på dator, surfplatta och stående mobil. Tangentbordet ligger 24 px under fältet i alla steg. Scrollar profilen tonas innehållet ut under rubriken. På dator och surfplatta glider lådan in från höger och är lika hög som fönstret, med sidfoten längst ner. På liggande mobil är det som förut.

Om har rubriken till höger om bilden, ovanför texten, på dator och stående mobil. Den är kvar när texten scrollar. På stående mobil är Om en egen sida, lika hög som skärmen och utan rundade hörn, med samma sidfot som förut. På liggande mobil läses rubriken bara upp, som förut.

De två dela-rutorna, i lobbyn och Om och på `/share`, ser likadana ut. I sidfoten ligger krysset (`close-color`) till vänster och Kopiera mitt i, rund med bandspolen och en kedja (`link-color`). På banderollen står Kopierad! i 5 sekunder efteråt. På stående mobil är rutan en låda, på dator och surfplatta en dialog mitt i fönstret, och på liggande mobil glider den in från höger, med högerfält, QR-koden till vänster och utan synlig rubrik. I lobbyn på bred dator ligger innehållet framme, med en bred knapp som förut.

**Väntar:** i lobbyn och på resultatet har alla utom admin en rund platta där admin har Starta och nästa runda, på alla skärmar. Den visar admins figur i hörlurar, utan färgen bakom, framför den vajande målflaggan, som är urblekt, och ordet Väntar på en grå banderoll, med prickar som tänds en i taget, från ingen till tre. Den är dämpad och sjunker inte. Trycker man på den står hela texten, till exempel ”Anna startar när alla är här …”, i en bubbla i 4 sekunder. Den som kom in mitt i en runda har i stället texten om när hen är med, i sidfoten eller på liggande mobil under inställningarna.

Starta i lobbyn är rund med målflaggan. Det rutiga tyget fyller nästan hela cirkeln, som discokulan, och vajar. Innan ni är tillräckligt många är flaggan urblekt och står still, och banderollen är grå. Bubblan med förklaringen ligger 14 px ovanför knappen.

Sidhuvudet är ljust (`--foot`) och finns bara när rumskoden ligger där, alltså inte på bred dator. Om har samma sidfot. De små knapparna där (`.tray`) är plattor som i Dagens ord och Slumpa, och tillbaka och hem är samma teckning: spola tillbaka (`rewind-color`). I inställningarna, försprånget och lobbyn är det i stället en öppen dörr (`exit-color`), eftersom man går ur rummet där. Rummet skapas första gången man går till lobbyn, och till dess är det spola tillbaka även där. Tillbaka är en platta också på liggande mobil.

På stående mobil är lådorna lika breda som skärmen. Profilen, Ändra konto, kontostegen och Om är egna sidor. Rubrik, texter och fält börjar 18 px från kanten, som innehållet på namnsidan i Disco och i lobbyn. Knapparna i sidfoten börjar 8 px från kanten. Tangentborden går närmare, 8 px från kanten.

På dator och stående mobil ligger spelets tangentbord i en sidfot med vågor. Under det, längst ner, ligger spelets topp med knappen, rubriken och klockan. Den har en rak kant, utan våg, och ligger kvar där när tangentbordet är borta. I Disco finns ingen knapp ut ur rummet under rundan, och när man är klar tar väntetexten tangentbordets plats, med samma höjd och färg. Det gäller bara medan man spelar och Solos resultat. En värd som tittar, och den som kom in mitt i en runda, har samma färger och samma rad längst ner: soffan eller spola tillbaka till vänster, rundan i mitten och klockan till höger. Förklaringen av färgerna står ovanför raden, och korten med bräden är mörkare än bakgrunden (`--room`). På liggande mobil är det delat och har ingen sidfot.

**Discokulan bakom brädet** finns i Dagens ord, Slumpa och Disco på alla skärmar, men inte för den som tittar. Den är ljusblå (`--sky`) och mycket genomskinlig, så att den bara anas mot `--foot`. Den lutar 20 grader åt höger och snurrar ett varv på 48 sekunder. Med 7–15 sekunders mellanrum sveper ett ljus över den, uppifrån vänster. Den täcker hela ytan ovanför tangentbordet på alla skärmar: den är 10 % större än ytans diagonal, så att ytterkanten aldrig syns. På liggande mobil är ytan kolumnen med brädet. Kulan laddas sist, när resten av sidan är ritad, och tonas in. Den tonas bort under nedräkningen och ”Ordet var”. Med minskad rörelse står den still, utan ljus. Den vilar när menyn i Slumpa är öppen, och ritas med lägre skärpa än skärmens, så att resten av spelet inte blir segt. Den ritas i `public/board-ball.js`, där styrkan är `FAINT` och `STRONG`. På telefon i stående läge tonas den in de översta 90 px, eftersom fältet bakom klockan bara kan ha en jämn färg.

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
  - Raderna i spelarlistan, och Lägg till bot, är 56 px höga på dator och surfplatta, med 8 px emellan. I låga fönster krymper de, som minst till 48.
  - Lobbyn har spelarna till vänster, och till höger QR-koden, rumskoden, knappen som kopierar länken och en sammanfattning av inställningarna. Båda står mitt på höjden.
  - Namnsidan har namnet till vänster, med Skapa konto och Logga in under när man inte har konto, och figurerna och färgerna till höger, fyra per rad. I smalare fönster, 600–959 px, är allt i en kolumn mitt på höjden. Profilen på startsidan är kvar som låda.
  - I sidfoten ligger de små knapparna till vänster och den viktigaste mitt på sidan.
- **Gissa** är i Dagens ord, Slumpa och Disco en hög knapp 10 px till höger om tangentbordet, lika hög som de tre raderna, med versaler under varandra och en Enter-pil nederst. Den har en form som Enter: vid den nedersta raden går den in till vänster, en tredjedels tangent. Formen är likadan på alla språk. Resten av tangentbordet står mitt på sidan.
- **Resultatet i Dagens ord** har rubriken längst till vänster, statistiken i mitten och hela klockan längst till höger, på samma bakgrund. Slumpa har ingen klocka. Där står rubriken mitt i vänstra halvan och statistiken mitt i den högra, som grupperna på startsidan.
- Språket och profilen ligger bredvid varandra i toppen, med flaggan till vänster, och är 52 px i stället för 38.

### Stående mobil

- **Gissa** i spelets tangentbord är bara en gul tangent med Enter-pilen, lika stor som Sudda bredvid. Ordet läses upp. Det gäller också liggande mobil och surfplatta, alltså allt utom bred dator.
- **Rumskoden** står mitt i toppen på stående mobil, utan dela-knapp bredvid. Ett tryck på koden bjuder in. Det gäller också liggande mobil, där koden ligger över inställningarna.
- **Spelare** i lobbyn står längst till vänster, där raderna börjar. På dator och surfplatta börjar rubriken där namnen börjar.
- **Ordens språk** i lobbyn är en knapp till höger, med rubriken, flaggan och pilen i. Språkets namn läses upp.
- **Rumskodens sidhuvud** i inställningarna, försprånget och lobbyn ligger kvar överst, och sidfoten längst ner, när innehållet scrollar. I inställningarna är det bara alternativen som scrollar, och de tonas ut där det finns mer. Det gäller också liggande mobil.
- **Sidan studsar inte** när man drar förbi kanten, så att sidfoten ligger still. Det gäller också liggande mobil och lådorna. Därför går det inte att dra neråt för att ladda om.
- Har spelarna olika språk ligger flaggan i poänglistan på resultatet ovanpå figuren, snett upp till höger (**test**, innan låg den bakom), så att namnen får mer plats.
- På skärmar som är högst 560 px höga står raderna i siffertangentbordet tätare, 4 px i stället för 7.
- Raden längst ner i spelet är 50 px hög, 14 px lägre än på dator, plus listen längst ner på en iPhone.
- I Dagens ord och Slumpa är brädet upp till 370 px brett, och luften som blir över ligger mest ovanför det.
- Tangentbordet har extra luft uppe och nere, 6–18 px efter skärmens höjd. Ytan med resultatet, eller väntetexten i Disco, är lika hög.
- Knapparna i raden under tangentbordet, till exempel tillbaka i Disco, har ram som på andra skärmar.
- **Test:** ”Ordet var” och ordet i gröna rutor ligger mitt på brädet i Dagens ord och Slumpa, på alla skärmar. Texten står på en egen rad ovanför rutorna, som ligger mitt på höjden och i samma kolumner som brädets. En lite genomskinlig yta i bakgrundens färg täcker hela brädet, så att raderna under bara anas.
- I Dagens ord och Slumpa ligger spola tillbaka (till startsidan) längst till vänster och rubriken till höger. I Slumpa på dator ligger Börja ny bredvid spola tillbaka, och frågetecknet mitt i raden. På mobil ligger de tre i stället i en hamburgermeny medan man spelar: spola tillbaka, Börja ny och sist Hjälp, med samma bilder som på dator och text på varje rad. Knappen är en sekundär platta, lite smalare än de andra, med tre tjocka ljusblå streck, som blir gula när menyn är öppen, och menyn är en likadan mörk platta. Den har en ljuslila skugga runt om, och en liten pil i samma färg som pekar mot knappen. Den ligger längst ner till vänster på stående, där den öppnas uppåt, och i övre högra hörnet på liggande, där den öppnas åt vänster. När ordet är klart är menyn borta, och spola tillbaka och spegelpilen ligger framme. Då visar stående mobil bara flaggan i stället för rubriken, så att de får plats.
- Knapparna i raden längst ner i Dagens ord och Slumpa står på var sin platta, som är lite mörkare än raden. Hela plattan går att klicka på, och när man trycker sjunker den ett par px med bilden. Runt plattan tonar ett mycket svagt ljus ut över raden. De små, sekundära plattorna har en tunn ljus kantlinje och en mörk skugga under, som de runda knapparna, i alla sidfötter och i högerfältet på liggande mobil. Plattan själv är lika mörk som förut. Det står på ett ställe, `--tray-edge` i `style.css`. Skapa konto och Logga in i profilen på dator och surfplatta, och valen i menyn när man är inloggad och i Ändra konto på alla skärmar (de två sista med en beskrivning under namnet), ser likadana ut, med gräddvit text bredvid ikonen. Det gör också Kopiera länken, i lobbyn på bred dator.
  - **Frågetecknet** är en skylt i böjd plåt med upphöjd kant, skuggor och glödlampor av glas som lyser på plåten. Lamporna tänds i tur och ordning ner mot punkten, och plattan får ett varmt sken när man håller musen på den. Spegelpilens platta får samma sken. I menyn på mobil står skylten still, med alla lampor tända. Det ritas i `public/sign.js`.
  - **Primär** (`.plate`) går från fönstrets nederkant till 6 px ovanför raden, med rundade övre hörn, och ligger mitt i den: i Slumpa ett gult frågetecken medan man spelar och spegelpilen på resultatet. De byter plats när ordet är klart: frågetecknet åker ner under fönstrets kant, och sedan åker spegelpilen upp. Vid nytt ord är det tvärtom. Med minskad rörelse byts de direkt.
  - På dator och surfplatta är den primära plattan rund, med skugga runt om. Den sticker upp ur raden, 20 px på bred dator och 8 px annars, och nederdelen kapas av fönstrets kant. Längst ner, mot fönstrets kant, går en gul banderoll, till 20 % genomskinlig (helt tät när man håller musen på knappen) och utan kantlinje, med knappens namn, till exempel Hjälp, i mörk text. Framsidan följer cirkelns rundning på sidorna, och ändarna är vikta bakåt och sticker ut en bit utanför knappen, lite längre ner, med en skugga in mot cirkeln. Bilden står bakom banderollen, mitt i hela cirkeln. När frågetecknet och spegelpilen byter plats åker hela plattan ner och upp. På stående mobil är spegelpilen (Nytt ord) också rund, 84 px med banderoll, som knapparna i Disco. Frågetecknet ligger i menyn där.
  - **Sekundär** (`.plate.minor`) är mindre och ligger fritt mitt på radens höjd, med rundade hörn runt om. På dator är den 62 × 46 px och på stående mobil 56 × 42. Bilderna är platta och ljusblå, med samma lila ram som kalendern på startsidan och tre tunna streck i nedre delen: spola tillbaka till startsidan, och i Slumpa en rund pil för Börja ny, som syns först när man har gissat.
- **Menyn när man är inloggad**, som profilknappen öppnar, är en vy i samma låda som profilen och Ändra konto, och ser ut som Ändra konto: rubriken Din profil med användarnamnet till höger, tre mörka plattor med ljusblå bild, namn och en beskrivning under, och rund Stäng. På dator och surfplatta glider lådan in från höger, och innehållet byts i den när man väljer Ändra profil eller Ändra konto. På stående mobil är den en egen sida. På liggande mobil är den en låda från höger, lika hög som skärmen, med spola tillbaka överst i högerfältet och ingen Stäng. Ändra profil och Ändra konto är egna vyer där.
- **Test:** Skapa på startsidan har den snurrande discokulan till vänster, på alla skärmar. Den är högre än knappen, ligger ovanpå den inre ramen och kapas av knappens ytterkant uppe, nere och till vänster.
- **Skapa och Gå med** har namnet till vänster, intill bilden, med en kort beskrivning under på alla skärmar. På stående mobil och bred dator ligger de på varandra, annars bredvid varandra. Får den inte plats glider den fram och tillbaka.
- **Test:** Om på startsidan är en vinylskiva med ett i på etiketten, utan text. Den är 104 px på dator och 76 px på mobil. Skärmens nederkant kapar den, och på mobil även högerkanten. Den snurrar medan man håller musen eller fingret på den. ”Om” läses upp, och visas som ruta på dator.
- **Test:** Dagens ord på startsidan har ett kalenderblock med dagens datum, och Slumpa en bokstavstärning som lutar 20 grader. De är i gult och orange, nära knappens egen färg, så att de inte sticker ut för mycket.
- **Test:** Gå med på startsidan har en vikt remsa gula biljetter till vänster, på alla skärmar, med perforering i vecken och ett jack till höger. Den kapas av knappens ytterkant som discokulan.
- På dator är Nytt ord på resultatet i Slumpa en rund pil klädd med speglar, som discokulan men mest gula, mitt i raden längst ner, utan text och ram. En ljusstrimma går runt i den hela tiden, och hela pilen snurrar medan man håller musen på den. Med minskad rörelse står allt still. Den ritas i `public/arrow.js`. ”Nytt ord” läses upp. På mobil är den än så länge en blå knapp med en gul playpil.
- Raden längst ner i spelet har ingen våg på dator och stående mobil. De två färgerna möts med en rak kant, utan linje och toning. Tangentbordet och resultatet har kvar sin våg i överkanten.
- **Test:** startsidans sidfot har ingen bakgrund och ingen våg, på alla skärmar. Bara vinylskivan med Om är kvar. Den tar ingen plats: innehållet får nå ända ner, även bakom skivan. På dator ligger den till höger om innehållet, men aldrig närmare fönstrets kant än 16 px.
- På dator och stående mobil har de här knapparna en bild till vänster. Undantagen är Discos sidor, Gå med, profilen och Om, där knappen är rund, se [Skärmar](#skärmar). I Gå med ligger spola tillbaka längst till vänster och Gå in mitt i. I profilen ligger spola tillbaka längst till vänster, Spara mitt i och Konto längst till höger, och innehållet scrollar inuti lådan som i Om. Det gör det också i Gå med. Om är upp till 720 px bred på dator. Innehållet scrollar inuti lådan, så att Tack kan sticka ner under fönstrets kant. Nästa på namnsidan i Disco har discokulan, som Skapa på startsidan. Det gäller både den som skapar ett rum och den som går med i ett. Gå in, i Gå med, har biljetten, som Gå med på startsidan. Spara, i profilen och när man byter namn i lobbyn, har en lutande rosa diskett med tjocklek. Den är rosa, eftersom knappen är blå. Starta, Nästa runda och Sista rundan har den vajande målflaggan, helt rutig och utan stång. Till lobbyn har lampor och två pilar. Tack i Om har en vinylskiva som på startsidan, men gul och med loggans W på en mörkblå etikett. Den snurrar hela tiden, men W:et står still. Dela ligger till höger om den, som en liten platta (`.tray`), också på liggande mobil. Texten står lite till höger om mitten, som där.
- **Bilderna i knapparna har djup:** de lutar eller har en synlig tjocklek, ljus överkant och mörkare sidor. En helt plan bild ser fel ut bredvid de andra.
- Startsidan har loggan till vänster. Till höger ligger profilknappen med språket under, som en rund flagga. Dator har likadant, med lite mer luft.
- Etiketten och beskrivningen står ovanför textfältet, som på dator. Vid pinkoden är de centrerade, som rutorna, för sifferknapparna under står i mitten. På dator och surfplatta, där alla fält syns samtidigt, ligger rutorna till vänster, i linje med fälten, och sifferknapparna mitt under dem. På liggande mobil står de på samma rad ovanför fältet, för där är det ont om höjd, och vid pinkoden ligger etiketten ovanför rutorna och beskrivningen under. Får de inte plats glider texten fram och tillbaka. Under fältet i det delade tangentbordet bryts beskrivningen på flera rader i stället.
- I Om syns bara skärmdumpens högra halva, kant i kant med skärmens vänsterkant och högst 30 % av skärmens bredd. På smala skärmar syns lite mindre än halva. Texten står till höger om den. Bara texten scrollar, och bilden och bildtexten ligger kvar, på dator och stående mobil. Texten tonas ut uppe och nere när det finns mer, som listorna i lobbyn, på alla skärmar. Där finns ingen skugga.

### Liggande mobil

Höjden är det som är ont om, så använd bredden.

- **Högerfält i stället för sidhuvud och sidfot.** Huset (eller Tillbaka) ligger överst och resten av knapparna längst ner, med den viktigaste nederst. Fältet har **samma färg som sidfoten på andra skärmar** (`--rail`, som är `--strip-color`) och är platt, med rak kant, utan framkant och utan bukt runt knappen. De små plattorna i det är 48 × 48 px och ligger fritt, med rundade hörn runt om och samma svaga sken som i sidfoten. De går aldrig in i området bredvid kameran på en iPhone. Alla små knappar i fältet är sådana plattor, utan ram: tillbaka, dörren ut, soffan, Konto, Dela, inställningarna och försprånget. I lobbyn är de nedersta 42 px höga, så att två ryms under Starta.
- **Den viktigaste knappen i Gå med, profilen, Om och på namnsidan i Disco** har en gemensam mall i `style.css`. Den är samma runda knapp som på dator och stående mobil: disketten i Spara, framför discokulan, discokulan ensam i Nästa, biljetten i Gå in, framför samma snurrande skiva, och vinylskivan i Tack, på en mörk platta. Discokulan, skivan och flaggan är lika stora, 63 px, med samma 6 px breda mörka kant av plattan runt om, som på dator. Skivan snurrar också hela tiden, men W:et står still. Texten står på ett gräddvitt band, 25 % genomskinligt, tvärs över cirkeln, som inte sticker ut utanför den. Det börjar 2 px lägre än på andra skärmar och går inte ända ner. Har knappen klassen `.label-middle` går bandet över cirkelns mitt i stället. Det har Nästa på namnsidan, Till lobbyn, Starta och nästa runda. Klassen gäller bara liggande mobil och fungerar på alla knappar som följer mallen. Knappen är 76 px och sitter mitt på höjden. Den når 10 px utanför högerfältet, och skärmens högerkant kapar 6 px av den. Texten står mitt i hela cirkeln. Det är som nederkanten på stående mobil. I fullskärm på en iPhone kapas den inte: där avslutas cirkeln bredvid kameran.
- **Till lobbyn**, i inställningarna, försprånget och på resultatet, följer samma mall: lampor runt kanten och två pilar i plåt, som på dator och stående mobil, med hela texten på det gräddvita bandet.
- **Starta** i lobbyn och **nästa runda** på resultatet följer också mallen, med samma vajande rutiga flagga som på dator och stående mobil (`public/flag.js`). Bandet är gult i stället för gräddvitt, så att texten syns mot rutorna. Det är det också i Till lobbyn. Flaggan är urblekt och hänger still, och bandet är grålila, tills ni är tillräckligt många. På resultatet står det bara Nästa eller Sista på bandet, och hela texten läses upp.
- **Storlek och plattor:**
  - **Plattorna** i Dagens ord och Slumpa är samma knappar som på andra skärmar, fast mindre. Medan man spelar Dagens ord hänger spola tillbaka från överkanten, ovanför högra halvan av tangentbordet. I Slumpa ligger menyn där. På resultatet ligger spola tillbaka överst i högerfältet, och i Slumpa Nytt ord mitt på kanten. Den följer mallen för den runda knappen, med spegelpilen ovanför det gräddvita bandet.
  - **Alla knappar i kontostegen** (Nästa, Logga in, Skapa konto, Byt pinkod och Radera konto) och Hurra på prispallen är den runda knappen från mallen ovan, med bandspolen snurrande bakom och samma ikoner som på andra skärmar.
- **En låda med mycket innehåll är en egen vy**, med högerfält. Det gäller också lådor med textfält, eftersom det delade tangentbordet behöver hela bredden. Exempel: profilen, Skapa konto, Logga in, Gå med och Om. Även Konto, som man väljer Skapa konto eller Logga in i, är en egen vy, eftersom den ligger mellan andra sådana. I Om finns Tack mitt på kanten och dela-knappen längst ner i fältet. Det finns inget hus, precis som på andra skärmar. Skärmdumpen står högst upp till vänster och är kvar när texten till höger scrollar. Den är alltid lika stor och klipps nertill om skärmen är låg. Prispallen är också en egen vy, med Hurra i högerfältet. Fältet och knappen glider in tillsammans från höger när ettan står på pallen, och på dator och stående mobil glider sidfoten upp på samma sätt.
- **En låda kan vara kvar som låda** om innehållet går att lägga på bredden så att det får plats, och den inte har några textfält. Exempel: [Hjälp, Börja ny, Till lobbyn och Stäng rummet](#skärmar), menyn när man är inloggad, och språkväljaren. De glider in från höger och är lika höga som skärmen. Språkväljaren har inget högerfält, för den har inga knappar att lägga där. Språken ligger i två kolumner, mitt på höjden, och varje rad är 52 px hög.
- **Innehållet står mitt på höjden** i profilen, namnsidan i Disco, Skapa konto, Logga in och Gå med. Får det inte plats börjar det uppifrån och scrollar.
- **Textfält har delat tangentbord**, med en halva på var sida om fältet. Behövs flera fält visas de ett i taget, som steg.
- **Knappar och fält är lägre**, 40 px. Alternativen i inställningarna och försprånget är 38 px, som på stående mobil. Plattorna i högerfältet är 48 px breda. Fältet är 60 px brett.
- **Rubrikbanden är lägre**, både i lådor och dialoger.
- **Skapa konto, Logga in, Byt pinkod och Radera konto** har rubriken i en ljusblå flik (`--foot`) längst upp till vänster, i samma färg som sidhuvudet på andra skärmar. Den är bara så bred som texten, rund nertill till höger och utan vågor. Steget, som 1/3, står i fliken. Överst i högerfältet ligger Tillbaka, som en likadan platta som i profilen.
- **Skugga uppe och nere**, i bakgrundens färg, visar att det finns mer att scrolla till åt det hållet, på alla sidor med högerfält utom Om, inställningarna och lobbyn, där innehållet tonas ut i stället.
- **Startsidan är ett undantag:** den har kvar sin topp, och sidfoten är bara vinylskivan med Om, i hörnet. Toppen och innehållet är högst 720 px breda.
- **Spelet är ett undantag:** medan man spelar har det inget högerfält, så att det delade tangentbordet får hela bredden. Brädet är i mitten med en halva på var sida, och kolumnen tar upp till 40 % av bredden, så länge brädet får plats på höjden. Sista raden delas så att Gissa slutar i linje med raderna ovanför. På svenska och norska har den vänstra halvan en tangent mer än den högra, så kolumnen står en halv tangent till höger om skärmens mitt. Kolumnen med brädet har sidfotens färg, med raka sidor utan vågor. Kolumnen är helt jämn. Sidorna med tangenterna tonar mot mörkt in mot den, bakom tangenterna. I Disco står klockan överst i kolumnen, och högst fyra motståndare ovanför tangenterna, två på var sida. I Dagens ord och Slumpa finns inga motståndare, så där står tangentbordet mitt på höjden. I Dagens ord ligger huset i övre högra hörnet. I Slumpa ligger huset, Hjälp och Börja ny i en meny i övre högra hörnet, med ikon och text på varje rad. Den öppnas till vänster om knappen, med en pil mot den. Knapparna i hörnen är 40 px, som de sekundära i högerfältet. När ordet är klart är menyn borta, och resultatet har samma högerfält som andra sidor, med huset överst och play-knappen längst ner. Det gäller också resultatet i Dagens ord, fast utan play-knapp. Pilen för den som inte är admin i Disco ligger i det vänstra. När man är klar står brädet till vänster och resultatet till höger. Kolumnen med brädet går då ända ut till skärmens vänsterkant, i Dagens ord, Slumpa och Disco, och högerkanten är en lodrät våg i stället för en rak kant (**test**). I Disco står motståndarna då på rad till höger.
- **Väntar** följer samma mall, med grålila band och bubblan till vänster om plattan.
- **Lobbyn** har rumskoden och inställningarna till höger, mitt på höjden. Väljer alla språk själva är språkvalet en knapp över hela raden, med Ordet, flaggan och pilen i. Får de inte plats går de nästan ända ut till skärmens över- och nederkant, 10 px ifrån, och inställningarna scrollar för sig, som på stående mobil. Sidan scrollar aldrig. En kort spelarlista står också mitt på höjden, med Lägg till bot under, och en lång scrollar för sig, medan Lägg till bot ligger kvar.
- **Resultatet** i Disco har rubriken och ordet till vänster, på 25 % av bredden och mitt på höjden. Rundan står på två rader, ”Runda” och ”1 av 3”. De står kvar när listan till höger scrollar. En kort poänglista står också mitt på höjden, och en lång börjar överst.
- **En värd som bara tittar**, och den som kom in mitt i en runda, ser brädena på hela ytan till vänster om högerfältet. Förklaringen av färgerna är borta och korten är lägre, så att brädena blir större.
