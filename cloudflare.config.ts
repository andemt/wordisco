import { bindings, defineConfig, exports } from "cf/config";

// Domänerna gäller bara det som publiceras. Med dem i "pnpm dev" tror servern att den är wordisco.com,
// och då fungerar till exempel QR-koden till mobilen inte.
const local = process.env.npm_lifecycle_event === "dev";

// Det som gäller för spelet på Cloudflare. Bygge och lokal server: wrangler.config.ts
export default defineConfig({
  worker: {
    name: "wordisco",
    compatibilityDate: "2026-12-01",
    entrypoint: "src/index.ts",
    // Cloudflare skapar DNS-posten och certifikatet vid publicering. Se docs/domain.md.
    // www skickas vidare till adressen utan www, se src/index.ts.
    domains: local ? [] : ["wordisco.com", "www.wordisco.com"],
    // Reserv tills domänen har fungerat ett tag
    workersDev: true,
    // Startsidan och manifestet går genom Workern, som skriver in texter på rätt språk. Se src/pages.ts.
    assets: { runWorkerFirst: ["/", "/manifest.webmanifest"] },
    env: {
      ASSETS: bindings.assets(),
      // Ett Durable Object per rum, med egen lagring. Klassen finns i src/room.ts.
      ROOMS: bindings.durableObject({ worker: "wordisco", exportName: "Room" }),
      // D1-databasen med konton. ID:t är ingen hemlighet. Tabellerna finns i migrations/.
      DB: bindings.d1({ name: "wordisco", id: "827980f4-0b78-4bb9-990d-de23c991cee7" }),
      // Anonym statistik om spelet, se src/stats.ts. Skapas av sig själv.
      STATS: bindings.analyticsEngineDataset({ name: "wordisco_events" }),
    },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
