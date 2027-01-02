# Git och pnpm

## Git

- `main` är den version som publiceras.
- Större ändringar görs i en egen gren och slås ihop med `main` när de fungerar lokalt.
- Committa `pnpm-lock.yaml`. Committa inte `node_modules`, `.wrangler`, `.cloudflare`, `.env*`, `.dev.vars*` eller `Claude outputs` (de finns i `.gitignore`).

## Automatisk publicering

Filen `.github/workflows/deploy.yml` körs vid push till `main`, och kan startas för hand under fliken **Actions** på GitHub. Den gör följande:

1. Hämtar koden
2. Installerar pnpm, i versionen som står i `package.json`
3. Installerar Node 24
4. Kör `pnpm install --frozen-lockfile`
5. Kör `pnpm test`. Misslyckas ett test publiceras ingenting.
6. Kör `pnpm db:remote`, som gör nya ändringar i databasen. Se [migrations/README.md](../migrations/README.md).
7. Kör `pnpm exec cf deploy`, och skickar med adminsidans hemligheter

Den behöver två hemligheter i GitHub, se [hosting.md](hosting.md). Adminsidan har fyra till, se [admin.md](admin.md#ställa-in-inloggningen). Misslyckas en körning: öppna den under **Actions**, läs felet och välj att köra om.

## pnpm

| Kommando | Gör |
|---|---|
| `pnpm install` | Installerar allt |
| `pnpm dev` | Startar spelet lokalt, även för mobilen på samma wifi |
| `pnpm test` | Kör testerna |
| `pnpm stats` | Visar statistiken om spelet, se [hosting.md](hosting.md#statistik) |
| `pnpm db:local` | Kör nya migreringar i den lokala databasen. `pnpm dev` gör det också. |
| `pnpm db:remote` | Kör nya migreringar på Cloudflare. GitHub gör det vid varje publicering. |
| `pnpm add <paket>` | Lägger till ett paket |
| `pnpm build` | Bygger utan att publicera |
| `pnpm run deploy` | Migrerar databasen och publicerar för hand |

**Skriv `pnpm run deploy`, inte `pnpm deploy`.** Det senare är ett inbyggt kommando som gör något annat.

### Godkända installationsskript

pnpm blockerar paketens installationsskript tills vi godkänt dem. I `pnpm-workspace.yaml` är `esbuild` och `workerd` godkända, eftersom Wrangler, som `cf` bygger med, behöver dem. Stoppar pnpm ett nytt paket: kontrollera att du litar på det och kör sedan `pnpm approve-builds`.

### Byta version

Projektet är låst till **pnpm 12.21.0**. Versionen står på två ställen som måste stämma överens: `packageManager` i `package.json` och `pnpm-lock.yaml`.

1. Ändra `packageManager` i `package.json`.
2. Kör `pnpm install`, som uppdaterar låsfilen.
3. Committa båda filerna.
4. Uppdatera versionen här.

GitHub läser versionen från `package.json`, så `deploy.yml` behöver inte ändras.

### Fel: `ERR_PNPM_PRIVATE_INSTALL_CREATE`, "Permission denied"

Har du en annan pnpm-version än projektet försöker pnpm ladda ner rätt version. Felet betyder att pnpm inte får skriva i sin egen mapp, ofta för att pnpm någon gång har körts med `sudo`. Ta tillbaka mappen (macOS):

```sh
sudo chown -R $(whoami) ~/Library/pnpm
```

Kör sedan `pnpm install` igen, utan `sudo`.
