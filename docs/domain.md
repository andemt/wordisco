# Namn och domän

**Namn:** Wordisco, "word" + "disco". Det går att förstå på både svenska och engelska, och disco passar ett spel där man samlas med kompisar.

## Status

- [ ] Sök på "Wordisco" och "Wordisc" i EUIPO:s varumärkesregister
- [ ] Köp `wordisco.com`
- [ ] Eventuellt `wordisco.app` och `worddisco.com`, som skickas vidare till huvuddomänen
- [ ] Koppla domänen till Cloudflare

Den 26 december 2026 verkade `wordisco.com` och `wordisco.app` lediga, eftersom registren inte gav någon post. Det är inte säkert förrän köpet gått igenom. `worddisco.com` är inte kontrollerad.

## Kända risker

- **Ett eller två d:** den som hör namnet kan skriva "worddisco".
- **Liknande namn:** ordappen Wordisc finns i App Store. Det är ett annat slags spel, men bara en bokstav skiljer.
- Undvik ordet "Wordle" och namn på "-dle" i marknadsföringen. New York Times äger varumärket.

## Adress tills vidare

`wordisco.<ditt-konto>.workers.dev`, som ingår gratis.

## Koppla domänen

1. Lägg till domänen i Cloudflare-kontot och vänta tills den är aktiv där. Är den köpt någon annanstans byter du namnservrar hos den återförsäljaren.
2. Se till att API-token även gäller för domänens zon.
3. Lägg till under `worker` i `cloudflare.config.ts`:

   ```ts
   domains: ["wordisco.com"],
   ```

4. Publicera. Cloudflare skapar DNS-posten och certifikatet.

Mer hos Cloudflare: [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
