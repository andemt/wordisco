# Databasens migreringar

SQL-filer för D1-databasen med konton. De körs i nummerordning och en gång var. Cloudflare håller reda på vilka som har körts i tabellen `d1_migrations`.

- `0001_accounts.sql`: konton, inloggningar och statistik
- `0002_daily.sql`: dagens ord på kontot
- `0003_admin_log.sql`: loggen på adminsidan
- `0004_shares.sql`: delade länkar och värvning
- `0005_photos.sql`: egna bilder på konton

| Databas | När de körs |
|---|---|
| På Cloudflare | I GitHub Actions, före publiceringen. Misslyckas de publiceras ingenting. |
| Lokalt | När du startar `pnpm dev`. `pnpm db:local` gör bara migreringen. |

## Ny migrering

1. Skapa nästa fil, till exempel `0006_public_key.sql`.
2. Kör `pnpm test`, som kör alla migreringar mot en databas med innehåll.
3. Prova lokalt med `pnpm dev`, och pusha.

- En migrering som har pushats ändras aldrig: den har redan körts på Cloudflare och körs inte igen. Gör ändringen i en ny fil.
- Den gamla koden är igång någon minut efter att migreringen har körts. Lägg därför till det nya först, och ta bort gamla kolumner i en senare publicering.
