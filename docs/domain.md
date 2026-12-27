# Namn och domän

**Namn:** Wordisco, "word" + "disco". Det går att förstå på både svenska och engelska, och disco passar ett spel där man samlas med kompisar.

## Status

- [ ] Sök på "Wordisco" och "Wordisc" i EUIPO:s varumärkesregister
- [x] Köp `wordisco.com` (köpt i Cloudflare 27 december 2026)
- [ ] Eventuellt `wordisco.app` och `worddisco.com`, som skickas vidare till huvuddomänen
- [x] Lägg till domänen i `cloudflare.config.ts`
- [x] Publicera och kontrollera att <https://wordisco.com> svarar (27 december 2026)
- [x] Skicka `www.wordisco.com` vidare till `wordisco.com` (i `src/index.ts`)
- [ ] Stäng av workers.dev-adressen (`workersDev: false`)

Den 26 december 2026 verkade `wordisco.app` ledig, eftersom registret inte gav någon post. Det är inte säkert förrän ett köp gått igenom. `worddisco.com` är inte kontrollerad.

## Kända risker

- **Ett eller två d:** den som hör namnet kan skriva "worddisco".
- **Liknande namn:** ordappen Wordisc finns i App Store. Det är ett annat slags spel, men bara en bokstav skiljer.
- Undvik ordet "Wordle" och namn på "-dle" i marknadsföringen. New York Times äger varumärket.

## Adresser

Huvudadressen är `wordisco.com`, utan www. <https://wordisco.andemt.workers.dev> ingår gratis och är kvar som reserv. Det som sparas i webbläsaren, som namn och inloggning, är skilt mellan adresserna.

## Så kopplas en domän

1. Lägg till domänen i Cloudflare-kontot och vänta tills den är aktiv där. Är den köpt någon annanstans byter du namnservrar hos den återförsäljaren.
2. Se till att API-token även gäller för domänens zon.
3. Lägg till under `worker` i `cloudflare.config.ts`:

   ```ts
   domains: local ? [] : ["wordisco.com", "www.wordisco.com"],
   ```

   Domänerna ska inte vara med i `pnpm dev`. Då tror den lokala servern att den är wordisco.com.

4. Publicera. Cloudflare skapar DNS-posten och certifikatet.

Mer hos Cloudflare: [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
