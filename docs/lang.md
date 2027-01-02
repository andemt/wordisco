# Språk

Allt om språken: vilka som finns, hur många ord de har, tangentborden, ordlistorna och hur man lägger till ett nytt. Varför vi har gjort så står i [decisions.md](decisions.md).

## Språken

| Språk | Kod | Andra koder som leder dit | Tangentbord |
|---|---|---|---|
| Svenska | `sv` | `se` | QWERTY med Å Ö Ä |
| Engelska | `en` | `gb`, `us` | QWERTY |
| Norska (bokmål) | `no` | `nb`, `nn` | QWERTY med Å Ø Æ |
| Franska | `fr` | – | AZERTY |
| Spanska | `es` | `mx` | QWERTY med Ñ |

Ett språk vi inte har leder till engelska. Hur språket i adressen fungerar står i [features.md](features.md#adresser).

## Antal ord

Ord med fem bokstäver, räknade den 2 januari 2027. Det finns inga ordlistor för 3 och 4 bokstäver än.

| Språk | Lösningsord | Övriga ord att gissa på | Totalt | Dagens ord räcker till och med |
|---|---|---|---|---|
| Svenska | 694 | 8 512 | 9 206 | 18 november 2028 |
| Engelska | 953 | 5 514 | 6 467 | 4 augusti 2029 |
| Norska | 667 | 11 015 | 11 682 | 22 oktober 2028 |
| Franska | 820 | 6 199 | 7 019 | 24 mars 2029 |
| Spanska | 835 | 7 947 | 8 782 | 8 april 2029 |
| **Alla** | **3 969** | **39 187** | **43 156** | |

När lösningsorden är slut börjar listan om från rad 1. Lägger man till ord flyttas datumet fram en dag per ord. Uppdatera tabellen när antalet ändras. Räkna så här:

```sh
wc -l src/words/*.txt
```

## Välja språk

På startsidan väljer man ett språk som gäller både orden och alla texter. Se [features.md](features.md#startsidan).

I ett rum väljer admin ett av två lägen:

- **Samma språk:** alla spelar på samma språk och får samma ord.
- **Valfritt språk:** var och en väljer sitt språk. Alla med samma språk får samma ord. Resultatet visar varje språks ord, och en flagga efter varje spelares namn. Raden Spela på är då kvar i inställningarna, men avstängd.
- Språket för rummet, och ens eget i lobbyn, väljs på dator i en fällmeny med två kolumner, som ligger ovanpå raderna under. På mobil öppnas en låda.
- Språket i ett rum gäller bara orden och tangentbordet. Texterna följer alltid det man har valt på startsidan, och det valet ändras aldrig av rummet.

## Bokstäver per språk

Räknas bokstaven som en egen bokstav i språket får den en egen tangent. Annars förenklas den.

| Språk | Egna tangenter | Förenklas |
|---|---|---|
| Svenska | Å Ä Ö | É → E |
| Engelska | – | – |
| Norska (bokmål) | Å Ø Æ | É È Ê → E, Ó Ò Ô → O, À → A, Ü → U, Ä → Æ, Ö → Ø |
| Franska | – | Alla accenter bort, Ç → C, Œ → OE, Æ → AE |
| Spanska | Ñ | Á É Í Ó Ú Ü → A E I O U U |

Ordlängden räknas efter förenklingen. När rundan är slut visas ordet rättstavat: man gissar `ELEVE` och ser "élève". Blir två vanliga ord samma visas båda, till exempel "pêche, péché". Skriver man É på ett vanligt tangentbord blir det E på brädet.

Tangenterna ligger som på ett vanligt tangentbord i landet, så franskan har AZERTY.

## Ordlistorna

Två filer per språk och ordlängd:

| Fil | Innehåll | Ungefärligt antal, 5 bokstäver |
|---|---|---|
| `sv-5-losningar.txt` | Vanliga ord som kan bli lösningen | 700–2 500 |
| `sv-5-gissningar.txt` | Övriga giltiga ord | 5 000–15 000 |

- Ett ord per rad, med vanliga radbrytningar (LF). Ett annat skiljetecken sparar ingen plats, och med en rad per ord visar Git exakt vad som ändrats.
- Skiljer sig stavningen anges den efter ett semikolon, annars bara ordet:

  ```
  TABLE
  ELEVE;élève
  PECHE;pêche,péché
  ```

- Rättstavningen behövs bara för lösningsorden, eftersom det är de som visas efter rundan.
- **Lösningsordens ordning är spelordningen.** Rad 1 var ordet den 26 december 2026. Lägg nya ord **sist** och byt ut ord på samma rad. Tas en rad bort flyttas alla dagar efter den.

### Källor

| Språk | Källa | Licens |
|---|---|---|
| Svenska | Göran Anderssons rättstavningsordlista | LGPL 3.0 |
| Engelska | SCOWL | Egen, fri licens |
| Norska | spell-norwegian | GPL 2 |
| Franska | Dictionnaires orthographiques français (Grammalecte) | MPL 2.0 |
| Spanska | Diccionario para corrección ortográfica en español | LGPL 3.0 |

Hela licenstexterna och hur orden togs fram står i [LICENSES.md](../src/words/LICENSES.md), som ska följa med filerna.

### Granskning

- Norska, franska och spanska lösningsord är valda bland de vanligaste orden i grundform. Ingen med språket som modersmål har gått igenom dem.
- Lösningsorden på alla språk lästes igenom den 2 januari 2027 för att hitta svordomar och skällsord. Några franska och spanska ord är tvetydiga: SUCER, VERGE, ORGIE, ZORRA, COGER, CHUPA och PEZON. **Beslut:** de får vara kvar.
- Listorna med övriga ord innehåller grova ord. **Beslut:** de får vara kvar. De blir aldrig lösningen, bottarna använder dem inte, och motståndarna ser bara färgerna.

## Lägga till ett språk

Lägg till det i `public/site.js`, `src/languages.ts`, `src/words.ts`, `src/pages.ts` och språklådan i `public/index.html`. Det behöver också en textfil i `public/i18n/`, en flagga i `public/flags/` (ritad i 4:3, se [design.md](design.md#flaggor)), en färg till den runda flaggans ring (`data-flag` i `public/style.css`), två ordlistor i `src/words/`, med källan i `src/words/LICENSES.md`, och en skärmdump till Om i `public/screens/`.

**Skärmdumparna i Om:** en per språk, i `public/screens/<språk>.webp`. De är tagna i en runda i Disco med låtsasspelare, på en stående mobil på 360 × 640 px i dubbel upplösning. Ta om dem när spelet ser annorlunda ut.
